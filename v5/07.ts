/* ======================================================================
   Desenhos (primitivo desenhado no canvas do gráfico)
   ====================================================================== */
const TOOLS = [
  ["cursor","Cursor",'<svg viewBox="0 0 18 18"><path d="M4 2l10 7-4.5 1 2.5 5-2 1-2.5-5L4 14z"/></svg>'],
  ["trend","Linha de tendência",'<svg viewBox="0 0 18 18"><path d="M3 15L15 3"/><circle cx="3" cy="15" r="1.6"/><circle cx="15" cy="3" r="1.6"/></svg>'],
  ["ray","Raio",'<svg viewBox="0 0 18 18"><path d="M3 14L17 5"/><circle cx="3" cy="14" r="1.6"/></svg>'],
  ["hline","Linha horizontal",'<svg viewBox="0 0 18 18"><path d="M1 9h16"/></svg>'],
  ["vline","Linha vertical",'<svg viewBox="0 0 18 18"><path d="M9 1v16"/></svg>'],
  ["rect","Retângulo",'<svg viewBox="0 0 18 18"><rect x="3" y="4" width="12" height="10"/></svg>'],
  ["measure","Régua (Shift + clique)",'<svg viewBox="0 0 18 18"><path d="M2 12.5L12.5 2 16 5.5 5.5 16z"/><path d="M5 9.5l1.5 1.5M7.5 7l2 2M10 4.5l1.5 1.5"/></svg>'],
  ["fib","Retração de Fibonacci",'<svg viewBox="0 0 18 18"><path d="M2 3h14M2 7h14M2 10h14M2 15h14"/></svg>']
];
const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIB_COL = ["#787b86","#f23645","#ff9800","#4caf50","#089981","#00bcd4","#787b86"];
/* Ctrl apertado inverte o ímã (liga se estiver desligado, ignora se estiver ligado), como no TradingView */
let magCtrl = false;
["keydown", "keyup"].forEach((k?) => window.addEventListener(k, (e?: any) => { const c = e.ctrlKey || e.metaKey; if (c !== magCtrl){ magCtrl = c; if (typeof panes !== "undefined") panes.forEach((p?) => { if (p && p.snapMk){ p.snapMk = null; p.layer.update(); } }); } }, true));
["pointerdown", "pointermove"].forEach((k?) => window.addEventListener(k, (e?: any) => { magCtrl = e.ctrlKey || e.metaKey; }, true));
window.addEventListener("blur", () => { magCtrl = false; });
/* o ímã vale para todos os gráficos, como no TradingView (antes era por gráfico: ligado num, desenhar em outro não grudava) */
function magnetOn(){ return magnetSet() !== magCtrl; }
function magnetSet(){ if (store.magnet == null){ store.magnet = !!(store.layouts ? Object.values(store.layouts) : []).concat([P]).some((L?: any) => L && (L.slots || []).some((s?) => s && s.look && s.look.magnet)); } return !!store.magnet; }
/* ferramenta Zoom: mostra só o trecho [xa, xb] (pixels) e guarda o enquadramento anterior para "Desfazer zoom" */
function zoomTo(pn?, xa?, xb?){ const ts = pn.chart.timeScale(), a = ts.coordinateToLogical(xa), b = ts.coordinateToLogical(xb), cur0 = ts.getVisibleLogicalRange();
  if (a == null || b == null || b - a < 2 || !cur0) return;
  (pn.zoomStack = pn.zoomStack || []).push({from:cur0.from, to:cur0.to});
  ts.setVisibleLogicalRange({from:a, to:b}); try { pn.chart.priceScale(pn.sc || "right").applyOptions({autoScale:true}); } catch(e) {}
  zoomOutBtn(); }
function zoomOut(){ const pn = panes[P.selected]; if (!pn || !pn.zoomStack || !pn.zoomStack.length) return; const r = pn.zoomStack.pop();
  pn.chart.timeScale().setVisibleLogicalRange(r); try { pn.chart.priceScale(pn.sc || "right").applyOptions({autoScale:true}); } catch(e) {} zoomOutBtn(); }
function zoomOutBtn(){ const b = document.getElementById("tZoomOut"), pn = typeof panes !== "undefined" && panes[P.selected]; if (b) b.style.display = pn && pn.zoomStack && pn.zoomStack.length ? "" : "none"; }
let tool = "cursor", toolLock = false, drawHidden = false, selDraw = null, selAlert = null;
/* globo (como no TradingView): ligado = desenhos do ativo iguais em todos os layouts; desligado = só deste layout */
const drawKey = (sym?) => (typeof P !== "undefined" && P && P.drawSync === false) ? "L:" + profileName + "|" + sym : sym;
const drawsOf = (sym?) => { const k = drawKey(sym); return store.drawings[k] || (store.drawings[k] = []); };

/* régua (Shift + clique): retângulo com variação de preço, barras, tempo e volume — como no TradingView */
function fmtDur(sec?){
  const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  const u = LANG === "en" ? ["d", "h", "m", "s"] : ["d", "h", "m", "s"];
  return [d && d + u[0], h && h + u[1], m && m + u[2], (!d && !h && !m) && s + u[3]].filter(Boolean).slice(0, 2).join(" ") || "0" + u[2];
}
function drawMeasure(ctx?, pane?, W?, H?, m?){
  m = m || pane.meas; const a = pane.pt(m.p1), b = pane.pt(m.p2); if (!a || !b) return;
  const up = m.p2.p >= m.p1.p, col = up ? "41,98,255" : "242,54,69";
  const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
  ctx.fillStyle = "rgba(" + col + ",.2)"; ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
  ctx.strokeStyle = "rgb(" + col + ")"; ctx.lineWidth = 1; ctx.setLineDash([]);
  const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, arr = (x0?, y0?, x9?, y9?) => {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x9, y9); ctx.stroke();
    const ang = Math.atan2(y9 - y0, x9 - x0); ctx.beginPath(); ctx.moveTo(x9, y9); ctx.lineTo(x9 - 6 * Math.cos(ang - .5), y9 - 6 * Math.sin(ang - .5)); ctx.moveTo(x9, y9); ctx.lineTo(x9 - 6 * Math.cos(ang + .5), y9 - 6 * Math.sin(ang + .5)); ctx.stroke(); };
  if (Math.abs(a.y - b.y) > 8) arr(cx, a.y, cx, b.y);
  if (Math.abs(a.x - b.x) > 8) arr(a.x, cy, b.x, cy);
  /* números */
  const d = pane.dec || 2, dp = m.p2.p - m.p1.p, pct = m.p1.p ? dp / m.p1.p * 100 : 0, ticks = Math.round(dp * 10 ** d);
  const i1 = pane.barIndexAt(m.p1.t), i2 = pane.barIndexAt(m.p2.t), lo = Math.min(i1, i2), hi = Math.max(i1, i2);
  const nb = Math.round(pane.timeToLogical(m.p2.t) - pane.timeToLogical(m.p1.t));
  let vol = 0; for (let k = Math.max(0, lo + 1); k <= hi && k < pane.bars.length; k++) vol += pane.bars[k].volume || 0;
  const lines = [fmt(dp, d) + " (" + fmt(pct, 2) + "%) " + fmt(ticks, 0), t("{0} barras, {1}", nb, fmtDur(Math.abs(m.p2.t - m.p1.t))), "Vol " + fmtVol(vol)];
  ctx.font = "13px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const w = Math.max(...lines.map((l?) => ctx.measureText(l).width)) + 24, h = lines.length * 20 + 12;
  let bx = Math.max(4, Math.min(W - w - 4, cx - w / 2)), by = up ? y1 - h - 8 : y2 + 8;
  if (by < 4) by = y2 + 8; if (by + h > H - 4) by = Math.max(4, y1 - h - 8);
  ctx.fillStyle = "rgb(" + col + ")"; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 5); else ctx.rect(bx, by, w, h); ctx.fill();
  ctx.fillStyle = "#fff"; lines.forEach((l?, k?) => ctx.fillText(l, bx + w / 2, by + 16 + k * 20));
  ctx.textAlign = "left";
}
class DrawLayer { [k: string]: any;
  constructor(pane?){ this.pane = pane; this._req = null; const self = this;
    this._view = { zOrder: () => "top", renderer: () => ({ draw: (t?) => self.draw(t) }) }; }
  attached(p?){ this._req = p.requestUpdate; }
  detached(){ this._req = null; }
  update(){ if (this._req) this._req(); }
  updateAllViews(){}
  paneViews(){ return [this._view]; }
  draw(target?){
    const pane = this.pane;
    target.useMediaCoordinateSpace(({context:ctx, mediaSize}) => {
      const W = mediaSize.width, H = mediaSize.height;
      const list = drawHidden ? [] : drawsOf(pane.slot.symbol).filter((d?) => !(posHidden && (d.type === "long" || d.type === "short")));
      if (pane.temp) list.push(pane.temp);
      ctx.save();
      list.forEach((d?) => {
        const sel = (selDraw && selDraw.id === d.id) || d.id === "tmp";
        const col = d.color || (TD[d.type] ? TD[d.type].color : "#2962ff");
        const lw = +d.width || 1.3;
        if (TD[d.type]){ ctx.save(); ctx.strokeStyle = withOp(col, d.opacity); ctx.lineWidth = sel ? lw + .7 : lw;
          ctx.setLineDash(d.dash === "dashed" ? [6, 4] : d.dash === "dotted" ? [2, 3] : []); drawTD(ctx, pane, d, W, H, sel); ctx.restore(); return; }
        ctx.strokeStyle = withOp(col, d.opacity); ctx.lineWidth = sel ? lw + .7 : lw; ctx.setLineDash(d.dash === "dashed" ? [6, 4] : d.dash === "dotted" ? [2, 3] : []);
        if (d.type === "hline"){ if (d.text) drawDrawText(ctx, pane, d, [null], W); return; }
        const a = pane.pt(d.p1), b = d.p2 ? pane.pt(d.p2) : null;
        if (!a) return;
        if (d.type === "vline"){ ctx.beginPath(); ctx.moveTo(a.x, 0); ctx.lineTo(a.x, H); ctx.stroke(); }
        else if (d.type === "trend" || d.type === "ray"){
          if (!b) return;
          let ex = b.x, ey = b.y;
          if (d.type === "ray" && b.x !== a.x){ const k = (b.y - a.y) / (b.x - a.x); ex = b.x > a.x ? W : 0; ey = a.y + k * (ex - a.x); }
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, ey); ctx.stroke();
        } else if (d.type === "rect"){
          if (!b) return;
          if (fillOnOf(d)){ ctx.fillStyle = withOp(d.fill || col, d.fillOp ?? .13); ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)); }
          ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        } else if (d.type === "fib"){
          if (!b) return;
          const x1 = Math.min(a.x, b.x), x2 = Math.max(W, Math.max(a.x, b.x));
          ctx.font = "10px sans-serif";
          FIB.forEach((f?, i?) => {
            const price = d.p2.p + (d.p1.p - d.p2.p) * f, y = pane.series.priceToCoordinate(price);
            if (y == null) return;
            ctx.strokeStyle = FIB_COL[i]; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
            ctx.fillStyle = FIB_COL[i]; ctx.fillText(f + " (" + fmt(price, decFor(price)) + ")", x1 + 3, y - 3);
          });
          ctx.strokeStyle = col; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
        if (d.text) drawDrawText(ctx, pane, d, [a, b], W);
        if (sel && !d.locked){ ctx.setLineDash([]); [a, b].forEach((p?) => { if (p && d.type !== "vline" && d.type !== "hline"){ ctx.fillStyle = "#131722"; ctx.strokeStyle = col; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(p.x, p.y, pane._touchUI ? 7 : 4.5, 0, 7); ctx.fill(); ctx.stroke(); } }); }
      });
      if (pane.temp) markTemp(ctx, pane, pane.temp);
      if (pane.meas) drawMeasure(ctx, pane, W, H);
      /* ímã: marca o ponto do candle onde o desenho vai grudar */
      if (pane.snapMk){ const q = pane.pt(pane.snapMk); if (q){ ctx.setLineDash([]); ctx.lineWidth = 1.5; ctx.strokeStyle = "#2962ff"; ctx.fillStyle = "rgba(41,98,255,.25)";
        ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, 7); ctx.fill(); ctx.stroke(); } }
      /* ferramenta Zoom: faixa escolhida */
      if (pane.zoomSel){ const a = Math.min(pane.zoomSel.x0, pane.zoomSel.x1), w = Math.abs(pane.zoomSel.x1 - pane.zoomSel.x0);
        ctx.fillStyle = "rgba(41,98,255,.14)"; ctx.fillRect(a, 0, w, H); ctx.strokeStyle = "rgba(41,98,255,.7)"; ctx.setLineDash([4, 3]); ctx.strokeRect(a + .5, .5, w, H - 1); ctx.setLineDash([]); }
      if ((pane.demo && pane.demo.length) || pane.demoCur) drawDemo(ctx, pane);
      ctx.restore();
    });
  }
}
function distSeg(px?, py?, ax?, ay?, bx?, by?){
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function refreshDrawings(sym?){ panes.forEach((p?) => { if (p && p.slot.symbol === sym){ p.syncLines(); p.layer.update(); } }); }


