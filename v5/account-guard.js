/* Cópia no aparelho e o que pode ir para a API.
   tm-owner só separa o aparelho. Enviar exige sessão ligada nesta página, depois de um GET /state. */
(function(root, factory){
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.tmAcct = api;
})(typeof window !== "undefined" ? window : global, function(){
  var APP = "mgapp-v1";
  function tag(owner){
    if (!owner) return "legacy";
    if (owner === "anon") return "anon";
    var s = String(owner).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
    return s || "legacy";
  }
  function hash(s){
    var h = 5381, i;
    for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }
  function blankApp(){
    return {lists:{"Minha lista":[]}, activeList:"Minha lista", closedSecs:{}, profiles:{Principal:{layout:"1", selected:0, slots:[{symbol:"BINANCE:BTCUSDT.P", interval:"60", style:"candle", inds:[], look:{}}]}}, lastProfile:"Principal", flags:{}, drawings:{}, alerts:[], alertLog:[], notify:{sound:true, desktop:true, telegram:false, tgToken:"", tgChat:""}};
  }
  function park(store, raw, owner){
    if (!raw) return null;
    var key = "tm-bak-" + tag(owner) + "-" + hash(raw);
    if (store.get(key) !== raw){
      try { store.set(key, raw); } catch(e) { return null; }
      try { var when = JSON.parse(store.get("tm-bak-when") || "{}"); when[key] = Date.now(); store.set("tm-bak-when", JSON.stringify(when)); } catch(e) {}
    }
    return key;
  }
  function draftKey(uid){ return "tm-draft-" + tag(uid); }
  /* Só a sessão já ligada a este uid grava o rascunho. Não copia anônimo, legado nem outra conta. */
  function writeDraft(store, uid, version, app){
    if (!uid || !app || typeof app !== "object") return;
    store.set(draftKey(uid), JSON.stringify({u:String(uid), v:version | 0, app:app}));
  }
  function readDraft(store, uid, version){
    if (!uid) return null;
    var raw = store.get(draftKey(uid));
    if (!raw) return null;
    try {
      var env = JSON.parse(raw);
      if (!env || env.u !== String(uid) || (env.v | 0) !== (version | 0) || !env.app || typeof env.app !== "object") return null;
      return env.app;
    } catch (e) { return null; }
  }
  function clearDraft(store, uid){ if (uid) store.del(draftKey(uid)); }
  /* Scripts Pine de duas cópias do app da mesma pessoa (duas janelas, ou aparelho e conta): em "to" fica a versão mais nova de cada um,
     com o histórico das duas. pineDel guarda o horário da exclusão, para o script não voltar.
     Devolve {changed, was:{id: código que "to" tinha}}. */
  function joinPine(to, from){
    var res = {changed:false, was:{}}, k, D;
    if (!to || !from) return res;
    for (k in from.pineDel || {}) if (!((to.pineDel || {})[k] >= from.pineDel[k])){ (to.pineDel || (to.pineDel = {}))[k] = from.pineDel[k]; res.changed = true; }
    D = to.pineDel || {};
    var L = Array.isArray(to.pineScripts) ? to.pineScripts : [];
    var gone = function(s){ return D[s.id] >= (+s.updated || 0); };
    (Array.isArray(from.pineScripts) ? from.pineScripts : []).forEach(function(s){
      if (!s || !s.id || gone(s)) return;
      var i = L.findIndex(function(x){ return x && x.id === s.id; });
      if (i < 0){ L.unshift(s); res.changed = true; return; }
      var o = L[i], a = +s.updated || 0, b = +o.updated || 0;
      if (a === b) return;
      var win = a > b ? s : o, lose = a > b ? o : s, seen = {}, had = (win.versions || []).length;
      if (win.src !== lose.src){
        var V = (win.versions || []).concat(lose.versions || []).filter(function(v){ var q = v.t + "|" + v.src; if (seen[q]) return false; return seen[q] = true; });
        if (!V.some(function(v){ return v.src === lose.src; })) V.push({t:+lose.updated || 0, src:lose.src});
        if (V.length !== had){ V.sort(function(x, y){ return (x.t || 0) - (y.t || 0); }); V.forEach(function(v, n){ v.n = n + 1; }); win.versions = V.slice(-50); if (win === o) res.changed = true; }
      }
      if (win === s){ if (o.src !== s.src) res.was[s.id] = o.src; L[i] = s; res.changed = true; }
    });
    var keep = L.filter(function(s){ return s && !gone(s); });
    if (keep.length !== L.length) res.changed = true;
    if (res.changed || to.pineScripts) to.pineScripts = keep;
    return res;
  }
  /* cópia da conta no lugar da do aparelho: o script salvo aqui depois dela não se perde. pineLate avisa quais gráficos atualizar ao abrir. */
  function withPine(chosen, raw){
    try { var a = JSON.parse(chosen), j = joinPine(a, JSON.parse(raw)); if (!j.changed) return chosen;
      a.pineLate = Object.assign({}, a.pineLate, j.was); return JSON.stringify(a); } catch(e) { return chosen; }
  }
  /* o mesmo para alertas, desenhos e listas: o que mudou aqui desde a última vez em que este aparelho e a conta ficaram iguais é refeito sobre a cópia dela */
  function withLocal(store, uid, chosen, raw, ver){
    var out = withPine(chosen, raw), M = typeof tmMerge !== "undefined" ? tmMerge : null; if (!M) return out;
    try { var a = JSON.parse(out), b = JSON.parse(raw); if (b.drawTz != null && a.drawTz != null && a.drawTz !== b.drawTz){ M.shift(b.drawings, a.drawTz - b.drawTz); b.drawTz = a.drawTz; }
      if (!M.getBase(store, uid)) return out;
      var ops = ver == null ? M.since(store, uid, b) : M.ownOps(store, uid, b, a, ver);
      var w = M.snap(a); M.apply(a, ops); if (!M.diff(w, a, M.snap(a), 0).length) return out;
      if (ops.some(function(o){ return o.c === "lists" || o.c === "flags"; }) && b.syncAt && b.syncAt.lists) a.syncAt = Object.assign({}, a.syncAt, {lists:Math.max(b.syncAt.lists, ((a.syncAt || {}).lists || 0) + 1)});
      return JSON.stringify(a); } catch(e) { return out; }
  }
  function forget(store){ if (typeof tmMerge !== "undefined") tmMerge.dropBase(store); }
  /* Não envia. Não copia anônimo, legado, semente nem outra pessoa para a conta. */
  function commitSession(store, q){
    q = q || {};
    var raw = store.get(APP);
    var uid = q.sessionId ? String(q.sessionId) : "";
    var res = {send:false, bind:false, reload:false};
    if (q.action === "startup" && !q.remoteOk) return res;
    var remoteRaw = q.remoteApp ? JSON.stringify(q.remoteApp) : "";
    var ver = q.remoteVersion || 0;
    var owner = store.get("tm-owner");
    function epoch(){ store.set("tm-epoch", String(Date.now())); }
    /* sessão expirada (renovação recusada): nada é trocado; ao entrar de novo na mesma conta o aparelho segue com o que tem */
    if (q.action === "expire"){
      if (owner && owner !== "anon") store.set("tm-relogin", owner);
      res.reload = true; return res;
    }
    if (q.action === "logout" || !uid){
      store.del("tm-relogin");
      if (raw) park(store, raw, owner);
      store.del(APP); forget(store); store.set("tm-owner", "anon"); store.set("tm-nopush", "1"); epoch();
      res.reload = true; return res;
    }
    if (q.action === "startup" && q.remoteOk && owner === uid && raw){
      var held = Number(store.get("tm-sync-ver") || 0);
      var same = readDraft(store, uid, ver);
      if (same){
        var draftRaw = withLocal(store, uid, JSON.stringify(same), raw);
        if (raw !== draftRaw){ park(store, raw, owner); store.set(APP, draftRaw); epoch(); res.reload = true; }
        /* o rascunho vira o app local e sai da fila (fica marcado como pendente de envio): sem isso, cada abertura
           que ajustasse o app (migração, fuso dos desenhos) o trocava de novo pelo rascunho e recarregava em loop */
        clearDraft(store, uid); store.set("tm-sync-dirty", "1");
        store.set("tm-owner", uid); store.set("tm-nopush", "1");
        res.bind = true; res.restored = true;
        return res;
      }
      if (held >= ver){ res.bind = true; return res; }
    }
    var baseRaw, bind = false;
    /* volta depois de a sessão expirar, mesma conta: fica o que está no aparelho, a não ser que a conta tenha recebido
       mudanças de outro aparelho nesse meio-tempo (aí vale a da conta e a do aparelho fica guardada) */
    if (q.action === "login" && owner === uid && raw && store.get("tm-relogin") === uid){
      store.del("tm-relogin");
      var had = Number(q.heldVersion || 0);
      /* sem resposta da conta: fica o do aparelho, sem ligar (nada é enviado). Conta vazia (versão 0) segue a regra normal. */
      if (!q.remoteOk){ res.keepLocal = true; return res; }
      if (ver > 0 && ver <= had && q.remoteApp){
        store.set("tm-nopush", "1");
        res.bind = true; res.keepLocal = true; res.restored = store.get("tm-sync-dirty") === "1";
        return res;
      }
    }
    /* 1º login numa conta vazia leva o que está no aparelho (usado sem conta ou legado) para a conta.
       Dados de outra conta (tm-owner = outro uid) continuam guardados à parte e não vão para esta. */
    if (q.action === "login" && q.remoteOk && ver <= 0 && raw && (!owner || owner === "anon")){
      store.set("tm-owner", uid); store.set("tm-nopush", "1");
      res.bind = true; res.pushLocal = true; return res;
    }
    if (!q.remoteOk || ver <= 0 || !q.remoteApp){
      forget(store);
      baseRaw = JSON.stringify(blankApp());
      bind = !!q.remoteOk;
    } else {
      if (owner === uid && raw){
        try {
          var cur = JSON.parse(raw);
          if (cur && cur.notify){ q.remoteApp.notify = q.remoteApp.notify || {}; ["tgToken", "tgChat", "telegram"].forEach(function(k){ if (cur.notify[k] !== undefined) q.remoteApp.notify[k] = cur.notify[k]; }); remoteRaw = JSON.stringify(q.remoteApp); }
        } catch(e) {}
      }
      baseRaw = remoteRaw;
      bind = true;
    }
    var chosen = baseRaw, restored = false;
    if (bind){
      var draft = readDraft(store, uid, ver);
      if (draft){ chosen = JSON.stringify(draft); restored = chosen !== baseRaw; }
    }
    if (owner === uid && raw){ var own = withLocal(store, uid, chosen, raw, restored ? null : ver); if (own !== chosen){ chosen = own; store.set("tm-sync-dirty", "1"); } }
    store.del("tm-relogin");
    if (raw && raw !== chosen) park(store, raw, owner);
    if (raw !== chosen){ store.set(APP, chosen); epoch(); res.reload = true; }
    store.set("tm-owner", uid); store.set("tm-nopush", "1");
    res.bind = bind;
    res.restored = restored;
    return res;
  }
  function allowWrite(m){
    if (!m) return true;
    if (m.blocked) return false;
    if (m.epoch && m.storedEpoch && m.epoch !== m.storedEpoch) return false;
    return true;
  }
  /* Memória da página, não tm-owner. */
  function accountView(status, data){
    if (status === 404) return {supported:false};
    if (status !== 200 || !data || !Array.isArray(data.identities)) return {supported:false, unread:true};
    var ids = {}, i, row;
    for (i = 0; i < data.identities.length; i++){
      row = data.identities[i];
      if (!row || (row.provider !== "google" && row.provider !== "github")) continue;
      ids[row.provider] = {username: row.username || null, email: row.email || null};
    }
    var d = data.data || {}, counts = null;
    if (typeof d.lists === "number" && typeof d.items === "number" && typeof d.labels === "number" && typeof d.alerts === "number")
      counts = {lists:d.lists, items:d.items, labels:d.labels, alerts:d.alerts, version: d.state && typeof d.state.version === "number" ? d.state.version : null, saved: !!(d.state && d.state.saved)};
    return {supported:true, hasPassword: data.hasPassword === true, noPassword: data.hasPassword === false, identities:ids, extraLogins: typeof data.extraLogins === "number" ? data.extraLogins : null, counts:counts, disabled: !!(data.user && data.user.disabled)};
  }
  function adoptLink(pending, body){
    if (!pending || !pending.uid || (pending.provider !== "google" && pending.provider !== "github")) return {ok:false, text:"Vínculo cancelado."};
    if (!body || !body.user || String(body.user.id || "") !== String(pending.uid)) return {ok:false, text:"A resposta não é desta conta. Nada foi trocado."};
    if (body.linked !== pending.provider) return {ok:false, text:"A resposta não confirma o vínculo. Nada foi trocado."};
    return {ok:true};
  }
  function unlinkResult(status, message){
    var text = typeof message === "string" && message ? message : "";
    if (status === 200) return {ok:true, text:text};
    if (status === 409) return {ok:false, text: text || "Mantenha pelo menos um jeito de entrar (senha ou outra conta ligada)"};
    if (status === 404) return {ok:false, text: text || "Conta não ligada"};
    return {ok:false, text: text || ("Erro " + status)};
  }
  function maySend(m){
    if (!m || m.blocked || m.switching) return false;
    if (!m.sessionId || !m.boundUid || m.boundUid !== m.sessionId) return false;
    if (!m.dirtyAfterBind) return false;
    if (m.gen !== m.capturedGen) return false;
    if (m.epoch && m.storedEpoch && m.epoch !== m.storedEpoch) return false;
    return true;
  }
  function counts(app){
    var lists = (app && app.lists) || {}, names = Object.keys(lists), items = 0, all = {}, n, s;
    for (n = 0; n < names.length; n++) (lists[names[n]] || []).forEach(function(sym){ if (String(sym).indexOf("###") !== 0){ items++; all[sym] = 1; } });
    var flags = (app && app.flags) || {}, tags = 0;
    Object.keys(flags).forEach(function(sym){ if (all[sym]) tags++; });
    var drawings = 0, dw = (app && app.drawings) || {};
    Object.keys(dw).forEach(function(k){ if (Array.isArray(dw[k])) drawings += dw[k].length; });
    return {lists:names.length, items:items, tags:tags, alerts:((app && app.alerts) || []).length, profiles:Object.keys((app && app.profiles) || {}).length, drawings:drawings};
  }
  /* Retorno do provedor. Erro não troca a sessão e não desliga ninguém.
     Código com vínculo pendente ainda passa por adoptLink antes de gravar token. */
  function oauthReturn(pending, code, err){
    var link = !!(pending && pending.uid);
    if (err){
      var taken = /j[aá] est[aá] ligada a outro usu[aá]rio/i.test(String(err));
      var text = err === "Login cancelado" ? "Login cancelado."
        : taken ? "Essa conta do provedor já está em outro usuário. Não ligamos e não trocamos quem está nesta sessão."
        : link ? "Não foi possível ligar. A sessão atual permanece. " + err
        : "Não foi possível entrar: " + err;
      return {exchange:false, unlink:false, switchUser:false, clearPending:true, text:text};
    }
    if (!code) return {exchange:false, unlink:false, switchUser:false, clearPending:false, text:""};
    return {exchange:true, unlink:false, switchUser:false, clearPending:false, mode:link ? "link" : "login", text:""};
  }
  function factoryish(app, seed){
    if (!app || !seed || !app.lists) return false;
    var a = Object.keys(app.lists).sort(), b = Object.keys(seed).sort(), i;
    if (a.join("|") !== b.join("|")) return false;
    for (i = 0; i < b.length; i++) if ((app.lists[b[i]] || []).length !== seed[b[i]].length) return false;
    return true;
  }
  return {joinPine:joinPine, blankApp:blankApp, park:park, draftKey:draftKey, writeDraft:writeDraft, readDraft:readDraft, clearDraft:clearDraft, commitSession:commitSession, allowWrite:allowWrite, maySend:maySend, accountView:accountView, adoptLink:adoptLink, unlinkResult:unlinkResult, oauthReturn:oauthReturn, counts:counts, factoryish:factoryish, APP:APP};
});
