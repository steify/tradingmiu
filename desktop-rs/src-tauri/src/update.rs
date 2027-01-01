//! Atualizações: o app avisa e a pessoa decide (nunca baixa nem instala sozinho), como no app antigo.
//! Consulta /api/app/downloads/<plataforma>, baixa o instalador por HTTPS, confere o SHA-256 informado pela API e abre o
//! instalador só se a assinatura (Ed25519, chave privada fora do servidor) bater com uma das chaves de update-keys.txt: quem
//! invadir o servidor troca o arquivo e o SHA-256, mas não consegue assinar. O instalador troca os arquivos e reabre o app. No macOS (sem assinatura da Apple) só avisa e abre a página.
//! No Linux, o AppImage troca o próprio arquivo e reabre (mesma assinatura); no pacote .deb, avisa e abre a página de downloads.
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::io::Write;
use std::path::PathBuf;
use std::sync::{atomic::{AtomicBool, Ordering}, Mutex, OnceLock};
use std::time::Duration;
use tauri::Emitter;
use tauri_plugin_opener::OpenerExt;

const HOST: &str = "https://tradingmiu.steify.com";
const PLAT: &str = if cfg!(target_os = "macos") { "macos" } else if cfg!(target_os = "linux") { "linux" } else { "windows" };

/// o arquivo .AppImage em uso (Linux), quando dá para trocá-lo
fn appimage() -> Option<PathBuf> {
    if !cfg!(target_os = "linux") { return None; }
    let p = PathBuf::from(std::env::var_os("APPIMAGE")?);
    let probe = p.parent()?.join(format!(".tm-upd-{:08x}", rand::random::<u32>()));
    std::fs::File::create(&probe).ok()?;
    let _ = std::fs::remove_file(&probe);
    p.is_file().then_some(p)
}
/// só avisa e abre a página de downloads (macOS, pacote .deb, pasta sem permissão de escrita)
fn manual() -> bool { PLAT == "macos" || (PLAT == "linux" && appimage().is_none()) }

#[derive(Default)]
struct St { state: Value, info: Option<Value>, file: Option<(PathBuf, String)> }   // arquivo já baixado e o SHA-256 dele
fn st() -> &'static Mutex<St> {
    static S: OnceLock<Mutex<St>> = OnceLock::new();
    S.get_or_init(|| Mutex::new(St::default()))
}
/// linha no fim das notas da versão: "tm-assinatura: <base64>" (a API não tem um campo para isso)
const SIG: &str = "tm-assinatura:";
fn keys() -> Vec<Vec<u8>> {
    use base64::Engine;
    include_str!("../update-keys.txt").trim_start_matches('\u{feff}').lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with('#'))
        .map(|l| base64::engine::general_purpose::STANDARD.decode(l).ok().filter(|k| k.len() == 32).expect("update-keys.txt: chave inválida")).collect()
}
fn clean_notes(n: &str) -> String { n.lines().filter(|l| !l.trim().starts_with(SIG)).collect::<Vec<_>>().join("\n").trim().to_string() }
/// a assinatura cobre a plataforma, a versão e o SHA-256: um instalador antigo não passa por versão nova
fn signed(keys: &[Vec<u8>], plat: &str, ver: &str, sha: &str, notes: &str) -> bool {
    use base64::Engine;
    let msg = format!("tradingmiu-update\n{plat}\n{ver}\n{sha}");
    notes.lines().filter_map(|l| l.trim().strip_prefix(SIG)).filter_map(|s| base64::engine::general_purpose::STANDARD.decode(s.trim()).ok())
        .any(|sig| keys.iter().any(|k| ring::signature::UnparsedPublicKey::new(&ring::signature::ED25519, k).verify(msg.as_bytes(), &sig).is_ok()))
}
static BUSY: AtomicBool = AtomicBool::new(false);

/// versão do app, com a letra das versões de teste (1.0.5a), que vem de TM_TESTE ao compilar
pub fn ver(app: &tauri::AppHandle) -> String { format!("{}{}", app.package_info().version, option_env!("TM_TESTE").unwrap_or("")) }
fn num(v: &str) -> u64 {
    v.trim_end_matches(|c: char| c.is_ascii_lowercase()).split(['.', '-']).take(3).chain(["0", "0", "0"]).take(3).fold(0, |a, x| a * 1000 + x.parse::<u64>().unwrap_or(0))
}
/// a final (1.0.5) também é mais nova que a versão de teste de mesmo número (1.0.5a)
fn newer(remote: &str, local: &str) -> bool {
    let test = |v: &str| v.ends_with(|c: char| c.is_ascii_lowercase());
    num(remote) > num(local) || (num(remote) == num(local) && test(local) && !test(remote))
}
fn api() -> String {
    // só no build de desenvolvimento: servidor de teste do autoteste
    #[cfg(debug_assertions)]
    if let Ok(u) = std::env::var("TM_UPD_API") { return u; }
    format!("{HOST}/api/app/downloads/{PLAT}")
}
fn send(app: &tauri::AppHandle, mut s: Value) {
    s["version"] = json!(ver(app));
    st().lock().unwrap().state = s.clone();
    let _ = app.emit("upd", s);
}
fn state() -> String { st().lock().unwrap().state["state"].as_str().unwrap_or("").to_string() }
fn busy() -> bool { matches!(state().as_str(), "downloading" | "ready") }

async fn check(app: &tauri::AppHandle) {
    if busy() || BUSY.swap(true, Ordering::SeqCst) { return; }
    send(app, json!({ "state": "checking" }));
    let r: Result<Option<Value>, String> = async {
        let r = crate::net::client().get(api()).send().await.map_err(|e| e.to_string())?;
        if r.status().as_u16() == 404 { return Ok(None); }
        if !r.status().is_success() { return Err(format!("HTTP {}", r.status().as_u16())); }
        serde_json::from_str(&r.text().await.map_err(|e| e.to_string())?).map(Some).map_err(|e| e.to_string())
    }.await;
    BUSY.store(false, Ordering::SeqCst);
    match r {
        Err(e) => send(app, json!({ "state": "error", "msg": e.chars().take(200).collect::<String>() })),
        Ok(d) => {
            let d = d.filter(|d| d["url"].is_string() && newer(d["version"].as_str().unwrap_or(""), &ver(app)));
            let msg = match &d {
                None => json!({ "state": "latest" }),
                Some(d) => json!({ "state": if manual() { "available-mac" } else { "available" }, "next": d["version"], "notes": clean_notes(d["notes"].as_str().unwrap_or("")) }),
            };
            { let mut s = st().lock().unwrap(); s.info = d; s.file = None; }   // outra versão pode ter saído: baixa e confere de novo
            send(app, msg);
        }
    }
}

fn allowed(u: &str) -> bool {
    if cfg!(debug_assertions) && u.starts_with("http://127.0.0.1:") { return true; }
    u.starts_with(&format!("{HOST}/"))
}
fn sha_of(f: &std::path::Path) -> Option<String> {
    let (mut h, mut r) = (Sha256::new(), std::fs::File::open(f).ok()?);
    std::io::copy(&mut r, &mut h).ok()?;
    Some(h.finalize().iter().map(|b| format!("{b:02x}")).collect())
}
async fn download(app: &tauri::AppHandle) -> Result<(PathBuf, String), String> {
    let d = st().lock().unwrap().info.clone().ok_or("sem versão nova")?;
    let (url, next) = (d["url"].as_str().unwrap_or("").to_string(), d["version"].as_str().unwrap_or("").to_string());
    let sha = d["sha256"].as_str().unwrap_or("").to_lowercase();
    if !allowed(&url) || !next.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-')) { return Err("endereço não permitido".into()); }
    if sha.len() != 64 { return Err("sem SHA-256 para conferir o arquivo".into()); }
    let (keys, notes) = (keys(), d["notes"].as_str().unwrap_or(""));
    if !keys.is_empty() && !signed(&keys, PLAT, &next, &sha, notes) { return Err("atualização sem assinatura válida: não foi instalada".into()); }
    let notes = clean_notes(notes);
    let mut r = crate::net::stream_client().get(&url).send().await.map_err(|e| e.to_string())?;
    if !r.status().is_success() { return Err(format!("HTTP {}", r.status().as_u16())); }
    let total = r.content_length().unwrap_or(0);
    // pasta só desta atualização, criada agora, para ninguém trocar o arquivo no caminho
    let dir = std::env::temp_dir().join(format!("tradingmiu-upd-{:016x}", rand::random::<u64>()));
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let file = dir.join(if PLAT == "linux" { format!("TradingMiu-{next}.AppImage") } else { format!("TradingMiu-Setup-{next}.exe") });
    let mut out = std::fs::File::create(&file).map_err(|e| e.to_string())?;
    let (mut h, mut got, mut last) = (Sha256::new(), 0u64, 101u64);
    while let Some(c) = r.chunk().await.map_err(|e| e.to_string())? {
        h.update(&c); out.write_all(&c).map_err(|e| e.to_string())?; got += c.len() as u64;
        let pct = if total > 0 { (got * 100 / total).min(99) } else { 0 };
        if pct != last { last = pct; send(app, json!({ "state": "downloading", "next": next, "notes": notes, "pct": pct })); }
    }
    drop(out);
    let hex: String = h.finalize().iter().map(|b| format!("{b:02x}")).collect();
    if hex != sha { let _ = std::fs::remove_dir_all(&dir); return Err("arquivo corrompido (sha256)".into()); }
    Ok((file, sha))
}

/// Linux: põe o arquivo novo no lugar do AppImage em uso (troca atômica, na mesma pasta) e reabre quando este processo sair
#[cfg(target_os = "linux")]
fn swap(new: &std::path::Path, cur: &std::path::Path) -> std::io::Result<()> {
    use std::os::unix::fs::PermissionsExt;
    let tmp = cur.with_file_name(format!(".{}.novo", cur.file_name().and_then(|n| n.to_str()).unwrap_or("TradingMiu")));
    let r = std::fs::copy(new, &tmp)
        .and_then(|_| std::fs::set_permissions(&tmp, std::fs::Permissions::from_mode(0o755)))
        .and_then(|_| std::fs::rename(&tmp, cur));
    if r.is_err() { let _ = std::fs::remove_file(&tmp); }
    r
}
#[cfg(target_os = "linux")]
fn install(app: &tauri::AppHandle, file: &PathBuf) {
    let r = appimage().ok_or_else(|| std::io::Error::other("AppImage sem permissão de escrita")).and_then(|cur| {
        swap(file, &cur)?;
        if let Some(d) = file.parent() { let _ = std::fs::remove_dir_all(d); }
        // o app é de instância única: o novo só pode abrir depois que este fechar. Sem as variáveis do AppImage antigo
        std::process::Command::new("/bin/sh")
            .args(["-c", "while kill -0 \"$1\" 2>/dev/null; do sleep 0.2; done; exec \"$2\"", "sh"])
            .arg(std::process::id().to_string()).arg(&cur)
            .env_remove("LD_LIBRARY_PATH").env_remove("APPDIR").env_remove("APPIMAGE")
            .spawn().map(|_| ())
    });
    match r {
        Ok(_) => crate::quit(app),
        Err(e) => send(app, json!({ "state": "error", "msg": e.to_string() })),
    }
}
#[cfg(not(target_os = "linux"))]
fn install(app: &tauri::AppHandle, file: &PathBuf) {
    // /P: só a barra de progresso; /R: reabre o app no fim; /UPDATE: mantém atalhos e preferências
    match std::process::Command::new(file).args(["/P", "/R", "/UPDATE"]).spawn() {
        Ok(_) => crate::quit(app),
        Err(e) => send(app, json!({ "state": "error", "msg": e.to_string() })),
    }
}

#[tauri::command]
pub fn upd_get(app: tauri::AppHandle) -> Value {
    let s = st().lock().unwrap().state.clone();
    if s.is_null() { json!({ "state": "idle", "version": ver(&app) }) } else { s }
}
#[tauri::command]
pub async fn upd_check(app: tauri::AppHandle) -> bool { check(&app).await; true }
#[tauri::command]
pub async fn upd_install(app: tauri::AppHandle) -> bool {
    if state() == "available-mac" { let _ = app.opener().open_url(format!("{HOST}/downloads"), None::<&str>); return true; }
    if state() == "downloading" { return true; }
    // já baixado: confere de novo, porque o arquivo ficou na pasta temporária
    let ready = st().lock().unwrap().file.take().filter(|(f, sha)| sha_of(f).as_ref() == Some(sha));
    let f = match ready { Some((f, _)) => f, None => {
        let next = st().lock().unwrap().info.clone().map(|d| d["version"].clone()).unwrap_or(Value::Null);
        send(&app, json!({ "state": "downloading", "next": next, "pct": 0 }));
        match download(&app).await {
            Ok((f, sha)) => { send(&app, json!({ "state": "ready", "next": next })); st().lock().unwrap().file = Some((f.clone(), sha)); f }
            Err(e) => { send(&app, json!({ "state": "error", "next": next, "msg": e })); return false; }
        }
    } };
    install(&app, &f);
    true
}

/// confere ao abrir, a cada 4 h e na hora em que o servidor avisa que há versão nova (SSE em /api/app/events)
pub fn start(app: &tauri::AppHandle) {
    let a = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(8)).await;
        loop { check(&a).await; tokio::time::sleep(Duration::from_secs(4 * 3600)).await; }
    });
    let a = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut delay = 5;
        loop {
            if let Ok(mut r) = crate::net::stream_client().get(format!("{HOST}/api/app/events")).header("Accept", "text/event-stream").send().await {
                if r.status().is_success() {
                    delay = 5;
                    let mut buf = String::new();
                    while let Ok(Some(c)) = r.chunk().await {
                        buf.push_str(&String::from_utf8_lossy(&c));
                        while let Some(i) = buf.find("\n\n") {
                            let ev: String = buf.drain(..i + 2).collect();
                            if !ev.lines().any(|l| l.trim_end() == "event: update" || l.trim_end() == "event:update") { continue; }
                            let d: Value = ev.lines().find_map(|l| l.strip_prefix("data:")).and_then(|l| serde_json::from_str(l.trim()).ok()).unwrap_or(Value::Null);
                            if d["platform"] == PLAT && newer(d["version"].as_str().unwrap_or(""), &ver(&a)) {
                                tokio::time::sleep(Duration::from_millis(2000 + rand::random::<u64>() % 8000)).await;
                                check(&a).await;
                            }
                        }
                        if buf.len() > 100_000 { buf.clear(); }
                    }
                }
            }
            tokio::time::sleep(Duration::from_secs(delay)).await;
            delay = (delay * 2).min(300);
        }
    });
}
