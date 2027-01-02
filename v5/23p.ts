/* ======================================================================
   Pine Script integrado (0.31.0): todas as saídas do PineTS desenhadas no app e execução fora da tela principal.
   bgcolor, barcolor, plotshape/plotchar/plotarrow, plotcandle/plotbar, hline, fill (plots e hlines), plot com linestyle,
   line/box/label/linefill/polyline (também em painel separado), tabelas, strategy (setas + resultado), log.*, alertas.
   O motor é o Pineapple Compiler (compiler/, próprio); roda num Web Worker quando o aparelho permite; senão, na tela principal.
   ====================================================================== */
const PSIZE = {tiny:7, small:10, normal:14, large:20, huge:28, auto:12};
const PLBL = {tiny:9, small:11, normal:12, large:16, huge:22, auto:12};
const pc2 = (c?, def?) => pcol(c) || def;
/* cor "na" explícita (vem como NaN): sem cor — ex.: box.new(..., border_color = na) sem borda, como no TradingView (0.50.2) */
const isNaC = (c?) => typeof c === "number" && c !== c;
/* posição x de um índice de barra (fracionário: interpola — o LWC só converte inteiros) */
function lxOf(ts?, i?){ const f = Math.floor(i), a = ts.logicalToCoordinate(f); if (a == null) return null; if (i === f) return a; const b = ts.logicalToCoordinate(f + 1); return b == null ? a : a + (b - a) * (i - f); }

let pineW = null, pineWState = null, pineJob = 0; const pineJobs = new Map();
/* ---------- Pineapple Compiler: o motor do Pine do app desde a 0.40.0 (o PineTS saiu). O texto do compilador
   vem do build (compiler/dist). Script com algo que ele ainda não cobre: mostra o que falta. ---------- */
const PMC_SRC = /*@@PMC@@*/"";
try { if (PMC_SRC) (0, eval)(PMC_SRC); } catch(e) { console.info("[pine] pineapple indisponível: " + e.message); }
/* roda um script no Pineapple: {r} (resultado no formato da tela) ou {fallback: motivo}. Sem dependências de fora (vai para o Worker). */
async function pmcJob(PMC?, o?, prov?, libs?){
  libs = libs || {};
  let prog;
  try { prog = PMC.compile(o.src, {libResolver:(p?) => { const f = (q?) => libs[q] || (Object.entries(libs).find(([k]) => k.toLowerCase() === String(q).toLowerCase()) || [])[1]; return f(p) || f(String(p).split("/").slice(0, 2).join("/")) || null; }}); }
  catch(e){ return {fallback:String(e && e.message || e)}; }
  const cache = new Map(); let pend = [];
  const feeds = (tk?, tf?) => { tk = tk || o.sym; tf = String(tf || o.tf); const k = tk + "|" + tf; let f = cache.get(k);
    if (!f){ f = {bars:[], ms:PMC.TFMS(tf)}; cache.set(k, f); const main = tk === o.sym && tf === String(o.tf);
      pend.push(Promise.resolve(prov.getMarketData(tk, tf, main ? o.n : PMC.TFMS(tf) < PMC.TFMS(o.tf) ? Math.min(20000, Math.ceil((o.n || 500) * PMC.TFMS(o.tf) / PMC.TFMS(tf))) : Math.max(o.n || 0, 1000))).then((rows?) => { f.bars = (rows || []).map((b?) => ({t:b.openTime, o:b.open, h:b.high, l:b.low, c:b.close, v:b.volume})); }).catch(() => {})); }
    return f; };
  const symInfo = (tk?) => { const f = feeds(tk || o.sym, o.tf); let d = 0; for (const b of f.bars.slice(-200)) for (const x of [b.o, b.h, b.l, b.c]){ const z = String(x), i = z.indexOf("."); if (i >= 0) d = Math.max(d, Math.min(8, z.length - i - 1)); }
    const t = String(tk || o.sym), ticker = t.split(":").pop(), root = ticker.replace(/USDT(\.P)?$/, "").replace(/\.P$/, "");
    return {mintick:1 / 10 ** d, ticker, tickerid:t, prefix:t.includes(":") ? t.split(":")[0] : "", description:root, currency:"USDT", basecurrency:root, type:"crypto", root}; };
  let run = null;
  for (let pass = 0; pass < 6; pass++){
    pend = []; feeds(o.sym, o.tf); await Promise.all(pend); pend = [];
    run = new PMC.Run(prog, {feeds, symInfo, sym:o.sym, tf:o.tf, inputs:o.inputs || {}, chart:true, bg:o.bg, fg:o.fg, visL:o.visL, visR:o.visR, maxSecs:64});   /* até 64 request.*() únicos, como no TradingView profissional */
    let err = null;
    /* replay: timenow é a hora da vela atual (o relógio continua andando por causa do limite de tempo dos laços) */
    const real = Date.now, t0 = real(); if (o.now) Date.now = () => o.now + real() - t0;
    try { run.runHistory(); } catch(e){ if (e && e.name === "Unsupported") return {fallback:e.message}; err = e; } finally { Date.now = real; }
    if (!pend.length){ if (err) throw err; break; }
    await Promise.all(pend);
  }
  return {r:run.chartResult(), logs:run.logs.slice(-300)};
}
const PINE_WORKER_MAIN = `
const pend = new Map(); let seq = 0;
const ask = (job, kind, args) => new Promise(ok => { const id = ++seq; pend.set(id, ok); postMessage({t:"ask", job, id, kind, args}); });
onmessage = async e => { const m = e.data;
  if (m.t === "ans"){ const f = pend.get(m.id); if (f){ pend.delete(m.id); f(m.v); } return; }
  if (m.t !== "run") return;
  try { const prov = {configure(){}, getSymbolInfo:tk => ask(m.job, "sym", [tk]), getMarketData:(tk, tf, limit, s, en) => ask(m.job, "bars", [tk, tf, limit, s, en])};
    const x = await pmcJob(self.Pineapple, m, prov, m.libs);
    if (x.r) postMessage({t:"res", job:m.job, r:x.r, logs:x.logs || [], engine:"pineapple"});
    else postMessage({t:"res", job:m.job, err:x.fallback, unsupported:true, logs:[]}); }
  catch(err){ postMessage({t:"res", job:m.job, err:String(err && err.message || err), logs:[]}); }
};`
async function pineWorker(){
  if (pineWState === "off") return null; if (pineW) return pineW;
  if (pineWState) return pineWState;
  pineWState = (async () => {
    try { if (typeof Worker === "undefined") throw new Error("sem Worker");
      const url = URL.createObjectURL(new Blob([PMC_SRC, "\n", pmcJob.toString(), "\n", PINE_WORKER_MAIN], {type:"text/javascript"}));
      const w = new Worker(url);
      w.onmessage = async (ev?) => { const m = ev.data, J = pineJobs.get(m.job); if (!J) return;
        if (m.t === "ask"){ let v = null; try { v = m.kind === "sym" ? await J.prov.getSymbolInfo(...m.args) : m.kind === "lib" ? pineLibSource(...m.args) : await J.prov.getMarketData(...m.args); } catch(e){ v = m.kind === "bars" ? [] : null; } w.postMessage({t:"ans", id:m.id, v}); return; }
        if (m.t === "res"){ pineJobs.delete(m.job); m.err ? J.ko(Object.assign(new Error(m.unsupported ? pmcMissing(m.err) : m.err), {logs:m.logs})) : J.ok({r:m.r, logs:m.logs, engine:"pineapple"}); if (m.engine === "pineapple") window.__pmcRuns = (window.__pmcRuns || 0) + 1; } };
      /* se o worker não carregar (ex.: arquivo local bloqueado), volta para a tela principal e repete os scripts pendentes */
      w.onerror = (ev?) => { console.info("[pine] worker indisponível (" + (ev.message || "erro") + "): roda na tela principal"); pineWState = "off"; pineW = null; try { w.terminate(); } catch(e) {}
        const P2 = [...pineJobs.values()]; pineJobs.clear(); P2.forEach((J?) => J.ko(Object.assign(new Error("worker"), {workerFail:true}))); };
      pineW = w; pineWState = null; console.info("[pine] rodando em Web Worker"); return w;
    } catch(e){ console.info("[pine] sem Web Worker (" + (e.message || e) + "): roda na tela principal"); pineWState = "off"; return null; }
  })();
  return pineWState;
}
/* bibliotecas (import Usuario/Nome/versão): o código vem de "Meus scripts" — um script com library("Nome") */
function pineLibName(path?, name?){ return String(name || String(path || "").split("/")[1] || "").trim(); }
function pineLibSource(path?, name?){ const nm = pineLibName(path, name); if (!nm) return null;
  const own = String(path || "").split("/")[0], emb = typeof PINE_LIBS === "object" && (PINE_LIBS[own + "/" + nm] || Object.entries(PINE_LIBS).find(([k]) => k.toLowerCase() === (own + "/" + nm).toLowerCase())?.[1]);
  if (emb) return emb;   // embutida no app (qualquer versão do import usa a incluída)
  const re = new RegExp("^\\s*library\\s*\\(\\s*(?:title\\s*=\\s*)?[\"']" + nm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[\"']", "mi");
  const s = (store.pineScripts || []).find((x?) => x && x.src && re.test(x.src)); return s ? s.src : null; }
/* bibliotecas que um script usa (para os alertas na nuvem levarem junto) */
function pineLibsOf(src?, seen?){ seen = seen || {}; const re = /^\s*import\s+([\w.-]+\/[\w.-]+\/\d+)/gm; let m;
  while ((m = re.exec(String(src || "")))){ const path = m[1]; if (path in seen) continue; const s = pineLibSource(path); seen[path] = s || null; if (s) pineLibsOf(s, seen); }
  return seen; }
/* bibliotecas do script (e das bibliotecas dele) com o código, para o Pineapple (que compila tudo de uma vez) */
function pmcLibs(src?){ const out: any = {}; try { Object.entries(pineLibsOf(src)).forEach(([p, s]) => { if (s){ out[p] = s; const [own, nm] = p.split("/"); out[own + "/" + nm] = s; } }); } catch(e) {} return out; }
/* entradas do script para as janelas (configurações, confirmação, dica do alerta), lidas pelo Pineapple Compiler */
async function pineInputsMeta(src?){
  const libs = pmcLibs(src), m = Pineapple.inputsMeta(src, {libResolver:(p?) => libs[p] || libs[String(p).split("/").slice(0, 2).join("/")] || null});
  return m.inputs;
}
/* script com algo que o compilador ainda não cobre */
function pmcMissing(why?){ return t("O Pineapple Compiler ainda não cobre: {0}", String(why || "").replace(/^Unsupported:\s*/, "")); }
/* roda um script: {src, inputs, sym, tf, n, prov} → {r (resultado enxuto), logs} */
async function pineExec(o?){
  const w = await pineWorker(), libs = pmcLibs(o.src);
  if (w){ const job = ++pineJob; try { return await new Promise((ok?, ko?) => { pineJobs.set(job, {ok, ko, prov:o.prov}); w.postMessage({t:"run", job, sym:o.sym, tf:o.tf, n:o.n, src:o.src, inputs:o.inputs || {}, bg:o.bg, fg:o.fg, visL:o.visL, visR:o.visR, now:o.now, libs}); }); }
    catch(e){ if (!e.workerFail) throw e; } }
  /* sem Worker: roda na tela principal */
  const x = await pmcJob(Pineapple, o, o.prov, libs);
  if (!x.r) throw new Error(pmcMissing(x.fallback));
  window.__pmcRuns = (window.__pmcRuns || 0) + 1;
  return {r:x.r, logs:x.logs || [], engine:"pineapple"};
}
/* ---------- cor das velas (barcolor) ---------- */
{ const sp0 = Pane.prototype.seriesPoint;
  Pane.prototype.seriesPoint = function(b?, i?){ const p = sp0.call(this, b, i), c = !indHidden && this._barCol && this._barCol.get(b.time); if (!c) return p;
    return "open" in p ? Object.assign(p, {color:c, wickColor:c, borderColor:c}) : Object.assign(p, {color:c}); }; }

/* ---------- camada de desenho de um script (primitivo preso à série do painel do script) ---------- */
class PineLayer { [k: string]: any;
  constructor(pane?, host?, overlay?){ this.pane = pane; this.host = host; this.overlay = overlay; this.d = {}; this._req = null; const self = this;
    this._bg = {zOrder:() => "bottom", renderer:() => ({draw:(t?) => self.draw(t, "mid"), drawBackground:(t?) => self.draw(t, true)})};
    this._fg = {zOrder:() => "top", renderer:() => ({draw:(t?) => self.draw(t, false)})};
    /* barras presas à escala (VRVP): na camada das velas, acima da grade — no TradingView a grade não corta o histograma */
    this._nm = {zOrder:() => "normal", renderer:() => ({draw:(t?) => self.draw(t, "pin")})}; }
  attached(p?){ this._req = p.requestUpdate; } detached(){ this._req = null; }
  update(){ if (this._req) this._req(); } updateAllViews(){} paneViews(){ return [this._bg, this._nm, this._fg]; }
  /* painel separado: a escala inclui as linhas fixas, caixas e desenhos */
  autoscaleInfo(a?, b?){ if (this.overlay) return null; const P = this.d.prices; if (!P || !P.length) return null; let lo = Infinity, hi = -Infinity; P.forEach((v?) => { if (v < lo) lo = v; if (v > hi) hi = v; }); return isFinite(lo) ? {priceRange:{minValue:lo, maxValue:hi}} : null; }
  draw(target?, back?){
    if (back === false) this.tips = [];   // áreas dos rótulos com dica (tooltip), refeitas a cada desenho
    if (indHidden || (this.ctx && this.ctx.ind && this.ctx.ind.hidden)) return;
    const pn = this.pane, ts = pn.chart.timeScale(), ser = this.host, r = ts.getVisibleLogicalRange(), D = this.d; if (!r || !ser) return;
    const n = pn.bars.length, i0 = Math.max(0, Math.floor(r.from) - 2), i1 = Math.min(n - 1, Math.ceil(r.to) + 2), X = (i?) => lxOf(ts, i), Y = (p?) => p == null || !isFinite(p) ? null : ser.priceToCoordinate(p);
    target.useMediaCoordinateSpace(({context:ctx, mediaSize}) => { const W = mediaSize.width, H = mediaSize.height, bs = Math.max(1, ts.options().barSpacing);
      const XP = (o?, i?) => o.pin && D.pinL != null ? W - (D.pinL - i) * D.pinBs : X(i);
      if (back === "pin" || back === "mid"){ const wantPin = back === "pin";
        /* caixas e polígonos preenchidos: acima da grade, abaixo das velas (no TradingView a grade não corta o histograma) */
        (D.boxes || []).forEach((b?) => { if (!!b.pin !== wantPin) return; const x1 = /left|both/.test(b.extend) ? 0 : XP(b, b.l), x2 = /right|both/.test(b.extend) ? W : XP(b, b.r), y1 = Y(b.t), y2 = Y(b.b); if (x1 == null || x2 == null || y1 == null || y2 == null) return;
          if (b.bg){ ctx.fillStyle = b.bg; ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)); } });
        if (!wantPin) (D.polys || []).forEach((p?) => { if (!p.fill) return; const Q = p.pts.map(([i, v]) => [X(i), Y(v)]).filter((q?) => q[0] != null && q[1] != null); if (Q.length < 3) return; ctx.fillStyle = p.fill; ctx.beginPath(); Q.forEach((q?, k?) => k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill(); });
        return;
      }
      if (back){
        /* bgcolor: faixa vertical de cada vela */
        (D.bgs || []).forEach((B?) => { for (let i = i0; i <= i1; i++){ const c = B[i]; if (!c) continue; const x = X(i); if (x == null) continue; ctx.fillStyle = c; ctx.fillRect(x - bs / 2, 0, bs + .5, H); } });
        (D.hfills || []).forEach((f?) => { const ya = Y(f.a), yb = Y(f.b); if (ya == null || yb == null) return; ctx.fillStyle = f.color; ctx.fillRect(0, Math.min(ya, yb), W, Math.abs(yb - ya)); });
        /* fill entre plots/hlines (cor fixa ou por vela) */
        (D.fills || []).forEach((f?) => { for (let i = Math.max(i0, 1); i <= i1; i++){ const a0 = f.up[i - 1], b0 = f.dn[i - 1], a1 = f.up[i], b1 = f.dn[i], c = f.cs ? f.cs[i] : f.color; if (!c || ![a0, b0, a1, b1].every(isFinite)) continue;
          const x0 = X(i - 1), x1 = X(i); if (x0 == null || x1 == null) continue; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x0, Y(a0)); ctx.lineTo(x1, Y(a1)); ctx.lineTo(x1, Y(b1)); ctx.lineTo(x0, Y(b0)); ctx.closePath(); ctx.fill(); } });
        (D.linefills || []).forEach((f?) => { const s1 = this.segXY(f.l1, W), s2 = this.segXY(f.l2, W); if (!s1 || !s2) return; ctx.fillStyle = f.color; ctx.beginPath(); ctx.moveTo(s1[0], s1[1]); ctx.lineTo(s1[2], s1[3]); ctx.lineTo(s2[2], s2[3]); ctx.lineTo(s2[0], s2[1]); ctx.closePath(); ctx.fill(); });
        return;
      }
      /* linhas fixas (hline) */
      (D.hlines || []).forEach((h?) => { const y = Y(h.price); if (y == null) return; ctx.save(); ctx.strokeStyle = h.color; ctx.lineWidth = h.w; ctx.setLineDash(h.dash); ctx.beginPath(); ctx.moveTo(0, Math.round(y) + .5); ctx.lineTo(W, Math.round(y) + .5); ctx.stroke(); ctx.restore(); });
      /* velas próprias (plotcandle / plotbar) */
      (D.candles || []).forEach((C?) => { for (let i = i0; i <= i1; i++){ const q = C.v[i]; if (!q) continue; const x = X(i), yo = Y(q[0]), yh = Y(q[1]), yl = Y(q[2]), yc = Y(q[3]); if ([x, yo, yh, yl, yc].some((v?) => v == null)) continue;
        const col = q[4] || C.color, w = Math.max(1, Math.min(bs * .7, bs - 2));
        if (C.bar){ ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, yh); ctx.lineTo(x, yl); ctx.moveTo(x - w / 2, yo); ctx.lineTo(x, yo); ctx.moveTo(x, yc); ctx.lineTo(x + w / 2, yc); ctx.stroke(); continue; }
        ctx.strokeStyle = q[5] || col; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, yh); ctx.lineTo(x, yl); ctx.stroke();
        ctx.fillStyle = col; ctx.fillRect(x - w / 2, Math.min(yo, yc), w, Math.max(1, Math.abs(yc - yo))); if (q[6]){ ctx.strokeStyle = q[6]; ctx.strokeRect(x - w / 2 + .5, Math.min(yo, yc) + .5, w - 1, Math.max(1, Math.abs(yc - yo)) - 1); } } });
      /* contornos e textos das caixas */
      (D.boxes || []).forEach((b?) => { const x1 = /left|both/.test(b.extend) ? 0 : XP(b, b.l), x2 = /right|both/.test(b.extend) ? W : XP(b, b.r), y1 = Y(b.t), y2 = Y(b.b); if (x1 == null || x2 == null || y1 == null || y2 == null) return;
        if (b.bw > 0 && b.border){ ctx.save(); ctx.strokeStyle = b.border; ctx.lineWidth = b.bw; ctx.setLineDash(b.dash); ctx.strokeRect(Math.min(x1, x2) + .5, Math.min(y1, y2) + .5, Math.abs(x2 - x1), Math.abs(y2 - y1)); ctx.restore(); }
        if (b.text){ const fs = PLBL[b.tsize] || 11; ctx.save(); ctx.font = fs + "px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.fillStyle = b.tcolor; ctx.textAlign = b.halign === "left" ? "left" : b.halign === "right" ? "right" : "center"; ctx.textBaseline = b.valign === "top" ? "top" : b.valign === "bottom" ? "bottom" : "middle";
          const L = Math.min(x1, x2), R = Math.max(x1, x2), T = Math.min(y1, y2), B = Math.max(y1, y2); String(b.text).split("\n").forEach((l?, k?, A?) => ctx.fillText(l, ctx.textAlign === "left" ? L + 4 : ctx.textAlign === "right" ? R - 4 : (L + R) / 2, (ctx.textBaseline === "top" ? T + 3 : ctx.textBaseline === "bottom" ? B - 3 : (T + B) / 2) + (k - (A.length - 1) / 2) * (fs + 2))); ctx.restore(); } });
      /* linhas (line.new) e polylines */
      (D.segs || []).forEach((s?) => { const q = this.segXY(s, W); if (!q) return; ctx.save(); ctx.strokeStyle = s.color; ctx.lineWidth = s.w; ctx.setLineDash(s.dash); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[2], q[3]); ctx.stroke();
        const head = (ax?, ay?, bx?, by?) => { const an = Math.atan2(by - ay, bx - ax), k = 6 + s.w * 2; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(bx - k * Math.cos(an - .45), by - k * Math.sin(an - .45)); ctx.lineTo(bx, by); ctx.lineTo(bx - k * Math.cos(an + .45), by - k * Math.sin(an + .45)); ctx.stroke(); };
        if (s.arrow === "right" || s.arrow === "both") head(q[0], q[1], q[2], q[3]); if (s.arrow === "left" || s.arrow === "both") head(q[2], q[3], q[0], q[1]); ctx.restore(); });
      (D.polys || []).forEach((p?) => { const Q = p.pts.map(([i, v]) => [X(i), Y(v)]).filter((q?) => q[0] != null && q[1] != null); if (Q.length < 2 || !p.color) return; ctx.save(); ctx.strokeStyle = p.color; ctx.lineWidth = p.w; ctx.setLineDash(p.dash); ctx.beginPath();
        Q.forEach((q?, k?) => { if (!k) ctx.moveTo(q[0], q[1]); else if (p.curved && k < Q.length - 1){ const m = [(q[0] + Q[k + 1][0]) / 2, (q[1] + Q[k + 1][1]) / 2]; ctx.quadraticCurveTo(q[0], q[1], m[0], m[1]); } else ctx.lineTo(q[0], q[1]); }); if (p.closed) ctx.closePath(); ctx.stroke(); ctx.restore(); });
      /* formas, caracteres e setas (plotshape / plotchar / plotarrow) */
      (D.shapes || []).forEach((S?) => { for (let i = i0; i <= i1; i++){ const o = S.v[i]; if (!o) continue; const x = X(i); if (x == null) continue; this.shapeAt(ctx, S, o, x, i, Y, H); } });
      /* operações da estratégia */
      (D.trades || []).forEach((tr?) => this.tradeMark(ctx, tr, X, Y));
      /* labels */
      (D.labels || []).forEach((l?) => { const x = XP(l, l.i); if (x == null) return; let y; const bar = pn.bars[Math.round(l.i)];
        if (l.yloc === "ab" && bar) y = Y(bar.high) - 4; else if (l.yloc === "bl" && bar) y = Y(bar.low) + 4; else y = Y(l.y); if (y == null) return; this.label(ctx, l, x, y); });
    });
    if (back === false) pineTipLater(this);
  }
  segXY(s?, W?){ const ts = this.pane.chart.timeScale(), D = this.d, pin = s.pin && D.pinL != null, x1 = pin ? W - (D.pinL - s.i1) * D.pinBs : lxOf(ts, s.i1), x2 = pin ? W - (D.pinL - s.i2) * D.pinBs : lxOf(ts, s.i2), y1 = this.host.priceToCoordinate(s.p1), y2 = this.host.priceToCoordinate(s.p2); if ([x1, x2, y1, y2].some((v?) => v == null)) return null;
    let a = [x1, y1], b = [x2, y2]; const k = x2 !== x1 ? (y2 - y1) / (x2 - x1) : null, R = x2 >= x1;
    if (k != null && (s.ext === "right" || s.ext === "both")){ const xe = R ? W : 0; b = [xe, y1 + k * (xe - x1)]; }
    if (k != null && (s.ext === "left" || s.ext === "both")){ const xe = R ? 0 : W; a = [xe, y1 + k * (xe - x1)]; }
    return [a[0], a[1], b[0], b[1]]; }
  shapeAt(ctx?, S?, o?, x?, i?, Y?, H?){ const pn = this.pane, bar = pn.bars[i], sz = PSIZE[o.size || S.size] || PSIZE.small, loc = String(o.loc || S.loc || "AboveBar").toLowerCase(), col = o.color || S.color;
    let y, dir = 1;   // dir: 1 = o desenho fica abaixo do ponto (acima da vela), -1 = acima do ponto (abaixo da vela)
    if (loc === "abovebar"){ y = this.overlay && bar ? Y(bar.high) - 4 : Y(o.val) - 4; dir = -1; }
    else if (loc === "belowbar"){ y = this.overlay && bar ? Y(bar.low) + 4 : Y(o.val) + 4; dir = 1; }
    else if (loc === "top"){ y = 4; dir = 1; } else if (loc === "bottom"){ y = H - 4; dir = -1; } else { y = Y(o.val); dir = 0; }
    if (y == null) return;
    /* shape.labelup / labeldown: como no TradingView, um rótulo com a ponta no ponto e o texto DENTRO (mesmo desenho do label.new) */
    const sh0 = String(o.shape || S.shape || "").replace("shape_", "");
    if (S.kind === "shape" && (sh0 === "label_up" || sh0 === "label_down")){ const up = sh0 === "label_up", txt = o.text != null ? o.text : S.text;
      const yt = loc === "abovebar" || loc === "belowbar" ? y : loc === "top" || loc === "bottom" ? y : Y(o.val); if (yt == null) return;
      this.label(ctx, {text:txt || "", style:up ? "style_label_up" : "style_label_down", color:col, textcolor:o.tcolor || S.tcolor || "#ffffff", size:o.size || S.size || "normal"}, x, yt); return; }
    const cy = dir === -1 ? y - sz / 2 : dir === 1 ? y + sz / 2 : y; ctx.save(); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    if (S.kind === "char"){ ctx.font = Math.round(sz * 1.25) + "px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(o.ch || S.ch || "★", x, cy); }
    else if (S.kind === "arrow"){ const up = o.val > 0, L = Math.max(12, Math.min(48, S.max ? Math.abs(o.val) / S.max * 40 + 10 : 20)), yb = up ? Y(bar ? bar.low : o.val) + 4 : Y(bar ? bar.high : o.val) - 4, s = up ? 1 : -1;
      ctx.fillStyle = up ? (S.up || "#089981") : (S.dn || "#f23645"); ctx.beginPath(); ctx.moveTo(x, yb); ctx.lineTo(x + 5, yb + s * 7); ctx.lineTo(x + 1.6, yb + s * 7); ctx.lineTo(x + 1.6, yb + s * L); ctx.lineTo(x - 1.6, yb + s * L); ctx.lineTo(x - 1.6, yb + s * 7); ctx.lineTo(x - 5, yb + s * 7); ctx.closePath(); ctx.fill(); ctx.restore(); return; }
    else { const sh = String(o.shape || S.shape || "shape_xcross").replace("shape_", ""), r = sz / 2; ctx.beginPath();
      if (sh === "triangle_up" || sh === "arrow_up"){ ctx.moveTo(x, cy - r); ctx.lineTo(x + r, cy + r); ctx.lineTo(x - r, cy + r); ctx.closePath(); ctx.fill(); }
      else if (sh === "triangle_down" || sh === "arrow_down"){ ctx.moveTo(x, cy + r); ctx.lineTo(x + r, cy - r); ctx.lineTo(x - r, cy - r); ctx.closePath(); ctx.fill(); }
      else if (sh === "circle"){ ctx.arc(x, cy, r, 0, TAU); ctx.fill(); }
      else if (sh === "square"){ ctx.rect(x - r, cy - r, sz, sz); ctx.fill(); }
      else if (sh === "diamond"){ ctx.moveTo(x, cy - r); ctx.lineTo(x + r, cy); ctx.lineTo(x, cy + r); ctx.lineTo(x - r, cy); ctx.closePath(); ctx.fill(); }
      else if (sh === "cross"){ ctx.moveTo(x - r, cy); ctx.lineTo(x + r, cy); ctx.moveTo(x, cy - r); ctx.lineTo(x, cy + r); ctx.stroke(); }
      else if (sh === "flag"){ ctx.moveTo(x - r * .6, cy + r); ctx.lineTo(x - r * .6, cy - r); ctx.lineTo(x + r, cy - r * .5); ctx.lineTo(x - r * .6, cy); ctx.stroke(); ctx.fill(); }
      else if (sh === "label_up" || sh === "label_down"){ const w = Math.max(sz * 1.6, 14), up = sh === "label_up"; ctx.moveTo(x, up ? cy - r : cy + r); ctx.lineTo(x + 4, up ? cy - r + 4 : cy + r - 4); ctx.lineTo(x + w / 2, up ? cy - r + 4 : cy + r - 4); ctx.lineTo(x + w / 2, up ? cy + r + 4 : cy - r - 4); ctx.lineTo(x - w / 2, up ? cy + r + 4 : cy - r - 4); ctx.lineTo(x - w / 2, up ? cy - r + 4 : cy + r - 4); ctx.lineTo(x - 4, up ? cy - r + 4 : cy + r - 4); ctx.closePath(); ctx.fill(); }
      else { ctx.moveTo(x - r, cy - r); ctx.lineTo(x + r, cy + r); ctx.moveTo(x + r, cy - r); ctx.lineTo(x - r, cy + r); ctx.stroke(); } }
    const tx = o.text != null ? o.text : S.text; if (tx){ ctx.font = "11px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = o.tcolor || S.tcolor || col;
      ctx.textBaseline = dir === -1 ? "bottom" : "top"; String(tx).split("\n").forEach((l?, k?, A?) => ctx.fillText(l, x, dir === -1 ? cy - sz / 2 - 3 - (A.length - 1 - k) * 13 : cy + sz / 2 + 3 + k * 13)); }
    ctx.restore(); }
  label(ctx?, l?, x?, y?){ const st = String(l.style || "style_label_down").replace("style_", ""), fs = PLBL[l.size] || 12, bg = l.color, fg = l.textcolor, L = String(l.text || "").split("\n");
    ctx.save(); ctx.font = fs + "px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textBaseline = "middle"; const lh = fs + 3, w = Math.max(0, ...L.map((s?) => ctx.measureText(s).width)) + (L[0] ? 12 : 0), h = L.length * lh + 6, tip = 6;
    const area = (ax?, ay?, aw?, ah?) => { if (l.tip && this.tips) this.tips.push({x:ax, y:ay, w:aw, h:ah, t:l.tip}); };
    const text = (cx?, cy?) => { ctx.fillStyle = fg; ctx.textAlign = l.align === "left" ? "left" : l.align === "right" ? "right" : "center"; L.forEach((s?, k?) => ctx.fillText(s, ctx.textAlign === "left" ? cx - w / 2 + 6 : ctx.textAlign === "right" ? cx + w / 2 - 6 : cx, cy + (k - (L.length - 1) / 2) * lh)); };
    const box = (bx?, by?) => { ctx.fillStyle = bg; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 3); else ctx.rect(bx, by, w, h); ctx.fill(); };
    if (/^label_(down|up|left|right|center|lower_left|lower_right|upper_left|upper_right)$/.test(st)){ if (!L[0] && !bg) { ctx.restore(); return; }
      let bx = x - w / 2, by = y - h / 2; ctx.fillStyle = bg; ctx.beginPath();
      if (st === "label_down"){ by = y - tip - h; ctx.moveTo(x - 5, by + h); ctx.lineTo(x, y); ctx.lineTo(x + 5, by + h); }
      else if (st === "label_up"){ by = y + tip; ctx.moveTo(x - 5, by); ctx.lineTo(x, y); ctx.lineTo(x + 5, by); }
      else if (st === "label_left"){ bx = x + tip; ctx.moveTo(bx, y - 5); ctx.lineTo(x, y); ctx.lineTo(bx, y + 5); }
      else if (st === "label_right"){ bx = x - tip - w; ctx.moveTo(bx + w, y - 5); ctx.lineTo(x, y); ctx.lineTo(bx + w, y + 5); }
      else if (st === "label_lower_left"){ bx = x; by = y; } else if (st === "label_lower_right"){ bx = x - w; by = y; } else if (st === "label_upper_left"){ bx = x; by = y - h; } else if (st === "label_upper_right"){ bx = x - w; by = y - h; }
      ctx.closePath(); if (bg) ctx.fill(); if (bg) box(bx, by); area(Math.min(bx, x), Math.min(by, y), Math.max(bx + w, x) - Math.min(bx, x), Math.max(by + h, y) - Math.min(by, y)); text(bx + w / 2, by + h / 2); ctx.restore(); return; }
    if (st === "none" || st === "text_outline"){ text(x, y); area(x - w / 2, y - h / 2, w, h); ctx.restore(); return; }
    /* estilos de forma: forma no ponto e o texto embaixo/em cima */
    const S = {kind:"shape", shape:"shape_" + ({xcross:"xcross", cross:"cross", triangleup:"triangle_up", triangledown:"triangle_down", flag:"flag", circle:"circle", arrowup:"arrow_up", arrowdown:"arrow_down", square:"square", diamond:"diamond"}[st] || "xcross"), color:bg || "#2962ff", size:l.size === "auto" ? "small" : l.size};
    this.shapeAt(ctx, S, {loc:"absolute", val:null}, x, Math.round(l.i), () => y, 0); { const z = PSIZE[S.size] || PSIZE.small; area(x - Math.max(z, w) / 2, y - z / 2, Math.max(z, w), z + (L[0] ? 10 + L.length * lh - z / 2 : 0)); } if (L[0]){ ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "top"; L.forEach((s?, k?) => ctx.fillText(s, x, y + 10 + k * lh)); }
    ctx.restore(); }
  tradeMark(ctx?, tr?, X?, Y?){ const pn = this.pane, mark = (i?, long?, entry?, txt?) => { const x = X(i), b = pn.bars[i]; if (x == null || !b) return; const up = long === entry, y = up ? Y(b.low) + 4 : Y(b.high) - 4; if (y == null) return;
      const col = entry ? (long ? "#2962ff" : "#e91e63") : (long ? "#e91e63" : "#2962ff"), s = up ? 1 : -1; ctx.save(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 6, y + s * 8); ctx.lineTo(x + 2, y + s * 8); ctx.lineTo(x + 2, y + s * 16); ctx.lineTo(x - 2, y + s * 16); ctx.lineTo(x - 2, y + s * 8); ctx.lineTo(x - 6, y + s * 8); ctx.closePath(); ctx.fill();
      ctx.font = "10px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = up ? "top" : "bottom"; ctx.fillText(txt, x, y + s * 19); ctx.restore(); };
    const long = tr.size >= 0; if (tr.ei != null) mark(tr.ei, long, true, String(tr.entry_id || (long ? "Long" : "Short")) + (Math.abs(tr.size) !== 1 ? " " + fmt(Math.abs(tr.size), 3) : ""));
    if (tr.xi != null){ mark(tr.xi, long, false, String(tr.exit_id || "Saída").replace(/^Close entry\(s\) order /, "Close ") + (tr.profit != null ? " " + (tr.profit >= 0 ? "+" : "") + fmt(tr.profit, 2) : ""));
      const x1 = X(tr.ei), x2 = X(tr.xi), y1 = Y(tr.entry_price), y2 = Y(tr.exit_price); if ([x1, x2, y1, y2].every((v?) => v != null)){ ctx.save(); ctx.strokeStyle = tr.profit >= 0 ? "rgba(41,98,255,.7)" : "rgba(233,30,99,.7)"; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore(); } } }
}

/* ---------- dica (tooltip) dos rótulos e das células de tabela: ao passar o mouse; no toque, tocando no rótulo ---------- */
let pineTipEl = null, pineTipAt = null, pineTipQ = 0;   // balão, última posição {pn, x, y} e reconferência pendente
function pineTipHide(){ if (pineTipEl){ pineTipEl.remove(); pineTipEl = null; } pineTipAt = null; }
/* o que há com dica sob o ponto da tela: o que foi desenhado por último ganha */
function pineTipHit(pn?, x?, y?){
  for (const td of pn.body.querySelectorAll(".ptbl td[data-tip]")){ const r = td.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return {t:td.dataset.tip, l:r.left, r:r.right, top:r.top, b:r.bottom}; }
  const C = (pn.custom || []).filter((c?) => !c.dead && c.pl && c.pl.tips && c.pl.tips.length);
  for (let i = C.length - 1; i >= 0; i--){ const pl = C[i].pl; let q; try { const tr = pl.host.getPane().getHTMLElement(); q = tr && tr.children[1] && tr.children[1].getBoundingClientRect(); } catch(e) {} if (!q || x < q.left || x > q.right || y < q.top || y > q.bottom) continue;
    for (let k = pl.tips.length - 1; k >= 0; k--){ const a = pl.tips[k], l = q.left + a.x, top = q.top + a.y; if (x >= l && x <= l + a.w && y >= top && y <= top + a.h) return {t:a.t, l, r:l + a.w, top, b:top + a.h}; } }
  return null;
}
function pineTipShow(pn?, x?, y?){
  const h = pineTipHit(pn, x, y); if (!h){ pineTipHide(); return false; }
  if (!pineTipEl){ pineTipEl = document.createElement("div"); pineTipEl.className = "u-tip pine-tip"; pineTipEl.setAttribute("role", "tooltip"); document.body.appendChild(pineTipEl); }
  if (pineTipEl.textContent !== h.t) pineTipEl.textContent = h.t;
  const w = pineTipEl.offsetWidth, e = pineTipEl.offsetHeight, W = innerWidth, H = innerHeight;
  pineTipEl.style.left = Math.max(6, Math.min(W - w - 6, (h.l + h.r) / 2 - w / 2)) + "px";
  pineTipEl.style.top = Math.max(6, h.top - e - 6 >= 6 ? h.top - e - 6 : Math.min(H - e - 6, h.b + 6)) + "px";
  pineTipAt = {pn, x, y}; return true;
}
/* o gráfico andou, o zoom mudou ou o script recalculou com o mouse parado: confere de novo (o status pode ter mudado) */
function pineTipLater(pl?){ if (!pineTipAt || pineTipQ || pineTipAt.pn !== pl.pane) return; pineTipQ = requestAnimationFrame(() => { pineTipQ = 0; const a = pineTipAt; if (a) a.pn.body.isConnected ? pineTipShow(a.pn, a.x, a.y) : pineTipHide(); }); }
function pineTipBind(pane?){ const el = pane.body; el._tipPane = pane; if (el.dataset.pineTip) return; el.dataset.pineTip = "1"; let dn = null;
  const over = (e?) => e.target && e.target.closest && e.target.closest("button, a, input, select, .objbar, .favbar");
  el.addEventListener("pointermove", (e?) => { const pn = el._tipPane; if (e.pointerType === "touch") return; if (e.buttons || pn.temp || tool !== "cursor" || over(e)) return pineTipHide(); pineTipShow(pn, e.clientX, e.clientY); });
  el.addEventListener("pointerleave", (e?) => { if (e.pointerType !== "touch") pineTipHide(); });
  el.addEventListener("pointerdown", (e?) => { dn = e.pointerType === "touch" ? {x:e.clientX, y:e.clientY, t:Date.now(), had:pineTipEl} : null; pineTipHide(); }, true);
  el.addEventListener("pointerup", (e?) => { const pn = el._tipPane, d = dn; dn = null; if (!d || pn.temp || tool !== "cursor" || over(e) || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || Date.now() - d.t > 500) return; if (!d.had) pineTipShow(pn, d.x, d.y); }, true);
}
document.addEventListener("pointerdown", (e?) => { if (pineTipEl && !(e.target && e.target.closest && e.target.closest(".chart"))) pineTipHide(); }, true);

/* ---------- monta o que a camada desenha a partir do resultado ---------- */
const P_DASH = (s?) => /dot/.test(s || "") ? [2, 3] : /dash/.test(s || "") ? [6, 4] : [];
/* cor do gráfico em #rrggbb (o Pine compara e mistura cores nesse formato) */
function pineHex(c?){ const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(String(c || "")); return m ? "#" + [m[1], m[2], m[3]].map((v?) => (+v).toString(16).padStart(2, "0")).join("") : String(c || "#131722").slice(0, 7); }
/* extend do PineTS vem abreviado: r / l / b */
const EXT_OF = (e?) => ({r:"right", l:"left", b:"both", n:"none"})[e] || e;
/* format.volume do TradingView: 4 algarismos significativos com K/M/B, sem zeros à direita */
function pineVol(x?){ const a = Math.abs(x), [d, u] = a >= 1e9 ? [1e9, "B"] : a >= 1e6 ? [1e6, "M"] : a >= 1e3 ? [1e3, "K"] : [1, ""];
  const v = +(x / d).toPrecision(4); return (u ? fmt(v, Math.max(0, 3 - Math.floor(Math.log10(Math.abs(v) || 1)))).replace(/([.,]\d*?)0+$/, "$1").replace(/[.,]$/, "") : fmt(Math.round(v), 0)) + u; }
/* nome no gráfico: o shorttitle quando o script define, senão o title (como no TradingView) */
function pineShortOf(res?, src?){ const m = /(?:indicator|strategy)\s*\(([\s\S]*?)\)\s*\n/.exec(String(src || "").slice(0, 4000)); if (m){ const a = m[1];
    const st = /shorttitle\s*=\s*["']([^"']+)["']/.exec(a) || /^\s*(?:title\s*=\s*)?["'][^"']*["']\s*,\s*["']([^"']+)["']/.exec(a); if (st) return st[1]; }
  return (res.indicator && (res.indicator.shorttitle || res.indicator.title)) || ""; }
function pineRender(pane?, ind?, ctx?, res?){
  const p = ind.params, raw = pane.raw, N = raw.length, tIdx = new Map(); raw.forEach((b?, i?) => tIdx.set(b.t, i));
  const strat = res.strategy, ov0 = strat ? strat.config.overlay !== false : !res.indicator || res.indicator.overlay !== false, overlay = ind.paneMode ? ind.paneMode === "main" : ov0;
  if (!ctx.nRun++){ ctx.overlay = overlay; if (p._ov !== overlay){ p._ov = overlay; save(); } ctx.pi = overlay ? 0 : Math.max(1, pane.chart.panes().length); p._title = pineShortOf(res, p.src) || (res.indicator && res.indicator.title) || (strat && strat.config.title) || p._title || "Pine"; ctx.isStrat = !!strat; }
  const hlv: any = {};   /* hlines: o fill entre duas vai de borda a borda, como no TradingView */
  /* casas decimais: indicator(precision=…) quando o script diz; senão as do ativo (no gráfico) ou 2 (painel), como no TradingView */
  const pm = /(?:indicator|strategy)\s*\([\s\S]*?precision\s*=\s*(\d+)/.exec(String(p.src || "").slice(0, 4000)), prec = pm ? +pm[1] : null;   // o PineTS sempre devolve 10 quando o script não diz
  /* como no TradingView: sem precision= vale a do ativo (no gráfico e no painel); format.volume abrevia (836 · 2,13K · 194,3K)
     e format.percent põe o "%" */
  const SYp = p.style && p.style.prec != null && p.style.prec !== "" && p.style.prec !== "auto" ? +p.style.prec : null;
  const fm = /(?:indicator|strategy)\s*\([\s\S]*?format\s*=\s*format\.(\w+)/.exec(String(p.src || "").slice(0, 4000)), pfmt = fm ? fm[1] : "inherit";
  const dd = () => SYp != null ? SYp : prec != null ? prec : pfmt === "volume" ? 0 : pfmt === "percent" ? 2 : (pane.dec != null ? pane.dec : 2),
    ffmt = (x?) => !isFinite(x) ? "" : pfmt === "volume" ? pineVol(x) : fmt(x, dd()) + (pfmt === "percent" ? "%" : ""), plots = res.plots || {}, byTitle: any = {}, lines = [], D: any = {bgs:[], fills:[], linefills:[], boxes:[], polys:[], hlines:[], candles:[], segs:[], shapes:[], labels:[], trades:[], prices:[]};
  /* offset do plot/plotshape (ex.: divergências do RSI com offset = -5): o valor vai para a vela i + offset */
  const arrOf = (d?, off?) => { off = Math.round(+off || 0); const v = Array(N).fill(NaN), cs = Array(N).fill(null), raw2 = Array(N).fill(undefined); (d || []).forEach((x?) => { let i = tIdx.get(x.time); if (i == null) return; i += off; if (i < 0 || i >= N) return; raw2[i] = x; const y = x.value; if (typeof y === "number" && isFinite(y)){ v[i] = y; cs[i] = x.options && x.options.color; } }); return {v, cs, raw:raw2}; };
  const barCol = new Map(); let hostFirst = null;
  /* 0.53.0: aba Estilo da janela do indicador — mostrar/ocultar, cor, espessura e estilo de cada plot, linhas fixas
     (cor e valor), preenchimentos e fundo; passa por cima do que o script define, como no TradingView. O catálogo vai para a aba. */
  const SY: any = p.style || {}, SP = SY.plots || {}, SH = SY.hlines || {}, SF = SY.fills || {};
  const cat: any = {plots:[], hlines:[], fills:[], bg:false}; ctx.styleCat = cat;
  Object.entries(plots).forEach(([k, pl0]: any) => {
    let pl = pl0, o = pl.options || {}; const st = o.style || "";
    if (k.startsWith("__") || st === "fill") return;
    if (st === "background"){ cat.bg = true; if (SY.bgHide) return; }
    if (st === "hline"){ const d0 = (pl.data || []).find((x?) => isFinite(x.value)); cat.hlines.push({k, title:o.title || k, price:d0 ? d0.value : NaN, color:pcol(o.color) || "#787b86", dash:o.linestyle || "dashed"});
      const ov = SH[k]; if (ov){ if (ov.hide) return; o = Object.assign({}, o, ov.color ? {color:ov.color} : {}, ov.dash ? {linestyle:ov.dash} : {});
        if (isFinite(ov.price) && d0) pl = Object.assign({}, pl, {data:(pl.data || []).map((x?) => Object.assign({}, x, {value:+ov.price}))}); } }
    else if (st !== "barcolor" && st !== "background" && st !== "shape" && st !== "char" && st !== "candle" && st !== "bar"){
      cat.plots.push({k, title:o.title && !/^#\d+$/.test(o.title) ? o.title : t("Plot") + " " + (cat.plots.length + 1), color:pcol(o.color) || "#2962ff", width:+o.linewidth || 1, dash:o.linestyle || "solid", kind:/histogram|columns/.test(st) ? "hist" : /area/.test(st) ? "area" : /cross|circles/.test(st) ? "dots" : "line"});
      const ov = SP[k]; if (ov){ if (ov.hide){ if (ctx.ser[k]) ctx.ser[k].setData([]); return; }
        o = Object.assign({}, o, ov.color ? {color:ov.color, _fix:true} : {}, ov.width ? {linewidth:ov.width} : {}, ov.dash ? {linestyle:ov.dash} : {}); } }
    if (st === "background"){ const B = Array(N).fill(null); (pl.data || []).forEach((x?) => { const i = tIdx.get(x.time), c = x.options && x.options.color; if (i != null && c) B[i] = SY.bgColor || pcol(c); }); D.bgs.push(B); return; }
    if (st === "barcolor"){ (pl.data || []).forEach((x?) => { const i = tIdx.get(x.time), c = x.options && x.options.color; if (i != null && c && pane.bars[i]) barCol.set(pane.bars[i].time, pcol(c)); }); return; }
    if (st === "hline"){ const d = (pl.data || []).find((x?) => isFinite(x.value)); if (!d) return; byTitle[k] = Array(N).fill(d.value); hlv[k] = d.value; if (o.display !== "none") D.hlines.push({price:d.value, color:pc2(o.color, "#787b86"), w:+o.linewidth || 1, dash:P_DASH(o.linestyle || "dashed")}); if (o.display !== "none") D.prices.push(d.value); return; }   /* hline oculta (ex.: ±100 do BB %b, só para o fill) não entra na escala */
    if (st === "shape" || st === "char"){ const a = arrOf(pl.data, o.offset), isArrow = !o.shape && !o.char && k.startsWith("plotarrow");
      const S: any = {kind:isArrow ? "arrow" : st === "char" ? "char" : "shape", shape:o.shape, ch:o.char, loc:o.location, color:pc2(o.color, isArrow ? null : "#2962ff"), text:o.text, tcolor:pc2(o.textcolor, null), size:o.size, up:pc2(o.colorup, null), dn:pc2(o.colordown, null), v:Array(N).fill(null)};
      let mx = 0; a.raw.forEach((x?, i?) => { if (!x) return; const v = x.value; const on = v === true || (typeof v === "number" && isFinite(v) && (isArrow ? v !== 0 : true)); if (!on) return;
        const op = x.options || {}; S.v[i] = {val:typeof v === "number" ? v : NaN, color:pcol(op.color), shape:op.shape, ch:op.char, loc:op.location, text:op.text, tcolor:pcol(op.textcolor)}; if (isArrow) mx = Math.max(mx, Math.abs(v)); });
      if (isArrow) S.max = mx; if (!isArrow && String(o.location || "").toLowerCase() === "absolute") a.v.forEach((v?) => isFinite(v) && D.prices.push(v)); D.shapes.push(S); return; }
    if (st === "candle" || st === "bar"){ const C = {bar:st === "bar", color:pc2(o.color, "#2962ff"), v:Array(N).fill(null)};
      (pl.data || []).forEach((x?) => { const i = tIdx.get(x.time), q = x.value; if (i == null || !Array.isArray(q) || !q.every(isFinite)) return; const op = x.options || {}; C.v[i] = [q[0], q[1], q[2], q[3], pcol(op.color), pcol(op.wickcolor || o.wickcolor), pcol(op.bordercolor || o.bordercolor)]; D.prices.push(q[1], q[2]); });
      D.candles.push(C); return; }
    const {v, cs: cs0} = arrOf(pl.data, o.offset); byTitle[k] = v; const cs = o._fix ? cs0.map(() => null) : cs0;   /* cor escolhida no Estilo vale para o plot todo */
    const disp = String(o.display == null ? "all" : o.display), onPane = disp === "all" || disp.includes("pane"), onStatus = disp === "all" || disp.includes("status");
    if (!v.some(isFinite)){ if (ctx.ser[k]) ctx.ser[k].setData([]); return; }
    const col = pcol(o.color) || pcol(cs.find(Boolean)) || "#2962ff";
    lines.push({name:o.title || k, v, col, status:onStatus});
    if (!onPane) return;
    const hist = /histogram|columns/.test(st), area = /area/.test(st), cross = /cross|circles/.test(st);
    if (!ctx.ser[k]){
      const base = {priceLineVisible:false, lastValueVisible:disp.includes("price_scale") || (disp === "all" && !ctx.overlay), crosshairMarkerVisible:false};
      ctx.ser[k] = pane.chart.addSeries(hist ? LC.HistogramSeries : area ? LC.AreaSeries : LC.LineSeries, Object.assign(hist ? {color:col} : area ? {lineColor:col, topColor:alpha(col.startsWith("#") ? col : "#2962ff", .35), bottomColor:alpha(col.startsWith("#") ? col : "#2962ff", .02), lineWidth:+o.linewidth || 1}
        : {color:col, lineWidth:+o.linewidth || 1, lineType:/step/.test(st) ? 1 : 0, lineStyle:/dot/.test(o.linestyle || "") ? 1 : /dash/.test(o.linestyle || "") ? 2 : 0, lineVisible:!cross, pointMarkersVisible:cross, pointMarkersRadius:cross ? 2 : undefined},
        base, ctx.overlay ? pane.ovOpts(ind) : {}), ctx.pi);
      ctx.ser[k].applyOptions({priceFormat:{type:"custom", minMove:1 / 10 ** dd(), formatter:ffmt}});
      ctx.series.push(ctx.ser[k]);
    }
    /* Estilo: cor/espessura/estilo e "rótulos na escala de preço" aplicados a cada execução (mudam sem recriar a série) */
    { const opt: any = {}; if (SP[k] || o._fix){ if (hist) opt.color = col; else if (area){ opt.lineColor = col; opt.lineWidth = +o.linewidth || 1; } else { opt.color = col; opt.lineWidth = +o.linewidth || 1; opt.lineStyle = /dot/.test(o.linestyle || "") ? 1 : /dash/.test(o.linestyle || "") ? 2 : 0; } }
      if (SY.scaleLbl != null) opt.lastValueVisible = !!SY.scaleLbl; if (Object.keys(opt).length) try { ctx.ser[k].applyOptions(opt); } catch(e) {} }
    if (!hostFirst) hostFirst = ctx.ser[k];
    const uniq = new Set(cs.filter(Boolean)).size > 1;
    /* como no TradingView: plot de linha (style_line, stepline, area) liga os pontos por cima dos "na"; só os estilos "br" quebram.
       A cor de cada trecho é a do ponto onde ele TERMINA (no gráfico daqui é a do ponto onde começa: passa a cor do próximo ponto). */
    const joins = !hist && !cross && !/br$|linebr|stepline_br/.test(st);
    if (joins){ const idx = []; for (let i = 0; i < N; i++) if (isFinite(v[i])) idx.push(i);
      ctx.ser[k].setData(idx.map((i?, j?) => { const nx = idx[j + 1], c = uniq ? (nx != null ? cs[nx] : cs[i]) : null; return c ? {time:pane.bars[i].time, value:v[i], color:pcol(c)} : {time:pane.bars[i].time, value:v[i]}; }));
    } else
    ctx.ser[k].setData(pane.bars.map((b?, i?) => isFinite(v[i]) ? (uniq && cs[i] ? (hist ? {time:b.time, value:v[i], color:pcol(cs[i])} : {time:b.time, value:v[i], color:pcol(cs[i])}) : {time:b.time, value:v[i]}) : {time:b.time}));
  });
  /* fill() entre plots ou hlines (cor fixa ou por vela) */
  let fillN = 0;
  Object.values(plots).forEach((pl?: any) => { let o = pl.options || {}; if (o.style !== "fill") return; const fk = "f" + (fillN++); cat.fills.push({k:fk, title:o.title || t("Preenchimento") + " " + fillN, color:pcol(o.color) || "#2962ff"});
    const fov = SF[fk]; if (fov){ if (fov.hide) return; if (fov.color) o = Object.assign({}, o, {color:fov.color, _fix:true}); }
    const up = byTitle[o.plot1], dn = byTitle[o.plot2]; if (!up || !dn) return;
    const cs = Array(N).fill(null); let any = false; (pl.data || []).forEach((x?) => { const i = tIdx.get(x.time), c = x.options && x.options.color; if (i != null && c){ cs[i] = pcol(c); any = true; } });
    if (o._fix){ cs.fill(null); any = false; }
    const c0 = pcol(o.color); if (!c0 && !any) return;
    if (hlv[o.plot1] != null && hlv[o.plot2] != null){ const u = [...new Set(cs.filter(Boolean))], col = !any ? c0 : u.length === 1 && cs.filter(Boolean).length > N * .9 ? u[0] : null;
      if (col){ (D.hfills = D.hfills || []).push({a:hlv[o.plot1], b:hlv[o.plot2], color:col}); return; } }
    D.fills.push({up, dn, color:c0, cs:any ? cs.map((c?) => c || c0) : null}); });
  /* desenhos (line/box/label/linefill/polyline) */
  const last = (k?) => { const d = plots[k] && plots[k].data; return d && d.length ? (d[d.length - 1].value || []) : []; };
  /* bar_index do script → vela do gráfico pelo horário (as velas do PineTS e as do gráfico podem não começar no mesmo ponto,
     ex.: histórico carregado enquanto o script rodava) — antes era usado direto e os desenhos ficavam deslocados ou sumiam */
  const BT = res.times || [], lastK = BT.length - 1, lastI = lastK >= 0 ? tIdx.get(BT[lastK]) : null;
  const xbi = (x?) => { if (!BT.length || !isFinite(x)) return x; const k = Math.round(x);
    if (k >= 0 && k <= lastK){ const i = tIdx.get(BT[k]); return i != null ? i + (x - k) : null; }
    if (lastI == null) return x; return k > lastK ? lastI + (x - lastK) : (tIdx.get(BT[0]) ?? 0) + x; };
  const xi = (x?, xloc?) => xloc === "bt" ? (tIdx.has(x) ? tIdx.get(x) : pane.timeToLogical(x / 1000)) : xbi(x);
  /* 0.50.4: desenhos na hora chart.right_visible_bar_time (ex.: VRVP) ficam presos à escala de preços: guardam a
     distância em pixels até a borda direita e não andam ao arrastar/zoom (o script recalcula os valores logo depois) */
  const pinT = res._pinT, pinL = pinT != null ? xi(pinT, "bt") : null; if (pinL != null){ D.pinL = pinL; D.pinBs = Math.max(.1, pane.chart.timeScale().options().barSpacing || 6); }
  const pinT0 = res._pinT0, pinned = (xloc?, ...xs) => pinL != null && xloc === "bt" && xs.every((x?) => isFinite(x) && x >= pinT0 - 1 && x <= pinT + 1);
  const arrowOf = (st?) => /arrow_both/.test(st) ? "both" : /arrow_right/.test(st) ? "right" : /arrow_left/.test(st) ? "left" : null;
  const segOf = (l?) => { const i1 = xi(l.x1, l.xloc), i2 = xi(l.x2, l.xloc); if (i1 == null || i2 == null || !isFinite(l.y1) || !isFinite(l.y2)) return null; D.prices.push(l.y1, l.y2);
    return {i1, i2, p1:l.y1, p2:l.y2, color:pc2(l.color, "#2962ff"), w:+l.width || 1, dash:P_DASH(l.style), ext:EXT_OF(l.extend), arrow:arrowOf(l.style)}; };
  last("__lines__").filter((l?) => !l._deleted).forEach((l?) => { const s: any = segOf(l); if (s && pinned(l.xloc, l.x1, l.x2)) s.pin = true; if (s && !isNaC(l.color)) D.segs.push(s); });   /* linha com color = na: invisível (mas ainda vale para linefill) */
  last("__linefills__").filter((f?) => !f._deleted && f.line1 && f.line2 && !f.line1._deleted && !f.line2._deleted).forEach((f?) => { const a = segOf(f.line1), b = segOf(f.line2); if (a && b) D.linefills.push({l1:a, l2:b, color:pc2(f.color, "rgba(41,98,255,.2)")}); });
  last("__boxes__").filter((b?) => !b._deleted).forEach((b?) => { const l = xi(b.left, b.xloc), r = xi(b.right, b.xloc); if (l == null || r == null) return; D.prices.push(b.top, b.bottom);
    D.boxes.push({pin:pinned(b.xloc, b.left, b.right), l, r, t:b.top, b:b.bottom, extend:EXT_OF(b.extend), border:isNaC(b.border_color) ? null : pc2(b.border_color, "#2962ff"), bw:b.border_width == null ? 1 : +b.border_width, dash:P_DASH(b.border_style), bg:pc2(b.bgcolor, null), text:b.text, tcolor:pc2(b.text_color, "#d1d4dc"), tsize:b.text_size, halign:b.text_halign, valign:b.text_valign}); });
  last("__polylines__").filter((l?) => !l._deleted).forEach((pl?) => { const pts = (pl.points || []).map((q?) => [xi(pl.xloc === "bt" ? q.time : q.index, pl.xloc), q.price]).filter((q?) => q[0] != null && isFinite(q[1])); pts.forEach((q?) => D.prices.push(q[1]));
    D.polys.push({pts, color:pc2(pl.line_color, "#2962ff"), fill:pc2(pl.fill_color, null), w:+pl.line_width || 1, dash:P_DASH(pl.line_style), closed:!!pl.closed, curved:!!pl.curved}); });
  last("__labels__").filter((l?) => !l._deleted).forEach((l?) => { const i = xi(l.x, l.xloc); if (i == null) return; if (l.yloc === "pr" && !isFinite(l.y)) return; if (l.yloc === "pr") D.prices.push(l.y);
    const none = /none|text_outline/.test(l.style || ""); D.labels.push({pin:pinned(l.xloc, l.x), i, y:l.y, yloc:l.yloc, text:l.text, style:l.style, color:pc2(l.color, none ? null : "#2962ff"), textcolor:pc2(l.textcolor, none ? pc2(l.color, "#d1d4dc") : "#ffffff"), size:l.size, align:l.textalign, tip:l.tooltip == null ? "" : String(l.tooltip)}); });
  /* estratégia: setas de entrada/saída e o resultado */
  if (strat){ const idx = (tm?, bi?) => tIdx.has(tm) ? tIdx.get(tm) : (isFinite(bi) ? bi : null);
    strat.closed.concat(strat.open).forEach((tr?) => D.trades.push(Object.assign({}, tr, {ei:idx(tr.entry_time, tr.entry_bar_index), xi:tr.exit_time != null ? idx(tr.exit_time, tr.exit_bar_index) : null}))); ctx.strategy = strat; }
  /* barcolor nas velas do gráfico */
  const bcKey = [...barCol.entries()].map((e?) => e.join(":")).join(","); if (bcKey !== ctx.bcKey){ ctx.bcKey = bcKey; ctx.barCol = barCol; pineBarColors(pane); }
  /* camada: no gráfico principal ou presa à 1ª série do painel do script */
  let host = ctx.overlay ? pane.series : hostFirst;
  if (!host && (D.hlines.length || D.boxes.length || D.segs.length || D.labels.length || D.shapes.length || D.bgs.length || D.candles.length || D.polys.length)){
    if (!ctx.hostSer){ ctx.hostSer = pane.chart.addSeries(LC.LineSeries, {color:"rgba(0,0,0,0)", lineVisible:false, priceLineVisible:false, lastValueVisible:false, crosshairMarkerVisible:false}, ctx.pi); ctx.series.push(ctx.hostSer);
      ctx.hostSer.applyOptions({priceFormat:{type:"custom", minMove:.01, formatter:(x?) => fmt(x, 2)}}); }
    ctx.hostSer.setData(pane.bars.map((b?) => ({time:b.time}))); host = ctx.hostSer; }
  if (host && (!ctx.pl || ctx.pl.host !== host)){ if (ctx.pl){ try { ctx.pl.host.detachPrimitive(ctx.pl); } catch(e) {} } ctx.pl = new PineLayer(pane, host, ctx.overlay); ctx.pl.ctx = ctx; host.attachPrimitive(ctx.pl); }
  if (ctx.pl){ ctx.pl.d = D; ctx.pl.update(); }
  pineTipBind(pane);
  if (!ctx.overlay && ctx.nRun === 1){ pane.orderPanes(); pane.layoutPanes(); pane.buildLegendRows(); pane.updLegend(); }
  if (ctx.nRun === 1 || ctx.ind.hidden) applyIndVis(pane);
  const tbs = last("__tables__").filter((x?) => !x._deleted); drawTable(pane, ctx.own, tbs.length ? {position:String(tbs[tbs.length - 1].position || "bottom_right"), cells:tbs[tbs.length - 1].cells} : null);
  (res.alerts || []).forEach((a?) => { const k = a.time + "|" + a.message + "|" + (a.title || ""); if (ctx.seenAl.has(k)) return; ctx.seenAl.add(k);
    if (p.alertsOn && ctx.nRun > 1) notifyInd(pane, String(a.message || a.title || "alerta"), p._title || "Pine", false, p); });
  ctx.legend = (i?) => SY.statusVals === false ? [] : lines.filter((l?) => l.status).map((l?) => ({name:l.name, v:l.v[i], color:l.col, dd:dd(), f:ffmt}));   /* Estilo › Valores na linha de status */
  pane.updLegend(); if (typeof pinePanelRefresh === "function") pinePanelRefresh();
  if (strat){ ctx.strat = strat; ctx.stBars = pane.raw; ctx.stDec = pane.dec; if (typeof stRefresh === "function") stRefresh(); }
}
function pineBarColors(pane?){ const m = new Map(); (pane.custom || []).forEach((c?) => { if (!c.dead && c.barCol && !(c.ind && c.ind.hidden)) c.barCol.forEach((v?, k?) => m.set(k, v)); });
  pane._barCol = m.size ? m : null; try { pane.series.setData(pane.bars.map((b?, i?) => pane.seriesPoint(b, i))); } catch(e) {} }

/* 0.50.2: área visível do gráfico para chart.left/right_visible_bar_time (ex.: Visible Range Volume Profile).
   A esquerda é a 1ª vela visível; a direita é a borda da escala de preços (passa da última vela quando há espaço vazio),
   assim o perfil fica preso à escala de preços, como o VRVP do TradingView. */
function pineVis(pane?){ try { const ts = pane.chart.timeScale(), r = ts.getVisibleLogicalRange(), B = pane.bars, n = B.length; if (!r || !n) return {};
  const ms = n > 1 ? (B[n - 1].time - B[n - 2].time) * 1000 : 60000, i0 = Math.max(0, Math.min(n - 1, Math.ceil(r.from)));
  /* borda direita exata (encostada na escala de preços): posição lógica do último pixel, interpolada entre as velas */
  const xT = lxOf(ts, r.to), bs = ts.options().barSpacing || 6, iR = xT != null ? r.to + (ts.width() - xT) / bs : r.to;   /* coordinateToLogical arredonda; aqui fica fracionário */
  const lo = Math.max(0, Math.min(n - 1, Math.floor(iR))), tR = iR >= n - 1 ? B[n - 1].time * 1000 + (iR - (n - 1)) * ms : B[lo].time * 1000 + (iR - lo) * (B[lo + 1].time - B[lo].time) * 1000;
  return {visL:B[i0].time * 1000, visR:Math.round(tR)}; } catch(e){ return {}; } }
/* ---------- indicador "pine": usa o motor integrado ---------- */
IND_TYPES.pine.name = "Pine Script";
/* o que define o resultado de uma execução: código, entradas, ativo/tempo e as velas (quantidade e a última) */
function pineRunKey(pane?, pp?){ const r = pane.raw, lb = r[r.length - 1] || {}; return [pane.slot.symbol, pane.slot.interval, r.length, lb.t, pane._rev || 0, JSON.stringify((pp && pp.inputs) || {}), JSON.stringify((pp && pp.props) || {}), pp && pp.src ? pp.src.length : 0].join("|"); }
/* request.security: começa a baixar já, em paralelo, as velas dos tempos que o script vai pedir (o PineTS pede um por vez) */
function pinePrefetch(pane?, p?){ try {
  const src = String(p.src || ""), tfs = new Set(), add = (v?) => { const iv = pineToApp(String(v || "").trim()); if (iv && iv !== pane.slot.interval && /^\d*[SDWM]?$/i.test(String(v).trim()) && String(v).trim()) tfs.add(iv); };
  let m; const re = /input\.timeframe\s*\(\s*(?:defval\s*=\s*)?["']([^"']+)["']/g; while ((m = re.exec(src))) add(m[1]);
  const re2 = /request\.security\s*\([^,]+,\s*["']([^"']+)["']/g; while ((m = re2.exec(src))) add(m[1]);
  Object.values(p.inputs || {}).forEach((v?) => { if (typeof v === "string" && /^\d{1,4}[SDWM]?$|^[1-9]?[DWM]$/.test(v)) add(v); });
  if (/request\.security/.test(src)) [...tfs].slice(0, 12).forEach((iv?) => { try { tfDataOf(pane, iv); } catch(e) {} });
} catch(e) {} }
CUSTOM.pine = {
  async build(pane?, ind?, ctx?){
    const p = ind.params; if (!p.src || !p.src.trim()) return;
    if (pineStdSync(p)) setTimeout(() => { try { save(); } catch(e) {} }, 0);
    ctx.legend = () => [{name:t("Carregando o Pine…"), v:NaN, color:"#868993", msg:true}];
    Object.assign(ctx, {ser:{}, nRun:0, seenAl:new Set(), own:"pn" + Math.random().toString(36).slice(2, 7), logs:[], err:null});
    const used = [];
    let lastRun = 0, busy = false, n0 = 0;
    const run = async () => { const t0 = performance.now(), prov = pineProvider(pane, used);
      let bg = "#131722", fg = "#d1d4dc"; try { const lo = pane.chart.options().layout; bg = (lo.background && (lo.background.color || lo.background.topColor)) || bg; fg = lo.textColor || fg; } catch(e) {}
      const pp = (ctx.ind || ind).params || p, vis = pineVis(pane); ctx.runKey = pineRunKey(pane, pp);   /* lê na hora: as entradas podem ter mudado (o objeto de parâmetros pode ser trocado) */
      const o: any = await pineExec({src:pineApplyProps(pp.src, pp.props || (store.pineDefP && store.pineDefP[pineDefKey(pp)])), inputs:Object.assign({}, pp.inputs || {}), sym:pane.slot.symbol, tf:appToPine(pane.slot.interval), n:pane.raw.length, prov, bg:pineHex(bg), fg:pineHex(fg), now:pane.rp ? pane.rp.clock : 0, ...vis});
      ctx.ms = Math.round(performance.now() - t0); ctx.logs = o.logs || []; ctx.err = null; ctx.engine = "pineapple"; if (o.r && vis.visR != null && /chart\.right_visible_bar_time/.test(pp.src || "")) { o.r._pinT = vis.visR; o.r._pinT0 = vis.visL; } return o.r; };
    const fail = (e?) => { let msg = String(e && e.message || e || t("sem resultado"));
      const lm = /Import "([^"]+)" could not be resolved|Unresolved Pine Script imports?: "([^"]+)"/.exec(msg);
      if (lm){ const path = lm[1] || lm[2]; msg = t("Falta a biblioteca {0}: cole o código dela em Meus scripts (é um script com library(\"{1}\")).", path, pineLibName(path)); }
      msg = msg.slice(0, 220); ctx.err = msg; ctx.logs = (e && e.logs) || ctx.logs; console.warn("pine", e);
      ctx.legend = () => [{name:"⚠ " + msg, v:NaN, color:"#f23645", msg:true}]; pane.updLegend(); if (typeof pinePanelRefresh === "function") pinePanelRefresh(); };
    let pending = false;
    const again = async () => { if (ctx.dead) return; if (busy){ pending = true; return; } busy = true; pending = false;
      try { const r = await run(); if (!ctx.dead){ ctx.err = null; pineRender(pane, ctx.ind || ind, ctx, r); } } catch(e){ if (!ctx.dead) fail(e); }
      lastRun = Date.now(); busy = false; if (pending && !ctx.dead) again(); };
    ctx.srcKey = p.src; ctx.rerun = () => { n0 = pane.raw.length; again(); };
    /* só roda de novo se algo que muda o resultado mudou (entradas, velas); ocultar/mostrar e reorganizar não recalculam */
    ctx.refresh = () => { if (busy || ctx.err || ctx.runKey !== pineRunKey(pane, (ctx.ind || ind).params || p)) ctx.rerun(); else { applyIndVis(pane); if (ctx.pl) ctx.pl.update(); pane.updLegend(); } };
    pinePrefetch(pane, p);
    /* scripts que usam a área visível rodam de novo ao rolar ou dar zoom */
    if (/chart\.(left|right)_visible_bar_time/.test(p.src)){ let vt: any = 0, last = "";
      const onVis = () => { clearTimeout(vt); vt = setTimeout(() => { if (ctx.dead) return; const v = pineVis(pane), k = v.visL + "|" + Math.round((v.visR || 0) / 1000); if (k !== last){ last = k; again(); } }, 250); };
      try { pane.chart.timeScale().subscribeVisibleLogicalRangeChange(onVis); ctx._visOff = () => { try { pane.chart.timeScale().unsubscribeVisibleLogicalRangeChange(onVis); } catch(e) {} }; } catch(e) {} }
    if (ctx.dead) return;
    try { const r = await run(); if (ctx.dead) return; pineRender(pane, ind, ctx, r); } catch(e){ fail(e); return; }
    lastRun = Date.now(); n0 = pane.raw.length; console.info("[pine] " + p._title + ": " + ctx.ms + " ms");
    ctx.cleanup = () => { if (ctx._visOff) ctx._visOff(); if (ctx.pl){ try { ctx.pl.host.detachPrimitive(ctx.pl); } catch(e) {} } drawTable(pane, ctx.own, null); used.forEach(symRelease); if (ctx.barCol){ ctx.barCol = null; pineBarColors(pane); } };
    /* tempo real: roda de novo a cada vela nova; durante a vela, a cada 5 s (ou mais, para scripts pesados) */
    ctx.update = () => { if (pane.raw.length !== n0 || Date.now() - lastRun > Math.max(5000, (ctx.ms || 0) * 10)){ n0 = pane.raw.length; again(); } };
  }
};
// @ts-expect-error -- troca de propósito a função global de outra parte (o app é um script só)
indTitle = ((f?) => function(ind?){ return ind.type === "pine" ? (ind.params._title || "Pine") : f(ind); })(indTitle);
