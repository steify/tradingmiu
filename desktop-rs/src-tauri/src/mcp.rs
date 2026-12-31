//! Servidor MCP local (agentes de IA como o Claude). Desligado por padrão; liga em Configurações › Geral.
//! Só escuta em 127.0.0.1, exige o token (Bearer), recusa pedidos de páginas da web (Origin) e de outros nomes de host
//! (DNS rebinding). As ferramentas ficam na página (window.tmMcp): cotações, velas, gráficos (com imagem), desenhos, listas, alertas e o catálogo de comandos do app —
//! nada de ordens e nenhuma chave de corretora. O Rust pede à página pelo evento "mcp-call" e recebe por `mcp_reply`.
use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::Read;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{mpsc, Arc, Mutex, OnceLock};
use std::time::Duration;
use subtle::ConstantTimeEq;
use tauri::Emitter;

#[derive(Clone, Default)]
struct Conf { on: bool, port: u16, token: String }
struct St { conf: Conf, srv: Option<Arc<tiny_http::Server>>, err: String }
fn st() -> &'static Mutex<St> {
    static S: OnceLock<Mutex<St>> = OnceLock::new();
    S.get_or_init(|| Mutex::new(St { conf: Conf { on: false, port: 37017, token: String::new() }, srv: None, err: String::new() }))
}
fn waits() -> &'static Mutex<HashMap<u64, mpsc::Sender<Value>>> {
    static W: OnceLock<Mutex<HashMap<u64, mpsc::Sender<Value>>>> = OnceLock::new();
    W.get_or_init(|| Mutex::new(HashMap::new()))
}
static SEQ: AtomicU64 = AtomicU64::new(1);

/// pede à página líder (janela mais antiga) e espera a resposta
fn page(app: &tauri::AppHandle, kind: &str, name: &str, args: &Value) -> Result<Value, String> {
    let label = crate::leader(app).ok_or("O TradingMiu não tem janela aberta")?;
    let id = SEQ.fetch_add(1, Ordering::Relaxed);
    let (tx, rx) = mpsc::channel();
    waits().lock().unwrap().insert(id, tx);
    let _ = app.emit_to(label.as_str(), "mcp-call", json!({ "id": id, "kind": kind, "name": name, "args": args }));
    let r = rx.recv_timeout(Duration::from_secs(90));
    waits().lock().unwrap().remove(&id);
    let v = r.map_err(|_| "tempo esgotado esperando o app".to_string())?;
    if let Some(e) = v.get("error").and_then(|e| e.as_str()) { return Err(e.to_string()); }
    Ok(v.get("result").cloned().unwrap_or(Value::Null))
}

#[tauri::command]
pub fn mcp_reply(id: u64, value: Value) {
    if let Some(tx) = waits().lock().unwrap().remove(&id) { let _ = tx.send(value); }
}

fn one(app: &tauri::AppHandle, m: &Value) -> Option<Value> {
    if !m.is_object() { return Some(json!({ "jsonrpc": "2.0", "id": null, "error": { "code": -32600, "message": "Invalid Request" } })); }
    let notif = m.get("id").is_none();
    let id = m.get("id").cloned().unwrap_or(Value::Null);
    let ok = |r: Value| if notif { None } else { Some(json!({ "jsonrpc": "2.0", "id": id, "result": r })) };
    let fail = |c: i64, msg: String| if notif { None } else { Some(json!({ "jsonrpc": "2.0", "id": id, "error": { "code": c, "message": msg } })) };
    let p = m.get("params").cloned().unwrap_or(json!({}));
    match m.get("method").and_then(|x| x.as_str()).unwrap_or("") {
        "initialize" => ok(json!({
            "protocolVersion": p.get("protocolVersion").and_then(|v| v.as_str()).unwrap_or("2025-06-18"),
            "capabilities": { "tools": { "listChanged": false } },
            "serverInfo": { "name": "tradingmiu", "title": "TradingMiu", "version": app.package_info().version.to_string() },
            "instructions": "Gráficos, cotações, velas, indicadores, Pine e alertas do TradingMiu aberto neste computador. Para comandar o app (layouts, grade, período, entradas dos indicadores, scripts, testador, replay, telas), veja list_commands e use run_command; confira o resultado com get_chart_state ou get_chart_image. Não envia ordens e não acessa chaves de corretora."
        })),
        "ping" => ok(json!({})),
        "tools/list" => match page(app, "list", "", &Value::Null) { Ok(t) => ok(json!({ "tools": t })), Err(e) => fail(-32603, e) },
        "tools/call" => {
            let name = p.get("name").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let args = p.get("arguments").cloned().unwrap_or(json!({}));
            match page(app, "call", &name, &args) { Ok(r) => ok(r), Err(e) => fail(-32603, e) }
        }
        other => fail(-32601, format!("Método não suportado: {other}")),
    }
}

fn stop() {
    let mut s = st().lock().unwrap();
    if let Some(srv) = s.srv.take() { srv.unblock(); }
}

fn start(app: tauri::AppHandle) -> Value {
    stop();
    let conf = { let mut s = st().lock().unwrap(); s.err.clear(); s.conf.clone() };
    let tok_ok = conf.token.strip_prefix("tml_").map(|h| h.len() >= 32 && h.chars().all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase())).unwrap_or(false);
    if !conf.on || !tok_ok { return json!({ "ok": false, "on": false }); }
    let port = conf.port;
    let srv = match tiny_http::Server::http(("127.0.0.1", port)) {
        Ok(s) => Arc::new(s),
        Err(e) => {
            let msg = if e.to_string().to_lowercase().contains("in use") { format!("porta {port} em uso") } else { e.to_string() };
            st().lock().unwrap().err = msg.clone();
            return json!({ "ok": false, "on": true, "port": port, "error": msg });
        }
    };
    st().lock().unwrap().srv = Some(srv.clone());
    let want = format!("Bearer {}", conf.token);
    std::thread::spawn(move || {
        for mut rq in srv.incoming_requests() {
            let hdr = |n: &str| rq.headers().iter().find(|h| h.field.as_str().as_str().eq_ignore_ascii_case(n)).map(|h| h.value.as_str().to_string());
            let send = |rq: tiny_http::Request, st: u16, body: Option<Value>, extra: Option<(&str, &str)>| {
                let mut r = tiny_http::Response::from_string(body.map(|b| b.to_string()).unwrap_or_default()).with_status_code(st)
                    .with_header(tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"application/json"[..]).unwrap())
                    .with_header(tiny_http::Header::from_bytes(&b"Cache-Control"[..], &b"no-store"[..]).unwrap());
                if let Some((k, v)) = extra { r = r.with_header(tiny_http::Header::from_bytes(k.as_bytes(), v.as_bytes()).unwrap()); }
                let _ = rq.respond(r);
            };
            let host = hdr("Host").unwrap_or_default();
            if host != format!("127.0.0.1:{port}") && host != format!("localhost:{port}") { send(rq, 403, Some(json!({ "error": "host" })), None); continue; }
            if hdr("Origin").is_some() { send(rq, 403, Some(json!({ "error": "Pedidos de páginas da web não são aceitos" })), None); continue; }
            if rq.url().split('?').next() != Some("/mcp") { send(rq, 404, Some(json!({ "error": "Use /mcp" })), None); continue; }
            let got = hdr("Authorization").unwrap_or_default();
            if got.len() != want.len() || !bool::from(got.as_bytes().ct_eq(want.as_bytes())) {
                send(rq, 401, Some(json!({ "error": "Token inválido" })), Some(("WWW-Authenticate", "Bearer"))); continue;
            }
            match rq.method() {
                tiny_http::Method::Delete => { send(rq, 204, None, None); continue; }
                tiny_http::Method::Post => {}
                _ => { send(rq, 405, Some(json!({ "error": "Use POST" })), Some(("Allow", "POST"))); continue; }
            }
            let mut body = String::new();
            if rq.as_reader().take(2_000_001).read_to_string(&mut body).is_err() || body.len() > 2_000_000 { send(rq, 413, None, None); continue; }
            let Ok(msg) = serde_json::from_str::<Value>(&body) else {
                send(rq, 400, Some(json!({ "jsonrpc": "2.0", "id": null, "error": { "code": -32700, "message": "Parse error" } })), None); continue;
            };
            let arr: Vec<Value> = match &msg { Value::Array(a) => a.iter().take(20).cloned().collect(), v => vec![v.clone()] };
            let out: Vec<Value> = arr.iter().filter_map(|m| one(&app, m)).collect();
            if out.is_empty() { send(rq, 202, None, None); continue; }
            let body = if msg.is_array() { Value::Array(out) } else { out.into_iter().next().unwrap() };
            send(rq, 200, Some(body), None);
        }
    });
    json!({ "ok": true, "on": true, "port": port })
}

#[tauri::command]
pub fn mcp_set(app: tauri::AppHandle, c: Option<Value>) -> Value {
    let c = c.unwrap_or(json!({}));
    let port = c.get("port").and_then(|p| p.as_f64()).map(|p| p.round() as i64).filter(|p| (1024..=65535).contains(p)).unwrap_or(37017) as u16;
    st().lock().unwrap().conf = Conf {
        on: c.get("on").and_then(|v| v.as_bool()).unwrap_or(false),
        port,
        token: c.get("token").and_then(|v| v.as_str()).unwrap_or("").to_string(),
    };
    start(app)
}

#[tauri::command]
pub fn mcp_status() -> Value {
    let s = st().lock().unwrap();
    let mut v = json!({ "ok": s.srv.is_some(), "on": s.conf.on, "port": s.conf.port });
    if !s.err.is_empty() { v["error"] = json!(s.err); }
    v
}
