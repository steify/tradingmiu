/* ======================================================================
   Fontes de dados públicas (Binance, Bybit, OKX, Bitget, BingX, Hyperliquid, CoinGecko)
   ====================================================================== */
const PAIR_Q = ["USDT","USDC","USD","BTC","ETH","EUR","BRL"];
function splitPair(core?){ const q = PAIR_Q.find((q?) => core.endsWith(q) && core.length > q.length); return q ? [core.slice(0, -q.length), q] : null; }
/* referências públicas para ativos fora das corretoras de cripto (aproximações 24h) */
const PROXIES = {
  "TVC:GOLD":{src:"bf", s:"XAUUSDT", via:"Binance XAUUSDT"}, "OANDA:XAUUSD":{src:"bf", s:"XAUUSDT", via:"Binance XAUUSDT"},
  "TVC:SILVER":{src:"bf", s:"XAGUSDT", via:"Binance XAGUSDT"}, "OANDA:XAGUSD":{src:"bf", s:"XAGUSDT", via:"Binance XAGUSDT"},
  "SP:SPX":{src:"hl", s:"xyz:SP500", via:"Hyperliquid SP500"}, "FX:SPX500":{src:"hl", s:"xyz:SP500", via:"Hyperliquid SP500"},
  "OANDA:SPX500USD":{src:"hl", s:"xyz:SP500", via:"Hyperliquid SP500"},
  "OANDA:NAS100USD":{src:"hl", s:"xyz:XYZ100", via:"Hyperliquid XYZ100"}, "NASDAQ:NDX":{src:"hl", s:"xyz:XYZ100", via:"Hyperliquid XYZ100"},
  "TVC:UKOIL":{src:"hl", s:"xyz:BRENTOIL", via:"Hyperliquid BRENTOIL"}, "TVC:USOIL":{src:"hl", s:"xyz:CL", via:"Hyperliquid CL"},
  "BMFBOVESPA:IBOV":{src:"hl", s:"xyz:IBOV", via:"Hyperliquid IBOV"}, "TVC:VIX":{src:"hl", s:"xyz:VIX", via:"Hyperliquid VIX"},
  "CRYPTOCAP:BTC.D":{src:"cg", s:"BTC.D", via:"CoinGecko"}, "CRYPTOCAP:ETH.D":{src:"cg", s:"ETH.D", via:"CoinGecko"},
  "CRYPTOCAP:USDT.D":{src:"cg", s:"USDT.D", via:"CoinGecko"}, "CRYPTOCAP:TOTAL":{src:"cg", s:"TOTAL", via:"CoinGecko"},
  "CRYPTOCAP:TOTAL2":{src:"cg", s:"TOTAL2", via:"CoinGecko"}, "CRYPTOCAP:TOTAL3":{src:"cg", s:"TOTAL3", via:"CoinGecko"}
};
/* Yahoo Finance (só no app): ações e ETFs dos EUA, câmbio, índices, juros, Hong Kong e B3 — consulta periódica, sem chave */
const YH_MAP = {"TVC:DXY":"DX-Y.NYB", "TVC:US10Y":"^TNX", "TVC:US05Y":"^FVX", "TVC:US30Y":"^TYX", "TVC:US02Y":"2YY=F",
  "NYSE:E-FX:US2000":"^RUT", "TVC:RUT":"^RUT", "TVC:DJI":"^DJI", "DJ:DJI":"^DJI", "TVC:NI225":"^N225", "TVC:DEU40":"^GDAXI", "TVC:UKX":"^FTSE", "TVC:HSI":"^HSI"};
const YH_VIA = {"2YY=F":"Yahoo · futuro do juro de 2 anos"};
function yhOf(sym?){
  if (!IS_APP) return null;
  if (YH_MAP[sym]) return YH_MAP[sym];
  const i = sym.indexOf(":"); if (i < 0) return null;
  const ex = sym.slice(0, i), t = sym.slice(i + 1);
  if (ex === "YAHOO") return t;   // ativo vindo da busca do Yahoo (índices como ^VIX, futuros, ações de outras bolsas…)
  if (/^(FX|FX_IDC|OANDA|FOREXCOM|SAXO|PEPPERSTONE|ICMARKETS|FXCM|CAPITALCOM)$/.test(ex) && /^[A-Z]{6}$/.test(t)) return t + "=X";
  if (/^(NASDAQ|NYSE|AMEX|CBOE|ARCA|NYSEARCA|BATS|OTC)$/.test(ex) && /^[A-Z]{1,5}(\.[A-Z])?$/.test(t)) return t.replace(".", "-");
  if (ex === "HKEX" && /^\d{1,5}$/.test(t)) return t.padStart(4, "0") + ".HK";
  if ((ex === "BMFBOVESPA" || ex === "BVMF") && /^[A-Z0-9]{4,6}$/.test(t)) return t + ".SA";
  return null;
}
function feedOf(sym?){
  if (store && store.proxies === false && PROXIES[sym]) return null;
  if (PROXIES[sym]) return PROXIES[sym];
  const i = sym.indexOf(":"); if (i < 0 || sym.includes("/")) return null;
  if (YH_MAP[sym] || sym.startsWith("YAHOO:")) return yahooFeed(sym);
  if (sym === "TM:FEARGREED") return {src:"fg", s:"FNG"};
  if (sym.startsWith("POLYMARKET:")) return {src:"pm", s:sym.slice(11)};
  if (sym.startsWith("KALSHI:")) return {src:"ks", s:sym.slice(7)};
  if (sym.startsWith("BCB:") && BCB_SERIES[sym.slice(4)]) return {src:"bc", s:sym.slice(4)};
  const ex = sym.slice(0, i), t = sym.slice(i + 1), perp = /\.P$|PERP$/.test(t), core = t.replace(/\.P$/, "").replace(/PERP$/, "");
  /* COIN-M: BTCUSD.P, como no TradingView (a margem é na moeda) */
  if (perp && /USD$/.test(core) && ex === "BINANCE") return {src:"bd", s:core + "_PERP"};
  if (perp && /USD$/.test(core) && ex === "BYBIT") return {src:"yi", s:core};
  if (ex === "BINANCE") return {src:perp ? "bf" : "bs", s:core};
  if (ex === "BYBIT") return {src:perp ? "yl" : "ys", s:core};
  if (ex === "BINANCEUS" && !perp) return {src:"bu", s:core};
  if (ex === "BITGET") return {src:perp ? "bg" : "bgs", s:core};
  const xf = TM_EX.feedOf(sym); if (xf) return xf;
  if (DEX_EX.has(ex)) return null;
  const pr = splitPair(core); if (!pr) return yahooFeed(sym);
  if (ex === "OKX") return {src:perp ? "ok" : "oks", s:pr[0] + "-" + pr[1] + (perp ? "-SWAP" : "")};
  if (ex === "BINGX" && perp) return {src:"bx", s:pr[0] + "-" + pr[1]};
  if (ex === "COINBASE") return {src:"cb", s:perp ? pr[0] + "-PERP-INTX" : pr[0] + "-" + pr[1]};
  return yahooFeed(sym);
}
/* séries do Banco Central (SGS) */
const BCB_SERIES = {SELIC:{c:432, n:"Taxa Selic (meta do Copom, % a.a.)"}, CDI:{c:4389, n:"CDI (% a.a.)"}, IPCA12M:{c:13522, n:"IPCA acumulado em 12 meses (%)"}};
/* nomes dos mercados de previsão vistos na busca (o símbolo é um código) */
let predMeta: any = {}; try { predMeta = JSON.parse(localStorage.getItem("tm-predmeta") || "{}"); } catch(e) {}
function savePredMeta(){ try { const ks = Object.keys(predMeta); if (ks.length > 400) ks.slice(0, ks.length - 400).forEach((k?) => delete predMeta[k]); localStorage.setItem("tm-predmeta", JSON.stringify(predMeta)); } catch(e) {} }
/* série de pontos [tempo, valor] → velas (abertura = valor anterior) */
function predRows(pts?){ pts = pts.filter((p?) => isFinite(p[0]) && isFinite(p[1])).sort((a?, b?) => a[0] - b[0]);
  const out = []; pts.forEach((p?, i?) => { const o = i ? pts[i - 1][1] : p[1]; if (out.length && out[out.length - 1].t === p[0]) out.pop(); out.push({t:p[0], o, h:Math.max(o, p[1]), l:Math.min(o, p[1]), c:p[1], v:0}); }); return out; }
function yahooFeed(sym?){ const y = yhOf(sym); return y ? (YH_VIA[y] ? {src:"yh", s:y, via:YH_VIA[y]} : {src:"yh", s:y}) : null; }
const SRC_NAME = {cx:"CCXT", bf:"Binance", bs:"Binance", bd:"Binance", yi:"Bybit", yl:"Bybit", ys:"Bybit", ok:"OKX", oks:"OKX", bg:"Bitget", bgs:"Bitget", bx:"BingX", hl:"Hyperliquid", cg:"CoinGecko", yh:"Yahoo Finance", cb:"Coinbase", bu:"Binance.US", fg:"Alternative.me", pm:"Polymarket", ks:"Kalshi", bc:"Banco Central"};
Object.assign(SRC_NAME, TM_EX.names);
/* fonte usada pelos gráficos; no navegador algumas APIs bloqueiam o histórico (CORS) e há alternativa */
function chartSource(sym?){
  const f = feedOf(sym); if (!f || f.src === "cg") return null;
  if (!IS_APP && f.src === "bf") return {src:"yl", s:f.s, via:(f.via ? f.via + " · " : "") + t("histórico Bybit")};
  if (!IS_APP && f.src === "bd") return {src:"yi", s:f.s.replace("_PERP", ""), via:t("histórico Bybit")};
  if (!IS_APP && f.src === "bx"){ const pr = f.s.split("-"); return {src:"ok", s:pr[0] + "-" + pr[1] + "-SWAP", via:t("OKX (BingX só no app)")}; }
  return f;
}
let BN_BLOCK = 0, bnWarned = 0;   // até quando a Binance recusou este IP (418/429)
async function httpJSON(url?){
  if (IS_APP){
    const r = await window.mgApi.get(url);
    if (r.status === 418 || r.status === 429){ BN_BLOCK = Math.max(BN_BLOCK, Date.now() + (r.retryAfter || 60) * 1000); const e: any = new Error("HTTP " + r.status); e.limited = true; throw e; }
    if (r.status !== 200) throw new Error("HTTP " + r.status);
    return JSON.parse(r.body);
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
async function hlInfo(body?){
  const r = await fetch("https://api.hyperliquid.xyz/info", {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(body)});
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
const WsApi = (() => {
  let ws = null, ready = null, n = 0; const wait = new Map();
  function conn(){
    if (ready) return ready;
    ready = new Promise((res?, rej?) => {
      ws = new WebSocket("wss://ws-api.binance.com:443/ws-api/v3");
      ws.onopen = () => res(ws);
      ws.onerror = () => rej(new Error("ws-api"));
      ws.onclose = () => { ready = null; wait.forEach((w?) => w.rej(new Error("fechado"))); wait.clear(); };
      ws.onmessage = (e?) => { const m = JSON.parse(e.data); const w = wait.get(m.id); if (w){ wait.delete(m.id); m.status === 200 ? w.res(m.result) : w.rej(new Error(m.error && m.error.msg)); } };
    });
    return ready;
  }
  return { async call(method?, params?): Promise<any>{ const s = await conn(); const id = "q" + (++n); return new Promise((res?, rej?) => { wait.set(id, {res, rej}); s.send(JSON.stringify({id, method, params})); }); } };
})();
const bnRow = (k?) => ({t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], v:+k[5]});
/* COIN-M da Binance: o volume (k[5]) vem em contratos; o volume na moeda é o k[7] */
const bdRow = (k?) => ({t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], v:+k[7]});
const yiRow = (k?) => ({t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], v:+k[6]});
const clean = (rows?) => { const m = new Map(); rows.forEach((r?) => { if (isFinite(r.t) && isFinite(r.c)) m.set(r.t, r); }); return [...m.values()].sort((a?, b?) => a.t - b.t); };
/* cache curto do histórico: trocar de aba ou recarregar não repete as mesmas consultas */
const barCache = new Map();
async function loadBars(src?, s?, nat?, endMs?){
  const key = src + "|" + s + "|" + nat + "|" + (endMs || ""), hit = barCache.get(key);
  if (hit && Date.now() - hit.t < (endMs ? 600000 : 20000)) return hit.p.then((r?) => r.map((b?) => ({...b})));
  const p = loadBarsRaw(src, s, nat, endMs); barCache.set(key, {t:Date.now(), p});
  p.catch(() => barCache.delete(key));
  if (barCache.size > 400) barCache.delete(barCache.keys().next().value);
  const r = await p; if (r.some((b?) => b.alt)) barCache.delete(key);   // histórico provisório (Bybit) não fica no cache
  return r.map((b?) => ({...b}));
}
function bnLimited(){ return BN_BLOCK > Date.now(); }
function warnBn(){
  if (Date.now() - bnWarned < 300000) return; bnWarned = Date.now();
  const min = Math.max(1, Math.round((BN_BLOCK - Date.now()) / 60000));
  toast("Binance", t("A Binance limitou temporariamente as consultas deste computador. O histórico vem da Bybit até liberar (cerca de {0} min); as cotações em tempo real continuam pela Binance.", min));
}
/* corretoras e DEX do módulo compartilhado (shared/exchanges.js): só o histórico recente (sem páginas anteriores) */
async function exJSON(url?, opt?){
  if (opt && opt.method === "POST"){ if (!window.mgApi || !window.mgApi.post) throw new Error("sem POST"); const r = await window.mgApi.post(url); if (r.status !== 200) throw new Error("HTTP " + r.status); return JSON.parse(r.body); }
  return httpJSON(url);
}
async function loadBarsRaw(src?, s?, nat?, endMs?){
  if (TM_EX.SPEC[src]){ if (endMs) return []; return TM_EX.bars(exJSON, src, s, nat, TM_EX.SPEC[src].dex ? 1000 : 1000); }
  if (src === "bf" || (src === "bs" && IS_APP)){
    /* Binance bloqueada (418/429): usa a Bybit para o histórico, sem insistir na Binance */
    const alt = src === "bf" ? "yl" : "ys";
    /* velas da Bybit ficam marcadas (alt): quando a Binance liberar, o gráfico troca pelas oficiais (Pane.upgradeAlt) */
    const viaAlt = async () => (await loadBarsRaw(alt, s, nat, endMs)).map((b?) => (b.alt = 1, b.altEx = "BYBIT", b));
    if (bnLimited() && BY_STR[nat]){ warnBn(); return viaAlt(); }
    try {
      if (src === "bf"){   // limit 499 = peso 2 (1500 custaria 10)
        const u = "https://fapi.binance.com/fapi/v1/klines?symbol=" + s + "&interval=" + BN_STR[nat] + "&limit=499" + (endMs ? "&endTime=" + endMs : "");
        return clean((await httpJSON(u)).map(bnRow));
      }
      const u = "https://api.binance.com/api/v3/klines?symbol=" + s + "&interval=" + BN_STR[nat] + "&limit=1000" + (endMs ? "&endTime=" + endMs : "");
      return clean((await httpJSON(u)).map(bnRow));
    } catch(e) {
      if (e.limited && BY_STR[nat]){ warnBn(); return viaAlt(); }
      throw e;
    }
  }
  if (src === "bd"){
    const u = "https://dapi.binance.com/dapi/v1/klines?symbol=" + s + "&interval=" + BN_STR[nat] + "&limit=499" + (endMs ? "&endTime=" + endMs : "");
    return clean((await httpJSON(u)).map(bdRow));
  }
  if (src === "yi"){
    const j = await httpJSON("https://api.bybit.com/v5/market/kline?category=inverse&symbol=" + s + "&interval=" + BY_STR[nat] + "&limit=1000" + (endMs ? "&end=" + endMs : ""));
    if (j.retCode !== 0) throw new Error(j.retMsg);
    return clean(j.result.list.map(yiRow));
  }
  if (src === "bs"){
    if (IS_APP){
      const u = "https://api.binance.com/api/v3/klines?symbol=" + s + "&interval=" + BN_STR[nat] + "&limit=1000" + (endMs ? "&endTime=" + endMs : "");
      return clean((await httpJSON(u)).map(bnRow));
    }
    const p: any = {symbol:s, interval:BN_STR[nat], limit:1000}; if (endMs) p.endTime = endMs;
    return clean((await WsApi.call("klines", p)).map(bnRow));
  }
  if (src === "yl" || src === "ys"){
    const u = "https://api.bybit.com/v5/market/kline?category=" + (src === "yl" ? "linear" : "spot") + "&symbol=" + s + "&interval=" + BY_STR[nat] + "&limit=1000" + (endMs ? "&end=" + endMs : "");
    const j = await httpJSON(u); if (j.retCode !== 0) throw new Error(j.retMsg);
    return clean(j.result.list.map((k?) => ({t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], v:+k[5]})));
  }
  if (src === "ok" || src === "oks"){
    const u = endMs ? "https://www.okx.com/api/v5/market/history-candles?instId=" + s + "&bar=" + OK_STR[nat] + "&limit=100&after=" + (endMs + 1)
                    : "https://www.okx.com/api/v5/market/candles?instId=" + s + "&bar=" + OK_STR[nat] + "&limit=300";
    const j = await httpJSON(u); if (j.code !== "0") throw new Error(j.msg);
    let rows = j.data.map((k?) => ({t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], v:src === "ok" ? +k[6] : +k[5]}));
    if (!endMs && rows.length){   // mais um bloco de histórico na primeira carga
      try { const k2 = await httpJSON("https://www.okx.com/api/v5/market/history-candles?instId=" + s + "&bar=" + OK_STR[nat] + "&limit=100&after=" + Math.min(...rows.map((r?) => r.t)));
        rows = rows.concat(k2.data.map((k?) => ({t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], v:src === "ok" ? +k[6] : +k[5]}))); } catch(e) {}
    }
    return clean(rows);
  }
  if (src === "bg" || src === "bgs"){
    const fut = src === "bg", base = fut ? "https://api.bitget.com/api/v2/mix/market/" : "https://api.bitget.com/api/v2/spot/market/";
    const q = "symbol=" + s + (fut ? "&productType=usdt-futures" : "") + "&granularity=" + (fut ? BG_STR[nat] : BGS_STR[nat]);
    const u = endMs ? base + "history-candles?" + q + "&limit=200&endTime=" + endMs : base + "candles?" + q + "&limit=1000";
    const j = await httpJSON(u); if (j.code !== "00000") throw new Error(j.msg);
    return clean(j.data.map((k?) => ({t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], v:+k[5]})));
  }
  if (src === "bx"){
    const u = "https://open-api.bingx.com/openApi/swap/v3/quote/klines?symbol=" + s + "&interval=" + BX_STR[nat] + "&limit=1000" + (endMs ? "&endTime=" + endMs : "");
    const j = await httpJSON(u); if (j.code !== 0) throw new Error(j.msg);
    return clean((j.data || []).map((k?) => Array.isArray(k) ? {t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], v:+k[5]}
      : {t:+(k.time ?? k.openTime ?? k.t), o:+(k.open ?? k.o), h:+(k.high ?? k.h), l:+(k.low ?? k.l), c:+(k.close ?? k.c), v:+(k.volume ?? k.v)}));
  }
  if (src === "hl"){
    const end = endMs || Date.now(), start = end - 4000 * ivSec(nat === "M" ? "M" : nat) * 1000;
    const j = await hlInfo({type:"candleSnapshot", req:{coin:s, interval:HL_STR[nat], startTime:start, endTime:end}});
    return clean(j.map((k?) => ({t:+k.t, o:+k.o, h:+k.h, l:+k.l, c:+k.c, v:+k.v})));
  }
  if (src === "yh") return yhBars(s, nat, endMs);
  if (src === "bu"){
    const u = "https://api.binance.us/api/v3/klines?symbol=" + s + "&interval=" + BN_STR[nat] + "&limit=1000" + (endMs ? "&endTime=" + endMs : "");
    try { return clean((await httpJSON(u)).map(bnRow)); }
    catch(e){ if (/HTTP (403|451)/.test(e.message)) throw new Error(t("A Binance.US recusou o acesso (ela só atende nos EUA)")); throw e; }
  }
  if (src === "pm"){   // Polymarket: probabilidade (0–100%) de um resultado, pela API pública do livro de ofertas
    const fid = {"1":1, "5":5, "15":15, "60":60, "D":1440}[nat] || 60;
    const j = await httpJSON("https://clob.polymarket.com/prices-history?market=" + s + "&interval=max&fidelity=" + fid);
    const g = fid * 60, rows = predRows((j.history || []).map((x?) => [Math.floor(x.t / g) * g * 1000, x.p * 100]));   // os pontos vêm com segundos: a vela começa no início do minuto
    return endMs ? rows.filter((r?) => r.t < endMs) : rows;
  }
  if (src === "ks"){   // Kalshi: preço do "Sim" em centavos = probabilidade em %
    const m = predMeta["KALSHI:" + s] || {}, ser = m.s || s.split("-")[0], per = {"1":1, "60":60, "D":1440}[nat] || 60;
    const end = Math.floor((endMs || Date.now()) / 1000), st = end - 4900 * per * 60;
    const j = await httpJSON("https://api.elections.kalshi.com/trade-api/v2/series/" + ser + "/markets/" + s + "/candlesticks?start_ts=" + st + "&end_ts=" + end + "&period_interval=" + per);
    const val = (o?) => o == null ? null : (typeof o === "object" ? o : null);
    return clean((j.candlesticks || []).map((c?) => { const p = val(c.price) || {}, bid = c.yes_bid || {}, ask = c.yes_ask || {};
      const mid = (k?) => p[k] != null ? +p[k] : (bid[k] != null && ask[k] != null ? (+bid[k] + +ask[k]) / 2 : null);
      const cl = mid("close"); if (cl == null) return null;
      return {t:(c.end_period_ts - per * 60) * 1000, o:mid("open") ?? cl, h:mid("high") ?? cl, l:mid("low") ?? cl, c:cl, v:+c.volume || 0}; }).filter(Boolean));
  }
  if (src === "bc"){   // Banco Central do Brasil (SGS): séries diárias/mensais
    const code = BCB_SERIES[s] && BCB_SERIES[s].c, d = (x?) => { const z = (n?) => String(n).padStart(2, "0"); return z(x.getUTCDate()) + "/" + z(x.getUTCMonth() + 1) + "/" + x.getUTCFullYear(); };
    const fim = new Date(endMs || Date.now()), ini = new Date(fim.getTime() - 3650 * 86400000);
    const j = await httpJSON("https://api.bcb.gov.br/dados/serie/bcdata.sgs." + code + "/dados?formato=json&dataInicial=" + d(ini) + "&dataFinal=" + d(fim));
    const pts = (Array.isArray(j) ? j : []).map((x?) => { const [dd, mm, yy] = x.data.split("/"); return [Date.UTC(+yy, +mm - 1, +dd), parseFloat(String(x.valor).replace(",", "."))]; });
    const rows = predRows(pts);
    return endMs ? rows.filter((r?) => r.t < endMs) : rows;
  }
  if (src === "cb"){   // Coinbase Advanced (público, sem chave): à vista e perpétuos (INTX); até 350 velas por consulta, mais nova primeiro
    const g = ivSec(nat), G = CB_GRAN[nat], page = async (end?) => { const e = Math.floor(end / 1000), st = e - 349 * g;
      const j = await httpJSON("https://api.coinbase.com/api/v3/brokerage/market/products/" + s + "/candles?start=" + st + "&end=" + e + "&granularity=" + G + "&limit=350");
      if (!j || !Array.isArray(j.candles)) throw new Error((j && (j.message || j.error)) || "Coinbase");
      return j.candles.map((k?) => ({t:+k.start * 1000, o:+k.open, h:+k.high, l:+k.low, c:+k.close, v:+k.volume})); };
    const end = endMs || Date.now(); let rows = await page(end);
    if (!endMs && rows.length) try { rows = rows.concat(await page(Math.min(...rows.map((r?) => r.t)) - 1)); } catch(e) {}
    return clean(rows);
  }
  if (src === "fg"){   // Índice de Medo e Ganância (cripto), diário, de alternative.me
    const j = await httpJSON("https://api.alternative.me/fng/?limit=0&format=json");
    const pts = (j.data || []).map((d?) => ({t:+d.timestamp * 1000, v:+d.value})).filter((d?) => isFinite(d.t) && isFinite(d.v)).sort((a?, b?) => a.t - b.t);
    const rows = pts.map((d?, i?) => { const o = i ? pts[i - 1].v : d.v; return {t:d.t, o, h:Math.max(o, d.v), l:Math.min(o, d.v), c:d.v, v:0}; });
    return endMs ? rows.filter((r?) => r.t < endMs) : rows;
  }
  throw new Error(t("fonte sem histórico"));
}

/* Hub das corretoras do módulo compartilhado (mesmo código do servidor) */
let exHub = null;
function EXH(){
  if (!exHub) exHub = TM_EX.Hub({WebSocket, fetchJSON:exJSON, noPost:!(window.mgApi && window.mgApi.post),
    inflate:async (d?, kind?) => { const blob = d instanceof Blob ? d : new Blob([d]);
      if (kind === "gzip" || kind === "deflate") return new Response(blob.stream().pipeThrough(new DecompressionStream(kind))).text();
      return blob.text(); }});
  return exHub;
}
/* Hub de WebSockets: uma conexão por fonte, inscrições dinâmicas */
async function gunzip(blob?){ const s = blob.stream().pipeThrough(new DecompressionStream("gzip")); return new Response(s).text(); }
const Hub = (() => {
  const A = {
    bf:{url:"wss://fstream.binance.com/market/stream", key:(s?, n?) => s.toLowerCase() + "@kline_" + BN_STR[n]},
    bs:{url:"wss://stream.binance.com:9443/stream", key:(s?, n?) => s.toLowerCase() + "@kline_" + BN_STR[n]},
    bu:{url:"wss://stream.binance.us:9443/stream", key:(s?, n?) => s.toLowerCase() + "@kline_" + BN_STR[n]},
    bd:{url:"wss://dstream.binance.com/stream", key:(s?, n?) => s.toLowerCase() + "@kline_" + BN_STR[n]},
    yi:{url:"wss://stream.bybit.com/v5/public/inverse", key:(s?, n?) => "kline." + BY_STR[n] + "." + s},
    yl:{url:"wss://stream.bybit.com/v5/public/linear", key:(s?, n?) => "kline." + BY_STR[n] + "." + s},
    ys:{url:"wss://stream.bybit.com/v5/public/spot", key:(s?, n?) => "kline." + BY_STR[n] + "." + s},
    ok:{url:"wss://ws.okx.com/ws/v5/business", key:(s?, n?) => "candle" + OK_STR[n] + "|" + s},
    oks:{url:"wss://ws.okx.com/ws/v5/business", key:(s?, n?) => "candle" + OK_STR[n] + "|" + s},
    bg:{url:"wss://ws.bitget.com/v2/ws/public", key:(s?, n?) => "USDT-FUTURES|candle" + BG_STR[n] + "|" + s},
    bgs:{url:"wss://ws.bitget.com/v2/ws/public", key:(s?, n?) => "SPOT|candle" + BG_STR[n] + "|" + s},
    bx:{url:"wss://open-api-swap.bingx.com/swap-market", key:(s?, n?) => s + "@kline_" + BX_STR[n]},
    hl:{url:"wss://api.hyperliquid.xyz/ws", key:(s?, n?) => s + "|" + HL_STR[n]}
  };
  const H: any = {};
  let lastMsg = 0, idn = 0;
  function msgs(src?, op?, keys?){   // mensagens de inscrição por fonte
    const add = op === "add", out = [];
    const chunk = (arr?, n?) => { const r = []; for (let i = 0; i < arr.length; i += n) r.push(arr.slice(i, i + n)); return r; };
    if (src === "bf" || src === "bs" || src === "bu" || src === "bd") chunk(keys, 150).forEach((c?) => out.push({method:add ? "SUBSCRIBE" : "UNSUBSCRIBE", params:c, id:++idn}));
    else if (src === "yl" || src === "ys" || src === "yi") chunk(keys, 10).forEach((c?) => out.push({op:add ? "subscribe" : "unsubscribe", args:c}));
    else if (src === "ok" || src === "oks") chunk(keys, 50).forEach((c?) => out.push({op:add ? "subscribe" : "unsubscribe", args:c.map((k?) => { const [channel, instId] = k.split("|"); return {channel, instId}; })}));
    else if (src === "bg" || src === "bgs") chunk(keys, 50).forEach((c?) => out.push({op:add ? "subscribe" : "unsubscribe", args:c.map((k?) => { const [instType, channel, instId] = k.split("|"); return {instType, channel, instId}; })}));
    else if (src === "bx") keys.forEach((k?) => out.push({id:"s" + (++idn), reqType:add ? "sub" : "unsub", dataType:k}));
    else if (src === "hl") keys.forEach((k?) => { const [coin, interval] = k.split("|"); out.push({method:add ? "subscribe" : "unsubscribe", subscription:{type:"candle", coin, interval}}); });
    return out;
  }
  function parse(src?, m?){   // → [[chave, barra]]
    if (src === "bf" || src === "bs" || src === "bu" || src === "bd"){ if (!m.stream || !m.data || !m.data.k) return []; const k = m.data.k; return [[m.stream, {t:k.t, o:+k.o, h:+k.h, l:+k.l, c:+k.c, v:src === "bd" ? +k.q : +k.v}]]; }
    if (src === "yl" || src === "ys" || src === "yi"){ if (!m.topic || !m.data) return []; const d = m.data[m.data.length - 1]; return [[m.topic, {t:+d.start, o:+d.open, h:+d.high, l:+d.low, c:+d.close, v:src === "yi" ? +d.turnover : +d.volume}]]; }
    if (src === "ok" || src === "oks"){ if (!m.arg || !m.data) return []; const d = m.data[m.data.length - 1]; return [[m.arg.channel + "|" + m.arg.instId, {t:+d[0], o:+d[1], h:+d[2], l:+d[3], c:+d[4], v:src === "ok" ? +d[6] : +d[5]}]]; }
    if (src === "bg" || src === "bgs"){ if (!m.arg || !m.data || !m.data.length) return []; const d = m.data[m.data.length - 1]; return [[m.arg.instType + "|" + m.arg.channel + "|" + m.arg.instId, {t:+d[0], o:+d[1], h:+d[2], l:+d[3], c:+d[4], v:+d[5]}]]; }
    if (src === "bx"){ if (!m.dataType || !m.data || !m.data.length) return []; const d = m.data[m.data.length - 1]; return [[m.dataType, {t:+d.T, o:+d.o, h:+d.h, l:+d.l, c:+d.c, v:+d.v}]]; }
    if (src === "hl"){ if (m.channel !== "candle" || !m.data) return []; const d = m.data; return [[d.s + "|" + d.i, {t:+d.t, o:+d.o, h:+d.h, l:+d.l, c:+d.c, v:+d.v}]]; }
    return [];
  }
  function hub(src?){
    if (H[src]) return H[src];
    const h = H[src] = {subs:new Map(), ws:null, pendAdd:new Set(), pendDel:new Set(), timer:0, ping:0, dog:0, again:0, tries:0, t0:0, rx:0, data:0, pollAt:0, polling:false};
    connect(src); h.dog = setInterval(() => check(src), 5000); return h;
  }
  /* Conexão que fica aberta mas muda (rede do celular trocou, operadora ou Wi-Fi segurando o tráfego) não avisa que caiu: os preços
     paravam e nada tentava de novo. Aqui: limite para abrir, para ficar sem nenhuma mensagem, e espera crescente entre tentativas. */
  const OPEN_MS = 12000, MUTE_MS = 45000, WAIT_MS = 15000, POLL_MS = 10000;
  function connect(src?){
    const h = H[src]; clearTimeout(h.again); h.again = 0; clearInterval(h.ping);
    const old = h.ws; h.ws = null; if (old) try { old.close(); } catch(e) {}
    h.t0 = h.rx = Date.now();
    let ws; try { ws = new WebSocket(A[src].url); } catch(e) { return retry(src); }
    h.ws = ws;
    if (src === "bx") ws.binaryType = "blob";
    ws.onopen = () => { if (h.ws !== ws) return; h.rx = Date.now(); h.subs.forEach((_?, k?) => h.pendAdd.add(k)); flush(src); };
    ws.onmessage = async (e?) => {
      if (h.ws !== ws) return;
      h.rx = Date.now();
      let t = e.data;
      if (typeof t !== "string"){ try { t = src === "bx" ? await gunzip(t) : await t.text(); } catch(err) { return; } }
      if (h.ws !== ws) return;
      if (t === "Ping"){ ws.send("Pong"); return; }
      if (t === "pong" || t === "ping") return;
      let m; try { m = JSON.parse(t); } catch(err) { return; }
      parse(src, m).forEach(([k, bar]) => { h.data = lastMsg = Date.now(); h.tries = 0; (h.subs.get(k) || []).forEach((cb?) => cb(bar)); });
    };
    ws.onclose = () => { if (h.ws !== ws) return; h.ws = null; clearInterval(h.ping); retry(src); };
    /* a Binance não responde a "ping" de texto: pedir a lista de inscrições serve para saber se a conexão está viva */
    const bn = () => JSON.stringify({method:"LIST_SUBSCRIPTIONS", id:++idn});
    const ping = {bf:bn, bs:bn, bu:bn, bd:bn, yi:'{"op":"ping"}', yl:'{"op":"ping"}', ys:'{"op":"ping"}', ok:"ping", oks:"ping", bg:"ping", bgs:"ping", hl:'{"method":"ping"}'}[src];
    if (ping) h.ping = setInterval(() => { if (ws.readyState === 1) ws.send(typeof ping === "function" ? ping() : ping); }, 20000);
  }
  function retry(src?){ const h = H[src]; if (!h.again) h.again = setTimeout(() => connect(src), Math.min(30000, 3000 * 1.6 ** h.tries++)); }
  function check(src?){
    const h = H[src], now = Date.now(); if (!h.subs.size) return;
    if (h.ws && (h.ws.readyState === 1 ? now - h.rx > MUTE_MS : now - h.t0 > OPEN_MS)){ const ws = h.ws; h.ws = null; clearInterval(h.ping); try { ws.close(); } catch(e) {} retry(src); }
    if (now - Math.max(h.data, h.since || (h.since = now)) > WAIT_MS && now - h.pollAt > POLL_MS) poll(src);
  }
  /* sem preço pelo tempo real: consulta as velas de agora por HTTP (o mesmo caminho do histórico) até a conexão voltar */
  async function lastBars(src?, k?){
    if (src === "bf" || src === "bs" || src === "bu"){
      if (src !== "bu" && bnLimited()) return [];
      const [s, iv] = k.split("@kline_"), base = {bf:"https://fapi.binance.com/fapi/v1", bs:"https://api.binance.com/api/v3", bu:"https://api.binance.us/api/v3"}[src];
      return clean((await httpJSON(base + "/klines?symbol=" + s.toUpperCase() + "&interval=" + iv + "&limit=1")).map(bnRow));
    }
    if (src === "bd" && !bnLimited()){
      const [s, iv] = k.split("@kline_"); return clean((await httpJSON("https://dapi.binance.com/dapi/v1/klines?symbol=" + s.toUpperCase() + "&interval=" + iv + "&limit=1")).map(bdRow));
    }
    if (src === "yi"){
      const [, iv, s] = k.split("."), j = await httpJSON("https://api.bybit.com/v5/market/kline?category=inverse&symbol=" + s + "&interval=" + iv + "&limit=1");
      return j.retCode === 0 ? clean(j.result.list.map(yiRow)) : [];
    }
    if (src === "yl" || src === "ys"){
      const [, iv, s] = k.split("."), j = await httpJSON("https://api.bybit.com/v5/market/kline?category=" + (src === "yl" ? "linear" : "spot") + "&symbol=" + s + "&interval=" + iv + "&limit=1");
      return j.retCode === 0 ? clean(j.result.list.map(bnRow)) : [];
    }
    return [];
  }
  async function poll(src?){
    const h = H[src]; if (h.polling || !/^(bf|bs|bu|bd|yl|ys|yi)$/.test(src)) return;
    h.polling = true; h.pollAt = Date.now(); const seen = h.data, keys = [...h.subs.keys()];
    const run = async () => { for (let k; (k = keys.shift()) && h.data === seen;){
      try { const rows = await lastBars(src, k); if (h.data !== seen) return;   // o tempo real voltou: vale ele
        const b = rows[rows.length - 1]; if (b){ lastMsg = Date.now(); (h.subs.get(k) || []).forEach((cb?) => cb(b)); } } catch(e) {} } };
    try { await Promise.all([run(), run(), run()]); } finally { h.polling = false; }
  }
  /* voltou para o app ou a rede voltou: não espera o próximo turno */
  function wake(){ Object.keys(H).forEach((src?) => { const h = H[src], now = Date.now(); if (!h.subs.size) return;
    if (!h.ws || (h.ws.readyState === 1 && now - h.rx > 25000)){ h.tries = 0; connect(src); } check(src); }); }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
  window.addEventListener("online", wake);
  function flush(src?){
    const h = H[src]; h.timer = 0;
    if (!h.ws || h.ws.readyState !== 1) return;
    const add = [...h.pendAdd], del = [...h.pendDel]; h.pendAdd.clear(); h.pendDel.clear();
    if (del.length) msgs(src, "del", del).forEach((m?) => h.ws.send(JSON.stringify(m)));
    if (add.length) msgs(src, "add", add).forEach((m?) => h.ws.send(JSON.stringify(m)));
  }
  function schedule(src?){ const h = H[src]; if (!h.timer) h.timer = setTimeout(() => flush(src), 150); }
  return {
    sub(src?, s?, nat?, cb?){
      if (src === "yh") return YHLive.sub(s, nat, cb);
      if (src === "cb") return CBLive.sub(s, nat, cb);
      if (src === "fg") return FGLive.sub(s, nat, cb);
      if (src === "pm" || src === "ks" || src === "bc") return PollLive.sub(src, s, nat, cb);
      if (TM_EX.SPEC[src]) return EXH().sub(src, s, nat, cb);
      if (!A[src]) return () => {};
      const h = hub(src), k = A[src].key(s, nat);
      if (!h.subs.has(k)){ h.subs.set(k, new Set()); h.pendDel.delete(k); h.pendAdd.add(k); schedule(src); }
      h.subs.get(k).add(cb);
      return () => {
        const set = h.subs.get(k); if (!set) return;
        set.delete(cb);
        if (!set.size){ h.subs.delete(k); h.pendAdd.delete(k); h.pendDel.add(k); schedule(src); }
      };
    },
    alive(){ return Date.now() - lastMsg < 10000; }
  };
})();
/* CoinGecko (dominância e capitalização total): consulta a cada minuto */
const CG = (() => {
  const subs = new Map(); let timer = 0, last = null;
  async function poll(){
    try {
      const j = (await httpJSON("https://api.coingecko.com/api/v3/global")).data;
      const tot = j.total_market_cap.usd, p = j.market_cap_percentage, chg = j.market_cap_change_percentage_24h_usd;
      last = {"BTC.D":{c:p.btc}, "ETH.D":{c:p.eth}, "USDT.D":{c:p.usdt}, "TOTAL":{c:tot, pct:chg},
              "TOTAL2":{c:tot * (1 - p.btc / 100)}, "TOTAL3":{c:tot * (1 - (p.btc + p.eth) / 100)}};
      subs.forEach((set?, k?) => { if (last[k]) set.forEach((cb?) => cb(last[k])); });
    } catch(e) {}
  }
  return {
    sub(k?, cb?){
      if (!subs.has(k)) subs.set(k, new Set()); subs.get(k).add(cb);
      if (last && last[k]) cb(last[k]);
      if (!timer){ poll(); timer = setInterval(poll, 60000); }
      return () => { const s = subs.get(k); if (s){ s.delete(cb); if (!s.size) subs.delete(k); } };
    }
  };
})();


/* ===== Yahoo Finance ===== */
const YH_LIM = {"1":29, "2":59, "5":59, "15":59, "30":59, "60":729};          // dias de histórico intradiário que o Yahoo guarda
const YH_SPAN = {"1":7, "2":30, "5":45, "15":59, "30":59, "60":360, "D":3650, "W":9000, "M":15000};
function yhRows(j?){
  const r = j && j.chart && j.chart.result && j.chart.result[0]; if (!r || !r.timestamp) return [];
  const q = r.indicators.quote[0], n = (v?) => v == null ? NaN : +v;
  return r.timestamp.map((t?, i?) => ({t:t * 1000, o:n(q.open[i]), h:n(q.high[i]), l:n(q.low[i]), c:n(q.close[i]), v:+(q.volume && q.volume[i]) || 0}))
    .filter((b?) => isFinite(b.o) && isFinite(b.c));
}
async function yhBars(s?, nat?, endMs?){
  const now = Math.floor(Date.now() / 1000), end = Math.floor((endMs || Date.now()) / 1000);
  let p1 = end - YH_SPAN[nat] * 86400;
  if (YH_LIM[nat]){ const minT = now - YH_LIM[nat] * 86400; if (end <= minT) return []; p1 = Math.max(p1, minT); }
  const u = "https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(s) + "?interval=" + YH_STR[nat] + "&period1=" + p1 + "&period2=" + end + "&includePrePost=false&events=";
  return endMs ? clean(yhRows(await httpJSON(u))) : TM_EX.yhFix(clean(yhRows(await httpJSON(u))), nat);
}
/* tempo real: cotação pelo WebSocket do Yahoo, montando a vela a partir da última do histórico. A consulta confere a vela:
   a cada 5 s (intradiário) ou 15 s (diário ou maior) sem cotação ao vivo, a cada 30 s com ela */
const YHLive = (() => {
  const P = new Map();
  const say = (e?, b?) => { e.bar = {...b}; e.cbs.forEach((cb?) => cb({...b})); };
  function tick(e?, nat?, b?){
    if (b.px == null) return; e.tickAt = Date.now(); const n = TM_EX.tickApply("yh", nat, e.bar, b.px, b.ts); if (n) say(e, n); }
  async function poll(k?){
    const e = P.get(k); if (!e) return; const live = Date.now() - e.tickAt < 60000; if (live && Date.now() - e.askAt < 30000) return; e.askAt = Date.now(); const [s, nat] = k.split("|");
    const range = isIntraday(nat) ? "1d" : nat === "D" ? "5d" : nat === "W" ? "1mo" : "3mo";
    try { const rows = TM_EX.yhFix(clean(yhRows(await httpJSON("https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(s) + "?interval=" + YH_STR[nat] + "&range=" + range + "&includePrePost=false&events="))), nat);
      rows.slice(-2).forEach((b?) => { const l = e.bar; if (l && b.t < l.t){ e.cbs.forEach((cb?) => cb({...b})); return; }
        say(e, l && l.t === b.t && live ? {...b, h:Math.max(b.h, l.h), l:Math.min(b.l, l.l), c:l.c} : b); }); } catch(err) {}
  }
  return { sub(s?, nat?, cb?){
    const k = s + "|" + nat; let e = P.get(k);
    if (!e){ e = {cbs:new Set(), bar:null, tickAt:0, askAt:0}; P.set(k, e); if (nat !== "M") e.off = EXH().sub("yh", s, nat, (b?) => tick(e, nat, b)); e.timer = setInterval(() => poll(k), isIntraday(nat) ? 5000 : 15000); setTimeout(() => poll(k), 1500); }
    e.cbs.add(cb);
    return () => { e.cbs.delete(cb); if (!e.cbs.size){ clearInterval(e.timer); if (e.off) e.off(); P.delete(k); } };
  } };
})();
/* cotações da lista: ao vivo pelo WebSocket; a consulta (até 20 ativos, a cada 10 s) traz o fechamento anterior e cobre o que ele não manda; variação sobre o fechamento anterior (como no TradingView) */
const YHQ = (() => {
  const subs = new Map(), ws = new Map(), last = new Map(); let timer = 0, kick = 0;
  async function poll(){
    const all = [...subs.keys()];
    for (let i = 0; i < all.length; i += 20){
      try {
        const j = await httpJSON("https://query1.finance.yahoo.com/v7/finance/spark?symbols=" + all.slice(i, i + 20).map(encodeURIComponent).join(",") + "&range=1d&interval=1d");
        ((j.spark && j.spark.result) || []).forEach((r?) => { const m = r.response && r.response[0] && r.response[0].meta; if (!m || m.regularMarketPrice == null) return;
          const v = {c:+m.regularMarketPrice, pc:m.chartPreviousClose != null ? +m.chartPreviousClose : m.previousClose != null ? +m.previousClose : null, dec:m.priceHint};
          last.set(r.symbol, v); (subs.get(r.symbol) || []).forEach((cb?) => cb(v)); });
      } catch(e) {}
    }
  }
  return { sub(s?, cb?){
    if (!subs.has(s)){ subs.set(s, new Set()); ws.set(s, EXH().sub("yh", s, "1", (b?) => { const v = last.get(s); if (b.px != null && v){ v.c = b.px; (subs.get(s) || []).forEach((f?) => f({...v})); } })); } subs.get(s).add(cb);
    clearTimeout(kick); kick = setTimeout(poll, 300);
    if (!timer) timer = setInterval(poll, 10000);
    return () => { const x = subs.get(s); if (x){ x.delete(cb); if (!x.size){ subs.delete(s); last.delete(s); const f = ws.get(s); ws.delete(s); if (f) f(); } } if (!subs.size){ clearInterval(timer); timer = 0; } };
  } };
})();

/* Coinbase em tempo real (WebSocket público do Coinbase Advanced): canal "market_trades" — as velas de cada intervalo são montadas
   a partir dos negócios, começando da última vela do histórico; "heartbeats" mantém a conexão aberta */
const CBLive = (() => {
  const subs = new Map();   // produto -> Map(intervalo -> {bar, cbs:Set})
  let ws = null, ready = false;
  function send(op?, ids?){ if (!ws || !ready) return; if (ids.length) ws.send(JSON.stringify({type:op, product_ids:ids, channel:"market_trades"})); }
  function connect(){
    ws = new WebSocket("wss://advanced-trade-ws.coinbase.com"); ready = false;
    ws.onopen = () => { ready = true; ws.send(JSON.stringify({type:"subscribe", channel:"heartbeats"})); send("subscribe", [...subs.keys()]); };
    ws.onmessage = (e?) => { let m; try { m = JSON.parse(e.data); } catch(err) { return; }
      if (m.channel !== "market_trades" || !Array.isArray(m.events)) return;
      m.events.forEach((ev?) => { if (ev.type !== "update") return;   // o "snapshot" traz negócios antigos que já estão no histórico
        (ev.trades || []).slice().reverse().forEach((tr?) => { lastMsg = Date.now(); apply(tr.product_id, +tr.price, tr.time ? Date.parse(tr.time) : Date.now(), +tr.size || 0); }); }); };
    ws.onclose = () => { ready = false; if (subs.size) setTimeout(connect, 3000); else ws = null; };
  }
  /* sem negócios pelo WebSocket por 15 s: consulta o último negócio pela API (a cada 5 s) */
  let lastMsg = 0; const lastPoll: any = {};
  setInterval(() => { if (!subs.size || Date.now() - lastMsg < 15000) return;
    subs.forEach((m?, id?) => httpJSON("https://api.coinbase.com/api/v3/brokerage/market/products/" + id + "/ticker?limit=1").then((j?) => {
      const tr = j && j.trades && j.trades[0]; if (!tr || lastPoll[id] === tr.trade_id) return; lastPoll[id] = tr.trade_id;
      apply(id, +tr.price, tr.time ? Date.parse(tr.time) : Date.now(), 0); }).catch(() => {})); }, 5000);
  function apply(id?, px?, tm?, sz?){
    if (!isFinite(px) || !subs.has(id)) return;
    subs.get(id).forEach((st?, nat?) => {
      const b0 = tfBucket(nat, tm), b = st.bar;
      if (!b || b0 > b.t) st.bar = {t:b0, o:b ? b.c : px, h:px, l:px, c:px, v:sz};
      else if (b0 === b.t){ b.h = Math.max(b.h, px); b.l = Math.min(b.l, px); b.c = px; b.v += sz; }
      else return;
      st.cbs.forEach((cb?) => cb({...st.bar}));
    });
  }
  return {
    sub(s?, nat?, cb?){
      let m = subs.get(s); const fresh = !m; if (!m){ m = new Map(); subs.set(s, m); }
      let st = m.get(nat); if (!st){ st = {bar:null, cbs:new Set()}; m.set(nat, st);
        loadBars("cb", s, nat).then((r?) => { const l = r[r.length - 1]; if (l && (!st.bar || st.bar.t <= l.t)){ st.bar = {...l}; st.cbs.forEach((f?) => f({...st.bar})); } }).catch(() => {}); }
      st.cbs.add(cb);
      if (!ws) connect(); else if (fresh) send("subscribe", [s]);
      return () => { st.cbs.delete(cb); if (st.cbs.size) return; m.delete(nat); if (!m.size){ subs.delete(s); send("unsubscribe", [s]); } };
    }
  };
})();
/* Previsões e Banco Central: a vela do intervalo é montada com o último valor. Polymarket: ao vivo pelo WebSocket, com consulta de
   apoio; Kalshi: consulta a cada 5 s (o WebSocket exige chave); Banco Central: dado diário */
const PollLive = (() => {
  const subs = new Map();   // src|s -> {src, s, every, timer, st:Map(nat -> {bar, cbs})}
  async function last(src?, s?){
    if (src === "pm"){ const j = await httpJSON("https://clob.polymarket.com/midpoint?token_id=" + s); return +j.mid * 100; }
    if (src === "ks"){ const j = await httpJSON("https://api.elections.kalshi.com/trade-api/v2/markets/" + s), m = j.market || {};
      return m.yes_bid != null && m.yes_ask != null && m.yes_ask > 0 ? (+m.yes_bid + +m.yes_ask) / 2 : +m.last_price; }
    if (src === "bc"){ const j = await httpJSON("https://api.bcb.gov.br/dados/serie/bcdata.sgs." + BCB_SERIES[s].c + "/dados/ultimos/1?formato=json"); return parseFloat(String(j[0].valor).replace(",", ".")); }
    return NaN;
  }
  function apply(x?, v?){ if (!isFinite(v)) return; const now = Date.now();
    x.st.forEach((st?, nat?) => { const b0 = tfBucket(nat, now), b = st.bar;
      if (!b || b0 > b.t) st.bar = {t:b0, o:b ? b.c : v, h:Math.max(v, b ? b.c : v), l:Math.min(v, b ? b.c : v), c:v, v:0};
      else if (b0 === b.t){ b.h = Math.max(b.h, v); b.l = Math.min(b.l, v); b.c = v; }
      else return;
      st.cbs.forEach((cb?) => cb({...st.bar})); }); }
  function poll(k?){ const x = subs.get(k); if (!x || Date.now() - x.live < 60000) return; last(x.src, x.s).then((v?) => apply(x, v)).catch(() => {}); }
  return {
    sub(src?, s?, nat?, cb?){
      const k = src + "|" + s; let x = subs.get(k);
      if (!x){ x = {src, s, st:new Map(), live:0}; subs.set(k, x); x.timer = setInterval(() => poll(k), src === "bc" ? 3600000 : src === "ks" ? 5000 : 15000);
        if (src === "pm") x.off = EXH().sub("pm", s, "1", (b?) => { if (b.px != null){ x.live = Date.now(); apply(x, b.px); } }); }
      let st = x.st.get(nat); if (!st){ st = {bar:null, cbs:new Set()}; x.st.set(nat, st);
        loadBars(src, s, nat).then((r?) => { const l = r[r.length - 1]; if (l && !st.bar){ st.bar = {...l}; st.cbs.forEach((f?) => f({...st.bar})); } poll(k); }).catch(() => poll(k)); }
      else if (st.bar) setTimeout(() => cb({...st.bar}), 0);
      st.cbs.add(cb);
      return () => { st.cbs.delete(cb); if (st.cbs.size) return; x.st.delete(nat); if (!x.st.size){ clearInterval(x.timer); if (x.off) x.off(); subs.delete(k); } };
    }
  };
})();
/* Medo e Ganância: o índice muda uma vez por dia; consulta a cada 10 min */
const FGLive = (() => {
  const cbs = new Set<any>(); let timer = 0, last = null;
  const poll = () => loadBarsRaw("fg", "FNG", "D").then((r?) => { const l = r[r.length - 1]; if (l){ last = l; cbs.forEach((f?) => f({...l})); } }).catch(() => {});
  return { sub(s?, nat?, cb?){ cbs.add(cb); if (last) setTimeout(() => cbs.has(cb) && cb({...last}), 0); if (!timer){ poll(); timer = setInterval(poll, 600000); } return () => { cbs.delete(cb); if (!cbs.size){ clearInterval(timer); timer = 0; } }; } };
})();
