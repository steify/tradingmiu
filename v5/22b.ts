/* ======================================================================
   Desenhos — rodada 1: motor (pontos em lista, traço livre, nº livre de pontos,
   desfazer/refazer), modos do cursor (seta, mira, ponto, demonstração, borracha) e formas/pincéis.
   Comportamento inspirado no TradingView; geometria própria.
   ====================================================================== */

/* ---------- curvas ---------- */
/* quadrática que PASSA pelo ponto c (a alça fica em cima da curva, mais fácil de pegar) */
const quadCtl = (a?, b?, c?) => ({x:2 * c.x - (a.x + b.x) / 2, y:2 * c.y - (a.y + b.y) / 2});
function quadPts(a?, b?, c?, n?){ const k = quadCtl(a, b, c), out = []; n = n || 24;
  for (let i = 0; i <= n; i++){ const s = i / n, u = 1 - s; out.push({x:u * u * a.x + 2 * u * s * k.x + s * s * b.x, y:u * u * a.y + 2 * u * s * k.y + s * s * b.y}); } return out; }
function nearPoly(x?, y?, P?, tol?){ for (let i = 1; i < P.length; i++) if (P[i - 1] && P[i] && distSeg(x, y, P[i - 1].x, P[i - 1].y, P[i].x, P[i].y) < tol) return true; return false; }
/* traço livre suavizado (pontos médios com quadráticas) */
function smoothPath(ctx?, P?){
  ctx.beginPath(); ctx.moveTo(P[0].x, P[0].y);
  if (P.length < 3){ for (let i = 1; i < P.length; i++) ctx.lineTo(P[i].x, P[i].y); return; }
  for (let i = 1; i < P.length - 1; i++){ const mx = (P[i].x + P[i + 1].x) / 2, my = (P[i].y + P[i + 1].y) / 2; ctx.quadraticCurveTo(P[i].x, P[i].y, mx, my); }
  const L = P[P.length - 1]; ctx.lineTo(L.x, L.y);
}
function smoothStroke(ctx?, P?){ smoothPath(ctx, P); ctx.stroke(); }
/* simplificação Douglas–Peucker (em pixels) para o traço livre não guardar centenas de pontos */
function simplify(P?, Q?, tol?){
  if (P.length < 3) return Q.slice();
  const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1;
  const st = [[0, P.length - 1]];
  while (st.length){ const [i, j] = st.pop(); let m = -1, md = 0;
    for (let k = i + 1; k < j; k++){ const dd = distSeg(P[k].x, P[k].y, P[i].x, P[i].y, P[j].x, P[j].y); if (dd > md){ md = dd; m = k; } }
    if (md > tol){ keep[m] = 1; st.push([i, m], [m, j]); } }
  return Q.filter((_?, k?) => keep[k]);
}
const fillOf = (d?, def?) => withOp(d.fill || d.color || def, d.fillOp ?? .13);
function closedFill(ctx?, d?, def?, P?){ if (!fillOnOf(d)){ ctx.beginPath(); P.forEach((p?, i?) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke(); return; } ctx.beginPath(); P.forEach((p?, i?) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fillStyle = fillOf(d, def); ctx.fill(); ctx.stroke(); }

/* ---------- ferramentas da rodada 1 ----------
   free = arrasto livre (pts); multi = nº livre de pontos (termina com duplo clique, Enter/Esc ou tocando no último ponto de novo);
   pts = pontos em lista d.pts (n fixo ≥ 4 ou nº livre) */
Object.assign(TD, {
  /* pincel: fundo opcional (mesma cor a 20%) e setas nas pontas, como no TradingView */
  brush:{free:true, noAxis:true, color:"#00bcd4", width:2, widths:[1, 2, 3, 4], noDash:true, noTextBox:true, ends:true, fillToggle:true,
    draw(ctx?, pn?, d?, P?){ const Q = P.filter(Boolean); if (Q.length < 2) return;
      /* o fundo usa exatamente a mesma curva do traço (fechada do fim ao começo): nada vaza para fora das curvas */
      if (d.fillOn && Q.length > 2){ ctx.save(); smoothPath(ctx, Q); ctx.closePath(); ctx.fillStyle = withOp(d.fill || d.color || "#00bcd4", d.fillOp ?? .2); ctx.fill("evenodd"); ctx.restore(); }
      ctx.lineCap = "round"; ctx.lineJoin = "round"; smoothStroke(ctx, Q);
      const hs = 8 + (+d.width || 2) * 2; ctx.fillStyle = ctx.strokeStyle;
      if (d.arrowEnd) arrowHead(ctx, Q[Math.max(0, Q.length - 3)], Q[Q.length - 1], hs);
      if (d.arrowStart) arrowHead(ctx, Q[Math.min(Q.length - 1, 2)], Q[0], hs); },
    hit(pn?, d?, P?, x?, y?, tol?){ const Q = P.filter(Boolean); return (d.fillOn && Q.length > 2 && fillHit(x, y, Q)) || nearPoly(x, y, P, tol + (+d.width || 2) / 2); }, handles:() => []},
  /* marca-texto */
  highlighter:{free:true, noAxis:true, color:"#ffeb3b", width:20, opacity:.2, widths:[8, 12, 20, 32, 48, 64, 80, 96], pxList:true, noDash:true, noTextBox:true,
    draw(ctx?, pn?, d?, P?){ const Q = P.filter(Boolean); if (Q.length < 2) return; ctx.lineCap = "round"; ctx.lineJoin = "round"; smoothStroke(ctx, Q); },
    hit(pn?, d?, P?, x?, y?, tol?){ return nearPoly(x, y, P, tol + (+d.width || 20) / 2); }, handles:() => []},
  arrowup:{n:1, color:"#089981", draw(ctx, pn, d, [a]: any){ markArrow(ctx, a, true, d); }, hit(pn, d, [a]: any, x?, y?, tol?){ return hitMark(a, true, x, y, tol); }, handles:() => [], noWidth:true},
  arrowdown:{n:1, color:"#f23645", draw(ctx, pn, d, [a]: any){ markArrow(ctx, a, false, d); }, hit(pn, d, [a]: any, x?, y?, tol?){ return hitMark(a, false, x, y, tol); }, handles:() => [], noWidth:true},
  /* marcador de seta: seta "cheia" (bloco) de A até B */
  arrowmarker:{n:2, color:"#2962ff", noWidth:true, draw(ctx, pn, d, [a, b]: any){ if (!b) return; const P = blockArrow(a, b); ctx.beginPath(); P.forEach((p?, i?) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath();
      ctx.fillStyle = withOp(d.color || "#2962ff", d.opacity ?? 1); ctx.fill(); },
    hit(pn, d, [a, b]: any, x?, y?, tol?){ return b ? fillHitAny(x, y, blockArrow(a, b)) /*forma sólida*/ || nearSeg(x, y, a, b, tol) : false; }},
  /* retângulo girado: A–B é um lado; C dá a largura (distância perpendicular, com sinal) */
  rrect:{n:3, color:"#2962ff", fill:true, draw(ctx, pn, d, [a, b, c]: any){ if (!b) return; if (!c){ stroke(ctx, [a, b]); return; } closedFill(ctx, d, "#2962ff", rrectPts(a, b, c)); },
    hit(pn, d, [a, b, c]: any, x?, y?, tol?){ if (!b) return false; if (!c) return nearSeg(x, y, a, b, tol); const P = rrectPts(a, b, c); return fillHit(x, y, P) || nearPoly(x, y, P.concat([P[0]]), tol); },
    handles(pn, d, [a, b, c]: any){ if (!b) return [["p1", a]]; if (!c) return [["p1", a], ["p2", b]]; const P = rrectPts(a, b, c); return [["p1", a], ["p2", b], ["p3", {x:(P[2].x + P[3].x) / 2, y:(P[2].y + P[3].y) / 2}]]; }},
  path:{multi:true, color:"#2962ff", draw(ctx?, pn?, d?, P?){ const Q = P.filter(Boolean); if (Q.length < 2) return; stroke(ctx, Q); ctx.fillStyle = ctx.strokeStyle; arrowHead(ctx, Q[Q.length - 2], Q[Q.length - 1], 8 + (+d.width || 1.3) * 2); },
    hit(pn?, d?, P?, x?, y?, tol?){ return nearPoly(x, y, P, tol); }},
  polyline:{multi:true, color:"#2962ff", fill:true, draw(ctx?, pn?, d?, P?){ const Q = P.filter(Boolean); if (Q.length < 2) return; if (d.closed && Q.length > 2) closedFill(ctx, d, "#2962ff", Q); else stroke(ctx, Q); },
    hit(pn?, d?, P?, x?, y?, tol?){ const Q = P.filter(Boolean); return (d.closed && Q.length > 2 && fillHit(x, y, Q)) || nearPoly(x, y, d.closed ? Q.concat([Q[0]]) : Q, tol); }},
  /* círculo: centro + ponto do raio (redondo na tela) */
  circle:{n:2, color:"#ff9800", fill:true, draw(ctx, pn, d, [a, b]: any){ if (!b) return; const r = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, Math.PI * 2); if (fillOnOf(d)){ ctx.fillStyle = fillOf(d, "#ff9800"); ctx.fill(); } ctx.stroke(); },
    hit(pn, d, [a, b]: any, x?, y?, tol?){ if (!b) return false; return Math.abs(Math.hypot(x - a.x, y - a.y) - Math.hypot(b.x - a.x, b.y - a.y)) <= tol; }},
  /* arco: A e B nas pontas, C na curva; forma fechada pela corda A–B */
  arc:{n:3, color:"#9c27b0", fill:true, draw(ctx, pn, d, [a, b, c]: any){ if (!b) return; if (!c){ stroke(ctx, [a, b]); return; } closedFill(ctx, d, "#9c27b0", quadPts(a, b, c)); },
    hit(pn, d, [a, b, c]: any, x?, y?, tol?){ if (!b) return false; if (!c) return nearSeg(x, y, a, b, tol); const Q = quadPts(a, b, c); return fillHit(x, y, Q) || nearPoly(x, y, Q, tol); }},
  /* curva: A e B nas pontas, C controla a curvatura (fica em cima da curva) */
  curve:{n:3, color:"#2962ff", draw(ctx, pn, d, [a, b, c]: any){ if (!b) return; stroke(ctx, c ? quadPts(a, b, c) : [a, b]); },
    hit(pn, d, [a, b, c]: any, x?, y?, tol?){ if (!b) return false; return nearPoly(x, y, c ? quadPts(a, b, c) : [a, b], tol); }},
  /* curva dupla: um desenho só; pontas A e B; C controla a 1ª metade e D a 2ª (forma de "S") */
  dcurve:{n:4, pts:true, color:"#2962ff", draw(ctx?, pn?, d?, P?){ const [a, b, c, e] = P; if (!a || !b) return; stroke(ctx, dcurvePts(a, b, c, e)); },
    hit(pn?, d?, P?, x?, y?, tol?){ const [a, b, c, e] = P; if (!a || !b) return false; return nearPoly(x, y, dcurvePts(a, b, c, e), tol); }}
});
function dcurvePts(a?, b?, c?, e?){ const m = {x:(a.x + b.x) / 2, y:(a.y + b.y) / 2}; if (!c) return [a, b];
  const first = quadPts(a, m, c, 18); return e ? first.concat(quadPts(m, b, e, 18).slice(1)) : first.concat([b]); }
function rrectPts(a?, b?, c?){ const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, w = (c.x - a.x) * nx + (c.y - a.y) * ny;
  return [a, b, {x:b.x + nx * w, y:b.y + ny * w}, {x:a.x + nx * w, y:a.y + ny * w}]; }
function blockArrow(a?, b?){ const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const hw = Math.max(6, Math.min(22, L * .16)), sw = hw * .45, hl = Math.min(L * .45, hw * 2.2), base = {x:b.x - ux * hl, y:b.y - uy * hl};
  return [{x:a.x + nx * sw, y:a.y + ny * sw}, {x:base.x + nx * sw, y:base.y + ny * sw}, {x:base.x + nx * hw, y:base.y + ny * hw}, b,
    {x:base.x - nx * hw, y:base.y - ny * hw}, {x:base.x - nx * sw, y:base.y - ny * sw}, {x:a.x - nx * sw, y:a.y - ny * sw}]; }
/* setas para cima/baixo: a ponta fica no ponto; a seta sai de baixo (cima) ou de cima (baixo) */
function markArrow(ctx?, a?, up?, d?){ const s = up ? 1 : -1, w = 9, h = 22, col = withOp(d.color || (up ? "#089981" : "#f23645"), d.opacity ?? 1);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + w, a.y + s * w); ctx.lineTo(a.x + w * .42, a.y + s * w); ctx.lineTo(a.x + w * .42, a.y + s * h);
  ctx.lineTo(a.x - w * .42, a.y + s * h); ctx.lineTo(a.x - w * .42, a.y + s * w); ctx.lineTo(a.x - w, a.y + s * w); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); }
function hitMark(a?, up?, x?, y?, tol?){ const s = up ? 1 : -1, y1 = Math.min(a.y, a.y + s * 22), y2 = Math.max(a.y, a.y + s * 22); return x >= a.x - 10 - tol && x <= a.x + 10 + tol && y >= y1 - tol && y <= y2 + tol; }

Object.assign(TOOL_NAMES, {brush:"Pincel", highlighter:"Marca-texto", arrowup:"Marca de seta para cima", arrowdown:"Marca de seta para baixo", arrowmarker:"Marcador de seta",
  rrect:"Retângulo rotacionado", path:"Caminho", polyline:"Polilinha", circle:"Círculo", arc:"Arco", curve:"Curva", dcurve:"Curva dupla",
  c_arrow:"Seta", c_cross:"Mira", c_dot:"Ponto", c_demo:"Demonstração", c_eraser:"Borracha"});
Object.assign(TI, {
  /* pincel: cabo + cerdas e o traço; marca-texto: caneta chanfrada com a faixa marcada */
  brush:'<svg viewBox="0 0 18 18"><path d="M16.2 1.8L9.4 9.2"/><path d="M9.4 9.2c-1.6-.4-3.1.4-3.4 2-.3 1.7-1.1 2.5-3.2 2.9 2.6 1.3 6 .9 7-1.2.6-1.2.4-2.6-.4-3.7z"/></svg>',
  highlighter:'<svg viewBox="0 0 18 18"><path d="M5.5 10.5l6.8-7.8 3.3 3-7.6 7.8z"/><path d="M5.5 10.5L4 13.6l1.4 1.3 2.6-1.4"/><path d="M2 16.6h7" stroke-width="2.6" opacity=".55"/></svg>',
  arrowup:'<svg viewBox="0 0 18 18"><path d="M9 3l5 5h-3v7H7V8H4z"/></svg>',
  arrowdown:'<svg viewBox="0 0 18 18"><path d="M9 15l5-5h-3V3H7v7H4z"/></svg>',
  arrowmarker:'<svg viewBox="0 0 18 18"><path d="M2 12.5l8-6-1.2-1.6L15 3l-1 6.2-1.6-1.2-8 6z"/></svg>',
  rrect:'<svg viewBox="0 0 18 18"><path d="M4 10l6-7 5 4.5-6 7z"/></svg>',
  path:'<svg viewBox="0 0 18 18"><path d="M2 14l4-6 4 3 5-7"/><path d="M15 4l-3 .5M15 4l-.5 3"/></svg>',
  polyline:'<svg viewBox="0 0 18 18"><path d="M2 13l4-8 5 6 5-7"/><circle cx="2" cy="13" r="1.3"/><circle cx="6" cy="5" r="1.3"/><circle cx="11" cy="11" r="1.3"/><circle cx="16" cy="4" r="1.3"/></svg>',
  circle:'<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="6.5"/><circle cx="9" cy="9" r="1"/></svg>',
  arc:'<svg viewBox="0 0 18 18"><path d="M2 13C4 3 14 3 16 13z"/></svg>',
  curve:'<svg viewBox="0 0 18 18"><path d="M2 14C5 2 13 2 16 14"/></svg>',
  dcurve:'<svg viewBox="0 0 18 18"><path d="M2 12C3 3 8 3 9 9s6 6 7-3"/></svg>',
  c_arrow:'<svg viewBox="0 0 18 18"><path d="M4 2l10 7-4.5 1 2.5 5-2 1-2.5-5L4 14z"/></svg>',
  c_cross:'<svg viewBox="0 0 18 18"><path d="M9 2v14M2 9h14"/></svg>',
  c_dot:'<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="2.4" fill="currentColor"/><path d="M9 1.5v3M9 13.5v3M1.5 9h3M13.5 9h3"/></svg>',
  c_demo:'<svg viewBox="0 0 18 18"><path d="M2 15c3-1 4-6 7-6s3 3 6 1" opacity=".55"/><circle cx="15" cy="10" r="2" fill="currentColor"/></svg>',
  c_eraser:'<svg viewBox="0 0 18 18"><path d="M7 15l-4-4 7.5-7.5 4 4L10 12"/><path d="M7 15h9M5.5 9.5l4 4"/></svg>'
});
/* grupos: cursor primeiro; pincéis primeiro */
TOOL_GROUPS.unshift(["cur", "Cursor", ["c_arrow", "c_cross", "c_dot", "c_demo", "c_eraser"]]);
(function(){
  const g = (id?) => TOOL_GROUPS.find((x?) => x[0] === id);
  TOOL_GROUPS.splice(1, 0, ["brushes", "Pincéis", ["brush", "highlighter"]]);
  g("shapes")[2] = ["rect", "rrect", "path", "circle", "ellipse", "polyline", "triangle", "arc", "curve", "dcurve"];
  g("shapes")[1] = "Formas";
  TOOL_GROUPS.splice(TOOL_GROUPS.indexOf(g("shapes")) + 1, 0, ["arrows", "Setas", ["arrowmarker", "arrow", "arrowup", "arrowdown"]]);
})();

/* ---------- modos do cursor ----------
   seta = como sempre (ponteiro + linhas da mira); mira = cursor em cruz; ponto = cursor de ponto;
   demonstração = rastro que some sozinho (nada é salvo); borracha = clicar/arrastar sobre um desenho apaga (desfazer volta) */
let cursorMode = "c_arrow"; try { cursorMode = localStorage.getItem("tm-cursor") || "c_arrow"; } catch(e) {}
function applyCursorMode(){
  document.body.dataset.cur = cursorMode.slice(2);
}
function setCursorMode(m?){ cursorMode = m; try { localStorage.setItem("tm-cursor", m); } catch(e) {} applyCursorMode(); }
applyCursorMode();

/* demonstração: pontos do rastro por gráfico, desenhados pela camada de desenhos com transparência pelo tempo */
const DEMO_MS = 1100;
function demoPush(pane?, x?, y?){ (pane.demo || (pane.demo = [])).push({x, y, t:performance.now()}); demoLoop(pane); }
function demoLoop(pane?){ if (pane._demoRaf) return; const step = () => { pane._demoRaf = 0; const now = performance.now();
  pane.demo = (pane.demo || []).filter((p?) => now - p.t < DEMO_MS); pane.layer.update(); if (pane.demo.length) pane._demoRaf = requestAnimationFrame(step); };
  pane._demoRaf = requestAnimationFrame(step); }
function drawDemo(ctx?, pane?){
  /* círculo de destaque em volta do cursor (como no TradingView) */
  if (pane.demoCur && cursorMode === "c_demo" && tool === "cursor"){ ctx.save(); ctx.fillStyle = "rgba(242,54,69,.32)"; ctx.beginPath(); ctx.arc(pane.demoCur.x, pane.demoCur.y, 26, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  const D = pane.demo; if (!D || D.length < 2) return; const now = performance.now();
  /* rastro em poucos traços contínuos (por faixa de idade): sem as "bolinhas" que apareciam onde os pedaços se sobrepunham */
  ctx.save(); ctx.lineCap = "butt"; ctx.lineJoin = "round";
  const NB = 10; let cur = -1, open = false;
  const flush = () => { if (open){ ctx.stroke(); open = false; } };
  for (let i = 1; i < D.length; i++){ const a = D[i - 1], b = D[i], k = 1 - (now - b.t) / DEMO_MS;
    if (b.t - a.t > 120 || k <= 0){ flush(); cur = -1; continue; }
    const bk = Math.min(NB - 1, Math.floor(k * NB));
    if (bk !== cur || !open){ flush(); cur = bk; const kk = (bk + .5) / NB; ctx.strokeStyle = "rgba(255,82,82," + (kk * .9).toFixed(3) + ")"; ctx.lineWidth = 2 + 3 * kk; ctx.beginPath(); ctx.moveTo(a.x, a.y); open = true; }
    ctx.lineTo(b.x, b.y); }
  flush(); ctx.restore();
}

/* ---------- desfazer / refazer (por ativo) ---------- */
const HIST: any = {}; let histArmed = null;
const histOf = (sym?) => HIST[sym] || (HIST[sym] = {u:[], r:[]});
const snap = (sym?) => JSON.stringify(store.drawings[drawKey(sym)] || []);
/* guarda o estado ANTES de uma mudança */
function histPush(sym?, before?){ histSettle(); const h = histOf(sym), s = before != null ? before : snap(sym); if (h.u[h.u.length - 1] === s) return; h.u.push(s); if (h.u.length > 60) h.u.shift(); h.r = []; histBtns(); }
/* mudanças de estilo/configuração do desenho selecionado: guarda o estado quando ele é selecionado e só registra se algo mudou */
function histArm(sym?){ histSettle(); histArmed = {sym, s:snap(sym)}; }
function histSettle(){ const a = histArmed; histArmed = null; if (a && snap(a.sym) !== a.s){ const h = histOf(a.sym); h.u.push(a.s); if (h.u.length > 60) h.u.shift(); h.r = []; histBtns(); } }
function histGo(dir?){
  histSettle(); const sym = cur().symbol, h = histOf(sym), from = dir < 0 ? h.u : h.r, to = dir < 0 ? h.r : h.u; if (!from.length) return false;
  to.push(snap(sym)); store.drawings[drawKey(sym)] = JSON.parse(from.pop()); selDraw = null; objBar(null); save(); refreshDrawings(sym); histBtns(); return true;
}
/* desenhos que vieram de outra cópia (outra janela ou aparelho) entram também no que está guardado: desfazer aqui não os apaga */
function histJoin(ops?){ Object.keys(HIST).forEach((sym?) => { const k = drawKey(sym), L = ops.filter((o?) => o.k === k); if (!L.length) return;
    const fix = (s?) => { const a = {drawings:{[k]:JSON.parse(s)}}; tmMerge.apply(a, L); return JSON.stringify(a.drawings[k]); }; HIST[sym].u = HIST[sym].u.map(fix); HIST[sym].r = HIST[sym].r.map(fix); });
  if (histArmed){ const k = drawKey(histArmed.sym), L = ops.filter((o?) => o.k === k); if (L.length){ const a = {drawings:{[k]:JSON.parse(histArmed.s)}}; tmMerge.apply(a, L); histArmed.s = JSON.stringify(a.drawings[k]); } } }
function histBtns(){ const sym = typeof cur === "function" && P ? cur().symbol : null, h = sym ? histOf(sym) : {u:[], r:[]};
  const u = $("tUndo"), r = $("tRedo"); if (u) u.disabled = !h.u.length; if (r) r.disabled = !h.r.length; }
document.addEventListener("keydown", (e?) => {
  if (e.target.matches("input,select,textarea") || !(e.ctrlKey || e.metaKey) || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "z" && !e.shiftKey){ if (histGo(-1)) e.preventDefault(); }
  else if (k === "y" || (k === "z" && e.shiftKey)){ if (histGo(1)) e.preventDefault(); }
});

/* ---------- criação com pontos em lista (nº fixo ≥ 4 ou livre) ---------- */
function addPtsPoint(pane?, p?, touch?){
  const def = TD[tool]; if (!def) return;
  if (!pane.temp){ pane.temp = styleDefaults({id:"tmp", type:tool, pts:[p, {...p}], color:def.color}); pane.lockChart(true); pane.layer.update(); return; }
  const T = pane.temp, fixed = T.pts.length - 1, last = T.pts[fixed - 1];
  /* toque/clique de novo no último ponto (ou fechar no primeiro, na polilinha) = terminar */
  const a = pane.pt(last), b = pane.pt(p), first = pane.pt(T.pts[0]), near = (u?, v?, r?) => u && v && Math.hypot(u.x - v.x, u.y - v.y) < r;
  if (def.multi && fixed >= 2 && near(a, b, touch ? 18 : 6)){ finishPts(pane); return; }
  if (def.multi && T.type === "polyline" && fixed >= 3 && near(first, b, touch ? 18 : 12)){ T.closed = true; finishPts(pane); return; }
  T.pts[fixed] = p; T.pts.push({...p});
  if (!def.multi && T.pts.length - 1 >= def.n) finishPts(pane); else pane.layer.update();
}
function finishPts(pane?){
  const T = pane.temp; if (!T || !T.pts) return false; const def = TD[T.type];
  const pts = T.pts.slice(0, -1); pane.temp = null; pane.lockChart(false);
  if (pts.length < (def.multi ? 2 : def.n)){ pane.layer.update(); return false; }
  const d: any = {id:uid(), type:T.type, pts, color:def.color}; if (T.closed) d.closed = true;
  pane.commit(d); return true;
}
/* traço livre (pincel, marca-texto) */
function startFree(pane?, e?, pos?){
  const def = TD[tool], p0 = pane.fromXY(pos(e).x, pos(e).y); if (!def || !p0) return;
  const T = pane.temp = styleDefaults({id:"tmp", type:tool, pts:[p0], color:def.color, width:def.width, opacity:def.opacity}), scr = [pos(e)];
  pane.lockChart(true); pane.layer.update();
  const mv = (ev?) => { const q = pos(ev), l = scr[scr.length - 1]; if (Math.hypot(q.x - l.x, q.y - l.y) < 2) return; const p = pane.fromXY(q.x, q.y); if (!p) return; scr.push(q); T.pts.push(p); pane.layer.update(); };
  const up = () => { window.removeEventListener("pointermove", mv, true); window.removeEventListener("pointerup", up, true); window.removeEventListener("pointercancel", up, true);
    pane.temp = null; pane.lockChart(false);
    if (T.pts.length < 2){ pane.layer.update(); return; }
    const d: any = {id:uid(), type:T.type, pts:simplify(scr, T.pts, .8), color:def.color}; if (def.width) d.width = def.width; if (def.opacity != null) d.opacity = def.opacity;   // o estilo lembrado entra no commit
    pane.commit(d); };
  window.addEventListener("pointermove", mv, true); window.addEventListener("pointerup", up, true); window.addEventListener("pointercancel", up, true);
}
/* borracha: apaga o desenho sob o ponteiro (bloqueados ficam) */
function eraseAt(pane?, x?, y?){
  const h = pane.hit(x, y); if (!h) return false;
  if (h.d.locked){ if (typeof toast === "function" && !pane._erTold){ pane._erTold = true; toast(t("Borracha"), t("Desenho bloqueado: desbloqueie para apagar.")); } return false; }
  const sym = pane.slot.symbol, l = drawsOf(sym), k = l.indexOf(h.d); if (k < 0) return false;
  histPush(sym); l.splice(k, 1); if (selDraw === h.d){ selDraw = null; objBar(null); } save(); refreshDrawings(sym); return true;
}
/* "Esc"/"Enter" terminam o caminho/polilinha em andamento */
document.addEventListener("keydown", (e?) => {
  if (e.target.matches("input,select,textarea") || (e.key !== "Escape" && e.key !== "Enter")) return;
  panes.forEach((p?) => { if (p && p.temp && p.temp.pts && TD[p.temp.type] && TD[p.temp.type].multi){ if (finishPts(p)) e.stopImmediatePropagation(); } });
}, true);

/* ---------- estilo lembrado por ferramenta (cor, espessura, estilo, fundo, setas…) ---------- */
function rememberStyle(d?){ if (!d || !d.type || d.type === "text") return; drawDefsReset(); const st = styleOf(d);
  if (d.type === "image"){ delete st.img; delete st.iw; delete st.ih; }   /* a imagem em si não vira "padrão" (duplicava o arquivo no estado da conta) */
  (store.drawDefs || (store.drawDefs = {}))[d.type] = st; }
/* padrões de um desenho novo: os da ferramenta (2 px em todas as linhas) e, por cima, o último estilo usado */
function styleDefaults(d?){ drawDefsReset(); const def = TD[d.type] || {}; if (def.defaults) Object.entries(def.defaults).forEach(([k, v]) => { if (d[k] === undefined) d[k] = JSON.parse(JSON.stringify(v)); });
  if (d.width === undefined && !def.noWidth) d.width = def.width || 2;
  const s = store.drawDefs && store.drawDefs[d.type]; if (s) Object.keys(s).forEach((k?) => { if (!GEO_KEYS.has(k)) d[k] = JSON.parse(JSON.stringify(s[k])); }); return d; }
/* 0.26.0: todos os padrões lembrados voltam ao original; o que for alterado dali em diante volta a ser lembrado */
function drawDefsReset(){ if (store.drawDefsV === 26) return false; store.drawDefs = {}; store.drawDefsV = 26; return true; }
