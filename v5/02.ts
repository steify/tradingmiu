/* ======================================================================
   Intervalos (padrão do TradingView: 1, 45 = minutos · 1h · 1D · 1W · 1M · 1s)
   ====================================================================== */
const IV_QUICK = ["1","3","5","15","30","60","120","240","720","D","W","M"];
function parseIv(str?){
  const m = String(str).trim().match(/^(\d+)\s*([smhdwSHDWM]?)$/);
  if (!m) return null;
  const n = +m[1], u = m[2]; if (!n) return null;
  if (!u || u === "m") return n === 1440 ? "D" : String(n);
  if (u === "h" || u === "H") return n * 60 === 1440 ? "D" : String(n * 60);
  if (u === "d" || u === "D") return n === 1 ? "D" : n + "D";
  if (u === "w" || u === "W") return n === 1 ? "W" : n + "W";
  if (u === "M") return n === 1 ? "M" : null;
  if (u === "s" || u === "S") return n + "S";
  return null;
}
function ivSec(k?){
  if (k === "M") return 2592000;
  let m;
  if ((m = k.match(/^(\d+)S$/))) return +m[1];
  if (k === "D") return 86400; if ((m = k.match(/^(\d+)D$/))) return +m[1] * 86400;
  if (k === "W") return 604800; if ((m = k.match(/^(\d+)W$/))) return +m[1] * 604800;
  return +k * 60;
}
function ivLabel(k?){
  let m;
  if ((m = k.match(/^(\d+)S$/))) return m[1] + "s";
  if (k === "D" || k === "W" || k === "M") return k === "W" ? (LANG !== "pt" ? "W" : "S") : k;
  if ((m = k.match(/^(\d+)D$/))) return m[1] + "D";
  if ((m = k.match(/^(\d+)W$/))) return m[1] + (LANG !== "pt" ? "W" : "S");
  const n = +k; return n % 60 === 0 ? n / 60 + "h" : n + "m";
}
function ivDesc(k?){
  let m; const pl = (n?, a?, b?) => n + " " + t(n === 1 ? a : b);
  if ((m = k.match(/^(\d+)S$/))) return pl(+m[1], "segundo", "segundos");
  if (k === "D") return t("1 dia"); if ((m = k.match(/^(\d+)D$/))) return pl(+m[1], "dia", "dias");
  if (k === "W") return t("1 semana"); if ((m = k.match(/^(\d+)W$/))) return pl(+m[1], "semana", "semanas");
  if (k === "M") return t("1 mês");
  const n = +k; return n % 60 === 0 ? pl(n / 60, "hora", "horas") : pl(n, "minuto", "minutos");
}
const isIntraday = (k?) => ivSec(k) < 86400;
/* intervalos nativos de cada fonte; os demais são montados agregando o maior nativo que divide o pedido */
const BN_STR = {"1S":"1s","1":"1m","3":"3m","5":"5m","15":"15m","30":"30m","60":"1h","120":"2h","240":"4h","360":"6h","480":"8h","720":"12h","D":"1d","3D":"3d","W":"1w","M":"1M"};
const BY_STR = {"1":"1","3":"3","5":"5","15":"15","30":"30","60":"60","120":"120","240":"240","360":"360","720":"720","D":"D","W":"W","M":"M"};
const NATIVE = {
  bf:["W","3D","D","720","480","360","240","120","60","30","15","5","3","1"],
  bs:["W","3D","D","720","480","360","240","120","60","30","15","5","3","1","1S"],
  bd:["W","3D","D","720","480","360","240","120","60","30","15","5","3","1"],   // Binance COIN-M
  yi:["W","D","720","360","240","120","60","30","15","5","3","1"],   // Bybit COIN-M (contratos inversos)
  yl:["W","D","720","360","240","120","60","30","15","5","3","1"],
  ys:["W","D","720","360","240","120","60","30","15","5","3","1"],
  ok:["W","D","720","360","240","120","60","30","15","5","3","1"],
  oks:["W","D","720","360","240","120","60","30","15","5","3","1"],
  bg:["W","D","720","360","240","60","30","15","5","3","1"],
  bgs:["W","D","720","360","240","60","30","15","5","3","1"],
  bx:["W","3D","D","720","480","360","240","120","60","30","15","5","3","1"],
  hl:["W","3D","D","720","480","240","120","60","30","15","5","3","1"],
  yh:["W","D","60","30","15","5","2","1"],
  cb:["D","360","120","60","30","15","5","1"],
  pm:["D","60","15","5","1"],
  ks:["D","60","1"],
  bc:["D"],
  bu:["W","3D","D","720","480","360","240","120","60","30","15","5","3","1"],
  fg:["D"]
};
if (typeof TM_EX !== "undefined") Object.keys(TM_EX.SPEC).forEach((k?) => { NATIVE[k] = TM_EX.SPEC[k].nat; });
const CB_GRAN = {"1":"ONE_MINUTE","5":"FIVE_MINUTE","15":"FIFTEEN_MINUTE","30":"THIRTY_MINUTE","60":"ONE_HOUR","120":"TWO_HOUR","360":"SIX_HOUR","D":"ONE_DAY"};
const YH_STR = {"1":"1m","2":"2m","5":"5m","15":"15m","30":"30m","60":"60m","D":"1d","W":"1wk","M":"1mo"};
const OK_STR = {"1":"1m","3":"3m","5":"5m","15":"15m","30":"30m","60":"1H","120":"2H","240":"4H","360":"6Hutc","720":"12Hutc","D":"1Dutc","W":"1Wutc","M":"1Mutc"};
const BG_STR = {"1":"1m","3":"3m","5":"5m","15":"15m","30":"30m","60":"1H","240":"4H","360":"6Hutc","720":"12Hutc","D":"1Dutc","W":"1Wutc","M":"1Mutc"};
const BGS_STR = {"1":"1min","3":"3min","5":"5min","15":"15min","30":"30min","60":"1h","240":"4h","360":"6Hutc","720":"12Hutc","D":"1Dutc","W":"1Wutc","M":"1Mutc"};
const BX_STR = {"1":"1m","3":"3m","5":"5m","15":"15m","30":"30m","60":"1h","120":"2h","240":"4h","360":"6h","480":"8h","720":"12h","D":"1d","3D":"3d","W":"1w","M":"1M"};
const HL_STR = {"1":"1m","3":"3m","5":"5m","15":"15m","30":"30m","60":"1h","120":"2h","240":"4h","480":"8h","720":"12h","D":"1d","3D":"3d","W":"1w","M":"1M"};
function planIv(src?, k?){
  if (k === "M") return {nat:"M", factor:1};
  const sec = ivSec(k);
  if (/S$/.test(k) && src !== "bs") return null;
  for (const n of NATIVE[src]){
    const ns = ivSec(n);
    if (ns <= sec && sec % ns === 0){ if (n === "W" && sec % 604800) continue; return {nat:n, factor:sec / ns, sec}; }
  }
  return null;
}
/* fuso dos eixos: o escolhido no relógio da barra de baixo (store.tz) ou o do sistema */
function tzOffsetSec(zone?){
  if (!zone || zone === "local") return -new Date().getTimezoneOffset() * 60;
  try {
    const s = new Intl.DateTimeFormat("en-US", {timeZone:zone, timeZoneName:"longOffset"}).formatToParts(new Date()).find((x?) => x.type === "timeZoneName").value;
    const m = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(s); return m ? (m[1] === "-" ? -1 : 1) * (+m[2] * 3600 + (+m[3] || 0) * 60) : 0;
  } catch(e){ return -new Date().getTimezoneOffset() * 60; }
}
const TZ_NAME = (() => { try { return (JSON.parse(localStorage.getItem("mgapp-v1") || "null") || {}).tz || "local"; } catch(e){ return "local"; } })();
const TZ = tzOffsetSec(TZ_NAME);                           // horário dos eixos
const toT = (ms?) => Math.floor(ms / 1000) + TZ;
const MONDAY = 4 * 86400000;                              // 05/01/1970 foi segunda-feira
function bucketOf(tms?, plan?){
  if (plan.factor === 1) return tms;
  const len = plan.sec * 1000;
  if (plan.nat === "W" || plan.sec % 604800 === 0) return Math.floor((tms - MONDAY) / len) * len + MONDAY;
  return Math.floor(tms / len) * len;
}
/* início do período de um intervalo qualquer (para montar barras a partir de ticks) */
function tfBucket(k?, tms?){
  if (k === "M"){ const d = new Date(tms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); }
  const len = ivSec(k) * 1000;
  if (/W$/.test(k)) return Math.floor((tms - MONDAY) / len) * len + MONDAY;
  return Math.floor(tms / len) * len;
}
function tfNext(k?, start?){
  if (k === "M"){ const d = new Date(start); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); }
  return start + ivSec(k) * 1000;
}
function aggregate(base?, plan?){
  if (plan.factor === 1) return base.slice();
  const out = [];
  base.forEach((b?) => {
    const t = bucketOf(b.t, plan), last = out[out.length - 1];
    if (last && last.t === t){ last.h = Math.max(last.h, b.h); last.l = Math.min(last.l, b.l); last.c = b.c; last.v += b.v; }
    else out.push({t, o:b.o, h:b.h, l:b.l, c:b.c, v:b.v});
  });
  return out;
}

