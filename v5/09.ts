/* ======================================================================
   Células, grade e divisórias
   ====================================================================== */
function bottomLeft(){
  const cells = L().cells; let best = 0;
  cells.forEach(([r0, c0, rs], i?) => { const [br0, bc0, brs] = cells[best]; if (r0 + rs > br0 + brs || (r0 + rs === br0 + brs && c0 < bc0)) best = i; });
  return best;
}
function fillHead(i?){
  const cell = cellAt(i); if (!cell) return;
  const s = P.slots[i], pn = panes[i];
  const sym = cell.querySelector(".sym"); sym.innerHTML = "";
  /* 0.51.0: logo e título (nome, símbolo ou os dois), como na Linha de status do TradingView */
  const lk = lookOf(i), tk = String(s.symbol).replace(/^[^:]*:/, ""), nm = symInfo(s.symbol).name;
  sym.appendChild(symLabel(s.symbol, {size:17, icon:lk.legendLogo !== false, text:lk.legendTitle === "ticker" ? tk : lk.legendTitle === "both" && tk !== nm ? tk + " · " + nm : nm}));
  cell.classList.toggle("legbg", !!lk.legendBg); cell.style.setProperty("--legbg", lk.legendBgColor || "rgba(21,25,36,.75)");
  cell.dataset.nav = lk.navBtns || "hover"; cell.dataset.pbtn = lk.paneBtns || "hover";
  const meta = cell.querySelector(".meta");
  meta.textContent = ivLabel(s.interval);
  if (pn && pn.src && pn.src.via){ const v = document.createElement("span"); v.className = "via"; v.textContent = " ≈"; v.title = t("Dados via {0}", pn.src.via); meta.appendChild(v); }
  paintAltSrc(i);
}
/* histórico vindo de outra corretora (ex.: Binance limitou as consultas e o histórico veio da Bybit): o nome da corretora ao lado do
   ativo mostra de onde os dados estão vindo, com fundo vermelho, até o gráfico voltar para a corretora certa */
function paintAltSrc(i?){
  const pn = panes[i], s = P.slots[i]; if (!s) return;
  const alt = pn && !pn.dead && pn.base && pn.base.length ? (pn.base.find((b?) => b.alt) || {}).altEx || null : null, inf = symInfo(s.symbol);
  const els = []; const cell = cellAt(i); if (cell) els.push(...cell.querySelectorAll(".sym .exch")); if (i === P.selected && $("curSym")) els.push(...$("curSym").querySelectorAll(".exch"));
  els.forEach((e?) => { e.classList.toggle("altsrc", !!alt); e.textContent = alt || inf.ex || "";
    if (alt) e.dataset.hovertip = t("{0} limitou as consultas: o histórico deste gráfico está vindo da {1}. Volta sozinho para a {0} quando ela liberar.", inf.ex, alt); else delete e.dataset.hovertip; });
}
function createCell(i?, spec?){
  const [r0, c0, rs, cs] = spec;
  const cell = document.createElement("div");
  cell.className = "cell"; cell.dataset.i = i;
  cell.style.gridRow = (r0 + 1) + " / span " + rs; cell.style.gridColumn = (c0 + 1) + " / span " + cs;
  cell.innerHTML = '<div class="cell-head"><div class="handle" title="Arraste para trocar de lugar com outro gráfico"><span class="grip">⋮⋮</span><span class="sym"></span><span class="meta"></span><span class="ohlc"></span></div></div><div class="chart"><div class="legend"></div></div><div class="drop"></div>';
  const handle = cell.querySelector(".handle"), drop = cell.querySelector(".drop");
  cell.querySelector(".cell-head").addEventListener("mousedown", () => select(i));
  handle.addEventListener("pointerdown", (e?: any) => { if (e.button === 0 && e.pointerType !== "touch") cellDragStart(e, i, handle); });
  drop.addEventListener("dragover", (e?) => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e?: any) => {
    e.preventDefault(); const data = e.dataTransfer.getData("text/plain") || ""; endDrag();
    if (data.startsWith("slot:")) swap(parseInt(data.slice(5), 10), i);
    else if (data.startsWith("sym:")) setSymbol(i, data.slice(4));
  });
  return cell;
}
/* arrastar o gráfico (pelo nome do ativo) para outra posição da grade: o arrastado fica transparente e segue o cursor;
   sobre outra posição, ela mostra a prévia do gráfico arrastado e a posição de origem já mostra o gráfico que vai para lá */
function snapOf(i?){
  try { const c = panes[i] && panes[i].chart.takeScreenshot(); if (c){ c.className = "mvshot"; return c; } } catch(e) {}
  const d = document.createElement("div"); d.className = "mvshot"; return d;
}
function cellDragStart(e?, i?, handle?){
  if (visibleCount() < 2 || maxIdx != null) return;
  const x0 = e.clientX, y0 = e.clientY, id = e.pointerId, src = cellAt(i);
  let on = false, ghost = null, dst = null, prevDst = null, prevSrc = null;
  try { handle.setPointerCapture(id); } catch(err) {}
  const clearHover = () => {
    if (dst != null){ const c = cellAt(dst); if (c) c.classList.remove("mv-dst"); }
    [prevDst, prevSrc].forEach((n?) => { if (n){ n.classList.remove("in"); const nn = n; setTimeout(() => nn.remove(), 160); } });
    prevDst = prevSrc = null; dst = null;
  };
  const move = (ev?) => {
    if (ev.pointerId !== id) return;
    if (!on){
      if (Math.abs(ev.clientX - x0) < 6 && Math.abs(ev.clientY - y0) < 6) return;
      on = true; select(i);
      const r = src.getBoundingClientRect(), w = Math.min(340, r.width * .55), h = w * r.height / r.width;
      ghost = document.createElement("div"); ghost.className = "mvghost"; ghost.style.width = w + "px"; ghost.style.height = h + "px";
      ghost.appendChild(snapOf(i)); const lb = document.createElement("span"); lb.textContent = symInfo(P.slots[i].symbol).name + " · " + ivLabel(P.slots[i].interval); ghost.appendChild(lb);
      document.body.appendChild(ghost); src.classList.add("mv-src"); document.body.classList.add("celldrag");
    }
    ghost.style.left = (ev.clientX + 12) + "px"; ghost.style.top = (ev.clientY + 12) + "px";
    const el = document.elementFromPoint(ev.clientX, ev.clientY), c: any = el && el.closest && el.closest("#grid .cell");
    const j = c ? +c.dataset.i : null;
    if (j === dst) return;
    clearHover();
    if (j == null || j === i) return;
    dst = j; c.classList.add("mv-dst");
    const mk = (into?, shotOf?) => { const o = document.createElement("div"); o.className = "mvprev"; o.appendChild(snapOf(shotOf)); into.appendChild(o); requestAnimationFrame(() => o.classList.add("in")); return o; };
    prevDst = mk(c, i);      /* destino: prévia do gráfico arrastado */
    prevSrc = mk(src, j);    /* origem: o gráfico de lá já aparece aqui */
  };
  const end = (ev?) => {
    if (ev.pointerId !== id) return;
    handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", end); handle.removeEventListener("pointercancel", end);
    removeEventListener("keydown", esc, true);
    try { handle.releasePointerCapture(id); } catch(err) {}
    if (!on) return;
    const j = ev.type === "pointerup" ? dst : null;
    ghost.remove(); src.classList.remove("mv-src"); document.body.classList.remove("celldrag");
    [prevDst, prevSrc].forEach((n?) => n && n.remove()); if (dst != null){ const c = cellAt(dst); if (c) c.classList.remove("mv-dst"); }
    if (j != null){ swap(i, j); [i, j].forEach((k?) => { const c = cellAt(k); if (c){ c.classList.add("mv-in"); setTimeout(() => c.classList.remove("mv-in"), 380); } }); }
  };
  const esc = (ev?) => { if (ev.key === "Escape" && on){ ev.stopPropagation(); dst = null; end({pointerId:id, type:"pointercancel"}); } };
  handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", end); handle.addEventListener("pointercancel", end);
  addEventListener("keydown", esc, true);
}
function endDrag(){
  document.body.classList.remove("dragging");
  document.querySelectorAll(".drop.over").forEach((d?) => d.classList.remove("over"));
  document.querySelectorAll(".cell.source").forEach((c?) => c.classList.remove("source"));
}
/* no celular o gráfico selecionado pode estar na miniatura do Negociar, fora da grade (trMini, 29.ts) */
function cellAt(i?){ return grid.querySelector('.cell[data-i="' + i + '"]') || document.querySelector('#trMini > .cell[data-i="' + i + '"]'); }
function mount(i?){
  if (panes[i]) panes[i].destroy();
  const cell = cellAt(i); if (!cell) return;
  cell.querySelector(".chart").querySelectorAll(":scope > :not(.legend)").forEach((n?) => n.remove());
  panes[i] = new Pane(i, cell);
  fillHead(i);
}
let maxIdx = null;
function render(){
  panes.forEach((p?) => p && p.destroy()); panes.length = 0;
  grid.innerHTML = "";
  maxIdx = null; grid.classList.remove("maxed"); document.body.classList.remove("maxed");
  if (P.selected >= visibleCount()) P.selected = 0;
  L().cells.forEach((spec?, i?) => grid.appendChild(createCell(i, spec)));
  applyTracks();
  L().cells.forEach((_?, i?) => mount(i));
  markSelected(); syncTop(); markInChart(); if (typeof syncBtn === "function") syncBtn();
  document.title = "TradingMiu – " + profileName;
  save();
}
function sizes(){
  const l = L(); let s = P.sizes[P.layout];
  if (!s || s.c.length !== l.c || s.r.length !== l.r) s = P.sizes[P.layout] = {c:Array(l.c).fill(1), r:Array(l.r).fill(1)};
  return s;
}
function applyTracks(){
  const s = sizes();
  grid.style.gridTemplateColumns = s.c.map((f?) => "minmax(0," + f + "fr)").join(" ");
  grid.style.gridTemplateRows = s.r.map((f?) => "minmax(0," + f + "fr)").join(" ");
  drawSplits();
}
const GAP = 1, PAD = 0;   // como no TradingView: só uma linha fina entre os gráficos
function trackPx(fr?, total?){ const sum = fr.reduce((a?, b?) => a + b, 0), avail = total - PAD * 2 - GAP * (fr.length - 1); return fr.map((f?) => f / sum * avail); }
function boundary(px?, k?){ let x = PAD; for (let i = 0; i < k; i++) x += px[i] + GAP; return x - GAP / 2; }
function drawSplits(){
  const wrap = $("splits"); wrap.innerHTML = "";
  const l = L(), s = sizes(), W = grid.clientWidth, H = grid.clientHeight; if (!W || !H) return;
  const cx = trackPx(s.c, W), ry = trackPx(s.r, H);
  const segs = (n?, m?, crosses?) => { const out = [];
    for (let k = 1; k < n; k++){ let start = null;
      for (let j = 0; j <= m; j++){ const edge = j < m && !crosses(k, j);
        if (edge && start === null) start = j;
        if (!edge && start !== null){ out.push([k, start, j - 1]); start = null; } } }
    return out; };
  const crossCol = (k?, y?) => l.cells.some(([r0, c0, rs, cs]) => c0 < k && k < c0 + cs && r0 <= y && y < r0 + rs);
  const crossRow = (k?, x?) => l.cells.some(([r0, c0, rs, cs]) => r0 < k && k < r0 + rs && c0 <= x && x < c0 + cs);
  segs(l.c, l.r, crossCol).forEach(([k, a, b]) => {
    const d = document.createElement("div"); d.className = "split v";
    const top = a === 0 ? 0 : boundary(ry, a), bot = b === l.r - 1 ? H : boundary(ry, b + 1);
    d.style.left = boundary(cx, k) + "px"; d.style.top = top + "px"; d.style.height = (bot - top) + "px";
    d.addEventListener("pointerdown", (e?) => startResize(e, "c", k, W, d));
    d.addEventListener("dblclick", () => { s.c = s.c.map(() => 1); applyTracks(); save(); });
    wrap.appendChild(d);
  });
  segs(l.r, l.c, crossRow).forEach(([k, a, b]) => {
    const d = document.createElement("div"); d.className = "split h";
    const lf = a === 0 ? 0 : boundary(cx, a), rt = b === l.c - 1 ? W : boundary(cx, b + 1);
    d.style.top = boundary(ry, k) + "px"; d.style.left = lf + "px"; d.style.width = (rt - lf) + "px";
    d.addEventListener("pointerdown", (e?) => startResize(e, "r", k, H, d));
    d.addEventListener("dblclick", () => { s.r = s.r.map(() => 1); applyTracks(); save(); });
    wrap.appendChild(d);
  });
}
function startResize(e?, axis?, k?, total?, el?){
  e.preventDefault();
  const s = sizes(), px = trackPx(s[axis], total), start = axis === "c" ? e.clientX : e.clientY, a0 = px[k - 1], b0 = px[k], MIN = 80;
  document.body.classList.add("resizing", axis === "c" ? "col" : "row"); el.classList.add("act");
  const move = (ev?) => {
    const d = (axis === "c" ? ev.clientX : ev.clientY) - start, a = Math.max(MIN, Math.min(a0 + b0 - MIN, a0 + d));
    px[k - 1] = a; px[k] = a0 + b0 - a; s[axis] = px.map((v?) => +(v / 100).toFixed(4));
    grid.style[axis === "c" ? "gridTemplateColumns" : "gridTemplateRows"] = s[axis].map((f?) => "minmax(0," + f + "fr)").join(" ");
  };
  const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); document.body.classList.remove("resizing", "col", "row"); applyTracks(); save(); };
  window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
}
new ResizeObserver(() => drawSplits()).observe($("gridWrap"));
$("resetSizes").addEventListener("click", () => { delete P.sizes[P.layout]; applyTracks(); save(); });

function select(i?){ if (P.selected === i) return; P.selected = i; markSelected(); syncTop(); save(); if (typeof stRefresh === "function") stRefresh(); zoomOutBtn(); }
function markSelected(){ const cs = grid.querySelectorAll(".cell"); cs.forEach((c?) => c.classList.toggle("selected", +c.dataset.i === P.selected)); grid.classList.toggle("one", cs.length <= 1); if (window.tmTrade) window.tmTrade.mini(); }
const allIdx = () => [...Array(visibleCount()).keys()];
const targets = (kind?) => P.sync[kind] ? allIdx() : [P.selected];
function remount(idx?){ idx.forEach(mount); syncTop(); markInChart(); save(); if (typeof Quotes !== "undefined") Quotes.want(); }
function swap(a?, b?){
  if (a === b || isNaN(a)) return;
  const tmp = P.slots[a]; P.slots[a] = P.slots[b]; P.slots[b] = tmp;
  P.selected = b; markSelected(); remount([a, b]);
}
function setSymbol(i?, sym?){
  if (i == null || i >= visibleCount()) return;
  const idx = P.sync.symbol ? allIdx() : [i];
  idx.forEach((j?) => P.slots[j].symbol = sym);
  P.selected = i; markSelected(); remount(idx);
}
function toggleMax(i?){
  grid.querySelectorAll(".cell.max").forEach((c?) => c.classList.remove("max"));
  if (maxIdx === i){ maxIdx = null; grid.classList.remove("maxed"); document.body.classList.remove("maxed"); }
  else { maxIdx = i; cellAt(i).classList.add("max"); grid.classList.add("maxed"); document.body.classList.add("maxed"); }
  P.selected = i; markSelected(); syncTop();
}

