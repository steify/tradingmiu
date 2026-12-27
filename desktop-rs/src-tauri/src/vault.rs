//! Cofre das chaves de API das corretoras: ficam SÓ neste computador, cifradas pelo cofre do Windows (DPAPI,
//! presas ao usuário do Windows), pelas Chaves do macOS ou pelo chaveiro do Linux (Secret Service: GNOME Keyring, KWallet), num arquivo da pasta de dados do app. Nunca vão para a nuvem.
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde_json::{Map, Value};
use std::path::{Path, PathBuf};
use tauri::Manager;

fn file(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("tm-vault.json"))
}
fn beside(f: &Path, ext: &str) -> PathBuf { f.with_extension(ext) }

/// Por que o arquivo não abriu. "Ruim" (cortado, vazio) e "Preso" (outro programa usando, sem permissão) NUNCA valem como vazio:
/// gravar por cima apagaria as chaves de todas as outras contas.
#[derive(Debug, PartialEq)]
enum Fail { Missing, Broken, Busy }

fn load(f: &Path) -> Result<Map<String, Value>, Fail> {
    for n in 0..5 {
        match std::fs::read(f) {
            Ok(b) => return serde_json::from_slice(&b).map_err(|_| Fail::Broken),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Err(Fail::Missing),
            Err(_) if n < 4 => std::thread::sleep(std::time::Duration::from_millis(40)),   // antivírus ou backup soltando o arquivo
            Err(_) => break,
        }
    }
    Err(Fail::Busy)
}
/// o cofre ou, se ele não abrir, a cópia
fn read(f: &Path) -> Result<Map<String, Value>, Fail> {
    load(f).or_else(|e| load(&beside(f, "bak")).map_err(|b| match (e, b) {
        (Fail::Busy, _) | (_, Fail::Busy) => Fail::Busy,   // pode estar boa: espera
        (Fail::Missing, Fail::Missing) => Fail::Missing,
        _ => Fail::Broken,
    }))
}
/// o que já existe, para gravar em cima com segurança; None = não dá para saber, então não grava
fn base(f: &Path) -> Option<Map<String, Value>> {
    if load(f).err() == Some(Fail::Busy) { return None; }   // a cópia serve para ler; a troca do arquivo falharia
    match read(f) {
        Ok(v) => Some(v),
        Err(Fail::Missing) => Some(Map::new()),
        Err(Fail::Busy) => None,
        // nem o cofre nem a cópia abrem: guarda o ruim à parte e começa outro, para a pessoa poder conectar as contas de novo
        Err(Fail::Broken) => {
            let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0);
            for ext in ["json", "bak"] {
                let p = beside(f, ext);
                if p.exists() { std::fs::rename(&p, beside(f, &format!("ruim-{t}.{ext}"))).ok()?; }
            }
            Some(Map::new())
        }
    }
}
/// grava num arquivo ao lado e só então troca: quem interromper no meio deixa o anterior inteiro
fn swap(f: &Path, bytes: &[u8]) -> std::io::Result<()> {
    use std::io::Write;
    let tmp = beside(f, "tmp");   // o mesmo para o cofre e para a cópia: um de cada vez
    let mut w = std::fs::File::create(&tmp)?;
    w.write_all(bytes)?;
    w.sync_all()?;
    drop(w);
    let mut r = std::fs::rename(&tmp, f);
    for _ in 0..4 { if r.is_ok() { break; } std::thread::sleep(std::time::Duration::from_millis(40)); r = std::fs::rename(&tmp, f); }
    if r.is_err() { let _ = std::fs::remove_file(&tmp); }
    r
}
/// a cópia é gravada antes e fica igual ao cofre: chave removida também sai dela. Se parar entre as duas, vale o cofre, ainda
/// sem a mudança; se a cópia não puder ser trocada, o cofre nem é tocado e a resposta "não gravou" é verdadeira
fn write(f: &Path, v: &Map<String, Value>) -> bool {
    if let Some(d) = f.parent() { let _ = std::fs::create_dir_all(d); }
    let Ok(b) = serde_json::to_vec(v) else { return false };
    swap(&beside(f, "bak"), &b).is_ok() && swap(f, &b).is_ok()
}
/// uma mudança por vez (ler, mudar e gravar)
static LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
fn change(f: &Path, with: impl FnOnce(&mut Map<String, Value>)) -> bool {
    let _one = LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let Some(mut v) = base(f) else { return false };
    with(&mut v);
    write(f, &v)
}
fn name_ok(n: &str) -> bool {
    !n.is_empty() && n.len() <= 80 && n.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | ':' | '.' | '-'))
}

#[cfg(windows)]
mod dpapi {
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB};
    const ENTROPY: &[u8] = b"TradingMiu.vault.v1";
    fn blob(b: &[u8]) -> CRYPT_INTEGER_BLOB { CRYPT_INTEGER_BLOB { cbData: b.len() as u32, pbData: b.as_ptr() as *mut u8 } }
    unsafe fn take(out: &CRYPT_INTEGER_BLOB) -> Vec<u8> {
        let v = std::slice::from_raw_parts(out.pbData, out.cbData as usize).to_vec();
        LocalFree(out.pbData as _);
        v
    }
    pub fn protect(data: &[u8]) -> Option<Vec<u8>> {
        let input = blob(data);
        let ent = blob(ENTROPY);
        let mut out = CRYPT_INTEGER_BLOB { cbData: 0, pbData: std::ptr::null_mut() };
        let ok = unsafe { CryptProtectData(&input, std::ptr::null(), &ent, std::ptr::null(), std::ptr::null(), CRYPTPROTECT_UI_FORBIDDEN, &mut out) };
        if ok == 0 { None } else { Some(unsafe { take(&out) }) }
    }
    pub fn unprotect(data: &[u8]) -> Option<Vec<u8>> { open(data, ENTROPY) }
    /// sem entropia: usado só para abrir a chave do app antigo
    pub fn plain(data: &[u8]) -> Option<Vec<u8>> { open(data, b"") }
    fn open(data: &[u8], entropy: &[u8]) -> Option<Vec<u8>> {
        let input = blob(data);
        let e = blob(entropy);
        let ent = if entropy.is_empty() { std::ptr::null() } else { &e as *const _ };
        let mut out = CRYPT_INTEGER_BLOB { cbData: 0, pbData: std::ptr::null_mut() };
        let ok = unsafe { CryptUnprotectData(&input, std::ptr::null_mut(), ent, std::ptr::null(), std::ptr::null(), CRYPTPROTECT_UI_FORBIDDEN, &mut out) };
        if ok == 0 { None } else { Some(unsafe { take(&out) }) }
    }
}
#[cfg(windows)]
pub fn dpapi_plain(d: &[u8]) -> Option<Vec<u8>> { dpapi::plain(d) }

/* macOS: uma chave aleatória guardada nas Chaves (Keychain) do usuário; os valores ficam cifrados no arquivo (AES-256-GCM) */
#[cfg(target_os = "macos")]
mod dpapi {
    use aes_gcm::{aead::Aead, Aes256Gcm, KeyInit, Nonce};
    use security_framework::passwords::{get_generic_password, set_generic_password};
    use std::sync::Mutex;
    const SVC: &str = "TradingMiu";
    const ACC: &str = "cofre";
    static KEY: Mutex<Option<Vec<u8>>> = Mutex::new(None);
    fn cipher(create: bool) -> Option<Aes256Gcm> {
        let mut k = KEY.lock().unwrap();
        if k.is_none() {
            *k = match get_generic_password(SVC, ACC) {
                Ok(v) if v.len() == 32 => Some(v),
                // só cria se realmente não existe (-25300): acesso negado não pode apagar a chave antiga
                Err(e) if create && e.code() == -25300 => {
                    let n: [u8; 32] = rand::random();
                    set_generic_password(SVC, ACC, &n).ok()?;
                    Some(n.to_vec())
                }
                _ => None,
            };
        }
        Aes256Gcm::new_from_slice(k.as_ref()?).ok()
    }
    pub fn protect(d: &[u8]) -> Option<Vec<u8>> {
        let n: [u8; 12] = rand::random();
        let c = cipher(true)?.encrypt(Nonce::from_slice(&n), d).ok()?;
        Some([n.to_vec(), c].concat())
    }
    pub fn unprotect(d: &[u8]) -> Option<Vec<u8>> {
        if d.len() < 28 { return None; }
        cipher(false)?.decrypt(Nonce::from_slice(&d[..12]), &d[12..]).ok()
    }
}
/* Linux: a mesma ideia, com a chave no chaveiro do sistema (Secret Service). Sem chaveiro, nada é guardado: nunca em texto puro */
#[cfg(target_os = "linux")]
mod dpapi {
    use aes_gcm::{aead::Aead, Aes256Gcm, KeyInit, Nonce};
    use std::sync::Mutex;
    static KEY: Mutex<Option<Vec<u8>>> = Mutex::new(None);
    fn cipher(create: bool) -> Option<Aes256Gcm> {
        let mut k = KEY.lock().unwrap();
        if k.is_none() {
            let e = keyring::Entry::new("TradingMiu", "cofre").ok()?;
            *k = match e.get_secret() {
                Ok(v) if v.len() == 32 => Some(v),
                // só cria se realmente não existe: chaveiro bloqueado ou recusado não pode apagar a chave antiga
                Err(keyring::Error::NoEntry) if create => {
                    let n: [u8; 32] = rand::random();
                    e.set_secret(&n).ok()?;
                    Some(n.to_vec())
                }
                _ => None,
            };
        }
        Aes256Gcm::new_from_slice(k.as_ref()?).ok()
    }
    pub fn protect(d: &[u8]) -> Option<Vec<u8>> {
        let n: [u8; 12] = rand::random();
        let c = cipher(true)?.encrypt(Nonce::from_slice(&n), d).ok()?;
        Some([n.to_vec(), c].concat())
    }
    pub fn unprotect(d: &[u8]) -> Option<Vec<u8>> {
        if d.len() < 28 { return None; }
        cipher(false)?.decrypt(Nonce::from_slice(&d[..12]), &d[12..]).ok()
    }
}
#[cfg(not(any(windows, target_os = "macos", target_os = "linux")))]
mod dpapi {
    pub fn protect(_: &[u8]) -> Option<Vec<u8>> { None }
    pub fn unprotect(_: &[u8]) -> Option<Vec<u8>> { None }
}

#[tauri::command]
pub fn vault_ok() -> bool {
    dpapi::protect(b"ok").is_some()
}
fn set_in(f: &Path, name: &str, value: &str) -> bool {
    if !name_ok(name) || value.len() > 20000 { return false; }
    let Some(enc) = dpapi::protect(value.as_bytes()) else { return false };
    change(f, |v| { v.insert(name.into(), Value::String(B64.encode(enc))); })
}
fn get_in(f: &Path, name: &str) -> Option<String> {
    if !name_ok(name) { return None; }
    let v = read(f).ok()?;
    let enc = B64.decode(v.get(name)?.as_str()?).ok()?;
    String::from_utf8(dpapi::unprotect(&enc)?).ok()
}
fn del_in(f: &Path, name: &str) -> bool {
    if !name_ok(name) { return false; }
    change(f, |v| { v.remove(name); })
}
#[tauri::command]
pub fn vault_set(app: tauri::AppHandle, name: String, value: String) -> bool {
    file(&app).map(|f| set_in(&f, &name, &value)).unwrap_or(false)
}
#[tauri::command]
pub fn vault_get(app: tauri::AppHandle, name: String) -> Option<String> {
    get_in(&file(&app)?, &name)
}
#[tauri::command]
pub fn vault_del(app: tauri::AppHandle, name: String) -> bool {
    let ok = file(&app).map(|f| del_in(&f, &name)).unwrap_or(false);
    if ok { crate::legacy::forget(&app, &name); }   // a importação do app antigo não pode trazê-la de volta
    ok
}

// só no Windows: no macOS o teste mexeria nas Chaves de verdade do usuário
