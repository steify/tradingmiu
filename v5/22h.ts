/* ======================================================================
   Desenhos — correções da 0.29.0:
   formas e setas com as opções e cores padrão do TradingView, elipse de 3 pontos, arco simétrico,
   curva dupla sem ponto fixo no meio, texto com fundo/contorno/quebra, nota e nota de preço com os nomes do TV.
   ====================================================================== */
const SH_FILL = .2;
const polyPath = (ctx?, P?) => { ctx.beginPath(); P.forEach((p?, i?) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); };
const shFill = (ctx?, d?, def?) => { if (fillOnOf(d)){ ctx.fillStyle = withOp(d.fill || d.color || def, d.fillOp ?? SH_FILL); ctx.fill(); } };
/* pontas da linha (início e fim): seta aberta quando ligada */
function lineEnds(ctx?, d?, P?){ const s = 8 + (+d.width || 2) * 2; if (P.length < 2) return; if (d.arrowStart) arrowHead(ctx, P[1], P[0], s); if (d.arrowEnd) arrowHead(ctx, P[P.length - 2], P[P.length - 1], s); }
/* prolonga as pontas de uma curva na direção da tangente (Estender) */
function curveExt(d?, P?, W?){ if (!d.extL && !d.extR) return P; const out = P.slice(), n = P.length;
  if (d.extL && n > 1) out.unshift(beyond(P[1], P[0])); if (d.extR && n > 1) out.push(beyond(P[n - 2], P[n - 1])); return out; }
const noCoords = () => [];

/* ---------- retângulo: Estender, Contorno, Linha intermediária (tracejada), Fundo; quatro cantos ---------- */
TD.rect = {n:2, color:"#9c27b0", fill:true, lineLabel:"Contorno", ext:"lr", defaults:{fillOp:SH_FILL, width:1},
  box(d?, a?, b?, W?){ return {x1:d.extL ? 0 : Math.min(a.x, b.x), x2:d.extR ? W : Math.max(a.x, b.x), y1:Math.min(a.y, b.y), y2:Math.max(a.y, b.y), l:Math.min(a.x, b.x), r:Math.max(a.x, b.x)}; },
  draw(ctx, pn, d, [a, b]: any, W?){ if (!b) return; const B = TD.rect.box(d, a, b, W);
    ctx.beginPath(); ctx.rect(B.x1, B.y1, B.x2 - B.x1, B.y2 - B.y1); shFill(ctx, d, "#9c27b0");
    ctx.beginPath(); ctx.rect(B.l, B.y1, B.r - B.l, B.y2 - B.y1); ctx.stroke();
    if (B.x1 < B.l) stroke(ctx, [{x:B.x1, y:B.y1}, {x:B.l, y:B.y1}]), stroke(ctx, [{x:B.x1, y:B.y2}, {x:B.l, y:B.y2}]);
    if (B.x2 > B.r) stroke(ctx, [{x:B.r, y:B.y1}, {x:B.x2, y:B.y1}]), stroke(ctx, [{x:B.r, y:B.y2}, {x:B.x2, y:B.y2}]);
    if (d.midOn){ ctx.save(); ctx.strokeStyle = withOp(d.midCol || d.color || "#9c27b0", d.midOp ?? 1); ctx.lineWidth = +d.midW || 1; ctx.setLineDash(dashArr(d.midDash || "dashed")); stroke(ctx, [{x:B.x1, y:(B.y1 + B.y2) / 2}, {x:B.x2, y:(B.y1 + B.y2) / 2}]); ctx.restore(); } },
  hit(pn, d, [a, b]: any, x?, y?, tol?, W?){ if (!b) return false; const B = TD.rect.box(d, a, b, W);
    return ((Math.abs(y - B.y1) < tol || Math.abs(y - B.y2) < tol) && x >= B.x1 - tol && x <= B.x2 + tol) || ((Math.abs(x - B.l) < tol || Math.abs(x - B.r) < tol) && y >= B.y1 - tol && y <= B.y2 + tol); },
  handles(pn, d, [a, b]: any){ if (!b) return [["p1", a]]; return [["p1", a], ["p2", b], ["c3", {x:a.x, y:b.y}], ["c4", {x:b.x, y:a.y}]]; },
  drag(pn?, d?, part?, p?){ if (part === "c3"){ d.p1 = {t:p.t, p:d.p1.p}; d.p2 = {t:d.p2.t, p:p.p}; } else if (part === "c4"){ d.p2 = {t:p.t, p:d.p2.p}; d.p1 = {t:d.p1.t, p:p.p}; } else d[part] = p; },
  cfgStyle(box?, pn?, d?, ch?, dc?){ const cb = CK.check(t("Linha intermediária"), !!d.midOn, (v?) => { d.midOn = v; ch(); }),
      ln = CK.line(() => ({c:d.midCol || dc(), op:d.midOp ?? 1, w:+d.midW || 1, dash:d.midDash || "dashed"}), (v?) => { if (v.c) d.midCol = v.c; if (v.op != null) d.midOp = v.op; if (v.w) d.midW = v.w; if (v.dash) d.midDash = v.dash; ch(); });
    box.appendChild(CK.row(null, cb, ln)); CK.dep(cb, ln); }};

/* formas: rótulos e abas como no TradingView (Contorno; Texto/Coordenadas só onde o TV mostra) */
Object.assign(TD.rrect, {color:"#4caf50", lineLabel:"Contorno", noTextBox:true, coords:noCoords, defaults:{fillOp:SH_FILL}});
Object.assign(TD.circle, {color:"#ff9800", lineLabel:"Contorno", defaults:{fillOp:SH_FILL}});
Object.assign(TD.polyline, {color:"#00bcd4", lineLabel:"Contorno", noTextBox:true, coords:noCoords, defaults:{fillOp:SH_FILL}});
Object.assign(TD.triangle, {color:"#089981", lineLabel:"Contorno", noTextBox:true, defaults:{fillOp:SH_FILL}});
/* polilinha: fecha sozinha quando o último ponto volta ao primeiro; o fundo vale para a forma fechada */

/* caminho: pontas configuráveis (fim com seta por padrão), sem Texto e sem Coordenadas */
Object.assign(TD.path, {color:"#2962ff", ends:true, noTextBox:true, coords:noCoords, defaults:{arrowEnd:true},
  draw(ctx?, pn?, d?, P?){ const Q = P.filter(Boolean); if (Q.length < 2) return; stroke(ctx, Q); lineEnds(ctx, {...d, arrowEnd:d.arrowEnd !== false}, Q); }});

/* ---------- elipse: 2 pontos marcam um eixo (diâmetro) e o 3º dá a curvatura (o outro raio) ---------- */
function ellGeo(a?, b?, c?){ const m = {x:(a.x + b.x) / 2, y:(a.y + b.y) / 2}, rx = Math.hypot(b.x - a.x, b.y - a.y) / 2 || 1, g = Math.atan2(b.y - a.y, b.x - a.x);
  const n = {x:-Math.sin(g), y:Math.cos(g)}, ry = c ? Math.abs((c.x - m.x) * n.x + (c.y - m.y) * n.y) || 1 : rx * .5; return {m, rx, ry, g, n}; }
TD.ellipse = {n:3, color:"#f23645", fill:true, lineLabel:"Contorno", coords:noCoords, defaults:{fillOp:SH_FILL},
  draw(ctx, pn, d, [a, b, c]: any){ if (!b) return;
    if (!d.p3 && d.id !== "tmp"){ ctx.beginPath(); ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2 || 1, Math.abs(b.y - a.y) / 2 || 1, 0, 0, TAU); shFill(ctx, d, "#f23645"); ctx.stroke(); return; }   // elipses antigas (caixa de 2 pontos)
    if (!c){ stroke(ctx, [a, b]); return; }
    const E = ellGeo(a, b, c); ctx.beginPath(); ctx.ellipse(E.m.x, E.m.y, E.rx, E.ry, E.g, 0, TAU); shFill(ctx, d, "#f23645"); ctx.stroke(); },
  hit(pn, d, [a, b, c]: any, x?, y?, tol?){ if (!b) return false; const E = !d.p3 ? {m:{x:(a.x + b.x) / 2, y:(a.y + b.y) / 2}, rx:Math.abs(b.x - a.x) / 2, ry:Math.abs(b.y - a.y) / 2, g:0} : ellGeo(a, b, c);
    const dx = x - E.m.x, dy = y - E.m.y, u = dx * Math.cos(E.g) + dy * Math.sin(E.g), v = -dx * Math.sin(E.g) + dy * Math.cos(E.g);
    return ringHit(u, v, 0, 0, E.rx, E.ry, tol); },
  handles(pn, d, [a, b, c]: any){ if (!b) return [["p1", a]]; if (!d.p3) return [["p1", a], ["p2", b]]; if (!c) return [["p1", a], ["p2", b]];
    const E = ellGeo(a, b, c), s = (c.x - E.m.x) * E.n.x + (c.y - E.m.y) * E.n.y >= 0 ? 1 : -1; return [["p1", a], ["p2", b], ["p3", {x:E.m.x + E.n.x * E.ry * s, y:E.m.y + E.n.y * E.ry * s}]]; }};

/* ---------- arco: sempre simétrico, a partir do meio dos 2 pontos; o 3º ponto só sobe/desce na mediatriz ---------- */
function arcApex(a?, b?, c?){ const m = {x:(a.x + b.x) / 2, y:(a.y + b.y) / 2}, L = Math.hypot(b.x - a.x, b.y - a.y) || 1, n = {x:-(b.y - a.y) / L, y:(b.x - a.x) / L}, h = (c.x - m.x) * n.x + (c.y - m.y) * n.y; return {x:m.x + n.x * h, y:m.y + n.y * h, h, m, n, L}; }
/* meia elipse (como no TradingView): o eixo é A–B e a altura vem do 3º ponto; nunca passa das paralelas por A e B */
function arcPts(a?, b?, c?){ const A = arcApex(a, b, c), u = {x:(b.x - a.x) / A.L, y:(b.y - a.y) / A.L}, out = [], N = 48;
  for (let i = 0; i <= N; i++){ const th = Math.PI * i / N, cs = Math.cos(th), sn = Math.sin(th); out.push({x:A.m.x - u.x * A.L / 2 * cs + A.n.x * A.h * sn, y:A.m.y - u.y * A.L / 2 * cs + A.n.y * A.h * sn}); } return out; }
Object.assign(TD.arc, {color:"#e91e63", lineLabel:"Contorno", noTextBox:true, coords:noCoords, normLive:true, defaults:{fillOp:SH_FILL},
  draw(ctx, pn, d, [a, b, c]: any){ if (!b) return; if (!c){ stroke(ctx, [a, b]); return; } const P = arcPts(a, b, c); polyPath(ctx, P); ctx.closePath(); shFill(ctx, d, "#e91e63"); polyPath(ctx, P); ctx.stroke(); },
  hit(pn, d, [a, b, c]: any, x?, y?, tol?){ if (!b) return false; if (!c) return nearSeg(x, y, a, b, tol); return nearPoly(x, y, arcPts(a, b, c), tol) || nearSeg(x, y, a, b, tol); },
  handles(pn, d, [a, b, c]: any){ if (!b) return [["p1", a]]; if (!c) return [["p1", a], ["p2", b]]; const A = arcApex(a, b, c); return [["p1", a], ["p2", b], ["p3", {x:A.x, y:A.y}]]; },
  norm(pn?, d?){ const a = pn.pt(d.p1), b = d.p2 && pn.pt(d.p2), c = d.p3 && pn.pt(d.p3); if (!a || !b || !c) return; const A = arcApex(a, b, c), q = pn.fromXY(A.x, A.y); if (q) d.p3 = q; }});

/* ---------- curva e curva dupla: Linha + pontas, Estender e Fundo (desligado) ---------- */
/* curva dupla: Bézier cúbica que passa pelos pontos 3 e 4 (a 1/3 e 2/3 do caminho) — sem ponto fixo no meio */
function dcubic(a?, b?, c?, e?, N?){ if (!c) return [a, b]; if (!e) return quadPts(a, b, c, N || 32);
  const C = {x:27 * c.x - 8 * a.x - b.x, y:27 * c.y - 8 * a.y - b.y}, E = {x:27 * e.x - a.x - 8 * b.x, y:27 * e.y - a.y - 8 * b.y};
  const P1 = {x:(2 * C.x - E.x) / 18, y:(2 * C.y - E.y) / 18}, P2 = {x:(2 * E.x - C.x) / 18, y:(2 * E.y - C.y) / 18}, out = []; N = N || 48;
  for (let i = 0; i <= N; i++){ const s = i / N, u = 1 - s; out.push({x:u * u * u * a.x + 3 * u * u * s * P1.x + 3 * u * s * s * P2.x + s * s * s * b.x, y:u * u * u * a.y + 3 * u * u * s * P1.y + 3 * u * s * s * P2.y + s * s * s * b.y}); } return out; }
const curveUI = {ends:true, ext:"lr", noTextBox:true, fillToggle:true, defaults:{fillOp:SH_FILL}};
Object.assign(TD.curve, curveUI, {color:"#2962ff",
  draw(ctx, pn, d, [a, b, c]: any, W?){ if (!b) return; const P = c ? quadPts(a, b, c) : [a, b];
    if (c && fillOnOf(d)){ polyPath(ctx, P); ctx.closePath(); ctx.fillStyle = withOp(d.fill || d.color || "#2962ff", d.fillOp ?? SH_FILL); ctx.fill(); }
    stroke(ctx, curveExt(d, P, W)); lineEnds(ctx, d, P); }});
Object.assign(TD.dcurve, curveUI, {color:"#673ab7",
  draw(ctx?, pn?, d?, P?, W?){ const [a, b, c, e] = P; if (!a || !b) return; const Q = dcubic(a, b, c, e);
    if (c && fillOnOf(d)){ polyPath(ctx, Q); ctx.closePath(); ctx.fillStyle = withOp(d.fill || d.color || "#673ab7", d.fillOp ?? SH_FILL); ctx.fill(); }
    stroke(ctx, curveExt(d, Q, W)); lineEnds(ctx, d, Q); },
  hit(pn?, d?, P?, x?, y?, tol?){ const [a, b, c, e] = P; if (!a || !b) return false; return nearPoly(x, y, dcubic(a, b, c, e), tol); }});

/* ---------- setas ---------- */
/* marcador de seta (print 65): cauda que nasce fina no 1º ponto e alarga até a cabeça larga com recorte */
function blockArrow2(a?, b?){ const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const hl = Math.min(L * .42, Math.max(18, L * .3)), hw = hl * .62, sw = hw * .38, base = {x:b.x - ux * hl, y:b.y - uy * hl}, notch = {x:base.x + ux * hl * .22, y:base.y + uy * hl * .22};
  return [a, {x:notch.x + nx * sw, y:notch.y + ny * sw}, {x:base.x + nx * hw, y:base.y + ny * hw}, b, {x:base.x - nx * hw, y:base.y - ny * hw}, {x:notch.x - nx * sw, y:notch.y - ny * sw}]; }
Object.assign(TD.arrowmarker, {color:"#2962ff", noLine:true, noDash:true, noAxis:true, noFillRow:true,
  draw(ctx, pn, d, [a, b]: any){ if (!b) return; polyPath(ctx, blockArrow2(a, b)); ctx.closePath(); ctx.fillStyle = withOp(d.color || "#2962ff", d.opacity ?? 1); ctx.fill(); },
  hit(pn, d, [a, b]: any, x?, y?, tol?){ return b ? fillHitAny(x, y, blockArrow2(a, b)) || nearSeg(x, y, a, b, tol) : false; },
  cfgTop(box?, pn?, d?, ch?, dc?){ box.appendChild(CK.row(t("Cor"), CK.color(() => [dc(), d.opacity ?? 1], (c?, op?) => { d.color = c; d.opacity = op; ch(); }, true))); }});
["arrowup", "arrowdown"].forEach((k?) => Object.assign(TD[k], {noLine:true, noDash:true, noWidth:true, noAxis:true, noFillRow:true,
  cfgTop(box?, pn?, d?, ch?, dc?){ box.appendChild(CK.row(t("Seta"), CK.color(() => [dc(), d.opacity ?? 1], (c?, op?) => { d.color = c; d.opacity = op; ch(); }, true))); }}));
/* seta (print 66): igual à linha de tendência, com a ponta final em seta por padrão */
TD.arrow = {...LINE, defaults:{arrowEnd:true, stats:[], statsPos:"right"}};

/* ---------- texto (print 69): só a aba Texto — cor, tamanho, B, I, caixa; Fundo, Contorno e Caixa do texto (quebra) ---------- */
TD.text = {n:1, color:"#2962ff", noStyle:true, noText:true, coords:noCoords,
  draw(ctx, pn, d, [a]: any){ const s = textStyle(d, 14), lh = s.size + 4; ctx.save(); ctx.setLineDash([]); ctx.font = s.font; ctx.textBaseline = "top"; ctx.textAlign = "left";
    let L = String(d.text || t("Texto")).split("\n"); if (d.wrap) L = wrapLines(ctx, L, +d.wrapW || 240);
    const w = Math.max(...L.map((l?) => ctx.measureText(l).width)), h = L.length * lh, pad = d.bgOn || d.brdOn ? 6 : 0;
    if (d.bgOn){ ctx.fillStyle = withOp(d.bg || "#2962ff", d.bgOp ?? .2); rrect(ctx, a.x - pad, a.y - pad, w + pad * 2, h + pad * 2 - 4, 3); ctx.fill(); }
    if (d.brdOn){ ctx.strokeStyle = d.brd || "#787b86"; ctx.lineWidth = 1; rrect(ctx, a.x - pad + .5, a.y - pad + .5, w + pad * 2 - 1, h + pad * 2 - 5, 3); ctx.stroke(); }
    ctx.fillStyle = d.text ? s.color : withOp(s.color, .6); L.forEach((l?, i?) => ctx.fillText(l, a.x, a.y + i * lh)); ctx.restore();
    d._bb = {w:w + pad, h:h + pad}; },
  hit(pn, d, [a]: any, x?, y?, tol?){ const bb = d._bb || {w:60, h:16}; return x >= a.x - tol - 6 && x <= a.x + bb.w + tol && y >= a.y - tol - 6 && y <= a.y + bb.h + tol; },
  textTab:r6TextTab({size:14, extra(box?, pane?, d?, ch?){
    const fb = CK.check(t("Fundo"), !!d.bgOn, (v?) => { d.bgOn = v; ch(); }), fc = CK.color(() => [d.bg || "#2962ff", d.bgOp ?? .2], (c?, op?) => { d.bg = c; d.bgOp = op; ch(); }, true); box.appendChild(CK.row(null, fb, fc)); CK.dep(fb, fc);
    const bb = CK.check(t("Contorno"), !!d.brdOn, (v?) => { d.brdOn = v; ch(); }), bc = CK.color(() => [d.brd || "#787b86", 1], (c?) => { d.brd = c; ch(); }); box.appendChild(CK.row(null, bb, bc)); CK.dep(bb, bc);
    box.appendChild(CK.check(t("Caixa do texto"), !!d.wrap, (v?) => { d.wrap = v; ch(); })); }}),
  after(pn?, d?){ setTimeout(() => openDrawCfg(pn, d, true), 50); }};

/* ---------- nota e nota de preço: nomes do TradingView ("legenda") ---------- */
Object.assign(TD.note, {
  cfgTop(box?, pane?, d?, ch?){
    const bb = CK.check(t("Fundo da legenda"), d.bgOn !== false, (v?) => { d.bgOn = v; ch(); }), bc = CK.color(() => [d.bg || "#1e222d", d.bgOp ?? .95], (c?, op?) => { d.bg = c; d.bgOp = op; ch(); }, true);
    box.appendChild(CK.row(null, bb, bc)); CK.dep(bb, bc);
    const rb = CK.check(t("Borda da legenda"), !!d.brdOn, (v?) => { d.brdOn = v; ch(); }), rc = CK.color(() => [d.brd || "#434651", 1], (c?) => { d.brd = c; ch(); });
    box.appendChild(CK.row(null, rb, rc)); CK.dep(rb, rc);
    box.appendChild(CK.row(t("Cor da linha"), CK.color(() => [d.lineCol || "#e0e3eb", 1], (c?) => { d.lineCol = c; ch(); }))); }});
Object.assign(TD.pricenote, {
  cfgTop(box?, pane?, d?, ch?){ const dc = d.color || "#2962ff";
    box.appendChild(CK.row(t("Texto da legenda"), CK.color(() => [d.lcol || "#ffffff", 1], (c?) => { d.lcol = c; ch(); }),
      CK.sel([10, 11, 12, 14, 16, 20].map((s?) => [s, s]), +d.lsize || 12, (v?) => { d.lsize = +v; ch(); }),
      CK.tog("<b>B</b>", d.lbold, (v?) => { d.lbold = v; ch(); }), CK.tog("<i>I</i>", d.lital, (v?) => { d.lital = v; ch(); })));
    box.appendChild(colRow("Fundo da legenda", "lbg", dc, d, ch)); box.appendChild(colRow("Borda da legenda", "lbrd", dc, d, ch));
    box.appendChild(CK.row(t("Cor da linha"), CK.color(() => [d.lineCol || d.color || "#2962ff", 1], (c?) => { d.lineCol = c; d.color = c; ch(); }))); }});

/* ---------- edição do texto direto no gráfico (como no TradingView): ao criar texto, nota, alfinete, placa ou balão
   aparece uma caixa no próprio ponto; Enter conclui (Shift+Enter quebra a linha), Esc ou clicar fora também conclui.
   Texto vazio remove o desenho de texto. A janela de configurações continua no ⚙ e no duplo clique. */
function inlineText(pn?, d?){
  document.querySelectorAll(".dinl").forEach((x?) => x.remove());
  const sym = pn.slot.symbol, anchor = d.type === "callout" && d.p2 ? d.p2 : d.p1, q = pn.pt(anchor); if (!q) return;
  const ta = document.createElement("textarea"); ta.className = "dinl"; ta.value = d.text || ""; ta.placeholder = t("Adicionar texto"); ta.rows = 1;
  const sz = +d.tsize || (d.type === "signpost" ? 12 : 14); ta.style.cssText = "position:absolute;z-index:40;min-width:140px;max-width:360px;resize:none;overflow:hidden;font:" + sz + "px -apple-system,Segoe UI,Roboto,sans-serif;" +
    "color:#e0e3eb;background:#1e222d;border:1px solid #2962ff;border-radius:4px;padding:5px 8px;outline:none;box-shadow:0 4px 14px rgba(0,0,0,.4)";
  const fit = () => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + 2 + "px"; ta.style.width = Math.min(360, Math.max(140, ta.value.split("\n").reduce((m?, l?) => Math.max(m, l.length), 0) * sz * .6 + 24)) + "px"; };
  const off = d.type === "pin" ? -60 : d.type === "note" ? -70 : d.type === "signpost" ? -48 : d.type === "text" ? -4 : -16;
  ta.style.left = Math.max(4, Math.min(pn.body.clientWidth - 150, q.x - (d.type === "text" ? 8 : 70))) + "px"; ta.style.top = Math.max(4, q.y + off) + "px";
  pn.body.appendChild(ta); fit(); setTimeout(() => { ta.focus(); ta.select(); }, 20);
  let done = false, keep = false;
  /* clique na barra rápida, na paleta ou na janela: conclui sem apagar o texto vazio (os botões funcionam sem digitar nada) */
  const downCap = (e?) => { if (e.target.closest && e.target.closest(".objbar,.cpop,#ctx,.modal,.dmulti")) keep = true; };
  document.addEventListener("pointerdown", downCap, true);
  const finish = () => { if (done) return; done = true; document.removeEventListener("pointerdown", downCap, true); ta.remove(); d.text = ta.value.replace(/\s+$/, "");
    if (!d.text && d.type === "text" && !keep && !document.querySelector(".modal.open")){ const L = drawsOf(sym), k = L.indexOf(d); if (k >= 0) L.splice(k, 1); if (selDraw === d){ selDraw = null; objBar(null); } }
    save(); refreshDrawings(sym); if (selDraw === d && !keep) objBar(pn, d); };
  ta.addEventListener("input", () => { d.text = ta.value; fit(); refreshDrawings(sym); });
  ta.addEventListener("keydown", (e?) => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey){ e.preventDefault(); finish(); } else if (e.key === "Escape"){ e.preventDefault(); finish(); } });
  ta.addEventListener("pointerdown", (e?) => e.stopPropagation());
  ta.addEventListener("blur", () => setTimeout(finish, 0));
}
["text", "note", "pin", "signpost", "callout"].forEach((k?) => { TD[k].after = (pn?, d?) => setTimeout(() => inlineText(pn, d), 30); });
TD.table.after = null;   // a tabela aparece pronta; as células são editadas na aba "Células" (⚙ ou duplo clique)

/* ---------- imagem (print 81): janela com a prévia (clique para trocar) e Transparência; tamanho pelas 4 pontas, mantendo a proporção ---------- */
function imgBox(pn?, d?, a?){ const base = (d.iw || 160) > 320 ? 320 / d.iw : 1, k = (+d.scale || 100) / 100, w = (d.iw || 160) * base * k, h = (d.ih || 100) * base * k; return {x:a.x, y:a.y, w, h}; }
Object.assign(TD.image, {noColor:true, noWidth:true, noDash:true,
  draw(ctx, pn, d, [a]: any){ const B = imgBox(pn, d, a), im = d.img ? imgOf(d.img, pn.slot.symbol) : null; ctx.save();
    if (im){ ctx.globalAlpha = 1 - (d.transp ?? 0) / 100; ctx.drawImage(im, B.x, B.y, B.w, B.h); }
    else { ctx.setLineDash([4, 4]); ctx.strokeStyle = "#787b86"; ctx.strokeRect(B.x + .5, B.y + .5, B.w, B.h); ctx.fillStyle = "#787b86"; ctx.font = "12px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(t("Imagem"), B.x + B.w / 2, B.y + B.h / 2); }
    if (selDraw === d){ ctx.setLineDash([4, 3]); ctx.globalAlpha = 1; ctx.strokeStyle = "#2962ff"; ctx.lineWidth = 1; ctx.strokeRect(B.x + .5, B.y + .5, B.w - 1, B.h - 1); }
    ctx.restore(); d._bx = B; },
  handles(pn, d, [a]: any){ if (!a) return []; const B = imgBox(pn, d, a); return [["c0", {x:B.x, y:B.y}], ["c1", {x:B.x + B.w, y:B.y}], ["c2", {x:B.x + B.w, y:B.y + B.h}], ["c3", {x:B.x, y:B.y + B.h}]]; },
  drag(pn?, d?, part?, p?, o?){ const a = pn.pt(d.p1), q = pn.pt(p); if (!a || !q) return; const B = imgBox(pn, d, a), base = (d.iw || 160) > 320 ? 320 / d.iw : 1, W0 = (d.iw || 160) * base;
    /* a ponta oposta fica parada; a largura nova vem da distância horizontal (a altura acompanha a proporção) */
    const fx = part === "c1" || part === "c2" ? B.x : B.x + B.w, fy = part === "c2" || part === "c3" ? B.y : B.y + B.h, nw = Math.max(16, Math.abs(q.x - fx)), nh = nw * B.h / B.w;
    d.scale = Math.max(5, nw / W0 * 100); const nx = part === "c1" || part === "c2" ? fx : fx - nw, ny = part === "c2" || part === "c3" ? fy : fy - nh, np = pn.fromXY(nx, ny); if (np) d.p1 = np; },
  cfgTop(box?, pane?, d?, ch?){ const pv = CK.el("button", "dimgpv"); pv.title = t("Escolher outra imagem");
    const paint = () => { pv.innerHTML = d.img ? '<img src="' + d.img + '" alt="">' : "<span>" + t("Escolher imagem…") + "</span>"; }; paint();
    pv.onclick = () => pickImage((r?) => { if (r){ d.img = r.src; d.iw = r.w; d.ih = r.h; paint(); ch(); } });
    box.appendChild(CK.el("div", "dlab2", t("Imagem"))); box.appendChild(pv);
    box.appendChild(CK.row(t("Transparência"), rangePct(d.transp ?? 0, 0, 100, (v?) => { d.transp = v; ch(); }))); }});

/* polilinha: o fundo vale quando a forma fecha (último ponto no primeiro, ao criar ou arrastando a ponta até ele) */
const polyClosed = (d?, Q?) => d.closed || (Q.length > 2 && Math.hypot(Q[0].x - Q[Q.length - 1].x, Q[0].y - Q[Q.length - 1].y) < 6);
Object.assign(TD.polyline, {
  draw(ctx?, pn?, d?, P?){ const Q = P.filter(Boolean); if (Q.length < 2) return; if (polyClosed(d, Q)){ polyPath(ctx, Q); ctx.closePath(); shFill(ctx, d, "#00bcd4"); ctx.stroke(); } else stroke(ctx, Q);
    if (d.id === "tmp" && Q.length > 3){ const f = Q[0], l = Q[Q.length - 1]; if (Math.hypot(f.x - l.x, f.y - l.y) < 12){ ctx.save(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(f.x, f.y, 7, 0, TAU); ctx.stroke(); ctx.restore(); } } },   // aviso de que o clique fecha a forma
  hit(pn?, d?, P?, x?, y?, tol?){ const Q = P.filter(Boolean); return nearPoly(x, y, polyClosed(d, Q) ? Q.concat([Q[0]]) : Q, tol); }});

/* ---------- balão (como no TradingView): caixa arredondada com borda e uma ponta fina que sai do canto mais perto do 1º ponto ---------- */
Object.assign(TD.callout, {
  draw(ctx, pn, d, [a, b]: any){ if (!b) return; const ph = !d.text, L0 = r6Lines(d, t("Adicionar texto"));
    ctx.save(); ctx.font = R6_FONT(d, 14); const L = d.wrap ? wrapLines(ctx, L0, 200) : L0, sz = +d.tsize || 14, lh = sz + 5, w = Math.max(...L.map((l?) => ctx.measureText(l).width)) + 20, h = L.length * lh + 12; ctx.restore();
    const bx = b.x - w / 2, by = b.y - h / 2, r = 6, bw = Math.min(7, w / 4, h / 4), inside = a.x > bx && a.x < bx + w && a.y > by && a.y < by + h;
    const C = [{x:bx, y:by}, {x:bx + w, y:by}, {x:bx + w, y:by + h}, {x:bx, y:by + h}], k = (a.y < by + h / 2 ? 0 : 3) + (a.x < bx + w / 2 ? 0 : (a.y < by + h / 2 ? 1 : -1));
    const bg = withOp(d.bg || "#00897b", d.bgOp ?? .85), bc = d.brd || "#00acc1";
    /* um contorno só: a caixa com a ponta saindo do canto mais perto do 1º ponto (preenchimento e borda sem emenda) */
    ctx.save(); ctx.setLineDash(d.dash === "dashed" ? [6, 4] : d.dash === "dotted" ? [2, 3] : []); ctx.lineWidth = +d.width || 1; ctx.fillStyle = bg; ctx.strokeStyle = bc; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(bx + w / 2, by);
    for (let i = 1; i <= 4; i++){ const c = C[i % 4], pv = C[(i + 3) % 4], nx = C[(i + 1) % 4];
      if (!inside && i % 4 === k){ const u = (q?, dd?) => { const L = Math.hypot(q.x - c.x, q.y - c.y) || 1; return {x:c.x + (q.x - c.x) / L * dd, y:c.y + (q.y - c.y) / L * dd}; }, pA = u(pv, r + bw), pB = u(nx, r + bw);
        ctx.lineTo(pA.x, pA.y); ctx.lineTo(a.x, a.y); ctx.lineTo(pB.x, pB.y); }
      else ctx.arcTo(c.x, c.y, nx.x, nx.y, r); }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    textBox(ctx, {...d, bold:d.bold !== false}, L, bx, by, {size:14, pad:10, fg:ph ? withOp(d.tcolor || "#ffffff", .6) : d.tcolor || "#ffffff"}); d._bx = {x:bx, y:by, w, h}; }});

/* ---------- favoritos (estrela): marcar nas listas de desenhos e barra flutuante com os favoritos ---------- */
const STAR_O = '<svg viewBox="0 0 18 18"><path d="M9 2.2l2.1 4.3 4.7.7-3.4 3.3.8 4.7L9 13l-4.2 2.2.8-4.7-3.4-3.3 4.7-.7z"/></svg>';
const STAR_F = '<svg viewBox="0 0 18 18"><path d="M9 2.2l2.1 4.3 4.7.7-3.4 3.3.8 4.7L9 13l-4.2 2.2.8-4.7-3.4-3.3 4.7-.7z" fill="currentColor"/></svg>';
const favList = () => Array.isArray(store.favTools) ? store.favTools : (store.favTools = []);
const favStar = (id?) => '<i class="fstar' + (favList().includes(id) ? " on" : "") + '" data-fav="' + id + '" title="' + (favList().includes(id) ? t("Remover dos favoritos") : t("Adicionar aos favoritos")) + '">' + (favList().includes(id) ? STAR_F : STAR_O) + "</i>";
function toggleFav(id?){ const L = favList(), k = L.indexOf(id); if (k >= 0) L.splice(k, 1); else L.push(id); save(); favBar(); }
let favPos = null; try { favPos = JSON.parse(localStorage.getItem("tm-favbar") || "null"); } catch(e) {}
function favBar(){
  const fb0 = $("tFav"); if (fb0){ fb0.classList.toggle("active", !!store.favBar); fb0.innerHTML = store.favBar ? STAR_F : ph("star"); }
  document.querySelectorAll(".favbar").forEach((x?) => x.remove()); if (!store.favBar) return;
  const host = $("gridWrap") || document.body, bar = document.createElement("div"); bar.className = "favbar"; bar.addEventListener("pointerdown", (e?) => e.stopPropagation());
  const grip = document.createElement("span"); grip.className = "grip"; grip.innerHTML = ph("dots-six-vertical"); bar.appendChild(grip);
  const ids = favList().filter((id?) => TD[id] || TOOLS.some((x?) => x[0] === id));
  if (!ids.length){ const s = document.createElement("span"); s.className = "fbhint"; s.textContent = t("Marque ☆ nos desenhos para aparecerem aqui"); bar.appendChild(s); }
  ids.forEach((id?) => { const b = document.createElement("button"); b.dataset.tool = id; b.title = t(TOOL_NAMES[id] || id); b.innerHTML = iconOf(id); b.addEventListener("mousedown", (e?) => e.preventDefault());
    b.addEventListener("click", () => { const g = TOOL_GROUPS.find((g?) => g[2].includes(id)); if (g) pickGroupTool(g[0], id); else setTool(id); favMark(); }); bar.appendChild(b); });
  document.body.appendChild(bar); const hr = host.getBoundingClientRect();   /* fixa na janela (acima da barra de botões), presa à área dos gráficos */
  const put = (x?, y?) => { const r = bar.getBoundingClientRect(); x = Math.max(0, Math.min(hr.width - r.width, x)); y = Math.max(objBarTop() - hr.top, Math.min(hr.height - r.height, y));   /* como a barra rápida: pode cobrir a barra de botões, nunca a das abas */ bar.style.left = hr.left + x + "px"; bar.style.top = hr.top + y + "px"; return {x, y}; };
  put(favPos ? favPos.x * hr.width : hr.width / 2 - bar.offsetWidth / 2, favPos ? favPos.y : 8);
  grip.addEventListener("pointerdown", (e?) => { e.preventDefault(); const r = bar.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mv = (ev?) => { const q = put(ev.clientX - hr.left - dx, ev.clientY - hr.top - dy); favPos = {x:q.x / hr.width, y:q.y}; };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); try { localStorage.setItem("tm-favbar", JSON.stringify(favPos)); } catch(e) {} };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); });
  favMark(); }
function favMark(){ document.querySelectorAll(".favbar button[data-tool]").forEach((b?: any) => b.classList.toggle("on", b.dataset.tool === tool)); }
// @ts-expect-error -- troca de propósito a função global de outra parte (o app é um script só)
{ const st0 = setTool; setTool = function(x?){ st0(x); favMark(); }; }
setTimeout(() => { favBar(); if (typeof syncBtn === "function") syncBtn(); }, 0);
{ let rt = null; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (store.favBar) favBar(); }, 150); }); }
