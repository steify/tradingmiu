//! Primeira abertura depois do app antigo (Electron): traz listas, layouts, desenhos, preferências, a sessão da conta,
//! as janelas e as chaves das corretoras. Só LÊ a pasta antiga (%APPDATA%\TradingMiu); ela fica como estava.
//! - localStorage: LevelDB do Chromium, origem file:// (lido de uma cópia temporária).
//! - cofre: valores "v10" (AES-256-GCM) com a chave do `Local State`, protegida pelo Windows (DPAPI) para este usuário.
use serde_json::{json, Map, Value};
use std::path::{Path, PathBuf};
use tauri::Manager;

const LS_PREFIX: &[u8] = b"_file://\0";

pub fn dir(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path().config_dir().ok().map(|d| d.join("TradingMiu"))
}
fn marker(app: &tauri::AppHandle) -> PathBuf {
    crate::data_dir(app).join("imported.json")
}
/// há dados do app antigo e este app ainda não foi usado?
pub fn pending(app: &tauri::AppHandle) -> bool {
    !marker(app).exists()
        && !crate::data_dir(app).join("session.json").exists()
        && dir(app).map(|d| d.join("Local Storage").join("leveldb").is_dir()).unwrap_or(false)
}

fn decode(v: &[u8]) -> Option<String> {
    match v.first()? {
        0 => {
            let u: Vec<u16> = v[1..].chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
            Some(String::from_utf16_lossy(&u))
        }
        1 => Some(v[1..].iter().map(|&b| b as char).collect()),
        _ => None,
    }
}

pub fn local_storage(old: &Path) -> Result<Map<String, Value>, String> {
    let src = old.join("Local Storage").join("leveldb");
    let tmp = std::env::temp_dir().join(format!("tm-import-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&tmp);
    std::fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
    let r = (|| {
        for f in std::fs::read_dir(&src).map_err(|e| e.to_string())?.flatten() {
            let n = f.file_name().to_string_lossy().to_string();
            if n == "LOCK" || n.starts_with("LOG") { continue; }
            std::fs::copy(f.path(), tmp.join(&n)).map_err(|e| format!("{n}: {e}"))?;
        }
        let opt = rusty_leveldb::Options { create_if_missing: false, ..Default::default() };
        let mut db = rusty_leveldb::DB::open(&tmp, opt).map_err(|e| e.to_string())?;
        let mut it = db.new_iter().map_err(|e| e.to_string())?;
        let mut out = Map::new();
        use rusty_leveldb::LdbIterator;
        while let Some((k, v)) = it.next() {
            if !k.starts_with(LS_PREFIX) { continue; }
            if let (Some(k), Some(v)) = (decode(&k[LS_PREFIX.len()..]), decode(&v)) { out.insert(k, Value::String(v)); }
        }
        Ok(out)
    })();
    let _ = std::fs::remove_dir_all(&tmp);   // a cópia tem a sessão da conta: não fica para trás
    r
}

/// arquivos simples: janelas/abas e modo de renderização
pub fn files(app: &tauri::AppHandle) {
    let Some(old) = dir(app) else { return };
    let new = crate::data_dir(app);
    let _ = std::fs::create_dir_all(&new);
    for f in ["session.json", "gpu.json"] {
        if !new.join(f).exists() { let _ = std::fs::copy(old.join(f), new.join(f)); }
    }
}

/// o que falta trazer do cofre antigo, anotado em imported.json
#[derive(Default, Debug, PartialEq, Clone)]
struct Left { names: Vec<String>, gone: Vec<String> }   // gone = removidas pela pessoa: não voltam
impl Left {
    fn of(m: &Value) -> Self {
        let l = |k: &str| m[k].as_array().map(|l| l.iter().filter_map(|x| x.as_str().map(String::from)).collect()).unwrap_or_default();
        Left { names: l("vaultLeft"), gone: l("vaultGone") }
    }
    fn wants(&self, n: &str) -> bool { self.names.iter().any(|x| x == "*" || x == n) && !self.gone.iter().any(|x| x == n) }
    fn forget(&mut self, n: &str) { self.names.retain(|x| x != n); if !self.gone.iter().any(|x| x == n) { self.gone.push(n.into()); } }
}
fn marks(app: &tauri::AppHandle) -> Option<Value> {
    std::fs::read(marker(app)).ok().and_then(|b| serde_json::from_slice::<Value>(&b).ok()).filter(|m| m.is_object())
}
/// a pessoa removeu esta conta: a chave antiga não volta numa nova tentativa
pub fn forget(app: &tauri::AppHandle, name: &str) {
    let Some(mut m) = marks(app) else { return };
    let mut l = Left::of(&m);
    if l.names.is_empty() { return; }
    l.forget(name);
    m["vaultLeft"] = json!(l.names);
    m["vaultGone"] = json!(l.gone);
    crate::write_file(marker(app), &m);
}

/// traz as chaves do cofre antigo; `only` = só estas (nova tentativa). Devolve (trazidas, total, nomes que faltaram; "*" = todas)
#[cfg(windows)]
fn vault(app: &tauri::AppHandle, old: &Path, only: Option<&Left>) -> (usize, usize, Vec<String>) {
    use aes_gcm::{aead::Aead, Aes256Gcm, KeyInit, Nonce};
    use base64::{engine::general_purpose::STANDARD as B64, Engine};
    let read = |f: &str| std::fs::read(old.join(f)).ok().and_then(|b| serde_json::from_slice::<Value>(&b).ok());
    let items = match read("tm-vault.json") {
        Some(Value::Object(m)) => m,
        _ if old.join("tm-vault.json").exists() => return (0, 0, only.map(|l| l.names.clone()).unwrap_or_else(|| vec!["*".into()])),   // não abriu: a lista não cresce
        _ => return (0, 0, vec![]),
    };
    let wanted = |n: &String| only.map(|l| l.wants(n)).unwrap_or(true);
    let items: Vec<_> = items.into_iter().filter(|(n, _)| wanted(n)).collect();
    let key = read("Local State")
        .and_then(|s| s.pointer("/os_crypt/encrypted_key").and_then(|k| k.as_str().map(String::from)))
        .and_then(|k| B64.decode(k).ok())
        .and_then(|k| k.strip_prefix(b"DPAPI").and_then(crate::vault::dpapi_plain));
    let cipher = key.and_then(|k| Aes256Gcm::new_from_slice(&k).ok());
    let mut left = vec![];
    for (name, v) in &items {
        // já conectada de novo pela pessoa: a chave nova vale
        if only.is_some() && crate::vault::vault_get(app.clone(), name.clone()).is_some() { continue; }
        let plain = v.as_str().and_then(|s| B64.decode(s).ok()).and_then(|b| {
            let b = b.strip_prefix(b"v10")?.to_vec();
            if b.len() < 28 { return None; }
            cipher.as_ref()?.decrypt(Nonce::from_slice(&b[..12]), &b[12..]).ok()
        }).and_then(|p| String::from_utf8(p).ok());
        if !plain.map(|p| crate::vault::vault_set(app.clone(), name.clone(), p)).unwrap_or(false) { left.push(name.clone()); }
    }
    (items.len() - left.len(), items.len(), left)
}
#[cfg(not(windows))]
fn vault(_: &tauri::AppHandle, _: &Path, _: Option<&Left>) -> (usize, usize, Vec<String>) { (0, 0, vec![]) }

/// chaves que não vieram na importação: tenta de novo nas próximas aberturas (até 5)
pub fn retry_vault(app: &tauri::AppHandle) {
    let Some(mut m) = marks(app) else { return };
    let left = Left::of(&m);
    let tries = m["vaultTries"].as_u64().unwrap_or(0);
    if left.names.is_empty() || tries >= 5 { return; }
    let Some(old) = dir(app) else { return };
    let (ok, _, left) = vault(app, &old, Some(&left));
    m["vault"] = json!(m["vault"].as_u64().unwrap_or(0) + ok as u64);
    m["vaultLeft"] = json!(left);
    m["vaultTries"] = json!(tries + 1);
    crate::write_file(marker(app), &m);
}

/// "iniciar com o Windows": tira a entrada que apontava para o app antigo e, se havia, liga a deste
#[cfg(windows)]
fn autostart() -> bool {
    let hk = winreg::RegKey::predef(winreg::enums::HKEY_CURRENT_USER);
    let Ok(run) = hk.open_subkey_with_flags(r"Software\Microsoft\Windows\CurrentVersion\Run", winreg::enums::KEY_ALL_ACCESS) else { return false };
    let old: Vec<String> = run.enum_values().flatten()
        .filter(|(_, v)| { let s = v.to_string().to_lowercase(); s.contains(r"\programs\tradingmiu\") || s.contains("tradingmiu-win32-x64") })
        .map(|(n, _)| n).collect();
    for n in &old { let _ = run.delete_value(n); }
    !old.is_empty() && crate::autostart_set(true)
}
#[cfg(not(windows))]
fn autostart() -> bool { false }

/* ---------- página migra.html (mesma origem do app) ---------- */
#[tauri::command]
pub async fn legacy_take(app: tauri::AppHandle) -> Result<Value, String> {
    if !pending_or_running(&app) { return Err("nada a importar".into()); }
    let old = dir(&app).ok_or("pasta")?;
    Ok(Value::Object(local_storage(&old)?))
}
fn pending_or_running(app: &tauri::AppHandle) -> bool { !marker(app).exists() }

/// a página gravou: registra o resultado (só contagens), traz o cofre e abre as janelas da sessão
#[tauri::command]
pub async fn legacy_done(app: tauri::AppHandle, window: tauri::WebviewWindow, keys: u64, failed: Vec<String>, error: Option<String>) {
    if !pending_or_running(&app) { return; }
    let old = dir(&app).unwrap_or_default();
    let (vok, vtotal, vleft) = vault(&app, &old, None);
    let auto = autostart();
    crate::write_file(marker(&app), &json!({ "keys": keys, "failed": failed, "error": error, "vault": vok, "vaultTotal": vtotal, "vaultLeft": vleft, "autostart": auto }));
    // só fecha esta janela quando a do app tiver carregado: fechá-la durante a criação da outra derruba o WebView2 das duas
    *PAGE.lock().unwrap() = Some(window.label().to_string());
    crate::open_session(&app);
}
static PAGE: std::sync::Mutex<Option<String>> = std::sync::Mutex::new(None);

/// uma página terminou de carregar: se é a do app, a de importação pode sair
pub fn loaded(app: &tauri::AppHandle, label: &str) {
    let mut p = PAGE.lock().unwrap();
    if p.as_deref().map(|l| l == label).unwrap_or(true) { return; }
    let l = p.take().unwrap();
    drop(p);
    if let Some(w) = app.get_webview_window(&l) {
        let (app, label) = (app.clone(), label.to_string());
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(400));
            crate::close_now(&w);
            if let Some(n) = app.get_webview_window(&label) { let _ = n.set_focus(); }
        });
    }
}
