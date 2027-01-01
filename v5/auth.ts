/* ======================================================================
   Conta (opcional) — o app abre direto, sem conta (tudo fica no aparelho).
   A tela de entrar/criar conta só aparece quando a pessoa pede (Perfil / Configurações → Conta),
   com email e senha ou login social (Google, Apple, GitHub, Telegram, X — só os ativos no servidor).
   Enquanto ela está aberta, o resto da página não é executado; "Voltar" (ou o voltar do Android) retorna ao app.
   API: /api/auth/{signup,login,refresh,logout,providers,oauth/*}, /api/me, /api/state
   O token do Telegram nunca sai deste aparelho.
   ====================================================================== */
/* logo (coruja) do titlebar copiado com ids próprios: várias cópias na mesma página sem conflito de gradiente/máscara */
const TM_LOGO_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"253.5 173.5 540 540\"><defs><linearGradient id=\"tmgB\" gradientUnits=\"userSpaceOnUse\" x1=\"263\" y1=\"0\" x2=\"784\" y2=\"0\"><stop offset=\"0\" stop-color=\"#8B54EF\"/><stop offset=\"0.5\" stop-color=\"#5A85F2\"/><stop offset=\"1\" stop-color=\"#19C8F8\"/></linearGradient><mask id=\"tmkB\" maskUnits=\"userSpaceOnUse\" x=\"0\" y=\"0\" width=\"1024\" height=\"1024\"><rect width=\"1024\" height=\"1024\" fill=\"#fff\"/><path d=\"M272 466L373 370L505 491L518 491L646 372L671 388L772 287\" fill=\"none\" stroke=\"#000\" stroke-width=\"44\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></mask></defs><g fill=\"none\" stroke=\"url(#tmgB)\" stroke-width=\"26\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><g mask=\"url(#tmkB)\"><path class=\"tm-ears\" d=\"M343 398C320 350 310 298 330 249L511.5 419L693 249C710 290 708 332 685 370\"/><path d=\"M322 424L319 459C306 500 312 562 380 590C395 596 410 597 423 605C451 625 481 638 511.5 638C542 638 572 625 600 605C613 597 628 596 643 590C711 562 721 500 699 404L689 364\"/></g><g class=\"tm-eyes\" stroke-width=\"21.9\"><path d=\"M405 452.5a17.5 17.5 0 1 0 35 0a17.5 17.5 0 1 0 -35 0\"/><path d=\"M584 452.5a17.5 17.5 0 1 0 35 0a17.5 17.5 0 1 0 -35 0\"/></g><path d=\"M402 316C440 296 480 292 511.5 292C543 292 583 296 621 316\"/><path d=\"M511.5 495L483 531L511.5 570L540 531Z\"/><path d=\"M401.4 402.0A55 55 0 1 0 474.3 470.0\"/><path d=\"M621.6 402.0A55 55 0 1 1 548.7 470.0\"/><path class=\"tm-chart\" pathLength=\"1\" d=\"M272 466L373 370L505 491L518 491L646 372L671 388L772 287\"/><path class=\"tm-arrow\" pathLength=\"1\" d=\"M737 287L772 287L776 323\"/></g></svg>";   /* gerado por tools/logo/gen.py (inline.svg) */
function tmLogo(sid?: string, anim?: boolean){ const v = TM_LOGO_SVG.replace(/(tm[gk])B\b/g, "$1" + (sid || "X")); return anim ? v : v.replace(/ class="tm-[a-z]+"/g, ""); }
(window as any).tmLogo = tmLogo;
(function(){
  var ORIGIN = "https://tradingmiu.steify.com";
  var API = location.origin === ORIGIN ? "/api" : ORIGIN + "/api";
  var SK = "tm-auth", APPKEY = "mgapp-v1", VK = "tm-sync-ver", DK = "tm-sync-dirty", WANT = "tm-wantlogin", OV = "tm-oauth-v", OWNER = "tm-owner", NOPUSH = "tm-nopush";
  /* recarregar com freio: no máximo 3 vezes em 15 s por janela (evita a página piscando em loop entre janelas) */
  function reload(){
    var now = Date.now(), log = [];
    try { log = JSON.parse(sessionStorage.getItem("tm-reloads") || "[]").filter(function(t?){ return now - t < 15000; }); } catch(e) {}
    if (log.length >= 3){
      console.warn("[tm] recarga adiada (loop)");
      if (!(reload as any).later) (reload as any).later = setTimeout(function(){ try { sessionStorage.removeItem("tm-reloads"); } catch(e) {} location.reload(); }, 15000 - (now - log[0]));
      return false;
    }
    /* diagnóstico: guarda as últimas 30 recargas (quando e de onde) para investigar loops */
    try { var why = (new Error().stack || "").split("\n").slice(2, 4).map(function(x?){ return x.trim().replace(/\(?file:.*index\.html/, "").replace(/\)$/, ""); }).join(" < ");
      var rlog = JSON.parse(localStorage.getItem("tm-reload-log") || "[]"); rlog.push({t:new Date().toISOString(), w:location.hash, why:why}); localStorage.setItem("tm-reload-log", JSON.stringify(rlog.slice(-30))); } catch(e) {}
    log.push(now); try { sessionStorage.setItem("tm-reloads", JSON.stringify(log)); } catch(e) {}
    location.reload(); return true;
  }
  window.tmReload = reload;
  var KIND = window.TmAndroid ? "android" : window.mgApi ? "desktop" : "web";
  var LS = { get: function(k?){ try { return localStorage.getItem(k); } catch(e) { return null; } },
             set: function(k?, v?){ try { localStorage.setItem(k, v); } catch(e) {} },
             del: function(k?){ try { localStorage.removeItem(k); } catch(e) {} } };
  function getS(){ try { return JSON.parse(LS.get(SK) || "null"); } catch(e) { return null; } }
  function setS(t?){ LS.set(SK, JSON.stringify({accessToken:t.accessToken, refreshToken:t.refreshToken, exp:Date.now() + (t.expiresIn || 900) * 1000 - 30000, user:t.user})); }
  var sess = getS();
  function setUser(u?){ var c = getS(); if (!c) return; c.user = Object.assign({}, c.user, u); LS.set(SK, JSON.stringify(c)); sess = c; if (window.tmAuth) window.tmAuth.user = c.user; }
  function repaintMore(){ var m = document.getElementById("tmMore"); if (m){ m.remove(); addLogout(); } if (window.tmHdrAv) window.tmHdrAv(); }

  function call(path?, opt?){
    opt = opt || {}; var h: any = {"Content-Type":"application/json"};
    if (opt.token) h.Authorization = "Bearer " + opt.token;
    /* idioma do app: o servidor responde e manda Telegram/push/comunidade nele (0.55.6) */
    try { var lg = (window as any).TM_LANG || (typeof LANG !== "undefined" ? LANG : ""); if (lg) h["Accept-Language"] = lg; } catch (_) {}
    /* resposta que nunca chega (rede do celular muda) não pode prender quem espera: sem limite, a fila de alertas e a renovação da
       sessão ficavam paradas até fechar o app */
    var ctl = new AbortController(), lim = setTimeout(function(){ ctl.abort(); }, opt.method && opt.method !== "GET" ? 60000 : 30000);
    return fetch(API + path, {method:opt.method || "GET", headers:h, cache: opt.cache || "default", body:opt.body ? JSON.stringify(opt.body) : undefined, keepalive:!!opt.keepalive, signal:ctl.signal})
      .then(function(r?){ return r.text().then(function(x?){ var j = null; try { j = x ? JSON.parse(x) : null; } catch(e) {} return {status:r.status, ok:r.ok, data:j}; }); })
      .finally(function(){ clearTimeout(lim); });
  }
  var refreshing = null;
  /* várias janelas usam o mesmo refresh token: só uma renova por vez (trava no localStorage);
     as outras esperam e usam o token novo. Um 401 depois que outra janela já renovou não desconecta. */
  var LOCK = "tm-refresh-lock", ME = Math.random().toString(36).slice(2);
  function wait(ms?){ return new Promise(function(r?){ setTimeout(r, ms); }); }
  function rotated(rt?){ var n = getS(); return n && n.refreshToken !== rt ? n : null; }
  /* 0.35.2: trava de verdade entre as janelas. A do localStorage tinha corrida (duas janelas viam "livre" ao mesmo tempo,
     renovavam com o mesmo token e o servidor tratava a segunda como roubo: derrubava a sessão de todas). */
  function withLock(fn?){
    if (window.mgApi && mgApi.lock && mgApi.unlock) return mgApi.lock("refresh").then(function(){ return Promise.resolve().then(fn).then(function(v?){ mgApi.unlock("refresh"); return v; }, function(e?){ mgApi.unlock("refresh"); throw e; }); });
    if (navigator.locks && navigator.locks.request) return navigator.locks.request("tm-refresh", function(){ return fn(); });
    return fn();
  }
  function refresh(){
    if (refreshing) return refreshing;
    var s = getS(); if (!s) return Promise.reject(new Error("sem sessão"));
    var rt = s.refreshToken;
    refreshing = withLock(function(){ return go(0); }).then(function(t?){ refreshing = null; return t; }, function(e?){ refreshing = null; throw e; });
    return refreshing;
    function go(tries?){
      var n = rotated(rt); if (n){ sess = n; return Promise.resolve(n.accessToken); }
      var l = null; try { l = JSON.parse(LS.get(LOCK) || "null"); } catch(e) {}
      if (!(window.mgApi && mgApi.lock) && !(navigator.locks && navigator.locks.request) && l && l.id !== ME && Date.now() - l.t < 8000 && tries < 20) return wait(400).then(function(){ return go(tries + 1); });
      LS.set(LOCK, JSON.stringify({id:ME, t:Date.now()}));
      return call("/auth/refresh", {method:"POST", body:{refreshToken:rt}}).then(function(r?){
        LS.del(LOCK);
        if (r.ok){ setS(r.data); sess = getS(); return sess.accessToken; }
        var m = rotated(rt); if (m){ sess = m; return m.accessToken; }
        if (r.status === 401 || r.status === 400 || r.status === 403){
          /* confere de novo daqui a pouco: outra janela pode estar gravando o token novo */
          return wait(1500).then(function(){ var k = rotated(rt); if (k){ sess = k; return k.accessToken; } if (getS()) expire(); throw new Error("refresh " + r.status); });
        }
        throw new Error("refresh " + r.status);
      }, function(e?){ LS.del(LOCK); throw e; });
    }
  }
  /* chamada autenticada: renova o token quando vence ou quando a API responde 401 */
  function authed(path?, opt?){
    opt = opt || {}; var s = getS(); if (!s) return Promise.reject(new Error("sem sessão"));
    var tok = s.exp > Date.now() ? Promise.resolve(s.accessToken) : refresh();
    return tok.then(function(t?){ opt.token = t; return call(path, opt); }).then(function(r?){
      if (r.status !== 401) return r;
      return refresh().then(function(t?){ opt.token = t; return call(path, opt); });
    });
  }
  var gen = 0, switching = false, boundUid = null, dirtyAfter = false, epoch = LS.get("tm-epoch") || "0";
  function uidOf(u?){ return u && u.id ? String(u.id) : null; }
  function box(){ return {get:function(k?){ return LS.get(k); }, set:function(k?, v?){ LS.set(k, v); }, del:function(k?){ LS.del(k); }}; }
  function syncEpoch(){ epoch = LS.get("tm-epoch") || epoch; if (window.tmAuth) tmAuth.epoch = epoch; }
  function snap(captured?){ return {blocked:!!(window.tmAuth && tmAuth.blocked), switching:switching, boundUid:boundUid, sessionId:uidOf(getS() && getS().user), dirtyAfterBind:dirtyAfter, gen:gen, capturedGen:captured == null ? gen : captured, epoch:epoch, storedEpoch:LS.get("tm-epoch")}; }
  function expire(){
    if (window.tmAuth) tmAuth.blocked = true;
    switching = true; boundUid = null; dirtyAfter = false; clearTimeout(pushT);
    /* 0.35.1: expirar não tira os dados do aparelho (antes saía como um "Sair" e, ao entrar, a cópia da conta substituía a do aparelho) */
    if (window.tmAcct) tmAcct.commitSession(box(), {action:"expire"});
    LS.set(WANT, "1");
    gen++; LS.del(SK); syncEpoch(); reload();
  }

  /* estado: o que vai pro servidor é o app (mgapp-v1) e o idioma, sem token/chat do Telegram */
  function localData(){
    var st = null; try { st = JSON.parse(LS.get(APPKEY) || "null"); } catch(e) {}
    if (st && st.notify){ st.notify = Object.assign({}, st.notify); delete st.notify.tgToken; delete st.notify.tgChat; delete st.notify.telegram; }
    var d: any = {}; if (st) d.app = st; var lang = LS.get("tm-lang"); if (lang) d.lang = lang; return d;
  }
  function applyRemote(data?){
    if (!data || !data.app) return false;
    var cur = null; try { cur = JSON.parse(LS.get(APPKEY) || "null"); } catch(e) {}
    var app = data.app; app.notify = app.notify || {};
    if (cur && cur.notify){ ["tgToken", "tgChat", "telegram", "tray"].forEach(function(k?){ if (cur.notify[k] !== undefined) app.notify[k] = cur.notify[k]; }); }
    if (cur) app.tz = cur.tz;   /* fuso é de cada aparelho (os desenhos se ajustam pelo drawTz) */
    LS.set(APPKEY, JSON.stringify(app)); if (data.lang) LS.set("tm-lang", data.lang);
    return true;
  }
  var pushT = 0, pushWarned = 0;
  var dirtyN = 0;
  function push(keepalive?, tries?){
    clearTimeout(pushT);
    var g = gen, uid = boundUid, sent = null, n0 = 0;
    if (!window.tmAcct.maySend(snap(g))) return Promise.resolve();
    var s = getS();
    var tok = s.exp > Date.now() ? Promise.resolve(s.accessToken) : refresh();
    return tok.then(function(t?){
      if (g !== gen || switching || boundUid !== uid || uidOf(getS() && getS().user) !== uid) return {skipped:true};
      if ((LS.get("tm-epoch") || "0") !== epoch) return {skipped:true};
      sent = localData(); n0 = dirtyN; var base = tmMerge.getBase(box(), uid), body: any = {data:sent};
      if (sent.app) delete sent.app.syncOf;
      if (base){ body.baseVersion = base.v; if (sent.app) sent.app.syncOf = base.v + 1; }   /* o servidor recusa se outro aparelho salvou depois disso */
      return call("/state", {method:"PUT", body:body, token:t, keepalive:!!keepalive});
    }).then(function(r?){
      if (!r || r.skipped || g !== gen || boundUid !== uid) return;
      /* outro aparelho salvou antes: junta o que ele mudou com o que mudou aqui e envia de novo */
      if (r.status === 400 && r.data && typeof r.data.version === "number" && !keepalive && (tries || 0) < 4 && window.tmStateJoin)
        return authed("/state").then(function(x?){ if (!x || !x.ok || !x.data || g !== gen || boundUid !== uid || switching) return;
          var app = x.data.data && x.data.data.app, v = x.data.version || 0;
          if (app && app.lists) window.tmStateJoin(app, v, uid); else if (sent.app) tmMerge.setBase(box(), uid, v, {});
          LS.set(VK, String(v)); return push(false, (tries || 0) + 1); });
      if (r.ok){ LS.set(VK, String(r.data.version)); pushWarned = 0;
        /* mudança feita durante o envio continua na fila */
        if (n0 === dirtyN){ LS.del(DK); dirtyAfter = false; if (uid) tmAcct.clearDraft(box(), uid); }
        /* a conta tinha uma lista de ativos mais nova (de outro aparelho): o servidor ficou com ela e devolve para valer aqui */
        if (r.data.kept && r.data.kept.lists && window.tmListApply) try { tmListApply(r.data.kept.lists); } catch(e) {}
        if (r.data.kept && r.data.kept.quiet && window.tmQuietApply) try { tmQuietApply(r.data.kept.quiet); } catch(e) {}
        /* o que a conta tem agora: a partir daqui se vê o que mudou em cada aparelho */
        if (sent.app){ var kl = r.data.kept && r.data.kept.lists; if (kl){ sent.app.lists = kl.lists || sent.app.lists; sent.app.flags = kl.flags || {}; } tmMerge.setBase(box(), uid, r.data.version, sent.app); } }
      else if (r.status >= 400 && r.status < 500 && r.status !== 401 && Date.now() - pushWarned > 600000){
        pushWarned = Date.now();
        var big = r.data && /grande/i.test(String(r.data.message || ""));
        if (typeof toast === "function") toast(tx("Conta"), tx(big ? "A conta recusou as alterações: os dados passaram do limite de tamanho. Elas continuam salvas neste aparelho." : "A conta recusou as alterações (erro {0}). Elas continuam salvas neste aparelho.", r.status));
      }
    }, function(){});
  }
  /* chamado pelo save() do app. Só depois que esta página ligou a sessão a um GET /state. */
  function dirty(){
    if (!window.tmAcct.maySend(Object.assign(snap(), {dirtyAfterBind:true}))) return;
    dirtyAfter = true; dirtyN++; LS.set(DK, "1");
    try { var st = JSON.parse(LS.get(APPKEY) || "null"); if (st) tmAcct.writeDraft(box(), boundUid, Number(LS.get(VK) || 0), st); } catch(e) {}
    clearTimeout(pushT); pushT = setTimeout(function(){ push(); }, 2500);
  }
  function logout(){
    var s = getS(); if (!s) return;
    var uid0 = uidOf(s.user), send = dirtyAfter && boundUid === uid0;
    if (window.tmAuth) tmAuth.blocked = true;
    switching = true; clearTimeout(pushT); boundUid = null; dirtyAfter = false; gen++;
    var flush = send ? call("/state", {method:"PUT", body:{data:localData()}, token:s.accessToken}) : Promise.resolve();
    flush.catch(function(){}).then(function(){ return call("/auth/logout", {method:"POST", body:{refreshToken:s.refreshToken}}); })
      .catch(function(){}).then(function(){
        tmAcct.commitSession(box(), {action:"logout", sessionId:uid0});
        LS.del(SK); LS.del(VK); LS.del(DK); syncEpoch(); reload();
      });
  }
  /* excluir a conta (Configurações › Perfil): confirma digitando o e-mail; o servidor apaga tudo e este aparelho sai da conta */
  function deleteAccount(){
    var s = getS(); if (!s || typeof ask !== "function") return;
    var em = s.user && s.user.email, want = em || "EXCLUIR";
    var auto = typeof trAutoNote === "function" ? trAutoNote() : "";
    ask((auto ? auto + "\n\n" : "") + tx("Para excluir a conta de vez, digite {0}:", want)).then(function(v?){
      if (v == null) return;
      if (String(v).trim().toLowerCase() !== String(want).toLowerCase()){ if (typeof toast === "function") toast(tx("Não confere — a conta não foi excluída.")); return; }
      authed("/account", {method:"DELETE", body:{confirm:v}}).then(function(r?){
        if (!r || (r.status !== 204 && !r.ok)){ if (typeof toast === "function") toast(tx("O servidor não excluiu a conta. Tente de novo.")); return; }
        var uid0 = uidOf(s.user); if (window.tmAuth) tmAuth.blocked = true; switching = true; clearTimeout(pushT); boundUid = null; dirtyAfter = false; gen++;
        tmAcct.commitSession(box(), {action:"logout", sessionId:uid0}); LS.del(SK); LS.del(VK); LS.del(DK); syncEpoch(); reload();
      }, function(){ if (typeof toast === "function") toast(tx("O servidor não excluiu a conta. Tente de novo.")); });
    });
  }
  /* abre a tela de entrar. A cópia de outra conta não segue para a sessão nova. */
  /* a tela de conta abre por cima do app (os gráficos continuam rodando); fechar não recarrega nada */
  function login(){ if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loginUi); else loginUi(); }
  var prevBack = null, escH = null;
  function cancelLogin(){
    var w = document.getElementById("tmLogin"); if (!w) return;
    w.remove(); document.removeEventListener("keydown", escH, true);
    window.tmBack = prevBack; prevBack = null;
  }
  /* Depois de entrar: o que estava no aparelho fica guardado e não vai para a conta. */
  function afterLogin(data?){
    if (window.tmAuth) tmAuth.blocked = true;
    switching = true; clearTimeout(pushT); boundUid = null; dirtyAfter = false; gen++;
    var uid = uidOf(data && data.user);
    setS(data); sess = getS(); LS.del(WANT);
    if (!uid){ tmAcct.commitSession(box(), {action:"logout"}); syncEpoch(); reload(); return Promise.resolve(); }
    return authed("/state").then(function(s?){
      var q: any = {action:"login", sessionId:uid, remoteOk:!!(s && s.ok), heldVersion:Number(LS.get(VK) || 0)};
      if (s && s.ok){ q.remoteVersion = (s.data && s.data.version) || 0; q.remoteApp = s.data && s.data.data && s.data.data.app; if (q.remoteVersion > 0) LS.set(VK, String(q.remoteVersion)); }
      var res = tmAcct.commitSession(box(), q);
      if (res.bind) boundUid = uid;
      syncEpoch();
      if (res.keepLocal){ if (q.heldVersion) LS.set(VK, String(Math.max(q.heldVersion, q.remoteVersion || 0))); return; }
      if (q.remoteVersion > 0){
        /* conta existente: abre nas abas/layout da conta (sem recriar o layout aberto neste aparelho) */
        try { history.replaceState(null, "", location.pathname + location.search); } catch(e) {}
        if (window.mgApi && mgApi.sessionSet){ var ap = q.remoteApp || {}; try { mgApi.sessionSet({tabs:(ap.tabs && ap.tabs.length ? ap.tabs : [ap.lastProfile]).filter(Boolean), active:ap.lastProfile || ""}); } catch(e) {} }
      }
      /* 1º login (conta vazia): o que já estava no aparelho vai para a conta */
      if (res.pushLocal) return call("/state", {method:"PUT", body:{data:localData()}, token:getS().accessToken}).then(function(r?){ if (r.ok && r.data) LS.set(VK, String(r.data.version)); }, function(){});
    }, function(){ tmAcct.commitSession(box(), {action:"login", sessionId:uid, remoteOk:false}); syncEpoch(); }).then(function(){ reload(); });
  }
  /* cópias separadas no aparelho (tm-bak-*) desta conta (ou sem conta), mais recentes primeiro */
  function backups(uid?){
    var out = [], when: any = {}, i, k;
    try { when = JSON.parse(LS.get("tm-bak-when") || "{}"); } catch(e) {}
    var tag = uid ? String(uid).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) : "anon";
    try { for (i = 0; i < localStorage.length; i++){ k = localStorage.key(i);
      if (!k || k.indexOf("tm-bak-" + tag + "-") !== 0) continue;
      var a = null; try { a = JSON.parse(LS.get(k)); } catch(e) {}
      if (!a || !a.profiles) continue;
      out.push({key:k, when:when[k] || 0, c:tmAcct.counts(a), names:Object.keys(a.profiles).slice(0, 8)}); } } catch(e) {}
    return out.sort(function(x?, y?){ return (y.when - x.when) || ((y.c.profiles + y.c.alerts + y.c.drawings) - (x.c.profiles + x.c.alerts + x.c.drawings)); });
  }
  function restoreBak(key?){
    var raw = LS.get(key); if (!raw) return;
    var a; try { a = JSON.parse(raw); } catch(e) { return; }
    var cur = null; try { cur = JSON.parse(LS.get(APPKEY) || "null"); } catch(e) {}
    if (cur){ tmAcct.park(box(), JSON.stringify(cur), LS.get(OWNER)); a.tz = cur.tz; a.notify = a.notify || {};
      if (cur.notify) ["tgToken", "tgChat", "telegram"].forEach(function(k?){ if (cur.notify[k] !== undefined) a.notify[k] = cur.notify[k]; }); }
    if (window.tmAuth) tmAuth.blocked = true; switching = true; clearTimeout(pushT); gen++;
    LS.set(APPKEY, JSON.stringify(a)); LS.set(DK, "1"); LS.set("tm-epoch", String(Date.now())); syncEpoch();
    if (window.mgApi && mgApi.sessionSet){ try { mgApi.sessionSet({tabs:(a.tabs && a.tabs.length ? a.tabs : [a.lastProfile]).filter(Boolean), active:a.lastProfile || ""}); } catch(e) {} }
    try { history.replaceState(null, "", location.pathname + location.search); } catch(e) {}
    reload();
  }
  function userLabel(u?){ return u ? (u.email || u.displayName || "conta") : ""; }

  /* ---------- login social: PKCE do app (o segredo nunca sai daqui; o servidor só vê o sha256) ---------- */
  function b64url(bytes?){ var s = ""; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function sha256(str?){
    var data = new TextEncoder().encode(str);
    if (window.crypto && crypto.subtle) return crypto.subtle.digest("SHA-256", data).then(function(b?){ return new Uint8Array(b); });
    return Promise.resolve(sha256js(data));
  }
  function sha256js(m?){   /* reserva para contextos sem crypto.subtle */
    var K = [], H = [1779033703, -1150833019, 1013904242, -1521486534, 1359893119, -1694144372, 528734635, 1541459225], i, j;
    for (i = 0, j = 2; i < 64; j++){ var p = true; for (var d = 2; d * d <= j; d++) if (j % d === 0){ p = false; break; } if (p) K[i++] = (Math.pow(j, 1 / 3) % 1) * 4294967296 | 0; }
    var l = m.length, n = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(n); b.set(m); b[l] = 128;
    var bits = l * 8; b[n - 4] = bits >>> 24; b[n - 3] = bits >>> 16; b[n - 2] = bits >>> 8; b[n - 1] = bits;
    var w = new Array(64), r = function(x?, c?){ return (x >>> c) | (x << (32 - c)); };
    for (var o = 0; o < n; o += 64){
      for (i = 0; i < 16; i++) w[i] = b[o + 4 * i] << 24 | b[o + 4 * i + 1] << 16 | b[o + 4 * i + 2] << 8 | b[o + 4 * i + 3];
      for (i = 16; i < 64; i++){ var s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
      var a = H.slice();
      for (i = 0; i < 64; i++){
        var S1 = r(a[4], 6) ^ r(a[4], 11) ^ r(a[4], 25), ch = (a[4] & a[5]) ^ (~a[4] & a[6]), t1 = (a[7] + S1 + ch + K[i] + w[i]) | 0;
        var S0 = r(a[0], 2) ^ r(a[0], 13) ^ r(a[0], 22), mj = (a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]), t2 = (S0 + mj) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
      }
      for (i = 0; i < 8; i++) H[i] = (H[i] + a[i]) | 0;
    }
    var out = new Uint8Array(32); for (i = 0; i < 8; i++){ out[4 * i] = H[i] >>> 24; out[4 * i + 1] = H[i] >>> 16; out[4 * i + 2] = H[i] >>> 8; out[4 * i + 3] = H[i]; }
    return out;
  }
  var onErr = function(m?){ if (typeof toast === "function") toast("TradingMiu", m); else console.warn(m); };   /* sem alert(): ele trava a página e para os gráficos */
  var LINK = "tm-link";
  function readLink(){ try { return JSON.parse(sessionStorage.getItem(LINK) || LS.get(LINK) || "null"); } catch(e) { return null; } }
  function clearLink(){ try { sessionStorage.removeItem(LINK); } catch(e) {} LS.del(LINK); }
  function note(m?){ var e = document.getElementById("tmErr"); if (e) e.textContent = m; else if (typeof toast === "function") toast("Conta", m); else onErr(m); }
  function exchange(code?){
    var v = (KIND === "web" ? sessionStorage.getItem(OV) : null) || LS.get(OV);
    var pending = readLink();
    try { sessionStorage.removeItem(OV); } catch(e) {} LS.del(OV);
    if (!v){ clearLink(); onErr("Login expirado, tente de novo."); return Promise.resolve(); }
    return call("/auth/oauth/exchange", {method:"POST", body:{code:code, verifier:v}}).then(function(r?){
      if (pending){
        clearLink();
        if (!r.ok){ note(r.status === 401 ? "Login expirado, tente de novo." : "Não foi possível ligar a conta."); return; }
        var gate = window.tmAcct.adoptLink(pending, r.data);
        if (!gate.ok){ note(gate.text); return; }
        setS(r.data); sess = getS();
        note(NAMES[pending.provider] + " ligado a esta conta.");
        var boxEl = document.getElementById("acctSumM") || document.getElementById("acctSumD");
        if (boxEl) fillAccount(boxEl);
        return;
      }
      if (!r.ok){ onErr(r.status === 401 ? "Login expirado, tente de novo." : "Não foi possível entrar (" + r.status + ")."); return; }
      return afterLogin(r.data);
    }, function(){ if (pending) clearLink(); onErr("Sem conexão com o servidor."); });
  }
  /* retorno do login social (Android: deep link tradingmiu://auth; desktop: servidor local do app) */
  function oauthDone(code?, err?){
    var d = window.tmAcct.oauthReturn(readLink(), code, err);
    if (!d.exchange){ if (d.clearPending) clearLink(); if (d.text) onErr(d.text); return; }
    exchange(code);
  }
  function social(p?){
    clearLink();
    var vb = new Uint8Array(32); crypto.getRandomValues(vb); var v = b64url(vb);
    return sha256(v).then(function(h?){
      var cc = b64url(h), q = "?app=" + KIND + "&cc=" + cc;
      if (KIND === "web"){
        try { sessionStorage.setItem(OV, v); } catch(e) { LS.set(OV, v); }
        location.href = API + "/auth/oauth/" + p + "/start" + q + (/\/m\.html$/.test(location.pathname) ? "&page=m" : "");
      } else if (KIND === "android"){
        LS.set(OV, v);
        if (TmAndroid.openUrl) TmAndroid.openUrl(API.replace(/^\//, ORIGIN + "/") + "/auth/oauth/" + p + "/start" + q);
        else onErr(tx("Atualize o app para entrar com {0}.", NAMES[p] || p));
      } else if (window.mgApi.oauth){
        LS.set(OV, v);
        return window.mgApi.oauth(API + "/auth/oauth/" + p + "/start" + q + "&port={PORT}").then(function(r?){ oauthDone(r && r.code, r && r.error); });
      } else onErr(tx("Atualize o app para entrar com {0}.", NAMES[p] || p));
    });
  }

  function startLink(provider?){
    var uid = uidOf(sess && sess.user);
    if (!uid || LINKABLE.indexOf(provider) < 0) return;
    var desk = KIND === "desktop";
    if (desk && !(window.mgApi && window.mgApi.oauthListen)){ note("No aplicativo instalado, conecte pelo navegador."); return; }
    var vb = new Uint8Array(32); crypto.getRandomValues(vb); var v = b64url(vb), lis = null;
    return (desk ? window.mgApi.oauthListen() : Promise.resolve(null)).then(function(l?){
      if (desk && !(l && l.port)){ note(tx("Não foi possível abrir o vínculo.")); throw 0; }
      lis = l; return sha256(v);
    }).then(function(h?){
      var body: any = {app: KIND, cc: b64url(h)};
      if (lis) body.port = lis.port;
      if (KIND === "web" && /\/m\.html$/.test(location.pathname)) body.page = "m";
      return authed("/auth/oauth/" + provider + "/link", {method:"POST", body: body, cache:"no-store"}).then(function(r?){
        if (!r.ok || !r.data || typeof r.data.url !== "string"){ note((r.data && typeof r.data.message === "string" && r.data.message) || "Não foi possível abrir o vínculo."); return; }
        var pack = JSON.stringify({uid: uid, provider: provider});
        try { sessionStorage.setItem(OV, v); sessionStorage.setItem(LINK, pack); } catch(e) {}
        LS.set(OV, v); LS.set(LINK, pack);
        if (lis) return window.mgApi.oauthWait(lis.id, r.data.url).then(function(x?){ oauthDone(x && x.code, x && x.error); });
        if (KIND === "android" && window.TmAndroid && TmAndroid.openUrl) TmAndroid.openUrl(r.data.url);
        else location.href = r.data.url;
      }, function(){ note("Sem conexão com o servidor."); });
    }, function(){});
  }
  function unlink(provider?, el?){
    authed("/auth/identities/" + provider, {method:"DELETE", cache:"no-store"}).then(function(r?){
      var msg = r.data && typeof r.data.message === "string" ? r.data.message : "";
      var res = window.tmAcct.unlinkResult(r.status, msg);
      note(res.ok ? NAMES[provider] + " desconectado." : res.text);
      if (res.ok && el) fillAccount(el);
    }, function(){ note("Sem conexão com o servidor."); });
  }
  function tx(s?, ..._a: any[]){ return typeof t === "function" ? t.apply(null, arguments) : s; }
  function elNode(tag?, cls?, text?){ var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function askOut(){
    var u = userLabel(sess && sess.user);
    var auto = typeof trAutoNote === "function" ? trAutoNote() : ""; if (auto) u += "\n\n" + auto;
    if (typeof confirmBox === "function") confirmBox(tx("Sair da conta"), u, tx("Sair"), logout);
    else if (confirm(tx("Sair da conta") + " " + u + "?")) logout();
  }
  /* imagem do aparelho → data URL JPEG 128×128 (centro recortado em quadrado) */
  function avatarData(file?){
    return new Promise(function(ok?, bad?){
      if (!/^image\//.test(file.type || "") || file.size > 20 * 1024 * 1024) return bad(new Error("tipo"));
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function(){ try {
        var w = im.naturalWidth, h = im.naturalHeight, s = Math.min(w, h); if (!s) throw new Error("vazia");
        var c = document.createElement("canvas"); c.width = c.height = 128; var g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 128); g.imageSmoothingQuality = "high";
        g.drawImage(im, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 128, 128);
        URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.85)); } catch(e) { URL.revokeObjectURL(url); bad(e); } };
      im.onerror = function(){ URL.revokeObjectURL(url); bad(new Error("imagem")); };
      im.src = url;
    });
  }
  function fillAccount(el?){
    if (!el || !window.tmAcct) return;
    el.className = "acct"; el.textContent = "";
    var u = sess && sess.user, uid = uidOf(u);
    /* 0.43.12: cabeçalho do perfil com avatar (foto ou iniciais), nome, e-mail e selo do papel; datas da conta em cartões */
    var id = elNode("div", "acct-id" + (u ? " acct-hero" : ""));
    var av = elNode("span", "acct-av" + (u ? " on" : ""));
    av.innerHTML = u ? "" : ph("user");
    if (u){
      var pic = u.avatarUrl || u.photoURL || u.picture || u.avatar;
      if (pic){ var im = document.createElement("img"); im.src = pic; im.alt = ""; im.referrerPolicy = "no-referrer"; av.appendChild(im); }
      else { var nm0 = String(u.displayName || "").trim().split(/\s+/).filter(Boolean);
        av.textContent = (nm0.length > 1 ? nm0[0].charAt(0) + nm0[nm0.length - 1].charAt(0) : (nm0[0] || u.email || "?").charAt(0)).toUpperCase(); }
    }
    var who = elNode("div", "acct-who");
    var nameTxt = u ? (u.displayName || (u.email ? String(u.email).split("@")[0] : "") || tx("Conta aberta")) : tx("Sem conta");
    who.appendChild(elNode("b", "", nameTxt));
    who.appendChild(elNode("small", "", u ? (u.email || (uid ? tx("Conta") : tx("sem identificador"))) : tx("Neste aparelho")));
    if (u){ var tags = elNode("div", "acct-tags");
      tags.appendChild(elNode("span", "acct-badge" + (u.role === "admin" ? " adm" : ""), u.role === "admin" ? tx("Administrador") : tx("Conta")));
      if (u.disabled) tags.appendChild(elNode("span", "acct-badge off", tx("Conta desativada.")));
      who.appendChild(tags); }
    id.append(av, who);
    /* 0.44.4: foto de perfil vem do login social (Google, GitHub, Facebook, X, Telegram); dá para tirar ou voltar a usar */
    if (u){ var pics = elNode("div", "acct-pics");
      var done = function(r?){ if (r.ok && r.data && r.data.id){ setUser(r.data); fillAccount(el); repaintMore(); } else { pics.querySelectorAll("button").forEach(function(x?){ x.disabled = false; }); note((r.data && typeof r.data.message === "string" && r.data.message) || tx("Não foi possível salvar.")); } };
      var fail = function(){ pics.querySelectorAll("button").forEach(function(x?){ x.disabled = false; }); note(tx("Sem conexão com o servidor.")); };
      var busy = function(){ pics.querySelectorAll("button").forEach(function(x?){ x.disabled = true; }); };
      /* 0.44.5: foto escolhida no aparelho — recorta o centro em quadrado e manda 128 px em JPEG */
      var up = ui.node(ui.btn(tx("Escolher foto…"), {sm:true, cls:"acct-up"}), function(){ var fi = document.createElement("input"); fi.type = "file"; fi.accept = "image/*";
        fi.onchange = function(){ var f = fi.files && fi.files[0]; if (!f) return; busy();
          avatarData(f).then(function(d?){ return authed("/me/avatar", {method:"POST", body:{image:d}, cache:"no-store"}).then(done, fail); },
                             function(){ fail(); note(tx("Não foi possível abrir a imagem.")); }); };
        fi.click(); });
      pics.appendChild(up);
      var pf = ui.node(ui.btn(u.avatarUrl ? tx("Remover foto") : tx("Usar foto do login"), {sm:true, kind:"quiet", title:u.avatarUrl ? "" : tx("A foto vem da próxima entrada com Google, GitHub, Facebook, X ou Telegram.")}), function(){ busy();
        (u.avatarUrl ? authed("/me/avatar", {method:"DELETE", cache:"no-store"}) : authed("/me/avatar/restore", {method:"POST", body:{}, cache:"no-store"})).then(done, fail); });
      pics.appendChild(pf);
      who.appendChild(pics);
      if (!(fillAccount as any).me){ (fillAccount as any).me = 1;
        authed("/me", {cache:"no-store"}).then(function(r?){ if (r.ok && r.data && r.data.id === u.id && ((r.data.avatarUrl || null) !== (u.avatarUrl || null) || (r.data.role && r.data.role !== u.role))){ setUser(r.data); fillAccount(el); repaintMore(); } }, function(){}); } }
    if (u) id.appendChild(ui.node(ui.btn(tx("Sair"), {icon:"sign-out", cls:"acct-out"}), askOut));
    el.appendChild(id);
    if (u){
      var dt = function(v?){ var d: any = v ? new Date(v) : null; return d && !isNaN(d) ? d.toLocaleDateString(undefined, {day:"2-digit", month:"short", year:"numeric"}) : ""; };
      var cards = [[ph("calendar"), tx("Membro desde"), dt(u.createdAt)], [ph("clock"), tx("Último acesso"), dt(u.lastLoginAt)]].filter(function(c?){ return c[2]; });
      if (cards.length){ var info = elNode("div", "acct-info");
        cards.forEach(function(c?){ var cd = elNode("div", "acct-card"); cd.innerHTML = c[0]; var tx2 = elNode("div", ""); tx2.appendChild(elNode("small", "", c[1])); tx2.appendChild(elNode("b", "", c[2])); cd.appendChild(tx2); info.appendChild(cd); });
        el.appendChild(info); }
    }
    if (!u) el.appendChild(ui.node(ui.btn(tx("Entrar ou criar conta"), {kind:"main", full:true, icon:"sign-in", cls:"acct-cta"}), login));
    /* contadores "Neste aparelho / Na conta" saíram (eram diagnóstico da sincronização) */
    var more = [], foreign = 0, i, k;
    try { for (i = 0; i < localStorage.length; i++){ k = localStorage.key(i); if (k && k.indexOf("tm-bak-") === 0) foreign++; } } catch(e) {}
    if (foreign) more.push(tx("Há dados de outra conta guardados neste aparelho; eles não entram nesta conta."));
    /* opções de recuperação/restauração de layouts saíram da interface; as cópias continuam guardadas */
    var baks = []; more = [];
    function details(){
      if (!more.length && !baks.length) return;
      var d = document.createElement("details"); d.className = "acct-more";
      d.appendChild(elNode("summary", "", tx("Mais")));
      more.forEach(function(line?){ d.appendChild(elNode("p", "", line)); });
      if (baks.length){
        d.appendChild(elNode("p", "", tx("Cópias guardadas neste aparelho (de quando a conta saiu ou foi trocada):")));
        baks.forEach(function(b?){
          var row = elNode("div", "acct-bak"), c = b.c;
          row.appendChild(elNode("span", "", (b.when ? new Date(b.when).toLocaleString() + " · " : "") + tx("{0} layouts ({1})", c.profiles, b.names.join(", ")) + " · " + tx("{0} alertas", c.alerts) + " · " + tx("{0} desenhos", c.drawings) + " · " + tx("{0} ativos nas listas", c.items)));
          var go = ui.node(ui.btn(tx("Restaurar"), {full:true}), function(){ var q = tx("Trocar o que está aberto agora por esta cópia? O atual também fica guardado.");
            if (typeof confirmBox === "function") confirmBox(tx("Restaurar cópia"), q, tx("Restaurar"), function(){ restoreBak(b.key); }); else if (confirm(q)) restoreBak(b.key); });
          row.appendChild(go); d.appendChild(row);
        });
        if (baks.length) d.open = true;
      }
      el.appendChild(d);
    }
    if (!u){ details(); return; }
    /* Vincular contas: botão que abre a lista das formas de entrar ativas no servidor, com o que já está ligado */
    var box = elNode("div", "acct-prov"); box.hidden = true;
    var links = ui.node(ui.btn(tx("Vincular contas"), {full:true, icon:"link", tail:"caret-down", cls:"acct-cta"}), function(){ box.hidden = !box.hidden; links.classList.toggle("open", !box.hidden); links.setAttribute("aria-expanded", String(!box.hidden)); });
    links.insertAdjacentHTML("beforeend", '<small class="acct-cnt"></small>');
    el.appendChild(links); el.appendChild(box);
    box.appendChild(elNode("p", "acct-note", tx("Lendo…")));
    Promise.all([authed("/account", {cache:"no-store"}), call("/auth/providers").catch(function(){ return {ok:false}; })]).then(function(rs?: any){
      if (!el.isConnected) return;
      var r = rs[0], view = window.tmAcct.accountView(r.status, r.data);
      var active = rs[1].ok && rs[1].data && rs[1].data.providers || ["google", "github"];
      box.textContent = "";
      if (!view.supported){ box.appendChild(elNode("p", "acct-note", tx(view.unread ? "Não deu para ler" : "O servidor não lista vínculos."))); details(); return; }
      if (view.disabled) more.push(tx("Conta desativada."));
      if (view.hasPassword) more.push(tx("Senha nesta conta."));
      else if (view.noPassword) more.push(tx("Sem senha nesta conta."));
      var order = ["google", "github", "microsoft", "apple", "facebook", "x", "telegram"], linked = 0;
      order.filter(function(p?){ return active.indexOf(p) >= 0 || view.identities[p]; }).forEach(function(p?){
        var idn = view.identities[p]; if (idn) linked++;
        var row = elNode("div", "acct-row" + (idn ? " on" : ""));
        var mark = elNode("span", "acct-mark"); mark.innerHTML = (typeof ICONS !== "undefined" && ICONS[p]) || ph("link");
        var lab = elNode("div", "acct-who");
        lab.appendChild(elNode("b", "", NAMES[p]));
        lab.appendChild(elNode("small", "", idn ? (idn.email || idn.username || tx("Vinculada")) : tx("Não vinculada")));
        row.append(mark, lab);
        if (idn){
          var off = ui.node(ui.btn(tx("Desconectar"), {sm:true, icon:"link-break"}), function(){ var go = function(){ unlink(p, el); }; if (typeof confirmBox === "function") confirmBox(tx("Desconectar {0}", NAMES[p]), tx("Desconectar {0} desta conta? Você continua entrando pelas outras formas ligadas.", NAMES[p]), tx("Desconectar"), go); else if (confirm(tx("Desconectar {0} desta conta?", NAMES[p]))) go(); });
          row.appendChild(off);
        } else if (KIND === "desktop" && !(window.mgApi && window.mgApi.oauthListen)){
          row.appendChild(elNode("small", "acct-soon", tx("pelo navegador")));
        } else if (LINKABLE.indexOf(p) >= 0){
          row.appendChild(ui.node(ui.btn(tx("Conectar"), {sm:true, kind:"main", icon:"link"}), function(){ startLink(p); }));
        } else row.appendChild(elNode("small", "acct-soon", tx("em breve")));
        box.appendChild(row);
      });
      if (KIND === "desktop" && !(window.mgApi && window.mgApi.oauthListen)) box.appendChild(elNode("p", "acct-note", tx("No aplicativo instalado, conecte pelo navegador.")));
      links.querySelector(".acct-cnt").textContent = linked ? tx("{0} vinculada(s)", linked) : "";
      details();
    }).catch(function(){ if (!el.isConnected) return; box.textContent = ""; box.appendChild(elNode("p", "acct-note", tx("Não deu para ler"))); details(); });
  }
  /* rede de segurança: ao voltar para a janela, se a conta salva não é a que esta janela mostra (outra janela entrou
     ou saiu e o aviso se perdeu), recarrega para todas mostrarem o mesmo estado */
  function recheck(){ if (switching || document.getElementById("tmLogin")) return; var now = uidOf(getS() && getS().user), mine = uidOf(sess && sess.user); if (now !== mine) reload(); }
  addEventListener("focus", recheck); document.addEventListener("visibilitychange", function(){ if (!document.hidden) recheck(); });
  /* 0.46.4: papel (admin) promovido depois do login passa a valer sem sair e entrar de novo */
  /* 0.46.5: confere o papel no servidor ao abrir, a cada 10 min e ao abrir as Configurações (devolve true se mudou) */
  function refreshMe(){ var s0 = getS(); if (!(s0 && s0.user)) return Promise.resolve(false);
    return authed("/me", {cache:"no-store"}).then(function(r?){ var s1 = getS(); if (r.ok && r.data && s1 && s1.user && r.data.id === s1.user.id && r.data.role && r.data.role !== s1.user.role){ setUser(r.data); if (window.tmAuth) tmAuth.user = getS().user; return true; } return false; }, function(){ return false; }); }
  setTimeout(refreshMe, 6000); setInterval(refreshMe, 600000);
  function isAdmin(){ var u = getS() && getS().user; return !!(u && u.role === "admin"); }
  window.tmAuth = {refreshMe:refreshMe, token:function(){ var s = getS(); if (!s) return Promise.reject(new Error("sem sessão")); return s.exp > Date.now() ? Promise.resolve(s.accessToken) : refresh(); }, api:API, kind:KIND, user:sess && sess.user, label:userLabel(sess && sess.user), blocked:false, epoch:epoch, authed:authed, dirty:dirty, push:push, logout:logout, login:login, oauthDone:oauthDone, fillAccount:fillAccount, deleteAccount:deleteAccount, isAdmin:isAdmin};
  /* volta do login social no app (Android/desktop) com a tela de login fechada: troca o código do mesmo jeito */

  var ICONS: any = {
    google:'<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.7V6.6h-4a12 12 0 0 0 0 10.9z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8z"/></svg>',
    apple:'<svg viewBox="0 0 24 24"><path fill="#fff" d="M16.4 12.7c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9s-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6s1.8-.8 3.3-.8 2 .8 3.3.8 2.2-1.3 3-2.5c1-1.4 1.4-2.8 1.4-2.9 0 0-2.6-1-2.5-4.1zM13.9 5.1c.7-.9 1.2-2 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.9-1.4z"/></svg>',
    github:'<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.1 4.9 18.1 5.2 18.1 5.2c.7 1.7.3 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5z"/></svg>',
    telegram:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#29a9eb"/><path fill="#fff" d="M5.5 11.7l11.6-4.5c.5-.2 1 .1.8.9l-2 9.3c-.1.7-.5.8-1.1.5l-3-2.2-1.5 1.4c-.2.2-.3.3-.6.3l.2-3.1 5.6-5c.2-.2 0-.3-.4-.1l-6.9 4.3-3-.9c-.6-.2-.7-.6.3-.9z"/></svg>',
    x:'<svg viewBox="0 0 24 24"><path fill="#fff" d="M18.2 2.3h3.4l-7.4 8.4 8.7 11.5h-6.8l-5.3-7-6.1 7H1.3l7.9-9L.8 2.3h7l4.8 6.4zm-1.2 17.9h1.9L7 4.2H5z"/></svg>'
  };
  ICONS.microsoft = '<svg viewBox="0 0 24 24"><path fill="#f25022" d="M1 1h10.5v10.5H1z"/><path fill="#7fba00" d="M12.5 1H23v10.5H12.5z"/><path fill="#00a4ef" d="M1 12.5h10.5V23H1z"/><path fill="#ffb900" d="M12.5 12.5H23V23H12.5z"/></svg>';
  ICONS.facebook = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#1877f2"/><path fill="#fff" d="M15.1 12.6l.4-2.9h-2.8V7.9c0-.8.4-1.6 1.6-1.6h1.3V3.8s-1.1-.2-2.2-.2c-2.3 0-3.8 1.4-3.8 3.9v2.2H7.1v2.9h2.5V20h3.1v-7.4z"/></svg>';
  var LINKABLE = ["google", "github", "telegram", "microsoft", "facebook", "apple", "x"];
  var NAMES = {google:"Google", microsoft:"Microsoft", facebook:"Facebook", apple:"Apple", github:"GitHub", telegram:"Telegram", x:"X"};
  function loginUi(){
    if (document.getElementById("tmLogin")) return;
    prevBack = window.tmBack; window.tmBack = function(){ cancelLogin(); return true; };   // voltar do Android = desistir de entrar
    escH = function(e?){ if (e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); cancelLogin(); } };   // ESC no Windows
    document.addEventListener("keydown", escH, true);
    var css = document.getElementById("tmLoginCss") || document.createElement("style"); css.id = "tmLoginCss";
    css.textContent = "#tmLogin{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:#000;padding:16px;overflow:auto}" +
      "#tmLogin form{width:100%;max-width:340px;background:#121317;border:1px solid #1f222b;border-radius:10px;padding:24px;display:flex;flex-direction:column;gap:10px;margin:auto}" +
      "#tmLogin h1{margin:0 0 6px;font-size:22px;font-weight:700;letter-spacing:-.5px;display:flex;align-items:center;justify-content:center;gap:9px;color:#d1d4dc}#tmLogin h1 svg{width:34px;height:34px}#tmLogin h1 .m{background:linear-gradient(90deg,#8B5CF6,#3FA6F5 60%,#19C8F8);-webkit-background-clip:text;background-clip:text;color:transparent}" +
      "#tmBackB{position:fixed;top:10px;left:10px}" +
      "#tmLogin p{margin:0 0 6px;color:#868c98;text-align:center;font-size:13px}" +
      "#tmLogin .u-in{height:44px;font-size:16px}#tmLogin .err{color:#ef5350;min-height:16px;font-size:13px;text-align:center}" +
      "#tmLogin .tmsep{display:flex;align-items:center;gap:8px;color:#5d606b;font-size:12px;margin:4px 0;white-space:nowrap}#tmLogin .tmsep i{flex:1;height:1px;background:#2a2e39}" +
      "#tmSoc{display:flex;flex-direction:column;gap:8px}#tmSoc svg{width:18px;height:18px;flex-shrink:0}";
    document.head.appendChild(css);
    var w = document.createElement("div"); w.id = "tmLogin";
    w.innerHTML = '<form autocomplete="on"><h1>' + tmLogo("L") + '<span>Trading<span class="m">Miu</span></span></h1><p id="tmSub">Entre com a sua conta</p>' +
      ui.input({id:"tmEmail", type:"email", ph:"Email", icon:"envelope-simple", attrs:{name:"email", autocomplete:"username", required:"required", "aria-label":"Email"}}) +
      ui.input({id:"tmPass", type:"password", ph:"Senha", icon:"lock-simple", attrs:{name:"password", autocomplete:"current-password", required:"required", minlength:1, maxlength:128, "aria-label":"Senha"}}) +
      '<div class="err" id="tmErr" role="alert"></div>' + ui.btn("Entrar", {id:"tmGo", kind:"main", full:true}) +
      /* login com outras contas abaixo do email e senha (como de costume nos outros serviços) */
      '<div class="tmsep" id="tmSep" style="display:none"><i></i>ou continue com<i></i></div><div id="tmSoc"></div>' +
      ui.btn("Não tem conta? Criar conta", {id:"tmMode", full:true}) +
      ui.btn("Agora não (continuar sem conta)", {id:"tmSkip", kind:"quiet", full:true}) + "</form>" +
      ui.icon("arrow-left", "Voltar", {id:"tmBackB"});
    document.body.appendChild(w);
    var signup = false, $ = function(i?){ return document.getElementById(i); }; ($("tmGo") as HTMLButtonElement).type = "submit";
    onErr = function(m?){ $("tmErr").textContent = m; };
    $("tmMode").onclick = function(){ signup = !signup; $("tmErr").textContent = "";
      $("tmSub").textContent = signup ? "Crie a sua conta" : "Entre com a sua conta"; $("tmGo").textContent = signup ? "Criar conta" : "Entrar";
      $("tmMode").textContent = signup ? "Já tem conta? Entrar" : "Não tem conta? Criar conta";
      $("tmPass").autocomplete = signup ? "new-password" : "current-password"; $("tmPass").placeholder = signup ? "Senha (mínimo 8 caracteres)" : "Senha"; };
    $("tmSkip").onclick = $("tmBackB").onclick = cancelLogin;
    /* botões de login social: só os provedores que o servidor tiver configurados */
    call("/auth/providers").then(function(r?){
      var list = r.ok && r.data && r.data.providers || []; if (!list.length) return;
      list.forEach(function(p?){ if (!NAMES[p]) return; var b = ui.node(ui.btn(tx("Continuar com {0}", NAMES[p]), {full:true, data:{p:p}}), function(){ $("tmErr").textContent = ""; social(p).catch(function(){ onErr("Não foi possível abrir o login."); }); });
        b.insertAdjacentHTML("afterbegin", ICONS[p]);
        $("tmSoc").appendChild(b); });
      $("tmSep").style.display = "";
    }).catch(function(){});
    w.querySelector("form").onsubmit = function(e?){
      e.preventDefault(); var email = $("tmEmail").value.trim(), pass = $("tmPass").value;
      if (signup && pass.length < 8){ $("tmErr").textContent = "A senha precisa ter pelo menos 8 caracteres."; return; }
      $("tmGo").disabled = true; $("tmErr").textContent = "";
      call(signup ? "/auth/signup" : "/auth/login", {method:"POST", body:{email:email, password:pass}}).then(function(r?){
        if (!r.ok){
          var m = r.data && r.data.message; if (Array.isArray(m)) m = m.join(" ");
          $("tmErr").textContent = r.status === 409 ? "Esse email já tem conta." : r.status === 429 ? "Muitas tentativas. Espere um pouco." : r.status === 401 ? "Email ou senha inválidos." : (m || "Erro " + r.status);
          $("tmGo").disabled = false; return;
        }
        return afterLogin(r.data);
      }, function(){ $("tmErr").textContent = "Sem conexão com o servidor."; $("tmGo").disabled = false; });
    };
    /* volta do login social na web: #tmcode=… ou #tmerr=… (lido antes de as abas reescreverem o endereço) */
    var mc = /[#&]tmcode=([^&]+)/.exec(oauthBack), me = /[#&]tmerr=([^&]+)/.exec(oauthBack);
    if (mc || me){ history.replaceState(null, "", location.pathname + location.search); oauthDone(mc && decodeURIComponent(mc[1]), me && decodeURIComponent(me[1])); }
    if (KIND !== "android") $("tmEmail").focus();
  }
  /* volta do login social na web (#tmcode / #tmerr): abre a tela de conta por cima do app para concluir */
  var oauthBack = location.hash;
  if (/[#&]tm(code|err)=/.test(oauthBack)) login();

  if (!sess){
    var own = LS.get(OWNER);
    if (own && own !== "anon" && LS.get("tm-relogin") !== own){ tmAcct.commitSession(box(), {action:"logout", sessionId:own}); syncEpoch(); }
    else if (own && LS.get("tm-relogin") === own && LS.get(WANT) === "1"){ LS.del(WANT); setTimeout(login, 600); }
    else if (!own) LS.set(OWNER, "anon");
  }
  if (sess){
    /* sessão salva: o app abre na hora; em segundo plano confere a conta. Não envia a cópia anterior. */
    addEventListener("pagehide", function(){ if (dirtyAfter && boundUid && !switching) push(true); });
    setTimeout(function(){
      if (switching || !uidOf(sess.user)) return;
      if (window.tmAuth) tmAuth.blocked = true; clearTimeout(pushT);
      authed("/state").then(function(r?){
        if (switching) return;
        var uid = uidOf(sess.user);
        var q: any = {action:"startup", sessionId:uid, remoteOk:!!(r && r.ok)};
        if (r && r.ok){ q.remoteVersion = (r.data && r.data.version) || 0; q.remoteApp = r.data && r.data.data && r.data.data.app; if (q.remoteVersion > 0) LS.set(VK, String(q.remoteVersion)); }
        var res = tmAcct.commitSession(box(), q);
        syncEpoch();
        if (res.bind){ boundUid = uid; dirtyAfter = !!res.restored || LS.get(DK) === "1"; }
        if (res.reload) reload();
        else { if (window.tmAuth) tmAuth.blocked = false;
          /* outro aparelho salvou na conta desde a última vez: junta com o que está aqui */
          if (res.bind && q.remoteApp && q.remoteVersion > 0 && window.tmStateJoin) try { if (window.tmStateJoin(q.remoteApp, q.remoteVersion, uid)){ dirtyAfter = true; LS.set(DK, "1"); } } catch(e) { console.warn("[tm] juntar conta", e); }
          if (dirtyAfter) push(); }
      }, function(){ if (window.tmAuth) tmAuth.blocked = false; });
    }, 800);
  }
  addEventListener("load", function(){ setTimeout(addLogout, 400); });

  /* barra de título: "…" das configurações do app ao lado dos controles da janela; logado, a inicial/foto do perfil no lugar
     (abre as mesmas configurações). Sem conta, aparece também "Entrar". Sair/excluir conta ficam em Configurações › Perfil. */
  function addLogout(){
    if (document.getElementById("tmMore") || window.TM_HDR_AV) return;   /* 0.49.0: no Windows a foto/menu fica no canto esquerdo da barra de cima (31.ts) */
    var tb = document.querySelector("#titlebar .tb-drag"); if (!tb || getComputedStyle(document.getElementById("titlebar")).display === "none") return;
    var box = document.createElement("span"); box.id = "tmMore"; box.style.cssText = "-webkit-app-region:no-drag;align-self:center;display:flex;gap:6px;margin-right:6px";
    if (!sess){ var inB = document.createElement("button"); inB.className = "ghost"; inB.title = tx("Entrar ou criar conta (sincroniza com os outros aparelhos)"); inB.innerHTML = ph("sign-in") + " " + tx("Entrar"); inB.onclick = login; box.appendChild(inB); }
    var b = document.createElement("button"); b.className = "ghost tb-more";
    var u = sess && sess.user;
    if (u){ var pic = u.avatarUrl || u.photoURL || u.picture || u.avatar; b.classList.add("tb-av"); b.title = tx("Configurações") + " — " + userLabel(u);
      if (pic){ var im = document.createElement("img"); im.src = pic; im.alt = ""; im.referrerPolicy = "no-referrer"; b.appendChild(im); }
      else b.textContent = ((u.displayName || u.email || "?").trim().charAt(0) || "?").toUpperCase(); }
    else { b.title = tx("Configurações"); b.innerHTML = ph("dots-three"); }
    b.onclick = function(){ if (typeof openAppCfg === "function") openAppCfg(); };
    box.appendChild(b); tb.parentNode.insertBefore(box, tb.nextSibling);
  }
})();
