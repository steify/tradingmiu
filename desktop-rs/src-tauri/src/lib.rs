//! TradingMiu para desktop em Rust (Tauri 2) — 1ª etapa da migração do Electron.
//! A página (index.html) é a mesma do Electron, do Android e do site; aqui fica só a "casca" do Windows, do macOS e do Linux:
//! janelas e abas com a sessão, rede sem CORS para as corretoras, cofre das chaves, MCP local, login social,
//! notificações, iniciar com o sistema e a renderização (GPU). A página fala com o Rust pelo `window.mgApi`
//! (shim.js), com a mesma interface do preload do Electron.
mod legacy;
mod mcp;
mod net;
mod oauth;
mod place;
mod update;
mod vault;

use place::{Bounds, Mon, Place};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet, VecDeque};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;
use tauri::{Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_opener::OpenerExt;

const SHIM: &str = include_str!("../shim.js");

/* ---------------- estado ---------------- */
#[derive(Clone, Default, Serialize, Deserialize)]
struct SessWin { tabs: Vec<String>, active: String, #[serde(default)] side: String, #[serde(default, skip_serializing)] bounds: Option<Bounds>, #[serde(default)] place: Option<Place>, #[serde(default)] max: bool }
#[derive(Default, Serialize, Deserialize)]
struct Session { windows: Vec<SessWin> }
#[derive(Clone, Default)]
struct WinSt { tabs: Vec<String>, active: String, side: String, place: Option<Place>, max: bool }

struct Shared {
    order: Mutex<Vec<String>>,                 // janelas na ordem em que abriram (a 1ª é a "líder" dos alertas)
    win: Mutex<HashMap<String, WinSt>>,
    no_ask: Mutex<HashSet<String>>,
    asking: Mutex<HashSet<String>>,
    ask_wait: Mutex<HashMap<u64, (String, bool)>>,  // id -> (janela, já respondeu?)
    quitting: AtomicBool,
    lang: Mutex<String>,
    gpu: Mutex<String>,
    notified: Mutex<VecDeque<String>>,
    save_gen: AtomicU64,
    flushed: Mutex<HashSet<String>>,         // janelas que já gravaram tudo e podem fechar
    flush_wait: Mutex<HashSet<u64>>,
}
fn sh() -> &'static Shared {
    static S: OnceLock<Shared> = OnceLock::new();
    S.get_or_init(|| Shared {
        order: Mutex::new(vec![]), win: Mutex::new(HashMap::new()), no_ask: Mutex::new(HashSet::new()),
        asking: Mutex::new(HashSet::new()), ask_wait: Mutex::new(HashMap::new()), quitting: AtomicBool::new(false),
        lang: Mutex::new("pt".into()), gpu: Mutex::new("safe".into()), notified: Mutex::new(VecDeque::new()),
        save_gen: AtomicU64::new(0), flushed: Mutex::new(HashSet::new()), flush_wait: Mutex::new(HashSet::new()),
    })
}
static WIN_SEQ: AtomicU64 = AtomicU64::new(0);
static ASK_SEQ: AtomicU64 = AtomicU64::new(0);
static FLUSH_SEQ: AtomicU64 = AtomicU64::new(0);

pub(crate) fn data_dir(app: &tauri::AppHandle) -> PathBuf {
    app.path().app_data_dir().unwrap_or_else(|_| PathBuf::from("."))
}
fn read_json<T: for<'a> Deserialize<'a> + Default>(p: PathBuf) -> T {
    std::fs::read(p).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
}
pub(crate) fn write_file(p: PathBuf, v: &impl Serialize) {
    if let Some(d) = p.parent() { let _ = std::fs::create_dir_all(d); }
    let _ = std::fs::write(p, serde_json::to_vec(v).unwrap_or_default());
}

/// janela líder: a mais antiga aberta (só ela dispara os alertas locais, para não duplicar)
pub(crate) fn leader(app: &tauri::AppHandle) -> Option<String> {
    sh().order.lock().unwrap().iter().find(|l| app.get_webview_window(l).is_some()).cloned()
}
fn announce_leader(app: &tauri::AppHandle) {
    let lead = leader(app);
    let order = sh().order.lock().unwrap().clone();
    for l in order.iter() {
        let _ = app.emit_to(l.as_str(), "leader", Some(l) == lead.as_ref());
    }
}

/* ---------------- sessão (reabre as janelas e abas como estavam) ---------------- */
fn write_session(app: &tauri::AppHandle) {
    let order = sh().order.lock().unwrap().clone();
    // cópia: consultar a janela com a trava presa travaria o app (a thread principal também usa esta trava)
    let wins = sh().win.lock().unwrap().clone();
    let list: Vec<SessWin> = order.iter().filter_map(|l| {
        let w = app.get_webview_window(l)?;
        let st = wins.get(l)?;
        if st.tabs.is_empty() { return None; }
        Some(SessWin { tabs: st.tabs.clone(), active: st.active.clone(), side: st.side.clone(), bounds: None, place: st.place.clone(), max: if is_min(&w.as_ref().window()) { st.max } else { w.is_maximized().unwrap_or(false) } })
    }).collect();
    if list.is_empty() { return; }   // nunca grava uma sessão vazia
    write_file(data_dir(app).join("session.json"), &Session { windows: list });
}
fn save_session(app: &tauri::AppHandle) {
    if sh().quitting.load(Ordering::SeqCst) { return; }
    let g = sh().save_gen.fetch_add(1, Ordering::SeqCst) + 1;
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(300));
        if sh().save_gen.load(Ordering::SeqCst) == g { write_session(&app); }
    });
}
// Windows: pergunta direto ao sistema. O aviso de "moveu" chega antes de o Tauri saber que a janela maximizou ou minimizou,
// e a posição da janela maximizada (8 px fora da tela) ou minimizada (-32000) era gravada como se fosse a normal
#[cfg(windows)]
fn is_max(w: &tauri::Window) -> bool { w.hwnd().map(|h| unsafe { windows_sys::Win32::UI::WindowsAndMessaging::IsZoomed(h.0 as _) != 0 }).unwrap_or(false) }
#[cfg(windows)]
fn is_min(w: &tauri::Window) -> bool { w.hwnd().map(|h| unsafe { windows_sys::Win32::UI::WindowsAndMessaging::IsIconic(h.0 as _) != 0 }).unwrap_or(false) }
#[cfg(not(windows))]
fn is_max(w: &tauri::Window) -> bool { w.is_maximized().unwrap_or(false) }
#[cfg(not(windows))]
fn is_min(w: &tauri::Window) -> bool { w.is_minimized().unwrap_or(false) }

/// guarda onde a janela está; maximizada ou em tela cheia, muda só o monitor (a posição normal continua a de antes)
fn track_place(w: &tauri::Window) {
    if is_min(w) { return; }
    let (full, max) = (w.is_fullscreen().unwrap_or(false), is_max(w));
    let Some(mon) = w.current_monitor().ok().flatten().map(|m| Mon::from(&m)) else { return };
    let (Ok(p), Ok(s), Ok(f)) = (w.outer_position(), w.inner_size(), w.scale_factor()) else { return };
    let now = Place { x: p.x as f64, y: p.y as f64, width: s.width as f64 / f, height: s.height as f64 / f, mon: mon.clone() };
    if let Some(st) = sh().win.lock().unwrap().get_mut(w.label()) {
        if !full { st.max = max; }
        match &mut st.place {
            Some(pl) if max || full => pl.mon = mon,
            // nova e já maximizada: ainda não tem posição normal; usa o tamanho padrão no monitor dela
            None if max || full => st.place = Some(Place { x: mon.x, y: mon.y, width: 1600.0, height: 900.0, mon }),
            pl => *pl = Some(now),
        }
    }
}
/// monitores ligados agora, com o principal em primeiro
fn monitors(app: &tauri::AppHandle) -> Vec<Mon> {
    let main = app.primary_monitor().ok().flatten().map(|m| Mon::from(&m));
    let mut v: Vec<Mon> = app.available_monitors().unwrap_or_default().iter().map(Mon::from).collect();
    v.sort_by_key(|m| Some(m) != main.as_ref());
    v
}

/* ---------------- janelas ---------------- */
fn is_app_url(u: &url::Url) -> bool {
    u.scheme() == "tauri" || u.host_str() == Some("tauri.localhost") || u.scheme() == "about"
}

#[cfg_attr(not(windows), allow(dead_code))]
fn gpu_args() -> String {
    // padrão do Tauri + o modo de renderização escolhido (Configurações › Geral)
    let base = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection";
    // porta de depuração: só no build de desenvolvimento (teste da troca); o app publicado nunca abre
    #[cfg(debug_assertions)]
    let dbg = std::env::var("TM_DEBUG_PORT").map(|p| format!(" --remote-debugging-port={p}")).unwrap_or_default();
    #[cfg(not(debug_assertions))]
    let dbg = String::new();
    (match sh().gpu.lock().unwrap().as_str() {
        "off" => format!("{base} --disable-gpu"),
        "full" => base.to_string(),
        _ => format!("{base},DirectCompositionVideoOverlays,DirectCompositionSoftwareOverlays,DelegatedCompositing --disable-direct-composition --disable-direct-composition-video-overlays"),
    }) + &dbg
}

/// "nome.csv", ou "nome (1).csv"… se já existir
#[cfg_attr(windows, allow(dead_code))]
fn downloads(app: &tauri::AppHandle) -> tauri::Result<PathBuf> {
    // Linux sem as pastas padrão configuradas (user-dirs): ~/Downloads
    let d = app.path().download_dir().or_else(|_| app.path().home_dir().map(|h| h.join("Downloads")))?;
    let _ = std::fs::create_dir_all(&d);
    Ok(d)
}
#[cfg_attr(windows, allow(dead_code))]
fn free_name(dir: &std::path::Path, name: &str) -> PathBuf {
    let (stem, ext) = match name.rsplit_once('.') { Some((s, e)) if !s.is_empty() => (s.to_string(), format!(".{e}")), _ => (name.to_string(), String::new()) };
    (0..1000).map(|i| dir.join(if i == 0 { name.to_string() } else { format!("{stem} ({i}){ext}") })).find(|p| !p.exists()).unwrap_or_else(|| dir.join(name))
}

fn create_window(app: &tauri::AppHandle, hash: &str, bounds: Option<Bounds>, max: bool) -> Option<WebviewWindow> {
    create_page(app, "index.html", hash, bounds, None, max)
}
fn create_page(app: &tauri::AppHandle, page: &str, hash: &str, bounds: Option<Bounds>, place: Option<Place>, max: bool) -> Option<WebviewWindow> {
    let label = format!("w{}", WIN_SEQ.fetch_add(1, Ordering::SeqCst) + 1);
    let set_hash = if hash.is_empty() { String::new() } else {
        format!("if(!location.hash)history.replaceState(null,'',location.pathname+location.search+'#'+{});", serde_json::to_string(hash).unwrap())
    };
    let nav_app = app.clone();
    let mut b = WebviewWindowBuilder::new(app, &label, WebviewUrl::App(page.into()))
        .title("TradingMiu")
        .inner_size(1600.0, 900.0)
        .min_inner_size(480.0, 320.0)
        .shadow(true)
        .background_color(tauri::window::Color(0, 0, 0, 255))
        .initialization_script(&set_hash)
        .initialization_script(SHIM)
        .on_navigation(move |u| {
            if is_app_url(u) { return true; }
            // Linux: o WebKitGTK passa por aqui também nos arquivos gerados pela página (CSV, imagem do gráfico)
            if cfg!(target_os = "linux") && u.as_str().starts_with("blob:tauri://localhost/") { return true; }
            if u.scheme() == "https" { let _ = nav_app.opener().open_url(u.as_str(), None::<&str>); }
            false
        });
    // Windows e Linux: botões desenhados pelo shim; macOS: os botões do sistema por cima da barra de abas
    #[cfg(not(target_os = "macos"))]
    { b = b.decorations(false); }
    #[cfg(target_os = "macos")]
    { b = b.title_bar_style(tauri::TitleBarStyle::Overlay).hidden_title(true).traffic_light_position(tauri::LogicalPosition::new(12.0, 17.0)); }
    // macOS e Linux: sem isto o WebKit cancela qualquer download da página (CSV, imagem do gráfico); vai para a pasta Downloads
    #[cfg(not(windows))]
    { b = b.on_download(|wv, ev| {
        if let tauri::webview::DownloadEvent::Requested { destination, .. } = ev {
            if let (Ok(dir), Some(n)) = (downloads(wv.app_handle()), destination.file_name().map(|n| n.to_os_string())) { *destination = free_name(&dir, &n.to_string_lossy()); }
        }
        true
    }); }
    #[cfg(windows)]
    { b = b.additional_browser_args(&gpu_args()); }
    if let Some(bd) = &bounds {
        if bd.width >= 200.0 && bd.height >= 150.0 { b = b.inner_size(bd.width, bd.height).position(bd.x, bd.y); }
    }
    let place = place.filter(|p| p.width >= 200.0 && p.height >= 150.0);
    if let Some(p) = &place {
        b = b.inner_size(p.width, p.height).position(p.x / p.mon.scale, p.y / p.mon.scale);
        // Windows: nasce escondida e só aparece já no monitor certo (abaixo)
        if cfg!(windows) { b = b.visible(false); }
    }
    let w = b.build().ok()?;
    sh().order.lock().unwrap().push(label.clone());
    sh().win.lock().unwrap().insert(label.clone(), WinSt { place: place.clone(), max, ..Default::default() });
    // Windows: a posição lógica do construtor pode cair em outro monitor quando as escalas são diferentes; aqui vai em pixels
    #[cfg(windows)]
    if let Some(p) = &place {
        let _ = w.set_position(tauri::PhysicalPosition::new(p.x.round() as i32, p.y.round() as i32));
        let _ = w.set_size(tauri::PhysicalSize::new((p.width * p.mon.scale).round() as u32, (p.height * p.mon.scale).round() as u32));
        let _ = w.show();
    }
    if max { let _ = w.maximize(); }
    Some(w)
}

fn show_all(app: &tauri::AppHandle) {
    let order = sh().order.lock().unwrap().clone();
    let wins: Vec<WebviewWindow> = order.iter().filter_map(|l| app.get_webview_window(l)).collect();
    if wins.is_empty() { create_window(app, "", None, true); return; }
    for w in &wins { let _ = w.show(); let _ = w.unminimize(); }
    let _ = wins[0].set_focus();
}

fn finish_close(app: &tauri::AppHandle, label: &str, r: i64) {
    sh().asking.lock().unwrap().remove(label);
    let Some(w) = app.get_webview_window(label) else { return };
    match r {
        1 => quit(app),
        0 => { sh().win.lock().unwrap().remove(label); save_session(app); sh().no_ask.lock().unwrap().insert(label.to_string()); let _ = w.close(); }
        _ => {}
    }
}

/* O WebView2 fecha sem avisar a página (sem pagehide/beforeunload): antes de fechar, pede para ela gravar o que falta e
   mandar a última sincronização, e espera até 2 s. */
fn flush_then(app: &tauri::AppHandle, labels: Vec<String>, then: impl FnOnce(tauri::AppHandle) + Send + 'static) {
    let ids: Vec<u64> = labels.iter().map(|l| {
        let id = FLUSH_SEQ.fetch_add(1, Ordering::SeqCst) + 1;
        sh().flush_wait.lock().unwrap().insert(id);
        let _ = app.emit_to(l.as_str(), "flush", id);
        id
    }).collect();
    let app = app.clone();
    std::thread::spawn(move || {
        for _ in 0..80 {
            if !ids.iter().any(|i| sh().flush_wait.lock().unwrap().contains(i)) { break; }
            std::thread::sleep(Duration::from_millis(25));
        }
        for i in &ids { sh().flush_wait.lock().unwrap().remove(i); }
        then(app);
    });
}
#[tauri::command]
fn flush_ack(id: u64) { sh().flush_wait.lock().unwrap().remove(&id); }

/// sai do app: guarda a sessão, deixa as páginas gravarem e encerra
pub(crate) fn quit(app: &tauri::AppHandle) {
    if sh().quitting.swap(true, Ordering::SeqCst) { return; }
    write_session(app);
    let labels: Vec<String> = sh().order.lock().unwrap().clone();
    flush_then(app, labels, |a| {
        // fecha as janelas de forma normal (o WebView2 grava o armazenamento no disco) e o app sai com a última
        let ws = a.webview_windows();
        if ws.is_empty() { a.exit(0); return; }
        for w in ws.values() { let _ = w.destroy(); }
        std::thread::sleep(Duration::from_millis(1500));
        a.exit(0);
    });
}
/// fecha uma janela sem perguntar nem esperar (já gravou)
pub(crate) fn close_now(w: &WebviewWindow) {
    sh().flushed.lock().unwrap().insert(w.label().to_string());
    let _ = w.close();
}

fn on_close_requested(app: &tauri::AppHandle, label: &str, api: &tauri::CloseRequestApi) {
    if sh().flushed.lock().unwrap().remove(label) { return; }
    if sh().quitting.load(Ordering::SeqCst) { api.prevent_close(); return; }   // já está saindo
    if sh().no_ask.lock().unwrap().remove(label) {
        sh().win.lock().unwrap().remove(label); save_session(app);
        api.prevent_close();
        let l = label.to_string();
        flush_then(app, vec![l.clone()], move |a| { if let Some(w) = a.get_webview_window(&l) { close_now(&w); } });
        return;
    }
    let open = sh().order.lock().unwrap().iter().filter(|l| app.get_webview_window(l).is_some()).count();
    if open <= 1 { api.prevent_close(); quit(app); return; }
    // várias janelas: fechar só esta ou todas (reabrem na próxima vez com as mesmas abas) — pergunta com o visual do app
    api.prevent_close();
    if !sh().asking.lock().unwrap().insert(label.to_string()) { return; }
    let id = ASK_SEQ.fetch_add(1, Ordering::SeqCst) + 1;
    sh().ask_wait.lock().unwrap().insert(id, (label.to_string(), false));
    let _ = app.emit_to(label, "ask-close", id);
    // página travada (sem resposta em 2,5 s): pergunta nativa do sistema
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(2500));
        let pend = sh().ask_wait.lock().unwrap().get(&id).cloned();
        let Some((label, acked)) = pend else { return };
        if acked { return; }
        sh().ask_wait.lock().unwrap().remove(&id);
        use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
        let en = sh().lang.lock().unwrap().as_str() != "pt";
        let ok = app.dialog()
            .message(if en { "Close only this window? (Cancel keeps it open.)" } else { "Fechar só esta janela? (Cancelar mantém aberta.)" })
            .title("TradingMiu")
            .buttons(MessageDialogButtons::OkCancelCustom(
                (if en { "Close this window" } else { "Fechar esta janela" }).into(),
                (if en { "Cancel" } else { "Cancelar" }).into()))
            .blocking_show();
        finish_close(&app, &label, if ok { 0 } else { 2 });
    });
}

/* ---------------- comandos da página (window.mgApi) ---------------- */
#[tauri::command]
fn platform() -> &'static str {
    match std::env::consts::OS { "windows" => "win32", "macos" => "darwin", o => o }
}
#[tauri::command]
fn ask_close_ack(id: u64) {
    if let Some(w) = sh().ask_wait.lock().unwrap().get_mut(&id) { w.1 = true; }
}
#[tauri::command]
fn ask_close_answer(app: tauri::AppHandle, id: u64, r: Option<i64>) {
    let Some((label, _)) = sh().ask_wait.lock().unwrap().remove(&id) else { return };
    finish_close(&app, &label, r.unwrap_or(2));
}
#[tauri::command]
fn session_set(app: tauri::AppHandle, window: WebviewWindow, st: Value) {
    let Some(tabs) = st.get("tabs").and_then(|t| t.as_array()) else { return };
    let tabs: Vec<String> = tabs.iter().take(30).map(|t| t.as_str().map(String::from).unwrap_or_else(|| t.to_string())).collect();
    let active = st.get("active").and_then(|a| a.as_str()).unwrap_or("").to_string();
    let side = st.get("side").and_then(|a| a.as_str()).unwrap_or("").to_string();
    let side_ok = side.trim_start_matches('-').trim_end_matches("_p").chars().all(|c| c.is_ascii_alphabetic()) && side.len() < 40;
    if let Some(l) = st.get("lang").and_then(|l| l.as_str()).filter(|l| !l.is_empty()) { *sh().lang.lock().unwrap() = l.to_string(); }
    {
        let mut m = sh().win.lock().unwrap();
        let e = m.entry(window.label().to_string()).or_default();
        e.tabs = tabs; e.active = active.clone(); e.side = if side_ok { side } else { String::new() };
    }
    let _ = window.set_title(&format!("TradingMiu – {active}"));
    save_session(&app);
}
#[tauri::command]
fn leader_get(app: tauri::AppHandle, window: WebviewWindow) -> bool {
    leader(&app).map(|l| l == window.label()).unwrap_or(true)
}
#[tauri::command]
fn tray_set() -> bool { false }
#[tauri::command]
fn cloud_notify(app: tauri::AppHandle, ev: Value) -> bool {
    let Some(text) = ev.get("text").and_then(|t| t.as_str()) else { return false };
    let k = format!("{}|{}", ev.get("t").map(|t| t.to_string()).unwrap_or_default(), text);
    {
        let mut n = sh().notified.lock().unwrap();
        if n.contains(&k) { return false; }
        n.push_back(k);
        if n.len() > 500 { n.pop_front(); }
    }
    let body: String = text.chars().take(300).collect();
    app.notification().builder().title("TradingMiu").body(body).show().is_ok()
}
#[tauri::command]
fn notify(app: tauri::AppHandle, title: String, body: String) -> bool {
    let t: String = title.chars().take(120).collect();
    let b: String = body.chars().take(300).collect();
    app.notification().builder().title(t).body(b).show().is_ok()
}
/// iniciar com o sistema: sempre só para o usuário atual (mesmo se o app estiver rodando como administrador)
fn autolaunch() -> Option<auto_launch::AutoLaunch> {
    // AppImage: o executável fica numa pasta temporária; o que abre com o sistema é o próprio .AppImage
    let exe = std::env::var_os("APPIMAGE").filter(|_| cfg!(target_os = "linux")).map(PathBuf::from).or_else(|| std::env::current_exe().ok())?;
    let mut b = auto_launch::AutoLaunchBuilder::new();
    b.set_app_name("TradingMiu").set_app_path(&exe.to_string_lossy());
    b.set_windows_enable_mode(auto_launch::WindowsEnableMode::CurrentUser);
    b.set_macos_launch_mode(auto_launch::MacOSLaunchMode::LaunchAgent);
    b.build().ok()
}
#[tauri::command]
fn autostart_get() -> bool { autolaunch().and_then(|a| a.is_enabled().ok()).unwrap_or(false) }
#[tauri::command]
fn autostart_set(on: bool) -> bool {
    if let Some(a) = autolaunch() { let _ = if on { a.enable() } else { a.disable() }; }
    autostart_get()
}
#[tauri::command]
fn gpu_get() -> String { sh().gpu.lock().unwrap().clone() }
#[tauri::command]
fn gpu_set(app: tauri::AppHandle, mode: String) -> bool {
    if !["safe", "off", "full"].contains(&mode.as_str()) { return false; }
    write_file(data_dir(&app).join("gpu.json"), &json!({ "mode": mode }));
    write_session(&app);
    app.restart()
}
// assíncrono de propósito: no Windows, criar janela dentro de um comando síncrono trava o WebView2
#[tauri::command]
async fn win_new(app: tauri::AppHandle, hash: Option<String>) -> bool {
    create_window(&app, &hash.unwrap_or_default(), None, true).is_some()
}
#[tauri::command]
async fn tab_drop(app: tauri::AppHandle, window: WebviewWindow, d: Value) -> Value {
    let no = json!({ "moved": false });
    let (Some(name), Some(x), Some(y)) = (d.get("name").and_then(|n| n.as_str()), d.get("x").and_then(|v| v.as_f64()), d.get("y").and_then(|v| v.as_f64())) else { return no };
    let solo = d.get("solo").and_then(|v| v.as_bool()).unwrap_or(false);
    let rect = |w: &WebviewWindow| -> Option<(f64, f64, f64, f64)> {
        let f = w.scale_factor().ok()?; let p = w.outer_position().ok()?; let s = w.outer_size().ok()?;
        Some((p.x as f64 / f, p.y as f64 / f, s.width as f64 / f, s.height as f64 / f))
    };
    let inside = |w: &WebviewWindow| rect(w).map(|(bx, by, bw, bh)| x >= bx && x < bx + bw && y >= by && y < by + bh).unwrap_or(false);
    if inside(&window) { return no; }
    let order = sh().order.lock().unwrap().clone();
    let dst = order.iter().filter(|l| l.as_str() != window.label())
        .filter_map(|l| app.get_webview_window(l))
        .find(|w| w.is_visible().unwrap_or(false) && !w.is_minimized().unwrap_or(false) && inside(w));
    if let Some(dst) = dst {
        let _ = app.emit_to(dst.label(), "tab-receive", name);
        let _ = dst.set_focus();
        if solo {
            sh().no_ask.lock().unwrap().insert(window.label().to_string());
            let w = window.clone();
            std::thread::spawn(move || { std::thread::sleep(Duration::from_millis(150)); let _ = w.close(); });
        }
        return json!({ "moved": true, "into": true });
    }
    if solo { return no; }
    let (_, _, sw, sh_) = rect(&window).unwrap_or((0.0, 0.0, 1200.0, 800.0));
    let hash = format!("perfil={}&abas={}", enc(name), enc(name));
    match create_window(&app, &hash, Some(Bounds { x: x - 120.0, y: y - 16.0, width: sw, height: sh_ }), false) {
        Some(w) => { let _ = w.set_focus(); json!({ "moved": true }) }
        None => no,
    }
}
fn enc(s: &str) -> String {
    url::form_urlencoded::byte_serialize(s.as_bytes()).collect::<String>().replace('+', "%20")
}
#[tauri::command]
fn win_ctl(window: WebviewWindow, action: String) -> bool {
    match action.as_str() {
        "min" => { let _ = window.minimize(); }
        "max" => { if window.is_maximized().unwrap_or(false) { let _ = window.unmaximize(); } else { let _ = window.maximize(); } }
        "close" => { let _ = window.close(); }
        "full" => { let f = window.is_fullscreen().unwrap_or(false); let _ = window.set_fullscreen(!f); }
        _ => {}
    }
    window.is_maximized().unwrap_or(false)
}
#[tauri::command]
fn open_external(app: tauri::AppHandle, url: String) -> bool {
    url.starts_with("https://") && app.opener().open_url(url, None::<&str>).is_ok()
}
/* trava entre as janelas (renovação da sessão): uma por vez, na ordem; solta sozinha em 15 s */
struct Lock { busy: bool, gen: u64, q: VecDeque<tokio::sync::oneshot::Sender<()>> }
fn locks() -> &'static Mutex<HashMap<String, Lock>> {
    static L: OnceLock<Mutex<HashMap<String, Lock>>> = OnceLock::new();
    L.get_or_init(|| Mutex::new(HashMap::new()))
}
fn arm(name: String) {
    let g = {
        let mut m = locks().lock().unwrap();
        let l = m.get_mut(&name).unwrap();
        l.gen += 1;
        l.gen
    };
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(15)).await;
        let same = locks().lock().unwrap().get(&name).map(|l| l.busy && l.gen == g).unwrap_or(false);
        if same { release(&name); }
    });
}
fn release(name: &str) {
    let next = {
        let mut m = locks().lock().unwrap();
        let Some(l) = m.get_mut(name) else { return };
        loop {
            match l.q.pop_front() {
                Some(tx) => { if tx.send(()).is_ok() { break true; } }
                None => { l.busy = false; break false; }
            }
        }
    };
    if next { arm(name.to_string()); }
}
#[tauri::command]
async fn lock_acquire(name: String) -> bool {
    let rx = {
        let mut m = locks().lock().unwrap();
        let l = m.entry(name.clone()).or_insert(Lock { busy: false, gen: 0, q: VecDeque::new() });
        if !l.busy { l.busy = true; None } else { let (tx, rx) = tokio::sync::oneshot::channel(); l.q.push_back(tx); Some(rx) }
    };
    match rx {
        None => { arm(name); true }
        Some(rx) => rx.await.is_ok(),
    }
}
#[tauri::command]
fn lock_release(name: String) -> bool { release(&name); true }

/// abre as janelas e abas como estavam (ou uma janela nova)
pub(crate) fn open_session(app: &tauri::AppHandle) {
    let sess: Session = read_json(data_dir(app).join("session.json"));
    let saved: Vec<SessWin> = sess.windows.into_iter().filter(|w| !w.tabs.is_empty()).collect();
    if saved.is_empty() {
        create_window(app, "", None, true);
    } else {
        let mons = monitors(app);
        for w in saved {
            let first = if w.active.is_empty() { w.tabs[0].clone() } else { w.active.clone() };
            let mut hash = format!("perfil={}&abas={}", enc(&first), w.tabs.iter().map(|t| enc(t)).collect::<Vec<_>>().join("|"));
            if !w.side.is_empty() { hash.push_str(&format!("&lado={}", w.side)); }
            let place = w.place.or_else(|| Place::from_old(w.bounds.as_ref()?, &mons)).and_then(|p| p.fit(&mons, w.max));
            create_page(app, "index.html", &hash, None, place, w.max);
        }
    }
}

/* ---------------- início ---------------- */
pub fn run() {
    tauri::Builder::default()
        // abrir de novo com o app já aberto: traz as janelas para a frente e avisa "O TradingMiu já está aberto"
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            let had = leader(app).is_some();
            show_all(app);
            if had { if let Some(l) = leader(app) { let _ = app.emit_to(l.as_str(), "already-open", ()); } }
        }))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            platform, notify, ask_close_ack, ask_close_answer, session_set, leader_get, tray_set, cloud_notify,
            autostart_get, autostart_set, gpu_get, gpu_set, win_new, tab_drop, win_ctl, open_external,
            update::upd_get, update::upd_check, update::upd_install, flush_ack, lock_acquire, lock_release,
            net::http_get, net::http_post, net::xfetch, net::api_fetch, net::api_abort,
            legacy::legacy_take, legacy::legacy_done,
            vault::vault_ok, vault::vault_set, vault::vault_get, vault::vault_del,
            mcp::mcp_set, mcp::mcp_status, mcp::mcp_reply,
            oauth::oauth, oauth::oauth_listen, oauth::oauth_wait,
        ])
        .on_window_event(|w, ev| {
            let app = w.app_handle();
            match ev {
                WindowEvent::CloseRequested { api, .. } => on_close_requested(app, w.label(), api),
                WindowEvent::Moved(_) | WindowEvent::Resized(_) => { track_place(w); save_session(app); }
                WindowEvent::Destroyed => {
                    let label = w.label().to_string();
                    sh().order.lock().unwrap().retain(|l| *l != label);
                    let app = app.clone();
                    std::thread::spawn(move || { std::thread::sleep(Duration::from_millis(50)); announce_leader(&app); });
                }
                _ => {}
            }
        })
        .on_page_load(|wv, payload| {
            if matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) { legacy::loaded(wv.app_handle(), wv.label()); announce_leader(wv.app_handle()); }
        })
        .setup(|app| {
            let h = app.handle().clone();
            let import = legacy::pending(&h);
            if import { legacy::files(&h); } else { legacy::retry_vault(&h); }
            let gpu: Value = read_json(data_dir(&h).join("gpu.json"));
            if let Some(m) = gpu.get("mode").and_then(|m| m.as_str()) { *sh().gpu.lock().unwrap() = m.to_string(); }
            // Linux: o modo de renderização vale para o WebKitGTK por variável de ambiente, antes de abrir a 1ª janela.
            // "safe" (padrão) desliga o DMA-BUF, que em algumas placas deixa a janela em branco
            #[cfg(target_os = "linux")]
            {
                let m = sh().gpu.lock().unwrap().clone();
                if m != "full" { std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1"); }
                if m == "off" { std::env::set_var("WEBKIT_DISABLE_COMPOSITING_MODE", "1"); }
            }
            update::start(&h);
            // vindo do app antigo: a página migra.html grava os dados antes de o app abrir
            if import { create_page(&h, "migra.html", "", None, None, true); } else { open_session(&h); }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("erro ao iniciar o TradingMiu")
        .run(|app, ev| {
            if let tauri::RunEvent::ExitRequested { .. } = ev {
                if !sh().quitting.swap(true, Ordering::SeqCst) { write_session(app); }
            }
        });
}
