/* ======================================================================
   Desenhos — rodada 3: Fibonacci e Gann, com as opções e os padrões do TradingView
   Geometria própria; comportamento conferido com o TradingView.
   Retração, extensão, canal, zona de tempo, tempo por tendência, leque e arcos de velocidade, círculos, espiral, cunha,
   leque de linhas; caixa, quadrado fixo, quadrado e leque de Gann.
   ====================================================================== */
const C_GRAY = "#787b86", C_RED = "#f23645", C_ORG = "#ff9800", C_GRN = "#4caf50", C_MNT = "#089981", C_SKY = "#00bcd4", C_BLU = "#2962ff", C_PUR = "#9c27b0", C_PNK = "#e91e63", C_VIO = "#673ab7";
/* níveis: [coeficiente, cor, ligado] */
const FIB_RET = [[0, C_GRAY, 1], [.236, C_RED, 1], [.382, C_ORG, 1], [.5, C_GRN, 1], [.618, C_MNT, 1], [.786, C_SKY, 1], [1, C_GRAY, 1], [1.618, C_BLU, 1], [2.618, C_RED, 1], [3.618, C_PUR, 1], [4.236, C_PNK, 1],
  [1.272, C_ORG, 0], [1.414, C_RED, 0], [2.272, C_ORG, 0], [2.414, C_GRN, 0], [2, C_MNT, 0], [3, C_SKY, 0], [3.272, C_GRAY, 0], [3.414, C_BLU, 0], [4, C_RED, 0], [4.272, C_PUR, 0], [4.414, C_PNK, 0], [4.618, C_ORG, 0], [4.764, C_MNT, 0]];
const FIB_TZ = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89].map((r?, i?) => [r, i === 0 ? C_GRAY : C_BLU, 1]);
const FIB_TT = [[0, C_GRAY, 1], [.382, C_RED, 1], [.5, C_GRN, 0], [.618, C_GRN, 1], [1, C_MNT, 1], [1.382, C_SKY, 1], [1.618, C_GRAY, 1], [2, C_BLU, 1], [2.382, C_PNK, 1], [2.618, C_PUR, 1], [3, C_VIO, 1]];
const FIB_GRID = [[0, C_GRAY, 1], [.25, C_ORG, 1], [.382, C_SKY, 1], [.5, C_GRN, 1], [.618, C_MNT, 1], [.75, C_BLU, 1], [1, C_GRAY, 1]];
const FIB_CIRC = [[.236, C_RED, 1], [.382, C_ORG, 1], [.5, C_MNT, 1], [.618, C_GRN, 1], [.786, C_SKY, 1], [1, C_GRAY, 1], [1.618, C_BLU, 1], [2.618, C_PNK, 1], [3.618, C_BLU, 1], [4.236, C_PNK, 1], [4.618, C_RED, 1]];
const FIB_WEDGE = [[.236, C_RED, 1], [.382, C_ORG, 1], [.5, C_GRN, 1], [.618, C_MNT, 1], [.786, C_SKY, 1], [1, C_GRAY, 1], [1.618, C_BLU, 0], [2.618, C_RED, 0], [3.618, C_PUR, 0], [4.236, C_PNK, 0], [4.618, C_PNK, 0]];
const PFAN = [[.25, "#ffb74d", 0], [.382, "#81c784", 0], [.5, C_SKY, 1], [.618, C_MNT, 0], [.75, C_SKY, 0], [1, C_BLU, 1], [1.5, C_PUR, 0], [1.75, C_PNK, 0], [2, "#f77c80", 0]];
const GANN_FAN = [[1 / 8, C_ORG, 1], [1 / 4, C_MNT, 1], [1 / 3, C_GRN, 1], [1 / 2, C_MNT, 1], [1, C_SKY, 1], [2, C_BLU, 1], [3, C_PUR, 1], [4, C_PNK, 1], [8, C_RED, 1]];
const GSQ_LEVELS = [[0, C_GRAY, 1], [1, C_ORG, 1], [2, C_SKY, 1], [3, C_GRN, 1], [4, C_MNT, 1], [5, C_GRAY, 1]];
const GSQ_FANS = [[8, 1, "#9575cd", 0], [5, 1, C_RED, 0], [4, 1, C_GRAY, 0], [3, 1, C_ORG, 0], [2, 1, C_SKY, 1], [1, 1, C_GRN, 1], [1, 2, C_MNT, 1], [1, 3, C_MNT, 0], [1, 4, C_BLU, 0], [1, 5, "#9575cd", 0], [1, 8, "#9575cd", 0]];
const GSQ_ARCS = [[1, 0, C_ORG, 1], [1, 1, C_ORG, 1], [1.5, 0, C_ORG, 1], [2, 0, C_SKY, 1], [2, 1, C_SKY, 1], [3, 0, C_GRN, 1], [3, 1, C_GRN, 1], [4, 0, C_MNT, 1], [4, 1, C_MNT, 1], [5, 0, C_BLU, 1], [5, 1, C_BLU, 1]];

/* ---------- níveis: lista {r, col, on, w, dash}, uma cor só, rótulos, fundo ---------- */
const lvList = (L?, D?) => L && L[0] && L[0].r != null ? L : D.map(([r, col, on]) => ({r, col, on:!!on}));
const lvAll = (d?, D?, key?) => lvList(d[key || "levels"], D);
const lvOn = (d?, D?, key?) => lvAll(d, D, key).filter((l?) => l.on).slice().sort((a?, b?) => a.r - b.r);
const lvCol = (d?, l?) => d.oneCol ? (d.color || C_GRAY) : l.col;
const fmtC = (r?) => String(+(+r).toFixed(3)).replace(".", ",");
const FAR = 6000;
const farPt = (a?, v?) => { const L = Math.hypot(v.x, v.y) || 1; return {x:a.x + v.x / L * FAR, y:a.y + v.y / L * FAR}; };
function lvLine(ctx?, d?, l?, P?){ ctx.save(); ctx.strokeStyle = withOp(lvCol(d, l), l.op ?? d.opacity); if (l.w) ctx.lineWidth = l.w; if (l.dash) ctx.setLineDash(dashArr(l.dash)); stroke(ctx, P); ctx.restore(); }
const lvFont = (d?) => (+d.fsize || 12) + "px -apple-system,Segoe UI,Roboto,sans-serif";
/* texto do rótulo: nível (valor ou %) e, se pedido, o preço entre parênteses */
function lvLabel(pn?, d?, l?, price?, txt?){ const a = []; if (d.lvLbl !== false) a.push(txt != null ? txt : d.lvPct ? fmtC(l.r * 100) + "%" : fmtC(l.r));
  if (price != null && d.lvPrice !== false) a.push("(" + pn.series.priceFormatter().format(price) + ")"); return a.join(" "); }
function lvText(ctx?, d?, l?, x?, y?, align?, base?, txt?){ if (!txt) return; ctx.save(); ctx.setLineDash([]); ctx.font = lvFont(d);
  ctx.fillStyle = lvCol(d, l); ctx.textAlign = align || "left"; ctx.textBaseline = base || "bottom"; ctx.fillText(txt, x, y); ctx.restore(); }
const lvFill = (ctx?, d?, l?, P?, op?) => { if (fillOnOf(d)) fillQuad(ctx, P, withOp(lvCol(d, l), op ?? d.fillOp ?? .2)); };
/* linha de tendência (ligação entre os pontos): tracejada cinza por padrão (contínua na cunha) */
const tlOf = (d?) => ({on:true, col:C_GRAY, w:1, dash:(TD[d.type] || {}).tlDash || "dashed", ...(d.tl || {})});
function connector(ctx?, d?, P?){ const o = tlOf(d); if (!o.on) return; ctx.save(); ctx.setLineDash(dashArr(o.dash)); ctx.strokeStyle = withOp(o.col, o.op ?? 1); ctx.lineWidth = o.w || 1; stroke(ctx, P.filter(Boolean)); ctx.restore(); }
const ringHit = (x?, y?, cx?, cy?, rx?, ry?, tol?) => { if (rx < 1 || ry < 1) return false; const k = Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2); return Math.abs(k - 1) * Math.min(rx, ry) < tol; };
const angDiff = (a?, b?) => { let d = b - a; while (d <= -Math.PI) d += 2 * Math.PI; while (d > Math.PI) d -= 2 * Math.PI; return d; };
/* posição x de um índice lógico; o Lightweight Charts só converte índices inteiros (fração dava 0), então interpola entre as duas barras */
const lgX = (pn?, l?) => { const ts = pn.chart.timeScale(), f = Math.floor(l), a = ts.logicalToCoordinate(f); if (a == null) return null; if (l === f) return a; const b = ts.logicalToCoordinate(f + 1); return b == null ? a : a + (b - a) * (l - f); };
const polyHit = (P?, x?, y?, tol?) => { for (let i = 1; i < P.length; i++) if (nearSeg(x, y, P[i - 1], P[i], tol)) return true; return false; };
const TAU = Math.PI * 2;

/* ---------- peças da janela ---------- */
function tlRow(box?, d?, ch?){ const o = d.tl, cb = CK.check(t("Linha de tendência"), o.on, (v?) => { o.on = v; ch(); }), ln = CK.lvLine(o, () => C_GRAY, 1, ch); box.appendChild(CK.row(null, cb, ln)); CK.dep(cb, ln); }
function lvRows(box?, d?, ch?, dc?, o?){ o = o || {}; const lv = CK.el("div", "dlevg"); box.appendChild(lv);
  cfgLevelRows(lv, d, d[o.key || "levels"], ch, dc, {cols:o.cols, colorOnly:o.colorOnly, label:o.label}); return lv; }
const HPOS = [["left", "Esquerda"], ["center", "Centro"], ["right", "Direita"]], VPOS = [["top", "Em cima"], ["middle", "No meio"], ["bottom", "Em baixo"]];
/* opções finais comuns: usar uma cor, fundo, reverter, preços, níveis (valores/percentual), posição das legendas, fonte */
function fibOpts(box?, d?, ch?, dc?, lv?, o?){ o = o || {}; const def = TD[d.type] || {};
  oneColRow(box, d, ch, lv);
  if (!o.noFill) box.appendChild(CK.fill(d, ch, {defOp:def.defaults && def.defaults.fillOp, col:() => { const l = (d.levels || d.plv || []).find((x?) => x.on && x.r); return d.oneCol ? dc() : (l && l.col) || dc(); }}));
  if (o.reverse) box.appendChild(CK.check(t("Reverter"), d.rev, (v?) => { d.rev = v; ch(); }));
  if (o.prices) box.appendChild(CK.check(t("Preços"), d.lvPrice !== false, (v?) => { d.lvPrice = v; ch(); }));
  if (o.levels){ const cb = CK.check(t(o.levels === 2 ? "Legendas" : "Níveis"), d.lvLbl !== false, (v?) => { d.lvLbl = v; ch(); });
    const kids = []; if (o.pct) kids.push(CK.sel([["0", t("Valores")], ["1", t("Percentual")]], d.lvPct ? "1" : "0", (v?) => { d.lvPct = v === "1"; ch(); }));
    if (o.pos === 2) kids.push(CK.sel(HPOS.map(([v, l]) => [v, t(l)]), d.lh || o.lh || "left", (v?) => { d.lh = v; ch(); }), CK.sel(VPOS.map(([v, l]) => [v, t(l)]), d.lv || o.lvp || "middle", (v?) => { d.lv = v; ch(); }));
    box.appendChild(CK.row(null, cb, ...kids)); kids.forEach((k?) => CK.dep(cb, k)); }
  if (o.pos === 1) box.appendChild(CK.row(t("Legendas"), CK.sel(HPOS.map(([v, l]) => [v, t(l)]), d.lh || "left", (v?) => { d.lh = v; ch(); }), CK.sel(VPOS.map(([v, l]) => [v, t(l)]), d.lv || "middle", (v?) => { d.lv = v; ch(); })));
  if (o.font) box.appendChild(CK.row(t("Tamanho da fonte"), CK.sel([10, 11, 12, 14, 16, 20, 24].map((s?) => [s, s]), +d.fsize || 12, (v?) => { d.fsize = +v; ch(); })));
  if (o.checks) o.checks.forEach(([k, lab]) => box.appendChild(CK.check(t(lab), !!d[k], (v?) => { d[k] = v; ch(); })));
}
/* base comum (sem aba Texto, sem legenda de preços; todas as linhas com 2 px) */
const fibMix = (D?, ui?, more?) => Object.assign({noFillRow:true, noAxis:true, noTextBox:true, color:C_GRAY, defaults:{fillOp:.2}, levelsDef:D,
  cfgPrep(d?){ d.levels = JSON.parse(JSON.stringify(lvAll(d, D))); d.tl = tlOf(d); if (more && more.prep) more.prep(d); },
  cfgTop(box?, pn?, d?, ch?){ if (ui.tl) tlRow(box, d, ch); },
  cfgStyleEnd(box?, pn?, d?, ch?, dc?){ let lv; if (ui.noRows){ lv = CK.el("div"); box.appendChild(lv); ui.mid(lv, d, ch, dc); } else lv = lvRows(box, d, ch, dc, ui); fibOpts(box, d, ch, dc, lv, ui); }}, more || {});

/* ---------- retração e extensão (níveis horizontais) ---------- */
/* retração: 0 no 2º ponto, 1 no 1º; extensão: 0 no 3º ponto, 1 = 3º + (2º − 1º); "Reverter" inverte */
function hLevels(pn?, d?, D?){ const ext = d.type === "fibext"; if (ext && !d.p3) return [];
  const p0 = ext ? d.p3.p : d.p2.p, mv = ext ? d.p2.p - d.p1.p : d.p1.p - d.p2.p;
  return lvOn(d, D).map((l?) => { const pr = d.rev ? p0 + mv * (1 - l.r) : p0 + mv * l.r; return {l, pr, y:pn.series.priceToCoordinate(pr)}; }).filter((o?) => o.y != null); }
function hSpan(d?, P?, W?){ const [a, b, c] = P, u = d.type === "fibext" ? b : a, v = d.type === "fibext" ? c : b; return [d.extL ? 0 : Math.min(u.x, v.x), d.extR ? W : Math.max(u.x, v.x)]; }
function drawHFib(ctx?, pn?, d?, P?, W?){ const [a, b, c] = P, ext = d.type === "fibext"; if (!b) return;
  if (ext && !c){ connector(ctx, d, [a, b]); return; }
  const L = hLevels(pn, d, FIB_RET), [x1, x2] = hSpan(d, P, W);
  for (let i = 1; i < L.length; i++) lvFill(ctx, d, L[i].l, [{x:x1, y:L[i - 1].y}, {x:x2, y:L[i - 1].y}, {x:x2, y:L[i].y}, {x:x1, y:L[i].y}]);
  L.forEach((o?) => lvLine(ctx, d, o.l, [{x:x1, y:o.y}, {x:x2, y:o.y}]));
  connector(ctx, d, ext ? [a, b, c] : [a, b]);
  const lh = d.lh || "left", lv = d.lv || "middle";
  L.forEach((o?) => { const txt = lvLabel(pn, d, o.l, o.pr); if (!txt) return;
    if (lv === "middle"){ if (lh === "left") lvText(ctx, d, o.l, x1 - 5, o.y, "right", "middle", txt); else if (lh === "right") lvText(ctx, d, o.l, x2 + 5, o.y, "left", "middle", txt); else lvText(ctx, d, o.l, (x1 + x2) / 2, o.y - 3, "center", "bottom", txt); }
    else lvText(ctx, d, o.l, lh === "left" ? x1 + 3 : lh === "right" ? x2 - 3 : (x1 + x2) / 2, o.y + (lv === "top" ? -3 : 3), lh === "center" ? "center" : lh, lv === "top" ? "bottom" : "top", txt); }); }
function hitHFib(pn?, d?, P?, x?, y?, tol?, W?){ const [a, b, c] = P, ext = d.type === "fibext"; if (!b) return false;
  if (nearSeg(x, y, a, b, tol) || (ext && c && nearSeg(x, y, b, c, tol))) return true; if (ext && !c) return false;
  const [x1, x2] = hSpan(d, P, W); return x >= x1 - tol && x <= x2 + tol && hLevels(pn, d, FIB_RET).some((o?) => Math.abs(o.y - y) < tol); }
const hFibUI = {tl:true, cols:true, colorOnly:true, reverse:true, prices:true, levels:1, pct:true, pos:1, font:true};

/* ---------- canal de Fibonacci: p1–p2 é a linha 0; os níveis são paralelos a ela, deslocados na direção do 3º ponto ---------- */
function fibChanSegs(d, [a, b, c]: any){ const v = {x:c.x - a.x, y:c.y - a.y};
  return (k?) => { const p = {x:a.x + v.x * k, y:a.y + v.y * k}, q = {x:b.x + v.x * k, y:b.y + v.y * k}; return [d.extL ? beyond(q, p) : p, d.extR ? beyond(p, q) : q, p]; }; }

/* ---------- zonas de tempo ---------- */
/* zona de tempo: verticais em p1 + (p2 − p1) × F (sequência de Fibonacci), em barras */
function tzXs(pn?, d?, D?){ const l0 = pn.timeToLogical(d.p1.t), l1 = pn.timeToLogical(d.p2.t); if (l0 == null || l1 == null) return [];
  return lvOn(d, D).map((l?) => ({l, x:lgX(pn, l0 + (l1 - l0) * l.r)})).filter((o?) => o.x != null); }
/* tempo baseado em tendência: verticais em p3 + (p2 − p1) × nível, em barras */
function ttXs(pn?, d?, D?){ if (!d.p3) return []; const l0 = pn.timeToLogical(d.p1.t), l1 = pn.timeToLogical(d.p2.t), l2 = pn.timeToLogical(d.p3.t); if (l0 == null || l1 == null || l2 == null) return [];
  return lvOn(d, D).map((l?) => ({l, x:lgX(pn, l2 + (l1 - l0) * l.r)})).filter((o?) => o.x != null); }
function vLines(ctx?, pn?, d?, X?, H?, dh?, dvp?){ for (let i = 1; i < X.length; i++) lvFill(ctx, d, X[i].l, [{x:X[i - 1].x, y:0}, {x:X[i].x, y:0}, {x:X[i].x, y:H}, {x:X[i - 1].x, y:H}]);
  const lh = d.lh || dh, lv = d.lv || dvp;
  X.forEach((o?) => { lvLine(ctx, d, o.l, [{x:o.x, y:0}, {x:o.x, y:H}]);
    lvText(ctx, d, o.l, o.x + (lh === "left" ? -4 : lh === "right" ? 4 : 0), lv === "top" ? 6 : lv === "middle" ? H / 2 : H - 6, lh === "left" ? "right" : lh === "right" ? "left" : "center", lv === "top" ? "top" : lv === "middle" ? "middle" : "bottom", lvLabel(pn, d, o.l)); }); }
const vHit = (X?, x?, tol?) => X.some((o?) => Math.abs(o.x - x) < tol);

/* ---------- leque de resistência de velocidade ----------
   Origem no 1º ponto; o nível r fica a r do caminho do 2º ponto de volta ao 1º (0 no 2º ponto, 1 na origem), em preço e em tempo.
   Raios da origem por (x do 2º ponto, preço do nível) e por (tempo do nível, preço do 2º ponto). */
function speedFan(d?, a?, b?){ if (d.rev) [a, b] = [b, a];
  const P = lvOn(d, FIB_GRID, "plv").map((l?) => ({l, e:{x:b.x, y:b.y + (a.y - b.y) * l.r}})), T = lvOn(d, FIB_GRID, "tlv").map((l?) => ({l, e:{x:b.x + (a.x - b.x) * l.r, y:b.y}}));
  const ray = (e?) => Math.hypot(e.x - a.x, e.y - a.y) < .5 ? null : farPt(a, {x:e.x - a.x, y:e.y - a.y});
  return {a, b, P, T, ray}; }
/* espiral áurea: começa no 1º ponto, o raio cresce φ a cada quarto de volta e passa pelo 2º ponto; sentido horário (ou anti-horário) */
function spiralPts(a?, b?, ccw?){ const R = Math.hypot(b.x - a.x, b.y - a.y), th0 = Math.atan2(b.y - a.y, b.x - a.x), phi = (1 + Math.sqrt(5)) / 2, P = [a], s = ccw ? -1 : 1;
  if (R < 1) return P; for (let i = 0; i <= 420; i++){ const k = -2 + i / 420 * 3.5, r = R * Math.pow(phi, 4 * k), th = th0 + s * TAU * k; P.push({x:a.x + r * Math.cos(th), y:a.y + r * Math.sin(th)}); } return P; }

Object.assign(TD, {
  fib:{n:2, ext:"lr", lineLabel:"Linhas de nível", ...fibMix(FIB_RET, hFibUI), draw:drawHFib, hit:hitHFib},
  fibext:{n:3, ext:"lr", lineLabel:"Linhas de nível", ...fibMix(FIB_RET, hFibUI), draw:drawHFib, hit:hitHFib},
  fibchannel:{n:3, ext:"lr", lineLabel:"Linhas de nível", ...fibMix(FIB_RET, {cols:true, colorOnly:true, prices:true, levels:1, pct:true, font:true}),
    draw(ctx?, pn?, d?, P?){ const [a, b, c] = P; if (!b) return; if (!c){ stroke(ctx, [a, b]); return; }
      const seg = fibChanSegs(d, P), L = lvOn(d, FIB_RET); let prev = null;
      L.forEach((l?) => { const s = seg(l.r); if (prev) lvFill(ctx, d, l, [prev[0], prev[1], s[1], s[0]]); prev = s; });
      L.forEach((l?) => { const s = seg(l.r); lvLine(ctx, d, l, [s[0], s[1]]); const pr = pn.series.coordinateToPrice(s[2].y);
        lvText(ctx, d, l, s[2].x - 6, s[2].y, "right", "middle", lvLabel(pn, d, l, pr)); }); },
    hit(pn?, d?, P?, x?, y?, tol?){ const [a, b, c] = P; if (!b) return false; if (!c) return nearSeg(x, y, a, b, tol); const seg = fibChanSegs(d, P);
      return lvOn(d, FIB_RET).some((l?) => { const s = seg(l.r); return nearSeg(x, y, s[0], s[1], tol); }); }},
  fibtime:{n:2, noLine:true, ...fibMix(FIB_TZ, {levels:2, pos:2, lh:"right", lvp:"bottom"}, {color:C_BLU, defaults:{fillOp:.2, fillOn:false}}),
    draw(ctx, pn, d, [a, b]: any, W?, H?){ if (!b) return; vLines(ctx, pn, d, tzXs(pn, d, FIB_TZ), H, "right", "bottom"); connector(ctx, d, [a, b]); },
    hit(pn, d, [a, b]: any, x?, y?, tol?){ if (!b) return false; return nearSeg(x, y, a, b, tol) || vHit(tzXs(pn, d, FIB_TZ), x, tol); }},
  fibtrendtime:{n:3, noLine:true, ...fibMix(FIB_TT, {tl:true, levels:2, pos:2, lh:"right", lvp:"bottom"}),
    draw(ctx, pn, d, [a, b, c]: any, W?, H?){ if (!b) return; if (c) vLines(ctx, pn, d, ttXs(pn, d, FIB_TT), H, "right", "bottom"); connector(ctx, d, [a, b, c]); },
    hit(pn, d, [a, b, c]: any, x?, y?, tol?){ if (!b) return false; return nearSeg(x, y, a, b, tol) || (c && (nearSeg(x, y, b, c, tol) || vHit(ttXs(pn, d, FIB_TT), x, tol))); }},
  fibfan:{n:2, noLine:true, ...fibMix(FIB_GRID, {noRows:true, reverse:true,
      mid(box?, d?, ch?, dc?){ box.appendChild(CK.h(t("Níveis de preços"))); lvRows(box, d, ch, dc, {key:"plv", cols:true, colorOnly:true});
        box.appendChild(CK.check(t("Legendas à esquerda"), d.lbL !== false, (v?) => { d.lbL = v; ch(); })); box.appendChild(CK.check(t("Legendas à direita"), d.lbR !== false, (v?) => { d.lbR = v; ch(); }));
        box.appendChild(CK.h(t("Níveis de tempo"))); lvRows(box, d, ch, dc, {key:"tlv", cols:true, colorOnly:true});
        box.appendChild(CK.check(t("Legendas do topo"), d.lbT !== false, (v?) => { d.lbT = v; ch(); })); box.appendChild(CK.check(t("Legendas inferiores"), d.lbB !== false, (v?) => { d.lbB = v; ch(); }));
        const g = d.grid, cb = CK.check(t("Grade"), g.on, (v?) => { g.on = v; ch(); }), ln = CK.lvLine(g, () => C_BLU, 1, ch); box.appendChild(CK.row(null, cb, ln)); CK.dep(cb, ln); }},
      {color:C_BLU, prep(d?){ d.plv = JSON.parse(JSON.stringify(lvAll(d, FIB_GRID, "plv"))); d.tlv = JSON.parse(JSON.stringify(lvAll(d, FIB_GRID, "tlv"))); d.grid = {on:true, col:C_BLU, op:.35, w:1, ...(d.grid || {})}; delete d.levels; }}),
    draw(ctx, pn, d, [a0, b0]: any){ if (!b0) return; const F = speedFan(d, a0, b0), {a, b} = F, g = {on:true, col:C_BLU, op:.35, w:1, ...(d.grid || {})};
      [F.P, F.T].forEach((S?) => { for (let i = 1; i < S.length; i++){ const r0 = F.ray(S[i - 1].e), r1 = F.ray(S[i].e); if (r0 && r1) lvFill(ctx, d, S[i].l, [a, r0, r1]); } });
      if (g.on){ ctx.save(); ctx.strokeStyle = withOp(g.col, g.op ?? .35); ctx.lineWidth = g.w || 1; ctx.setLineDash(dashArr(g.dash)); F.P.forEach((o?) => stroke(ctx, [{x:a.x, y:o.e.y}, {x:b.x, y:o.e.y}])); F.T.forEach((o?) => stroke(ctx, [{x:o.e.x, y:a.y}, {x:o.e.x, y:b.y}])); ctx.restore(); }
      [...F.P, ...F.T].forEach((o?) => { const r = F.ray(o.e); if (r) lvLine(ctx, d, o.l, [a, r]); });
      const sx = b.x >= a.x ? 1 : -1;
      F.P.forEach((o?) => { const tx = lvLabel(pn, d, o.l); if (d.lbL !== false) lvText(ctx, d, o.l, a.x - 5 * sx, o.e.y, sx > 0 ? "right" : "left", "middle", tx); if (d.lbR !== false) lvText(ctx, d, o.l, b.x + 5 * sx, o.e.y, sx > 0 ? "left" : "right", "middle", tx); });
      F.T.forEach((o?) => { const tx = lvLabel(pn, d, o.l); if (d.lbT !== false) lvText(ctx, d, o.l, o.e.x, Math.min(a.y, b.y) - 4, "center", "bottom", tx); if (d.lbB !== false) lvText(ctx, d, o.l, o.e.x, Math.max(a.y, b.y) + 4, "center", "top", tx); }); },
    hit(pn, d, [a0, b0]: any, x?, y?, tol?){ if (!b0) return false; const F = speedFan(d, a0, b0); return [...F.P, ...F.T].some((o?) => { const r = F.ray(o.e); return r && nearSeg(x, y, F.a, r, tol); }); }},
  /* círculos: elipses centradas no meio de p1–p2, semi-eixos |dx|/2 × nível e |dy|/2 × nível */
  fibcircles:{n:2, noLine:true, ...fibMix(FIB_CIRC, {tl:true, levels:1, checks:[["lvPct", "Coeficientes como %"]]}),
    draw(ctx, pn, d, [a, b]: any){ if (!b) return; const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, hx = Math.abs(b.x - a.x) / 2, hy = Math.abs(b.y - a.y) / 2, L = lvOn(d, FIB_CIRC);
      const el = (r?, ccw?) => { const rx = Math.max(.5, hx * r), ry = Math.max(.5, hy * r); ctx.moveTo(cx + rx, cy); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU, !!ccw); ctx.closePath(); };
      let pr = 0; L.forEach((l?) => { if (fillOnOf(d)){ ctx.save(); ctx.beginPath(); el(l.r); if (pr) el(pr, true); ctx.fillStyle = withOp(lvCol(d, l), d.fillOp ?? .2); ctx.fill("evenodd"); ctx.restore(); } pr = l.r; });
      L.forEach((l?) => { ctx.save(); ctx.strokeStyle = withOp(lvCol(d, l), l.op ?? d.opacity); if (l.w) ctx.lineWidth = l.w; ctx.setLineDash(dashArr(l.dash)); ctx.beginPath(); el(l.r); ctx.stroke(); ctx.restore();
        lvText(ctx, d, l, cx, cy - hy * l.r - 2, "center", "bottom", lvLabel(pn, d, l)); });
      connector(ctx, d, [a, b]); },
    hit(pn, d, [a, b]: any, x?, y?, tol?){ if (!b) return false; const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, hx = Math.abs(b.x - a.x) / 2, hy = Math.abs(b.y - a.y) / 2;
      return nearSeg(x, y, a, b, tol) || lvOn(d, FIB_CIRC).some((l?) => ringHit(x, y, cx, cy, hx * l.r, hy * l.r, tol)); }},
  fibspiral:{n:2, color:C_SKY, noAxis:true, noTextBox:true,
    cfgStyle(box?, pn?, d?, ch?){ box.appendChild(CK.check(t("Anti-horário"), d.ccw, (v?) => { d.ccw = v; ch(); })); },
    draw(ctx, pn, d, [a, b]: any){ if (!b) return; stroke(ctx, [a, beyond(a, b)]); const P = spiralPts(a, b, d.ccw); if (P.length > 1) stroke(ctx, P); },
    hit(pn, d, [a, b]: any, x?, y?, tol?){ if (!b) return false; return nearSeg(x, y, a, beyond(a, b), tol) || polyHit(spiralPts(a, b, d.ccw), x, y, tol); }},
  /* arcos de velocidade: meias-voltas de raio nível × |p1p2| em volta do 1º ponto, abertas para o lado do 2º (ou círculos completos) */
  fibarcs:{n:2, noLine:true, ...fibMix(FIB_CIRC, {tl:true, levels:1, checks:[["full", "Círculos completos"]]}),
    draw(ctx, pn, d, [a, b]: any){ if (!b) return; const R = Math.hypot(b.x - a.x, b.y - a.y), up = b.y < a.y, s0 = d.full ? 0 : up ? Math.PI : 0, s1 = d.full ? TAU : up ? TAU : Math.PI, L = lvOn(d, FIB_CIRC);
      let pr = 0; L.forEach((l?) => { if (fillOnOf(d)){ ctx.save(); ctx.beginPath(); ctx.arc(a.x, a.y, R * l.r, s0, s1); if (d.full){ ctx.closePath(); if (pr){ ctx.moveTo(a.x + R * pr, a.y); ctx.arc(a.x, a.y, R * pr, 0, TAU, true); ctx.closePath(); } } else { ctx.arc(a.x, a.y, R * pr, s1, s0, true); ctx.closePath(); } ctx.fillStyle = withOp(lvCol(d, l), d.fillOp ?? .2); ctx.fill("evenodd"); ctx.restore(); } pr = l.r; });
      L.forEach((l?) => { ctx.save(); ctx.strokeStyle = withOp(lvCol(d, l), l.op ?? d.opacity); if (l.w) ctx.lineWidth = l.w; ctx.setLineDash(dashArr(l.dash)); ctx.beginPath(); ctx.arc(a.x, a.y, R * l.r, s0, s1); ctx.stroke(); ctx.restore();
        lvText(ctx, d, l, a.x, a.y + (up ? -R * l.r - 2 : R * l.r + 2), "center", up ? "bottom" : "top", lvLabel(pn, d, l)); });
      connector(ctx, d, [a, b]); },
    hit(pn, d, [a, b]: any, x?, y?, tol?){ if (!b) return false; const R = Math.hypot(b.x - a.x, b.y - a.y), r = Math.hypot(x - a.x, y - a.y), up = b.y < a.y;
      if (nearSeg(x, y, a, b, tol)) return true; if (!d.full && (up ? y > a.y + tol : y < a.y - tol)) return false; return lvOn(d, FIB_CIRC).some((l?) => Math.abs(r - R * l.r) < tol); }},
  /* cunha: vértice no 1º ponto, lados até o 2º e o 3º, arcos de raio nível × |p1p2| entre os lados; rótulos no meio de cada arco */
  fibwedge:{n:3, noLine:true, tlDash:"solid", ...fibMix(FIB_WEDGE, {tl:true, levels:1}),
    draw(ctx, pn, d, [a, b, c]: any){ if (!b) return; if (!c){ connector(ctx, d, [a, b]); return; } const R = Math.hypot(b.x - a.x, b.y - a.y), t0 = Math.atan2(b.y - a.y, b.x - a.x), dt = angDiff(t0, Math.atan2(c.y - a.y, c.x - a.x)), L = lvOn(d, FIB_WEDGE);
      let pr = 0;
      L.forEach((l?) => { if (fillOnOf(d)){ ctx.save(); ctx.beginPath(); ctx.arc(a.x, a.y, R * l.r, t0, t0 + dt, dt < 0); ctx.arc(a.x, a.y, R * pr, t0 + dt, t0, dt > 0); ctx.closePath(); ctx.fillStyle = withOp(lvCol(d, l), d.fillOp ?? .2); ctx.fill(); ctx.restore(); } pr = l.r; });
      const rm = L.length ? R * L[L.length - 1].r : R; connector(ctx, d, [{x:a.x + rm * Math.cos(t0), y:a.y + rm * Math.sin(t0)}, a, {x:a.x + rm * Math.cos(t0 + dt), y:a.y + rm * Math.sin(t0 + dt)}]);
      const tm = t0 + dt / 2;
      L.forEach((l?) => { ctx.save(); ctx.strokeStyle = withOp(lvCol(d, l), l.op ?? d.opacity); if (l.w) ctx.lineWidth = l.w; ctx.setLineDash(dashArr(l.dash)); ctx.beginPath(); ctx.arc(a.x, a.y, R * l.r, t0, t0 + dt, dt < 0); ctx.stroke(); ctx.restore();
        lvText(ctx, d, l, a.x + R * l.r * Math.cos(tm) - 5, a.y + R * l.r * Math.sin(tm), "right", "middle", lvLabel(pn, d, l)); }); },   // rótulo à esquerda do arco (sem cobrir a linha)
    /* as duas pontas (2º e 3º pontos) mudam o tamanho: a outra ponta acompanha o mesmo raio */
    norm(pn?, d?){ const a = pn.pt(d.p1), b = d.p2 && pn.pt(d.p2), c = d.p3 && pn.pt(d.p3); if (!a || !b || !c) return; const R = Math.hypot(b.x - a.x, b.y - a.y), g = Math.atan2(c.y - a.y, c.x - a.x), q = pn.fromXY(a.x + R * Math.cos(g), a.y + R * Math.sin(g)); if (q) d.p3 = q; },
    drag(pn?, d?, part?, p?, o?){ if (part !== "p3"){ d[part] = p; return; } d.p3 = p; const a = pn.pt(d.p1), b = pn.pt(d.p2), c = pn.pt(d.p3); if (!a || !b || !c) return;
      const R = Math.hypot(c.x - a.x, c.y - a.y), g = Math.atan2(b.y - a.y, b.x - a.x), q = pn.fromXY(a.x + R * Math.cos(g), a.y + R * Math.sin(g)); if (q) d.p2 = q; },
    hit(pn, d, [a, b, c]: any, x?, y?, tol?){ if (!b) return false; if (!c) return nearSeg(x, y, a, b, tol); const R = Math.hypot(b.x - a.x, b.y - a.y), t0 = Math.atan2(b.y - a.y, b.x - a.x), dt = angDiff(t0, Math.atan2(c.y - a.y, c.x - a.x));
      const L = lvOn(d, FIB_WEDGE), rm = L.length ? R * L[L.length - 1].r : R;
      if (nearSeg(x, y, a, {x:a.x + rm * Math.cos(t0), y:a.y + rm * Math.sin(t0)}, tol) || nearSeg(x, y, a, {x:a.x + rm * Math.cos(t0 + dt), y:a.y + rm * Math.sin(t0 + dt)}, tol)) return true;
      const r = Math.hypot(x - a.x, y - a.y), u = angDiff(t0, Math.atan2(y - a.y, x - a.x)); if (dt >= 0 ? (u < 0 || u > dt) : (u > 0 || u < dt)) return false;
      return L.some((l?) => Math.abs(r - R * l.r) < tol); }},
  /* leque de linhas: mediana do 1º ponto ao meio de 2–3 e raios por meio ± metade de (3 − 2) × nível */
  pitchfan:{n:3, lineLabel:"Mediana", ...fibMix(PFAN, {}, {color:C_RED}),
    draw(ctx, pn, d, [a, b, c]: any){ if (!b) return; if (!c){ stroke(ctx, [a, b]); return; } const m = lerpPt(b, c, .5), h = {x:(c.x - b.x) / 2, y:(c.y - b.y) / 2}, L = lvOn(d, PFAN);
      const ray = (k?) => farPt(a, {x:m.x + h.x * k - a.x, y:m.y + h.y * k - a.y});
      let pr = 0; L.forEach((l?) => { [1, -1].forEach((s?) => lvFill(ctx, d, l, [a, ray(pr * s), ray(l.r * s)])); pr = l.r; });
      L.forEach((l?) => [1, -1].forEach((s?) => lvLine(ctx, d, l, [a, ray(l.r * s)])));
      stroke(ctx, [a, ray(0)]); stroke(ctx, [b, c]); },
    hit(pn, d, [a, b, c]: any, x?, y?, tol?){ if (!b) return false; if (!c) return nearSeg(x, y, a, b, tol); const m = lerpPt(b, c, .5), h = {x:(c.x - b.x) / 2, y:(c.y - b.y) / 2};
      const ray = (k?) => farPt(a, {x:m.x + h.x * k - a.x, y:m.y + h.y * k - a.y});
      return nearSeg(x, y, b, c, tol) || nearSeg(x, y, a, ray(0), tol) || lvOn(d, PFAN).some((l?) => [1, -1].some((s?) => nearSeg(x, y, a, ray(l.r * s), tol))); }}
});

/* ---------- Gann ---------- */
/* caixa: níveis de preço (horizontais) e de tempo (verticais) no retângulo p1–p2, cada grupo com o seu fundo e as suas legendas */
function gboxGeom(d?, a?, b?){ if (d.rev) [a, b] = [b, a]; return {a, b, h:lvOn(d, FIB_GRID, "plv").map((l?) => ({l, y:a.y + (b.y - a.y) * l.r})), v:lvOn(d, FIB_GRID, "tlv").map((l?) => ({l, x:a.x + (b.x - a.x) * l.r}))}; }
/* quadrado: grade de 5 × 5 (níveis 0–5), leques x:y saindo do 1º ponto e arcos (raio em células) — tudo dentro do quadrado */
const gsqAll = (d?, k?, D?) => d[k] && d[k].length ? d[k] : D.map(([x, y, col, on]) => ({x, y, col, on:!!on}));
function clipRay(a?, v?, x0?, x1?, y0?, y1?){ let k = Infinity; if (v.x > 1e-9) k = Math.min(k, (x1 - a.x) / v.x); if (v.x < -1e-9) k = Math.min(k, (x0 - a.x) / v.x);
  if (v.y > 1e-9) k = Math.min(k, (y1 - a.y) / v.y); if (v.y < -1e-9) k = Math.min(k, (y0 - a.y) / v.y); return isFinite(k) ? {x:a.x + v.x * k, y:a.y + v.y * k} : a; }
function gsqGeom(d?, a?, b?){ if (d.rev) [a, b] = [b, a]; const cw = (b.x - a.x) / 5, chh = (b.y - a.y) / 5, x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  return {a, b, cw, chh, x0, x1, y0, y1, lv:lvOn(d, GSQ_LEVELS), fans:gsqAll(d, "fans", GSQ_FANS).filter((f?) => f.on).map((f?) => ({f, e:clipRay(a, {x:cw * f.x, y:chh * f.y}, x0, x1, y0, y1)})),
    arcs:gsqAll(d, "arcs", GSQ_ARCS).filter((f?) => f.on).map((f?) => ({f, r:Math.hypot(f.x, f.y)})).sort((p?, q?) => p.r - q.r)}; }
function drawGsq(ctx, pn, d, [a0, b0]: any){ if (!b0) return; const g = gsqGeom(d, a0, b0), a = g.a, b = g.b, oc = (c?) => d.oneCol ? (d.color || C_GRAY) : c;
  const sty = (o?) => { ctx.strokeStyle = withOp(oc(o.col), o.op ?? d.opacity); if (o.w) ctx.lineWidth = o.w; ctx.setLineDash(dashArr(o.dash)); };
  ctx.save(); ctx.beginPath(); ctx.rect(g.x0, g.y0, g.x1 - g.x0, g.y1 - g.y0); ctx.clip();
  const el = (r?, ccw?) => { const rx = Math.abs(g.cw) * r || .5, ry = Math.abs(g.chh) * r || .5; ctx.moveTo(a.x + rx, a.y); ctx.ellipse(a.x, a.y, rx, ry, 0, 0, TAU, !!ccw); ctx.closePath(); };
  if (fillOnOf(d)){ let pr = 0; g.arcs.forEach((o?) => { if (o.r - pr < 1e-6) return; ctx.beginPath(); el(o.r); if (pr) el(pr, true); ctx.fillStyle = withOp(oc(o.f.col), d.fillOp ?? .2); ctx.fill("evenodd"); pr = o.r; }); }
  g.arcs.forEach((o?) => { ctx.save(); sty(o.f); ctx.beginPath(); el(o.r); ctx.stroke(); ctx.restore(); });
  ctx.restore();
  g.lv.forEach((l?) => { ctx.save(); sty(l); stroke(ctx, [{x:a.x + g.cw * l.r, y:a.y}, {x:a.x + g.cw * l.r, y:b.y}]); stroke(ctx, [{x:a.x, y:a.y + g.chh * l.r}, {x:b.x, y:a.y + g.chh * l.r}]); ctx.restore(); });
  g.fans.forEach((o?) => { ctx.save(); sty(o.f); stroke(ctx, [a, o.e]); ctx.restore();
    if (d.lvLbl !== false){ ctx.save(); ctx.setLineDash([]); ctx.font = lvFont(d); ctx.fillStyle = oc(o.f.col); ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(o.f.x + "x" + o.f.y, o.e.x + 3, o.e.y); ctx.restore(); } }); }
function hitGsq(pn, d, [a0, b0]: any, x?, y?, tol?){ if (!b0) return false; const g = gsqGeom(d, a0, b0), a = g.a;
  if (x < g.x0 - tol || x > g.x1 + tol || y < g.y0 - tol || y > g.y1 + tol) return false;
  if (g.lv.some((l?) => Math.abs(x - (a.x + g.cw * l.r)) < tol || Math.abs(y - (a.y + g.chh * l.r)) < tol)) return true;
  return g.fans.some((o?) => nearSeg(x, y, a, o.e, tol)) || g.arcs.some((o?) => ringHit(x, y, a.x, a.y, Math.abs(g.cw) * o.r, Math.abs(g.chh) * o.r, tol)); }
const gsqCfg = {noLine:true, noFillRow:true, noAxis:true, noTextBox:true, color:C_GRAY, defaults:{fillOp:.2}, draw:drawGsq, hit:hitGsq,
  cfgPrep(d?){ d.levels = JSON.parse(JSON.stringify(lvAll(d, GSQ_LEVELS))); d.fans = JSON.parse(JSON.stringify(gsqAll(d, "fans", GSQ_FANS))); d.arcs = JSON.parse(JSON.stringify(gsqAll(d, "arcs", GSQ_ARCS))); },
  cfgStyleEnd(box?, pn?, d?, ch?, dc?){ const all = CK.el("div"); box.appendChild(all);
    all.appendChild(CK.h(t("Níveis"))); cfgLevelRows(all, d, d.levels, ch, dc, {cols:true, label:(l?) => String(l.r)});
    [["fans", "Leques"], ["arcs", "Arcos"]].forEach(([k, ti]) => { all.appendChild(CK.h(t(ti))); cfgLevelRows(all, d, d[k], ch, () => C_GRAY, {cols:true, label:(f?) => f.x + "x" + f.y}); });
    oneColRow(box, d, ch, all); box.appendChild(CK.fill(d, ch, {defOp:.2, col:() => d.oneCol ? dc() : C_ORG}));
    box.appendChild(CK.check(t("Reverter"), d.rev, (v?) => { d.rev = v; ch(); })); box.appendChild(CK.check(t("Legendas"), d.lvLbl !== false, (v?) => { d.lvLbl = v; ch(); })); }};
/* leque de Gann: nível < 1 passa por (p1.x + dx × nível, p2.y); > 1 por (p2.x, p1.y + dy ÷ nível) */
const gfanLbl = (r?) => r >= 1 ? Math.round(r) + "/1" : "1/" + Math.round(1 / r);
const gfanE = (a?, b?, r?) => r === 1 ? b : r < 1 ? {x:a.x + (b.x - a.x) * r, y:b.y} : {x:b.x, y:a.y + (b.y - a.y) / r};
Object.assign(TD, {
  gannbox:{n:2, noLine:true, ...fibMix(FIB_GRID, {noRows:true, noFill:true, reverse:true,
      mid(box?, d?, ch?, dc?){ const sec = (title?, key?, k1?, l1?, k2?, l2?, fk?) => { box.appendChild(CK.h(t(title))); lvRows(box, d, ch, dc, {key, cols:true, colorOnly:true});
          box.appendChild(CK.check(t(l1), d[k1] !== false, (v?) => { d[k1] = v; ch(); })); box.appendChild(CK.check(t(l2), d[k2] !== false, (v?) => { d[k2] = v; ch(); }));
          const o = d[fk], cb = CK.check(t("Fundo"), o.on, (v?) => { o.on = v; ch(); }), sl = CK.slider(() => (d[key].find((l?) => l.on && l.r) || {}).col || C_ORG, () => o.op, (v?) => { o.op = v; ch(); }); box.appendChild(CK.row(null, cb, sl)); CK.dep(cb, sl); };
        sec("Níveis de preços", "plv", "lbL", "Legendas à esquerda", "lbR", "Legendas à direita", "fp"); sec("Níveis de tempo", "tlv", "lbT", "Legendas do topo", "lbB", "Legendas inferiores", "ft");
        const g = d.ang, cb = CK.check(t("Ângulos"), g.on, (v?) => { g.on = v; ch(); }), cc = CK.color(() => [g.col, 1], (c?) => { g.col = c; ch(); }); box.appendChild(CK.row(null, cb, cc)); CK.dep(cb, cc); }},
      {prep(d?){ d.plv = JSON.parse(JSON.stringify(lvAll(d, FIB_GRID, "plv"))); d.tlv = JSON.parse(JSON.stringify(lvAll(d, FIB_GRID, "tlv"))); d.fp = {on:true, op:.2, ...(d.fp || {})}; d.ft = {on:true, op:.2, ...(d.ft || {})}; d.ang = {on:false, col:C_GRAY, ...(d.ang || {})}; delete d.levels; }}),
    draw(ctx, pn, d, [a0, b0]: any){ if (!b0) return; const G = gboxGeom(d, a0, b0), {a, b} = G, x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
      const fp = {on:true, op:.2, ...(d.fp || {})}, ft = {on:true, op:.2, ...(d.ft || {})}, ang = d.ang || {};
      if (fp.on) for (let i = 1; i < G.h.length; i++) fillQuad(ctx, [{x:x0, y:G.h[i - 1].y}, {x:x1, y:G.h[i - 1].y}, {x:x1, y:G.h[i].y}, {x:x0, y:G.h[i].y}], withOp(lvCol(d, G.h[i].l), fp.op));
      if (ft.on) for (let i = 1; i < G.v.length; i++) fillQuad(ctx, [{x:G.v[i - 1].x, y:y0}, {x:G.v[i].x, y:y0}, {x:G.v[i].x, y:y1}, {x:G.v[i - 1].x, y:y1}], withOp(lvCol(d, G.v[i].l), ft.op));
      G.h.forEach((o?) => { lvLine(ctx, d, o.l, [{x:x0, y:o.y}, {x:x1, y:o.y}]); const tx = lvLabel(pn, d, o.l); if (d.lbL !== false) lvText(ctx, d, o.l, x0 - 6, o.y, "right", "middle", tx); if (d.lbR !== false) lvText(ctx, d, o.l, x1 + 6, o.y, "left", "middle", tx); });
      G.v.forEach((o?) => { lvLine(ctx, d, o.l, [{x:o.x, y:y0}, {x:o.x, y:y1}]); const tx = lvLabel(pn, d, o.l); if (d.lbT !== false) lvText(ctx, d, o.l, o.x, y0 - 5, "center", "bottom", tx); if (d.lbB !== false) lvText(ctx, d, o.l, o.x, y1 + 5, "center", "top", tx); });
      if (ang.on){ ctx.save(); ctx.strokeStyle = ang.col || C_GRAY; ctx.lineWidth = 1; G.h.forEach((o?) => { if (o.l.r > 0 && o.l.r < 1) stroke(ctx, [a, {x:b.x, y:o.y}]); }); G.v.forEach((o?) => { if (o.l.r > 0 && o.l.r < 1) stroke(ctx, [a, {x:o.x, y:b.y}]); }); stroke(ctx, [a, b]); ctx.restore(); } },
    hit(pn, d, [a0, b0]: any, x?, y?, tol?){ if (!b0) return false; const G = gboxGeom(d, a0, b0), {a, b} = G, x0 = Math.min(a.x, b.x) - tol, x1 = Math.max(a.x, b.x) + tol, y0 = Math.min(a.y, b.y) - tol, y1 = Math.max(a.y, b.y) + tol;
      if (x < x0 || x > x1 || y < y0 || y > y1) return false; return G.h.some((o?) => Math.abs(o.y - y) < tol) || G.v.some((o?) => Math.abs(o.x - x) < tol); },
    handles(pn, d, [a, b]: any){ return b ? [["p1", a], ["p2", b], ["c1", {x:b.x, y:a.y}], ["c2", {x:a.x, y:b.y}]] : [["p1", a]]; },
    drag(pn?, d?, part?, p?){ if (part === "p1") d.p1 = p; else if (part === "p2") d.p2 = p; else if (part === "c1"){ d.p2 = {t:p.t, p:d.p2.p}; d.p1 = {t:d.p1.t, p:p.p}; } else if (part === "c2"){ d.p1 = {t:p.t, p:d.p1.p}; d.p2 = {t:d.p2.t, p:p.p}; } }},
  gannsquare:{n:2, ...gsqCfg},
  /* quadrado fixo: o 2º ponto só escolhe a direção; o lado é quadrado na tela (no momento em que é desenhado) */
  gannsqfixed:{n:2, ...gsqCfg, normLive:true,   // a prévia já mostra o quadrado (lados iguais)
    norm(pn?, d?){ const a = pn.pt(d.p1), b = pn.pt(d.p2); if (!a || !b) return; const s = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y), 20);
      const x = a.x + (b.x >= a.x ? s : -s), y = a.y + (b.y >= a.y ? s : -s), p = pn.series.coordinateToPrice(y), l = pn.chart.timeScale().coordinateToLogical(x);
      if (p != null && l != null) d.p2 = {t:pn.logicalToTime(l), p}; }},
  /* leque de Gann: o fundo de cada faixa usa a cor da linha mais distante da 1/1 */
  gannfan:{n:2, noLine:true, ...fibMix(GANN_FAN, {noRows:true, levels:2,
      mid(box?, d?, ch?, dc?){ cfgLevelRows(box, d, d.levels, ch, dc, {label:(l?) => gfanLbl(l.r)}); }}),
    draw(ctx, pn, d, [a, b]: any){ if (!b) return; const L = lvOn(d, GANN_FAN), R = L.map((l?) => ({l, e:gfanE(a, b, l.r)})), ray = (o?) => farPt(a, {x:o.e.x - a.x, y:o.e.y - a.y});
      for (let i = 1; i < R.length; i++){ const far = R[i].l.r > 1 ? R[i] : R[i - 1]; lvFill(ctx, d, far.l, [a, ray(R[i - 1]), ray(R[i])]); }
      R.forEach((o?) => { lvLine(ctx, d, o.l, [a, ray(o)]); const L2 = Math.hypot(o.e.x - a.x, o.e.y - a.y) || 1, k = Math.min(1, Math.max(.5, 60 / L2)), q = {x:a.x + (o.e.x - a.x) * k, y:a.y + (o.e.y - a.y) * k};
        lvText(ctx, d, o.l, q.x + 4, q.y - 3, "left", "bottom", lvLabel(pn, d, o.l, null, gfanLbl(o.l.r))); }); },
    hit(pn, d, [a, b]: any, x?, y?, tol?){ if (!b) return false; return lvOn(d, GANN_FAN).some((l?) => { const e = gfanE(a, b, l.r); return nearSeg(x, y, a, farPt(a, {x:e.x - a.x, y:e.y - a.y}), tol); }); }}
});

Object.assign(TOOL_NAMES, {fib:"Retração de Fibonacci", fibext:"Extensão de Fibonacci baseada em tendência", fibchannel:"Canal de Fibonacci", fibtime:"Zona de tempo de Fibonacci", fibtrendtime:"Tempo de Fibonacci baseado em tendência",
  fibfan:"Leque de resistência de velocidade de Fibonacci", fibcircles:"Círculos de Fibonacci", fibspiral:"Espiral de Fibonacci",
  fibarcs:"Arcos de resistência e velocidade de Fibonacci", fibwedge:"Cunha de Fibonacci", pitchfan:"Leque de linhas",
  gannbox:"Caixa de Gann", gannsqfixed:"Quadrado fixo de Gann", gannsquare:"Quadrado de Gann", gannfan:"Leque de Gann"});
Object.assign(TI, {
  fibchannel:'<svg viewBox="0 0 18 18"><path d="M2 9l14-6M2 13l14-6M2 17l14-6" /></svg>',
  fibtime:'<svg viewBox="0 0 18 18"><path d="M2 2v14M5 2v14M8 2v14M12 2v14M17 2v14"/></svg>',
  fibtrendtime:'<svg viewBox="0 0 18 18"><path d="M7 2v14M11 2v14M16 2v14"/><path d="M1 14l4-8 3 5" stroke-dasharray="2 2"/></svg>',
  fibfan:'<svg viewBox="0 0 18 18"><path d="M2 16L16 2M2 16L16 7M2 16L16 11M2 16L7 2M2 16L11 2"/></svg>',
  fibcircles:'<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="3"/><circle cx="9" cy="9" r="5.5"/><circle cx="9" cy="9" r="8"/></svg>',
  fibspiral:'<svg viewBox="0 0 18 18"><path d="M9 9a1.5 1.5 0 0 1 3 0 3 3 0 0 1-3 3 4.5 4.5 0 0 1-4.5-4.5A6 6 0 0 1 10.5 1.5 7.5 7.5 0 0 1 17 9"/></svg>',
  fibarcs:'<svg viewBox="0 0 18 18"><path d="M5 15a4 4 0 0 1 8 0M2 15a7 7 0 0 1 14 0"/><path d="M1 15h16"/></svg>',
  fibwedge:'<svg viewBox="0 0 18 18"><path d="M2 15L16 4M2 15h14"/><path d="M8 15a6 6 0 0 0-1-4M13 15a11 11 0 0 0-2-7"/></svg>',
  pitchfan:'<svg viewBox="0 0 18 18"><path d="M2 15L16 3M2 15L16 9M2 15L16 15"/><path d="M14 3v12" opacity=".6"/></svg>',
  gannbox:'<svg viewBox="0 0 18 18"><rect x="2" y="3" width="14" height="12"/><path d="M2 7h14M2 11h14M6 3v12M11 3v12"/></svg>',
  gannsqfixed:'<svg viewBox="0 0 18 18"><rect x="2" y="2" width="14" height="14"/><path d="M2 16L16 2M2 16L16 9M2 16L9 2"/></svg>',
  gannsquare:'<svg viewBox="0 0 18 18"><rect x="2" y="2" width="14" height="14"/><path d="M2 16L16 2"/><path d="M2 9a7 7 0 0 1 7 7" /></svg>',
  gannfan:'<svg viewBox="0 0 18 18"><path d="M2 16L16 2M2 16L16 6M2 16L16 11M2 16L6 2M2 16L11 2"/></svg>'
});
(function(){
  const g = TOOL_GROUPS.find((g?) => g[0] === "fibo"); if (!g) return;
  g[1] = "Gann e Fibonacci";
  g[2] = ["§Fibonacci", "fib", "fibext", "fibchannel", "fibtime", "fibtrendtime", "fibfan", "fibcircles", "fibspiral", "fibarcs", "fibwedge", "pitchfan",
    "§Gann", "gannbox", "gannsqfixed", "gannsquare", "gannfan"];
})();
