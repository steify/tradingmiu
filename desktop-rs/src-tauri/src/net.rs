//! Rede: as mesmas regras do main.js do Electron.
//! - `http_get`: só APIs públicas de mercado da lista; Yahoo e calendário do TradingView com cabeçalhos próprios;
//!   Binance com fila única que respeita o "peso" por minuto (evita o 429 e o bloqueio 418 do IP).
//! - `http_post`: só o token do WebSocket público da KuCoin.
//! - `xfetch`: chamadas assinadas às corretoras do CCXT (só os domínios do vendor/ccxt-hosts.json).
use serde::Serialize;
use serde_json::{Map, Value};
use std::collections::{HashMap, HashSet};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::sync::Semaphore;

const ALLOWED: &[&str] = &[
    "fapi.binance.com", "dapi.binance.com", "api.binance.com", "api.bybit.com", "www.okx.com", "api.bitget.com", "open-api.bingx.com",
    "api.coingecko.com", "query1.finance.yahoo.com", "economic-calendar.tradingview.com", "api.coinbase.com",
    "api.binance.us", "api.alternative.me", "gamma-api.polymarket.com", "clob.polymarket.com", "api.elections.kalshi.com",
    "api.bcb.gov.br", "api.upbit.com", "api.gateio.ws", "api.kucoin.com", "api.mexc.com", "contract.mexc.com",
    "api.huobi.pro", "api.crypto.com", "api-pub.bitfinex.com", "api.kraken.com", "api.gemini.com", "api.deepcoin.com",
    "api.poloniex.com", "api.foxbit.com.br", "api.mercadobitcoin.net", "sapi.xt.com", "www.deribit.com",
    "api.geckoterminal.com", "fapi.asterdex.com", "api.primexbt.com",
];
const UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) TradingMiu";

pub fn client() -> &'static reqwest::Client {
    static C: OnceLock<reqwest::Client> = OnceLock::new();
    C.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent(UA)
            .timeout(Duration::from_secs(30))
            .build()
            .expect("cliente http")
    })
}

/// Chamadas às corretoras: a chave da API vai em cabeçalhos próprios (X-MBX-APIKEY, OK-ACCESS-KEY…), que o reqwest levaria junto
/// num redirecionamento para outro servidor. Aqui só segue dentro do mesmo endereço; fora dele, devolve a resposta 3xx.
fn same_host_only() -> reqwest::redirect::Policy {
    reqwest::redirect::Policy::custom(|a| {
        let same = a.previous().first().is_some_and(|p| {
            let u = a.url();
            p.scheme() == u.scheme() && p.host_str() == u.host_str() && p.port_or_known_default() == u.port_or_known_default()
        });
        if same && a.previous().len() <= 5 { a.follow() } else { a.stop() }
    })
}
fn signed_client() -> &'static reqwest::Client {
    static C: OnceLock<reqwest::Client> = OnceLock::new();
    C.get_or_init(|| {
        reqwest::Client::builder().user_agent(UA).timeout(Duration::from_secs(30)).redirect(same_host_only()).build().expect("cliente http")
    })
}

#[derive(Serialize)]
pub struct Resp {
    status: u16,
    body: String,
    #[serde(rename = "retryAfter", skip_serializing_if = "Option::is_none")]
    retry_after: Option<u64>,
}

/* ---------- fila da Binance ---------- */
struct Bn {
    until: u64,
    used: u64,
    min: u64,
}
fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}
fn bn_budget(h: &str) -> Option<u64> {
    match h {
        "fapi.binance.com" | "dapi.binance.com" => Some(1200),
        "api.binance.com" => Some(3000),
        _ => None,
    }
}
fn bn_state() -> &'static Mutex<HashMap<String, Bn>> {
    static S: OnceLock<Mutex<HashMap<String, Bn>>> = OnceLock::new();
    S.get_or_init(|| Mutex::new(HashMap::new()))
}
fn bn_sem(h: &str) -> &'static Semaphore {
    static F: OnceLock<Semaphore> = OnceLock::new();
    static S: OnceLock<Semaphore> = OnceLock::new();
    if h == "fapi.binance.com" { F.get_or_init(|| Semaphore::new(3)) } else { S.get_or_init(|| Semaphore::new(3)) }
}

fn err(m: impl ToString) -> String {
    m.to_string()
}

#[tauri::command]
pub async fn http_get(url: String) -> Result<Resp, String> {
    let u = url::Url::parse(&url).map_err(err)?;
    let host = u.host_str().unwrap_or("").to_string();
    if u.scheme() != "https" || !ALLOWED.contains(&host.as_str()) {
        return Err(format!("Servidor não permitido: {host}"));
    }
    let mut rq = client().get(u.as_str());
    match host.as_str() {
        "query1.finance.yahoo.com" => rq = rq.header("User-Agent", "Mozilla/5.0"),
        "economic-calendar.tradingview.com" => {
            rq = rq
                .header("Origin", "https://www.tradingview.com")
                .header("Referer", "https://www.tradingview.com/")
                .header("User-Agent", "Mozilla/5.0")
        }
        _ => {}
    }
    let Some(budget) = bn_budget(&host) else {
        return match rq.send().await {
            Ok(r) => { let status = r.status().as_u16(); Ok(Resp { status, body: r.text().await.unwrap_or_default(), retry_after: None }) }
            Err(e) => Ok(Resp { status: 0, body: e.to_string(), retry_after: None }),
        };
    };
    let _permit = bn_sem(&host).acquire().await.map_err(err)?;
    loop {
        let wait = {
            let mut m = bn_state().lock().unwrap();
            let st = m.entry(host.clone()).or_insert(Bn { until: 0, used: 0, min: 0 });
            let now = now_ms();
            let min = now / 60000;
            if st.min != min { st.min = min; st.used = 0; }
            if st.until > now {
                return Ok(Resp { status: 418, body: String::new(), retry_after: Some((st.until - now).div_ceil(1000)) });
            }
            if st.used < budget { 0 } else { 60000 - now % 60000 + 300 }
        };
        if wait == 0 { break; }
        tokio::time::sleep(Duration::from_millis(wait)).await;
    }
    let r = match rq.send().await {
        Ok(r) => r,
        Err(e) => return Ok(Resp { status: 0, body: e.to_string(), retry_after: None }),
    };
    let status = r.status().as_u16();
    let used: u64 = r.headers().get("x-mbx-used-weight-1m").and_then(|v| v.to_str().ok()).and_then(|v| v.parse().ok()).unwrap_or(0);
    let ra: Option<u64> = r.headers().get("retry-after").and_then(|v| v.to_str().ok()).and_then(|v| v.parse().ok());
    {
        let mut m = bn_state().lock().unwrap();
        if let Some(st) = m.get_mut(&host) {
            if used > 0 { st.used = used; st.min = now_ms() / 60000; }
            if status == 418 || status == 429 {
                let secs = ra.unwrap_or(if status == 418 { 300 } else { 60 });
                st.until = now_ms() + secs * 1000;
                return Ok(Resp { status, body: String::new(), retry_after: Some(secs) });
            }
        }
    }
    Ok(Resp { status, body: r.text().await.unwrap_or_default(), retry_after: None })
}

#[tauri::command]
pub async fn http_post(url: String) -> Result<Resp, String> {
    if url != "https://api.kucoin.com/api/v1/bullet-public" {
        return Err("Servidor não permitido".into());
    }
    let r = client().post(&url).send().await.map_err(err)?;
    let status = r.status().as_u16();
    Ok(Resp { status, body: r.text().await.unwrap_or_default(), retry_after: None })
}

/* ---------- corretoras do CCXT ---------- */
fn xhosts(app: &tauri::AppHandle) -> &'static HashSet<String> {
    static H: OnceLock<HashSet<String>> = OnceLock::new();
    H.get_or_init(|| {
        app.asset_resolver()
            .get("vendor/ccxt-hosts.json".into())
            .and_then(|a| serde_json::from_slice::<Vec<String>>(&a.bytes).ok())
            .map(|v| v.into_iter().map(|s| s.to_lowercase()).collect())
            .unwrap_or_default()
    })
}

#[tauri::command]
pub async fn xfetch(app: tauri::AppHandle, url: String, opt: Option<Value>) -> Value {
    let fail = |m: &str| serde_json::json!({ "status": 0, "error": m });
    let Ok(u) = url::Url::parse(&url) else { return fail("url inválida") };
    let host = u.host_str().unwrap_or("").to_lowercase();
    if u.scheme() != "https" || !xhosts(&app).contains(&host) {
        return fail("corretora não permitida");
    }
    let o = opt.unwrap_or(Value::Null);
    let method = o.get("method").and_then(|m| m.as_str()).unwrap_or("GET").to_uppercase();
    let m = match method.as_str() {
        "GET" => reqwest::Method::GET,
        "POST" => reqwest::Method::POST,
        "PUT" => reqwest::Method::PUT,
        "DELETE" => reqwest::Method::DELETE,
        _ => return fail("método inválido"),
    };
    let mut rq = signed_client().request(m, u.as_str());
    if let Some(Value::Object(h)) = o.get("headers") {
        for (k, v) in h {
            if let Some(s) = v.as_str() { rq = rq.header(k.as_str(), s); } else if !v.is_null() { rq = rq.header(k.as_str(), v.to_string()); }
        }
    }
    if method != "GET" {
        match o.get("body") {
            Some(Value::String(s)) => rq = rq.body(s.clone()),
            Some(Value::Null) | None => {}
            Some(v) => rq = rq.body(v.to_string()),
        }
    }
    match rq.send().await {
        Ok(r) => {
            let status = r.status().as_u16();
            let status_text = r.status().canonical_reason().unwrap_or("").to_string();
            let mut headers = Map::new();
            for (k, v) in r.headers() {
                headers.insert(k.as_str().to_string(), Value::String(v.to_str().unwrap_or("").to_string()));
            }
            let body = r.text().await.unwrap_or_default();
            serde_json::json!({ "status": status, "statusText": status_text, "headers": headers, "body": body })
        }
        Err(e) => fail(&e.to_string()),
    }
}

/* ---------- API do TradingMiu ----------
   As chamadas da página à API saem pelo Rust (sem CORS), com a resposta em partes: o canal de alertas (SSE) fica aberto. */
const API: &str = "https://tradingmiu.steify.com/api/";

/// sem limite total (downloads e SSE), mas desiste se nada chegar em 70 s (o servidor manda um ping a cada 25 s)
pub fn stream_client() -> &'static reqwest::Client {
    static C: OnceLock<reqwest::Client> = OnceLock::new();
    C.get_or_init(|| {
        reqwest::Client::builder().user_agent(UA).connect_timeout(Duration::from_secs(20)).read_timeout(Duration::from_secs(70)).build().expect("cliente http")
    })
}
fn aborts() -> &'static Mutex<HashMap<String, tokio::sync::oneshot::Sender<()>>> {
    static A: OnceLock<Mutex<HashMap<String, tokio::sync::oneshot::Sender<()>>>> = OnceLock::new();
    A.get_or_init(|| Mutex::new(HashMap::new()))
}

#[tauri::command]
pub async fn api_fetch(id: String, url: String, method: String, headers: HashMap<String, String>, body: Option<String>,
    ch: tauri::ipc::Channel<tauri::ipc::InvokeResponseBody>) -> Result<(), String> {
    use tauri::ipc::InvokeResponseBody as B;
    let u = url::Url::parse(&url).map_err(err)?;
    if !u.as_str().starts_with(API) { return Err("Servidor não permitido".into()); }
    let m = reqwest::Method::from_bytes(method.to_uppercase().as_bytes()).map_err(err)?;
    let mut rq = stream_client().request(m, u.as_str());
    for (k, v) in &headers { rq = rq.header(k, v); }
    if let Some(b) = body { rq = rq.body(b); }
    let (tx, rx) = tokio::sync::oneshot::channel();
    aborts().lock().unwrap().insert(id.clone(), tx);
    let js = |v: Value| B::Json(v.to_string());
    let run = async {
        let mut r = rq.send().await.map_err(err)?;
        let h: Vec<(String, String)> = r.headers().iter().map(|(k, v)| (k.to_string(), v.to_str().unwrap_or("").to_string())).collect();
        ch.send(js(serde_json::json!({ "status": r.status().as_u16(), "statusText": r.status().canonical_reason().unwrap_or(""), "headers": h }))).map_err(err)?;
        while let Some(c) = r.chunk().await.map_err(err)? { ch.send(B::Raw(c.to_vec())).map_err(err)?; }
        Ok::<(), String>(())
    };
    let r = tokio::select! { r = run => r, _ = rx => Err("cancelado".into()) };
    aborts().lock().unwrap().remove(&id);
    let _ = ch.send(js(match r { Ok(()) => serde_json::json!({ "end": true }), Err(e) => serde_json::json!({ "error": e }) }));
    Ok(())
}
#[tauri::command]
pub fn api_abort(id: String) {
    if let Some(tx) = aborts().lock().unwrap().remove(&id) { let _ = tx.send(()); }
}
