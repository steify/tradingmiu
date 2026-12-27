//! Login social no app instalado: abre o navegador do sistema e recebe o código num servidor local de uso único
//! (127.0.0.1:<porta>), como no Electron.
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::Manager;
use tauri_plugin_opener::OpenerExt;
use tokio::sync::oneshot;

const OAUTH_HOSTS: &[&str] = &[
    "tradingmiu.steify.com", "accounts.google.com", "github.com", "login.microsoftonline.com", "www.facebook.com",
    "x.com", "twitter.com", "appleid.apple.com", "oauth.telegram.org",
];

fn page(t: &str, m: &str) -> String {
    format!("<!doctype html><meta charset=\"utf-8\"><title>TradingMiu</title><body style=\"margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#000;color:#d1d4dc;font:15px Segoe UI,sans-serif;text-align:center\"><div><h2>{t}</h2><p style=\"color:#868c98\">{m}</p></div>")
}
fn esc(s: &str) -> String {
    s.replace(['<', '>', '&'], "")
}

/// Sobe o servidor local e chama `done` uma vez com {code} ou {error}. Devolve a porta.
fn listen(ok_title: &'static str, fail_title: &'static str, done: impl FnOnce(Value) + Send + 'static) -> Result<u16, String> {
    let srv = tiny_http::Server::http("127.0.0.1:0").map_err(|e| e.to_string())?;
    let port = srv.server_addr().to_ip().map(|a| a.port()).ok_or("porta")?;
    std::thread::spawn(move || {
        let end = Instant::now() + Duration::from_secs(300);
        let mut done = Some(done);
        while Instant::now() < end {
            let Ok(Some(rq)) = srv.recv_timeout(Duration::from_millis(500)) else { continue };
            let u = url::Url::parse(&format!("http://127.0.0.1{}", rq.url())).ok();
            if u.as_ref().map(|u| u.path()) != Some("/cb") {
                let _ = rq.respond(tiny_http::Response::empty(404));
                continue;
            }
            let q: HashMap<String, String> = u.unwrap().query_pairs().into_owned().collect();
            let (html, r) = match q.get("code") {
                Some(c) => (page(ok_title, "Pode fechar esta aba e voltar ao TradingMiu."), json!({ "code": c })),
                None => {
                    let e = q.get("error").cloned().unwrap_or_else(|| "erro".into());
                    (page(fail_title, &esc(&e)), json!({ "error": e }))
                }
            };
            let h = tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"text/html; charset=utf-8"[..]).unwrap();
            let _ = rq.respond(tiny_http::Response::from_string(html).with_header(h));
            if let Some(d) = done.take() { d(r); }
            return;
        }
        if let Some(d) = done.take() { d(json!({ "error": "tempo esgotado" })); }
    });
    Ok(port)
}

fn focus(win: &tauri::WebviewWindow) {
    let _ = win.unminimize();
    let _ = win.set_focus();
}

#[tauri::command]
pub async fn oauth(app: tauri::AppHandle, window: tauri::WebviewWindow, tpl: String) -> Value {
    let ok_prefix = tpl.strip_prefix("https://tradingmiu.steify.com/api/auth/oauth/")
        .and_then(|r| r.split_once("/start?"))
        .map(|(p, _)| !p.is_empty() && p.chars().all(|c| c.is_ascii_lowercase()))
        .unwrap_or(false);
    if !ok_prefix { return json!({ "error": "url inválida" }); }
    let (tx, rx) = oneshot::channel::<Value>();
    let port = match listen("Login concluído", "Não foi possível entrar", move |r| { let _ = tx.send(r); }) {
        Ok(p) => p,
        Err(_) => return json!({ "error": "porta indisponível" }),
    };
    let _ = app.opener().open_url(tpl.replace("{PORT}", &port.to_string()), None::<&str>);
    let r = rx.await.unwrap_or_else(|_| json!({ "error": "erro" }));
    focus(&window);
    r
}

struct Pending {
    result: Option<Value>,
    waiter: Option<oneshot::Sender<Value>>,
}
fn pending() -> &'static Mutex<HashMap<String, Arc<Mutex<Pending>>>> {
    static P: OnceLock<Mutex<HashMap<String, Arc<Mutex<Pending>>>>> = OnceLock::new();
    P.get_or_init(|| Mutex::new(HashMap::new()))
}

#[tauri::command]
pub fn oauth_listen(app: tauri::AppHandle, window: tauri::WebviewWindow) -> Value {
    let id: String = (0..12).map(|_| format!("{:02x}", rand::random::<u8>())).collect();
    let st = Arc::new(Mutex::new(Pending { result: None, waiter: None }));
    pending().lock().unwrap().insert(id.clone(), st.clone());
    let (id2, label) = (id.clone(), window.label().to_string());
    let res = listen("Conta conectada", "Não foi possível conectar", move |r| {
        pending().lock().unwrap().remove(&id2);
        let mut p = st.lock().unwrap();
        match p.waiter.take() { Some(w) => { let _ = w.send(r); } None => p.result = Some(r) }
        if let Some(w) = app.get_webview_window(&label) { focus(&w); }
    });
    match res {
        Ok(port) => json!({ "id": id, "port": port }),
        Err(_) => { pending().lock().unwrap().remove(&id); json!({ "error": "porta indisponível" }) }
    }
}

#[tauri::command]
pub async fn oauth_wait(app: tauri::AppHandle, id: String, url: String) -> Value {
    let Some(st) = pending().lock().unwrap().get(&id).cloned() else { return json!({ "error": "sessão expirada" }) };
    let host_ok = url::Url::parse(&url).ok().filter(|u| u.scheme() == "https")
        .and_then(|u| u.host_str().map(|h| OAUTH_HOSTS.contains(&h))).unwrap_or(false);
    if !host_ok { return json!({ "error": "url inválida" }); }
    let rx = {
        let mut p = st.lock().unwrap();
        if let Some(r) = p.result.take() { return r; }
        let (tx, rx) = oneshot::channel();
        p.waiter = Some(tx);
        rx
    };
    let _ = app.opener().open_url(url, None::<&str>);
    rx.await.unwrap_or_else(|_| json!({ "error": "erro" }))
}
