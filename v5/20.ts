/* ======================================================================
   Calendário econômico: eventos de alta importância dos EUA (CPI, PCE, juros do Fed, payroll…)
   vindos do calendário do TradingView, marcados na base de cada gráfico com a bandeira, como no TradingView.
   Passar o mouse (ou tocar) na bandeira mostra o horário e os valores: atual, previsão e anterior.
   ====================================================================== */
const ECO = (() => {
  let ev = [], last = 0, busy = false;
  const on = () => IS_APP && store.ecoOn !== false;
  async function load(){
    if (!on() || busy) return; busy = true;
    try {
      const from = new Date(Date.now() - 60 * 86400000).toISOString(), to = new Date(Date.now() + 30 * 86400000).toISOString();
      const j = await httpJSON("https://economic-calendar.tradingview.com/events?from=" + from + "&to=" + to + "&countries=US&minImportance=1");
      ev = (j.result || []).filter((e?) => e.importance >= 1 && e.date).map((e?) => ({t:Date.parse(e.date), title:e.title, period:e.period || "",
        actual:e.actual, forecast:e.forecast, previous:e.previous, unit:e.unit || "", scale:e.scale || ""})).sort((a?, b?) => a.t - b.t);
      last = Date.now(); redraw();
    } catch(e) {}
    busy = false;
  }
  function redraw(){ panes.forEach((p?) => p && p.eco && p.eco.update()); }
  /* atualiza a cada 15 min; logo depois de um evento, a cada minuto até sair o valor atual */
  setInterval(() => {
    if (!on()) return;
    const now = Date.now(), wait = ev.some((e?) => e.t <= now && now - e.t < 2 * 3600000 && e.actual == null && (e.forecast != null || e.previous != null));
    if (now - last > (wait ? 60000 : 900000)) load();
  }, 20000);
  if (on()) setTimeout(load, 2500);
  /* 0.51.0 (aba Eventos): "Só eventos futuros" */
  return {events:() => !on() ? [] : store.ecoFuture ? ev.filter((e?) => e.t >= Date.now() - 60000) : ev, refresh(){ if (on()) load(); else { ev = []; redraw(); } }};
})();
/* 0.51.0 (aba Eventos › Divisões de sessão): linha vertical no início de cada dia (sessão das criptos, 00:00 UTC) */
class SessBreaks { [k: string]: any;
  constructor(pane?){ this.pane = pane; this._req = null; const self = this; this._view = {zOrder:() => "bottom", renderer:() => ({draw:(t?) => self.draw(t)})}; }
  attached(p?){ this._req = p.requestUpdate; } detached(){ this._req = null; } updateAllViews(){} paneViews(){ return [this._view]; }
  draw(target?){ const pn = this.pane, B = pn.bars, ts = pn.chart.timeScale(), r = ts.getVisibleLogicalRange(); if (!B || B.length < 2 || !r) return;
    const lk = lookOf(pn.i), dash = ({dashed:[5, 4], dotted:[1, 3], solid:[]})[lk.sessStyle] || [5, 4];
    target.useBitmapCoordinateSpace(({context:ctx, bitmapSize, horizontalPixelRatio:hr}) => {
      ctx.save(); ctx.strokeStyle = lk.sessColor || "#555555"; ctx.lineWidth = Math.max(1, Math.floor(hr)); ctx.setLineDash(dash.map((v?) => v * hr)); ctx.beginPath();
      for (let k = Math.max(1, Math.floor(r.from)); k <= Math.min(B.length - 1, Math.ceil(r.to)); k++){
        if (Math.floor((B[k].time - TZ) / 86400) === Math.floor((B[k - 1].time - TZ) / 86400)) continue;
        const xa = ts.logicalToCoordinate(k), xb = ts.logicalToCoordinate(k - 1); if (xa == null || xb == null) continue; const x = (xa + xb) / 2; const X = Math.round(x * hr) + .5; ctx.moveTo(X, 0); ctx.lineTo(X, bitmapSize.height); }
      ctx.stroke(); ctx.restore(); }); }
}
/* 0.51.1 (Negociação › Marcas/Rótulos de execução): seta na vela de cada execução da conta conectada (compra ▲ abaixo, venda ▼ acima) */
class ExecMarks { [k: string]: any;
  constructor(pane?){ this.pane = pane; this._req = null; const self = this; this._view = {zOrder:() => "top", renderer:() => ({draw:(t?) => self.draw(t)})}; }
  attached(p?){ this._req = p.requestUpdate; } detached(){ this._req = null; } update(){ if (this._req) this._req(); } updateAllViews(){} paneViews(){ return [this._view]; }
  draw(target?){ const pn = this.pane, B = pn.bars, F = !pn.rp && window.tmTrade && window.tmTrade.fills ? window.tmTrade.fills(pn.slot.symbol) : []; if (!B || !B.length || !F.length) return;
    const ts = pn.chart.timeScale(), ser = pn.series, lk = lookOf(pn.i), step = (B.length > 1 ? B[1].time - B[0].time : 60);
    target.useMediaCoordinateSpace(({context:ctx}) => { ctx.save(); ctx.font = "11px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textAlign = "center";
      F.forEach((f?) => { const tt = toT(f.t); let lo = 0, hi = B.length - 1; if (tt < B[0].time || tt > B[hi].time + step) return;
        while (lo < hi){ const m = (lo + hi + 1) >> 1; if (B[m].time <= tt) lo = m; else hi = m - 1; }
        const b = B[lo], x = ts.logicalToCoordinate(lo); if (x == null) return; const buy = f.side === "buy";
        const y = ser.priceToCoordinate(buy ? b.low : b.high); if (y == null) return; const y0 = buy ? y + 6 : y - 6, s = buy ? 1 : -1;
        ctx.fillStyle = buy ? "#2962ff" : "#f23645"; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x - 5, y0 + s * 8); ctx.lineTo(x + 5, y0 + s * 8); ctx.closePath(); ctx.fill();
        if (lk.trExecLbl){ ctx.textBaseline = buy ? "top" : "bottom"; ctx.fillText((buy ? t("Compra") : t("Venda")) + " " + fmt(f.amount, 4).replace(/,?0+$/, "") + " @ " + fmt(f.price, pn.dec || 2), x, y0 + s * 11); } });
      ctx.restore(); }); }
}
/* 0.52.0: linha vertical travada no horário escolhido (cor e estilo da mira) */
class VLockLine { [k: string]: any;
  constructor(pane?){ this.pane = pane; this._req = null; const self = this; this._view = {zOrder:() => "top", renderer:() => ({draw:(t?) => self.draw(t)})}; }
  attached(p?){ this._req = p.requestUpdate; } detached(){ this._req = null; } update(){ if (this._req) this._req(); } updateAllViews(){} paneViews(){ return [this._view]; }
  draw(target?){ const pn = this.pane; if (pn._vlock == null) return; const x = pn.chart.timeScale().timeToCoordinate(pn._vlock); if (x == null) return; const lk = lookOf(pn.i);
    const dash = ({dashed:[6, 4], dotted:[1, 3], solid:[]})[lk.crossStyle] || [6, 4];
    target.useBitmapCoordinateSpace(({context:ctx, bitmapSize, horizontalPixelRatio:hr}) => { ctx.save(); ctx.strokeStyle = lk.crossColor || "#9598a1"; ctx.lineWidth = Math.max(1, Math.floor(hr)) * Math.max(1, +lk.crossWidth || 1);
      ctx.setLineDash(dash.map((v?) => v * hr)); const X = Math.round(x * hr) + .5; ctx.beginPath(); ctx.moveTo(X, 0); ctx.lineTo(X, bitmapSize.height); ctx.stroke(); ctx.restore(); }); }
}
function ecoVal(e?, v?){
  if (v == null || v === "") return "—";
  const n = +v; return (isFinite(n) ? n.toLocaleString(LOCALE, {maximumFractionDigits:3}) : v) + (e.scale || "") + (e.unit === "%" ? "%" : "");
}
class EcoLayer { [k: string]: any;
  constructor(pane?){ this.pane = pane; this._req = null; this.hits = []; const self = this;
    this._view = {zOrder:() => "top", renderer:() => ({draw:(t?) => self.draw(t)})}; }
  attached(p?){ this._req = p.requestUpdate; }
  detached(){ this._req = null; }
  update(){ if (this._req) this._req(); }
  updateAllViews(){}
  paneViews(){ return [this._view]; }
  /* eventos agrupados pela vela em que caem */
  groups(){
    const pn = this.pane, S = pn.scale, evs = ECO.events(); if (!S || !S.length || !evs.length) return [];
    const step = ivSec(pn.slot.interval), endT = S[S.length - 1] + step, m = new Map();
    evs.forEach((e?) => { const tt = toT(e.t); if (tt < S[0] || tt >= endT) return; const at = pn.alignTime(tt); if (at == null) return;
      if (pn.rp && e.t > pn.rp.clock) e = Object.assign({}, e, {actual:null, fut:true});   /* replay: o resultado ainda não saiu */
      if (!m.has(at)) m.set(at, []); m.get(at).push(e); });
    return [...m.entries()];
  }
  draw(target?){
    const pn = this.pane, ts = pn.chart.timeScale();
    this.hits = [];
    target.useMediaCoordinateSpace(({context:ctx, mediaSize}) => {
      const y = mediaSize.height - 14, r = 7.5;   // bandeira (raio) + anel preto + anel colorido, como no TradingView
      this.groups().forEach(([at, list]) => {
        const x = ts.timeToCoordinate(at); if (x == null || x < -r - 4 || x > mediaSize.width + r + 4) return;
        this.hits.push({x, y, list});
        const fut = list[0].fut || list[0].t > Date.now();
        ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
        /* bandeira dos EUA com as cores do TradingView */
        ctx.fillStyle = "#f8f9fd"; ctx.fillRect(x - r, y - r, r * 2, r * 2);
        ctx.fillStyle = "#ef5350"; const sh = 2 * r / 7; for (let k = 0; k < 7; k += 2) ctx.fillRect(x - r, y - r + k * sh, r * 2, sh * 0.62);
        ctx.fillStyle = "#1e88e9"; ctx.fillRect(x - r, y - r, r * 1.1, r * 1.05);
        ctx.fillStyle = "#d0e4f9"; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ctx.fillRect(x - r + 1.6 + i * 2.6, y - r + 1.8 + j * 2.4, 1, 1);
        ctx.restore();
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, r + 0.75, 0, Math.PI * 2); ctx.strokeStyle = "#000"; ctx.stroke();                         // contorno preto entre a bandeira e o anel
        ctx.beginPath(); ctx.arc(x, y, r + 2.25, 0, Math.PI * 2); ctx.strokeStyle = fut ? "#2962ff" : "#f23645"; ctx.stroke();   // futuro azul, já passou vermelho
        if (list.length > 1){ ctx.fillStyle = "#2962ff"; ctx.beginPath(); ctx.arc(x + r * .8, y - r * .8, 5.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.font = "bold 8px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(list.length), x + r * .8, y - r * .8 + .5); }
      });
    });
  }
  hitAt(x?, y?){ const tol = "ontouchstart" in window ? 20 : 12; return this.hits.find((h?) => Math.abs(h.x - x) <= tol && Math.abs(h.y - y) <= tol) || null; }
}
const ecoTip = (() => { const d = document.createElement("div"); d.id = "ecoTip"; document.body.appendChild(d); return d; })();
/* tocar/clicar na mesma bandeira com o popup aberto só fecha (o pointerdown fecha antes do clique; o clique não reabre) */
let ecoLast: any = {key:null, at:0};
const ecoKey = (h?) => h.list.map((e?) => e.t + e.title).join("|");
function showEcoTip(h?, cx?, cy?){
  const k = ecoKey(h);
  if (ecoLast.closedKey === k && Date.now() - ecoLast.closedAt < 600) return;
  if (ecoTip.classList.contains("open") && ecoLast.key === k) return;   // já aberto (clique + toque chegam juntos)
  ecoLast.key = k;
  ecoTip.innerHTML = h.list.map((e?) => '<div class="ev' + (e.fut || e.t > Date.now() ? " fut" : "") + '"><div class="tt">' + e.title.replace(/[<>&]/g, "") + (e.period ? ' <span class="pd">(' + e.period.replace(/[<>&]/g, "") + ")</span>" : "") + "</div>" +
    '<div class="dt">' + new Date(e.t).toLocaleString(LOCALE, {day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit"}) + "</div>" +
    '<div class="vals"><span>' + t("Atual") + "</span><b>" + ecoVal(e, e.actual) + "</b><span>" + t("Previsão") + "</span><b>" + ecoVal(e, e.forecast) + "</b><span>" + t("Anterior") + "</span><b>" + ecoVal(e, e.previous) + "</b></div></div>").join("");
  ecoTip.classList.add("open");
  const r = ecoTip.getBoundingClientRect();
  ecoTip.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, cx - r.width / 2)) + "px";
  ecoTip.style.top = Math.max(6, cy - r.height - 16) + "px";
}
const hideEcoTip = () => { if (ecoTip.classList.contains("open")){ ecoLast.closedKey = ecoLast.key; ecoLast.closedAt = Date.now(); } ecoLast.key = null; ecoTip.classList.remove("open"); };
document.addEventListener("pointerdown", (e?) => { if (!e.target.closest("#ecoTip")) hideEcoTip(); }, true);
/* cada gráfico ganha a camada de eventos */
{
  const _build = Pane.prototype.build;
  /* camada + cliques/toques nas bandeiras; vale para gráficos montados antes deste módulo carregar
     (com layout salvo, os gráficos nascem antes — por isso as bandeiras não abriam) */
  function ecoBind(pn?){
    if (!pn.eco){ pn.eco = new EcoLayer(pn); pn.series.attachPrimitive(pn.eco); }
    const el = pn.body; el._ecoPane = pn;
    /* botão por cima do gráfico (voltar à vela atual, +, navegação, painel…): o toque é do botão, não da bandeira */
    const onBtn = (e?) => { const tg = e && e.target; return !!(tg && tg.closest && tg.closest("button, .ptonow, .pplus, .navb, .pctl, .objbar, .favbar, a, input, select")); };
    const pos = (e?) => { const r = el.getBoundingClientRect(); return {x:e.clientX - r.left, y:e.clientY - r.top, r}; };
    if (!el.dataset.eco){ el.dataset.eco = "1";
      el.addEventListener("mousemove", (e?) => { const pe = el._ecoPane, p = pe.eco && pos(e), h = p && pe.eco.hitAt(p.x, p.y);
        el.style.cursor = h ? "pointer" : ""; });
      /* os dados do evento aparecem só ao clicar na bandeira (no celular, ao tocar) */
      el.addEventListener("click", (e?) => { const pe = el._ecoPane; if (!pe || !pe.eco || onBtn(e)) return; const p = pos(e), h = pe.eco.hitAt(p.x, p.y);
        if (h){ e.stopPropagation(); setTimeout(() => showEcoTip(h, p.r.left + h.x, p.r.top + h.y), 0); } }, true);
      el.addEventListener("pointerup", (e?) => { const pe = el._ecoPane; if (e.pointerType !== "touch" || !pe.eco || onBtn(e)) return; const p = pos(e), h = pe.eco.hitAt(p.x, p.y);
        if (h) setTimeout(() => showEcoTip(h, p.r.left + h.x, p.r.top + h.y), 0); }, true);
      /* toque no celular: o WebView às vezes cancela o pointerup (pequeno arrasto do dedo) — usa o próprio toque */
      let t0 = null;
      el.addEventListener("touchstart", (e?) => { t0 = e.touches.length === 1 && !onBtn(e) ? {x:e.touches[0].clientX, y:e.touches[0].clientY, t:Date.now()} : null; }, {capture:true, passive:true});
      el.addEventListener("touchend", (e?) => { const pe = el._ecoPane, s0 = t0; t0 = null; if (!s0 || !pe || !pe.eco) return;
        const c = e.changedTouches[0]; if (Math.hypot(c.clientX - s0.x, c.clientY - s0.y) > 14 || Date.now() - s0.t > 600) return;
        const r = el.getBoundingClientRect(), h = pe.eco.hitAt(s0.x - r.left, s0.y - r.top);
        if (h) setTimeout(() => showEcoTip(h, r.left + h.x, r.top + h.y), 30); }, {capture:true, passive:true});
    }
    /* e pelo clique do próprio gráfico (vale para mouse e toque) */
    pn.chart.subscribeClick((prm?) => { if (!prm || !prm.point || !pn.eco || prm.paneIndex) return; const h = pn.eco.hitAt(prm.point.x, prm.point.y);
      if (h){ const r = pn.body.getBoundingClientRect(); setTimeout(() => showEcoTip(h, r.left + h.x, r.top + h.y), 0); } });
  }
  Pane.prototype.build = function(){ _build.apply(this, arguments); this.eco = null; ecoBind(this); };
  /* gráficos já montados */
  panes.forEach((p?) => { if (p && p.series) ecoBind(p); });
}
