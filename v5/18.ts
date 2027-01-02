/* ======================================================================
   Teclado: letras abrem a busca de ativos, números abrem o intervalo
   ====================================================================== */
let universe = null, uniLoading = null;
function loadUniverse(){
  if (uniLoading) return uniLoading;
  const set = new Set();
  Object.values(store.lists).forEach((l?: any) => l.forEach((s?) => { if (!s.startsWith("###")) set.add(s); }));
  universe = [...set];
  const okQ = (s?) => /(USDT|USDC|FDUSD|BRL|BTC)$/.test(s);
  const jobs = [
    httpJSON("https://api.bybit.com/v5/market/tickers?category=linear").then((j?) => j.result.list.forEach((x?) => { if (/(USDT|USDC)$/.test(x.symbol)) set.add("BYBIT:" + x.symbol + ".P"); })),
    (IS_APP ? httpJSON("https://api.binance.com/api/v3/ticker/price") : WsApi.call("ticker.price", {})).then((l?) => l.forEach((x?) => { if (okQ(x.symbol)) set.add("BINANCE:" + x.symbol); }))
  ];
  if (IS_APP) jobs.push(httpJSON("https://fapi.binance.com/fapi/v1/ticker/price").then((l?) => l.forEach((x?) => { if (/(USDT|USDC)$/.test(x.symbol)) set.add("BINANCE:" + x.symbol + ".P"); })));
  /* COIN-M (contratos inversos): BTCUSD.P */
  jobs.push(httpJSON("https://api.bybit.com/v5/market/tickers?category=inverse").then((j?) => j.result.list.forEach((x?) => { if (/USD$/.test(x.symbol)) set.add("BYBIT:" + x.symbol + ".P"); })));
  if (IS_APP) jobs.push(httpJSON("https://dapi.binance.com/dapi/v1/ticker/price").then((l?) => l.forEach((x?) => { const m = String(x.symbol).match(/^(.+USD)_PERP$/); if (m) set.add("BINANCE:" + m[1] + ".P"); })));
  jobs.push(httpJSON("https://www.okx.com/api/v5/public/instruments?instType=SWAP").then((j?) => j.data.forEach((x?) => { const m = x.instId.match(/^(.+)-(USDT|USDC|USD)-SWAP$/); if (m) set.add("OKX:" + m[1] + m[2] + ".P"); })));
  jobs.push(httpJSON("https://api.bitget.com/api/v2/mix/market/tickers?productType=usdt-futures").then((j?) => j.data.forEach((x?) => set.add("BITGET:" + x.symbol + ".P"))));
  if (IS_APP) jobs.push(httpJSON("https://open-api.bingx.com/openApi/swap/v2/quote/contracts").then((j?) => (j.data || []).forEach((x?) => { const m = String(x.symbol || "").match(/^(.+)-(USDT|USDC)$/); if (m) set.add("BINGX:" + m[1] + m[2] + ".P"); })));
  const cbOk = (x?) => !x.trading_disabled && !x.is_disabled && (!x.status || /online/i.test(x.status));
  jobs.push(httpJSON("https://api.coinbase.com/api/v3/brokerage/market/products?product_type=SPOT").then((j?) => (j.products || []).forEach((x?) => { const m = String(x.product_id).match(/^([A-Z0-9]+)-(USD|USDT|USDC|EUR|BTC)$/); if (m && cbOk(x)) set.add("COINBASE:" + m[1] + m[2]); })));
  jobs.push(httpJSON("https://api.coinbase.com/api/v3/brokerage/market/products?product_type=FUTURE&contract_expiry_type=PERPETUAL").then((j?) => (j.products || []).forEach((x?) => { const m = String(x.product_id).match(/^([A-Z0-9]+)-PERP-INTX$/); if (m && cbOk(x)) set.add("COINBASE:" + m[1] + "USDC.P"); })));
  Object.keys(BCB_SERIES).forEach((k?) => set.add("BCB:" + k));
  Object.keys(predMeta).forEach((k?) => set.add(k));
  jobs.push(httpJSON("https://api.binance.us/api/v3/ticker/price").then((l?) => l.forEach((x?) => { if (/(USD|USDT|USDC|BTC)$/.test(x.symbol)) set.add("BINANCEUS:" + x.symbol); })));
  /* corretoras do módulo compartilhado (Upbit, Gate, KuCoin, MEXC, HTX, Crypto.com, Bitfinex, Kraken, Gemini, Deepcoin, Poloniex, Foxbit, Mercado Bitcoin, XT, Deribit) */
  Object.values(TM_EX.SPEC).forEach((sp?: any) => { if (!sp.list) return; if (sp.list.fixed){ sp.list.fixed.forEach((x?) => set.add(x)); return; } jobs.push(httpJSON(sp.list.url).then((j?) => sp.list.parse(j).forEach((x?) => x && set.add(x)))); });
  set.add("TM:FEARGREED");
  Object.keys(PROXIES).forEach((k?) => set.add(k));
  uniLoading = Promise.allSettled(jobs).then(() => { universe = [...set]; });
  return uniLoading;
}
/* ===== busca pelo nome do ativo + filtros por categoria e por fonte ===== */
const COIN_NAMES = {BTC:"Bitcoin",ETH:"Ethereum",SOL:"Solana",XRP:"XRP Ripple",BNB:"BNB",DOGE:"Dogecoin",ADA:"Cardano",TRX:"Tron",AVAX:"Avalanche",LINK:"Chainlink",
  DOT:"Polkadot",TON:"Toncoin",SHIB:"Shiba Inu","1000SHIB":"Shiba Inu",PEPE:"Pepe","1000PEPE":"Pepe",LTC:"Litecoin",BCH:"Bitcoin Cash",XLM:"Stellar",UNI:"Uniswap",NEAR:"Near Protocol",
  APT:"Aptos",SUI:"Sui",ICP:"Internet Computer",ETC:"Ethereum Classic",HBAR:"Hedera",FIL:"Filecoin",ATOM:"Cosmos",ARB:"Arbitrum",OP:"Optimism",INJ:"Injective",IMX:"Immutable",
  AAVE:"Aave",MKR:"Maker",LDO:"Lido DAO",RNDR:"Render",RENDER:"Render",FET:"Fetch.ai Artificial Superintelligence",GRT:"The Graph",ALGO:"Algorand",QNT:"Quant",VET:"VeChain",
  SAND:"The Sandbox",MANA:"Decentraland",AXS:"Axie Infinity",EGLD:"MultiversX",XTZ:"Tezos",THETA:"Theta",FTM:"Fantom",S:"Sonic",SEI:"Sei",TIA:"Celestia",JUP:"Jupiter",
  WIF:"dogwifhat",BONK:"Bonk","1000BONK":"Bonk",FLOKI:"Floki","1000FLOKI":"Floki",ENA:"Ethena",ONDO:"Ondo",PENDLE:"Pendle",HYPE:"Hyperliquid",TAO:"Bittensor",KAS:"Kaspa",
  XMR:"Monero",ZEC:"Zcash",DASH:"Dash",ZEN:"Horizen",IOTA:"IOTA",XDC:"XDC Network",POL:"Polygon",MATIC:"Polygon",CRV:"Curve",COMP:"Compound",SNX:"Synthetix",DYDX:"dYdX",
  GMX:"GMX",RUNE:"THORChain",KAVA:"Kava",CAKE:"PancakeSwap",TWT:"Trust Wallet",CRO:"Cronos",OKB:"OKB",BGB:"Bitget Token",LEO:"UNUS SED LEO",TRB:"Tellor",WLD:"Worldcoin",
  STRK:"Starknet",ZK:"ZKsync",BLUR:"Blur",APE:"ApeCoin",GALA:"Gala",CHZ:"Chiliz",ENS:"Ethereum Name Service",RAY:"Raydium",JTO:"Jito",PYTH:"Pyth Network",ASTER:"Aster",PRIMEXBT:"PrimeXBT",PXT:"PrimeXBT",
  VIRTUAL:"Virtuals Protocol",AI16Z:"ai16z",TRUMP:"Official Trump",FARTCOIN:"Fartcoin",BERA:"Berachain",KAITO:"Kaito",PENGU:"Pudgy Penguins",MOVE:"Movement",USDC:"USD Coin",
  USDT:"Tether",DAI:"Dai",FDUSD:"First Digital USD",PAXG:"PAX Gold",XAUT:"Tether Gold",WBTC:"Wrapped Bitcoin",STX:"Stacks",ORDI:"ORDI",SATS:"SATS",NOT:"Notcoin",
  W:"Wormhole",ETHFI:"ether.fi",EIGEN:"EigenLayer",ARKM:"Arkham",AR:"Arweave",ROSE:"Oasis",ONE:"Harmony",CELO:"Celo",MINA:"Mina",FLOW:"Flow",KSM:"Kusama",ZIL:"Zilliqa"};
let yhMeta: any = {}; try { yhMeta = JSON.parse(localStorage.getItem("tm-yhmeta") || "{}"); Object.assign(COIN_NAMES, JSON.parse(localStorage.getItem("tm-coinnames") || "{}")); } catch(e) {}
const exOf = (sym?) => { const i = sym.indexOf(":"); return i < 0 ? "" : sym.slice(0, i); };
function fullName(sym?){
  if (yhMeta[sym]) return yhMeta[sym].n;
  if (sym === "TM:FEARGREED") return t("Índice de Medo e Ganância (cripto)");
  if (predMeta[sym]) return predMeta[sym].n;
  if (sym.startsWith("BCB:") && BCB_SERIES[sym.slice(4)]) return t(BCB_SERIES[sym.slice(4)].n);
  if (CRYPTO_EX.has(exOf(sym))) { const n = symInfo(sym).name; return COIN_NAMES[n] || COIN_NAMES[n.replace(/USD$/, "")] || ""; }
  return "";
}
const CATS = [["all","Todos"],["crypto","Cripto"],["stock","Ações"],["index","Índices"],["forex","Forex"],["futures","Futuros"],["etf","Fundos/ETFs"],["pred","Previsões"],["macro","Indicadores econômicos"]];
function catOf(sym?){
  if (yhMeta[sym]) return yhMeta[sym].c;
  if (sym === "TM:FEARGREED" || sym.startsWith("BCB:")) return "macro";
  if (sym.startsWith("POLYMARKET:") || sym.startsWith("KALSHI:")) return "pred";
  const ex = exOf(sym);
  if (CRYPTO_EX.has(ex) || sym.includes("/")) return "crypto";
  if (/^(NASDAQ|NYSE|AMEX|BMFBOVESPA|BVMF|HKEX|ARCA|NYSEARCA|OTC|BATS|LSE|XETR|TSE)$/.test(ex)) return "stock";
  if (/^(FX|FX_IDC|OANDA|FOREXCOM|SAXO|PEPPERSTONE|ICMARKETS|FXCM)$/.test(ex)) return "forex";
  if (/^(COMEX|NYMEX|CME|CBOT|ICE|CME_MINI|MCX)$/.test(ex)) return "futures";
  if (/^(TVC|DJ|SP|CBOE|INDEX|CAPITALCOM|NSE)$/.test(ex) || YH_MAP[sym]) return "index";
  return "other";
}
const SRC_LBL = {UPBIT:"Upbit",GATE:"Gate",HTX:"HTX",HUOBI:"HTX",CRYPTO:"Crypto.com",CRYPTOCOM:"Crypto.com",BITFINEX:"Bitfinex",GEMINI:"Gemini",DEEPCOIN:"Deepcoin",POLONIEX:"Poloniex",FOXBIT:"Foxbit",MERCADOBITCOIN:"Mercado Bitcoin",XT:"XT.com",DERIBIT:"Deribit",ASTER:"Aster",PRIMEXBT:"PrimeXBT",PXT:"PrimeXBT",PANCAKESWAP:"PancakeSwap",UNISWAP:"Uniswap",METEORA:"Meteora",BINANCE:"Binance",BYBIT:"Bybit",OKX:"OKX",BITGET:"Bitget",BINGX:"BingX",COINBASE:"Coinbase",KUCOIN:"KuCoin",MEXC:"MEXC",KRAKEN:"Kraken",HYPERLIQUID:"Hyperliquid",BINANCEUS:"Binance.US",POLYMARKET:"Polymarket",KALSHI:"Kalshi",BCB:"Banco Central"};
function srcOf(sym?){
  const ex = exOf(sym);
  if (CRYPTO_EX.has(ex)) return SRC_LBL[ex] || ex;
  const f = feedOf(sym); if (f && f.src) return f.src === "yh" ? "Yahoo" : (SRC_NAME[f.src] || ex);
  return ex || "—";
}
let srchCat = "all", srchSrc = "";
/* Yahoo Finance: busca por nome (ações, índices como VIX, futuros, forex, ETFs) e nomes de criptomoedas */
let yhT = 0, yhQ = "", yhHits = {q:"", set:new Set()};
function yhSym(x?){
  const s = x.symbol, e = x.exchange, ty = x.quoteType;
  if (ty === "EQUITY"){
    if (/^(NMS|NGM|NCM|NAS)$/.test(e)) return "NASDAQ:" + s.replace("-", ".");
    if (e === "NYQ") return "NYSE:" + s.replace("-", ".");
    if (/^(ASE|PCX)$/.test(e)) return "AMEX:" + s.replace("-", ".");
    if (e === "SAO" && /\.SA$/.test(s)) return "BMFBOVESPA:" + s.slice(0, -3);
  }
  return "YAHOO:" + s;
}
const YH_CAT = {EQUITY:"stock", ETF:"etf", MUTUALFUND:"etf", INDEX:"index", CURRENCY:"forex", FUTURE:"futures"};
function yahooSearch(q?){
  if (!IS_APP || q.length < 2 || q.includes(":")) return;
  clearTimeout(yhT); yhT = setTimeout(() => { yhQ = q;
    httpJSON("https://query1.finance.yahoo.com/v1/finance/search?q=" + encodeURIComponent(q) + "&quotesCount=20&newsCount=0&listsCount=0").then((j?) => {
      if (yhQ !== q) return; let nc = false; const Q = q.toUpperCase().replace(/\s+/g, ""); if (yhHits.q !== Q) yhHits = {q:Q, set:new Set()};
      (j.quotes || []).forEach((x?) => {
        const n = x.shortname || x.longname; if (!x.symbol || !n) return;
        if (x.quoteType === "CRYPTOCURRENCY"){ const m = x.symbol.match(/^([A-Z0-9]+)-USD$/); if (m && !COIN_NAMES[m[1]]){ COIN_NAMES[m[1]] = n.replace(/\s+USD$/, ""); nc = true; } return; }
        const c = YH_CAT[x.quoteType]; if (!c) return;
        const sym = yhSym(x); yhMeta[sym] = {n, c, e:x.exchDisp || x.exchange}; yhHits.set.add(sym);
        if (universe && !universe.includes(sym)) universe.push(sym);
      });
      try { const ks = Object.keys(yhMeta); if (ks.length > 600) ks.slice(0, ks.length - 600).forEach((k?) => delete yhMeta[k]); localStorage.setItem("tm-yhmeta", JSON.stringify(yhMeta)); if (nc) localStorage.setItem("tm-coinnames", JSON.stringify(COIN_NAMES)); } catch(e) {}
      if ($("srchModal").classList.contains("open") || document.body.classList.contains("m-search")) runSearch(true);
    }).catch(() => {});
  }, 280);
}
/* mercados de previsão: busca na Polymarket (API de busca) e nos eventos abertos da Kalshi (lista guardada por 10 min, filtrada aqui) */
let pdT = 0, pdQ = "", ksEv = null, ksAt = 0;
const predShort = (s?) => { s = String(s || "").replace(/^Will\s+/i, "").replace(/\?$/, ""); return s.length > 26 ? s.slice(0, 25) + "…" : s; };
async function ksEvents(){
  if (ksEv && Date.now() - ksAt < 600000) return ksEv;
  let out = [], cur = "";
  for (let k = 0; k < 4; k++){
    const j = await httpJSON("https://api.elections.kalshi.com/trade-api/v2/events?status=open&with_nested_markets=true&limit=200" + (cur ? "&cursor=" + encodeURIComponent(cur) : ""));
    out = out.concat(j.events || []); cur = j.cursor; if (!cur) break;
  }
  ksEv = out; ksAt = Date.now(); return out;
}
function predSearch(q?){
  if (!IS_APP || q.length < 3 || q.includes(":")) return;
  clearTimeout(pdT); pdT = setTimeout(async () => { pdQ = q; let n = 0;
    const add = (sym?, name?, extra?) => { predMeta[sym] = Object.assign({n:name, short:predShort(name)}, extra || {}); infoCache.delete(sym); yhHits.set.add(sym); if (universe && !universe.includes(sym)) universe.push(sym); n++; };
    if (yhHits.q !== q.toUpperCase().replace(/\s+/g, "")) yhHits = {q:q.toUpperCase().replace(/\s+/g, ""), set:new Set()};
    await Promise.allSettled([
      httpJSON("https://gamma-api.polymarket.com/public-search?q=" + encodeURIComponent(q) + "&limit_per_type=12&events_status=active").then((j?) => (j.events || []).forEach((ev?) => (ev.markets || []).forEach((m?) => {
        if (m.closed || m.active === false) return; let ids = [], outs = [];
        try { ids = JSON.parse(m.clobTokenIds || "[]"); outs = JSON.parse(m.outcomes || "[]"); } catch(e) {}
        if (!ids[0]) return; const q1 = m.question || ev.title, o0 = outs[0] || "Yes";
        add("POLYMARKET:" + ids[0], q1 + (/^yes$/i.test(o0) ? "" : " — " + o0), {e:ev.title});
      }))),
      ksEvents().then((evs?) => { const words = q.toLowerCase().split(/\s+/).filter(Boolean);
        evs.filter((ev?) => { const tt = ((ev.title || "") + " " + (ev.sub_title || "")).toLowerCase(); return words.every((w?) => tt.includes(w)); }).slice(0, 15)
          .forEach((ev?) => (ev.markets || []).slice(0, 8).forEach((m?) => add("KALSHI:" + m.ticker, (ev.title || "") + (m.yes_sub_title && (ev.markets || []).length > 1 ? " — " + m.yes_sub_title : ""), {s:ev.series_ticker || String(ev.event_ticker || "").split("-")[0]}))); })
    ]);
    if (pdQ !== q || !n) return; savePredMeta();
    if ($("srchModal").classList.contains("open") || document.body.classList.contains("m-search")) runSearch(true);
  }, 450);
}
/* pools de DEX (PancakeSwap, Uniswap, Meteora) pela GeckoTerminal; o nome do par fica salvo junto dos mercados de previsão */
let dxT = 0, dxQ = "";
function dexFind(q?){
  if (q.length < 2 || q.includes(":")) return;
  clearTimeout(dxT); dxT = setTimeout(async () => { dxQ = q; let n = 0;
    try { const hits = await TM_EX.dexSearch(httpJSON, q), Q = q.toUpperCase().replace(/\s+/g, ""); if (dxQ !== q) return; if (yhHits.q !== Q) yhHits = {q:Q, set:new Set()};
      hits.slice(0, 24).forEach((p?) => {
      const nm = String(p.name || "").replace(/\s+\d+(\.\d+)?%$/, "");
      predMeta[p.sym] = {n:nm + " · " + TM_EX.names[p.src] + (p.sym.includes("@") ? " (" + p.sym.split("@")[1] + ")" : ""), short:nm.replace(/\s*\/\s*/g, "/"), dex:1};
      infoCache.delete(p.sym); yhHits.set.add(p.sym); if (universe && !universe.includes(p.sym)) universe.push(p.sym); n++; }); } catch(e) {}
    if (dxQ !== q || !n) return; savePredMeta();
    if ($("srchModal").classList.contains("open") || document.body.classList.contains("m-search")) runSearch(true);
  }, 600);
}
function drawFilters(){
  let fb = $("srchFilt");
  if (!fb){ fb = document.createElement("div"); fb.id = "srchFilt"; $("srchIn").after(fb);
    fb.addEventListener("mousedown", (e?) => { const b = e.target.closest("button"); if (!b) return; e.preventDefault();
      if (b.dataset.cat) srchCat = b.dataset.cat; else srchSrc = srchSrc === b.dataset.src ? "" : b.dataset.src;
      runSearch(true); $("srchIn").focus(); }); }
  const srcs = [...new Set(srchPool.map(srcOf))].filter((x?) => x && x !== "—").sort();
  if (srchSrc && !srcs.includes(srchSrc)) srcs.unshift(srchSrc);
  fb.innerHTML = '<div class="row">' + CATS.map(([k, l]) => ui.btn(t(l), {kind:"quiet", sm:true, on:srchCat === k, data:{cat:k}})).join("") + "</div>" +
    (srcs.length > 1 || srchSrc ? '<div class="row src">' + srcs.map((x?) => ui.btn(x, {kind:"quiet", sm:true, on:srchSrc === x, data:{src:x}})).join("") + "</div>" : "");
}
let srchPool = [];
const modalOpen = () => ui.isOpen() || !!document.querySelector(".modal.open");
let srchSel = 0, srchRes = [];
let srchAdd = null, srchKeep: [string, string] | null = null;
/* addTo.src e addTo.only: a busca já abre filtrada por essa corretora e só mostra os ativos que passam em only (painel Negociar).
   Os filtros que a pessoa usava voltam na próxima abertura normal */
function openSearch(initial?, addTo?){
  if (srchKeep){ [srchCat, srchSrc] = srchKeep; srchKeep = null; }
  if (addTo && addTo.src){ srchKeep = [srchCat, srchSrc]; srchCat = "crypto"; srchSrc = addTo.src; }
  srchAdd = addTo || null; $("srchIn").placeholder = srchAdd && srchAdd.pick ? t("Escolha o ativo (ex.: BTC, BINANCE:ETHUSDT.P)") : srchAdd ? "Adicionar à lista: digite o ativo (ex.: SOL, OKX:BTCUSDT.P)" : "Buscar ativo (ex.: BTC, SOL, BINANCE:ETHUSDT.P)";
  closePops(); closeCtx();
  const m = $("srchModal"), inp = $("srchIn");
  m.classList.add("open"); inp.value = initial || ""; inp.focus();
  inp.setSelectionRange(inp.value.length, inp.value.length);
  loadUniverse().then(() => { if (m.classList.contains("open")) runSearch(); });
  runSearch();
}
function closeSearch(){ $("srchModal").classList.remove("open"); $("srchIn").blur(); }
const cxLoaded = new Set<string>();
/* nota de um ativo para o que foi digitado (menor = melhor; undefined = não serve). Usada na busca de ativos e na do Ctrl+K */
function symScore(sym: string, q: string, raw: string, inList: Set<string>): number | undefined {
  const inf = symInfo(sym), name = inf.name.toUpperCase(), full = sym.toUpperCase(), tick = full.slice(full.indexOf(":") + 1);
  const fn = fullName(sym).toUpperCase().replace(/\s+/g, ""), fw = " " + fullName(sym).toUpperCase();
  let sc;
  if (!q) sc = inList.has(sym) ? 0 : 9;
  else if (name === q) sc = 0; else if (tick === q || full === q) sc = 1;
  else if (fn === q) sc = 1.5;
  else if (name.startsWith(q)) sc = 2; else if (fn && fn.startsWith(q)) sc = 2.5; else if (tick.startsWith(q)) sc = 3;
  else if (fn && fw.includes(" " + raw.toUpperCase())) sc = 3.5;
  else if (full.includes(q)) sc = 5; else if (fn && fn.includes(q)) sc = 5.5;
  else if (yhHits.q === q && yhHits.set.has(sym)) sc = 4;   // o Yahoo achou pelo nome (ex.: "petrobras" → PBR)
  else return undefined;
  return sc - (inList.has(sym) ? 0.5 : 0) - (inf.kind === "P" ? 0.2 : 0) - (inf.ex === "BINANCE" ? 0.1 : 0);
}
/* os melhores ativos já conhecidos (sem ir à rede) */
function symBest(raw: string, n: number): string[] {
  const q = raw.toUpperCase().replace(/\s+/g, ""), inList = new Set<string>(currentList()); if (!q) return [];
  return ((universe && universe.length ? universe : [...inList]) as string[]).map((s) => [symScore(s, q, raw, inList), s] as [number | undefined, string]).filter((x) => x[0] !== undefined && x[0] < 4)
    .sort((a, b) => a[0] - b[0] || a[1].length - b[1].length).slice(0, n).map((x) => x[1]);
}
function runSearch(fromYh?){
  const raw = $("srchIn").value.trim(), q = raw.toUpperCase().replace(/\s+/g, "");
  if (fromYh !== true && !(srchAdd && srchAdd.only)){ yahooSearch(raw); predSearch(raw); dexFind(raw); }
  /* 0.46.0: outras corretoras do CCXT — digitando "CORRETORA:" (ex.: PHEMEX:, BITMART:, WHITEBIT:) carrega os ativos dela */
  { const mm = /^([A-Z0-9]+):/.exec(q), id = mm && mm[1].toLowerCase();
    if (id && TM_EX.CX && TM_EX.CX[id] && !TM_EX.CX_SKIP.has(id) && !cxLoaded.has(id)){ cxLoaded.add(id);
      TM_EX.cxList(id).then((l?: string[]) => { if (!l.length){ cxLoaded.delete(id); return; } universe = [...new Set((universe || []).concat(l))]; if ($("srchIn") && $("srchIn").value.trim().toUpperCase().startsWith(mm[1] + ":")) runSearch(true); }, () => cxLoaded.delete(id)); } }
  const inList = new Set<string>(currentList());
  const scored = [], pool = [];
  (universe || []).forEach((sym?) => {
    const sc = symScore(sym, q, raw, inList); if (sc === undefined) return;
    if (srchAdd && srchAdd.only && !srchAdd.only(sym)) return;
    if (srchCat !== "all" && catOf(sym) !== srchCat) return;
    pool.push(sym);
    if (srchSrc && srcOf(sym) !== srchSrc) return;
    scored.push([sc, sym]);
  });
  scored.sort((a?, b?) => a[0] - b[0] || a[1].length - b[1].length);
  srchRes = scored.slice(0, 80).map((x?) => x[1]);
  if (q.includes(":") && !srchRes.includes(q)) srchRes.unshift(q);
  srchPool = pool; drawFilters();
  srchSel = 0; drawSearch();
}
function drawSearch(){
  const ul = $("srchList"); ul.innerHTML = "";
  if (!srchRes.length){ ul.innerHTML = '<li class="hint">Nenhum ativo encontrado' + (uniLoading && !universe ? "" : "") + "</li>"; return; }
  srchRes.forEach((sym?, k?) => {
    const li = document.createElement("li"); if (k === srchSel) li.className = "on";
    li.appendChild(symLabel(sym, {size:20}));
    const fo = feedOf(sym), f = document.createElement("span"); f.className = "full"; const fnm = fullName(sym);
    f.textContent = (fnm ? fnm + " · " : "") + sym + (fo ? (fo.via ? " · ≈ " + fo.via : (fo.src === "yh" ? " · Yahoo" + (yhMeta[sym] && yhMeta[sym].e ? " (" + yhMeta[sym].e + ")" : "") : "")) : " · " + t("sem dados públicos")); li.appendChild(f);
    li.addEventListener("mousedown", (e?) => { e.preventDefault(); pickSearch(sym); });
    /* "+" para adicionar direto à lista de observação aberta (✓ quando já está nela) */
    if (!srchAdd){ const tgt = isFlagList() ? Object.keys(store.lists)[0] : store.activeList, has = (store.lists[tgt] || []).includes(sym);
      const ad = document.createElement("button"); ad.className = "sadd" + (has ? " on" : ""); ad.innerHTML = ph(has ? "check" : "plus"); ad.title = t("Adicionar à lista {0}", tgt); ad.setAttribute("aria-label", ad.title);
      ad.addEventListener("mousedown", (e?) => { e.preventDefault(); e.stopPropagation();
        const l = store.lists[tgt]; if (!l) return; const k = l.indexOf(sym); if (k >= 0) l.splice(k, 1); else l.push(sym);
        save(); renderWatchlist(); Quotes.want(); const on = l.includes(sym); ad.innerHTML = ph(on ? "check" : "plus"); ad.classList.toggle("on", on); });
      li.appendChild(ad); }
    ul.appendChild(li);
  });
  const on = ul.children[srchSel]; if (on) on.scrollIntoView({block:"nearest"});
}
function pickSearch(sym?){
  closeSearch();
  if (srchAdd && srchAdd.pick){ const f = srchAdd.pick; srchAdd = null; f(sym); return; }   // escolha de ativo para outro lugar (ex.: input.symbol do Pine)
  if (srchAdd){ const l = store.lists[srchAdd.list]; if (!l) return; const at = srchAdd.at == null ? l.length : srchAdd.at; if (!l.includes(sym)) l.splice(at, 0, sym); if (store.activeList !== srchAdd.list){ store.activeList = srchAdd.list; renderListSel(); } save(); renderWatchlist(); srchAdd = null; return; }
  setSymbol(P.selected, sym);
}
$("srchIn").addEventListener("input", runSearch);
$("srchIn").addEventListener("keydown", (e?) => {
  if (e.key === "ArrowDown"){ e.preventDefault(); srchSel = Math.min(srchSel + 1, srchRes.length - 1); drawSearch(); }
  else if (e.key === "ArrowUp"){ e.preventDefault(); srchSel = Math.max(srchSel - 1, 0); drawSearch(); }
  else if (e.key === "Enter"){ e.preventDefault(); if (srchRes[srchSel]) pickSearch(srchRes[srchSel]); }
  else if (e.key === "Escape"){ e.preventDefault(); closeSearch(); }
});
$("srchModal").addEventListener("mousedown", (e?) => { if (e.target.id === "srchModal") closeSearch(); });
$("curSym").addEventListener("click", () => openSearch(""));

function openIv(initial?){
  closePops(); closeCtx();
  const m = $("ivModal"), inp = $("ivIn");
  m.classList.add("open"); inp.value = initial || ""; inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length);
  previewIv();
}
function closeIv(){ $("ivModal").classList.remove("open"); $("ivIn").blur(); }
function previewIv(){
  const k = parseIv($("ivIn").value), pv = $("ivPrev"), src = chartSource(cur().symbol);
  if (!k){ pv.textContent = $("ivIn").value.trim() ? "Intervalo inválido" : ""; pv.classList.add("bad"); return; }
  const ok = !src || planIv(src.src, k);
  pv.textContent = ivDesc(k) + (ok ? "" : t(" — não disponível para este ativo"));
  pv.classList.toggle("bad", !ok);
}
$("ivIn").addEventListener("input", previewIv);
$("ivIn").addEventListener("keydown", (e?) => {
  if (e.key === "Enter"){ e.preventDefault(); const k = parseIv($("ivIn").value); if (k){ closeIv(); setIntervalSel(k); } }
  else if (e.key === "Escape"){ e.preventDefault(); closeIv(); }
});
$("ivModal").addEventListener("mousedown", (e?) => { if (e.target.id === "ivModal") closeIv(); });

document.addEventListener("keydown", (e?) => {
  if (e.ctrlKey || e.metaKey || e.altKey || modalOpen()) return;
  if (e.target.matches("input,select,textarea")) return;
  if (/^[a-zA-Z]$/.test(e.key)){ e.preventDefault(); openSearch(e.key.toUpperCase()); }
  else if (/^[0-9]$/.test(e.key)){ e.preventDefault(); openIv(e.key); }
});

document.querySelectorAll(".scroll").forEach((el?) => { el.addEventListener("mouseenter", () => el.classList.add("hov")); el.addEventListener("mouseleave", () => el.classList.remove("hov")); });

