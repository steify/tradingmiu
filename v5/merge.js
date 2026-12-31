/* Alertas, desenhos e listas em duas cópias do app da mesma pessoa (duas janelas, ou aparelho e conta).
   Cada cópia é gravada inteira, então quem gravava por último apagava o que a outra tinha acabado de mudar. Aqui a mudança é
   vista item a item: snap() fotografa, diff() diz o que mudou desde a foto e apply() refaz essas mudanças sobre outra cópia.
   Funções puras (sem tela e sem armazenamento); quem usa é 06.ts (janelas) e auth.ts (conta). */
(function(root, factory){
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.tmMerge = api;
})(typeof window !== "undefined" ? window : global, function(){
  var LOG_MAX = 1000, SEP = "\u0002";
  var own = function(o, k){ return Object.prototype.hasOwnProperty.call(o, k); };
  /* medidas de tela que o app guarda no desenho (_bb, _lb…) não são mudança do usuário */
  function json(c, x){ return c === "drawings" ? JSON.stringify(x, function(k, v){ return k[0] === "_" ? undefined : v; }) : JSON.stringify(x); }
  /* texto para comparar: a ordem dos campos não conta */
  function sig(c, x){ if (!x || typeof x !== "object" || Array.isArray(x)) return json(c, x); var o = {}; Object.keys(x).sort().forEach(function(k){ o[k] = x[k]; }); return json(c, o); }
  var clone = function(c, x){ return x === undefined ? undefined : JSON.parse(json(c, x)); };
  function hash(s){ var a = 5381, b = 52711, i, n; for (i = 0; i < s.length; i++){ n = s.charCodeAt(i); a = (a * 33) ^ n; b = (b * 31) ^ n; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
  function idOf(c, x){
    if (typeof x === "string") return x;
    if (c === "alertLog") return (x && x.t) + "|" + (x && x.text);
    return x && x.id != null ? String(x.id) : "#" + json(c, x);
  }
  /* chaves de uma lista; repetidas (o mesmo ativo duas vezes) ganham número */
  function keys(c, L){ var n = new Map(); return L.map(function(x){ var k = idOf(c, x), q = n.get(k) || 0; n.set(k, q + 1); return q ? k + SEP + q : k; }); }
  function find(c, L, key){ if (key.indexOf(SEP) >= 0) return keys(c, L).indexOf(key); for (var i = 0; i < L.length; i++) if (idOf(c, L[i]) === key) return i; return -1; }
  function groups(app){
    var out = [];
    ["alerts", "alertLog", "cloudMine"].forEach(function(c){ if (Array.isArray(app[c])) out.push([c, "", app[c]]); });
    ["drawings", "lists"].forEach(function(c){ var m = app[c] || {}; Object.keys(m).forEach(function(k){ if (Array.isArray(m[k])) out.push([c, k, m[k]]); }); });
    return out;
  }
  /* foto. brief = resumida (só a marca de cada item), para guardar no aparelho o que a conta tinha; tz = fuso em que os desenhos estão */
  function snap(app, brief, tz){
    var S = {g:{}, f:Object.assign({}, app.flags), l:Object.keys(app.lists || {})}; if (brief) S.brief = 1;
    groups(app).forEach(function(q){ var c = q[0], L = q[2]; if (brief && (c === "alertLog" || c === "cloudMine")) return;
      var o = keys(c, L), j = {}; if (c !== "lists" && c !== "cloudMine") L.forEach(function(x, i){ j[o[i]] = brief ? hash(sig(c, c === "drawings" ? shift(clone(c, x), -(tz || 0)) : x)) : sig(c, x); });
      S.g[c + "|" + q[1]] = {o:o, j:j}; });
    return S;
  }
  /* desenhos guardam o horário do eixo (com o fuso): leva os pontos de um fuso para outro */
  function shift(o, dt){ if (!dt || !o || typeof o !== "object") return o;
    if (Array.isArray(o)){ o.forEach(function(x){ shift(x, dt); }); return o; }
    if (typeof o.t === "number" && typeof o.p === "number") o.t += dt;
    Object.keys(o).forEach(function(k){ if (o[k] && typeof o[k] === "object") shift(o[k], dt); }); return o; }
  /* o que mudou no app desde a foto S. now = foto do app agora (já feita com o mesmo tipo de S).
     Operações: {c grupo, k ativo/lista, i item, f campo, v valor, p item anterior, n lista nova, x excluído, o ordem, m ordem das listas, at horário} */
  function diff(S, app, now, at){
    var ops = [], G = groups(app), byId = {}, k;
    var add = function(o){ o.at = at; ops.push(o); };
    G.forEach(function(q){ byId[q[0] + "|" + q[1]] = q; });
    var ids = Object.keys(S.g); Object.keys(now.g).forEach(function(id){ if (!own(S.g, id)) ids.push(id); });
    var named = false;
    ids.forEach(function(id){
      var c = id.slice(0, id.indexOf("|")), kk = id.slice(c.length + 1), A = S.g[id], B = now.g[id];
      if (c === "lists" && !B){ add({c:c, k:kk, x:1}); return; }
      if (c === "lists" && !A){ add({c:c, k:kk, n:1}); named = true; }   /* n = lista nova; os ativos vão um a um, para não apagar o que outra janela pôs nela */
      A = A || {o:[], j:{}}; B = B || {o:[], j:{}};
      var L = byId[id] ? byId[id][2] : [], inA = new Set(A.o), inB = new Set(B.o);
      A.o.forEach(function(key){ if (!inB.has(key)) add({c:c, k:kk, i:key, x:1}); });
      B.o.forEach(function(key, n){
        if (!inA.has(key)){ add({c:c, k:kk, i:key, v:clone(c, L[n]), p:n ? B.o[n - 1] : null}); return; }
        if (A.j[key] === B.j[key]) return;
        if (c !== "alerts" || S.brief){ add({c:c, k:kk, i:key, v:clone(c, L[n])}); return; }
        var was = JSON.parse(A.j[key]), is = JSON.parse(B.j[key]);
        Object.keys(Object.assign({}, was, is)).forEach(function(f){ if (JSON.stringify(was[f]) === JSON.stringify(is[f])) return; add(own(is, f) ? {c:c, k:kk, i:key, f:f, v:is[f]} : {c:c, k:kk, i:key, f:f, x:1}); });
      });
      var a = A.o.filter(function(x){ return inB.has(x); }), b = B.o.filter(function(x){ return inA.has(x); });
      if (a.some(function(x, n){ return x !== b[n]; })) add({c:c, k:kk, o:B.o.slice()});
    });
    var la = S.l.filter(function(x){ return now.l.includes(x); }), lb = now.l.filter(function(x){ return S.l.includes(x); });
    if (named || la.some(function(x, n){ return x !== lb[n]; })) add({c:"lists", m:now.l.slice()});
    for (k in S.f) if (!own(now.f, k)) add({c:"flags", k:k, x:1});
    for (k in now.f) if (S.f[k] !== now.f[k]) add({c:"flags", k:k, v:now.f[k]});
    return ops;
  }
  /* troca o conteúdo sem trocar o objeto: quem está com ele na mão (desenho selecionado, alerta em edição) continua valendo */
  function fill(o, v){ Object.keys(o).forEach(function(k){ delete o[k]; }); return Object.assign(o, v); }
  function refill(L, N){ L.length = 0; N.forEach(function(x){ L.push(x); }); return L; }
  var isObj = function(x){ return !!x && typeof x === "object" && !Array.isArray(x); };
  /* põe na ordem pedida; item que a ordem não conhece fica logo depois do vizinho que já tinha */
  function arrange(have, want){
    var inH = new Set(have), inW = new Set(want), out = want.filter(function(x){ return inH.has(x); });
    have.forEach(function(x, n){ if (inW.has(x)) return; out.splice(n ? out.indexOf(have[n - 1]) + 1 : 0, 0, x); });
    return out;
  }
  /* refaz as mudanças sobre app (altera app no lugar). Refazer uma mudança que já está lá não muda nada. */
  function apply(app, ops){
    ops.forEach(function(op){
      var c = op.c, L, n;
      if (c === "flags"){ var F = app.flags || (app.flags = {}); if (op.x ? own(F, op.k) : F[op.k] !== op.v){ if (op.x) delete F[op.k]; else F[op.k] = op.v; } return; }
      if (c === "lists"){
        var M = app.lists || (app.lists = {});
        if (op.m){ var h = Object.keys(M), w = arrange(h, op.m); if (w.some(function(x, q){ return x !== h[q]; })){ var N = {}; w.forEach(function(x){ N[x] = M[x]; }); app.lists = N; } return; }
        if (op.i == null && !op.o){
          if (op.x){ if (own(M, op.k) && Object.keys(M).length > 1){ delete M[op.k]; } return; }   /* o app precisa de pelo menos uma lista */
          if (!own(M, op.k)) M[op.k] = [];
          return;
        }
        if (!own(M, op.k)) return;   /* a lista foi excluída */
        L = M[op.k];
      } else if (c === "drawings"){ var D = app.drawings || (app.drawings = {}); if (!own(D, op.k)){ if (op.i == null || op.x) return; D[op.k] = []; } L = D[op.k]; }
      else L = Array.isArray(app[c]) ? app[c] : (app[c] = []);
      if (op.o){ var K = keys(c, L), to = arrange(K, op.o); if (to.some(function(x, q){ return x !== K[q]; })){ var by = new Map(K.map(function(x, q){ return [x, L[q]]; })); refill(L, to.map(function(x){ return by.get(x); })); } return; }
      n = find(c, L, op.i);
      if (op.f != null){ if (n < 0) return; var a = L[n]; if (op.x ? own(a, op.f) : JSON.stringify(a[op.f]) !== JSON.stringify(op.v)){ if (op.x) delete a[op.f]; else a[op.f] = clone(c, op.v); } return; }
      if (op.x){ if (n >= 0){ L.splice(n, 1); } return; }
      if (n >= 0){ if (sig(c, L[n]) !== sig(c, op.v)){ if (isObj(L[n])) fill(L[n], clone(c, op.v)); else L[n] = clone(c, op.v); } return; }
      /* duas janelas que registram o mesmo disparo quase juntas: uma linha só */
      if (c === "alertLog" && L.some(function(x){ return x.text === op.v.text && Math.abs(x.t - op.v.t) < 3000; })) return;
      /* sem p = editado aqui e excluído na outra cópia: o desenho volta para o fim; o alerta não (o próprio app mexe nele, e a exclusão tem de valer) */
      if (op.p === undefined && c === "alerts") return;
      var p = op.p == null ? -1 : find(c, L, op.p), end = c === "drawings" || c === "lists" || c === "cloudMine";
      L.splice(op.p == null && op.p !== undefined ? 0 : p >= 0 ? p + 1 : end ? L.length : 0, 0, clone(c, op.v));
      if (c === "alertLog" && L.length > LOG_MAX) L.length = LOG_MAX;
    });
  }
  /* fresh acabou de ser lido: onde o item é o mesmo de old, usa o objeto (e a lista) que já estava em uso, com o conteúdo novo */
  function reuse(old, fresh){
    var by = {}; groups(old).forEach(function(q){ by[q[0] + "|" + q[1]] = q[2]; });
    groups(fresh).forEach(function(q){ var c = q[0], O = by[c + "|" + q[1]]; if (!O || O === q[2]) return;
      var m = new Map(), K = keys(c, O); O.forEach(function(x, n){ m.set(K[n], x); }); K = keys(c, q[2]);
      var N = q[2].map(function(x, n){ var o = m.get(K[n]); if (!isObj(o) || !isObj(x)) return x; if (sig(c, o) !== sig(c, x)) fill(o, x); return o; });
      refill(O, N); if (q[1] || c === "drawings" || c === "lists") fresh[c][q[1]] = O; else fresh[c] = O; });
    return fresh;
  }
  /* o que a conta tinha na última vez em que este aparelho e ela ficaram iguais: {u conta, v versão, s foto resumida} */
  var BASE = "tm-sync-base", mem = null;
  function getBase(store, uid){ var b = mem; if (!b) try { b = JSON.parse(store.get(BASE) || "null"); } catch(e) {}
    var d = null; try { d = JSON.parse(store.get(BASE) || "null"); } catch(e) {} if (d && (!b || d.u !== b.u || d.v >= b.v)) b = d;   /* outra janela pode ter atualizado */
    return b && uid && b.u === String(uid) && b.s && b.s.g ? b : null; }
  function setBase(store, uid, v, app){ mem = {u:String(uid), v:v, s:snap(app, true, app.drawTz)}; store.set(BASE, JSON.stringify(mem)); }
  function dropBase(store){ mem = null; store.del(BASE); }
  /* mudanças feitas neste aparelho depois disso (raw = cópia dele). null = não dá para saber */
  function since(store, uid, app, at){ var b = getBase(store, uid); return b ? diff(b.s, app, snap(app, true, app.drawTz), at || 0) : null; }
  /* O que este aparelho (app) refaz sobre a cópia da conta (remote, versão v), com os desenhos dos dois no mesmo fuso.
     syncOf = versão que a cópia ganhou ao ser enviada; só confere se quem enviou tinha juntado a versão anterior. Aí o que falta nela foi
     excluído lá. Se não confere (app antigo noutro aparelho, que grava sem olhar) ou não há ponto em comum, falta não é exclusão:
     nada daqui sai, vale o que está aqui, e da conta entram só os desenhos novos. */
  function ownOps(store, uid, app, remote, v){
    var b = getBase(store, uid), brief = snap(app, true, app.drawTz);
    if (b && remote.syncOf === v) return diff(b.s, app, brief, 0);
    var had = function(o){ var g = b && b.s.g[o.c + "|" + o.k]; return !!g && g.o.indexOf(o.i) >= 0; };
    var la = +((remote.syncAt || {}).lists) || 0, lb = +((app.syncAt || {}).lists) || 0;
    var ops = diff(snap(remote), app, snap(app), 0).filter(function(o){ return o.c === "drawings" ? !(o.x && o.i != null) || had(o) : o.c === "alerts" ? true : o.c === "lists" || o.c === "flags" ? la <= lb : false; });
    return la > lb && b ? ops.concat(diff(b.s, app, brief, 0).filter(function(o){ return o.c === "lists" || o.c === "flags"; })) : ops;
  }
  return {ownOps:ownOps, snap:snap, diff:diff, apply:apply, reuse:reuse, shift:shift, getBase:getBase, setBase:setBase, dropBase:dropBase, since:since};
});
