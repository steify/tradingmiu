/* ===================== Bots DCA (0.47.0) =====================
   criação de bots no estilo DCA Bot da 3Commas.
   Windows: botão próprio na barra da direita (painel de configuração no lugar da lista). Android: aba "Bots" dentro
   do Negociar.
   Como funciona: o bot roda NO APARELHO onde a conta da corretora está conectada (as chaves nunca saem dele), enquanto o
   app estiver aberto. Ordem inicial → ordens DCA (limite) em desvios crescentes → TP pelo preço médio/entrada; Stop Loss,
   mover SL para o empate e trailing opcionais. Ao fechar, recomeça quando a condição de entrada voltar a valer.
   O estado de cada operação fica salvo, então o bot retoma depois de fechar e abrir o app. As ordens DCA e o TP
   limite ficam na corretora; TP a mercado, SL, empate e trailing só agem com o app aberto. */

type BotInd = { k: "rsi" | "macd" | "bb" | "chg"; tf: string; p?: number; v?: number; cond?: string; fast?: number; slow?: number; sig?: number; trig?: string; std?: number };
type BotCfg = {
  id: string; name: string; acc: string; pairs: string[]; dir: "long" | "short";
  start: "now" | "ind"; inds: BotInd[];
  amt: number; amtUnit: "quote" | "pct"; entryType: "market" | "limit";
  mode: "order" | "position"; method: "value" | "coin";
  soMax: number; soDev: number; soMult: number; soDevMult: number; soActive: number;
  tpType: "market" | "limit"; tp: number; tpBase: "avg" | "entry";
  slOn: boolean; slType: "market"; slBase: "entry" | "avg"; sl: number;
  beOn: boolean; beAct: number; beExec: number;
  trOn: boolean; trTrig: number; trDist: number;
  on: boolean; deals: Record<string, any>; stats?: { n: number; pnl: number }; at: number;
};
const BOT_LS = "tm-bots";
/* andamento que não coube no armazenamento: vale enquanto o app estiver aberto, para o bot não repetir o que já fez e o stop continuar agindo.
   A configuração continua sendo a gravada, e "desligado" vale de qualquer lado */
const botMem = new Map<string, string>(), botFull = new Set<string>();   /* botFull: a última ordem do par não coube */
function botsAll(): BotCfg[] {
  let l: BotCfg[] = []; try { l = JSON.parse(localStorage.getItem(BOT_LS) || "[]") || []; } catch (_) {}
  return l.map((b) => { const m = botMem.get(b.id); if (!m) return b; const x = JSON.parse(m); return Object.assign(b, { deals: x.deals, stats: x.stats, on: b.on && x.on }); });
}
/* devolve se gravou; sem gravar, nenhuma ordem nova sai (botSend) */
function botsSave(l: BotCfg[]): boolean {
  if (trStore(BOT_LS, JSON.stringify(l))){ botMem.clear(); return true; }
  l.forEach((b) => botMem.set(b.id, JSON.stringify({ deals: b.deals, stats: b.stats, on: b.on }))); return false;
}
function botList1(b: BotCfg): BotCfg[] { const l = botsAll(), i = l.findIndex((x) => x.id === b.id); if (i >= 0) l[i] = b; else l.push(b); return l; }
function botPut(b: BotCfg): boolean { return botsSave(botList1(b)); }
/* mudança feita pela pessoa (formulário, iniciar): se não couber, nada muda e ela é avisada */
function botEdit(b: BotCfg): boolean { if (trStore(BOT_LS, JSON.stringify(botList1(b)))){ botMem.clear(); return true; } return false; }
const botStopping = new Map<string, number>();   /* contas com bot sendo encerrado (e quantos): a chave ainda é necessária */
function botNew(): BotCfg {
  const acc = trAcc(), cs = trChartSym();
  return { id: "b" + Date.now().toString(36), name: "", acc: acc ? acc.id : "", pairs: cs ? [cs.id + (cs.perp ? ".P" : "")] : [], dir: "long",
    start: "now", inds: [], amt: 20, amtUnit: "quote", entryType: "market", mode: "order", method: "value",
    soMax: 5, soDev: 1, soMult: 1.5, soDevMult: 1.2, soActive: 2, tpType: "limit", tp: 1.5, tpBase: "avg",
    slOn: false, slType: "market", slBase: "avg", sl: 10, beOn: false, beAct: 1, beExec: 0.2, trOn: false, trTrig: 1.5, trDist: 0.5,
    on: false, deals: {}, stats: { n: 0, pnl: 0 }, at: Date.now() };
}
/* par do app (BTCUSDT.P / ETHUSDT) → símbolo CCXT e tipo de mercado */
function botSym(pair: string): { sym: string; kind: "swap" | "spot" } {
  const perp = /\.P$/i.test(pair), id = pair.replace(/\.P$/i, "").replace(/^[A-Z0-9_]+:/, "").toUpperCase();
  const m = id.match(/^(.+?)(USDT|USDC|FDUSD|BUSD|USD|BTC|ETH)$/); const base = m ? m[1] : id, quote = m ? m[2] : "USDT";
  return { sym: base + "/" + quote + (perp ? ":" + quote : ""), kind: perp ? "swap" : "spot" };
}
/* plano das ordens: ordem inicial + DCA (tamanho e desvio acumulado), para o resumo e para o motor */
function botPlan(b: BotCfg, price: number, avail?: number): { orders: { i: number; dev: number; quote: number }[]; total: number; maxDrop: number; lastStep: number } {
  const base = b.amtUnit === "pct" ? (avail || 0) * b.amt / 100 : (b.method === "coin" ? b.amt * (price || 0) : b.amt);
  const orders = [{ i: 0, dev: 0, quote: base }]; let dev = 0, step = b.soDev, size = base, pos = base, lastStep = 0;
  for (let i = 1; i <= b.soMax; i++){
    dev += step; lastStep = step;
    size = b.mode === "position" ? pos * b.soMult : (i === 1 ? base : size * b.soMult);
    orders.push({ i, dev, quote: size }); pos += size; step *= b.soDevMult;
  }
  return { orders, total: orders.reduce((s, o) => s + o.quote, 0), maxDrop: dev, lastStep };
}

/* ---------- indicadores (velas fechadas) ---------- */
function botRsi(c: number[], p: number): number[] { const out: number[] = []; let g = 0, l = 0;
  for (let i = 1; i < c.length; i++){ const d = c[i] - c[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= p){ g += up; l += dn; if (i === p){ g /= p; l /= p; out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); } continue; }
    g = (g * (p - 1) + up) / p; l = (l * (p - 1) + dn) / p; out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
  return out; }
function botEma(c: number[], p: number): number[] { const k = 2 / (p + 1), out: number[] = []; let e = NaN;
  c.forEach((x, i) => { e = i === 0 ? x : x * k + e * (1 - k); out[i] = e; }); return out; }
function botCross(a0: number, a1: number, b0: number, b1: number, cond: string): boolean {
  if (cond === "lt") return a1 < b1; if (cond === "gt") return a1 > b1;
  if (cond === "xup") return a0 <= b0 && a1 > b1; if (cond === "xdn") return a0 >= b0 && a1 < b1; return false; }
async function botIndOk(ex: any, sym: string, ind: BotInd): Promise<boolean> {
  const ohlc: any[] = await ex.fetchOHLCV(sym, ind.tf, undefined, 250); if (!ohlc || ohlc.length < 40) return false;
  const c = ohlc.slice(0, -1).map((r) => +r[4]); const n = c.length - 1;   /* só velas fechadas */
  if (ind.k === "rsi"){ const r = botRsi(c, ind.p || 14), v = ind.v ?? 30; return botCross(r[n - 1], r[n], v, v, ind.cond || "lt"); }
  if (ind.k === "macd"){ const f = botEma(c, ind.fast || 12), s = botEma(c, ind.slow || 26), m = c.map((_, i) => f[i] - s[i]), sg = botEma(m, ind.sig || 9);
    const trigOk = ind.trig === "gt0" ? m[n] > 0 : ind.trig === "lt0" ? m[n] < 0 : true; return trigOk && botCross(m[n - 1], m[n], sg[n - 1], sg[n], ind.cond || "xup"); }
  if (ind.k === "bb"){ const p = ind.p || 20, k = ind.std || 2, band = (i: number) => { const w = c.slice(i - p + 1, i + 1), mu = w.reduce((a, x) => a + x, 0) / p, sd = Math.sqrt(w.reduce((a, x) => a + (x - mu) * (x - mu), 0) / p); return ind.trig === "upper" ? mu + k * sd : mu - k * sd; };
    return botCross(c[n - 1], c[n], band(n - 1), band(n), ind.cond || "xup"); }
  if (ind.k === "chg"){ const o = +ohlc[ohlc.length - 2][1], ch = (c[n] - o) / o * 100, v = ind.v ?? -2; return v < 0 ? ch <= v : ch >= v; }
  return false;
}

/* ---------- motor ---------- */
const BOT_WIN = Math.random().toString(36).slice(2);
let botTimer: any = 0, botBusy = false, botNow = "", botRun: Promise<any> = Promise.resolve(), botLast = 0;   /* botNow: o bot sendo cuidado agora */
/* uma janela só roda os bots (o Windows pode ter várias janelas abertas) */
function botLeader(): boolean { if (!trHeadNo) return !trHeadOff();
  try { const l = JSON.parse(localStorage.getItem("tm-bot-lock") || "null"); const now = Date.now();
  if (!l || l.w === BOT_WIN || now - l.at > 25000){ trStore("tm-bot-lock", JSON.stringify({ w: BOT_WIN, at: now })); return true; } return false; } catch (_) { return true; } }
function botLog(b: BotCfg, d: any, msg: string): void { (d.log = d.log || []).unshift({ at: Date.now(), msg }); d.log.length = Math.min(d.log.length, 30); }
function botPnlPct(dir: string, avg: number, px: number): number { return avg ? (dir === "long" ? (px - avg) / avg : (avg - px) / avg) * 100 : 0; }
async function botTick(): Promise<void> {
  if (!trPlat()) return; await trHeadReady(); if (botBusy) return; const L = botsAll().filter((b) => b.on); if (!L.length) return;
  if (!botLeader()){ trHeadWake(); return; } botBusy = true; botLast = Date.now();
  const beat = setInterval(botLeader, 5000);   /* um ciclo demorado não deixa outra janela assumir no meio */
  try { for (const b of L){ for (const pair of b.pairs){ if (!botLeader()) return; botNow = b.id;
    try { const run = botStep(b.id, pair); botRun = run.catch(() => {}); await run; } catch (e) { if (trHeadOff()) return; const bb = botsAll().find((x) => x.id === b.id); if (bb){ const d = bb.deals[pair] = bb.deals[pair] || { phase: "wait" }; d.err = trErr(e); botPut(bb); } } } } }
  finally { clearInterval(beat); botBusy = false; botNow = ""; botRenderSoon(); }
}
/* d.out: ordens cujo resultado ainda não se sabe. Cada uma é gravada ANTES do envio, com o identificador; enquanto houver uma
   sem confirmação, o bot não envia outra do mesmo papel. entry = inicial, so = DCA, tp = alvo, exit = saída a mercado */
type BotOut = { role: "entry" | "so" | "tp" | "exit"; cid: string; at: number; type: string; q: number; p?: number; i?: number; miss?: number };
interface BotCx { id: string; pair: string; b: BotCfg; acc: TrAcc; ex: any; sym: string; d: any; prm: (reduce: boolean) => any; save: () => boolean }
const botHas = (d: any, role: string) => (d.out || []).some((x: BotOut) => x.role === role);
/* quanto o bot tem na mão: o que entrou menos o que já saiu */
function botSum(d: any): void { const S = (L: any[]) => (L || []).reduce((s, f) => s + f.q, 0), q = S(d.fills), c = (d.fills || []).reduce((s: number, f: any) => s + f.q * f.p, 0);
  d.avg = q ? c / q : 0; d.qty = +Math.max(0, q - S(d.exits)).toFixed(12); }
/* a ordem foi aceita (na hora ou achada depois): registra no lugar certo */
function botTook(d: any, w: BotOut, id: string): void {
  if (w.role === "entry"){ d.phase = "entry"; d.entryId = id; d.entryAt = w.at; d.entryQ = w.q; d.entryType = w.type; }
  else if (w.role === "so"){ (d.so = d.so || []).push({ id, i: w.i, p: w.p, q: w.q }); d.soNext = Math.max(d.soNext || 1, (w.i || 0) + 1); }
  else if (w.role === "tp"){ d.tpId = id; d.tpPx = w.p; d.tpQty = w.q; }
  else { d.exitId = id; d.exitQ = w.q; }
}
/* sem espaço, o alvo limite não vai para a corretora: botStep fecha a mercado enquanto o par estiver em botFull */
function botRoom(c: BotCx): boolean { const k = c.id + "|" + c.pair, ok = trRoom(); if (ok) botFull.delete(k); else botFull.add(k); return ok; }
/* o resultado de uma ordem que já saiu nunca se perde: se outra janela assumiu no meio, fica num recado que botResolve lê ("" = recusada) */
const botLateK = (c: { id: string; pair: string }, w: BotOut) => ["tm-bot-late", c.id, c.pair, w.role, w.at, w.cid].join("|");
function botSettle(c: BotCx, w: BotOut, id: string): void { if (trHeadOff()) trStore(botLateK(c, w), id); c.save(); }
async function botSend(c: BotCx, role: BotOut["role"], type: string, side: string, q: number, p?: number, i?: number): Promise<void> {
  const { d, ex, sym } = c; if (role !== "exit"){ const cur = botsAll().find((x) => x.id === c.id); if (!cur || !cur.on) return; }   /* parado no meio do ciclo: não abre mais nada */
  const w: BotOut = { role, cid: trCid(ex, true), at: Date.now(), type, q, p, i }, drop = () => { d.out = (d.out || []).filter((x: BotOut) => x !== w); };
  d.out = (d.out || []).concat(w); const kept = c.save();
  if (role !== "exit" && !(kept && botRoom(c))){ drop(); c.save(); throw new Error(trNoRoom()); }   /* a saída vai mesmo assim: protege a posição */
  let sent = false;
  try { const o = await trSend(ex, sym, type, side, q, p, c.prm(role === "tp" || role === "exit"), w.cid); drop(); botTook(d, w, String(o.id)); sent = true; botSettle(c, w, String(o.id)); }
  catch (e) { if (sent) throw e; if ((e as any).tmUnsure) toast(t("Bot"), t("{0}: a corretora não confirmou uma ordem. O bot não envia outra até confirmar; confira na corretora.", c.pair)); else { drop(); botSettle(c, w, ""); } c.save(); throw e; }
}
/* procura as ordens sem confirmação. Só desiste quando a corretora diz, três vezes e depois de 2 min, que a ordem não existe
   (na Gate a busca só alcança ordens recentes: lá espera a pessoa conferir) */
async function botResolve(c: BotCx): Promise<void> {
  for (const w of ((c.d.out || []) as BotOut[]).slice()){
    const drop = () => { c.d.out = c.d.out.filter((x: BotOut) => x !== w); }, lk = botLateK(c, w), late = localStorage.getItem(lk);
    if (late != null){ drop(); if (late) botTook(c.d, w, late); if (c.save()) localStorage.removeItem(lk); continue; }
    const f = await trFindOrder(c.ex, c.sym, w.cid);
    if (f.o){ drop(); botTook(c.d, w, String(f.o.id)); botLog(c.b, c.d, t("Ordem confirmada na corretora")); }
    else if (f.none && c.ex.id !== "gate" && Date.now() - w.at > 120000 && (w.miss = (w.miss || 0) + 1) >= 3){ drop(); botLog(c.b, c.d, t("A ordem sem confirmação não chegou à corretora")); }
  }
  if ((c.d.out || []).length) c.d.err = t("Ordem sem confirmação: o bot espera a corretora confirmar. Confira na corretora."); c.save();
}
/* como a ordem ficou → o que ela executou, no preço dela */
const botFill = (st: any, p: number) => ({ q: +(st && st.filled) || 0, p: +(st && (st.average || st.price)) || p });
function botSoDone(c: BotCx, so: any, st: any): void { const { d } = c, f = botFill(st, so.p); d.so = d.so.filter((x: any) => x.id !== so.id);
  const q = f.q || (st.status === "closed" ? so.q : 0); if (!q) return; d.fills.push({ p: f.p, q, i: so.i }); botSum(d);
  botLog(c.b, d, t("Ordem DCA {0} executada", so.i)); const side = c.b.dir === "long" ? "buy" : "sell"; trNotify(c.acc, side, { symbol: c.sym, side, amount: q, id: "bot-" + so.id }, st); }
/* o TP terminou (executado, ou cancelado com parte executada) */
function botTpDone(c: BotCx, st: any): void { const { d } = c, f = botFill(st, d.tpPx), q = f.q || (st.status === "closed" ? d.tpQty : 0); if (q) (d.exits = d.exits || []).push({ p: f.p, q }); d.tpId = ""; d.tpPx = 0; d.tpQty = 0; botSum(d); }
/* operações salvas até a 0.59.0 guardavam a quantidade em contratos: passam para moeda uma vez só (d.u = 1) */
function botUnit(ex: any, sym: string, d: any): void {
  if (d.u === 1) return; const c = trCs(ex, sym); d.u = 1; if (c === 1 || !d.phase || d.phase === "wait") return;
  ["qty", "tpQty", "entryQ", "exitQ"].forEach((k) => { if (d[k]) d[k] = trTidy(+d[k] * c); });
  (d.fills || []).concat(d.so || [], d.exits || [], d.out || []).forEach((x: any) => { x.q = trTidy(+x.q * c); });
}
/* a conta sumiu do aparelho: o bot não consegue mais cuidar da posição, e isso precisa aparecer */
const botTold = new Set<string>();
function botNoAcc(b: BotCfg, pair: string): never {
  const d = b.deals[pair], k = b.id + "|" + pair, msg = t("A conta deste bot não está conectada neste aparelho.");
  if (d && d.phase && d.phase !== "wait" && !botTold.has(k)){ botTold.add(k); trWarn(t("Atenção: confira o bot"), [pair + ": " + msg, t("Confira ordens e posição na corretora.")]); }
  throw new Error(msg);
}
async function botStep(id: string, pair: string): Promise<void> {
  const b = botsAll().find((x) => x.id === id); if (!b || !b.on) return;
  const acc = trAccs().find((a) => a.id === b.acc); if (!acc) return botNoAcc(b, pair);
  const { sym, kind } = botSym(pair), ex = await trEx(acc, kind); if (!ex.markets || !ex.markets[sym]) throw new Error(t("Este ativo não existe nesta corretora ({0}).", trExName(acc)));
  const d: any = b.deals[pair] = b.deals[pair] || { phase: "wait" }; d.err = ""; botUnit(ex, sym, d);
  const c: BotCx = botCx(b, acc, ex, sym, pair, d, kind), save = c.save;
  if ((d.out || []).length) await botResolve(c);
  await botHedge(c);
  const tk = await ex.fetchTicker(sym), px = +(tk.last || tk.close); if (!(px > 0)) throw new Error(t("Sem cotação")); d.px = px;
  const long = b.dir === "long", side = long ? "buy" : "sell", closeSide = long ? "sell" : "buy", fut = kind === "swap";
  if (d.phase === "wait"){
    if (d.held) return;   /* a posição anterior sumiu por fora: espera a pessoa iniciar de novo */
    if (botHas(d, "entry")){ save(); return; }
    /* plano vencido ou menor: a operação aberta segue até o fim (não chega aqui), mas outra não começa */
    if (typeof planBotRuns === "function" && !planBotRuns(id)){ d.waitMsg = planLogged() ? t("Limite do plano: o bot não começa outra operação.") : t("Sem conta conectada: o bot não começa outra operação até você entrar."); save(); return; }
    d.waitMsg = "";
    if (b.start === "ind" && b.inds.length){ for (const ind of b.inds){ if (!(await botIndOk(ex, sym, ind))){ d.waitMsg = t("Aguardando a condição de entrada"); save(); return; } } }
    if (fut && d.hedge !== true && (await botPos(ex, sym)).some((x) => x.side && x.side !== b.dir)){ d.waitMsg = t("Há posição contrária neste par: em modo One-way uma anularia a outra. O bot espera ela fechar."); save(); return; }
    let avail = NaN; if (b.amtUnit === "pct"){ const bal = await ex.fetchBalance(); const q = (ex.markets[sym].quote || "USDT"); avail = +(bal.free && bal.free[q]) || 0; }
    const plan = botPlan(b, px, avail), qty = +ex.amountToPrecision(sym, plan.orders[0].quote / px);
    if (!(qty > 0)) throw new Error(t("Valor por operação pequeno demais para este ativo."));
    d.plan = plan.orders; d.planPx = px;
    if (b.entryType === "limit"){ await botSend(c, "entry", "limit", side, qty, +ex.priceToPrecision(sym, long ? +(tk.bid || px) : +(tk.ask || px))); if ((d as any).phase === "entry") botLog(b, d, t("Ordem inicial (limite) enviada")); save(); return; }
    await botSend(c, "entry", "market", side, qty);
  }
  if (d.phase === "entry"){
    let st: any = null; try { st = await trFetchOrder(ex, d.entryId, sym); } catch (_) {}
    const late = Date.now() - d.entryAt > 120000, mkt = d.entryType === "market";
    if (!st && mkt) st = { status: "closed", average: px, filled: d.entryQ };   /* a mercado e aceita: vale a quantidade pedida */
    else if (late && !(st && (st.status === "closed" || trGone(st)))) st = await trCancelSure(ex, d.entryId, sym);   /* ela pode ter executado na hora do cancelamento */
    const f = botFill(st, px); if (st && st.status === "closed" && !f.q) f.q = d.entryQ || 0;
    if (st && (st.status === "closed" || trGone(st) || (mkt && !st.status)) && f.q > 0){
      Object.assign(d, { phase: "open", fills: [{ p: f.p, q: f.q, i: 0 }], exits: [], entry: f.p, so: [], soNext: 1, peak: 0, beOn: false, opened: Date.now(), tpId: "", tpPx: 0, tpQty: 0, exitId: "", closing: "" });
      botSum(d); botLog(b, d, t("Ordem inicial executada a {0}", fmt(f.p, decFor(f.p)))); trNotify(acc, side, { symbol: sym, side, amount: f.q, id: "bot-" + id + "-" + d.opened }, { average: f.p, filled: f.q }); save(); }
    else if (trGone(st)){ d.phase = "wait"; botLog(b, d, t("Ordem inicial não executada em 2 min: cancelada")); save(); return; }
    else { save(); return; }
  }
  if (d.phase !== "open") return;
  /* a posição sumiu por fora? Uma leitura vazia pode ser falha da corretora: vale a segunda seguida, ou a quinta se o alvo ou uma DCA não pôde ser conferido */
  let blind = false;
  const gone = async () => { let ps: any[]; try { ps = await botPos(ex, sym); } catch (_) { d.goneN = 0; return false; }
    if (!ex.has.fetchPositions || Date.now() - d.opened <= 30000 || ps.some((x) => !x.side || x.side === b.dir)){ d.goneN = 0; return false; }
    d.goneN = (d.goneN || 0) + 1; return d.goneN >= (blind ? 5 : 2); };
  if (d.closing && fut && d.qty > 0 && !d.exitId && !botHas(d, "exit") && await gone()) d.closing = "ext";   /* a posição foi fechada por fora no meio da saída */
  if (d.closing) return botCloseDeal(c, d.closing, px);   /* uma saída começada vai até o fim, mesmo se o preço voltar */
  /* 1) o que já aconteceu na corretora */
  for (const so of (d.so || []).slice()){
    let st: any = null; try { st = await trFetchOrder(ex, so.id, sym); } catch (_) { blind = true; }
    if (st && (st.status === "closed" || trGone(st))) botSoDone(c, so, st);
  }
  if (d.tpId){ let st: any = null; try { st = await trFetchOrder(ex, d.tpId, sym); } catch (_) { blind = true; } if (st && (st.status === "closed" || trGone(st))) botTpDone(c, st); }
  botSum(d); save();
  /* 2) proteção: vem antes de qualquer ordem nova, para uma recusa da corretora não deixar a posição sem stop */
  const pnl = botPnlPct(b.dir, d.avg, px), ref = b.tpBase === "entry" ? d.entry : d.avg, tpPx = +ex.priceToPrecision(sym, ref * (long ? 1 + b.tp / 100 : 1 - b.tp / 100));
  let left = 0; try { left = +ex.amountToPrecision(sym, d.qty); } catch (_) {}
  let reason = !(left > 0) ? "tpdone" : "";   /* sobra menor que o mínimo da corretora também conta como fechada */
  if (!reason && b.trOn){ if (pnl >= b.trTrig) d.peak = Math.max(d.peak || 0, pnl); if (d.peak && d.peak - pnl >= b.trDist) reason = "tp"; }
  else if (!reason && (b.tpType === "market" || (botFull.has(id + "|" + pair) && !botHas(d, "tp") && !(d.tpId && d.tpPx === tpPx && Math.abs((d.tpQty || 0) - d.qty) <= 1e-12)))){   /* sem espaço para gravar, o alvo limite não é enviado: o app fecha a mercado */ if (long ? px >= tpPx : px <= tpPx) reason = "tp"; }
  if (!reason && b.beOn && pnl >= b.beAct) d.beOn = true;
  if (!reason && (b.slOn || d.beOn)){
    const slRef = b.slBase === "entry" ? d.entry : d.avg; let slPx = b.slOn ? slRef * (long ? 1 - b.sl / 100 : 1 + b.sl / 100) : (long ? -Infinity : Infinity);
    if (d.beOn){ const be = d.avg * (long ? 1 + b.beExec / 100 : 1 - b.beExec / 100); slPx = long ? Math.max(slPx, be) : Math.min(slPx, be); }
    d.slPx = slPx; if (long ? px <= slPx : px >= slPx) reason = d.beOn && (long ? slPx >= d.avg : slPx <= d.avg) ? "be" : "sl";
  }
  /* posição fechada fora do bot (futuros) */
  if (!reason && fut){ if (await gone()) reason = "ext"; else if (d.goneN){ save(); return; } }   /* na dúvida, nenhuma ordem nova */
  if (reason) return botCloseDeal(c, reason, px);
  /* 3) ordens novas: um erro numa delas aparece no bot, mas não impede as outras */
  const errs: string[] = [], tryDo = async (fn: () => Promise<void>) => { try { await fn(); return true; } catch (e) { errs.push(trErr(e)); return false; } };
  while (!botHas(d, "so") && (d.so || []).length < Math.max(1, b.soActive) && d.soNext <= b.soMax){
    const pl = (d.plan || [])[d.soNext]; if (!pl) break;
    const p0 = d.entry * (long ? 1 - pl.dev / 100 : 1 + pl.dev / 100), n0 = d.soNext;
    const good = await tryDo(async () => {
      const lp = +ex.priceToPrecision(sym, p0); let q = 0; try { q = +ex.amountToPrecision(sym, b.method === "coin" ? pl.quote / (d.planPx || d.entry) : pl.quote / p0); } catch (_) {}   /* moeda fixa: mesma quantidade × multiplicador; valor fixo: mesmo valor em USDT */
      if (!(q > 0)) d.soNext++; else await botSend(c, "so", "limit", side, q, lp, d.soNext); });
    if (!good || d.soNext === n0) break;
  }
  if (!b.trOn && b.tpType === "limit" && !botHas(d, "tp") && (!d.tpId || d.tpPx !== tpPx || Math.abs((d.tpQty || 0) - d.qty) > 1e-12)) await tryDo(async () => {
    if (!botRoom(c)) throw new Error(trNoRoom());   /* sem lugar para o alvo novo, o antigo fica */
    if (d.tpId){ const st = await trCancelSure(ex, d.tpId, sym); if (!st || !(st.status === "closed" || trGone(st))) throw new Error(t("O take profit antigo ainda não foi cancelado; o bot tenta de novo.")); botTpDone(c, st); save(); }
    const q = +ex.amountToPrecision(sym, d.qty); if (!(d.qty > 0) || !(q > 0)) return;
    await botSend(c, "tp", "limit", closeSide, q, tpPx); if (d.tpId){ d.tpQty = d.qty; save(); } });
  if (errs.length) d.err = errs[0]; save();
}
function botCx(b: BotCfg, acc: TrAcc, ex: any, sym: string, pair: string, d: any, kind: string): BotCx {
  const fut = kind === "swap";
  return { id: b.id, pair, b, acc, ex, sym, d,
    prm: (reduce) => { const o: any = {}; if (fut && d.hedge) o.hedged = true; if (fut && reduce) o.reduceOnly = true; return o; },
    save: () => { if (trHeadOff()) throw new Error("outra janela assumiu");   /* nada mais é gravado nem enviado daqui; a ordem em andamento já está gravada em d.out */
      const cur = botsAll().find((x) => x.id === b.id); if (!cur) return false; cur.deals[pair] = d; if (b.stats) cur.stats = b.stats; return botPut(cur); } };
}
/* modo de posição da conta do bot (não o da conta aberta na tela). Para abrir, precisa estar confirmado; com posição aberta o modo não
   muda na corretora, então na falha vale o da entrada ou o que a própria posição diz — o stop não pode depender dessa consulta */
async function botHedge(c: BotCx): Promise<void> {
  const { d, acc, ex, sym, b } = c; if (!/:/.test(sym)) return;
  if (d.phase === "wait"){ d.hedge = await trHedgeOpen(acc, ex, sym); return; }
  if (d.hedge != null) return;
  try { const h = await trHedge(acc, ex, sym); if (h != null){ d.hedge = h; return; } } catch (_) {}
  try { const p = (await ex.fetchPositions([sym])).find((x: any) => x.symbol === sym && x.side === b.dir && Math.abs(+x.contracts || 0) > 0); if (p) d.hedge = p.hedged === true || /^(LONG|SHORT)$/i.test(String((p.info && p.info.positionSide) || "")); } catch (_) {}
}
/* posições abertas no par */
async function botPos(ex: any, sym: string): Promise<any[]> { return ex.has.fetchPositions ? (await ex.fetchPositions([sym])).filter((x: any) => x.symbol === sym && Math.abs(+x.contracts || 0) > 0) : []; }
async function botCloseDeal(c: BotCx, reason: string, px: number): Promise<void> {
  const { b, acc, ex, sym, d } = c, long = b.dir === "long", closeSide = long ? "sell" : "buy"; d.closing = reason; c.save();
  /* o que executou antes do cancelamento entra na conta da posição */
  for (const so of (d.so || []).slice()){ const st = await trCancelSure(ex, so.id, sym); if (st && (st.status === "closed" || trGone(st))) botSoDone(c, so, st); }
  if (d.tpId){ const st = await trCancelSure(ex, d.tpId, sym); if (st && (st.status === "closed" || trGone(st))) botTpDone(c, st); }
  botSum(d);
  /* parecia fechada por fora, mas foi o alvo do próprio bot que executou */
  if (reason === "ext" && (d.exits || []).length && !(d.qty > 1e-12)) d.closing = reason = "tpdone";
  c.save();
  if (reason !== "ext" && d.qty > 0){
    if (botHas(d, "exit")) return;   /* saída enviada, ainda sem confirmação: não vende de novo */
    if (!d.exitId){ let q = 0; try { q = +ex.amountToPrecision(sym, d.qty); } catch (_) {} if (q > 0) await botSend(c, "exit", "market", closeSide, q); }
    if (d.exitId){
      let st: any = null; try { st = await trFetchOrder(ex, d.exitId, sym); } catch (_) {}
      const f = botFill(st, px), part = trGone(st) && f.q < d.exitQ * 0.999; if (!part) f.q = d.exitQ;
      if (f.q) (d.exits = d.exits || []).push(f); d.exitId = ""; botSum(d); c.save(); if (part) return;   /* executou só uma parte: o próximo ciclo fecha o resto */
    }
  }
  if ((d.so || []).length || (d.out || []).length || (d.tpId && reason !== "ext")){ d.err = t("Ainda há ordem do bot aberta na corretora; ele tenta cancelar de novo."); c.save(); return; }
  const X: any[] = d.exits || [], xq = X.reduce((s, f) => s + f.q, 0), exitPx = xq ? X.reduce((s, f) => s + f.q * f.p, 0) / xq : px, qty = reason === "ext" ? d.qty || xq : xq;
  const pnl = (long ? exitPx - d.avg : d.avg - exitPx) * qty;
  const stats = b.stats || { n: 0, pnl: 0 }; if (reason !== "ext"){ stats.n++; stats.pnl += pnl; }
  const lab: Record<string, string> = { tp: "Take profit", tpdone: "Take profit", sl: "Stop loss", be: "Empate (breakeven)", ext: t("Fechada fora do bot") };
  const kind = reason === "sl" ? "sl" : reason === "ext" ? "close" : "tp";
  trNotify(acc, kind, { symbol: sym, side: b.dir, amount: qty, id: "bot-" + b.id + "-" + d.opened + "-x" }, { average: exitPx, filled: qty });
  const nd: any = { phase: "wait", log: d.log || [], last: { at: Date.now(), reason: lab[reason] || reason, pnl, avg: d.avg, exit: exitPx, n: (d.fills || []).length } };
  botLog(b, nd, (lab[reason] || reason) + " · " + (pnl >= 0 ? "+" : "") + fmt(pnl, 2));
  const cur = botsAll().find((x) => x.id === b.id); if (!cur) return; cur.deals[c.pair] = nd; cur.stats = stats;
  /* fechada por fora (à mão, ou anulada por ordem contrária): abrir de novo sozinho repetiria compra e venda só gastando taxas */
  if (reason === "ext"){ nd.held = t("Parado: a posição foi fechada fora do bot. Inicie de novo para ele voltar a operar.");
    if (cur.pairs.every((x) => cur.deals[x] && cur.deals[x].held)) cur.on = false;
    trWarn(t("Atenção: confira o bot"), [t("{0}: a posição foi fechada fora do bot, à mão ou por uma ordem contrária. O bot não abre outra até você iniciar de novo.", c.pair), t("Confira ordens e posição na corretora.")]); }
  botPut(cur);
}
/* parar o bot: cancela as ordens DCA pendentes; a posição aberta fica (pode fechar pelo botão) */
async function botStop(id: string, closePos: boolean): Promise<void> { botWarns(await trHeadDo("stop", id, closePos)); botRender(); }
type BotWarn = [string, string[]];
function botWarns(W: BotWarn[]): void { (W || []).forEach((w) => trWarn(w[0], w[1])); }
/* na janela que tem a trava. Um "Parar" por vez em cada bot: o segundo relê a posição depois do primeiro e não vende de novo */
const botStopQ = new Map<string, Promise<any>>();
async function botStopHere(id: string, closePos: boolean): Promise<BotWarn[]> {
  const b0 = botsAll().find((x) => x.id === id), W: BotWarn[] = []; if (!b0) return W;
  b0.on = false; if (!botPut(b0)) W.push([t("Atenção: confira o bot"), [t("Não houve espaço para gravar a parada: o bot pode voltar ligado quando o app reabrir. Libere espaço e pare-o de novo.")]]);
  const a = b0.acc, n = (d: number) => { const v = (botStopping.get(a) || 0) + d; if (v > 0) botStopping.set(a, v); else botStopping.delete(a); };
  n(1); const run = (botStopQ.get(id) || Promise.resolve()).catch(() => {}).then(() => botStop0(id, closePos, W)); botStopQ.set(id, run);
  try { await run; } finally { n(-1); if (botStopQ.get(id) === run) botStopQ.delete(id); }
  return W;
}
async function botStop0(id: string, closePos: boolean, W: BotWarn[]): Promise<void> {
  const warn = (l: string[]) => { W.push([t("Atenção: confira o bot"), l]); };
  /* espera o ciclo em andamento deste bot terminar; fechar por cima dele poderia vender duas vezes */
  for (const end = Date.now() + 300000; botNow === id && Date.now() < end;) await Promise.race([botRun, trWait(5000)]);
  if (botNow === id){ warn([t("Confira ordens e posição na corretora.")]); return; }
  const b = botsAll().find((x) => x.id === id); if (!b) return;
  const acc = trAccs().find((a) => a.id === b.acc);
  if (!acc){ botRender(); if (Object.values(b.deals || {}).some((d: any) => d.phase && d.phase !== "wait")) warn([t("A conta deste bot não está conectada neste aparelho."), t("Confira ordens e posição na corretora.")]); return; }
  for (const pair of b.pairs){ const d = b.deals[pair]; if (!d) continue; const { sym, kind } = botSym(pair);
    try { const ex = await trEx(acc, kind), c = botCx(b, acc, ex, sym, pair, d, kind); botUnit(ex, sym, d); if ((d.out || []).length) await botResolve(c);
      /* um envio recente ainda sem resposta (rede lenta, janela travada): espera ele aparecer, senão a posição ficaria aberta com o bot desligado */
      for (let i = 0; i < 6 && (d.out || []).some((w: BotOut) => Date.now() - w.at < 60000); i++){ await trWait(2000); await botResolve(c); }
      if (d.phase !== "wait") await botHedge(c);
      if (d.phase === "entry" && d.entryId){ const st = await trCancelSure(ex, d.entryId, sym), f = botFill(st, d.planPx);
        if (st && f.q > 0) { Object.assign(d, { phase: "open", fills: [{ p: f.p, q: f.q, i: 0 }], exits: [], entry: f.p, so: [], soNext: 1, peak: 0, beOn: false, opened: Date.now(), tpId: "", tpPx: 0, tpQty: 0, exitId: "", closing: "" }); botSum(d); }
        else if (trGone(st)) d.phase = "wait"; }
      if (closePos && d.phase === "open"){ const tk = await ex.fetchTicker(sym); await botCloseDeal(c, "sl", +tk.last); }
      else { for (const so of (d.so || []).slice()){ const st = await trCancelSure(ex, so.id, sym); if (st && (st.status === "closed" || trGone(st))) botSoDone(c, so, st); } c.save(); }
      const now: any = (botsAll().find((x) => x.id === id) || b).deals[pair] || {};
      if ((now.out || []).length || (now.so || []).length || now.phase === "entry" || (closePos && now.phase === "open")) warn([t("{0}: nem todas as ordens do bot foram confirmadas como encerradas. Confira ordens e posição na corretora.", pair)]);
    } catch (e) { const cur = botsAll().find((x) => x.id === id); if (cur && !trHeadOff()){ cur.deals[pair] = d; botPut(cur); } warn([pair + ": " + trErr(e), t("Confira ordens e posição na corretora.")]); } }
  botRender();
}
/* ligar, mudar e excluir também passam pela janela que tem a trava: outra poderia gravar por cima com dados atrasados */
async function botStartHere(id: string, only: string[] | null = null): Promise<boolean> {
  while (botStopQ.has(id)) await botStopQ.get(id).catch(() => {});
  const cur = botsAll().find((x) => x.id === id); if (!cur) return true;
  /* só os pares parados que a pessoa confirmou, sem mexer nos outros. Se o bot foi desligado com a confirmação aberta, continua desligado */
  if (only || cur.on){ const H = cur.on && only ? only.map((x) => (cur.deals || {})[x]).filter((d: any) => d && d.held) as any[] : []; if (!H.length) return true; H.forEach((d) => { d.held = ""; }); if (!botEdit(cur)) return false; botTick(); return true; }
  /* a pessoa já conferiu as ordens sem confirmação; as que deixaram recado com o número são conhecidas e continuam sendo cuidadas */
  const read: string[] = [];
  Object.entries(cur.deals || {}).forEach(([pair, d]: [string, any]) => { (d.out || []).forEach((w: BotOut) => { const k = botLateK({ id, pair }, w), late = localStorage.getItem(k); if (late != null) read.push(k); if (late) botTook(d, w, late); }); d.out = []; d.held = ""; });
  cur.on = true; if (!botEdit(cur)) return false; read.forEach((k) => localStorage.removeItem(k)); botTick(); return true;
}
function botEditHere(b: BotCfg): boolean {
  const old = botsAll().find((x) => x.id === b.id); if (old) Object.assign(b, { deals: old.deals, stats: old.stats, on: old.on }); else b.on = false;
  const ok = botEdit(b); botRenderSoon(); return ok;
}
async function botDelHere(id: string): Promise<BotWarn[]> {
  const b = botsAll().find((x) => x.id === id); if (!b) return [];
  const W = b.on || Object.values(b.deals || {}).some((d: any) => (d.so && d.so.length) || (d.out && d.out.length) || d.phase === "entry") ? await botStopHere(id, false) : [];
  botsSave(botsAll().filter((x) => x.id !== id)); botRenderSoon(); return W;
}
Object.assign(trHeadDoes, { stop: botStopHere, start: botStartHere, edit: botEditHere, del: botDelHere, busy: trAccBusy, wake: () => { if (Date.now() - botLast > 7000) botTick(); trPendTick(); } });
/* pede e avisa se não coube */
async function botAsk(act: "edit" | "start", ...a: any[]): Promise<boolean> { const ok = await trHeadDo(act, ...a); if (!ok) toast(t("Bot"), t("Armazenamento do app cheio")); return ok; }
addEventListener("storage", (e) => { if (e.key === BOT_LS) botRenderSoon(); });   /* outra janela mudou os bots */
function botLoop(): void { clearInterval(botTimer); botTimer = setInterval(botTick, 8000); setTimeout(botTick, 1500); }

/* ---------- interface ---------- */
let botView: { mode: "list" | "edit"; cur?: BotCfg } = { mode: "list" }, botRT: any = 0;
function botBox(): HTMLElement | null { return window.TM_MOBILE ? $("botMobile") : $("botPane"); }
function botRenderSoon(): void { if (!botRT) botRT = setTimeout(() => { botRT = 0; if (botView.mode === "list") botRender(); }, 300); }
function botRender(): void { const box = botBox(); if (!box) return; if (botView.mode === "edit" && botView.cur) return botForm(box, botView.cur); botList(box); }
function botList(box: HTMLElement): void {
  const L = botsAll(), NEW = ui.btn(t("Novo bot DCA"), { id: "botNew", kind: "main", sm: !!L.length, icon: "plus" });
  box.innerHTML = '<div class="bot-head"><h3>' + ph("robot") + escH(t("Bots")) + '</h3>' + (L.length ? NEW : "") + "</div>" +
    (L.length ? "" : ui.empty("robot", t("Bot DCA"), t("Um bot DCA abre uma posição e, se o preço for contra, compra mais em níveis abaixo (ou vende acima, na short) para melhorar o preço médio; fecha sozinho no alvo de lucro."), NEW)) +
    L.map((b) => { const acc = trAccs().find((a) => a.id === b.acc), st = b.stats || { n: 0, pnl: 0 };
      const deals = b.pairs.map((pair) => { const d = b.deals[pair] || {}, open = d.phase === "open";
        return '<div class="bot-deal"><b>' + escH(pair) + "</b> " + (open ? '<span class="tr-tag">' + escH(t("Em operação")) + "</span> " + escH(t("DCA {0}/{1}", (d.fills || []).length - 1, b.soMax)) + " · " + escH(t("médio {0}", fmt(d.avg, decFor(d.avg)))) +
          (d.px ? ' · <span class="' + (botPnlPct(b.dir, d.avg, d.px) >= 0 ? "up" : "dn") + '">' + fmt(botPnlPct(b.dir, d.avg, d.px), 2) + "%</span>" : "") : d.phase === "entry" ? escH(t("Ordem inicial enviada")) : d.held ? escH(d.held) + (b.on ? " " + ui.btn(t("Iniciar"), { sm: true, icon: "play", data: { start: b.id } }) : "") : b.on ? escH(d.waitMsg || t("Aguardando")) : "") +
          (d.err ? '<div class="ts-err">' + escH(d.err) + "</div>" : "") + (d.last ? '<div class="note">' + escH(t("Última: {0}", d.last.reason)) + ' <span class="' + (d.last.pnl >= 0 ? "up" : "dn") + '">' + (d.last.pnl >= 0 ? "+" : "") + fmt(d.last.pnl, 2) + "</span></div>" : "") + "</div>"; }).join("");
      return '<div class="tr-item bot-card"><div class="l1"><span class="bot-dot' + (b.on ? " on" : "") + '"></span><b>' + escH(b.name || t("Bot DCA")) + '</b><span class="tr-tag">' + (b.dir === "long" ? "Long" : "Short") + '</span><span class="tr-tag">' + escH(acc ? (acc.label || trExName(acc)) + (acc.demo ? " · " + t("teste") : "") : t("conta não está neste aparelho")) + "</span></div>" + deals +
        '<div class="note">' + escH(t("{0} operações fechadas", st.n)) + ' · <span class="' + (st.pnl >= 0 ? "up" : "dn") + '">' + (st.pnl >= 0 ? "+" : "") + fmt(st.pnl, 2) + " USDT</span></div>" +
        '<div class="l3">' + (b.on ? ui.btn(t("Parar"), { sm: true, icon: "pause", data: { stop: b.id } }) : ui.btn(t("Iniciar"), { sm: true, kind: "main", icon: "play", data: { start: b.id } })) +
        ui.btn(t("Editar"), { sm: true, data: { edit: b.id } }) + ui.btn(t("Duplicar"), { sm: true, data: { dup: b.id } }) + ui.icon("trash", t("Excluir"), { sm: true, data: { delb: b.id } }) + "</div></div>"; }).join("") +
    '<p class="note">' + escH(t("O bot roda neste aparelho, com o app aberto (as chaves não saem dele). As ordens DCA e o TP limite ficam na corretora; TP a mercado, Stop Loss, empate e trailing só agem com o app aberto.")) + "</p>";
  ($("botNew") as HTMLElement).onclick = () => { if (!trAccs().length){ trAccounts(); return; } botView = { mode: "edit", cur: botNew() }; botRender(); };
  const find = (el: Element, k: string) => botsAll().find((x) => x.id === (el as HTMLElement).dataset[k]);
  box.querySelectorAll("[data-edit]").forEach((e) => ((e as HTMLElement).onclick = () => { const b = find(e, "edit"); if (b){ botView = { mode: "edit", cur: JSON.parse(JSON.stringify(b)) }; botRender(); } }));
  box.querySelectorAll("[data-dup]").forEach((e) => ((e as HTMLElement).onclick = () => { const b = find(e, "dup"); if (b){ const c = JSON.parse(JSON.stringify(b)); c.id = botNew().id; c.name = (b.name || t("Bot DCA")) + " (2)"; c.on = false; c.deals = {}; c.stats = { n: 0, pnl: 0 }; botAsk("edit", c).then(botRender); } }));
  box.querySelectorAll("[data-delb]").forEach((e) => ((e as HTMLElement).onclick = async () => { const b = find(e, "delb"); if (!b) return;
    if (Object.values(b.deals || {}).some((d: any) => d.phase === "open") && !(await trConfirm(t("Excluir bot"), [t("Há operação aberta. As ordens DCA serão canceladas; a posição continua aberta na corretora.")]))) return;
    botWarns(await trHeadDo("del", b.id)); botRender(); }));
  box.querySelectorAll("[data-start]").forEach((e) => ((e as HTMLElement).onclick = () => { const b = find(e, "start"); if (b) botStartAsk(b); }));
  box.querySelectorAll("[data-stop]").forEach((e) => ((e as HTMLElement).onclick = async () => { const b = find(e, "stop"); if (!b) return;
    const open = Object.values(b.deals || {}).some((d: any) => d.phase === "open");
    if (open){ const { body, close } = railModal("botStopDlg", t("Parar bot"), "min(420px, 94vw)");
      body.innerHTML = '<p class="note">' + escH(t("Há operação aberta. O que fazer com ela?")) + '</p><div class="btns" style="flex-wrap:wrap">' + ui.btn(t("Parar e manter a posição"), { id: "bsKeep" }) + ui.btn(t("Parar e fechar a mercado"), { id: "bsClose", kind: "bad" }) + "</div>";
      ($("bsKeep") as HTMLElement).onclick = () => { close(); botStop(b.id, false); }; ($("bsClose") as HTMLElement).onclick = () => { close(); botStop(b.id, true); }; }
    else botStop(b.id, false); }));
}
/* outros robôs no mesmo par: os deste aparelho pela lista; os de outro aparelho pelo que está na corretora. no = não pode iniciar */
async function botRival(b: BotCfg, acc: TrAcc, pair: string): Promise<{ no: string; say: string[] }> {
  const say: string[] = [], { sym, kind } = botSym(pair), fut = kind === "swap", L = botsAll().filter((x) => x.acc === b.acc && x.pairs.includes(pair)), near = L.filter((x) => x.on && x.id !== b.id && !((x.deals || {})[pair] || {}).held);
  const opp = near.find((x) => x.dir !== b.dir), same = near.find((x) => x.dir === b.dir), nm = (x: BotCfg) => x.name || t("Bot DCA");
  /* ordens dos robôs deste aparelho não contam como de outro */
  const own = L.map((x) => (x.deals || {})[pair]).filter(Boolean) as any[], ids = own.flatMap((d) => [d.entryId, d.tpId, d.exitId].concat((d.so || []).map((o: any) => o.id))).filter(Boolean).map(String), cids = own.flatMap((d) => (d.out || []).map((o: BotOut) => o.cid));
  const clash = () => ({ no: t("{0}: o bot {1} já opera este par na direção contrária. Em modo One-way uma posição anula a outra. Pare aquele bot ou mude a corretora para o modo Hedge.", pair, nm(opp)), say });
  if (same) say.push(t("{0}: o bot {1} já opera este par na mesma direção. Os valores vão se somar.", pair, nm(same)));
  let hedge = false;
  const ask = async () => { const ex = await trEx(acc, kind); if (opp && fut){ hedge = !!(await trHedge(acc, ex, sym)); if (!hedge) return clash(); }
    const busy = L.filter((x) => x.on || x.id === b.id).map((x) => (x.deals || {})[pair]);   /* um bot desligado pode ter ficado com uma operação antiga */
    if (fut && !busy.some((d) => d && (d.phase === "open" || d.phase === "entry")) && (await botPos(ex, sym)).length) say.push(t("{0}: já há posição aberta na corretora. Se outro robô cuida dela, mesmo em outro aparelho, os dois vão se somar ou se anular.", pair));
    if ((await ex.fetchOpenOrders(sym)).some((o: any) => TR_BOTCID.test(String(o.clientOrderId || "")) && !ids.includes(String(o.id)) && !cids.includes(o.clientOrderId))) say.push(t("{0}: há ordens de outro robô na corretora, talvez de outro aparelho. Parar um robô não para o outro.", pair));
    return { no: "", say }; };
  try { return await Promise.race([ask(), trWait(8000).then(() => { throw new Error("sem resposta"); })]); }
  catch (_) { if (opp && fut && !hedge) return clash(); return { no: "", say: say.concat(t("{0}: não foi possível conferir na corretora se há outro robô neste par.", pair)) }; }
}
const botAsking = new Set<string>();
async function botStartAsk(b: BotCfg): Promise<void> {
  if (typeof planAllowBotStart === "function" && !planAllowBotStart(b.id)) return;
  const acc = trAccs().find((a) => a.id === b.acc); if (!acc){ toast(t("Bot"), t("A conta deste bot não está conectada neste aparelho.")); return; }
  if (!b.pairs.length){ toast(t("Bot"), t("Escolha ao menos um par.")); return; }
  const pairs = b.on ? b.pairs.filter((x) => ((b.deals || {})[x] || {}).held) : b.pairs; if (!pairs.length) return;   /* ligado: só os pares parados */
  if (botAsking.has(b.id)) return; botAsking.add(b.id); let R: { no: string; say: string[] }[]; try { R = await Promise.all(pairs.map((x) => botRival(b, acc, x))); } finally { botAsking.delete(b.id); }
  const no = R.map((x) => x.no).filter(Boolean); if (no.length){ trWarn(t("Bot não iniciado"), no); return; }
  const plan = botPlan(b, 1, NaN);
  const ok = await trConfirm(t("Iniciar bot"), [(b.name || t("Bot DCA")) + " · " + pairs.join(", ") + " · " + (b.dir === "long" ? "Long" : "Short"), trExName(acc) + (acc.demo ? " (" + t("teste") + ")" : " — " + t("CONTA REAL")),
    b.amtUnit === "pct" ? t("Valor por operação: {0}% do saldo", b.amt) : t("Até {0} USDT por par (ordem inicial + {1} ordens DCA)", fmt(plan.total, 2), b.soMax), t("Cobre queda de até {0}%", fmt(plan.maxDrop, 2)),
    t("O bot envia ordens reais na corretora enquanto o app estiver aberto neste aparelho."),
    ...(!b.on && Object.values(b.deals || {}).some((d: any) => (d.out || []).length) ? [t("Há uma ordem sem confirmação neste bot. Confira na corretora antes: ao iniciar, ele deixa de esperar por ela.")] : []), ...R.flatMap((x) => x.say)]);
  if (!ok) return; await botAsk("start", b.id, b.on ? pairs : null); botRender();
}
function botForm(box: HTMLElement, b: BotCfg): void {
  const accs = trAccs(), seg = (k: string, opts: [string, string][], v: string) => ui.seg(opts, v, { cls: "bot-seg wrap", data: { k } });
  const grp = (lab: string, html: string, note = "") => '<div class="u-f"><span class="u-lab">' + escH(lab) + "</span>" + html + (note ? "<p>" + escH(note) + "</p>" : "") + "</div>";
  const num = (k: string, lab: string, v: any, suf = "", step = "any") => ui.field(lab, ui.input({ type: "number", value: v ?? "", unit: suf, data: { n: k }, attrs: { step } }));
  const tog = (k: string, lab: string, v: boolean) => ui.toggle(lab, { on: v, data: { b: k } });
  const sel = (k: string, opts: [string, string][], v: string, i?: number) => ui.select(opts, { value: v, cls: k === "amtUnit" ? "fix" : "", data: i != null ? { s: k, i } : { s: k } });
  const CONDS: [string, string][] = [["lt", t("Menor que")], ["gt", t("Maior que")], ["xdn", t("Cruzando para baixo")], ["xup", t("Cruzando para cima")]];
  const TFS: [string, string][] = [["1m", "1 min"], ["5m", "5 min"], ["15m", "15 min"], ["1h", "1 h"], ["4h", "4 h"], ["1d", "1 D"]];
  const indHtml = (ind: BotInd, i: number) => { const n2 = (k: string, lab: string, v: any) => '<label class="bot-mini">' + escH(lab) + '' + ui.input({ type: "number", value: v ?? "", data: { in: k, i }, attrs: { step: "any" } }) + "</label>";
    return '<div class="bot-ind">' + sel("ik", [["rsi", "RSI"], ["macd", "MACD"], ["bb", "BB (Bollinger)"], ["chg", t("Variação de preço")]], ind.k, i) + '' + ui.icon("x", t("Remover"), { data: { rmind: i } }) + '<div class="bot-ind-f">' +
      (ind.k === "rsi" ? n2("p", t("Período"), ind.p ?? 14) + n2("v", t("Valor do RSI"), ind.v ?? 30) + '<label class="bot-mini">' + escH(t("Condição")) + sel("icond", CONDS, ind.cond || "lt", i) + "</label>"
        : ind.k === "macd" ? n2("fast", t("Rápida"), ind.fast ?? 12) + n2("slow", t("Lenta"), ind.slow ?? 26) + n2("sig", t("Sinal"), ind.sig ?? 9) + '<label class="bot-mini">' + escH(t("Gatilho")) + sel("itrig", [["lt0", t("Abaixo de 0")], ["gt0", t("Acima de 0")], ["any", t("Qualquer")]], ind.trig || "lt0", i) + '</label><label class="bot-mini">' + escH(t("Condição")) + sel("icond", CONDS, ind.cond || "xup", i) + "</label>"
        : ind.k === "bb" ? n2("p", t("Período"), ind.p ?? 20) + n2("std", t("Desvio padrão"), ind.std ?? 2) + '<label class="bot-mini">' + escH(t("Banda")) + sel("itrig", [["lower", t("Inferior")], ["upper", t("Superior")]], ind.trig || "lower", i) + '</label><label class="bot-mini">' + escH(t("Condição")) + sel("icond", CONDS, ind.cond || "xup", i) + "</label>"
        : n2("v", t("Variação (%) — negativa = queda"), ind.v ?? -2)) +
      '<label class="bot-mini">' + escH(t("Tempo gráfico")) + sel("itf", TFS, ind.tf || "15m", i) + "</label></div></div>"; };
  const plan = botPlan(b, 1, NaN);
  box.innerHTML = '<div class="bot-head">' + ui.btn(t("Bots"), { id: "botBack", kind: "quiet", sm: true, icon: "caret-left" }) + "<h3>" + escH(t("Bot DCA")) + "</h3></div><div class=\"bot-form\">" +
    ui.sec(t("Geral")) +
    ui.field(t("Nome"), ui.input({ value: b.name, ph: t("Bot DCA"), data: { t: "name" } })) +
    ui.field(t("Conta da corretora"), sel("acc", accs.map((a) => [a.id, (a.label || trExName(a)) + (a.demo ? " · " + t("teste") : "")] as [string, string]), b.acc)) +
    grp(t("Pares"), '<div class="bot-pairs"><div class="bot-chips">' + b.pairs.map((p, i) => '<span class="u-tag main">' + escH(p) + ui.icon("x", t("Remover"), { data: { rmp: i } }) + "</span>").join("") + "</div>" +
      '<div class="bot-pair">' + ui.input({ id: "botPairIn", ph: t("ex.: ETHUSDT.P"), attrs: { "aria-label": t("Pares") } }) + ui.icon("plus", t("Adicionar"), { id: "botPairAdd", kind: "plain" }) + ui.icon("chart-line", t("Usar o ativo do gráfico"), { id: "botPairChart", kind: "plain" }) + "</div></div>", t("Final .P = perpétuo (futuros); sem .P = spot.")) +
    grp(t("Direção"), seg("dir", [["long", "Long"], ["short", "Short"]], b.dir)) +
    ui.sec(t("Entrada")) +
    grp(t("Condição para iniciar"), seg("start", [["now", t("Imediata")], ["ind", t("Indicador")]], b.start)) +
    (b.start === "ind" ? '<div class="bot-inds">' + b.inds.map(indHtml).join("") + '' + ui.btn(t("Adicionar indicador"), { id: "botAddInd", icon: "plus", sm: true }) + '<p class="note">' + escH(t("Com mais de um indicador, todos precisam valer ao mesmo tempo.")) + "</p></div>" : "") +
    grp(t("Valor por operação"), '<div class="bot-pair">' + ui.input({ type: "number", value: b.amt, data: { n: "amt" }, attrs: { step: "any", "aria-label": t("Valor por operação") } }) + sel("amtUnit", [["quote", "USDT"], ["pct", "% " + t("do saldo")]], b.amtUnit) + "</div>") +
    grp(t("Tipo de ordem"), seg("entryType", [["market", t("Mercado")], ["limit", t("Limite (melhor preço)")]], b.entryType)) +
    ui.sec(t("Ordens DCA")) +
    grp(t("Modo DCA"), seg("mode", [["order", t("Média de ordens")], ["position", t("Média de posição")]], b.mode)) +
    grp(t("Método"), seg("method", [["coin", t("Quantidade fixa de moeda")], ["value", t("Valor fixo da ordem")]], b.method)) +
    '<div class="bot-grid">' + num("soMax", t("Máx. ordens DCA"), b.soMax, "", "1") + num("soDev", t("Desvio de preço"), b.soDev, "%") + num("soMult", t("Multiplicador do tamanho"), b.soMult) + num("soDevMult", t("Multiplicador do desvio"), b.soDevMult) + num("soActive", t("Ordens DCA na corretora ao mesmo tempo"), b.soActive, "", "1") + "</div>" +
    ui.sec(t("Saída")) +
    grp(t("Tipo de ordem do TP"), seg("tpType", [["limit", t("Limite")], ["market", t("Mercado")]], b.tpType)) +
    '<div class="bot-grid">' + num("tp", t("Alvo de lucro (TP)"), b.tp, "%") + ui.field(t("Calculado sobre"), sel("tpBase", [["avg", t("Preço médio")], ["entry", t("Ordem inicial")]], b.tpBase)) + "</div>" +
    tog("slOn", "Stop Loss", b.slOn) + (b.slOn ? '<div class="bot-grid">' + num("sl", t("Stop Loss"), b.sl, "%") + ui.field(t("Calculado sobre"), sel("slBase", [["entry", t("Ordem inicial")], ["avg", t("Preço médio")]], b.slBase)) + "</div>" : "") +
    tog("beOn", t("Mover o Stop Loss para o empate (breakeven)"), b.beOn) + (b.beOn ? '<div class="bot-grid">' + num("beAct", t("Ativa com lucro de"), b.beAct, "%") + num("beExec", t("Stop no empate +"), b.beExec, "%") + "</div>" : "") +
    tog("trOn", t("Trailing (TP móvel)"), b.trOn) + (b.trOn ? '<div class="bot-grid">' + num("trTrig", t("Ativa com lucro de"), b.trTrig, "%") + num("trDist", t("Recuo para fechar"), b.trDist, "%") + '</div><p class="note">' + escH(t("Com trailing, o TP fixo não é colocado: o bot acompanha o lucro e fecha quando recua o tanto indicado.")) + "</p>" : "") +
    '<div class="bot-sum"><h4>' + escH(t("Resumo")) + "</h4>" +
      '<div class="kv"><span>' + escH(t("Queda máxima coberta")) + "</span><b>" + fmt(plan.maxDrop, 2) + "%</b></div>" +
      '<div class="kv"><span>' + escH(t("Desvio da última ordem DCA")) + "</span><b>" + fmt(plan.lastStep, 2) + "%</b></div>" +
      (b.amtUnit === "quote" && b.method === "value" ? '<div class="kv"><span>' + escH(t("Valor total por par (todas as ordens)")) + "</span><b>" + fmt(plan.total, 2) + " USDT</b></div>" : "") +
      '<div class="bot-tbl">' + plan.orders.map((o) => "<span>" + (o.i ? "DCA " + o.i : escH(t("Inicial"))) + "</span><span>" + (o.i ? "−" : "") + fmt(o.dev, 2) + "%</span><span>" + (b.amtUnit === "quote" && b.method === "value" ? fmt(o.quote, 2) + " USDT" : "×" + fmt(o.quote / (plan.orders[0].quote || 1), 2)) + "</span>").join("") + "</div></div>" +
    '<div class="u-row bot-go">' + ui.btn(t("Cancelar"), { id: "botCancel", kind: "quiet" }) + ui.btn(t("Salvar"), { id: "botSave" }) + ui.btn(t("Salvar e iniciar"), { id: "botSaveGo", kind: "main" }) + "</div></div>";
  const rerender = () => { const sc = box.querySelector(".bot-form") as HTMLElement, y = box.scrollTop, y2 = sc ? sc.scrollTop : 0; botForm(box, b); box.scrollTop = y; const s2 = box.querySelector(".bot-form") as HTMLElement; if (s2) s2.scrollTop = y2; };
  box.querySelectorAll(".bot-seg").forEach((s) => s.querySelectorAll("button").forEach((x) => ((x as HTMLElement).onclick = () => { (b as any)[(s as HTMLElement).dataset.k] = (x as HTMLElement).dataset.v; if ((s as HTMLElement).dataset.k === "start" && b.start === "ind" && !b.inds.length) b.inds.push({ k: "rsi", tf: "15m", p: 14, v: 30, cond: "lt" }); rerender(); })));
  box.querySelectorAll("[data-n]").forEach((i) => ((i as HTMLInputElement).onchange = () => { const v = +(i as HTMLInputElement).value; (b as any)[(i as HTMLElement).dataset.n] = isFinite(v) ? v : 0; rerender(); }));
  box.querySelectorAll("[data-t]").forEach((i) => ((i as HTMLInputElement).oninput = () => { (b as any)[(i as HTMLElement).dataset.t] = (i as HTMLInputElement).value; }));
  box.querySelectorAll("[data-b]").forEach((i) => ((i as HTMLInputElement).onchange = () => { (b as any)[(i as HTMLElement).dataset.b] = (i as HTMLInputElement).checked; rerender(); }));
  box.querySelectorAll("select[data-s]").forEach((s0) => { const s = s0 as HTMLSelectElement; s.onchange = () => { const k = s.dataset.s, i = s.dataset.i != null ? +s.dataset.i : -1;
    if (k === "ik"){ b.inds[i] = { k: s.value as any, tf: b.inds[i].tf || "15m" }; rerender(); return; }
    if (k === "icond") b.inds[i].cond = s.value; else if (k === "itrig") b.inds[i].trig = s.value; else if (k === "itf") b.inds[i].tf = s.value; else (b as any)[k] = s.value;
    if (k === "amtUnit") rerender(); }; });
  box.querySelectorAll("[data-in]").forEach((i) => ((i as HTMLInputElement).onchange = () => { (b.inds[+(i as HTMLElement).dataset.i] as any)[(i as HTMLElement).dataset.in] = +(i as HTMLInputElement).value; }));
  box.querySelectorAll("[data-rmind]").forEach((x) => ((x as HTMLElement).onclick = () => { b.inds.splice(+(x as HTMLElement).dataset.rmind, 1); if (!b.inds.length) b.start = "now"; rerender(); }));
  const addInd = $("botAddInd"); if (addInd) addInd.onclick = () => { b.inds.push({ k: "rsi", tf: "15m", p: 14, v: 30, cond: "lt" }); rerender(); };
  box.querySelectorAll("[data-rmp]").forEach((x) => ((x as HTMLElement).onclick = () => { b.pairs.splice(+(x as HTMLElement).dataset.rmp, 1); rerender(); }));
  const addPair = (v: string) => { v = v.trim().toUpperCase().replace(/^[A-Z0-9_]+:/, ""); if (v && !b.pairs.includes(v)) b.pairs.push(v); rerender(); };
  ($("botPairAdd") as HTMLElement).onclick = () => addPair(($("botPairIn") as HTMLInputElement).value);
  ($("botPairIn") as HTMLInputElement).onkeydown = (e: KeyboardEvent) => { if (e.key === "Enter") addPair((e.target as HTMLInputElement).value); };
  ($("botPairChart") as HTMLElement).onclick = () => { const cs = trChartSym(); if (cs) addPair(cs.id + (cs.perp ? ".P" : "")); };
  const valid = (): string => { if (!b.acc) return t("Escolha a conta da corretora."); if (!b.pairs.length) return t("Escolha ao menos um par."); if (!(b.amt > 0)) return t("Informe o valor por operação.");
    if (!(b.tp > 0) && !b.trOn) return t("Informe o alvo de lucro."); if (b.soMax < 0 || b.soMax > 100) return t("Máx. ordens DCA entre 0 e 100."); if (b.soMax && !(b.soDev > 0)) return t("Informe o desvio de preço."); return ""; };
  ($("botBack") as HTMLElement).onclick = ($("botCancel") as HTMLElement).onclick = () => { botView = { mode: "list" }; botRender(); };
  ($("botSave") as HTMLElement).onclick = async () => { const e = valid(); if (e){ toast(t("Bot"), e); return; } if (!(await botAsk("edit", b))) return; botView = { mode: "list" }; botRender(); };
  ($("botSaveGo") as HTMLElement).onclick = async () => { const e = valid(); if (e){ toast(t("Bot"), e); return; } const old = botsAll().find((x) => x.id === b.id), live = !!(old && old.on); if (!(await botAsk("edit", b))) return; botView = { mode: "list" }; botRender(); if (!live) botStartAsk(botsAll().find((x) => x.id === b.id) || b); };   /* já ligado: continua, sem ficar um instante sem stop */
}
/* Android: aba "Bots" dentro do Negociar */
function botMobileTabs(): void {
  if (!window.TM_MOBILE) return; const pane = $("tradePane"); if (!pane || $("trModeTabs")) return;
  const tabs = document.createElement("div"); tabs.id = "trModeTabs"; 
  tabs.innerHTML = ui.seg([["trade", t("Negociar")], ["bots", t("Bots")]], "trade", { key: "m" });
  pane.insertBefore(tabs, pane.firstChild);
  const mb = document.createElement("div"); mb.id = "botMobile"; mb.className = "scroll"; mb.style.display = "none"; pane.appendChild(mb);
  tabs.querySelectorAll("button").forEach((x) => ((x as HTMLElement).onclick = () => { const bots = (x as HTMLElement).dataset.m === "bots";
    ui.segSet(tabs, x); pane.classList.toggle("bots-on", bots); mb.style.display = bots ? "block" : "none"; if (bots) botRender(); }));
}
window.tmBots = { render: botRender, tick: botTick, plan: botPlan, mobileTabs: botMobileTabs };
setTimeout(botLoop, 2500);
{ const iv = setInterval(() => { if (!window.TM_MOBILE){ clearInterval(iv); return; } if ($("tradePane")){ botMobileTabs(); clearInterval(iv); } }, 1500); }
document.addEventListener("click", (e) => { const b = (e.target as Element).closest && (e.target as Element).closest('[data-tab="botPane"]'); if (b) setTimeout(botRender, 0); });
