/* ======================================================================
   Estado
   ====================================================================== */
function blankSlot(sym?){ return {symbol:sym, interval:"60", style:"candle", inds:[], look:{}}; }
function defaultSlots(){
  const pick = ["BINANCE:BTCUSDT.P","BINANCE:ETHUSDT.P","BINANCE:SOLUSDT.P","BINANCE:BNBUSDT.P","BINANCE:XRPUSDT.P","BYBIT:HYPEUSDT.P","BINANCE:LINKUSDT.P","BINANCE:AAVEUSDT.P","BINANCE:SUIUSDT.P","BINANCE:AVAXUSDT.P","BINANCE:DOGEUSDT.P","BINANCE:USDTBRL","BINANCE:LTCUSDT.P","BINANCE:ADAUSDT.P","BINANCE:INJUSDT.P","BINANCE:LDOUSDT.P"];
  return pick.map(blankSlot);
}
function newProfile(){ return {layout:window.TM_DEFAULT_LAYOUT || "1",   /* conta nova: 1 gráfico; os testes antigos usam 6 */ selected:0, look:{}, sync:{symbol:false, interval:false, crosshair:true, time:false, studies:false, style:false}, sizes:{}, slots:defaultSlots()}; }
function fixProfile(p?){
  if (!LAYOUTS[p.layout]) p.layout = "1";
  p.sync = Object.assign({symbol:false, interval:false, crosshair:true, time:false, studies:false, style:false}, p.sync || {});
  p.sizes = p.sizes || {}; p.look = LOOK_MIGRATE(p.look || {});
  p.slots = (p.slots || []).map((s?) => { const o = Object.assign(blankSlot(s.symbol), s); if (o.look && o.look.legendCollapsed != null){ if (o.legCol == null) o.legCol = !!o.look.legendCollapsed; delete o.look.legendCollapsed; } o.inds = (o.inds || []).map(fixInd); o.look = LOOK_MIGRATE(o.look || {}); return o; });
  while (p.slots.length < MAX_SLOTS) p.slots.push(blankSlot("BINANCE:BTCUSDT.P"));
  return p;
}
/* 0.46.5: o painel de trade é de cada janela — aberto só onde se clicou no botão. Fica no endereço da janela
   (lado=…_t), não no armazenamento comum: ao atualizar o app, só a janela que estava com ele aberto volta com ele. */
let TR_OPEN_WIN = /(^|[#&])lado=-?[A-Za-z]+(_p)?_t\b/.test(location.hash);
function winOnly(st?){ if (st && typeof st === "object"){ delete st.tradeOpen; Object.defineProperty(st, "tradeOpen", { get: () => TR_OPEN_WIN, set: (v?) => { TR_OPEN_WIN = !!v; }, enumerable: false, configurable: true }); } return st; }
function loadStore(){ return winOnly(loadStore0()); }
function loadStore0(){
  let st = null;
  try { st = JSON.parse(localStorage.getItem(KEY) || "null"); } catch(e) {}
  if (!st){
    /* instalação nova: lista vazia (o usuário monta a dele ou entra na conta para trazer a lista já sincronizada) */
    const nm = t("Minha lista");
    st = {lists:{[nm]:[]}, activeList:nm, closedSecs:{}, profiles:{"Principal":newProfile()}, lastProfile:"Principal", flags:{}};
    try { const v3 = JSON.parse(localStorage.getItem("multigraficos-v3") || "null"); if (v3 && v3.lists){ st.lists = v3.lists; st.activeList = v3.activeList; st.closedSecs = v3.closedSecs || {}; st.cols = v3.cols; } } catch(e) {}
  }
  st.cols = Object.assign({chg:false, pct:true, ex:true, ico:true}, st.cols || {});
  st.wlWidth = st.wlWidth || 260; if (st.sideOpen === undefined) st.sideOpen = true;
  st.closedSecs = st.closedSecs || {}; if (st.proxies === undefined) st.proxies = true;
  if (!st.flags){ st.flags = {}; Object.entries(FLAG_OF).forEach(([k, v]) => st.flags[k] = v); } st.drawings = st.drawings || {}; st.alerts = st.alerts || []; st.alertLog = st.alertLog || [];
  st.notify = Object.assign({sound:true, desktop:true, telegram:false, tgToken:"", tgChat:""}, st.notify || {});
  if (!st.notify.v2){ st.notify.v2 = true; st.notify.desktop = false; st.notify.telegram = false; }   /* notificação do Windows passa a ser opcional (desligada); bot próprio do Telegram saiu */
  Object.keys(st.profiles).forEach((k?) => fixProfile(st.profiles[k]));
  if (!st.lists[st.activeList] && !String(st.activeList).startsWith("flag:")) st.activeList = Object.keys(st.lists)[0];
  return st;
}
let store = loadStore();
/* desenhos guardam o horário do eixo (com o fuso): ao mudar o fuso — ou vindo de um aparelho em outro fuso — desloca
   todos os pontos para o mesmo instante continuar no mesmo lugar */
(function normDrawTz(){
  if (store.drawTz == null){ store.drawTz = TZ; return; }
  const dt = TZ - store.drawTz; if (!dt) return;
  const walk = (o?) => { if (!o || typeof o !== "object") return; if (Array.isArray(o)){ o.forEach(walk); return; }
    if (typeof o.t === "number" && typeof o.p === "number") o.t += dt; Object.keys(o).forEach((k?) => { if (o[k] && typeof o[k] === "object") walk(o[k]); }); };
  Object.values(store.drawings || {}).forEach(walk); store.drawTz = TZ;
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch(e) {}
})();
let saveT = 0;
function allowStoreWrite(){ if (!window.tmAuth || !window.tmAcct) return true; return tmAcct.allowWrite({blocked:tmAuth.blocked, epoch:tmAuth.epoch, storedEpoch:(function(){ try { return localStorage.getItem("tm-epoch"); } catch(e) { return null; } })()}); }
/* lista de ativos entre aparelhos: cada mudança na lista/bandeiras leva o horário (store.syncAt.lists);
   o servidor fica com a mais nova quando dois aparelhos salvam, e os outros aparelhos abertos buscam a nova (ver 25.js) */
const listSig = () => JSON.stringify([store.lists, store.flags]);
const quietSig = () => JSON.stringify(store.quiet || null);
let listSigLast = listSig(), quietSigLast = quietSig();
function listStamp(){
  const g = listSig(), q = quietSig();
  if (g !== listSigLast){ listSigLast = g; store.syncAt = Object.assign({}, store.syncAt, {lists:Date.now()}); }
  /* pausa de alertas: mesmo esquema (o servidor lê store.quiet para silenciar Telegram/push) */
  if (q !== quietSigLast){ quietSigLast = q; store.syncAt = Object.assign({}, store.syncAt, {quiet:Date.now()}); }
}
/* lista que veio de outro aparelho (mais nova): troca aqui sem marcar como mudança deste aparelho */
function listApply(d?){ if (!d || !(+d.at > (+(store.syncAt || {}).lists || 0))) return false;
  if (d.lists && typeof d.lists === "object") store.lists = d.lists; store.flags = d.flags && typeof d.flags === "object" ? d.flags : {};
  if (!store.lists[store.activeList] && !String(store.activeList).startsWith("flag:")) store.activeList = Object.keys(store.lists)[0];
  store.syncAt = Object.assign({}, store.syncAt, {lists:+d.at}); listSigLast = listSig();
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch(e) {}
  if (typeof renderListSel === "function"){ renderListSel(); renderWatchlist(); } return true; }
function quietApply(d?){ if (!d || !(+d.at > (+(store.syncAt || {}).quiet || 0))) return false;
  store.quiet = d.quiet && typeof d.quiet === "object" ? d.quiet : null; store.syncAt = Object.assign({}, store.syncAt, {quiet:+d.at}); quietSigLast = quietSig();
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch(e) {} return true; }
window.tmQuietApply = quietApply;
window.tmListApply = listApply;
function writeStore(){ saveT = null; if (!allowStoreWrite()) return; listStamp(); try { localStorage.setItem(KEY, JSON.stringify(store)); } catch(e) {} if (window.tmAuth) tmAuth.dirty(); }
/* gravação agrupada (200 ms), mas sem adiar para sempre: com os gráficos mexendo toda hora, o timer era empurrado e uma
   recarga logo depois (ex.: trocar o fuso) perdia a alteração. Agora grava no máximo 200 ms após o primeiro pedido. */
function save(){ if (!allowStoreWrite()) return; if (!saveT) saveT = setTimeout(writeStore, 200); }
function saveNow(){ if (saveT){ clearTimeout(saveT); writeStore(); } }
addEventListener("pagehide", saveNow); addEventListener("beforeunload", saveNow);

function profileFromHash(){ const m = location.hash.match(/perfil=([^&]+)/); return m ? decodeURIComponent(m[1]).split("\u2063")[0] : null; }   /* 0.49.1: "perfil=" pode ser a chave de uma aba repetida */
let profileName = profileFromHash() || store.lastProfile || Object.keys(store.profiles)[0];
if (!store.profiles[profileName]) store.profiles[profileName] = newProfile();
let P = store.profiles[profileName];

const grid = $("grid");
const L = () => LAYOUTS[P.layout];
const visibleCount = () => L().cells.length;
const cur = () => P.slots[P.selected];
const lookOf = (i?) => Object.assign({}, DEFAULT_LOOK, P.look, P.slots[i].look);
function splitSym(s?){
  if (s.includes("/")) return {ex:"", t:s.replace(/[A-Z_]+:/g, "")};
  const i = s.indexOf(":"); return i < 0 ? {ex:"", t:s} : {ex:s.slice(0, i), t:s.slice(i + 1)};
}
const nf: any = {};
function fmt(v?, d?){ if (!isFinite(v)) return "—"; if (!nf[d]) nf[d] = new Intl.NumberFormat(LOCALE, {minimumFractionDigits:d, maximumFractionDigits:d}); return nf[d].format(v); }
/* casas decimais como no TradingView: as que o próprio preço da corretora usa (passo de preço), limitadas pelo padrão por faixa */
function decOfBars(bars?){
  const lim = decFor(bars[bars.length - 1].c); let mx = 0;
  bars.slice(-300).forEach((b?) => [b.o, b.h, b.l, b.c].forEach((v?) => { const s = String(+v.toFixed(10)), k = s.indexOf("."); if (k >= 0) mx = Math.max(mx, s.length - k - 1); }));
  return Math.min(lim, mx);
}
function decFor(v?){ const a = Math.abs(v); return a >= 1000 ? 2 : a >= 10 ? 3 : a >= 1 ? 4 : a >= 0.01 ? 5 : a >= 0.0001 ? 7 : 8; }
/* rótulo de data/hora da mira — 0.51.0: formato da data, dia da semana e 12/24 h como na aba "Escalas e linhas" do TradingView */
let _dfM = null, _dfD = null;   /* mês e dia da semana abreviados no idioma do app */
const nmMon = (d?) => { try { _dfM = _dfM || new Intl.DateTimeFormat(LOCALE, {month:"short", timeZone:"UTC"}); return _dfM.format(d).replace(".", ""); } catch(e) { return String(d.getUTCMonth() + 1); } };
const nmDow = (d?) => { try { _dfD = _dfD || new Intl.DateTimeFormat(LOCALE, {weekday:"short", timeZone:"UTC"}); return _dfD.format(d).replace(".", ""); } catch(e) { return ""; } };
function fmtTime(t?, iv?){ const d = new Date(t * 1000), z = (n?) => String(n).padStart(2, "0");
  let g: any = {}; try { g = Object.assign({}, DEFAULT_LOOK, (typeof P !== "undefined" && P && P.look) || {}); } catch(e) {}
  const Y = String(d.getUTCFullYear()), f = String(g.dateFmt || "dd/MM/yy");
  const day = f.replace(/yyyy|yy|MMM|MM|dd/g, (k?) => k === "yyyy" ? Y : k === "yy" ? Y.slice(2) : k === "MMM" ? nmMon(d) : k === "MM" ? z(d.getUTCMonth() + 1) : z(d.getUTCDate()));
  const dow = g.tsDow ? nmDow(d) + " " : "";
  if (!isIntraday(iv)) return dow + day;
  const h = d.getUTCHours(), sec = /S$/.test(iv) ? ":" + z(d.getUTCSeconds()) : "";
  const hm = g.timeFmt === "12" ? ((h % 12) || 12) + ":" + z(d.getUTCMinutes()) + sec + (h < 12 ? " AM" : " PM") : z(h) + ":" + z(d.getUTCMinutes()) + sec;
  return dow + day + " " + hm; }

let uidN = 0; const uid = () => Date.now().toString(36) + (++uidN).toString(36);

