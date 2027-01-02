/* ======================================================================
   Nomes curtos e ícones dos ativos
   ====================================================================== */
const NEW_CEX = ["UPBIT","GATE","HTX","HUOBI","CRYPTOCOM","BITFINEX","GEMINI","DEEPCOIN","POLONIEX","FOXBIT","MERCADOBITCOIN","XT","DERIBIT","ASTER"];
const DEX_EX = new Set(["PANCAKESWAP","UNISWAP","METEORA"]);
const CRYPTO_EX = new Set(["BINANCE","BYBIT","BINGX","OKX","COINBASE","BITGET","KUCOIN","MEXC","CRYPTO","UNISWAP","KRAKEN","BITSTAMP","BINANCEUS","HYPERLIQUID","PANCAKESWAP","METEORA"].concat(NEW_CEX));
const SPOT_EX = new Set(["BINANCE","BYBIT","BINGX","OKX","COINBASE","BITGET","KUCOIN","MEXC","KRAKEN","BITSTAMP","BINANCEUS","CRYPTO"].concat(NEW_CEX.filter((x?) => x !== "DERIBIT" && x !== "ASTER")));
const QUOTES_HIDE = ["USDT","USDC","FDUSD","BUSD","USD"];
const QUOTES_OTHER = ["BRL","KRW","BTC","ETH","EUR","BNB","TRY"];
const BADGES = {FEARGREED:["F&G","#e65100"], POLYMARKET:["PM","#2e5cff"], KALSHI:["K","#0f9d58"], BCB:["BC","#1b5e20"], GOLD:["Au","#b8901f"], XAUUSD:["Au","#b8901f"], SILVER:["Ag","#7d7d7d"], DXY:["$","#2e7d32"], SPX500:["500","#c62828"], SPX:["500","#c62828"],
  SPY:["500","#c62828"], SPX500USD:["500","#c62828"], NAS100USD:["100","#1565c0"], NAS100:["100","#1565c0"], NDX:["100","#1565c0"], QQQ:["100","#1565c0"],
  UKOIL:["Oil","#37474f"], IBOV:["BR","#00873e"], US02Y:["2Y","#5e35b1"], US10Y:["10Y","#5e35b1"], TOTAL:["T","#e08a12"], TOTAL2:["T2","#e08a12"], TOTAL3:["T3","#e08a12"],
  USDBRL:["R$","#00873e"], EURBRL:["€","#1565c0"], GBPBRL:["£","#6a1b9a"], GBPEUR:["£","#6a1b9a"], EURAUD:["€","#1565c0"], AUDUSD:["A$","#00695c"], GBPUSD:["£","#6a1b9a"], EURGBP:["€","#1565c0"]};
const infoCache = new Map();
function symInfo(sym?){
  if (infoCache.has(sym)) return infoCache.get(sym);
  let r;
  if (sym.includes("/")) r = {name:sym.replace(/[A-Z_]+:/g, ""), ex:"", kind:"", icon:null, badge:["÷","#455a64"]};
  else {
    const i = sym.indexOf(":"), ex = i < 0 ? "" : sym.slice(0, i), t = i < 0 ? sym : sym.slice(i + 1);
    const perp = /\.P$|PERP$/.test(t), core = t.replace(/\.P$/, "").replace(/PERP$/, "");
    let name = core, base = null, kind = "";
    if (CRYPTO_EX.has(ex)){
      /* COIN-M: o nome leva o USD, para não se confundir com o USDT-M da mesma moeda (e BNBUSD não é "BN" + "BUSD") */
      const inv = perp && /^(BINANCE|BYBIT|OKX)$/.test(ex) && /.USD$/.test(core);
      const q = inv ? "USD" : QUOTES_HIDE.find((q?) => core.endsWith(q) && core.length > q.length);
      if (q){ base = core.slice(0, -q.length); name = inv ? core : base; }
      else { const q2 = QUOTES_OTHER.find((q?) => core.endsWith(q) && core.length > q.length); base = q2 ? core.slice(0, -q2.length) : core; }
      kind = perp ? "P" : SPOT_EX.has(ex) ? "S" : "";
    }
    let icon = null, badge = null;
    if (ex === "POLYMARKET" || ex === "KALSHI" || ex === "BCB"){   // previsões e Banco Central: nome curto vindo dos metadados
      const m = typeof predMeta !== "undefined" && predMeta[sym], bc = ex === "BCB" && typeof BCB_SERIES !== "undefined" && BCB_SERIES[core];
      r = {name:bc ? core : m ? m.short : (ex === "KALSHI" ? core : core.slice(0, 8) + "…"), ex, kind:"", icon:null, badge:BADGES[ex]};
      if (m || bc || ex === "KALSHI") infoCache.set(sym, r);
      return r;
    }
    if (DEX_EX.has(ex) && !/^[A-Z0-9]{2,15}(USDT|USDC|USD|ETH|WETH)?$/.test(core)){   // pool de DEX: nome do par vindo da busca
      const m = typeof predMeta !== "undefined" && predMeta[sym], b = m && m.short ? m.short.split("/")[0].trim() : "";
      r = {name:m ? m.short : t.slice(0, 6) + "…", ex, kind:"", icon:b ? b.replace(/^W(?=ETH|BNB|SOL|BTC)/, "").toLowerCase() : null, badge:b ? null : ["DEX","#7b3fe4"]};
      if (m) infoCache.set(sym, r);
      return r;
    }
    if (ex === "CRYPTOCAP"){ const m = core.match(/^([A-Z]+)\.D$/); if (m) icon = m[1].toLowerCase(); else badge = BADGES[core]; }
    else if (base && ex !== "UNISWAP") icon = base.replace(/^1000+/, "").replace(/^1M/, "").toLowerCase();
    if (!icon && !badge) badge = BADGES[core] || null;
    r = {name, ex, kind, icon, badge};
  }
  infoCache.set(sym, r);
  return r;
}
let iconBad: any = {};
try { iconBad = JSON.parse(localStorage.getItem("tm-iconbad") || "{}"); } catch(e) {}
const ICON_URLS = [(k?) => "https://assets.coincap.io/assets/icons/" + k + "@2x.png", (k?) => "https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@0.18.1/svg/color/" + k + ".svg"];
function hueOf(s?){ let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
function letterBadge(el?, txt?, color?){ el.textContent = txt; el.style.background = color; }
/* logos escuros (marca preta em fundo transparente) somem no tema escuro: só esses ganham fundo claro.
   Logo que já é um disco cheio (fundo próprio escuro com o desenho claro por dentro) NÃO ganha fundo — senão aparece um contorno em volta.
   A análise é feita uma vez por logo, numa cópia à parte; se o servidor/aparelho não permitir ler a imagem (Android), vale a lista conhecida. */
const DARK_GLYPH = {algo:1, ondo:1, dot:1};
const iconTone = (() => {
  let m: any = {}; try { m = JSON.parse(localStorage.getItem("tm-icontone2") || "{}"); } catch(e) {}
  return (key?, url?, cb?) => {
    const k0 = key.split("|")[0];
    if (m[key] != null){ cb(m[key]); return; }
    if (DARK_GLYPH[k0]) cb(1);
    const im = new Image(); im.crossOrigin = "anonymous";
    im.onload = () => { try {
      const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d"); x.drawImage(im, 0, 0, 32, 32);
      const d = x.getImageData(0, 0, 32, 32).data; let n = 0, L = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 100){ n++; L += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; }
      const disc = n > 0.7 * Math.PI * 256;   // cobre quase todo o círculo: é um disco cheio
      m[key] = n && L / n < 0.3 && !disc ? 1 : 0; try { localStorage.setItem("tm-icontone2", JSON.stringify(m)); } catch(e) {}
      cb(m[key]);
    } catch(e) {} };
    im.src = url;
  };
})();
function iconEl(sym?, size?){
  const inf = symInfo(sym), el = document.createElement("span");
  el.className = "ico"; el.style.setProperty("--is", (size || 16) + "px");
  const letters = () => letterBadge(el, (inf.badge && inf.badge[0]) || inf.name.replace(/^1000+/, "").slice(0, inf.name.length > 3 ? 1 : 2), (inf.badge && inf.badge[1]) || "hsl(" + hueOf(inf.name) + ",45%,32%)");
  if (!inf.icon){ letters(); return el; }
  let k = iconBad[inf.icon] || 0;
  if (k >= ICON_URLS.length){ letters(); return el; }
  const img = document.createElement("img"); img.alt = ""; img.loading = "lazy"; el.classList.add("img");
  img.onerror = () => {
    k++; iconBad[inf.icon] = k;
    try { localStorage.setItem("tm-iconbad", JSON.stringify(iconBad)); } catch(e) {}
    if (k < ICON_URLS.length) img.src = ICON_URLS[k](inf.icon); else { img.remove(); el.classList.remove("img"); letters(); }
  };
  img.onload = () => iconTone(inf.icon + "|" + k, img.src, (dark?) => el.classList.toggle("lt", !!dark));
  img.src = ICON_URLS[k](inf.icon);
  el.appendChild(img);
  return el;
}
/* conteúdo padrão "ícone + nome + P/S + corretora" */
function symLabel(sym?, opt?){
  opt = opt || {};
  const inf = symInfo(sym), frag = document.createDocumentFragment();
  if (opt.icon !== false) frag.appendChild(iconEl(sym, opt.size));
  const n = document.createElement("span"); n.className = "n"; n.textContent = opt.text || inf.name; frag.appendChild(n);
  if (inf.kind && opt.kind !== false){ const k = document.createElement("span"); k.className = "kind"; k.textContent = inf.kind; k.title = inf.kind === "P" ? t("Perpétuo") : "Spot"; frag.appendChild(k); }
  const fo = typeof feedOf === "function" ? feedOf(sym) : null;
  if (fo && fo.via && opt.kind !== false){ const k = document.createElement("span"); k.className = "kind"; k.textContent = "≈"; k.title = t("Referência aproximada: {0}", fo.via); frag.appendChild(k); }
  if (inf.ex && opt.ex !== false){ const e = document.createElement("span"); e.className = "exch"; e.textContent = inf.ex; frag.appendChild(e); }
  return frag;
}

