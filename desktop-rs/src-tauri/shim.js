/* TradingMiu (Tauri) — liga a página ao Rust com a mesma interface do preload do Electron (window.mgApi).
   Também desenha os botões da janela (minimizar/maximizar/fechar), faz o arrasto pela barra de abas, F11 (tela cheia),
   abre links externos no navegador e entrega as notificações do Windows. Roda antes dos scripts da página. */
(function () {
  if (window.mgApi) return;
  var I = window.__TAURI_INTERNALS__;
  if (!I) return;
  var label = (I.metadata && I.metadata.currentWebview && I.metadata.currentWebview.label) || 'w1';
  var inv = function (cmd, args) { return I.invoke(cmd, args || {}); };
  var on = function (ev, fn) {
    return I.invoke('plugin:event|listen', { event: ev, target: { kind: 'WebviewWindow', label: label },
      handler: I.transformCallback(function (e) { try { fn(e.payload); } catch (err) { console.error(err); } }) });
  };
  window.mgApi = {
    get: function (url) { return inv('http_get', { url: url }); },
    post: function (url) { return inv('http_post', { url: url }); },
    lock: function (name) { return inv('lock_acquire', { name: name }); },
    unlock: function (name) { return inv('lock_release', { name: name }); },
    gpuGet: function () { return inv('gpu_get'); },
    gpuSet: function (mode) { return flush().then(function () { return inv('gpu_set', { mode: mode }); }); },
    updGet: function () { return inv('upd_get'); },
    updCheck: function () { return inv('upd_check'); },
    updInstall: function () { return inv('upd_install'); },
    onUpd: function (fn) { on('upd', fn); },
    sessionSet: function (st) { inv('session_set', { st: st }).catch(function () {}); },
    leaderGet: function () { return inv('leader_get'); },
    traySet: function () { return inv('tray_set'); },
    cloudNotify: function (ev) { return inv('cloud_notify', { ev: ev }); },
    onLeader: function (fn) { on('leader', fn); },
    autostartGet: function () { return inv('autostart_get'); },
    autostartSet: function (v) { return inv('autostart_set', { on: !!v }); },
    newWindow: function (hash) { return inv('win_new', { hash: String(hash || '') }); },
    tabDrop: function (d) { return inv('tab_drop', { d: d }); },
    onTabReceive: function (fn) { on('tab-receive', fn); },
    onAlreadyOpen: function (fn) { on('already-open', function () { fn(); }); },
    platform: function () { return inv('platform'); },
    oauth: function (tpl) { return inv('oauth', { tpl: tpl }); },
    oauthListen: function () { return inv('oauth_listen'); },
    oauthWait: function (id, url) { return inv('oauth_wait', { id: id, url: url }); },
    vaultOk: function () { return inv('vault_ok'); },
    vaultSet: function (n, v) { return inv('vault_set', { name: n, value: v }); },
    vaultGet: function (n) { return inv('vault_get', { name: n }); },
    vaultDel: function (n) { return inv('vault_del', { name: n }); },
    mcpSet: function (c) { return inv('mcp_set', { c: c }); },
    mcpStatus: function () { return inv('mcp_status'); },
    xfetch: function (url, opt) { return inv('xfetch', { url: url, opt: opt || null }); },
    openExternal: function (url) { return inv('open_external', { url: String(url) }); },
    onAskClose: function (fn) {
      on('ask-close', function (id) { inv('ask_close_ack', { id: id }); fn(function (r) { inv('ask_close_answer', { id: id, r: r }); }); });
    },
    runtime: 'tauri'
  };

  /* API do TradingMiu pelo Rust (sem CORS), com a resposta em partes (o canal de alertas fica aberto) */
  var API = 'https://tradingmiu.steify.com/api/', nativeFetch = window.fetch.bind(window), pend = 0, seq = 0;
  var apiFetch = function (u, o) {
    return new Promise(function (ok, ko) {
      var sig = o.signal, id = label + ':' + (++seq) + ':' + Date.now(), ctl = null, started = false, over = false;
      var abortErr = function () { return new DOMException('The operation was aborted.', 'AbortError'); };
      if (sig && sig.aborted) return ko(abortErr());
      var finish = function (e) {
        if (over) return; over = true; pend--;
        if (sig) sig.removeEventListener('abort', onAbort);
        if (!started) { if (e) ko(e); return; }
        try { if (e) ctl.error(e); else ctl.close(); } catch (_) {}
      };
      var onAbort = function () { inv('api_abort', { id: id }); finish(abortErr()); };
      pend++;
      if (sig) sig.addEventListener('abort', onAbort);
      var ch = new window.__TAURI__.core.Channel();
      ch.onmessage = function (m) {
        if (over) return;
        if (m instanceof ArrayBuffer || ArrayBuffer.isView(m) || Array.isArray(m)) { ctl.enqueue(new Uint8Array(m)); return; }
        if (m.status) {
          var st = new ReadableStream({ start: function (c) { ctl = c; }, cancel: function () { inv('api_abort', { id: id }); if (!over) { over = true; pend--; } } });
          started = true;
          ok(new Response(m.status === 204 || m.status === 205 || m.status === 304 ? null : st, { status: m.status, statusText: m.statusText, headers: m.headers }));
        } else finish(m.error ? new TypeError('Failed to fetch: ' + m.error) : null);
      };
      var h = {}; new Headers(o.headers || {}).forEach(function (v, k) { h[k] = v; });
      inv('api_fetch', { id: id, url: u, method: o.method || 'GET', headers: h, body: o.body == null ? null : o.body, ch: ch })
        .catch(function (e) { finish(new TypeError(String(e))); });
    });
  };
  window.fetch = function (input, o) {
    o = o || {};
    var u = typeof input === 'string' ? input : input instanceof URL ? input.href : '';
    if (u.indexOf(API) !== 0 || (o.body != null && typeof o.body !== 'string')) return nativeFetch(input, o);
    return apiFetch(u, o);
  };

  /* fechar/reiniciar: o WebView2 não avisa a página, então o Rust pede e espera a gravação e a última sincronização */
  var flush = function () {
    var base = pend;
    try { window.dispatchEvent(new Event('pagehide')); } catch (e) {}
    var t0 = Date.now();
    return new Promise(function (ok) {
      (function w() { if (pend <= base || Date.now() - t0 > 1500) return ok(); setTimeout(w, 30); })();
    });
  };
  on('flush', function (id) { flush().then(function () { inv('flush_ack', { id: id }); }); });

  /* MCP local: o Rust pede, a página responde (ferramentas em window.tmMcp) */
  on('mcp-call', function (m) {
    var go = function () {
      if (!window.tmMcp) throw new Error('app ainda carregando');
      return m.kind === 'list' ? window.tmMcp.list() : window.tmMcp.call(String(m.name || ''), m.args || {});
    };
    Promise.resolve().then(go).then(
      function (r) { inv('mcp_reply', { id: m.id, value: { result: r === undefined ? null : r } }); },
      function (e) { inv('mcp_reply', { id: m.id, value: { error: String((e && e.message) || e) } }); });
  });

  /* notificações do sistema (alertas locais usam a API Notification da página) */
  var N = function (title, opt) { inv('notify', { title: String(title || 'TradingMiu'), body: String((opt && opt.body) || '') }); };
  N.permission = 'granted';
  N.requestPermission = function (cb) { if (cb) cb('granted'); return Promise.resolve('granted'); };
  N.prototype.close = function () {};
  try { Object.defineProperty(window, 'Notification', { value: N, configurable: true, writable: true }); } catch (e) { window.Notification = N; }

  /* links: nova janela do app ou navegador do sistema */
  var openUrl = function (u) {
    try {
      var url = new URL(u, location.href);
      if (url.origin === location.origin) { inv('win_new', { hash: url.hash.replace(/^#/, '') }); return true; }
      if (url.protocol === 'https:') { inv('open_external', { url: url.href }); return true; }
    } catch (e) {}
    return false;
  };
  window.open = function (u) { openUrl(u); return null; };
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (a.target === '_blank' || /^https?:/i.test(href)) {
      if (/^#/.test(href)) return;
      e.preventDefault();
      openUrl(a.href);
    }
  }, true);

  /* F11: tela cheia */
  window.addEventListener('keydown', function (e) { if (e.key === 'F11') { e.preventDefault(); inv('win_ctl', { action: 'full' }); } }, true);

  /* barra de título: arrasto (menos nas abas e nos botões) e botões da janela.
     Por seletor, e não lendo -webkit-app-region: o WebKit (Linux e macOS) descarta essa propriedade, só o Chromium a conhece.
     Algo novo e clicável na barra que não seja botão precisa entrar aqui. */
  var NO_DRAG = '.tab,#tmMore,#tmWinCtl,button,input,select,textarea,a';
  var noDrag = function (el) { return !el || !el.closest || !!el.closest(NO_DRAG); };
  var ICONS = {
    min: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 5h10" stroke="currentColor" stroke-width="1"/></svg>',
    max: '<svg width="10" height="10" viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" fill="none" stroke="currentColor"/></svg>',
    res: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M2.5 .5h7v7M.5 2.5h7v7h-7z" fill="none" stroke="currentColor"/></svg>',
    close: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 0l10 10M10 0L0 10" stroke="currentColor" stroke-width="1.1"/></svg>'
  };
  var setup = function () {
    var bar = document.getElementById('titlebar');
    if (!bar || document.getElementById('tmWinCtl')) return;
    var mac = navigator.platform && /Mac/i.test(navigator.platform);
    var st = document.createElement('style');
    st.textContent = '#tmWinCtl{position:absolute;top:0;right:0;height:34px;display:flex;z-index:50}' +
      '#tmWinCtl button{width:46px;height:34px;border:0;margin:0;padding:0;background:transparent;color:#b2b5be;display:flex;align-items:center;justify-content:center;cursor:default;border-radius:0}' +
      '#tmWinCtl button:hover{background:rgba(255,255,255,.1);color:#fff}#tmWinCtl button.x:hover{background:#e81123;color:#fff}';
    document.head.appendChild(st);
    if (!mac) {
      var box = document.createElement('div'); box.id = 'tmWinCtl';
      box.innerHTML = '<button data-a="min" title="Minimizar">' + ICONS.min + '</button><button data-a="max" title="Maximizar">' + ICONS.max + '</button><button data-a="close" class="x" title="Fechar">' + ICONS.close + '</button>';
      bar.appendChild(box);
      var maxBtn = box.querySelector('[data-a="max"]');
      var paint = function (isMax) { maxBtn.innerHTML = isMax ? ICONS.res : ICONS.max; };
      box.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        inv('win_ctl', { action: b.getAttribute('data-a') }).then(paint, function () {});
      });
      window.addEventListener('resize', function () { inv('win_ctl', { action: 'state' }).then(paint, function () {}); });
      inv('win_ctl', { action: 'state' }).then(paint, function () {});
    }
    var linux = /Linux/i.test(navigator.platform || ''), from = null;
    var startDrag = function () { inv('plugin:window|start_dragging', { label: label }).catch(function () {}); };
    bar.addEventListener('mousedown', function (e) {
      if (e.button !== 0 || noDrag(e.target)) return;
      if (e.detail === 2) { inv('win_ctl', { action: 'max' }); return; }
      if (!linux) { startDrag(); return; }
      from = { x: e.screenX, y: e.screenY };
    });
    /* Linux: ao começar o arrasto, o gerenciador de janelas fica com o mouse e o segundo clique do duplo clique não chega à página;
       por isso ele só começa quando o ponteiro anda */
    if (linux) {
      window.addEventListener('mousemove', function (e) {
        if (!from) return;
        if (!(e.buttons & 1)) { from = null; return; }
        if (Math.abs(e.screenX - from.x) + Math.abs(e.screenY - from.y) < 4) return;
        from = null; startDrag();
      }, true);
      window.addEventListener('mouseup', function () { from = null; }, true);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
})();
