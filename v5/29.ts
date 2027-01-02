/* 0.45.0 — painel de trade com o CCXT (versão de teste).
   Regras combinadas com o Miu:
   - as chaves de API ficam SÓ no aparelho, criptografadas (Windows: cofre do sistema; Android: Keystore). Nada de chave na
     nuvem; o servidor só recebe os AVISOS das operações (para Telegram, push e o registro de alertas);
   - Binance (spot e Futuros USDT-M) e Bybit (spot e perpétuos USDT); COIN-M na Binance, Bybit e OKX; conta de teste (demo/testnet) opcional;
   - Windows: botão abaixo do Pineapple, painel à parte que empurra a lista; Android: aba ao lado de Alertas;
   - futuros: margem cruzada/isolada, alavancagem, Limite/Mercado/Condicional, TP/SL (inteira ou parciais, como na Bybit),
     somente reduzir, post-only, validade; spot: Comprar/Vender, sem margem e sem alavancagem;
   - posições e ordens abertas embaixo do painel; linhas no gráfico (abertura, liquidação, TP/SL, ordens);
   - avisos de execução: som próprio, cartão/registro com ícone, Telegram por padrão. */

const TR_LS = "tm-trade-acc", TR_ST = "tm-trade-ui";
type TrAcc = { id: string; ex: string; label: string; demo: boolean; at: number; name?: string };
const TR_EX: Record<string, string> = { binance: "Binance", bybit: "Bybit" };
/* 0.46.0: todas as corretoras do CCXT — nome de exibição guardado na conta */
const trExName = (a: TrAcc | null) => (a ? a.name || TR_EX[a.ex] || a.ex : "");
const TR_CRED: Record<string, string> = { apiKey: "API Key", secret: "Secret", password: "Passphrase", uid: "UID", accountId: "Account ID", login: "Login", twofa: "2FA", privateKey: "Private key", walletAddress: "Wallet address", token: "Token" };

/* ---------- plataforma: cofre e transporte ---------- */
function trPlat(): "win" | "and" | "" {
  if (window.mgApi && window.mgApi.vaultSet && window.mgApi.xfetch) return "win";
  if (window.TmAndroid && window.TmAndroid.vaultPut && window.TmAndroid.xfetch) return "and";
  return "";
}
async function trVaultSet(n: string, v: string): Promise<boolean> {
  const p = trPlat(); if (p === "win") return !!(await window.mgApi.vaultSet(n, v)); if (p === "and") return !!window.TmAndroid.vaultPut(n, v); return false;
}
async function trVaultGet(n: string): Promise<string | null> {
  const p = trPlat(); if (p === "win") return await window.mgApi.vaultGet(n); if (p === "and") return window.TmAndroid.vaultGet(n) || null; return null;
}
async function trVaultDel(n: string): Promise<boolean> {
  const p = trPlat(); if (p === "win") return (await window.mgApi.vaultDel(n)) !== false; if (p === "and") return window.TmAndroid.vaultDel(n) !== false; return true;
}
let trXid = 0; const trXwait = new Map<number, (r: any) => void>();
window.__tmXRes = (id: number, status: number, body: string) => { const f = trXwait.get(id); if (f){ trXwait.delete(id); f({ status, body }); } };
/* fetch para o CCXT: a chamada assinada sai pelo processo nativo do app (sem CORS e só para as corretoras) */
async function trFetch(url: string, opt?: any): Promise<Response> {
  const o = opt || {}, method = o.method || "GET", headers: Record<string, string> = {};
  if (o.headers) Object.entries(o.headers).forEach(([k, v]) => { headers[k] = String(v); });
  let r: { status: number; body: string; error?: string; headers?: Record<string, string>; statusText?: string };
  if (trPlat() === "win") r = await window.mgApi.xfetch(url, { method, headers, body: o.body });
  else if (trPlat() === "and") r = await new Promise((ok) => { const id = ++trXid; trXwait.set(id, ok); window.TmAndroid.xfetch(id, url, method, JSON.stringify(headers), o.body == null ? "" : String(o.body));
    setTimeout(() => { if (trXwait.has(id)){ trXwait.delete(id); ok({ status: 0, body: "tempo esgotado" }); } }, 30000); });
  else throw new TypeError(t("O trade só funciona no app instalado (Windows ou Android)."));
  if (!r.status) throw new TypeError(r.error || r.body || "rede");
  return new Response(r.status === 204 ? null : r.body, { status: r.status, statusText: r.statusText || "", headers: r.headers || { "content-type": "application/json" } });
}

/* ---------- uma janela só cuida de robôs e stops pendentes ----------
   O Windows pode ter várias janelas abertas. A que tem a trava do navegador ("tm-head") é a única que envia e grava; as outras pedem a ela
   (trHeadDo) e a acordam (timers de janela minimizada quase param). A trava se solta quando a janela fecha, e outra assume. */
const trHeadCh: BroadcastChannel | null = navigator.locks && typeof BroadcastChannel === "function" ? new BroadcastChannel("tm-head") : null;
const trHeadDoes: Record<string, (...a: any[]) => any> = {};   /* o que as outras janelas podem pedir (30.ts) */
const trHeadWait = new Map<string, { act: string; a: any[]; timer: any; ok: (v: any) => void; bad: (e: any) => void }>();
let trHeadAsk = 0, trHeadMute = 0;   /* última vez que perguntou à dona da trava, e quantas perguntas ela deixou sem resposta */
let trHeadOn = false, trHeadNo = !trHeadCh, trHeadFirst: Promise<void> | null = null;
/* há trava e ela não é desta janela: não pode enviar nem gravar */
function trHeadOff(): boolean { return !trHeadNo && !(trHeadOn && trHeadMine()); }
/* quem assumiu deixa o nome gravado: uma janela que acabou de destravar vê na hora que perdeu a trava, antes de o navegador avisar */
let trHeadMark = false, trHeadFix: any = 0;
function trHeadMine(): boolean {
  if (!trHeadMark) return true; let w = null; try { w = localStorage.getItem("tm-head"); } catch (_) {} if (!w || w === TR_WIN) return true;
  /* passados 3 s a trava continua aqui: o nome gravado é que estava velho */
  trHeadFix = trHeadFix || setTimeout(() => { trHeadFix = 0; if (trHeadOn) trHeadMark = trStore("tm-head", TR_WIN); }, 3000); return false; }
function trHeadHold(): Promise<void> {
  trHeadMark = trStore("tm-head", TR_WIN); trHeadOn = true; trHeadMute = 0; trHeadCh.postMessage({ head: 1 });
  /* pedidos que ficaram com a janela anterior: esta cuida deles */
  trHeadWait.forEach((w, k) => { clearTimeout(w.timer); trHeadWait.delete(k); Promise.resolve().then(() => trHeadDoes[w.act](...w.a)).then(w.ok, w.bad); });
  return new Promise(() => {});
}
function trHeadTake(steal = false): void {
  navigator.locks.request("tm-head", steal ? { steal: true } : {}, trHeadHold).catch((e) => { trHeadOn = false; if (e && e.name === "AbortError") trHeadTake(); else trHeadNo = true; });
}
/* resolve quando se sabe quem tem a trava */
function trHeadReady(): Promise<void> {
  if (trHeadNo || trHeadOn) return Promise.resolve();
  return trHeadFirst = trHeadFirst || new Promise((ok) => {
    navigator.locks.request("tm-head", { ifAvailable: true }, (l) => { if (l){ const p = trHeadHold(); ok(); return p; } trHeadTake(); ok(); return undefined; })
      .catch((e) => { trHeadOn = false; if (e && e.name === "AbortError") trHeadTake(); else trHeadNo = true; ok(); }); });
}
/* acorda a janela que tem a trava. Três perguntas sem resposta (uns 25 s): ela travou, e esta assume */
function trHeadWake(): void {
  if (!trHeadCh || trHeadOn) return; const now = Date.now();
  if (now - trHeadAsk > 7000){ if (trHeadMute >= 3){ trHeadMute = 0; trHeadTake(true); return; } trHeadAsk = now; trHeadMute++; }
  trHeadCh.postMessage({ act: "wake", a: [], at: now });
}
/* faz aqui, ou pede à janela que tem a trava. Se ela não der sinal em 4 s (travada), esta assume */
async function trHeadDo(act: string, ...a: any[]): Promise<any> {
  if (trHeadOff()) await trHeadReady();
  if (!trHeadOff()) return trHeadDoes[act](...a);
  const k = Math.random().toString(36).slice(2);
  return new Promise((ok, bad) => { trHeadWait.set(k, { act, a, ok, bad, timer: setTimeout(() => trHeadTake(true), 4000) }); trHeadCh.postMessage({ k, act, a, at: Date.now() }); });
}
if (trHeadCh) trHeadCh.onmessage = async (ev) => {
  const m = ev.data || {}, w = trHeadWait.get(m.k);
  if (m.warn){ if (!document.hidden) trWarn(m.warn[0], m.warn[1]); return; }
  if (m.head){ trHeadMute = 0; trHeadWait.forEach((x, k) => trHeadCh.postMessage({ k, act: x.act, a: x.a, at: Date.now() })); return; }
  if (m.alive || m.ack || m.done) trHeadMute = 0;
  if (m.act === "wake"){ if (!trHeadOff()){ trHeadCh.postMessage({ alive: 1 }); trWaitDue(); trHeadDoes.wake(); } return; }
  /* pedido velho: esta janela esteve travada, e quem pediu já assumiu ou vai assumir */
  if (m.act){ if (trHeadOff() || Date.now() - m.at > 3500 || !Object.prototype.hasOwnProperty.call(trHeadDoes, m.act)) return; trHeadCh.postMessage({ k: m.k, ack: 1 });
    try { trHeadCh.postMessage({ k: m.k, done: 1, v: await trHeadDoes[m.act](...m.a) }); } catch (e) { trHeadCh.postMessage({ k: m.k, done: 1, e: trErr(e) }); } return; }
  if (w && m.ack){ clearTimeout(w.timer); w.timer = setInterval(trHeadWake, 2000); }   /* enquanto espera, mantém a outra acordada */
  if (w && m.done){ clearTimeout(w.timer); trHeadWait.delete(m.k); if (m.e) w.bad(new Error(m.e)); else w.ok(m.v); }
};

/* ---------- gravação do que envolve dinheiro (contas, robôs, stops pendentes) ----------
   Com o armazenamento cheio (cerca de 5 MB), o navegador recusa a gravação. Por isso o app guarda uma reserva: ela só é gasta para registrar o que
   já foi feito (ordem enviada, robô parado), e ordem nova só sai com a reserva inteira (trRoom). Antes, apaga o que o app baixa de novo sozinho. */
const TR_CACHES = ["tm-predmeta", "tm-yhmeta", "tm-coinnames", "tm-iconbad", "tm-icontone2", "tm-reload-log"], TR_SPARE = "tm-spare";
let trFullTold = false;   /* avisa uma vez, até voltar a ter espaço */
function trPut(k: string, v: string): boolean {
  const put = () => { try { localStorage.setItem(k, v); return true; } catch (_) { return false; } };
  if (put()) return true;
  TR_CACHES.forEach((x) => { try { localStorage.removeItem(x); } catch (_) {} });
  return put();
}
/* devolve se gravou */
function trStore(k: string, v: string): boolean {
  if (trPut(k, v)) return true;
  try { localStorage.removeItem(TR_SPARE); } catch (_) {}
  return trPut(k, v) || trFull();
}
/* há espaço para acompanhar uma ordem nova até o fim? */
function trRoom(): boolean {
  let has = false; try { has = localStorage.getItem(TR_SPARE) != null; } catch (_) {}
  if (!has && !trPut(TR_SPARE, "0".repeat(65536))) return trFull();
  if (!trPut("tm-probe", "0".repeat(4096))) return trFull();   /* e ainda cabe algo fora dela: a ordem não pode depender da reserva */
  try { localStorage.removeItem("tm-probe"); } catch (_) {}
  trFullTold = false; return true;
}
function trFull(): false {
  if (!trFullTold){ trFullTold = true; setTimeout(() => trWarn(t("Armazenamento do app cheio"), [trNoRoom(), t("Exclua layouts, desenhos com imagem ou listas que não usa. Até lá, os bots não abrem nada novo; o stop deles continua agindo com o app aberto.")])); }
  return false;
}
function trNoRoom(): string { return t("O aparelho está sem espaço para guardar os dados da ordem, então ela não foi enviada."); }

/* ---------- contas (só os dados; a chave fica no cofre) ---------- */
function trAccs(): TrAcc[] { try { return JSON.parse(localStorage.getItem(TR_LS) || "[]") || []; } catch (_) { return []; } }
function trAccsSave(l: TrAcc[]): boolean { return trStore(TR_LS, JSON.stringify(l)); }
function trUi(): any { try { return JSON.parse(localStorage.getItem(TR_ST) || "{}") || {}; } catch (_) { return {}; } }
function trUiSave(): void { try { localStorage.setItem(TR_ST, JSON.stringify(TR)); } catch (_) {} }

/* ---------- CCXT ---------- */
let trLib: Promise<any> | null = null;
function trLoadLib(): Promise<any> {
  if (window.TmCcxt) return Promise.resolve(window.TmCcxt);
  if (!trLib) trLib = new Promise((ok, bad) => { const s = document.createElement("script"); s.src = "vendor/ccxt-tm.js";
    s.onload = () => window.TmCcxt ? ok(window.TmCcxt) : bad(new Error("CCXT")); s.onerror = () => { trLib = null; bad(new Error(t("Não foi possível carregar o CCXT."))); }; document.head.appendChild(s); });
  return trLib;
}
const trInst = new Map<string, any>();
const trMktCache = new Map<string, any>();
/* ---------- moeda × contratos ----------
   Nos futuros o CCXT fala em CONTRATOS, e em várias corretoras 1 contrato não é 1 moeda (OKX: 0,01 BTC; DOGE: 1000). O app fala
   sempre em moeda: a troca acontece só aqui, na ida (ordens) e na volta (ordens, posições, execuções e livro). */
function trCs(ex: any, sym: string): number { const m = ex.markets && ex.markets[sym]; if (m && m.inverse && trInvEx(ex)) return trInvCs(ex, m); return m && !m.spot && +m.contractSize > 0 ? +m.contractSize : 1; }
/* ---------- COIN-M (contratos inversos) ----------
   O contrato vale um tanto fixo de DÓLARES (Binance: US$ 100 no BTC e US$ 10 nos outros; OKX: ctVal; Bybit: US$ 1), e a margem e o
   resultado são na própria moeda. Aqui o "tamanho" que o app usa por dentro é sempre o valor em USD (contratos × valor do contrato):
   a mesma troca de trCoin, só que o resultado é USD em vez de moeda. Resultado na moeda = USD × (1/entrada − 1/saída).
   Só entram corretoras em que a unidade e os pedidos foram conferidos na documentação. A Bitget, por exemplo, pede a quantidade na moeda. */
type TrMk = "swap" | "inv" | "spot";
const TR_INV = /^(binance|bybit|okx)$/;
const trInvEx = (ex: any) => /^(binancecoinm|bybit|okx)$/.test(ex.id);   /* nas outras, tudo segue como era */
const trInvOk = (a: TrAcc | null) => !!a && TR_INV.test(a.ex);
/* "BTC/USD:BTC" e "BTC/USD:BTC-270326": liquida na própria moeda */
const trInvSym = (sym: string) => { const m = /^([^/]+)\/[^:]+:([^-]+)/.exec(String(sym || "")); return !!m && m[1] === m[2]; };
function trInvCs(ex: any, m: any): number {
  if (ex.id === "bybit") return 1;   /* quantidade e posição já são em USD; no CCXT o contractSize dela é o pedido mínimo, não o valor do contrato */
  const c = +m.contractSize; if (!(c > 0)) throw new Error(t("A corretora não informou o valor do contrato de {0}. Nada foi enviado.", m.id || m.symbol)); return c; }
const trInvPnl = (usd: number, entry: number, exit: number, dir: number) => (entry > 0 && exit > 0 ? usd * (1 / entry - 1 / exit) * dir : NaN);
/* número na moeda (BTC pede mais casas que DOGE) ou em dólar */
const trNum = (v: number, ccy: string) => fmt(v, /^(USDT|USDC|USD)$/.test(ccy) ? 2 : Math.abs(v) >= 1000 ? 2 : Math.abs(v) >= 1 ? 4 : 6);
/* posição de COIN-M: a Binance não manda o valor da posição, e sem ele o CCXT não diz o lado nem a margem */
function trInvPos(ex: any, p: any): any {
  const i = p.info || {}, m = ex.markets[p.symbol] || {}, raw = Math.abs(+p.contracts || 0), usd = trTidy(raw * trCs(ex, p.symbol)), ps = String(i.positionSide || "").toUpperCase(), amt = +i.positionAmt;
  const side = ps === "LONG" ? "long" : ps === "SHORT" ? "short" : i.positionAmt != null && amt ? (amt > 0 ? "long" : "short") : p.side;
  const px = +p.markPrice || +p.entryPrice || 0, val = px ? usd / px : 0, im0 = +p.initialMargin || 0, lev = +p.leverage || (im0 ? Math.round(val / im0) : 0), im = im0 || (lev ? val / lev : 0) || +p.collateral || 0;
  const pnl = p.unrealizedPnl != null && isFinite(+p.unrealizedPnl) ? +p.unrealizedPnl : trInvPnl(usd, +p.entryPrice, +p.markPrice, side === "long" ? 1 : -1) || 0;
  return Object.assign({}, p, { contracts: usd, contractSize: 1, nCont: raw, side, notional: usd, leverage: lev || undefined, initialMargin: im || undefined, unrealizedPnl: pnl, percentage: im ? pnl / im * 100 : undefined, settle: m.settle || m.base, tmInv: true });
}
const trTidy = (x: number) => +x.toPrecision(12);   /* 0,07 / 0,01 = 7, e não 7,000000000000001 */
const trMul = (o: any, c: number, keys: string[]) => { const r = Object.assign({}, o); keys.forEach((k) => { if (r[k] != null && isFinite(+r[k])) r[k] = trTidy(+r[k] * c); }); return r; };
function trBookCoin(ex: any, sym: string, b: any): any { const c = trCs(ex, sym); if (!b || c === 1) return b;
  const f = (L: any[]) => (L || []).map((x) => [x[0], trTidy(+x[1] * c)]); return Object.assign({}, b, { asks: f(b.asks), bids: f(b.bids) }); }
function trCoin(ex: any): any {
  if (!Object.values(ex.markets || {}).some((m: any) => (m.inverse && trInvEx(ex)) || (!m.spot && +m.contractSize > 0 && +m.contractSize !== 1))) return ex;
  /* na XT o CCXT já devolve ordens e execuções em moeda (só o envio é em contratos) */
  const back = (s: string) => (ex.id === "xt" ? 1 : trCs(ex, s));
  const ord = (o: any, sym?: string) => { if (!o) return o; const s = o.symbol || sym, r = trMul(o, back(s), ["amount", "filled", "remaining"]); if (ex.id === "xt" && trCs(ex, s) !== 1 && r.amount != null && r.filled != null) r.remaining = trTidy(r.amount - r.filled); return r; };
  const list = (k: string, fn: (o: any, sym?: string) => any) => async (...a: any[]) => { const L = await ex[k](...a); return Array.isArray(L) ? L.map((o) => fn(o, a[0])) : L; };
  const over: any = {
    createOrder: async (sym: string, type: string, side: string, amt: number, ...r: any[]) => ord(await ex.createOrder(sym, type, side, trTidy(+amt / trCs(ex, sym)), ...r), sym),
    amountToPrecision: (sym: string, amt: any) => { const c = trCs(ex, sym); if (c === 1) return ex.amountToPrecision(sym, amt);
      try { return String(trTidy(+ex.amountToPrecision(sym, trTidy(+amt / c)) * c)); } catch (e) { if ((e as any).name === "InvalidOrder") return "0"; throw e; } },   /* menos de um contrato */
    fetchOrder: async (id: any, sym: string, ...r: any[]) => ord(await ex.fetchOrder(id, sym, ...r), sym),
    fetchOrderBook: async (sym: string, ...r: any[]) => trBookCoin(ex, sym, await ex.fetchOrderBook(sym, ...r)),
    fetchPositions: list("fetchPositions", (p) => (trInvEx(ex) && trInvSym(p.symbol) && (ex.markets || {})[p.symbol] ? trInvPos(ex, p) : trCs(ex, p.symbol) === 1 ? p : Object.assign(trMul(p, trCs(ex, p.symbol), ["contracts"]), { contractSize: 1 }))),
    fetchMyTrades: list("fetchMyTrades", (f, sym) => trMul(f, back(f.symbol || sym), ["amount"])) };
  ["fetchOpenOrders", "fetchClosedOrders", "fetchCanceledAndClosedOrders"].forEach((k) => { over[k] = list(k, ord); });
  /* por fora do CCXT, e não dentro dele: as contas internas dele continuam em contratos */
  return new Proxy(ex, { get: (o, k: any) => { const v = o[k]; return typeof v !== "function" ? v : over[k] || v.bind(o); } });
}
async function trEx(acc: TrAcc, kind: TrMk, creds?: { apiKey: string; secret: string }): Promise<any> {
  if (kind === "inv" && !trInvOk(acc)) throw new Error(t("O app ainda não opera COIN-M na {0}.", trExName(acc)));
  const k = acc.id + ":" + kind; if (!creds && trInst.has(k)) return trInst.get(k);
  const L = await trLoadLib();
  const c = creds || JSON.parse((await trVaultGet("ex:" + acc.id)) || "null");
  if (!c || !(c.apiKey || c.privateKey || c.walletAddress)) throw new Error(t("Chave da corretora não encontrada neste aparelho. Conecte a conta de novo."));
  const types = kind === "spot" ? ["spot"] : kind === "inv" ? ["inverse"] : ["linear"];
  const C = acc.ex === "binance" ? (kind === "spot" ? L.binance : kind === "inv" ? L.binancecoinm : L.binanceusdm) : L[acc.ex];
  if (!C) throw new Error(t("Corretora não suportada: {0}", acc.ex));
  const opts: any = { defaultType: kind === "spot" ? "spot" : "swap", ...(kind === "inv" ? { defaultSubType: "inverse" } : {}), adjustForTimeDifference: true, warnOnFetchOpenOrdersWithoutSymbol: false }; if (acc.ex === "binance" || acc.ex === "bybit") opts.fetchMarkets = { types };
  const cfg: any = { enableRateLimit: true, options: opts }; Object.keys(TR_CRED).forEach((k) => { if (c[k]) cfg[k] = c[k]; });
  let ex = new C(cfg);
  ex.fetchImplementation = trFetch; if (!ex.has) ex.has = {};
  if (acc.demo) trDemo(ex);
  /* 0.46.5: a lista de mercados é a mesma para todas as contas da mesma corretora —
     carrega uma vez e reaproveita; nos futuros não busca a lista de moedas (consulta privada lenta que o painel não usa) */
  if (kind !== "spot") ex.has = Object.assign({}, ex.has, { fetchCurrencies: false });
  const mk = acc.ex + ":" + kind + ":" + (acc.demo ? 1 : 0), cached = trMktCache.get(mk);
  if (cached && ex.setMarkets && cached.markets.length && Date.now() - cached.at < 6 * 3600000) ex.setMarkets(cached.markets, cached.currencies);
  else { await ex.loadMarkets(); trMktCache.set(mk, { markets: Object.values(ex.markets || {}), currencies: ex.currencies, at: Date.now() }); }
  ex = trCoin(ex); if (!creds) trInst.set(k, ex);
  return ex;
}
/* conta de teste: "demo trading" (Binance, Bybit, Bitget) ou sandbox/testnet da corretora */
function trHasDemo(ex: any): boolean { return !!(ex && ex.urls && (ex.urls.demo || ex.urls.test)); }
function trDemo(ex: any): void {
  if (ex.urls && ex.urls.demo && typeof ex.enableDemoTrading === "function") ex.enableDemoTrading(true);
  else if (ex.urls && ex.urls.test) ex.setSandboxMode(true);
  else throw new Error(t("Esta corretora não tem conta de teste."));
}
function trErr(e: any): string {
  const m = String((e && e.message) || e || "");
  const j = m.indexOf("{"); let txt = m;
  if (j >= 0) try { const o = JSON.parse(m.slice(j)); txt = o.msg || o.retMsg || o.message || m; } catch (_) {}
  txt = txt.replace(/^(binanceusdm|binancecoinm|binance|bybit)\s*/i, "").slice(0, 240);
  if (/-2015|Invalid API-key, IP, or permissions/i.test(m)) txt += " — " + t("a chave não tem permissão para esta ação (ou ela expirou). Confira em Contas › escudo (Verificar permissões).");
  return txt;
}

/* ---------- estado ---------- */
const TR: any = Object.assign({ acc: "", kind: "swap", side: "open", type: "limit", unit: "base", unitInv: "usd", tif: "GTC", tpsl: false, tpslMode: "full", ro: false, po: false,
  margin: "cross", lev: 10, mini: "top", miniOn: false, list: "pos", confirm: true }, trUi());
let trData: any = { bal: null, pos: [], ord: [], price: NaN, mkt: null, sym: "", err: "", at: 0, book: null, fund: null, fundAt: 0, hedge: false };

function trAcc(): TrAcc | null { const l = trAccs(); return l.find((a) => a.id === TR.acc) || l[0] || null; }
/* ativo do gráfico selecionado → mercado da corretora da conta (BTCUSDT.P = perpétuo; sem .P = spot) */
function trChartSym(): { id: string; perp: boolean; chartEx: string } | null {
  const s = cur() && cur().symbol; if (!s) return null; const sp = splitSym(s), tk = String(sp.t || "");
  const perp = /\.P$/i.test(tk), id = tk.replace(/\.P$/i, "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
  return id ? { id, perp, chartEx: String(sp.ex || "").toUpperCase() } : null;
}
const TR_QUOTES = ["USDT", "USDC", "FDUSD", "USD1", "BUSD", "TUSD", "USD", "EUR", "BRL", "KRW", "BTC", "ETH", "BNB", "TRY"];
function trMarket(ex: any, id: string, kind: string): any {
  /* COIN-M: BTCUSD, ou o da mesma moeda quando o gráfico está em BTCUSDT. À parte da lista de cotações: nela DOTUSD viraria "DO" + "TUSD" */
  if (kind === "inv"){ const b = (/^(.+?)(USDT|USDC|USD)$/.exec(id) || [])[1]; return (b && Object.values(ex.markets || {}).find((m: any) => m.swap && m.inverse && m.base === b && m.quote === "USD")) || null; }
  const L = (ex.markets_by_id && ex.markets_by_id[id]) || [];
  const arr = Array.isArray(L) ? L : [L];
  const hit = arr.find((m: any) => (kind === "spot" ? m.spot : m.swap && m.linear)); if (hit) return hit;
  /* outras corretoras: o id muda (BTC-USDT, BTC_USDT, XBTUSD…) — acha pelo par moeda/cotação */
  const q = TR_QUOTES.find((x) => id.length > x.length && id.endsWith(x)); if (!q) return null; const b = id.slice(0, -q.length), mk = ex.markets || {};
  if (kind === "spot") return mk[b + "/" + q] || null;
  return mk[b + "/" + q + ":" + q] || Object.values(mk).find((m: any) => m.swap && m.linear && m.base === b && m.quote === q) || null;
}

/* ---------- leitura periódica (posições, ordens, saldo, preço) e avisos ---------- */
/* COIN-M escolhido numa conta e a conta atual não tem: volta para USDT-M */
function trKindFix(acc: TrAcc | null): void { if (TR.kind === "inv" && acc && !trInvOk(acc)){ TR.kind = "swap"; trUiSave(); } }
/* a OKX devolve USDT-M e COIN-M na mesma consulta: cada aba fica com o seu */
const trOfKind = (L: any, kind: string, acc: TrAcc) => { if (kind === "spot" || !L || !trInvOk(acc)) return L; const out = L.filter((x: any) => trInvSym(x.symbol) === (kind === "inv")); if (L.tmPartial) out.tmPartial = true; return out; };
let trBusy = "", trTimer: any = 0;   /* leitura em andamento (conta:tipo); outra conta não espera a anterior terminar */
function trVisible(): boolean { return !!(store.tradeOpen || (document.body.classList.contains("m-list") && store.sideTab === "tradePane")); }
async function trPoll(): Promise<void> {
  const acc = trAcc(); if (!acc || !trPlat()) return; trKindFix(acc); const ctx0 = acc.id + ":" + TR.kind; if (trBusy === ctx0) return; trBusy = ctx0;
  try {
    const kind = TR.kind, fut = kind !== "spot", ex = await trEx(acc, kind), cs = trChartSym();
    const mkt = cs ? trMarket(ex, cs.id, kind) : null;
    trData.mkt = mkt; trData.sym = mkt ? mkt.symbol : "";
    /* algumas corretoras só listam as ordens de um ativo por vez: aí lista as do ativo do gráfico */
    const openOrd0 = async () => { try { return await ex.fetchOpenOrders(undefined, undefined, undefined, acc.ex === "bybit" ? { settleCoin: kind === "swap" ? "USDT" : undefined } : {});   /* COIN-M na Bybit: sem moeda, vêm as ordens de todas */ }
      catch (e) { if (mkt && /ArgumentsRequired|requires a `?symbol|symbol argument/i.test(String(e && (e.name + " " + e.message)))) return ex.fetchOpenOrders(mkt.symbol); throw e; } };
    /* 0.46.3: TP/SL e demais ordens condicionais ficam numa lista à parte em algumas corretoras (Binance: "algo orders"; OKX, Bitget, KuCoin, Gate) */
    const TRIG_SEP = ["binance", "okx", "okxus", "bitget", "kucoin", "kucoinfutures", "gate", "htx", "blofin", "weex"];
    const openOrd = async () => { const base = await openOrd0(); if (!TRIG_SEP.includes(acc.ex) || !fut) return base;
      let tr: any[] = [], part = false; try { tr = await trTrigOpen(ex); }
      catch (e) { part = true; if (mkt) { try { tr = await trTrigOpen(ex, mkt.symbol); } catch (_) {} } }
      const ids = new Set(base.map((o: any) => o.id)), out: any = base.concat((tr || []).filter((o: any) => !ids.has(o.id)).map((o: any) => Object.assign(o, { tmTrig: true })));
      if (part) out.tmPartial = true;   /* lista incompleta: não serve para concluir que uma ordem "sumiu" */
      return out; };
    /* ordens abertas a cada ~9 s (a lista sem ativo "pesa" 40 na Binance) ou logo depois de uma ação; posições/saldo a cada 3 s */
    const ordDue = trData.ordForce || Date.now() - (trData.ordAt || 0) > 8500 || trData.ordKey !== acc.id + kind; trData.ordForce = false;
    const jobs: Promise<any>[] = [ex.fetchBalance(), !ordDue ? Promise.resolve(trData.ord) : ex.has.fetchOpenOrders === false ? Promise.resolve([]) : openOrd()];
    /* 0.46.2: todas as posições da conta (na 0.46.0 a Binance passou a pedir só as do ativo do gráfico) */
    jobs.push(fut && ex.has.fetchPositions ? ex.fetchPositions(undefined, acc.ex === "bybit" && kind === "swap" ? { settleCoin: "USDT" } : {}).catch((e: any) => { if (mkt && acc.ex !== "binance" && acc.ex !== "bybit") return ex.fetchPositions([mkt.symbol]); throw e; }) : Promise.resolve([]));
    jobs.push(mkt ? ex.fetchTicker(mkt.symbol) : Promise.resolve(null));
    /* livro de ofertas (20 níveis) e funding (a cada 30 s) — Miu, 08/12/2026 */
    const wsOn = mkt && trVisible() ? trBookWs(acc, ex, kind, mkt.symbol) : (trBookWsStop(), false);
    const bookFresh = wsOn && trData.book && trData.book.symbol === (mkt && mkt.symbol) && Date.now() - (trData.bookAt || 0) < 5000;
    jobs.push(mkt && trVisible() && !bookFresh ? ex.fetchOrderBook(mkt.symbol, 50) : Promise.resolve(trData.book));
    const fundDue = fut && mkt && (Date.now() - trData.fundAt > 30000 || !trData.fund || trData.fund.symbol !== mkt.symbol);
    jobs.push(fundDue && ex.has.fetchFundingRate ? ex.fetchFundingRate(mkt.symbol).catch(() => null) : Promise.resolve(fut ? trData.fund : null));
    /* cada consulta por si: se uma falhar (ex.: ordens), as outras (posições, saldo) continuam aparecendo, com o erro de cada uma */
    const got = await Promise.allSettled(jobs), errs: string[] = [], val = (i: number, lab: string, dflt: any) => { const g = got[i]; if (g.status === "fulfilled") return g.value; errs.push(lab + ": " + trErr(g.reason)); return dflt; };
    const bal = val(0, t("Saldo"), trData.bal), ord = trOfKind(val(1, t("Ordens"), trData.ord), kind, acc), pos = trOfKind(val(2, t("Posições"), trData.pos), kind, acc), tk = val(3, t("Preço"), null), book = got[4].status === "fulfilled" ? (trData.bookErr = "", (got[4] as any).value) : (trData.bookErr = trErr((got[4] as any).reason), null), fund = val(5, "Funding", trData.fund);
    if (book && mkt && book.symbol === mkt.symbol){ if (book !== trData.book){ trData.book = book; trData.bookAt = Date.now(); } }
    else if (!mkt || !trData.book || trData.book.symbol !== mkt.symbol) trData.book = null;   /* falha passageira: mantém o último livro */
    if (ordDue && got[1].status === "fulfilled"){ trData.ordAt = Date.now(); trData.ordKey = acc.id + kind; }
    if (fundDue){ trData.fund = fund; trData.fundAt = Date.now(); }
    /* modo de posição (Unidirecional × Hedge) desta conta */
    let hedge = false; if (fut && mkt) try { hedge = !!(await trHedge(acc, ex, mkt.symbol)); } catch (_) {}
    /* 0.46.5: trocou de conta/tipo enquanto esta leitura rodava → descarta (antes misturava as contas e gerava avisos falsos de fechamento) */
    if (!trSameCtx(acc, kind)) return;
    trData.bal = bal; trData.ord = ord || []; trData.pos = (pos || []).filter((p: any) => Math.abs(+p.contracts || 0) > 0);
    trData.hedge = hedge;
    /* posição com lado próprio (LONG/SHORT) = conta em modo hedge, mesmo se a consulta do modo falhou */
    if (fut && trData.pos.some((p: any) => p.hedged === true || /^(LONG|SHORT)$/i.test(String(p.info && p.info.positionSide || "")))) trData.hedge = true;
    trData.price = tk ? +(tk.last || tk.close) : NaN; trData.pxSym = acc.ex + ":" + (mkt ? mkt.symbol : ""); trData.err = errs.join(" · "); trData.at = Date.now(); trData.ctx = acc.id + ":" + kind;
    await trDiff(acc, ex, kind, { ord: ordDue && got[1].status === "fulfilled" && !(ord && ord.tmPartial), pos: got[2].status === "fulfilled" && fut });
    /* 0.51.1 (Negociação › Marcas de execução): execuções do ativo do gráfico (últimos 30 dias), só se a opção estiver ligada, a cada 60 s */
    const wantFills = typeof panes !== "undefined" && panes.some((p: any) => p && !p.dead && lookOf(p.i).trExec);
    if (wantFills && mkt && ex.has.fetchMyTrades && (Date.now() - (trData.fillsAt || 0) > 60000 || trData.fillsSym !== mkt.symbol)) {
      trData.fillsAt = Date.now(); trData.fillsSym = mkt.symbol;
      try { const L = await ex.fetchMyTrades(mkt.symbol, Date.now() - 30 * 86400000, 200); if (trSameCtx(acc, kind)) { trData.fills = (L || []).map((f: any) => ({ t: +f.timestamp, side: f.side, price: +f.price, amount: +f.amount })); trData.fillsKey = mkt.symbol; }
        panes.forEach((p: any) => { try { if (p && p.execMk) p.execMk.update(); } catch (_) {} }); } catch (_) {} }
  } catch (e) { if (trSameCtx(acc, TR.kind)) trData.err = trErr(e); }
  finally { if (trBusy === ctx0) trBusy = ""; }
  trRender(); trLinesSync();
  if (trPollAgain){ trPollAgain = false; setTimeout(trPoll, 0); }
}
/* modo Hedge da conta, perguntado à corretora: true/false; null = ela não informa. Falha de rede: vale a última resposta (até 10 min);
   sem nenhuma, lança o erro — abrir no modo errado seria recusado ou iria para o lado errado */
const trHedgeMem = new Map<string, { v: boolean | null; at: number }>(), trHedgeBad = new Map<string, { e: any; at: number }>();
const trHedgeKey = (acc: TrAcc, sym: string) => acc.id + ":" + (/^(bybit|bitget)/.test(acc.ex) ? sym : trInvSym(sym) ? "inv" : "*");
async function trHedge(acc: TrAcc, ex: any, sym: string): Promise<boolean | null> {
  const k = trHedgeKey(acc, sym), old = trHedgeMem.get(k); if (old && Date.now() - old.at < 60000) return old.v;
  const no = trHedgeBad.get(k);
  try { if (no && Date.now() - no.at < 10000) throw no.e;
    const v = await Promise.race([trHedgeAsk(ex, sym), trWait(5000).then(() => { throw new Error(t("sem resposta")); })]);
    trHedgeMem.set(k, { v, at: Date.now() }); trHedgeBad.delete(k); return v;
  } catch (e) { if (!no || no.e !== e) trHedgeBad.set(k, { e, at: Date.now() }); if (old && Date.now() - old.at < 600000) return old.v; throw new Error(t("Não foi possível confirmar o modo de posição (Hedge ou One-way) na corretora. Nada foi enviado; tente de novo.") + " " + trErr(e)); }
}
async function trHedgeAsk(ex: any, sym: string): Promise<boolean | null> {
    let v: boolean | null = null;
    if (/^bybit/.test(ex.id)){ const i = (await ex.fetchPositions([sym])).filter((p: any) => p.symbol === sym).map((p: any) => String(p.info && p.info.positionIdx)); v = i.some((x: string) => x === "1" || x === "2") ? true : i.includes("0") ? false : null; }
    else if (ex.id === "bitget" && ex.privateMixGetV2MixAccountAccount){ const m = ex.market(sym), r = await ex.privateMixGetV2MixAccountAccount({ symbol: m.id, productType: (m.settle || "USDT") + "-FUTURES", marginCoin: m.settleId || m.settle }), pm = String((r && r.data && r.data.posMode) || ""); v = /hedge/.test(pm) ? true : pm ? false : null; }
    else if (ex.id === "htx" && ex.contractPrivateGetV5PositionMode){ const r = await ex.contractPrivateGetV5PositionMode({}), d = r && r.data, pm = String(((Array.isArray(d) ? d[0] : d) || {}).position_mode || ""); v = /dual/.test(pm) ? true : pm ? false : null; }
    else if (ex.has.fetchPositionMode === true){ const r = await ex.fetchPositionMode(sym); v = !!(r && r.hedged); }
    return v;
}
/* para abrir posição; a HTX em Hedge pede um campo que o CCXT não manda */
async function trHedgeOpen(acc: TrAcc, ex: any, sym: string): Promise<boolean> { const h = await trHedge(acc, ex, sym);
  if (h && ex.id === "htx") throw new Error(t("O app ainda não abre posição na {0} em modo Hedge. Mude para One-way ou opere direto na corretora.", ex.name || ex.id)); return !!h; }
function trSameCtx(acc: TrAcc, kind: string): boolean { const a = trAcc(); return !!a && a.id === acc.id && TR.kind === kind; }
/* troca de conta ou de tipo (futuros/spot): limpa o que era da outra conta na hora e lê a nova assim que possível */
let trPollAgain = false;
function trSwitch(): void {
  trKindFix(trAcc());
  trData.pos = []; trData.ord = []; trData.bal = null; trData.book = null; trData.fund = null; trData.err = ""; trData.at = 0; trData.ordKey = ""; trData.ctx = ""; trData.hedge = false;
  trBookWsStop(); trRender(); trLinesSync();
  trPoll();
}
/* 0.46.3: livro de ofertas pelo WebSocket público da corretora (CCXT Pro), sem
   chave; a consulta REST a cada 3 s fica só de reserva (corretora sem WebSocket ou conexão caindo). */
let trWs: any = null; const trWsFail: Record<string, number> = {}; let trBookT: any = 0;
function trBookWsStop(): void { const w = trWs; trWs = null; if (w){ w.stop = true; try { w.pro.close(); } catch (_) {} } }
function trBookWs(acc: TrAcc, ex: any, kind: string, sym: string): boolean {
  const k = acc.id + ":" + kind + ":" + sym; if (trWs && trWs.k === k) return true;
  trBookWsStop(); if (trWsFail[k] && Date.now() - trWsFail[k] < 120000) return false;
  const LP = window.TmCcxtPro, id = acc.ex === "binance" ? (kind === "spot" ? "binance" : kind === "inv" ? "binancecoinm" : "binanceusdm") : acc.ex, C = LP && LP[id];
  if (!C || typeof WebSocket === "undefined") return false;
  let pro: any; try { pro = new C({ enableRateLimit: true, options: { defaultType: kind === "spot" ? "spot" : "swap", ...(kind === "inv" ? { defaultSubType: "inverse" } : {}), watchOrderBookLimit: 100 } }); pro.fetchImplementation = trFetch; if (acc.demo) trDemo(pro); pro.setMarkets(ex.markets, ex.currencies); }
  catch (_) { trWsFail[k] = Date.now(); return false; }
  if (!pro.has || !pro.has.watchOrderBook){ trWsFail[k] = Date.now(); return false; }
  const w: any = { k, pro, stop: false, t0: Date.now(), got: 0 }; trWs = w;
  /* sem nenhum livro em 8 s (conexão bloqueada/lenta): desiste do WebSocket e fica na consulta normal */
  setTimeout(() => { if (!w.got && !w.stop){ trWsFail[k] = Date.now(); trBookWsStop(); } }, 8000);
  (async () => { let fails = 0;
    while (!w.stop){
      try { const ob = await pro.watchOrderBook(sym); if (w.stop) break; fails = 0; w.got++;
        trData.book = trBookCoin(ex, sym, { symbol: sym, asks: (ob.asks || []).slice(0, 60), bids: (ob.bids || []).slice(0, 60) }); trData.bookAt = Date.now();
        if (!trBookT) trBookT = setTimeout(() => { trBookT = 0; if (trVisible()) trBookRender(); }, 350); }
      catch (e) { if (w.stop) break; if (++fails >= 3){ trWsFail[k] = Date.now(); if (trWs === w) trWs = null; break; } await new Promise((r) => setTimeout(r, 1500)); }
    }
    try { await pro.close(); } catch (_) {} })();
  return true;
}
function trLoop(): void {
  clearTimeout(trTimer);
  const ms = !trAccs().length || !trPlat() ? 0 : document.hidden && !trPends().length ? 20000 : trVisible() ? 3000 : 10000;
  if (!ms) return;
  trTimer = setTimeout(async () => { await trPoll(); await trPendTick(); trLoop(); }, ms);
}
/* compara com a leitura anterior: ordem que sumiu da lista = executada ou cancelada; posição que sumiu = encerrada */
/* 0.46.5: o estado anterior é
   guardado POR CONTA e tipo; a 1ª leitura de cada conta só serve de base (nunca avisa); só compara listas confirmadas
   (consulta ok e completa); e uma posição/ordem só é dada como fechada/executada depois de sumir em 2 leituras seguidas. */
const trDiffSt = new Map<string, { seen: Map<string, any>; pos: Map<string, any>; gone: Map<string, number> }>();
function trDiffReset(): void { trDiffSt.clear(); }
async function trDiff(acc: TrAcc, ex: any, kind: string, ok: { ord: boolean; pos: boolean }): Promise<void> {
  const key = acc.id + ":" + kind, now = new Map<string, any>(trData.ord.map((o: any) => [String(o.id), o]));
  const posNow = new Map<string, any>(trData.pos.map((p: any) => [p.symbol + ":" + (p.side || ""), p]));
  let st = trDiffSt.get(key);
  if (!st){ if (!ok.ord || (kind !== "spot" && !ok.pos)) return; trDiffSt.set(key, { seen: now, pos: posNow, gone: new Map() }); return; }
  if (ok.ord){
    for (const [id, o] of Array.from(st.seen.entries())){
      if (now.has(id)){ st.gone.delete("o:" + id); continue; }
      const n = (st.gone.get("o:" + id) || 0) + 1; st.gone.set("o:" + id, n); if (n < 2) continue;
      let sto: any = null; try { sto = await trFetchOrder(ex, id, o.symbol, o.tmTrig ? { trigger: true } : {}); } catch (_) {}
      if (!trSameCtx(acc, kind)) return;
      if (sto && (sto.status === "open" || sto.status === "new")) continue;   /* ainda aberta: a lista só veio incompleta */
      st.seen.delete(id); st.gone.delete("o:" + id);
      const filled = sto ? +sto.filled || 0 : 0;
      if (!sto) continue;   /* a corretora não confirmou o que houve com a ordem: não avisa (nada de alarme falso) */
      if (sto.status === "canceled" || sto.status === "expired" || sto.status === "rejected"){ if (!filled){ trNotify(acc, "cancel", o, sto); continue; } }
      trNotify(acc, trKindOf(o, sto), o, sto);
    }
    now.forEach((o, k) => { if (!st.seen.has(k)) st.seen.set(k, o); });
  }
  if (ok.pos && kind !== "spot"){
    for (const [k, p] of Array.from(st.pos.entries())){
      if (posNow.has(k)){ st.gone.delete("p:" + k); continue; }
      const n = (st.gone.get("p:" + k) || 0) + 1; st.gone.set("p:" + k, n); if (n < 2) continue;
      st.pos.delete(k); st.gone.delete("p:" + k);
      /* posição sumiu (2 leituras): liquidação (preço perto da liquidação) ou fechada fora do app */
      const liq = +p.liquidationPrice, mark = +p.markPrice, isLiq = liq > 0 && mark > 0 && Math.abs(mark - liq) / liq < 0.01;
      trNotify(acc, isLiq ? "liq" : "close", { symbol: p.symbol, side: p.side, amount: p.contracts, price: mark, id: "pos-" + k + "-" + (p.timestamp || Date.now()) }, null);
    }
    posNow.forEach((p, k) => st.pos.set(k, p));
  }
}
function trKindOf(o: any, st: any): string {
  const ty = String((st && st.info && (st.info.type || st.info.orderType || st.info.stopOrderType)) || o.type || "").toUpperCase();
  if (/TAKE_PROFIT|TAKEPROFIT/.test(ty) || o.takeProfitPrice) return "tp";
  if (/STOP|STOPLOSS/.test(ty) || o.stopLossPrice) return "sl";
  return String(o.side) === "buy" ? "buy" : "sell";
}
const TR_KIND_LABEL: Record<string, string> = { buy: "Compra executada", sell: "Venda executada", tp: "Take profit executado", sl: "Stop loss executado",
  liq: "Posição liquidada", cancel: "Ordem cancelada", close: "Posição encerrada", fill: "Ordem executada" };
const TR_KIND_ICON: Record<string, string> = { buy: "trend-up", sell: "trend-down", tp: "target", sl: "warning-octagon", liq: "warning-octagon", cancel: "x-circle", close: "stop-circle", fill: "check-circle" };
function trNotify(acc: TrAcc, kind: string, o: any, st: any): void {
  const inv = trInvSym(o.symbol), m = inv ? trSymTxt(o.symbol) + " COIN-M" : (o.symbol || "").replace(/:USDT$/, "").replace("/", ""), px = st && (st.average || st.price) || o.price || o.triggerPrice || o.stopPrice;
  const amt = st && st.filled || o.amount || o.contracts;
  const title = t(TR_KIND_LABEL[kind] || "Operação");
  const text = [m, kind === "close" || kind === "liq" ? (o.side === "long" ? "Long" : o.side === "short" ? "Short" : "") : String(o.side || "").toUpperCase(),
    amt ? (inv ? trQtyTxt(+amt) + " USD" : fmt(+amt, 4).replace(/[,.]?0+$/, "")) : "", px ? t("a {0}", fmt(+px, decFor(+px))) : "", "· " + trExName(acc) + (acc.demo ? " (" + t("teste") + ")" : "")].filter(Boolean).join(" ");
  trSound(kind);
  const key = acc.ex + ":" + (o.id || "x") + ":" + kind;
  const logged = !!(window.tmAuth && tmAuth.user && tmAuth.authed);
  if (logged){
    tmAuth.authed("/trade/event", { method: "POST", body: { kind, title, text, key, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, tg: TR.tg !== false } })
      .then((r: any) => { if (!r || !r.ok) toast(title, text); }, () => toast(title, text));
  } else toast(title, text);
}

/* sons das operações — gerados na hora, sem arquivo */
let trAc: any = null;
function trSound(kind: string): void {
  if (typeof sndMuted === "function" && sndMuted()) return;
  const vol = Math.max(0, Math.min(1, store.sndVol ?? 0.5)) * 0.6; if (!vol) return;
  try {
    trAc = trAc || new (window.AudioContext || window.webkitAudioContext)(); const ac = trAc; if (ac.state === "suspended") ac.resume();
    const seq: number[][] = kind === "tp" ? [[660, .09], [880, .09], [1320, .18]] : kind === "sl" ? [[520, .12], [390, .2]] : kind === "liq" ? [[220, .18], [180, .18], [150, .3]]
      : kind === "cancel" ? [[440, .1]] : kind === "close" ? [[880, .1], [660, .16]] : kind === "sell" ? [[784, .08], [587, .14]] : [[587, .08], [784, .14]];
    let at = ac.currentTime + .02;
    seq.forEach(([f, d]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = kind === "liq" ? "sawtooth" : "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .01); g.gain.exponentialRampToValueAtTime(.0001, at + d);
      o.connect(g); g.connect(ac.destination); o.start(at); o.stop(at + d + .02); at += d + .03; });
  } catch (_) {}
}

/* ---------- envio seguro ----------
   Cada ordem leva um identificador próprio. Se a resposta da corretora não chega (rede, tempo esgotado), a ordem PODE ter sido
   executada: o app procura pelo identificador e nunca reenvia por conta própria. */
const TR_CID = /^(binance|binanceusdm|binancecoinm|bybit|okx|bitget|kucoin|kucoinfutures|gate)$/;   /* corretoras em que a busca pelo identificador foi conferida */
/* em janela escondida o timer pode atrasar até 1 min: o pedido de outra janela (trHeadWake) solta o que já venceu */
const trWaits = new Map<() => void, number>();
const trWait = (ms: number) => new Promise<void>((ok) => { const go = () => { trWaits.delete(go); ok(); }; trWaits.set(go, Date.now() + ms); setTimeout(go, ms); });
function trWaitDue(): void { trWaits.forEach((at, go) => { if (Date.now() >= at) go(); }); }
/* a ordem de robô leva "tmb": assim outro aparelho sabe que há um robô naquele par */
const TR_BOTCID = /^(t-)?tmb/;
function trCid(ex: any, bot = false): string {
  if (!TR_CID.test(ex.id)) return "";
  const r = Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => x.toString(16).padStart(2, "0")).join("");
  return (ex.id === "gate" ? "t-" : "") + (bot ? "tmb" : "tm") + Date.now().toString(36) + r; }
/* a corretora recusou (false) ou não se sabe o que houve com a ordem (true)? */
function trUnsure(e: any): boolean { const n = String((e && e.name) || "");
  return /^(NetworkError|RequestTimeout|ExchangeNotAvailable|OnMaintenance|OperationFailed|BadResponse|NullResponse|TypeError|SyntaxError)$/.test(n) || (n === "Error" && !/\{.*"(code|retCode|msg)"/.test(String(e.message))); }
/* a Bybit (conta unificada) só responde à consulta de uma ordem com este aviso marcado */
function trFetchOrder(ex: any, id: string, sym: string, q: any = {}): Promise<any> { return ex.fetchOrder(id, sym, ex.id === "bybit" ? { acknowledged: true, ...q } : q); }
/* procura pelo identificador: { o } achou · { none } a corretora diz que não existe · {} não deu para saber */
async function trFindOrder(ex: any, sym: string, cid: string): Promise<{ o?: any; none?: boolean }> {
  if (!cid) return {};
  try {
    if (ex.id === "bybit"){
      const hit = (L: any[]) => (L || []).find((o) => o && (o.clientOrderId === cid || (o.info && o.info.orderLinkId === cid)));
      const o = hit(await ex.fetchOpenOrders(sym, undefined, undefined, { orderLinkId: cid })) || hit(await ex.fetchCanceledAndClosedOrders(sym, undefined, undefined, { orderLinkId: cid }));
      return o ? { o } : { none: true }; }
    const o = ex.id === "gate" ? await ex.fetchOrder(cid, sym) : await ex.fetchOrder(undefined, sym, { clientOrderId: cid });
    return o && o.id && (!o.clientOrderId || o.clientOrderId === cid) ? { o } : {};
  } catch (e) { return e && (e as any).name === "OrderNotFound" ? { none: true } : {}; }
}
/* envia; devolve a ordem ou lança o erro. tmUnsure = pode ter sido executada */
async function trSend(ex: any, sym: string, type: string, side: string, amt: number, price: number | undefined, prm: any, cid: string): Promise<any> {
  if (ex.id === "mexc" && prm.hedged && prm.reduceOnly) prm = { ...prm, hedged: undefined };   /* em Hedge o CCXT trocaria fechar Long por fechar Short; sem o campo vale o modo da conta, com o código certo */
  try { return await ex.createOrder(sym, type, side, amt, price, cid ? { ...prm, clientOrderId: cid } : prm); }
  catch (e) {
    if (!trUnsure(e)){ if (/:/.test(sym)){ trHedgeMem.clear(); trHedgeBad.clear(); } throw e; }   /* recusada: o modo pode ter mudado; pergunta de novo na próxima */
    if (cid) for (const ms of [800, 1500, 3000]){ await trWait(ms); const f = await trFindOrder(ex, sym, cid); if (f.o) return f.o; }
    throw Object.assign(new Error(t("A corretora não confirmou a ordem ({0}).", trErr(e))), { tmUnsure: true });
  }
}
/* cancela e devolve como a ordem ficou (ela pode ter executado, inteira ou em parte, antes do cancelamento); null = não deu para saber */
async function trCancelSure(ex: any, id: string, sym: string): Promise<any> {
  let done = false; try { await ex.cancelOrder(id, sym); done = true; } catch (e) { done = (e as any).name === "OrderNotFound"; }   /* se a consulta também não a encontra, ela não existe mais */
  try { return await trFetchOrder(ex, id, sym); } catch (e) { return done && (!ex.has.fetchOrder || (e as any).name === "OrderNotFound") ? { id, status: "canceled", filled: 0 } : null; }
}
const trGone = (st: any) => !!st && /^(canceled|expired|rejected)$/.test(st.status);
/* aviso que fica na tela até a pessoa fechar */
function trWarn(title: string, lines: string[]): void {
  if (document.hidden && trHeadCh) trHeadCh.postMessage({ warn: [title, lines] });   /* esta janela está escondida: a que está à vista também mostra */
  toast(title, lines[0]);
  /* um aviso ainda aberto continua na tela, abaixo do novo: "posição sem stop" não pode sumir por causa de outro */
  const now = "<div>" + ui.note(title, "bad") + lines.map((l) => "<p>" + escH(l) + "</p>").join("") + "</div>", m = $("trWarn"),
    old = m && m.classList.contains("open") ? Array.from(m.querySelectorAll(".tw > div"), (x) => x.outerHTML).filter((h, i, L) => L.indexOf(h) === i).slice(0, 5) : [];
  const { body, close } = railModal("trWarn", title, "min(440px, 96vw)");
  body.innerHTML = '<div class="tw">' + now + "</div>" + '<div class="btns">' + ui.btn(t("Entendi"), { id: "trWarnOk", kind: "main" }) + "</div>";
  const tw = body.querySelector(".tw") as HTMLElement, h0 = (tw.firstElementChild as HTMLElement).outerHTML; tw.insertAdjacentHTML("beforeend", old.filter((h) => h !== h0).join(""));
  ($("trWarnOk") as HTMLElement).onclick = close;
}

/* ---------- ordens ---------- */
/* gatilhos (TP/SL) abertos do ativo */
/* corretoras em que o pedido foi conferido no CCXT. Nas outras, muitas ignoram o preço do TP/SL ou do gatilho e a ordem sairia
   a mercado (ou valendo na hora): o app não envia. MEXC e XT ficam de fora até a ordem condicional própria delas ser conferida */
const TR_STOP = { inv: /^(binancecoinm|bybit|okx)$/, swap: /^(binance|binanceusdm|bybit|bybitid|okx|okxus|bitget|gate|htx|bingx|kucoin|kucoinfutures|aster|cryptocom|deribit|krakenfutures|blofin|btse|weex)$/, spot: /^(binance|binanceusdm|binanceus|bybit|bybiteu|bybitid|okx|okxus|myokx|kucoin|cryptocom|kraken|btse|bingx|revolutx)$/ };
const TR_TRIG = { inv: /^(binancecoinm|bybit|okx)$/, swap: /^(binance|binanceusdm|bybit|bybitid|okx|okxus|bitget|gate|htx|bingx|kucoin|kucoinfutures|aster|krakenfutures|blofin|btse|weex)$/, spot: /^(binance|binanceusdm|binanceus|bybit|bybiteu|bybitid|okx|okxus|myokx|bitget|htx|bingx|kucoin|aster|revolutx|coinbase)$/ };
const TR_TRIG_ANY = /^(bybit|bybiteu|bybitid|okx|okxus|myokx|bitget|blofin)$/;   /* aceitam o gatilho dos dois lados do preço; nas outras, a compra dispara subindo e a venda, caindo */
const trKind = (sym: string, ex: any): TrMk => (!/:/.test(sym) ? "spot" : trInvEx(ex) && trInvSym(sym) ? "inv" : "swap");
const trNoStop = (ex: any) => t("A {0} não recebe TP/SL pelo app neste mercado: ele sairia como ordem a mercado. Programe o TP/SL direto na corretora.", ex.name || ex.id);
/* stops e alvos abertos. OKX, Bitget e HTX guardam o TP/SL numa lista e as ordens com gatilho em outra */
async function trTrigOpen(ex: any, sym?: string): Promise<any[]> {
  const Q: any[] = /^bybit/.test(ex.id) ? [{}] : /okx/.test(ex.id) ? [{ trigger: true }, { trigger: true, ordType: "conditional" }] : ex.id === "bitget" && (!sym || /:/.test(sym)) ? [{ trigger: true }, { trigger: true, planType: "profit_loss" }]
    : ex.id === "htx" && (!sym || /:/.test(sym)) ? [{ trigger: true }, { stopLoss: true }, { takeProfit: true }] : [{ trigger: true }];
  const got = await Promise.all(Q.map((q) => ex.fetchOpenOrders(sym, undefined, undefined, q))), out = new Map<string, any>();
  got.forEach((L: any[], i) => (L || []).forEach((o) => { const pt = String((o.info && o.info.planType) || (Q[i].stopLoss ? "sl" : Q[i].takeProfit ? "tp" : "")), px = trOrdTrig(o);
    if (/^(loss_plan|pos_loss|sl)$/.test(pt)) Object.assign(o, { stopLossPrice: px, reduceOnly: true }); else if (/^(profit_plan|pos_profit|tp)$/.test(pt)) Object.assign(o, { takeProfitPrice: px, reduceOnly: true });
    if (Q[i].planType) o.tmQ = { planType: Q[i].planType };
    if (trOrdTrig(o)) out.set(String(o.id), o); }));
  return Array.from(out.values()); }
/* quanto já está programado naquele preço */
const trTrigSum = (ex: any, L: any[], sym: string, side: string, price: number) => L.reduce((a, o) => a + (o.symbol === sym && o.side === side && trSamePx(ex, sym, trOrdTrig(o), price) ? +o.amount || 0 : 0), 0);
/* p: {symbol, closeSide, size, targets:[{kind:"tp"|"sl", price, pct}]} — cada alvo vira uma ordem condicional "somente reduzir".
   Envia todos, o stop primeiro, e devolve os que falharam. g.base = quanto já havia naquele preço antes do envio. */
const trOkx = (ex: any) => /okx/.test(ex.id);   /* na OKX cada ordem diz a margem (cruzada/isolada); a errada abriria outra posição em vez de agir na atual */
async function trPlaceTpsl(ex: any, p: any): Promise<{ kind: string; price: number; pct: number; err: string; unsure: boolean; amb?: boolean }[]> {
  if (!TR_STOP[trKind(p.symbol, ex)].test(ex.id)) return p.targets.map((g: any) => Object.assign({}, g, { err: trNoStop(ex), unsure: false }));
  const bad: any[] = [], L = p.targets.slice().sort((a: any, b: any) => (a.kind === "sl" ? 0 : 1) - (b.kind === "sl" ? 0 : 1));
  for (const g of L){
    try {
      const amt = ex.amountToPrecision(p.symbol, g.q || p.size * (g.pct || 100) / 100); if (!(+amt > 0)) throw new Error(t("Quantidade abaixo do mínimo da corretora."));
      const prm: any = /:/.test(p.symbol) ? { reduceOnly: true } : {}; if (g.kind === "tp") prm.takeProfitPrice = +g.price; else prm.stopLossPrice = +g.price;
      if (p.hedged) prm.hedged = true;
      if (p.margin && trOkx(ex)) prm.marginMode = p.margin;
      if (ex.id === "bybit") prm.tpslMode = p.partial ? "Partial" : "Full";
      if (ex.id === "bitget") prm.planType = g.kind === "tp" ? "profit_plan" : "loss_plan";   /* só a quantidade pedida; sem isto valeria para a posição inteira */
      if (p.trig){ if (/^binance/.test(ex.id)) prm.workingType = p.trig === "mark" ? "MARK_PRICE" : "CONTRACT_PRICE"; else if (ex.id === "bybit") prm.triggerBy = p.trig === "mark" ? "MarkPrice" : "LastPrice"; }
      try { await ex.createOrder(p.symbol, "market", p.closeSide, +amt, undefined, prm); }
      catch (e) { if (!trUnsure(e)) throw e; await trWait(1500);
        /* sem resposta: só vale se o alvo aparece na corretora */
        const now = await trTrigOpen(ex, p.symbol).catch(() => [] as any[]), sum = trTrigSum(ex, now, p.symbol, p.closeSide, +g.price);
        if (g.base == null && sum > 0) throw Object.assign(new Error(t("sem confirmação: já havia um alvo neste preço")), { tmAmb: true });
        if (sum < (g.base || 0) + +amt * 0.999) throw Object.assign(new Error(trErr(e)), { tmUnsure: true }); }
    } catch (e) { bad.push(Object.assign({}, g, { err: trErr(e), unsure: !!(e as any).tmUnsure, amb: !!(e as any).tmAmb })); }
  }
  return bad;
}
function trSamePx(ex: any, sym: string, a: number, b: number): boolean { let r = b; try { r = +ex.priceToPrecision(sym, b); } catch (_) {} return Math.abs(a - r) <= Math.abs(r) * 1e-9 || Math.abs(a - b) <= Math.abs(b) * 1e-9; }
function trWarnTpsl(sym: string, bad: any[]): void {
  const sl = bad.some((x) => x.kind === "sl");
  trWarn(sl ? t("Atenção: posição sem stop") : t("O take profit não foi aceito"), [t("A ordem foi enviada em {0}, mas a corretora não confirmou:", trSymTxt(sym))]
    .concat(bad.map((x) => x.kind.toUpperCase() + " " + x.price + " — " + x.err), sl ? t("Abra a posição em Negociar e defina o stop agora, ou feche a posição.") : t("Defina o alvo de novo pela posição, em Negociar."))); }

/* ---------- TP/SL que esperam a ordem executar ----------
   Ficam gravados no aparelho, por conta: continuam valendo depois de recarregar o app ou trocar de conta. */
interface TrPend { k: string; w: string; acc: string; kind: TrMk; margin?: string; cid: string; id: string; now: boolean; at: number; next?: number; miss?: number; symbol: string; closeSide: string; size: number; targets: any[]; partial: boolean; hedged: boolean;
  got?: number[];   /* quanto cada alvo já cobre (sem ele = gravado por uma versão anterior) */
  seen?: number; since?: number;   /* executado na última recusa, e desde quando há parte sem stop */
  hit?: boolean; told?: boolean; small?: boolean;   /* já executou algo; avisos já dados */
  doubt?: any[];   /* enviados sem resposta até o fim: confere antes de mandar de novo */
  fail?: number; job?: { w: string; at?: number; end: boolean; filled: number; L: any[] } }   /* lote sendo enviado: gravado antes, para não repetir se o app fechar no meio */
const TR_PEND = "tm-tpsl-pend", TR_WIN = Math.random().toString(36).slice(2);
const trPendSent = new Map<string, number>();   /* quanto já foi contado em cada preço: o stop de uma ordem não vale para outra */
const trPendHold = new Set<string>();   /* sendo enviados agora por esta janela */
/* o que não coube no armazenamento: vale enquanto o app estiver aberto, para não repetir um stop já enviado */
const trPendMem = new Map<string, string>();
function trPendDisk(): TrPend[] { try { return JSON.parse(localStorage.getItem(TR_PEND) || "[]") || []; } catch (_) { return []; } }
function trPends(): TrPend[] { return trPendDisk().filter((x) => !trPendMem.has(x.k)).concat(Array.from(trPendMem.values(), (s) => JSON.parse(s))); }
function trPendPut(p: TrPend): boolean {
  if (trStore(TR_PEND, JSON.stringify(trPends().filter((x) => x.k !== p.k).concat(p)))){ trPendMem.clear(); return true; }
  trPendMem.set(p.k, JSON.stringify(p)); return false; }
function trPendDel(k: string): void { trPendMem.delete(k); trStore(TR_PEND, JSON.stringify(trPendDisk().filter((x) => x.k !== k))); }
let trPendBusy = false;
/* uma janela por vez cuida dos pendentes */
function trPendLead(): boolean { if (!trHeadNo) return !trHeadOff();
  try { const l = JSON.parse(localStorage.getItem(TR_PEND + "-lock") || "null"), now = Date.now();
  if (l && l.w !== TR_WIN && now - l.at < 45000) return false; trStore(TR_PEND + "-lock", JSON.stringify({ w: TR_WIN, at: now })); return true; } catch (_) { return true; } }
async function trPendTick(force = false): Promise<void> {
  if (!trPlat()) return; await trHeadReady();
  if (trPendBusy || !trPends().length) return; if (!trPendLead()){ trHeadWake(); return; } trPendBusy = true;
  try {
    for (const p of trPends()){
      if (trPendHold.has(p.k) || (p.w !== TR_WIN && Date.now() - p.at < 60000 && (!p.id || p.now)) || (!force && Date.now() < (p.next || 0))) continue;
      const acc = trAccs().find((a) => a.id === p.acc); if (!acc){ trPendDel(p.k); trWarn(t("Atenção: confira o stop"), [t("A conta da ordem em {0} não está mais neste aparelho, e o TP/SL dela não será enviado. Confira na corretora.", trSymTxt(p.symbol))]); continue; }
      if (!trPendLead()) return;
      const n = p.fail || 0; p.fail = 0;   /* zerado antes: o passo que dá certo grava o zero */
      try { await trPendStep(acc, p); if (n) p.told = false; }
      catch (_) { if (trHeadOff()) return; p.fail = n + 1; const say = !p.told && p.fail >= (p.hit || p.now ? 6 : 30); if (say) p.told = true; trPendPut(Object.assign(p, { next: Date.now() + 10000 }));
        if (say) trWarn(t("Atenção: confira o stop"), [t("Sem resposta da corretora para confirmar o TP/SL de {0}. O app continua tentando; confira na corretora.", trSymTxt(p.symbol))]); }
    }
  } finally { trPendBusy = false; }
}
async function trPendStep(acc: TrAcc, p: TrPend): Promise<void> {
  /* se outra janela assumiu, esta não grava mais nada: a cópia daqui é velha e faria o stop ser enviado de novo */
  const mine = (): void => { if (trHeadOff()) throw new Error("outra janela assumiu"); }, put = (x: TrPend): void => { mine(); trPendPut(x); }, del = (k: string): void => { mine(); trPendDel(k); };
  const ex = await trEx(acc, p.kind), later = (): void => { put(Object.assign(p, { next: Date.now() + 5000 })); };
  if (!p.id){
    const f = await trFindOrder(ex, p.symbol, p.cid);
    if (f.o){ p.id = String(f.o.id); put(p); }
    else { if (f.none && Date.now() - p.at > 120000 && (p.miss = (p.miss || 0) + 1) >= 3){ del(p.k); return; }
      if (Date.now() - p.at > 86400000){ del(p.k); trWarn(t("Atenção: confira o stop"), [t("Não foi possível confirmar a ordem em {0}. O TP/SL dela não foi enviado.", trSymTxt(p.symbol))]); return; }
      return later(); } }
  /* a posição pode ter sido fechada enquanto o app estava fechado: aí o stop ficaria solto na corretora */
  const held = async () => { if (p.kind === "spot" || !ex.has.fetchPositions) return true; const side = p.closeSide === "sell" ? "long" : "short";
    return (await ex.fetchPositions([p.symbol])).some((x: any) => x.symbol === p.symbol && (!x.side || x.side === side) && Math.abs(+x.contracts || 0) > 0); };
  const got = () => (p.got = p.got || p.targets.map(() => 0)), key = (g: any) => [p.acc, p.symbol, p.closeSide, +g.price].join("|"), claim = (g: any, q: number) => trPendSent.set(key(g), (trPendSent.get(key(g)) || 0) + q),
    add = (g: any) => { const G = got(); G[g.i] = trTidy(G[g.i] + g.q); claim(g, g.q); };
  /* sem posição em três consultas: o que executou já foi fechado e não precisa de stop. A ordem ainda aberta continua sendo cuidada */
  const gone = (L: any[], end: boolean) => { if ((p.miss = (p.miss || 0) + 1) < 3) return later(); p.miss = 0; p.job = undefined; p.since = undefined; if (end) return del(p.k); L.forEach(add); later(); };
  if (!p.job){
    const st = await trFetchOrder(ex, p.id, p.symbol), filled = Math.min(+st.filled || 0, p.size), end = st.status === "closed" || trGone(st);
    if (!filled){ if (end) del(p.k); else later(); return; }
    p.hit = true;
    const L = await trTrigOpen(ex, p.symbol).catch(() => null), sum = (g: any) => trTrigSum(ex, L || [], p.symbol, p.closeSide, +g.price);
    if (!L && (p.miss = (p.miss || 0) + 1) < 3) return later();   /* sem a lista não dá para saber o que já está lá; na terceira vez o stop vai assim mesmo */
    /* gravado por uma versão anterior, que só enviava depois da ordem terminar: o que já está naquele preço foi ela que enviou */
    if (!p.got && end) p.got = p.targets.map((g: any) => { const q = trTidy(Math.max(0, Math.min(sum(g) - (trPendSent.get(key(g)) || 0), filled * (g.pct || 100) / 100))); claim(g, q); return q; });
    if (p.doubt && L){ p.doubt.forEach((g) => { if (sum(g) >= (g.base || 0) + g.q * 0.999) add(g); }); p.doubt = undefined; }   /* sem resposta antes, mas chegou */
    const G = got(), todo: any[] = []; p.targets.forEach((g: any, i: number) => { const need = trTidy(filled * (g.pct || 100) / 100 - G[i]); let q = 0; try { q = +ex.amountToPrecision(p.symbol, need); } catch (_) {}
      if (q > 0 || (need > 0 && (!end || !G[i]))) todo.push({ ...g, i, q: q || need, low: !(q > 0), base: L ? sum(g) : undefined }); });   /* nada coberto e abaixo do mínimo: no fim, a recusa vira aviso */
    if (!todo.length){ p.since = undefined; if (end){ del(p.k); if (G.some((x) => x > 0)) toast(t("TP/SL"), t("Alvos enviados.")); } else later(); return; }
    let go = todo;
    if (!end){
      /* cada alvo por si: um TP pequeno não segura o stop. O que está abaixo do mínimo da corretora espera juntar; a parte menor que 10% da ordem espera
         até 30 s para não virar dezenas de stops. O valor mínimo só conta no spot: em futuros a ordem que só reduz costuma ser aceita */
      const lim = (ex.markets[p.symbol] || {}).limits || {}, minQ = (+(lim.amount && lim.amount.min) || 0) * trCs(ex, p.symbol), minV = p.kind === "spot" ? +(lim.cost && lim.cost.min) || 0 : 0, small = (g: any) => g.low || g.q < minQ || g.q * g.price < minV;
      p.since = p.since || Date.now(); const age = Date.now() - p.since;
      go = p.seen === filled ? [] : todo.filter((g) => !small(g) && (g.q >= p.size * (g.pct || 100) / 1000 || age >= 30000));
      const low = todo.filter((g) => g.kind === "sl" && !G[g.i] && small(g));
      if (!go.length && low.length && age > 120000 && !p.small){ p.small = true; put(p); trWarnTpsl(p.symbol, low.map((g) => ({ ...g, err: t("Quantidade abaixo do mínimo da corretora.") }))); }
      if (!go.length) return later(); }
    if (!(await held())) return gone(todo, end);
    p.miss = 0; p.job = { w: TR_WIN, at: Date.now(), end, filled, L: go }; put(p);
  } else {
    /* outra janela acabou de enviar e fechou: dá tempo de o stop aparecer na corretora */
    if (p.job.w !== TR_WIN && Date.now() - (p.job.at || 0) < 30000) return later();
    /* lote interrompido: só falta o que não aparece na corretora */
    if (!(await held())) return gone(p.job.L, p.now || p.job.end);
    const L = await trTrigOpen(ex, p.symbol), left: any[] = [], amb: any[] = [];
    for (const g of p.job.L){ const has = trTrigSum(ex, L, p.symbol, p.closeSide, +g.price); if (g.base == null && has > 0){ add(g); amb.push({ ...g, err: t("sem confirmação: já havia um alvo neste preço") }); } else if (has >= (g.base || 0) + g.q * 0.999) add(g); else left.push(g); }
    /* spot, depois de reabrir o app: o stop que não aparece pode já ter vendido; não há "somente reduzir", então só avisa */
    if (left.length && p.kind === "spot" && p.job.w !== TR_WIN) left.splice(0).forEach((g) => { add(g); amb.push({ ...g, err: t("não aparece na corretora; pode já ter executado") }); });
    p.job.L = left; p.job.at = Date.now(); put(p); if (amb.length) trWarnTpsl(p.symbol, amb);
  }
  if (trHeadOff()) return;   /* outra janela assumiu: ela confere o lote */
  const job = p.job as any, end = p.now || job.end, bad: any[] = await trPlaceTpsl(ex, { ...p, targets: job.L }), again = bad.filter((x) => x.unsure);
  job.L.forEach((g: any) => { const b = bad.find((x: any) => x.i === g.i); if (!b || b.amb) add(g); }); trData.ordForce = true;
  if (again.length && (p.miss = (p.miss || 0) + 1) < 3){ job.L = again.map(({ err, unsure, amb, ...g }: any) => g); const no = bad.filter((x) => !x.unsure); later(); if (no.length) trWarnTpsl(p.symbol, no); return; }
  p.job = undefined; p.miss = 0; p.seen = bad.some((x) => !x.amb) ? job.filled : undefined; if (!bad.length) p.since = undefined;
  p.doubt = again.length ? again.map(({ err, unsure, amb, ...g }: any) => g) : undefined;
  /* o que foi recusado continua sem cobertura: tenta de novo, junto, quando executar mais ou quando a ordem terminar */
  if (end){ del(p.k); if (!bad.length) toast(t("TP/SL"), t("Alvos enviados.")); } else put(p);
  if (bad.length) trWarnTpsl(p.symbol, bad);
}

/* por que a conta não pode sair agora: sem a chave, o robô não fecha a posição e o stop pendente não é enviado */
function trAccBusy(id: string): string {
  const b = planBots().find((x) => x.on && x.acc === id); if (b) return t("O bot {0} está ligado nesta conta. Pare o bot antes de remover.", b.name || t("Bot DCA"));
  if (botStopping.has(id)) return t("O bot ainda está sendo encerrado nesta conta. Espere terminar para remover.");
  const p = trPends().find((x) => x.acc === id); return p ? t("Uma ordem em {0} ainda espera para receber o TP/SL. Cancele a ordem ou espere o envio antes de remover.", trSymTxt(p.symbol)) : "";
}
/* ao sair da conta: o que continua funcionando neste aparelho */
function trAutoNote(): string {
  const L = planBots().some((b) => b.on) || trPends().length ? [t("Há bot ligado ou ordem esperando TP/SL neste aparelho. Com o app aberto, o stop continua agindo, mas o bot não começa outra operação até você entrar de novo.")] : [];
  if (trAccs().length) L.push(t("As contas de corretora continuam conectadas neste aparelho, e quem usar o app aqui pode operar com elas. Para tirar, remova cada uma em Negociar."));
  return L.join("\n\n"); }
let trSending = false;   /* um envio por vez: o segundo clique não vira outra ordem */
function trSendBusy(on: boolean): void { trSending = on; ["trBuy", "trSell", "trGo"].forEach((id) => { const b = $(id) as HTMLButtonElement | null; if (b) b.disabled = on; }); }
async function trSubmit(dir: "buy" | "sell"): Promise<void> {
  if (trSending) return; trSendBusy(true);
  try { await trSubmit0(dir); } finally { trSendBusy(false); }
}
async function trSubmit0(dir: "buy" | "sell"): Promise<void> {
  if (TR.side !== "close" && typeof planAllowOrders === "function" && !planAllowOrders()) return;   /* 0.54.1: Free vê saldo/posições; fechar continua liberado */
  const acc = trAcc(); if (!acc) return trAccounts();
  const kind: TrMk = TR.kind, fut = kind !== "spot", inv = kind === "inv";
  try {
    const ex = await trEx(acc, kind), cs = trChartSym(), m = cs ? trMarket(ex, cs.id, kind) : null; if (!m) throw new Error(t("Este ativo não existe nesta corretora ({0}).", trExName(acc)));
    if (trData.mkt && trData.mkt.symbol !== m.symbol) throw new Error(t("O ativo do gráfico mudou. Confira os dados e envie de novo."));
    const num = (id: string) => { const el = $(id) as HTMLInputElement | null; return el ? +String(el.value).replace(",", ".") : NaN; };
    const q = num("trQty"), price = num("trPrice"), trig = num("trTrig");
    if (!(q > 0)) throw new Error(t("Informe a quantidade."));
    let px = TR.type === "market" ? trData.price : price;
    if (TR.type !== "market" && !(price > 0)) throw new Error(t("Informe o preço."));
    if (TR.type === "cond" && !(trig > 0)) throw new Error(t("Informe o preço de gatilho."));
    /* valor em USDT vira quantidade pela cotação: sem uma cotação recente a ordem não sai */
    if (TR.type === "market" && (inv ? TR.unitInv === "coin" : TR.unit === "quote") && (!(px > 0) || Date.now() - trData.at > 10000 || trData.pxSym !== acc.ex + ":" + m.symbol)){
      let tk: any = null; try { tk = await ex.fetchTicker(m.symbol); } catch (_) {}
      px = tk ? +(tk.last || tk.close) : NaN; if (!(px > 0)) throw new Error(t("Sem cotação agora para converter {0} em quantidade. Tente de novo em instantes ou informe a quantidade em {1}.", inv ? m.base : m.quote, inv ? "USD" : m.base)); }
    let amount = inv ? trInvUsd(ex, m, q, px) : TR.unit === "quote" ? q / px : q;
    amount = +ex.amountToPrecision(m.symbol, amount);
    if (!(amount > 0)) throw new Error(inv ? t("Quantidade abaixo do mínimo: 1 contrato de {0} vale {1} USD.", trSymTxt(m.symbol), trCs(ex, m.symbol)) : t("Quantidade abaixo do mínimo da corretora."));
    const closing = fut && TR.side === "close";
    const prm: any = {};
    if (fut && (TR.ro || closing)) prm.reduceOnly = true;
    const hedged = !fut ? false : closing ? await trHedge(acc, ex, m.symbol).then((h) => (h == null ? !!trData.hedge : h), () => !!trData.hedge) : (trHedgeBad.delete(trHedgeKey(acc, m.symbol)), await trHedgeOpen(acc, ex, m.symbol));   /* envio manual: pergunta de novo mesmo logo após uma falha */
    const held = fut && prm.reduceOnly ? trData.pos.find((p: any) => p.symbol === m.symbol && p.side === (dir === "buy" ? "short" : "long")) : null;
    const margin = fut && trOkx(ex) ? (held && held.marginMode) || (TR.margin === "cross" ? "cross" : "isolated") : undefined; if (margin) prm.marginMode = margin;
    if (hedged) prm.hedged = true;   /* Hedge: o CCXT põe positionSide (Binance) / positionIdx (Bybit) */
    if (TR.type !== "market"){ if (TR.po) prm.postOnly = true; else if (!(TR.type === "cond" && /^(weex|revolutx)$/.test(ex.id))) prm.timeInForce = TR.tif; }   /* estas duas recusam validade em ordem com gatilho */
    if (TR.type === "cond") prm.triggerPrice = trig;
    /* na OKX a margem vai em cada ordem: ao fechar, vale a da posição */
    const targets = !closing && TR.tpsl ? trTargets() : [];
    if (targets.length && !TR_STOP[kind].test(ex.id)) throw new Error(trNoStop(ex));
    /* sem consultar a ordem o app não saberia quando ela executou, e o stop nunca sairia (BTSE) */
    if (targets.length && TR.type !== "market" && !ex.has.fetchOrder) throw new Error(t("Na {0}, envie esta ordem sem TP/SL e programe o TP/SL quando ela executar.", trExName(acc)));
    if (TR.type === "cond"){
      if (!TR_TRIG[kind].test(ex.id)) throw new Error(t("A {0} não recebe ordem condicional pelo app neste mercado. Programe-a direto na corretora.", trExName(acc)));
      /* depois do gatilho só na Bybit (futuros) e na Binance (spot) a ordem continua com o mesmo número: nas outras o app não saberia quando pôr o stop */
      if (targets.length && !(fut ? /^bybit/ : /^binance/).test(ex.id)) throw new Error(t("Na {0}, envie a ordem condicional sem TP/SL e programe o TP/SL quando ela executar.", trExName(acc)));
      const tk = await ex.fetchTicker(m.symbol), last = +(tk.last || tk.close); if (!(last > 0)) throw new Error(t("Sem cotação"));
      const up = trig > last; if (up !== (dir === "buy") && !TR_TRIG_ANY.test(ex.id)) throw new Error(t("Na {0}, o gatilho de compra precisa ficar acima do preço atual, e o de venda, abaixo.", trExName(acc)));
      if (fut && /^bybit/.test(ex.id)) prm.triggerDirection = up ? "ascending" : "descending"; }
    const sideTxt = fut ? (closing ? (dir === "buy" ? t("Fechar Short") : t("Fechar Long")) : (dir === "buy" ? t("Abrir Long") : t("Abrir Short"))) : (dir === "buy" ? t("Comprar") : t("Vender"));
    const lines = [sideTxt + " · " + trSymLong(m.symbol), t("Tipo: {0}", TR.type === "market" ? t("Mercado") : TR.type === "cond" ? t("Condicional (gatilho {0})", trig) : t("Limite")),
      inv ? t("Quantidade: {0} {1}", amount, "USD") + " (" + t("{0} contrato(s)", trTidy(amount / trCs(ex, m.symbol))) + ")" + (px ? " ≈ " + trNum(amount / px, m.base) + " " + m.base : "") : t("Quantidade: {0} {1}", amount, m.base) + (px ? " ≈ " + fmt(amount * px, 2) + " " + m.quote : ""), TR.type !== "market" ? t("Preço: {0}", price) : "",
      fut && !closing ? t("Margem {0} · {1}x", TR.margin === "cross" ? t("cruzada") : t("isolada"), TR.lev) : "",
      targets.length ? t("Alvos: {0}", targets.map((g: any) => g.kind.toUpperCase() + " " + g.price + (g.pct < 100 ? " (" + g.pct + "%)" : "")).join(", ")) : "",
      acc.demo ? t("Conta de teste") : t("CONTA REAL — {0}", trExName(acc)),
      targets.length && TR.type !== "market" ? t("O TP/SL é enviado quando a ordem executar, com o app aberto.") : ""].filter(Boolean);
    if (TR.confirm && !(await trConfirm(sideTxt, lines))) return;
    if (fut && !closing){
      /* OKX: margem e alavancagem vão juntas num pedido só; o setMarginMode sozinho é recusado pelo CCXT */
      if (margin) await ex.setLeverage(+TR.lev, m.symbol, { marginMode: margin, ...(margin === "isolated" && hedged ? { posSide: dir === "buy" ? "long" : "short" } : {}) });
      if (!margin && ex.has.setMarginMode) try { await ex.setMarginMode(TR.margin === "cross" ? "cross" : "isolated", m.symbol); } catch (e) { if (!/No need|not modified|110026|-4046|NotSupported/i.test(String(e && (e.name + e.message)))) throw e; }
      if (!margin && ex.has.setLeverage) try { await ex.setLeverage(+TR.lev, m.symbol); } catch (e) { if (!/not modified|110043|NotSupported/i.test(String(e && (e.name + e.message)))) throw e; }
    }
    const market = TR.type === "market", cid = trCid(ex);
    const pend: TrPend | null = targets.length ? { k: cid || "p" + Date.now().toString(36), w: TR_WIN, acc: acc.id, kind, margin, cid, id: "", now: market, at: Date.now(), symbol: m.symbol, closeSide: dir === "buy" ? "sell" : "buy", size: amount, targets, partial: TR.tpslMode === "part", hedged, got: targets.map(() => 0) } : null;
    if (pend){   /* gravado antes do envio: se o app fechar no meio, o stop não se perde. */
      if (!trPendPut(pend) || !trRoom()){ trPendDel(pend.k); throw new Error(trNoRoom()); }
      trPendHold.add(pend.k); }
    let o: any;
    try {
      let before: Promise<any[] | null> = Promise.resolve(null);
      try { const sent = trSend(ex, m.symbol, market ? "market" : "limit", dir, amount, market ? undefined : price, prm, cid);
        if (pend && market) before = trTrigOpen(ex, m.symbol).catch(() => null);   /* o que já estava programado, pedido junto com a entrada para não atrasar o stop */
        o = await sent; }
      catch (e) { if (pend && !(e as any).tmUnsure) trPendDel(pend.k); throw e; }
      toast(t("Ordem enviada"), sideTxt + " " + amount + " " + (inv ? "USD" : m.base));
      if (pend){ pend.id = String(o.id || ""); trPendPut(pend);
        if (market){ const near = await Promise.race([before, trWait(1000).then(() => null)]);
          pend.job = { w: TR_WIN, end: true, filled: amount, L: targets.map((g: any, i: number) => { let q = 0; try { q = +ex.amountToPrecision(m.symbol, amount * (g.pct || 100) / 100); } catch (_) {} return { ...g, i, q, base: near ? trTrigSum(ex, near, m.symbol, pend.closeSide, +g.price) : undefined }; }) }; trPendPut(pend);
          const bad = await trPlaceTpsl(ex, { ...pend, targets: pend.job.L }); trPendDel(pend.k); if (bad.length) trWarnTpsl(m.symbol, bad); } }
    } finally { if (pend) trPendHold.delete(pend.k); }
    if (o && o.id && TR.type !== "market"){ const ds = trDiffSt.get(acc.id + ":" + kind); if (ds) ds.seen.set(String(o.id), o); }
    else trNotify(acc, dir, Object.assign({}, o, { symbol: m.symbol, side: dir, amount }), o);
    (trData.ordForce = true, setTimeout)(trPoll, 600);
  } catch (e) {
    if (!(e as any).tmUnsure){ toast(t("Ordem não enviada"), trErr(e)); return; }
    trWarn(t("Ordem sem confirmação"), [trErr(e), t("Ela pode ter sido executada. Confira em Ordens e Posições antes de enviar de novo.")]); (trData.ordForce = true, setTimeout)(trPoll, 600);
  }
}
function trTargets(): any[] {
  const out: any[] = [];
  document.querySelectorAll("#trTpslRows .tgt").forEach((r: Element) => {
    const k = (r as HTMLElement).dataset.k, p = +String((r.querySelector(".tp-p") as HTMLInputElement).value).replace(",", "."), pc = +((r.querySelector(".tp-q") as HTMLInputElement) || { value: "100" }).value || 100;
    if (p > 0) out.push({ kind: k, price: p, pct: TR.tpslMode === "part" ? Math.max(1, Math.min(100, pc)) : 100 });
  });
  return out;
}
/* ask = false: sem a opção "Não pedir confirmação de novo", que vale para as ordens */
function trConfirm(title: string, lines: string[], ask = true): Promise<boolean> {
  return new Promise((ok) => {
    const { body, close } = railModal("trCfm", title, "min(420px, 96vw)");
    body.innerHTML = lines.map((l) => "<p style=\"margin:4px 0\">" + escH(l) + "</p>").join("") +
      (ask ? ui.check(t("Não pedir confirmação de novo"), { id: "trCfmAsk" }) : "") +
      '<div class="btns">' + ui.btn(t("Cancelar"), { id: "trCfmNo", kind: "quiet" }) + ui.btn(t("Confirmar"), { id: "trCfmOk", kind: "main" }) + "</div>";
    let done = false; const fin = (v: boolean) => { if (done) return; done = true; if (v && ask && ($("trCfmAsk") as HTMLInputElement).checked){ TR.confirm = false; trUiSave(); } close(); ok(v); };
    ($("trCfmOk") as HTMLElement).onclick = () => fin(true); ($("trCfmNo") as HTMLElement).onclick = () => fin(false);
    const mo = new MutationObserver(() => { if (!$("trCfm")){ mo.disconnect(); fin(false); } }); mo.observe(document.body, { childList: true });
  });
}
async function trClosePos(p: any): Promise<void> {
  if (trSending) return; trSendBusy(true);
  try { await trClosePos0(p); } finally { trSendBusy(false); }
}
async function trClosePos0(p: any): Promise<void> {
  const acc = trAcc(); if (!acc) return;
  if (TR.confirm && !(await trConfirm(t("Fechar posição"), [trSymLong(p.symbol) + " " + (p.side === "long" ? "Long" : "Short") + " " + p.contracts + (p.tmInv ? " USD" : ""), t("A mercado, somente reduzir.")]))) return;
  try { const ex = await trEx(acc, p.tmInv ? "inv" : "swap"); await trSend(ex, p.symbol, "market", p.side === "long" ? "sell" : "buy", Math.abs(+p.contracts), undefined, { reduceOnly: true, ...(trPosHedged(p) ? { hedged: true } : {}), ...(p.marginMode && trOkx(ex) ? { marginMode: p.marginMode } : {}) }, trCid(ex)); (trData.ordForce = true, setTimeout)(trPoll, 600); }
  catch (e) { if ((e as any).tmUnsure) trWarn(t("Ordem sem confirmação"), [trErr(e), t("Ela pode ter sido executada. Confira em Ordens e Posições antes de enviar de novo.")]); else toast(t("Não foi possível fechar"), trErr(e)); }
}
async function trCancel(o: any): Promise<void> {
  const acc = trAcc(); if (!acc) return;
  try { const ex = await trEx(acc, TR.kind); await ex.cancelOrder(o.id, o.symbol, o.tmTrig || trOrdTrig(o) ? { stop: true, trigger: true, ...o.tmQ } : {}); (trData.ordForce = true, setTimeout)(trPoll, 400); }
  catch (e) { toast(t("Não foi possível cancelar"), trErr(e)); }
}
/* TP/SL numa posição aberta: inteira (um alvo de cada) ou parciais (vários, cada um com sua %), como na Bybit.
   0.46.4: a janela já vem com os TP/SL que estão programados (preço e %), para ajustar ou cancelar; mostra o PNL
   estimado de cada alvo e deixa escolher o gatilho (último preço ou preço de marca). Ao confirmar: alvo apagado → ordem
   cancelada; alvo alterado → cancela e recria; alvo novo → cria. */
/* 0.46.7: conta em modo hedge (long e short ao mesmo tempo) — a Binance recusa "somente reduzir" e exige o lado da posição.
   Vale o que a própria posição diz (hedged / positionSide LONG|SHORT), não só a leitura geral do modo da conta. */
function trPosHedged(p: any): boolean { const ps = String(p && p.info && p.info.positionSide || "").toUpperCase();
  return !!(p && p.hedged) || ps === "LONG" || ps === "SHORT" || (!ps && !!trData.hedge); }
function trPosOrders(p: any): any[] { const closeSide = p.side === "long" ? "sell" : "buy";
  return trData.ord.filter((o: any) => o.symbol === p.symbol && o.side === closeSide && trOrdTrig(o) && (trOrdClose(o) || String(o.info && o.info.positionSide || "").toUpperCase() === String(p.side).toUpperCase())); }
function trTpslDlg(p: any): void {
  const { body, close } = railModal("trTpsl", t("TP/SL — {0}", trSymTxt(p.symbol) + " " + (p.side === "long" ? "Long" : "Short")), "min(500px, 96vw)");
  const size = Math.abs(+p.contracts || 0), entry = +p.entryPrice || 0, d = decFor(entry || +p.markPrice || 1), im = +p.initialMargin || +p.collateral || 0, dir = p.side === "long" ? 1 : -1;
  const old = trPosOrders(p).map((o: any) => { const k = /Take Profit/.test(trOrdKind(o)) ? "tp" : "sl", whole = !(+o.amount > 0) || (size && +o.amount >= size * 0.999);
    return { o, k, price: trOrdTrig(o), pct: whole ? 100 : Math.max(1, Math.round(+o.amount / size * 100)) }; });
  let mode = old.length > 2 || old.some((x) => x.pct < 100) || old.filter((x) => x.k === "tp").length > 1 || old.filter((x) => x.k === "sl").length > 1 ? "part" : "full";
  let trig = /MARK/.test(String(old[0] && old[0].o.info && (old[0].o.info.workingType || old[0].o.info.triggerBy) || "").toUpperCase()) ? "mark" : "last";
  const draw = () => {
    body.innerHTML = ui.seg([["full", t("Posição inteira")], ["part", t("Parcial")]], mode, { id: "tsMode", key: "m" }) +
      '<p class="note">' + escH(t("Entrada {0} · marca {1} · tamanho {2}", fmt(entry, d), fmt(+p.markPrice, d), p.tmInv ? trQtyTxt(size) + " USD" : fmt(size, size >= 100 ? 1 : 4).replace(/[.,]?0+$/, ""))) + "</p>" +
      '<div class="ts-trig"><span>' + escH(t("Gatilho")) + '</span>' + ui.seg([["last", t("Último preço")], ["mark", t("Preço de marca")]], trig, { id: "tsTrig", key: "t" }) + "</div>" +
      '<div id="tsRows"></div>' + (mode === "part" ? '<div class="u-row">' + ui.btn("TP", { id: "tsAddTp", sm: true, icon: "plus" }) + ui.btn("SL", { id: "tsAddSl", sm: true, icon: "plus" }) + "</div>" : "") +
      (old.length ? '<p class="note">' + escH(t("Os alvos já programados aparecem preenchidos: altere o preço ou a % para ajustar, ou apague para cancelar.")) + "</p>" : "") +
      '<div class="btns">' + ui.btn(t("Cancelar"), { id: "tsNo", kind: "quiet" }) + ui.btn(t("Confirmar"), { id: "tsOk", kind: "main" }) + "</div>";
    const rows = $("tsRows") as HTMLElement;
    const est = (r: HTMLElement) => { const pr = +String((r.querySelector(".tp-p") as HTMLInputElement).value).replace(",", "."), q = r.querySelector(".tp-q") as HTMLInputElement, e = r.querySelector(".ts-est") as HTMLElement;
      const pc = mode === "part" && q ? Math.max(1, Math.min(100, +q.value || 100)) : 100;
      if (!(pr > 0) || !entry || !size){ e.textContent = ""; return; }
      const pnl = p.tmInv ? trInvPnl(size * pc / 100, entry, pr, dir) : (pr - entry) * size * pc / 100 * dir, roi = im ? pnl / (im * pc / 100) * 100 : NaN;
      e.className = "ts-est " + (pnl >= 0 ? "up" : "dn"); e.textContent = "≈ " + (pnl >= 0 ? "+" : "") + (p.tmInv ? trNum(pnl, p.settle) + " " + p.settle : fmt(pnl, 2) + " USDT") + (isFinite(roi) ? " (" + (roi >= 0 ? "+" : "") + fmt(roi, 2) + "%)" : ""); };
    const add = (k: string, pre?: any) => { const r = document.createElement("div"); r.className = "tgt"; r.dataset.k = k; if (pre) r.dataset.oid = pre.o.id;
      r.innerHTML = '<span class="tk ' + k + '">' + k.toUpperCase() + '</span>' + ui.input({ cls: "p", ph: t("Preço de gatilho"), attrs: { class: "tp-p", inputmode: "decimal", "aria-label": t("Preço de gatilho") } }) +
        (mode === "part" ? ui.input({ cls: "q", type: "number", value: pre ? pre.pct : 50, unit: "%", attrs: { class: "tp-q", min: 1, max: 100, "aria-label": "%" } }) : "") +
        ui.icon(pre ? "trash" : "x", pre ? t("Cancelar este alvo") : t("Remover"), { sm: true, cls: "x" }) + '<span class="ts-est"></span>';
      const pi = r.querySelector(".tp-p") as HTMLInputElement; if (pre) pi.value = String(pre.price);
      r.querySelectorAll("input").forEach((i) => ((i as HTMLInputElement).oninput = () => est(r)));
      (r.querySelector(".x") as HTMLElement).onclick = () => { if (mode === "part" && !pre) r.remove(); else { pi.value = ""; est(r); } };
      rows.appendChild(r); est(r); };
    if (mode === "full"){ ["tp", "sl"].forEach((k) => { const pre = old.find((x) => x.k === k); add(k, pre); }); }
    else { old.forEach((x) => add(x.k, x)); if (!old.some((x) => x.k === "tp")) add("tp"); if (!old.some((x) => x.k === "sl")) add("sl"); }
    body.querySelectorAll("#tsMode button").forEach((b) => ((b as HTMLElement).onclick = () => { mode = (b as HTMLElement).dataset.m; draw(); }));
    body.querySelectorAll("#tsTrig button").forEach((b) => ((b as HTMLElement).onclick = () => { trig = (b as HTMLElement).dataset.t; ui.segSet($("tsTrig"), b); }));
    if ($("tsAddTp")) ($("tsAddTp") as HTMLElement).onclick = () => add("tp");
    if ($("tsAddSl")) ($("tsAddSl") as HTMLElement).onclick = () => add("sl");
    ($("tsNo") as HTMLElement).onclick = close;
    ($("tsOk") as HTMLElement).onclick = async () => {
      const want: any[] = [], keep = new Set<string>();
      rows.querySelectorAll(".tgt").forEach((r0) => { const r = r0 as HTMLElement, pr = +String((r.querySelector(".tp-p") as HTMLInputElement).value).replace(",", "."), q = r.querySelector(".tp-q") as HTMLInputElement;
        const pc = mode === "part" ? Math.max(1, Math.min(100, +(q && q.value) || 100)) : 100, prev = r.dataset.oid ? old.find((x) => x.o.id === r.dataset.oid) : null;
        if (!(pr > 0)) return;
        if (prev && Math.abs(prev.price - pr) < 1e-12 && prev.pct === pc){ keep.add(prev.o.id); return; }
        want.push({ kind: r.dataset.k, price: pr, pct: pc }); });
      const drop = old.filter((x) => !keep.has(x.o.id));
      if (!want.length && !drop.length){ close(); return; }
      const acc = trAcc(); if (!acc) return; const okBtn = $("tsOk") as HTMLButtonElement; okBtn.disabled = true;
      try { const ex = await trEx(acc, p.tmInv ? "inv" : "swap");
        if (want.length && !TR_STOP[trKind(p.symbol, ex)].test(ex.id)) throw new Error(trNoStop(ex));
        const had = want.length ? await trTrigOpen(ex, p.symbol).catch(() => null) : null, cs = p.side === "long" ? "sell" : "buy";
        if (had) want.forEach((g) => { g.base = trTrigSum(ex, had, p.symbol, cs, g.price); });
        /* os novos entram antes de os antigos saírem: se a corretora recusar um novo, o antigo do mesmo tipo continua valendo */
        const bad = !want.length ? [] : await trPlaceTpsl(ex, { symbol: p.symbol, closeSide: cs, size, targets: want, partial: mode === "part", hedged: trPosHedged(p), side: p.side, trig, margin: p.marginMode });
        const now = ex.id === "bybit" && want.length ? await trTrigOpen(ex, p.symbol).catch(() => null) : null, left: string[] = [];   /* na Bybit o alvo novo pode ficar com o número do antigo */
        for (const x of drop){ if (bad.some((g) => g.kind === x.k)) continue;
          const re = now && now.find((o) => o.id === x.o.id); if (re && !trSamePx(ex, p.symbol, trOrdTrig(re), x.price)) continue;
          try { await ex.cancelOrder(x.o.id, x.o.symbol, x.o.tmTrig || trOrdTrig(x.o) ? { stop: true, trigger: true, ...x.o.tmQ } : {}); } catch (e) { if ((e as any).name !== "OrderNotFound") left.push(x.k.toUpperCase() + " " + x.price + " — " + trErr(e)); } }
        if (bad.length && bad.length === want.length) throw new Error(bad.map((g) => g.kind.toUpperCase() + " " + g.price + ": " + g.err).join(" · ") + (drop.some((x) => bad.some((g) => g.kind === x.k)) ? ". " + t("O alvo antigo continua valendo.") : ""));
        close(); (trData.ordForce = true, setTimeout)(trPoll, 600);
        if (bad.length || left.length) trWarn(t("TP/SL: confira os alvos"), bad.map((g) => t("Não aceito: {0}", g.kind.toUpperCase() + " " + g.price + " — " + g.err)).concat(left.map((x) => t("O antigo não foi cancelado: {0}", x)), t("Confira os alvos em Ordens abertas.")));
        else toast(t("TP/SL"), want.length ? t("Alvos enviados.") : t("Alvos cancelados.")); }
      catch (e) { okBtn.disabled = false; const er = trErr(e); toast(t("TP/SL não enviado"), er); (trData.ordForce = true, setTimeout)(trPoll, 600);
        /* 0.46.7: o erro também aparece dentro da janela (no celular o aviso ficava atrás dela) */
        let eb = body.querySelector(".ts-err") as HTMLElement; if (!eb){ eb = document.createElement("p"); eb.className = "ts-err"; body.insertBefore(eb, body.querySelector(".btns")); } eb.textContent = t("TP/SL não enviado") + ": " + er; }
    };
  };
  draw();
}

/* ---------- contas: conectar, testar, remover ---------- */
/* 0.46.8: mostra o que a Binance diz da chave — permissões, IP,
   validade da permissão de operar — e testa uma ordem de futuros sem enviar (endpoint de teste da Binance; nada é executado). */
async function trKeyCheck(acc: TrAcc): Promise<void> {
  const { body } = railModal("trKeyChk", t("Permissões da chave — {0}", acc.label || trExName(acc)), "min(460px, 96vw)");
  body.innerHTML = '<p class="note">' + escH(t("Consultando a corretora…")) + "</p>";
  const row = (k: string, v: string, cls = "") => '<div class="kv"><span>' + escH(k) + '</span><b class="' + cls + '">' + v + "</b></div>";
  const yn = (x: any, bad = false) => x ? '<span class="' + (bad ? "dn" : "up") + '">' + escH(t("Sim")) + "</span>" : '<span class="' + (bad ? "up" : "dn") + '">' + escH(t("Não")) + "</span>";
  let html = "", r: any = null, futOk: string = "";
  try { const ex = await trEx(acc, "swap"); const sp = await trEx(acc, "spot").catch(() => ex);
    try { r = await (sp.sapiGetAccountApiRestrictions ? sp.sapiGetAccountApiRestrictions() : ex.sapiGetAccountApiRestrictions()); } catch (e) { html += '<p class="ts-err">' + escH(t("Não foi possível ler as permissões: {0}", trErr(e))) + "</p>"; }
    try { await ex.fapiPrivatePostOrderTest({ symbol: "BTCUSDT", side: "BUY", type: "LIMIT", timeInForce: "GTC", quantity: "0.002", price: "20000", positionSide: trData.hedge ? "LONG" : "BOTH" }); futOk = "ok"; }
    catch (e) { const m = String((e && (e as any).message) || e); futOk = /-2015|-2014|-1022|permission|API-key/i.test(m) ? "auth:" + trErr(e).split(" — ")[0] : "ok"; }
  } catch (e) { html += '<p class="ts-err">' + escH(trErr(e)) + "</p>"; }
  if (r){ const exp = +r.tradingAuthorityExpirationTime || 0;
    html += '<div class="tr-keychk">' + row(t("Leitura"), yn(r.enableReading)) + row(t("Futuros (operar)"), yn(r.enableFutures)) + row(t("Spot e margem (operar)"), yn(r.enableSpotAndMarginTrading)) +
      row(t("Saques"), yn(r.enableWithdrawals, true)) + row(t("Restrição de IP"), r.ipRestrict ? escH(t("Sim")) : escH(t("Não (irrestrito)"))) +
      (exp ? row(t("Permissão de operar vale até"), escH(new Date(exp).toLocaleString()), exp < Date.now() ? "dn" : "") : "") +
      (r.createTime ? row(t("Chave criada em"), escH(new Date(+r.createTime).toLocaleDateString())) : "") + "</div>"; }
  html += '<div class="tr-keychk">' + row(t("Teste de ordem de futuros (não executa)"), futOk === "ok" ? '<span class="up">' + escH(t("Aceita")) + "</span>" : futOk ? '<span class="dn">' + escH(t("Recusada")) + "</span>" : "—") + "</div>";
  const tips: string[] = [];
  if (r && r.enableWithdrawals) tips.push(t("Esta chave pode SACAR. Desmarque \"Habilitar saques\" na Binance — o app não precisa disso."));
  if (r && !r.enableFutures) tips.push(t("A permissão de Futuros está desligada nesta chave. Na Binance: Gestão de API › Editar restrições › Habilitar Futuros. Se a opção não puder ser marcada, a chave foi criada antes da conta de Futuros (ou há Portfolio Margin): crie uma chave nova."));
  if (r && +r.tradingAuthorityExpirationTime && +r.tradingAuthorityExpirationTime < Date.now()) tips.push(t("A permissão de operar desta chave expirou (a Binance limita chaves sem restrição de IP). Renove/edite a chave na Binance ou crie uma nova."));
  if (r && r.enableFutures && futOk.startsWith("auth")) tips.push(t("A chave diz ter Futuros, mas a corretora recusou o teste de ordem: {0}. Edite e salve de novo as restrições da chave na Binance, ou crie uma chave nova.", futOk.slice(5)));
  if (futOk === "ok") tips.push(t("A chave pode operar futuros. Se uma ordem ainda for recusada, mande o texto do erro."));
  body.innerHTML = html + (tips.length ? '<ul class="tr-tips">' + tips.map((x) => "<li>" + escH(x) + "</li>").join("") + "</ul>" : "");
}
/* 0.54.0: contas conectadas num botão próprio; um só botão para outros aparelhos (explicação no tooltip) */
function trAccMgr(onChange: () => void): void {
  const { body } = railModal("trAccMgr", t("Gerenciar contas"), "min(480px, 96vw)");
  const accName = (id: string) => { const a = trAccs().find((x) => x.id === id); return a ? (a.label ? a.label + " · " : "") + trExName(a) + (a.demo ? " · " + t("conta de teste") : "") : ""; };
  const draw = () => {
    const L = trAccs();
    body.innerHTML = L.length ? '<div class="tr-accs">' + L.map((a) => '<div class="tr-acc"><div class="tr-acc-n"><b>' + escH(a.label || trExName(a)) + "</b><span>" + escH(trExName(a) + (a.demo ? " · " + t("conta de teste") : "")) + "</span></div>" + (a.ex === "binance" ? ui.icon("shield-check", t("Verificar permissões da chave"), { data: { chk: a.id } }) : "") + ui.icon("trash", t("Remover"), { data: { del: a.id } }) + "</div>").join("") + "</div>"
      : ui.empty("wallet", t("Nenhuma conta conectada neste aparelho."), t("Conecte a carteira de uma corretora de cripto para operar dentro do app."));
    body.querySelectorAll("[data-del]").forEach((b) => ((b as HTMLElement).onclick = async () => {
      const id = (b as HTMLElement).dataset.del, busy = async () => { const why = await trHeadDo("busy", id); if (why) trWarn(t("Conta não removida"), [why]); return !!why; };
      if (await busy() || !(await trConfirm(t("Remover conta"), [accName(id), t("A chave é apagada deste aparelho. As ordens e posições abertas continuam na corretora, e o app deixa de acompanhá-las.")], false)) || await busy()) return;
      let gone = false; try { gone = await trVaultDel("ex:" + id); } catch (_) {}
      if (!gone){ toast(t("Conta não removida"), t("Não foi possível apagar a chave do cofre deste aparelho. Tente de novo.")); return; }   /* sem isso a chave ficaria guardada sem aparecer em lugar nenhum */
      ["swap", "inv", "spot"].forEach((k) => trInst.delete(id + ":" + k));
      trAccsSave(trAccs().filter((a) => a.id !== id)); if (TR.acc === id){ TR.acc = ""; trUiSave(); } draw(); onChange(); trRender(); trLinesSync(); }));
    body.querySelectorAll("[data-chk]").forEach((b) => ((b as HTMLElement).onclick = () => { const a = trAccs().find((x) => x.id === (b as HTMLElement).dataset.chk); if (a) trKeyCheck(a); }));
  };
  draw();
}
function trPairPick(): void {
  const { body, close } = railModal("trPairPick", t("Conectar conta com outros aparelhos"), "min(440px, 96vw)");
  const n = trAccs().length;
  body.innerHTML = '<p class="note" style="margin-top:0">' + escH(t("Passe as contas para outro aparelho seu sem digitar as chaves de novo: com os dois aparelhos abertos e na mesma conta TradingMiu, um mostra um código e o outro digita. As chaves vão cifradas de um aparelho para o outro; o servidor só repassa e não consegue lê-las.")) + "</p>" +
    ui.choice("download-simple", t("Receber contas neste aparelho"), t("Este aparelho mostra um código para digitar no outro."), { id: "tpIn" }) +
    ui.choice("upload-simple", t("Enviar contas deste aparelho"), n ? t("{0} conta(s) de corretora neste aparelho.", n) : t("Nenhuma conta conectada neste aparelho."), { id: "tpOut", off: !n });
  ($("tpIn") as HTMLElement).onclick = () => { close(); trPairIn(); };
  ($("tpOut") as HTMLElement).onclick = () => { if (!n) return; close(); trPairOut(); };
}
function trAccounts(): void {
  const { body, close } = railModal("trAccDlg", t("Contas de corretora"), "min(520px, 96vw)");
  const PAIR_TIP = t("Passe as contas para outro aparelho seu sem digitar as chaves de novo: com os dois aparelhos abertos e na mesma conta TradingMiu, um mostra um código e o outro digita. As chaves vão cifradas de um aparelho para o outro; o servidor só repassa e não consegue lê-las.");
  const MGR = () => t("Gerenciar contas") + " (" + trAccs().length + ")";
  const draw = () => {
    body.innerHTML = (trPlat() ? "" : '<p class="note" style="color:var(--down)">' + escH(t("O trade só funciona no app instalado (Windows ou Android).")) + "</p>") +
      '<div class="u-row">' + ui.btn(MGR(), { id: "taMgr", icon: "wallet" }) + ui.btn(t("Conectar conta com outros aparelhos"), { id: "taPair", icon: "devices", title: PAIR_TIP }) + "</div>" +
      ui.sec(t("Conectar conta")) +
      ui.field(t("Corretora"), ui.input({ id: "taFind", ph: t("Buscar corretora…"), icon: "magnifying-glass", attrs: { autocomplete: "off" } })) + '<div id="taEx" class="tr-exlist scroll" role="listbox" tabindex="0"></div>' +
      ui.field(t("Nome (opcional)"), ui.input({ id: "taLbl", attrs: { maxlength: 40 } })) +
      '<div id="taCreds"></div>' +
      '<div id="taDemoL">' + ui.check(t("Conta de teste (demo/testnet da corretora)"), { id: "taDemo" }) + "</div>" +
      ui.note(t("Crie a chave SEM permissão de saque. A chave fica criptografada só neste aparelho; o servidor do TradingMiu nunca a recebe.")) +
      '<p class="note" id="taMsg"></p><div class="btns">' + ui.btn(t("Testar e conectar"), { id: "taSave", kind: "main", icon: "plugs-connected" }) + "</div>";
    ($("taMgr") as HTMLElement).onclick = () => trAccMgr(() => { const e = $("taMgr"); if (e) e.querySelector("span").textContent = MGR(); });
    ($("taPair") as HTMLElement).onclick = () => { close(); trPairPick(); };
    /* 0.46.0: todas as corretoras do CCXT — lista com busca; campos de acesso conforme cada corretora pede */
    const box = $("taEx") as HTMLElement, find = $("taFind") as HTMLInputElement, credBox = $("taCreds") as HTMLElement, msg0 = $("taMsg") as HTMLElement;
    let names: [string, string][] = [], cur = "", curName = "";
    const pick = (id: string, scroll = false) => { cur = id; const hit = names.find((x) => x[0] === id); curName = hit ? hit[1] : id;
      box.querySelectorAll(".tr-ex").forEach((o) => { const on = (o as HTMLElement).dataset.id === id; o.classList.toggle("on", on); o.setAttribute("aria-selected", String(on)); if (on && scroll) (o as HTMLElement).scrollIntoView({ block: "nearest" }); });
      creds(); };
    const fill = () => { const q = find.value.trim().toLowerCase();
      const vis = names.filter(([id, n]) => !q || id.includes(q) || n.toLowerCase().includes(q));
      box.innerHTML = vis.map(([id, n]) => '<div class="tr-ex" role="option" data-id="' + escH(id) + '">' + escH(n) + "</div>").join("") || '<p class="note" style="margin:8px">' + escH(t("Nada encontrado")) + "</p>";
      pick(vis.some((x) => x[0] === cur) ? cur : vis.length ? vis[0][0] : "", true); };
    box.onclick = (e) => { const o = (e.target as HTMLElement).closest(".tr-ex") as HTMLElement | null; if (o) pick(o.dataset.id || ""); };
    box.onkeydown = (e) => { const ids = Array.from(box.querySelectorAll(".tr-ex")).map((o) => (o as HTMLElement).dataset.id || ""); const i = ids.indexOf(cur);
      if (e.key === "ArrowDown" && i < ids.length - 1){ e.preventDefault(); pick(ids[i + 1], true); } else if (e.key === "ArrowUp" && i > 0){ e.preventDefault(); pick(ids[i - 1], true); } };
    const creds = () => { const L2 = window.TmCcxt, C = L2 && cur && L2[cur]; if (!C){ credBox.innerHTML = ""; return; }
      let rq: any = {}, demo = false; try { const x = new C(); rq = x.requiredCredentials || {}; demo = trHasDemo(x); } catch (_) {}
      const keys = Object.keys(TR_CRED).filter((k) => rq[k]); if (!keys.length) keys.push("apiKey", "secret");
      credBox.innerHTML = keys.map((k) => ui.field(TR_CRED[k], ui.input({ type: /^(apiKey|uid|walletAddress|login)$/.test(k) ? "text" : "password", data: { cred: k }, attrs: { autocomplete: "off", spellcheck: "false" } }))).join("") +
        (rq.privateKey ? '<p class="note" style="color:#ffb74d">' + escH(t("Esta corretora usa chave privada de carteira. Prefira uma chave de API/agente sem permissão de saque, se a corretora oferecer.")) + "</p>" : "");
      ($("taDemoL") as HTMLElement).style.display = demo ? "" : "none"; if (!demo) ($("taDemo") as HTMLInputElement).checked = false; };
    find.oninput = fill;
    msg0.textContent = t("Carregando a lista de corretoras…");
    trLoadLib().then((L2: any) => { names = Object.keys(L2).filter((id) => id !== "binanceusdm" && id !== "binancecoinm").map((id) => { let n = id; try { n = new L2[id]().name || id; } catch (_) {} return [id, n] as [string, string]; })
      .sort((a, b) => a[1].localeCompare(b[1])); msg0.textContent = ""; if (names.some((x) => x[0] === "binance")) cur = "binance"; fill(); },
      (e: any) => { msg0.textContent = trErr(e); });
    ($("taSave") as HTMLElement).onclick = async () => {
      const msg = $("taMsg") as HTMLElement, cr: any = {};
      credBox.querySelectorAll("[data-cred]").forEach((i) => { const v = (i as HTMLInputElement).value.trim(); if (v) cr[(i as HTMLElement).dataset.cred] = v; });
      if (!trPlat()){ msg.textContent = t("O trade só funciona no app instalado (Windows ou Android)."); return; }
      if (!cur){ msg.textContent = t("Escolha a corretora."); return; }
      const miss = Array.from(credBox.querySelectorAll("[data-cred]")).filter((i) => !(i as HTMLInputElement).value.trim());
      if (miss.length){ msg.textContent = t("Preencha: {0}", miss.map((i) => TR_CRED[(i as HTMLElement).dataset.cred]).join(", ")); return; }
      const exName = curName || cur;
      const acc: TrAcc = { id: "a" + Date.now().toString(36), ex: cur, name: exName, label: ($("taLbl") as HTMLInputElement).value.trim(), demo: ($("taDemo") as HTMLInputElement).checked, at: Date.now() };
      msg.textContent = t("Testando a conexão…");
      try {
        let probe: any; try { probe = new (window.TmCcxt[acc.ex])(); } catch (_) {}
        const kind0 = acc.ex === "binance" || (probe && probe.has && probe.has.swap) ? "swap" : "spot";
        const ex = await trEx(acc, kind0 as any, cr); await ex.fetchBalance();
        if (!(await trVaultSet("ex:" + acc.id, JSON.stringify(cr)))) throw new Error(t("Não foi possível guardar a chave no cofre do aparelho."));
        if (kind0 === "spot"){ TR.kind = "spot"; TR.side = "buy"; }
        const L = trAccs(); L.push(acc); if (!trAccsSave(L)){ try { await trVaultDel("ex:" + acc.id); } catch (_) {} throw new Error(t("Armazenamento do app cheio")); } TR.acc = acc.id; trUiSave(); trSwitch();
        toast(t("Conta conectada"), (acc.label || trExName(acc)) + (acc.demo ? " · " + t("teste") : "")); close(); trRender(); trPoll(); trLoop();
      } catch (e) { msg.textContent = t("Falhou: {0}", trErr(e)); }
    };
  };
  draw();
}

/* ---------- sincronizar contas entre aparelhos (pareamento por código, cifra de ponta a ponta) ---------- */
const trB64 = (u: Uint8Array) => { let x = ""; u.forEach((c) => { x += String.fromCharCode(c); }); return btoa(x); };
const trUnb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function trEcdh(): Promise<CryptoKeyPair> { return crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey"]) as Promise<CryptoKeyPair>; }
async function trPub(kp: CryptoKeyPair): Promise<string> { return trB64(new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey))); }
async function trShared(priv: CryptoKey, pub: string): Promise<CryptoKey> {
  const pk = await crypto.subtle.importKey("raw", trUnb64(pub), { name: "ECDH", namedCurve: "P-256" }, false, []);
  return crypto.subtle.deriveKey({ name: "ECDH", public: pk }, priv, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
/* código de conferência: os dois aparelhos mostram o mesmo — garante que as chaves vão para o aparelho certo, e não para quem
   estiver no meio do caminho. São 72 bits: com os 24 de antes dava para fabricar uma chave com o mesmo código. O começo é
   igual ao que as versões antigas mostram. */
async function trCheck(pub: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", trUnb64(pub)));
  return Array.from(h.slice(0, 9)).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase().match(/.{3}/g).join("-");
}
/* desde a 1.0.0 o aparelho novo se anuncia com esta marca: entende todas as corretoras. Os antigos tratam como Binance tudo o que não é Bybit */
const TR_PAIR2 = " (v2)";
const trPairOld = (a: TrAcc) => /^(binance|bybit)$/.test(a.ex);
/* conta que chegou de outro aparelho: confere e guarda. "" = guardada; senão, o motivo */
async function trPairKeep(it: any): Promise<string> {
  const a = it && it.acc, c = it && it.creds, id = String((a && a.id) || ""), exId = String((a && a.ex) || "");
  if (!/^[\w-]{1,60}$/.test(id) || !c || typeof c !== "object") return t("dados incompletos");
  if (!Object.prototype.hasOwnProperty.call(window.TmCcxt, exId)) return t("Corretora não suportada: {0}", exId.slice(0, 40));
  const creds: any = {}; Object.keys(TR_CRED).forEach((k) => { if (c[k] != null && c[k] !== "") creds[k] = String(c[k]); });
  if (!(creds.apiKey || creds.privateKey || creds.walletAddress)) return t("dados incompletos");
  /* a mesma conta com a corretora errada (recebida por uma versão antiga) ou sem chave é refeita */
  const cur = trAccs().find((x) => x.id === id), had = cur ? await trVaultGet("ex:" + id) : null;
  if (cur && had){ let same = false; try { same = !!creds.apiKey && JSON.parse(had).apiKey === creds.apiKey; } catch (_) {} if (cur.ex === exId || !same) return t("já estava neste aparelho"); }
  let kept = false; try { kept = await trVaultSet("ex:" + id, JSON.stringify(creds)); } catch (_) {}
  if (!kept) return t("Não foi possível guardar a chave no cofre do aparelho.");
  const acc: TrAcc = { id, ex: exId, label: String(a.label || "").slice(0, 40), demo: !!a.demo, at: Date.now() }; if (a.name) acc.name = String(a.name).slice(0, 60);
  ["swap", "inv", "spot"].forEach((k) => trInst.delete(id + ":" + k)); if (!trAccsSave(trAccs().filter((x) => x.id !== id).concat(acc))){ if (!cur) try { await trVaultDel("ex:" + id); } catch (_) {} return t("Armazenamento do app cheio"); } return "";
}
function trPairReady(body: HTMLElement): boolean {
  if (!trPlat()){ body.innerHTML = '<p class="note">' + escH(t("O trade só funciona no app instalado (Windows ou Android).")) + "</p>"; return false; }
  if (!(window.tmAuth && tmAuth.user && tmAuth.authed)){ body.innerHTML = '<p class="note">' + escH(t("Entre com a mesma conta TradingMiu nos dois aparelhos para passar as contas.")) + "</p>"; return false; }
  if (!(window.crypto && crypto.subtle)){ body.innerHTML = '<p class="note">' + escH(t("Este aparelho não tem a criptografia necessária.")) + "</p>"; return false; }
  return true;
}
/* aparelho NOVO: mostra o código e espera as contas */
async function trPairIn(): Promise<void> {
  const { body, close } = railModal("trPairIn", t("Trazer contas de outro aparelho"), "min(440px, 96vw)");
  if (!trPairReady(body)) return;
  body.innerHTML = '<p class="note">' + escH(t("Preparando…")) + "</p>";
  let stop = false, id = "";
  const mo = new MutationObserver(() => { if (!$("trPairIn")){ mo.disconnect(); stop = true; if (id) tmAuth.authed("/trade/pair/" + id, { method: "DELETE" }).catch(() => {}); } }); mo.observe(document.body, { childList: true });
  try {
    await trLoadLib();   /* antes do código: diz quais corretoras este aparelho conhece */
    const kp = await trEcdh(), pub = await trPub(kp);
    const r = await tmAuth.authed("/trade/pair", { method: "POST", body: { pub, label: (trPlat() === "win" ? "Windows" : "Android") + TR_PAIR2 } });
    if (!r.ok) throw new Error((r.data && r.data.message) || t("Não foi possível iniciar."));
    id = r.data.id; const until = Date.now() + (r.data.ttl || 300) * 1000, chk = await trCheck(pub);
    body.innerHTML = '<p class="note">' + escH(t("No outro aparelho, abra Negociar › Contas de corretora › Conectar conta com outros aparelhos › Enviar contas deste aparelho e digite este código:")) + "</p>" +
      '<div class="tr-code">' + escH(r.data.code.replace(/(\d{3})(\d{3})/, "$1 $2")) + "</div>" +
      '<p class="note" style="text-align:center">' + escH(t("Conferência: {0} (deve aparecer igual no outro aparelho)", chk)) + '</p><p class="note" id="tpWait" style="text-align:center"></p>';
    while (!stop && Date.now() < until){
      const w = $("tpWait"); if (w) w.textContent = t("Esperando o outro aparelho… {0}s", Math.ceil((until - Date.now()) / 1000));
      await new Promise((ok) => setTimeout(ok, 2000)); if (stop) return;
      const g = await tmAuth.authed("/trade/pair/" + id, { cache: "no-store" });
      if (!g.ok){ if (g.status === 404) throw new Error(t("O código venceu. Comece de novo.")); continue; }
      if (!g.data || !g.data.ready) continue;
      const key = await trShared(kp.privateKey, g.data.box.pub);
      const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: trUnb64(g.data.box.iv) }, key, trUnb64(g.data.box.ct));
      const pack = JSON.parse(new TextDecoder().decode(pt)); stop = true; const rows: string[] = []; let n = 0;
      for (const it of (Array.isArray(pack.accs) ? pack.accs : [])){
        const why = await trPairKeep(it), a = (it && it.acc) || {}, nm = String(a.label || a.name || a.ex || "?").slice(0, 60) + (a.label && a.ex ? " · " + String(a.name || a.ex).slice(0, 60) : ""); if (!why) n++;
        rows.push('<div class="kv"><span>' + escH(nm) + '</span><b class="' + (why ? "dn" : "up") + '">' + escH(why || t("Recebida")) + "</b></div>"); }
      const all = trAccs(); if (!TR.acc && all.length){ TR.acc = all[0].id; trUiSave(); }
      toast(t("Contas recebidas"), t("{0} de {1} conta(s) recebida(s).", n, rows.length)); trSwitch(); trLoop();
      if ($("trPairIn")){ body.innerHTML = '<p class="note">' + escH(t("{0} de {1} conta(s) recebida(s).", n, rows.length)) + '</p><div class="tr-keychk">' + rows.join("") + '</div><div class="btns">' + ui.btn(t("Fechar"), { id: "tpDone", kind: "main" }) + "</div>"; ($("tpDone") as HTMLElement).onclick = close; }
      return;
    }
    if (!stop) throw new Error(t("O código venceu. Comece de novo."));
  } catch (e) { if ($("trPairIn")) body.innerHTML = '<p class="note" style="color:var(--down)">' + escH(trErr(e)) + "</p>"; }
}
/* aparelho que TEM as contas: digita o código, confere e envia */
async function trPairOut(): Promise<void> {
  const { body, close } = railModal("trPairOut", t("Enviar contas para outro aparelho"), "min(440px, 96vw)");
  if (!trPairReady(body)) return;
  body.innerHTML = '<p class="note">' + escH(t("Digite o código que aparece no outro aparelho.")) + "</p>" +
    ui.input({ id: "tpCode", cls: "tr-codein", ph: "000 000", attrs: { inputmode: "numeric", maxlength: 7 } }) + '<p class="note" id="tpMsg"></p><div class="btns">' + ui.btn(t("Continuar"), { id: "tpFind", kind: "main" }) + "</div>";
  setTimeout(() => ($("tpCode") as HTMLInputElement).focus(), 0);
  ($("tpFind") as HTMLElement).onclick = async () => {
    const code = ($("tpCode") as HTMLInputElement).value.replace(/\D/g, ""), msg = $("tpMsg") as HTMLElement;
    if (code.length !== 6){ msg.textContent = t("O código tem 6 dígitos."); return; }
    const r = await tmAuth.authed("/trade/pair/code/" + code, { cache: "no-store" });
    if (!r.ok){ msg.textContent = r.status === 429 ? t("Muitas tentativas; aguarde alguns minutos.") : t("Código não encontrado ou vencido."); return; }
    const label = String(r.data.label || "?"), v2 = label.endsWith(TR_PAIR2), chk = await trCheck(r.data.pub), all = trAccs(), L = all.filter((a) => v2 || trPairOld(a)), cut = all.filter((a) => !L.includes(a));
    body.innerHTML = '<p class="note">' + escH(t("Aparelho: {0}", v2 ? label.slice(0, -TR_PAIR2.length) : label)) + "</p>" +
      '<p class="note">' + escH(t("Conferência: {0}", chk)) + " — " + escH(t("confira se é o mesmo que aparece no outro aparelho.")) + "</p>" +
      L.map((a) => ui.check((a.label || trExName(a)) + (a.demo ? " (" + t("teste") + ")" : ""), { on: true, data: { acc: a.id } })).join("") +
      (cut.length ? ui.note(t("Atualize o TradingMiu no outro aparelho para enviar também: {0}", cut.map((a) => a.label || trExName(a)).join(", ")), "bad") : "") +
      '<p class="note" id="tpMsg2"></p><div class="btns">' + ui.btn(t("Cancelar"), { id: "tpNo", kind: "quiet" }) + ui.btn(t("Enviar"), { id: "tpSend", kind: "main" }) + "</div>";
    ($("tpNo") as HTMLElement).onclick = close;
    ($("tpSend") as HTMLElement).onclick = async () => {
      const ids = Array.from(body.querySelectorAll("[data-acc]")).filter((c) => (c as HTMLInputElement).checked).map((c) => (c as HTMLElement).dataset.acc);
      const m2 = $("tpMsg2") as HTMLElement; if (!ids.length){ m2.textContent = t("Escolha ao menos uma conta."); return; }
      try {
        const accs: any[] = [], none: string[] = []; for (const a of L.filter((x) => ids.includes(x.id))){ const c = await trVaultGet("ex:" + a.id); if (c) accs.push({ acc: a, creds: JSON.parse(c) }); else none.push(a.label || trExName(a)); }
        if (none.length) throw new Error(t("Sem a chave neste aparelho: {0}. Desmarque para enviar as outras.", none.join(", ")));
        const kp = await trEcdh(), key = await trShared(kp.privateKey, r.data.pub), iv = crypto.getRandomValues(new Uint8Array(12));
        const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify({ v: 1, accs }))));
        const s2 = await tmAuth.authed("/trade/pair/" + r.data.id + "/box", { method: "POST", body: { pub: await trPub(kp), iv: trB64(iv), ct: trB64(ct) } });
        if (!s2.ok) throw new Error(s2.status === 404 ? t("O código venceu. Comece de novo.") : (s2.data && s2.data.message) || t("O servidor não aceitou o envio ({0}).", s2.status));
        close(); toast(t("Contas enviadas"), t("Confira no outro aparelho."));
      } catch (e) { m2.textContent = trErr(e); }
    };
  };
}

/* ---------- painel ---------- */
function trPane(): HTMLElement {
  let p = $("tradePane"); if (p) return p;
  p = document.createElement("div"); p.id = "tradePane";
  p.innerHTML = '<div id="trSplit" title="' + escH(t("Arraste para ajustar a largura")) + '"></div><div class="tr-scroll"><div id="trMini"></div><div id="trForm"></div><div id="trLists"></div></div>';
  const aside = $("aside"), pine = $("pinePane");
  if (aside) aside.insertBefore(p, pine || aside.lastChild);
  ($("trSplit") as HTMLElement).addEventListener("pointerdown", (e: PointerEvent) => {
    e.preventDefault(); const x0 = e.clientX, w0 = store.tradeWidth || 560; document.body.classList.add("resizing", "col");
    const move = (ev: PointerEvent) => { store.tradeWidth = Math.max(300, Math.min(900, w0 - (ev.clientX - x0))); syncSide(); };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); document.body.classList.remove("resizing", "col"); save(); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  });
  return p;
}
function trBal(): { free: number; ccy: string } {
  const b = trData.bal, m = trData.mkt; if (!b || !m) return { free: NaN, ccy: m ? m.quote : "USDT" };
  const ccy = TR.kind === "inv" ? m.settle || m.base : TR.kind === "spot" && TR.side === "sell" ? m.base : m.quote;
  return { free: +((b.free || {})[ccy] ?? (b[ccy] && b[ccy].free) ?? 0), ccy };
}
/* quantidade digitada em COIN-M → USD. "cont" = contratos, "coin" = na moeda, pela cotação */
function trInvUsd(ex: any, m: any, q: number, px: number): number { return TR.unitInv === "cont" ? trTidy(q * trInvCs(ex, m)) : TR.unitInv === "coin" ? q * px : q; }
const trInvUnit = (m: any) => (TR.unitInv === "cont" ? t("Contratos") : TR.unitInv === "coin" ? (m ? m.base : "") : "USD");
const trQtyTxt = (x: number) => fmt(x, 2).replace(/[.,]0+$/, "");
/* 0.46.3: barra de porcentagem de ponta a ponta — o centro da bolinha vai do começo ao fim da barra (0% na ponta
   esquerda, 100% na direita), com marcas em 0/25/50/75/100 e preenchimento até a bolinha; tocar além da ponta dá 0 ou 100 */
function trSlider(el: HTMLElement, v0: number): void {
  const fl = el.querySelector(".fl") as HTMLElement, kn = el.querySelector(".kn") as HTMLElement, a: any = el;
  const put = (v: number) => { a.value = v; fl.style.width = v + "%"; kn.style.left = v + "%"; el.querySelectorAll(".mk").forEach((k) => (k as HTMLElement).classList.toggle("on", +(k as HTMLElement).dataset.v <= v)); };
  const at = (x: number) => { const r = el.getBoundingClientRect(); let v = Math.round(Math.max(0, Math.min(1, (x - r.left) / Math.max(1, r.width))) * 100);
    [0, 25, 50, 75, 100].forEach((s) => { if (Math.abs(v - s) <= 2) v = s; }); if (v !== a.value){ put(v); if (a.oninput) a.oninput(); } };
  el.addEventListener("pointerdown", (e: PointerEvent) => { e.preventDefault(); el.setPointerCapture(e.pointerId); at(e.clientX);
    const mv = (ev: PointerEvent) => at(ev.clientX), up = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); });
  el.addEventListener("keydown", (e: KeyboardEvent) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); put(Math.max(0, Math.min(100, a.value + d))); if (a.oninput) a.oninput(); });
  a.value = -1; put(v0);
}
function trKeepScroll<T>(fn: () => T): T { const sc = document.querySelector("#tradePane .tr-scroll") as HTMLElement | null, y = sc ? sc.scrollTop : 0;
  try { return fn(); } finally { if (sc && sc.scrollTop !== y) sc.scrollTop = y; } }
function trRender(): void { trKeepScroll(trRender0); }
function trRender0(): void {
  const f = $("trForm"); if (!f) return; const acc = trAcc(), m = trData.mkt, fut = TR.kind !== "spot", inv = TR.kind === "inv", cs = trChartSym();
  if (!trPlat()){ f.innerHTML = ui.empty("wallet", t("Negociar"), t("O trade só funciona no app instalado (Windows ou Android)."), ui.btn(t("Página de downloads"), { id: "trDl", kind: "main", icon: "download-simple" })); ($("trDl") as HTMLElement).onclick = () => window.open("https://tradingmiu.steify.com/downloads", "_blank", "noopener"); ($("trLists") as HTMLElement).innerHTML = ""; return; }
  if (!acc){ f.innerHTML = ui.empty("wallet", t("Negociar"), t("Conecte a carteira de uma corretora de cripto para operar dentro do app."), ui.btn(t("Conectar carteira"), { id: "trConn", kind: "main", icon: "plugs-connected" }));
    ($("trConn") as HTMLElement).onclick = trAccounts; ($("trLists") as HTMLElement).innerHTML = ""; return; }
  const keep: any = {}; ["trPrice", "trQty", "trTrig"].forEach((id) => { const el = $(id) as HTMLInputElement; if (el) keep[id] = el.value; });
  const ae = document.activeElement && (document.activeElement as HTMLElement).id;
  /* TP/SL digitado também sobrevive ao redesenho (a leitura periódica redesenha o formulário a cada 3 s) */
  const tSym = m ? m.symbol : "", tRows = f.dataset.sym !== tSym ? [] : Array.from(f.querySelectorAll("#trTpslRows .tgt")).map((r) => ({ k: (r as HTMLElement).dataset.k, v: Array.from(r.querySelectorAll("input")).map((i) => i.value), at: Array.from(r.querySelectorAll("input")).indexOf(document.activeElement as HTMLInputElement) })); f.dataset.sym = tSym;
  const bal = trBal(), dec = m ? Math.max(0, -Math.floor(Math.log10(+(m.precision && m.precision.price) || 0.01))) : 2;
  const exNote = cs && m && cs.chartEx && cs.chartEx !== acc.ex.toUpperCase() ? '<span class="tr-warn">' + escH(t("gráfico da {0}", cs.chartEx)) + "</span>"
    : inv && cs && m && cs.id !== trSymTxt(m.symbol) ? '<span class="tr-warn">' + escH(t("gráfico de {0}", cs.id)) + "</span>" : "";
  const seg = (id: string, cur: string, items: string[][]) => ui.seg(items as [string, string][], cur, { id });
  f.innerHTML =
    '<div class="tr-head">' + ui.btn(acc.label || trExName(acc), { id: "trAccB", cls: "tr-acc-b", kind: "quiet", tail: "caret-down" }) + (acc.demo ? ui.tag(t("teste"), "warn") : "") +
      seg("trKind", TR.kind, trInvOk(acc) ? [["swap", "USDT-M"], ["inv", "COIN-M"], ["spot", t("Spot")]] : [["swap", t("Futuros")], ["spot", t("Spot")]]) + ui.icon("dots-three", t("Opções"), { id: "trMore" }) + "</div>" +
    '<div class="tr-sym"><b>' + escH(m ? trSymTxt(m.symbol) : cs ? cs.id : "—") + "</b>" + (m ? '<span class="tr-tag">' + (inv ? "COIN-M" : fut ? "Perp" : "Spot") + "</span>" : "") + exNote +
      '<span class="tr-px">' + (isFinite(trData.price) ? fmt(trData.price, dec) : "") + "</span>" +
      (window.TM_MOBILE ? ui.icon("chart-line", t("Gráfico em miniatura"), { id: "trMiniB", on: !!TR.miniOn }) : "") + "</div>" +
    (!m ? '<p class="note">' + escH(cs ? t("{0} não tem {1} na {2}. Troque o ativo do gráfico ou o tipo (Futuros/Spot).", cs.id, inv ? "COIN-M" : fut ? t("perpétuo") : t("spot"), trExName(acc)) : t("Selecione um gráfico.")) + "</p>" : "") +
    (fut && m ? '<div class="tr-fund"><span>' + escH(t("Funding / Contagem")) + '</span><b id="trFund">' + trFundTxt() + "</b></div>" : "") +
    '<div class="tr-main"><div class="tr-fcol">' +
    /* 0.46.5: saldo disponível no topo do formulário, como na corretora */
    '<div class="tr-kv tr-avbl"><span>' + escH(t("Disponível")) + "</span><b>" + (isFinite(bal.free) ? fmt(bal.free, bal.ccy === "USDT" ? 2 : 6) + " " + escH(bal.ccy) : "—") + "</b></div>" +
    (fut ? seg("trSide", TR.side, [["open", t("Abrir")], ["close", t("Fechar")]]) +
      '<div class="tr-row3">' + ui.btn(TR.margin === "cross" ? t("Cruzada") : t("Isolada"), { id: "trMargin", sm: true, title: t("Margem") }) + ui.btn(TR.lev + "x", { id: "trLev", sm: true, title: t("Alavancagem (1–125)") }) +
        ui.btn(trData.hedge ? "Hedge" : "One-way", { id: "trPmode", sm: true, title: trData.hedge ? t("Modo de posição: Hedge (Long e Short ao mesmo tempo)") : t("Modo de posição: unidirecional (One-way)") }) + "</div>"
      : seg("trSide", TR.side === "close" ? "sell" : TR.side === "open" ? "buy" : TR.side, [["buy", t("Comprar")], ["sell", t("Vender")]])) +
    seg("trType", TR.type, [["limit", t("Limite")], ["market", t("Mercado")], ["cond", t("Condicional")]]) +
    (TR.type === "cond" ? ui.input({ id: "trTrig", cls: "tr-form-in", lead: t("Gatilho"), unit: m ? m.quote : "", attrs: { inputmode: "decimal", autocomplete: "off" } }) : "") +
    (TR.type !== "market" ? ui.input({ id: "trPrice", cls: "tr-form-in", lead: t("Preço"), attrs: { inputmode: "decimal", autocomplete: "off" }, end: ui.btn(t("Último"), { id: "trLast", kind: "quiet", sm: true }) }) : '<div class="u-in tr-form-in dis"><span>' + escH(t("Preço")) + "</span><span>" + escH(t("Melhor preço de mercado")) + "</span></div>") +
    ui.input({ id: "trQty", cls: "tr-form-in", lead: t("Quantidade"), attrs: { inputmode: "decimal", autocomplete: "off" }, end: ui.btn(m ? (inv ? trInvUnit(m) : TR.unit === "quote" ? m.quote : m.base) : "", { id: "trUnit", kind: "quiet", sm: true, tail: "caret-down" }) }) +
    '<div id="trPct" class="tm-sl" tabindex="0"><i class="tr"></i><i class="fl"></i>' + [0, 25, 50, 75, 100].map((v) => '<i class="mk" data-v="' + v + '" style="left:' + v + '%"></i>').join("") + '<b class="kn"></b></div>' +
    '<div class="tm-sl-t">' + [0, 25, 50, 75, 100].map((v) => '<span style="left:' + v + '%">' + v + (v === 100 ? "%" : "") + "</span>").join("") + "</div>" +
    (fut && TR.side === "open" || !fut ? ui.check("TP/SL", { id: "trTpsl", on: !!TR.tpsl }) : "") +
    (TR.tpsl && (TR.side === "open" || !fut) ? '<div class="tr-tpsl">' + seg("trTsMode", TR.tpslMode, [["full", t("Posição inteira")], ["part", t("Parcial")]]) + '<div id="trTpslRows"></div>' +
      (TR.tpslMode === "part" ? '<div class="u-row">' + ui.btn("TP", { id: "trAddTp", sm: true, icon: "plus" }) + ui.btn("SL", { id: "trAddSl", sm: true, icon: "plus" }) + "</div>" : "") + "</div>" : "") +
    '<div class="tr-opts">' + (fut && TR.side === "open" ? ui.check(t("Somente reduzir"), { id: "trRo", on: !!TR.ro }) : "") +
      (TR.type !== "market" ? ui.check("Post-only", { id: "trPo", on: !!TR.po }) + ui.select([["GTC", "GTC"], ["IOC", "IOC"], ["FOK", "FOK"]], { id: "trTif", value: TR.tif, off: !!TR.po, sm: true }) : "") + "</div>" +
    (fut ? '<div class="tr-btns">' +
      '<div class="tr-bcol"><div class="tr-kv sm"><span>' + escH(t("Custo")) + '</span><b id="trCostL">—</b></div>' + ui.btn(TR.side === "close" ? t("Fechar Short") : t("Abrir Long"), { id: "trBuy", kind: "buy", off: trSending }) + "</div>" +
      '<div class="tr-bcol"><div class="tr-kv sm"><span>' + escH(t("Custo")) + '</span><b id="trCostS">—</b></div>' + ui.btn(TR.side === "close" ? t("Fechar Long") : t("Abrir Short"), { id: "trSell", kind: "sell", off: trSending }) + "</div></div>"
      : '<div class="tr-btns one">' + ui.btn((TR.side === "sell" ? t("Vender") : t("Comprar")) + " " + (m ? m.base : ""), { id: "trGo", kind: TR.side === "sell" ? "sell" : "buy", off: trSending }) + "</div>") +
    '</div><div class="tr-book" id="trBook"></div></div>' +
    (trData.err ? '<p class="note" style="color:var(--down)">' + escH(trData.err) + "</p>" : "");
  trBookRender();
  Object.entries(keep).forEach(([id, v]) => { const el = $(id) as HTMLInputElement; if (el) el.value = String(v); });
  /* 0.46.6: devolver o foco a um botão/controle que
     ficou focado depois do toque fazia o Android rolar até ele a cada atualização. Agora só campos de digitação recuperam
     o foco, e sem rolar a tela. */
  const fe = ae ? $(ae) as HTMLElement : null; if (fe && fe.tagName === "INPUT" && (fe as HTMLInputElement).type !== "checkbox") fe.focus({ preventScroll: true });
  const tif = $("trTif") as HTMLSelectElement; if (tif) tif.value = TR.tif;
  const set = (k: string, v: any) => { TR[k] = v; trUiSave(); trRender(); };
  f.querySelectorAll(".u-seg").forEach((sg) => sg.addEventListener("click", (e) => { const b = (e.target as Element).closest("button"); if (!b) return; const v = (b as HTMLElement).dataset.v;
    if (sg.id === "trKind"){ TR.kind = v; TR.side = v === "spot" ? "buy" : "open"; trUiSave(); trData.mkt = null; trSwitch(); }
    else if (sg.id === "trSide") set("side", v); else if (sg.id === "trType") set("type", v); else if (sg.id === "trTsMode") set("tpslMode", v); }));
  const on = (id: string, fn: (e?: any) => void, ev = "click") => { const el = $(id); if (el) el.addEventListener(ev, fn); };
  on("trAccB", (e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); menu(r.left, r.bottom + 2, trAccs().map((a) => [(a.id === acc.id ? "✓ " : "") + (a.label || trExName(a)) + (a.demo ? " (" + t("teste") + ")" : ""), () => { if (TR.acc === a.id) return; TR.acc = a.id; trUiSave(); trSwitch(); }]).concat(["-", [t("Gerenciar contas…"), trAccounts]] as any)); });
  { const mb = $("trMiniB"); if (mb) mb.onclick = () => { TR.miniOn = !TR.miniOn; trUiSave(); mb.classList.toggle("on", !!TR.miniOn); trMini(); }; }
  on("trMore", (e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); menu(r.left - 160, r.bottom + 2, [
    [(TR.confirm ? "✓ " : "") + t("Confirmar antes de enviar"), () => set("confirm", !TR.confirm)],
    [(TR.tg !== false ? "✓ " : "") + t("Avisos das operações no Telegram"), () => set("tg", TR.tg === false)],
    ...(window.TM_MOBILE ? [] : [[(store.tradePin ? "✓ " : "") + t("Manter aberto junto com os outros painéis"), () => { store.tradePin = !store.tradePin; syncSide(); save(); }]]),
    ...(document.body.classList.contains("m-list") || window.TmAndroid ? [[t("Miniatura no {0}", TR.mini === "top" ? t("fundo") : t("topo")), () => { set("mini", TR.mini === "top" ? "bottom" : "top"); trMini(); }]] : []),
    "-", [t("Gerenciar contas…"), trAccounts]] as any); });
  on("trMargin", () => set("margin", TR.margin === "cross" ? "isolated" : "cross"));
  on("trPmode", async () => { if (!m) return; const to = !trData.hedge;
    if (!(await trConfirm(t("Modo de posição"), [to ? t("Mudar para Hedge: Long e Short do mesmo ativo ao mesmo tempo.") : t("Mudar para unidirecional (One-way): uma posição por ativo."),
      inv ? (acc.ex === "bybit" ? t("Na Bybit vale para este ativo. Só dá para mudar sem posição e ordens abertas nele.") : t("Vale para todos os futuros desta conta, USDT-M e COIN-M. Só dá para mudar sem posições e ordens abertas.")) :
      acc.ex === "binance" ? t("Na Binance vale para todos os ativos de Futuros USDT-M. Só dá para mudar sem posições e ordens abertas.") : t("Na Bybit vale para este ativo. Só dá para mudar sem posição e ordens abertas nele.")]))) return;
    try { const ex = await trEx(acc, TR.kind); await ex.setPositionMode(to, m.symbol); trData.hedge = to; if (acc.ex !== "bybit") trHedgeMem.clear(); trHedgeMem.set(trHedgeKey(acc, m.symbol), { v: to, at: Date.now() });
      trUiSave(); toast(t("Modo de posição"), to ? "Hedge" : t("Unidirecional")); trRender(); }
    catch (e) { toast(t("Não foi possível mudar o modo"), trErr(e)); } });
  on("trLev", async () => { const v = await ask(t("Alavancagem (1–125)"), String(TR.lev)); const n = Math.round(+v); if (n >= 1 && n <= 125) set("lev", n); });
  on("trLast", () => { const el = $("trPrice") as HTMLInputElement; if (el && isFinite(trData.price)) el.value = String(trData.price); });
  on("trUnit", (e) => { if (!inv) return; const r = (e.currentTarget as HTMLElement).getBoundingClientRect(), pick = (u: string) => { if (TR.unitInv === u) return; const el = $("trQty") as HTMLInputElement; if (el) el.value = ""; set("unitInv", u); };   /* apaga o número: 1 contrato, 1 USD e 1 BTC são coisas bem diferentes */
    menu(r.left, r.bottom + 2, [["usd", "USD"], ["cont", t("Contratos")], ["coin", m ? m.base : ""]].map(([u, l]) => [(TR.unitInv === u ? "✓ " : "") + l, () => pick(u)]) as any); });
  if (!inv) on("trUnit", () => set("unit", TR.unit === "quote" ? "base" : "quote"));
  on("trTpsl", (e) => set("tpsl", (e.target as HTMLInputElement).checked), "change");
  on("trRo", (e) => set("ro", (e.target as HTMLInputElement).checked), "change");
  on("trPo", (e) => set("po", (e.target as HTMLInputElement).checked), "change");
  on("trTif", (e) => set("tif", (e.target as HTMLSelectElement).value), "change");
  on("trBuy", () => trSubmit("buy")); on("trSell", () => trSubmit("sell")); on("trGo", () => trSubmit(TR.side === "sell" ? "sell" : "buy"));
  const rows = $("trTpslRows"); if (rows){
    const add = (k: string) => { const r = document.createElement("div"); r.className = "tgt"; r.dataset.k = k;
      r.innerHTML = '<span class="tk ' + k + '">' + k.toUpperCase() + '</span>' + ui.input({ cls: "p", ph: t("Preço de gatilho"), attrs: { class: "tp-p", inputmode: "decimal", "aria-label": t("Preço de gatilho") } }) +
        (TR.tpslMode === "part" ? ui.input({ cls: "q", type: "number", value: 50, unit: "%", attrs: { class: "tp-q", min: 1, max: 100, "aria-label": "%" } }) + ui.icon("x", t("Remover"), { sm: true, cls: "x" }) : "");
      const x = r.querySelector(".x") as HTMLElement; if (x) x.onclick = () => r.remove(); rows.appendChild(r); };
    if (tRows.length) tRows.forEach((x) => { add(x.k); const I = (rows.lastElementChild as HTMLElement).querySelectorAll("input"); I.forEach((i, n) => { if (x.v[n] != null) i.value = x.v[n]; }); if (I[x.at]) I[x.at].focus({ preventScroll: true }); });
    else { add("tp"); add("sl"); }
    on("trAddTp", () => add("tp")); on("trAddSl", () => add("sl")); }
  const pct = $("trPct") as HTMLElement, qty = $("trQty") as HTMLInputElement;
  const invEx = (acc && trInst.get(acc.id + ":inv")) || { id: acc.ex };
  const cost = () => { const q = +String(qty.value).replace(",", "."), px = TR.type === "market" ? trData.price : +String((($("trPrice") as HTMLInputElement) || { value: "" }).value).replace(",", ".") || trData.price;
    if (inv){ const usd = m && q > 0 ? trInvUsd(invEx, m, q, px) : NaN, v = usd / px / (TR.lev || 1); ["trCostL", "trCostS"].forEach((id) => { const el = $(id); if (el) el.textContent = TR.side !== "close" && isFinite(v) && v > 0 ? trNum(v, m.base) + " " + m.base : "—"; }); return; }
    const base = TR.unit === "quote" ? q / (px || 1) : q, c = fut ? base * px / (TR.lev || 1) : base * px;
    ["trCostL", "trCostS"].forEach((id) => { const el = $(id); if (el) el.textContent = isFinite(c) && c > 0 ? fmt(c, 2) + " USDT" : "—"; }); };
  if (pct) trSlider(pct, 0);
  if (pct) (pct as any).oninput = () => { const b = trBal(), px = TR.type === "market" ? trData.price : +String((($("trPrice") as HTMLInputElement) || { value: "" }).value).replace(",", ".") || trData.price;
    if (!isFinite(b.free) || !(px > 0) || !m) return; const p = +(pct as any).value / 100;
    if (inv){ const cs = trInvCs(invEx, m), held = Math.max(0, ...trData.pos.filter((x: any) => x.symbol === m.symbol).map((x: any) => +x.contracts || 0));   /* fechar: % da posição; abrir: % do saldo na moeda */
      const usd = TR.side === "close" ? held * p : b.free * p * TR.lev * px * 0.995, whole = Math.floor(usd / cs + 1e-9);
      qty.value = String(TR.unitInv === "cont" ? (TR.side === "close" ? trTidy(usd / cs) : whole) : TR.unitInv === "coin" ? +(usd / px).toFixed(8) : TR.side === "close" ? trTidy(usd) : trTidy(whole * cs)); cost(); return; }
    let base = TR.kind === "spot" && TR.side === "sell" ? b.free * p : b.free * p * (fut ? TR.lev : 1) / px * 0.995;
    qty.value = TR.unit === "quote" ? String(+(base * px).toFixed(2)) : String(+base.toFixed(8)); cost(); };
  if (qty) qty.oninput = cost; cost();
  trLists();
}
/* ---------- livro de ofertas e funding ---------- */
function trFundTxt(): string {
  const f = trData.fund; if (!f || !isFinite(+f.fundingRate)) return "—";
  const r = (+f.fundingRate * 100).toFixed(5).replace(".", LOCALE.startsWith("pt") ? "," : ".") + "%", nx = +f.fundingTimestamp || +f.nextFundingTimestamp || 0;
  if (!nx) return r; const ms = Math.max(0, nx - Date.now()), h = Math.floor(ms / 3600e3), mi = Math.floor(ms / 60e3) % 60, se = Math.floor(ms / 1e3) % 60;
  return r + " / " + [h, mi, se].map((x) => String(x).padStart(2, "0")).join(":");
}
function trBookRender(): void {
  const box = $("trBook"), m = trData.mkt; if (!box) return;
  const bk = trData.book;
  /* 0.46.5: sem livro, diz o motivo (carregando / erro da corretora) em vez de ficar em branco */
  if (!bk || !m){ box.innerHTML = '<div class="tb-empty">' + escH(!m ? t("Livro de ofertas") : trData.bookErr ? t("Livro indisponível: {0}", trData.bookErr) : t("Carregando livro…")) + "</div>"; return; }
  const tick = +(m.precision && m.precision.price) || 0.01, step = tick * (TR.group || 1), dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const agg = (lv: number[][], up: boolean) => { const mp = new Map<number, number>(); lv.forEach(([p, a]) => { const k = up ? Math.ceil(p / step - 1e-9) * step : Math.floor(p / step + 1e-9) * step; mp.set(k, (mp.get(k) || 0) + a); });
    return Array.from(mp.entries()).sort((x, y) => up ? x[0] - y[0] : y[0] - x[0]); };
  /* 0.46.2: livro ao lado do formulário ocupa a mesma altura dele (como na Binance); em cima do formulário, 8 níveis */
  const fc = document.querySelector("#trForm .tr-fcol") as HTMLElement | null, side = !!fc && Math.abs(fc.getBoundingClientRect().top - box.getBoundingClientRect().top) < 8;
  const n = side ? Math.max(5, Math.min(25, Math.floor((fc.offsetHeight - 92) / 19 / 2))) : 8;
  const asks = agg(bk.asks || [], true).slice(0, n).reverse(), bids = agg(bk.bids || [], false).slice(0, n);
  const mx = Math.max(1e-12, ...asks.map((x) => x[1]), ...bids.map((x) => x[1]));
  const sv = (bk.bids || []).reduce((a: number, x: number[]) => a + x[1], 0), sa = (bk.asks || []).reduce((a: number, x: number[]) => a + x[1], 0), pb = sv + sa ? Math.round(sv / (sv + sa) * 100) : 50;
  const row = (x: number[], c: string) => '<div class="tb-r ' + c + '" data-p="' + x[0].toFixed(dec) + '"><i style="width:' + Math.round(x[1] / mx * 100) + '%"></i><span>' + fmt(x[0], dec) + "</span><span>" + fmt(x[1], x[1] >= 100 ? 1 : x[1] >= 1 ? 3 : 4) + "</span></div>";
  const last = trData.price, d0 = m ? Math.max(0, -Math.floor(Math.log10(tick) + 1e-9)) : 2;
  box.innerHTML = '<div class="tb-h"><span>' + escH(t("Preço")) + " (" + escH(m.quote) + ")</span><span>" + escH(t("Qtd.")) + " (" + escH(m.inverse ? "USD" : m.base) + ")</span></div>" +
    asks.map((x) => row(x, "a")).join("") + '<div class="tb-mid" data-p="' + (isFinite(last) ? last : "") + '">' + (isFinite(last) ? fmt(last, d0) : "—") + "</div>" + bids.map((x) => row(x, "b")).join("") +
    '<div class="tb-ratio"><span class="b">' + pb + '%</span><i><b style="width:' + pb + '%"></b></i><span class="a">' + (100 - pb) + "%</span></div>" +
    ui.select([1, 10, 100, 1000].map((g) => [g, fmt(tick * g, Math.max(0, -Math.floor(Math.log10(tick * g) + 1e-9)))] as [number, string]), { id: "trGroup", value: TR.group || 1, sm: true });
  box.querySelectorAll("[data-p]").forEach((r) => (r as HTMLElement).addEventListener("click", () => { const pv = (r as HTMLElement).dataset.p; if (!pv) return;
    if (TR.type === "market"){ TR.type = "limit"; trUiSave(); trRender(); } const el = $("trPrice") as HTMLInputElement; if (el){ el.value = pv; el.dispatchEvent(new Event("input")); } }));
  const g = $("trGroup") as HTMLSelectElement; if (g) g.onchange = () => { TR.group = +g.value; trUiSave(); trBookRender(); };
}
setInterval(() => { const el = $("trFund"); if (el) el.textContent = trFundTxt(); }, 1000);
/* 0.46.3: posições e ordens com os mesmos detalhes do app da corretora (PNL e ROI, tamanho, margem, taxa de margem,
   entrada, marca, liquidação, TP/SL da posição; ordens com tipo, horário, condição de gatilho, "fechar posição", somente reduzir) */
const trSymTxt = (s: string) => String(s || "").replace(/:.*$/, "").replace("/", "") + (trInvSym(s) ? String(s).replace(/^[^-]*/, "").replace("-", " ") : "");   /* COIN-M com vencimento: BTCUSD 270326 */
const trSymLong = (s: string) => (trInvSym(s) ? trSymTxt(s) + " COIN-M" : String(s || "").replace(":USDT", ""));
const trPerpTag = (s: string) => (!/:/.test(s) ? "Spot" : trInvSym(s) ? "COIN-M" : "Perp");
function trOrdTrig(o: any): number { return +(o.triggerPrice || o.stopPrice || o.takeProfitPrice || o.stopLossPrice) || 0; }
function trOrdKind(o: any): string { const ty = String(o.type || "").toLowerCase(), it = String(o.info && (o.info.type || o.info.orderType || o.info.stopOrderType || o.info.algoType) || "").toUpperCase();
  if (o.takeProfitPrice || /TAKE_PROFIT/.test(it) || ty.startsWith("take_profit")) return /MARKET/.test(it) || ty.endsWith("market") || !o.price ? "Take Profit Market" : "Take Profit Limit";
  if (o.stopLossPrice || /STOP/.test(it) || ty.startsWith("stop")) return /MARKET/.test(it) || ty.endsWith("market") || !o.price ? "Stop Market" : "Stop Limit";
  if (/TRAILING/.test(it) || ty.includes("trailing")) return "Trailing Stop";
  return ty === "market" ? t("Mercado") : ty === "limit" ? t("Limite") : (o.type || "—"); }
function trOrdClose(o: any): boolean { return !!(o.reduceOnly || (o.info && (o.info.closePosition === true || o.info.closePosition === "true" || o.info.reduceOnly === true || o.info.reduceOnly === "true"))); }
function trOrdAct(o: any): string { const fut = /:/.test(o.symbol || ""), ps = String(o.info && o.info.positionSide || "").toUpperCase();
  if (!fut) return o.side === "buy" ? t("Comprar") : t("Vender");
  if (ps === "LONG") return o.side === "buy" ? t("Abrir Long") : t("Fechar Long");
  if (ps === "SHORT") return o.side === "sell" ? t("Abrir Short") : t("Fechar Short");
  return trOrdClose(o) ? (o.side === "buy" ? t("Fechar Short") : t("Fechar Long")) : (o.side === "buy" ? t("Abrir Long") : t("Abrir Short")); }
function trTime(ms: number): string { if (!ms) return ""; const d = new Date(ms), z = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + " " + z(d.getHours()) + ":" + z(d.getMinutes()) + ":" + z(d.getSeconds()); }
/* TP e SL que valem para a posição: ordens condicionais de fechar daquele ativo e lado */
function trPosTpsl(p: any): { tp: number[]; sl: number[] } {
  const out = { tp: [] as number[], sl: [] as number[] }, closeSide = p.side === "long" ? "sell" : "buy";
  trData.ord.filter((o: any) => o.symbol === p.symbol && o.side === closeSide && trOrdTrig(o) && (trOrdClose(o) || String(o.info && o.info.positionSide || "").toUpperCase() === String(p.side).toUpperCase())).forEach((o: any) => {
    const k = trOrdKind(o); if (/Take Profit/.test(k)) out.tp.push(trOrdTrig(o)); else if (/Stop/.test(k)) out.sl.push(trOrdTrig(o)); });
  return out; }
/* 0.46.4: tocar no ativo de uma posição/ordem abre o gráfico dela (BINANCE:AAVEUSDT.P) no gráfico selecionado */
function trOpenSym(sym: string): void { const acc = trAcc(); if (!acc || !sym || (trInvSym(sym) && /-/.test(sym))) return; const m = String(sym).match(/^([^/]+)\/([^:]+)(:.+)?$/); if (!m) return;
  const chart = acc.ex.toUpperCase() + ":" + m[1] + m[2] + (m[3] ? ".P" : "");
  try { setSymbol(P.selected, chart); } catch (_) {}
  if (window.TM_MOBILE && !TR.miniOn){ const b = document.querySelector('#mNav [data-s="chart"]') as HTMLElement; if (b) b.click(); } }
function trLists(): void { trKeepScroll(trLists0); }
function trLists0(): void {
  const box = $("trLists"); if (!box) return; const fut = TR.kind !== "spot", m = trData.mkt;
  const same = (s: string) => !TR.hideOther || !m || s === m.symbol;
  /* 0.46.5: posições com maior retorno (ROI) no topo por padrão, com opção de ordenar por PNL, tamanho ou ativo */
  const roiOf = (p: any) => { const im = +p.initialMargin || +p.collateral || 0, pnl = +p.unrealizedPnl || 0; return p.percentage != null && isFinite(+p.percentage) ? +p.percentage : im ? pnl / im * 100 : pnl; };
  const PS = TR.posSort || "roi", sorters: Record<string, (a: any, b: any) => number> = {
    roi: (a, b) => roiOf(b) - roiOf(a), roiAsc: (a, b) => roiOf(a) - roiOf(b), pnl: (a, b) => (+b.unrealizedPnl || 0) - (+a.unrealizedPnl || 0),
    size: (a, b) => Math.abs((+b.notional || +b.contracts * (+b.markPrice || 0)) || 0) - Math.abs((+a.notional || +a.contracts * (+a.markPrice || 0)) || 0),
    sym: (a, b) => String(a.symbol).localeCompare(String(b.symbol)) };
  const pos = trData.pos.filter((p: any) => same(p.symbol)).slice().sort(sorters[PS] || sorters.roi), ordAll = trData.ord.filter((o: any) => same(o.symbol));
  const ordF = TR.ordF || "all", isCond = (o: any) => !!(o.tmTrig || trOrdTrig(o)), ord = ordAll.filter((o: any) => ordF === "all" || (ordF === "cond") === isCond(o));
  const L = fut && TR.list === "pos" ? "pos" : "ord";
  let html = ui.seg((fut ? [["pos", t("Posições") + " (" + trData.pos.length + ")"]] : []).concat([["ord", t("Ordens abertas") + " (" + trData.ord.length + ")"]]) as [string, string][], L, { key: "l", cls: "tr-ltabs" });
  if (L === "ord") html += '<div class="tr-chips">' + [["all", t("Todas"), ordAll.length], ["basic", t("Básicas"), ordAll.filter((o: any) => !isCond(o)).length], ["cond", t("Condicionais"), ordAll.filter(isCond).length]]
    .map(([k, l, n]) => ui.btn(l + " (" + n + ")", { sm: true, on: ordF === k, data: { of: k } })).join("") + "</div>";
  html += '<div class="tr-hide">' + ui.check(t("Ocultar outros ativos"), { id: "trHideOther", on: !!TR.hideOther }) +
    (L === "pos" ? ui.select([["roi", t("Maior ROI")], ["roiAsc", t("Menor ROI")], ["pnl", t("Maior PNL")], ["size", t("Maior tamanho")], ["sym", t("Ativo (A–Z)")]], { id: "trPosSort", title: t("Ordenar"), value: PS, sm: true }) : "") + "</div>";
  const kv = (k: string, v: string, cls = "") => '<div class="kv"><span>' + escH(k) + '</span><b class="' + cls + '">' + v + "</b></div>";
  if (L === "pos") html += pos.length ? pos.map((p: any) => { const i = trData.pos.indexOf(p);
    const pnl = +p.unrealizedPnl || 0, d = decFor(+p.entryPrice || +p.markPrice || 1), mk = trData.mkt && trData.mkt.symbol === p.symbol ? trData.mkt : null;
    const size = Math.abs(+p.contracts || 0) * (+p.contractSize || 1), ccy = p.tmInv ? p.settle : "USDT", base = p.tmInv ? "USD" : (p.symbol.split("/")[0] || "");
    const im = +p.initialMargin || +p.collateral || 0, roi = isFinite(+p.percentage) && p.percentage != null ? +p.percentage : im ? pnl / im * 100 : NaN;
    const lev = +p.leverage || (im && +p.notional ? Math.round(Math.abs(+p.notional) / im) : 0), mr = +p.marginRatio;
    const cross = String(p.marginMode || (p.info && p.info.marginType) || "cross").toLowerCase().startsWith("cross");
    const ts = trPosTpsl(p), rp = p.info && (p.info.realizedPnl ?? p.info.cumRealisedPnl ?? p.info.curRealisedPnl), up = (x: number) => x >= 0 ? "up" : "dn";
    return '<div class="tr-item tr-pos"><div class="l1"><span class="tr-ls ' + (p.side === "long" ? "l" : "s") + '">' + (p.side === "long" ? "L" : "S") + "</span>" + '<b class="tr-symlink" data-sym="' + escH(p.symbol) + '">' + escH(trSymTxt(p.symbol)) + '</b><span class="tr-tag">' + trPerpTag(p.symbol) + '</span><span class="tr-tag">' + escH(cross ? t("Cruzada") : t("Isolada")) + (lev ? " " + lev + "x" : "") + "</span></div>" +
      '<div class="pnlrow"><div><span>PNL (' + escH(p.settle || "USDT") + ')</span><b class="' + up(pnl) + '">' + (pnl >= 0 ? "+" : "") + (p.tmInv ? trNum(pnl, ccy) : fmt(pnl, 2)) + '</b></div><div class="r"><span>ROI</span><b class="' + up(isFinite(roi) ? roi : 0) + '">' + (isFinite(roi) ? (roi >= 0 ? "+" : "") + fmt(roi, 2) + "%" : "—") + "</b></div></div>" +
      '<div class="grid3">' + kv(t("Tamanho") + " (" + base + ")", p.tmInv ? trQtyTxt(size) : fmt(size, size >= 100 ? 1 : size >= 1 ? 3 : 4)) + kv(t("Margem") + " (" + ccy + ")", im ? (p.tmInv ? trNum(im, ccy) : fmt(im, 2)) : "—") + kv(t("Taxa de margem"), isFinite(mr) && mr > 0 ? fmt(mr * 100, 2) + "%" : "—", "up") +
        kv(t("Entrada"), fmt(+p.entryPrice, d)) + kv(t("Marca"), isFinite(+p.markPrice) && +p.markPrice ? fmt(+p.markPrice, d) : "—") + kv(t("Liq."), +p.liquidationPrice > 0 ? fmt(+p.liquidationPrice, d) : "—", "liq") + "</div>" +
      '<div class="tpslrow"><span>' + escH(t("TP/SL da posição")) + '</span> <b class="up">' + (ts.tp.length ? ts.tp.map((x) => fmt(x, d)).join(", ") : "--") + '</b> / <b class="dn">' + (ts.sl.length ? ts.sl.map((x) => fmt(x, d)).join(", ") : "--") + '</b>' + ui.icon("pencil-simple", "TP/SL", { sm: true, data: { tpsl: i } }) + "</div>" +
      (rp != null && rp !== "" && isFinite(+rp) ? '<div class="rprow"><span>' + escH(t("PNL realizado")) + ' (' + escH(ccy) + ')</span><b class="' + up(+rp) + '">' + (+rp >= 0 ? "+" : "") + (p.tmInv ? trNum(+rp, ccy) : fmt(+rp, 2)) + "</b></div>" : "") +
      '<div class="l3">' + ui.btn("TP/SL", { sm: true, data: { tpsl: i } }) + ui.btn(t("Fechar"), { sm: true, kind: "bad", data: { close: i } }) + "</div></div>"; }).join("") : '<p class="note">' + escH(t("Nenhuma posição aberta.")) + "</p>";
  else html += ord.length ? ord.map((o: any) => { const i = trData.ord.indexOf(o), trig = trOrdTrig(o), d = decFor(trig || +o.price || 1), close = trOrdClose(o), whole = close && !(+o.amount > 0);
    const wt = String(o.info && (o.info.workingType || o.info.triggerBy || o.info.tpTriggerBy) || "").toUpperCase(), ref = /MARK/.test(wt) ? t("Preço de marca") : t("Último preço");
    const kd = trOrdKind(o), cmp = !trig ? "" : /Take Profit|Stop/.test(kd) ? (/Take Profit/.test(kd) === (o.side === "buy") ? "≤" : "≥")
      : isFinite(trData.price) && trData.mkt && trData.mkt.symbol === o.symbol ? (trig <= trData.price ? "≤" : "≥") : "";
    return '<div class="tr-item tr-ord"><div class="l1"><b class="tr-symlink" data-sym="' + escH(o.symbol) + '">' + escH(trSymTxt(o.symbol)) + '</b><span class="tr-tag">' + trPerpTag(o.symbol) + '</span>' + ui.btn(t("Cancelar"), { sm: true, cls: "cx", data: { cancel: i } }) + "</div>" +
      '<div class="l2o"><span class="' + (o.side === "buy" ? "up" : "dn") + '">' + escH(trOrdKind(o)) + " / " + escH(trOrdAct(o)) + "</span><span>" + escH(trTime(+o.timestamp)) + "</span></div>" +
      (whole ? kv(t("Fechar posição"), escH(t("Sim"))) : kv(t("Quantidade"), String(o.amount ?? "—") + (trInvSym(o.symbol) ? " USD" : "") + (+o.filled ? " · " + escH(t("Executado")) + " " + o.filled : ""))) +
      kv(t("Preço"), +o.price ? fmt(+o.price, d) : escH(t("Mercado"))) + (trig ? kv(t("Condição"), escH(ref) + " " + cmp + " " + fmt(trig, d)) : "") + (close ? kv(t("Somente reduzir"), escH(t("Sim"))) : "") + "</div>"; }).join("")
    : '<p class="note">' + escH(t("Nenhuma ordem aberta.")) + "</p>";
  box.innerHTML = html;
  box.querySelectorAll(".tr-ltabs button").forEach((b) => ((b as HTMLElement).onclick = () => { TR.list = (b as HTMLElement).dataset.l; trUiSave(); trLists(); }));
  box.querySelectorAll("[data-of]").forEach((b) => ((b as HTMLElement).onclick = () => { TR.ordF = (b as HTMLElement).dataset.of; trUiSave(); trLists(); }));
  const so = $("trPosSort") as HTMLSelectElement; if (so) so.onchange = () => { TR.posSort = so.value; trUiSave(); trLists(); };
  const ho = $("trHideOther") as HTMLInputElement; if (ho) ho.onchange = () => { TR.hideOther = ho.checked; trUiSave(); trLists(); };
  box.querySelectorAll(".tr-symlink").forEach((b) => ((b as HTMLElement).onclick = () => trOpenSym((b as HTMLElement).dataset.sym)));
  box.querySelectorAll("[data-close]").forEach((b) => ((b as HTMLElement).onclick = () => trClosePos(trData.pos[+(b as HTMLElement).dataset.close])));
  box.querySelectorAll("[data-tpsl]").forEach((b) => ((b as HTMLElement).onclick = () => trTpslDlg(trData.pos[+(b as HTMLElement).dataset.tpsl])));
  box.querySelectorAll("[data-cancel]").forEach((b) => ((b as HTMLElement).onclick = () => trCancel(trData.ord[+(b as HTMLElement).dataset.cancel])));
}

/* ---------- linhas no gráfico (posição, liquidação, TP/SL, ordens) ---------- */
/* 0.51.1 (Configurações do gráfico › Negociação): mostrar ou não, e lucro/prejuízo em dinheiro, ticks ou % na posição e nos TP/SL */
/* inv (COIN-M): moeda em que o resultado é pago e direção da posição */
function trPnlTxt(diff: number, qty: number, entry: number, mode: string, inv?: { ccy: string; dir: number }): string {
  if (!isFinite(diff) || !isFinite(entry) || entry <= 0) return "";
  const sg = (x: number) => (x >= 0 ? "+" : "");
  if (mode === "pct") { const v = diff / entry * 100; return sg(v) + fmt(v, 2) + "%"; }
  if (mode === "ticks") { const tk = (trData.mkt && trData.mkt.precision && +trData.mkt.precision.price) || 0, step = tk > 0 ? tk : 0;   /* ccxt: precisão em tamanho do tick */ if (!step) return ""; const v = Math.round(diff / step); return sg(v) + v + " ticks"; }
  if (inv){ const x = trInvPnl(Math.abs(qty) || 0, entry, entry + diff * inv.dir, inv.dir); return isFinite(x) ? sg(x) + trNum(x, inv.ccy) + " " + inv.ccy : ""; }
  const v = diff * (Math.abs(qty) || 0); return sg(v) + fmt(v, 2) + " " + ((trData.mkt && trData.mkt.settle) || "USDT");
}
function trLinesFor(symbol: string, lk?: any): any[] {
  if (!trAccs().length || !trData.at) return [];
  if (lk && lk.trShow === false) return [];
  const pnl = !lk || lk.trPnl !== false, mPos = (lk && lk.trPnlPos) || "money", mBr = (lk && lk.trPnlBr) || "money";
  const sp = splitSym(symbol), tk = String(sp.t || ""), perp = /\.P$/i.test(tk), id = tk.replace(/\.P$/i, "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
  const same = (s: string) => trInvSym(s) ? perp && trSymTxt(s) === id : String(s || "").replace(/:USDT$/, "").replace("/", "").toUpperCase() === id && (/:USDT$/.test(s) === perp);
  const out: any[] = [];
  const posL = trData.pos.filter((p: any) => same(p.symbol)), pos0 = posL[0];
  posL.forEach((p: any) => {
    const c = p.side === "long" ? "#26a69a" : "#ef5350", sgn = p.side === "long" ? 1 : -1, mk = +(p.markPrice || trData.price);
    const pl = pnl ? (mPos === "money" && isFinite(+p.unrealizedPnl) ? p.tmInv ? (+p.unrealizedPnl >= 0 ? "+" : "") + trNum(+p.unrealizedPnl, p.settle) + " " + p.settle : ((+p.unrealizedPnl >= 0 ? "+" : "") + fmt(+p.unrealizedPnl, 2) + " " + ((trData.mkt && trData.mkt.settle) || "USDT")) : trPnlTxt((mk - +p.entryPrice) * sgn, +p.contracts, +p.entryPrice, mPos, p.tmInv ? { ccy: p.settle, dir: sgn } : undefined)) : "";
    out.push({ price: +p.entryPrice, color: c, style: 1, width: 2,   /* 0.46.5: linha da operação pontilhada */ title: (p.side === "long" ? "Long " : "Short ") + p.contracts + (p.tmInv ? " USD" : "") + (pl ? " · " + pl : "") });
    if (+p.liquidationPrice > 0) out.push({ price: +p.liquidationPrice, color: "#ff9800", style: 2, width: 1, title: t("Liq.") });
  });
  trData.ord.filter((o: any) => same(o.symbol)).forEach((o: any) => {
    const kd = trOrdKind(o), tg = trOrdTrig(o), tp = /Take Profit/.test(kd) ? tg : 0, sl = !tp && /Stop/.test(kd) ? tg : 0;
    const br = (px: number) => { if (!pnl || !pos0) return ""; const sgn = pos0.side === "long" ? 1 : -1; const x = trPnlTxt((px - +pos0.entryPrice) * sgn, +o.amount || +pos0.contracts, +pos0.entryPrice, mBr, pos0.tmInv ? { ccy: pos0.settle, dir: sgn } : undefined); return x ? " · " + x : ""; };
    if (tp) out.push({ price: +tp, color: "#26a69a", style: 1, width: 1, title: "TP " + (+o.amount ? o.amount : "") + br(+tp) });
    else if (sl) out.push({ price: +sl, color: "#ef5350", style: 1, width: 1, title: "SL " + (+o.amount ? o.amount : "") + br(+sl) });
    else if (o.price) out.push({ price: +o.price, color: o.side === "buy" ? "#4caf50" : "#e57373", style: 3, width: 1, title: (o.side === "buy" ? t("Compra") : t("Venda")) + " " + (o.amount || "") });
  });
  return out.filter((l) => isFinite(l.price) && l.price > 0);
}
/* execuções do ativo (para as marcas no gráfico) */
function trFillsFor(symbol: string): any[] {
  if (!trData.fills || !trData.fillsKey || !trData.mkt || trData.mkt.symbol !== trData.fillsKey) return [];
  const sp = splitSym(symbol), tk = String(sp.t || ""), perp = /\.P$/i.test(tk), id = tk.replace(/\.P$/i, "").replace(/[^A-Z0-9]/gi, "").toUpperCase(), s = trData.fillsKey;
  if (trInvSym(s)) return perp && trSymTxt(s) === id ? trData.fills : [];
  return String(s || "").replace(/:USDT$/, "").replace("/", "").toUpperCase() === id && (/:USDT$/.test(s) === perp) ? trData.fills : [];
}
function trLinesSync(): void { if (typeof panes === "undefined") return; panes.forEach((p: any) => { try { if (p && p.series && p.syncLines) p.syncLines(); } catch (_) {} }); }

/* ---------- miniatura do gráfico no celular (topo ou fundo do painel) ----------
   0.46.2: é o PRÓPRIO gráfico selecionado (mesmas configurações, indicadores e Pine, arrastar e zoom), levado para
   dentro da tela de Negociar enquanto ela está aberta e devolvido ao sair. */
let trMiniCell: HTMLElement | null = null, trMiniNext: Node | null = null;
function trMiniRestore(): void {
  const c = trMiniCell; if (!c) return; trMiniCell = null; const g = $("grid");
  if (!g || !c.isConnected || !c.parentElement || c.parentElement.id !== "trMini") return;
  if (g.querySelector('.cell[data-i="' + c.dataset.i + '"]')){ c.remove(); return; }
  g.insertBefore(c, trMiniNext && trMiniNext.parentNode === g ? trMiniNext : null);
}
function trMini(): void {
  const box = $("trMini"), pane = $("tradePane"), sc = pane && pane.querySelector(".tr-scroll") as HTMLElement; if (!box || !pane || !sc) return;
  const show = !!TR.miniOn && !!window.TM_MOBILE && store.sideTab === "tradePane" && document.body.classList.contains("m-list");
  pane.classList.toggle("mini-bottom", TR.mini === "bottom");
  /* 0.46.3: a miniatura rola junto com a tela (sai de vista ao rolar para baixo), no topo ou no fim da lista */
  if (TR.mini === "bottom"){ if (sc.lastElementChild !== box) sc.appendChild(box); } else if (sc.firstElementChild !== box) sc.insertBefore(box, sc.firstElementChild);
  if (!show){ trMiniRestore(); box.style.display = "none"; return; }
  box.style.display = "block";
  const g = $("grid"), cell = g && g.querySelector('.cell[data-i="' + P.selected + '"]') as HTMLElement | null;
  if (!cell || (trMiniCell === cell && cell.parentElement === box)) return;
  trMiniRestore(); trMiniNext = cell.nextSibling; box.appendChild(cell); trMiniCell = cell;
}

/* ---------- abrir/fechar ---------- */
function trToggle(on?: boolean): void {
  trPane(); store.tradeOpen = on == null ? !store.tradeOpen : on; syncSide(); save();
  if (store.tradeOpen){ trRender(); trPoll(); } trLoop();
}
window.tmTrade = { switch: trSwitch, toggle: trToggle, render: trRender, poll: () => { trData.ordForce = true; return trPoll(); }, lines: trLinesFor, fills: trFillsFor, accounts: trAccounts, mini: trMini, state: () => ({ TR, trData }) };
/* 0.46.0: gráficos e alertas de todas as corretoras do CCXT usam a mesma biblioteca e o mesmo transporte do app */
if (trPlat() && typeof TM_EX !== "undefined" && TM_EX.useCcxt) TM_EX.useCcxt(trLoadLib, trFetch);
if (store.tradeWidth === 360 && !store.trW2){ store.tradeWidth = 560; store.trW2 = 1; }   /* 0.46.2: largura padrão maior (livro ao lado) */
trPane(); trRender(); trLoop();
/* troca de ativo/gráfico selecionado: o painel acompanha */
let trLastSym = ""; setInterval(() => { const s = cur() && cur().symbol; if (s && s !== trLastSym){ trLastSym = s; if (trAccs().length && trPlat()){ trRender(); if (trVisible()) trPoll(); } } }, 700);
setTimeout(() => { if (trAccs().length && trPlat()) trPoll(); }, 2500);
document.addEventListener("visibilitychange", () => { if (!document.hidden) trLoop(); });
