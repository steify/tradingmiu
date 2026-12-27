window.TM_NO_PINE = true;   // Pine Script só no computador por enquanto
/* ponte com o app Android (TmAndroid, injetado pelo WebView): HTTP sem CORS e lista para o Android Auto */
(function(){
  const A = window.TmAndroid; if (!A) return;
  let n = 0; const pend = {};
  let updCb = null;
  window.__tmRes = (id, status, body, retry) => { const p = pend[id]; if (!p) return; delete pend[id]; p({status, body, retryAfter:retry}); };
  window.__tmUpd = s => { if (updCb) updCb(s); };
  const parseUpd = () => { try { return JSON.parse(A.updGet()); } catch (e) { return { state: "error", msg: String(e) }; } };
  window.mgApi = {
    get: url => new Promise(res => { const id = ++n; pend[id] = res; A.get(url, id); }),
    updGet: () => Promise.resolve(parseUpd()),
    updCheck: () => { A.updCheck(); return Promise.resolve(true); },
    updInstall: () => { A.updInstall(); return Promise.resolve(true); },
    onUpd: fn => { updCb = fn; },
    android: true
  };
  window.IS_ANDROID = true;
  window.IS_APP = true;
})();
/* o celular usa um layout próprio, com um gráfico só */
history.replaceState(null, "", "#perfil=" + encodeURIComponent("Celular") + "&abas=" + encodeURIComponent("Celular"));
/* no celular o gráfico se move livremente na vertical quando a escala de preço está destravada */
window.VERT_TOUCH = true;
