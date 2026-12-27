/* ======================================================================
   Desenhos — rodada 2: canais (tendência de regressão, topo/fundo plano, canal desconexo)
   e garfos (Pitchfork, Schiff, Schiff modificado, interno). Regras conferidas na ajuda do TradingView.
   ====================================================================== */

/* reta até a borda direita da área (raio a partir de p na direção dir) */
function rayRight(p?, dir?, W?){ if (dir.x <= 1e-9) return p; const k = (W - p.x) / dir.x; return {x:W, y:p.y + dir.y * k}; }
const lerpPt = (a?, b?, k?) => ({x:a.x + (b.x - a.x) * k, y:a.y + (b.y - a.y) * k});
function fillQuad(ctx?, P?, col?){ ctx.save(); ctx.beginPath(); P.forEach((p?, i?) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.restore(); }

const dashArr = (v?) => v === "dashed" ? [6, 4] : v === "dotted" ? [2, 3] : [];
/* reta por a–b, prolongada até a borda esquerda e/ou direita */
function extLine(a?, b?, W?, L?, R?){ let p = a, q = b; if (q.x < p.x) [p, q] = [q, p]; const dx = q.x - p.x; if (Math.abs(dx) < 1e-9) return [p, q];
  const k = (q.y - p.y) / dx; if (L && p.x > 0) p = {x:0, y:p.y - k * p.x}; if (R && q.x < W) q = {x:W, y:q.y + k * (W - q.x)}; return [p, q]; }
/* segmento com as pontas (seta aberta no início/fim, como no TradingView) */
function segEnds(ctx?, p?, q?, d?){ stroke(ctx, [p, q]); const s = 8 + (+d.width || 1) * 2;
  if (d.arrowStart) arrowHead(ctx, q, p, s); if (d.arrowEnd) arrowHead(ctx, p, q, s); }
/* rótulo de preço junto de um ponto (acima ou abaixo da linha) */
function priceTag(ctx?, pn?, d?, pt?, price?, above?, align?){ if (!pt || !d.plbl) return;
  const sz = +d.plSize || 12; ctx.save(); ctx.setLineDash([]); ctx.font = (d.plItal ? "italic " : "") + (d.plBold ? "bold " : "") + sz + "px -apple-system,Segoe UI,Roboto,sans-serif";
  ctx.fillStyle = d.plCol || d.color || (TD[d.type] || {}).color || "#2962ff"; ctx.textAlign = align || "center"; ctx.textBaseline = above ? "bottom" : "top";
  ctx.fillText(pn.series.priceFormatter().format(price), pt.x, pt.y + (above ? -5 : 5)); ctx.restore(); }

/* ---------- canal paralelo ----------
   p1–p2 é a borda (nível 0); p3 dá o deslocamento da paralela (nível 1, mesmo tempo de p2).
   Níveis −0,25…1,25 (0, 0,5 e 1 ligados), cada um com cor, espessura e estilo; fundo entre 0 e 1; estender à esquerda/direita. */
const CH_LEVELS = [[-.25, 0], [0, 1], [.25, 0], [.5, 1], [.75, 0], [1, 1], [1.25, 0]];
const chLevels = (d?) => d.levels && d.levels[0] && d.levels[0].v != null ? d.levels : CH_LEVELS.map(([v, on]) => ({v, on:!!on}));
const chW = (l?, d?) => l.w ?? (l.v === 0 || l.v === 1 ? (+d.width || 2) : 1);
const chDash = (l?) => l.dash || (l.v === .5 ? "dashed" : "solid");
function chSegs(d, [a, b, c]: any, W?){ const dy = c.y - (lineAt(a, b, c.x) ?? a.y); return (k?) => extLine({x:a.x, y:a.y + dy * k}, {x:b.x, y:b.y + dy * k}, W, d.extL, d.extR); }
/* linhas de nível: caixa + coeficiente + cor (ou cor/espessura/estilo); opts.cols = em duas colunas */
const cfgLevelRows = (box?, d?, list?, ch?, dc?, opts?) => { opts = opts || {}; const host = opts.cols ? CK.el("div", "dcols") : box; if (opts.cols) box.appendChild(host);
  list.forEach((l?) => {
    if (opts.dashOf && !l.dash) l.dash = opts.dashOf(l);
    if (opts.w && l.w == null) l.w = opts.w(l);
    const cb = CK.check(opts.label ? opts.label(l) : null, l.on, (v?) => { l.on = v; ch(); }); if (!opts.label) cb.classList.add("nolab");
    const n = opts.label ? null : CK.num(l.v ?? l.r, (v?) => { if (l.v != null) l.v = v; else l.r = v; ch(); }, "0.001", 72),
      ln = opts.colorOnly ? CK.color(() => [l.col || dc(), l.op ?? 1], (c?, op?) => { l.col = c; l.op = op; ch(); }, true) : CK.lvLine(l, dc, l.w ?? 2, ch, opts.lineOpts);
    host.appendChild(CK.row(null, cb, n, ln)); CK.dep(cb, n, ln); }); };
Object.assign(TD.channel, {
  color:"#2962ff", defaults:{width:2, fillOp:.2}, noDash:true, ext:"lr", sq:["mt", "mb"],
  draw(ctx?, pn?, d?, P?, W?){ const [a, b, c] = P; if (!b) return; if (!c){ stroke(ctx, [a, b]); return; }
    const seg = chSegs(d, P, W), col = d.color || "#2962ff";
    if (fillOnOf(d)){ const vs = chLevels(d).filter((l?) => l.on).map((l?) => l.v).concat([0, 1]), s0 = seg(Math.min(...vs)), s1 = seg(Math.max(...vs)); fillQuad(ctx, [s0[0], s0[1], s1[1], s1[0]], withOp(d.fill || col, d.fillOp ?? .2)); }
    chLevels(d).filter((l?) => l.on).forEach((l?) => { ctx.save(); ctx.strokeStyle = withOp(l.col || col, l.op ?? d.opacity); ctx.lineWidth = chW(l, d); ctx.setLineDash(dashArr(chDash(l))); stroke(ctx, seg(l.v)); ctx.restore(); }); },
  hit(pn?, d?, P?, x?, y?, tol?, W?){ const [a, b, c] = P; if (!b) return false; if (!c) return nearSeg(x, y, a, b, tol); const seg = chSegs(d, P, W);
    return chLevels(d).some((l?) => l.on && ((s?) => nearSeg(x, y, s[0], s[1], tol))(seg(l.v))); },
  cfgPrep(d?){ d.levels = JSON.parse(JSON.stringify(chLevels(d))); },
  cfgStyleEnd(box?, pn?, d?, ch?, dc?){ box.appendChild(CK.h(t("Níveis"))); cfgLevelRows(box, d, d.levels, ch, dc, {w:(l?) => chW(l, d), dashOf:chDash}); },
  coords(pn?, d?){ const off = () => d.p3 && d.p2 ? d.p3.p - d.p2.p : 0;
    return [{lab:t("Ponto {0}", 1), k:"p1", price:true, bar:true},
      {lab:t("Ponto {0}", 2), get:() => d.p2, set:(p?) => { const o = off(); d.p2 = p; d.p3 = {t:p.t, p:p.p + o}; }, price:true, bar:true},
      {lab:t("Deslocamento de preço"), off:true, offGet:off, offSet:(v?) => { d.p3 = {t:d.p2.t, p:d.p2.p + v}; }}].filter((r?) => r.off ? d.p3 : (r.k ? d[r.k] : d.p2)); }
});

/* ---------- tendência de regressão ----------
   p1/p2 marcam o início e o fim (só o tempo conta). Reta de mínimos quadrados sobre a fonte escolhida (fechamento por padrão);
   desvios superior/inferior em desvios-padrão dos resíduos (2 e −2, cada um pode ser desligado); R de Pearson embaixo. */
const REG_SRC = [["open", "Abertura"], ["high", "Máxima"], ["low", "Mínima"], ["close", "Fechamento"], ["volume", "Volume"], ["hl2", "(máx + mín)/2"], ["hlc3", "(máx + mín + fch)/3"], ["ohlc4", "(abr + máx + mín + fch)/4"], ["hlcc4", "(máx + mín + fch + fch)/4"]];
const regSrc = (b?, s?) => s === "open" ? b.open : s === "high" ? b.high : s === "low" ? b.low : s === "volume" ? (b.volume || 0) : s === "hl2" ? (b.high + b.low) / 2 :
  s === "hlc3" ? (b.high + b.low + b.close) / 3 : s === "ohlc4" ? (b.open + b.high + b.low + b.close) / 4 : s === "hlcc4" ? (b.high + b.low + 2 * b.close) / 4 : b.close;
/* Base (vermelha, 1 px tracejada), Superior e Inferior (azuis, 2 px): a opacidade de cada cor (30%) é o fundo da sua área.
   Área de baixo: cor da Base quando ela está ligada, senão a cor do Inferior; some com o Inferior desligado. Área de cima: cor do Superior.
   "Usar desvio" desligado: a linha encosta no topo (máxima) / fundo (mínima) mais distante da reta, em vez de N desvios-padrão. */
const RL_DEF = {base:{on:true, col:"#f23645", op:.3, w:1, dash:"dashed"}, up:{on:true, col:"#2962ff", op:.3, w:2, dash:"solid"}, dn:{on:true, col:"#2962ff", op:.3, w:2, dash:"solid"}};
const rlOf = (d?) => { const r = d.rl || {}; return {base:{...RL_DEF.base, ...r.base}, up:{...RL_DEF.up, ...r.up}, dn:{...RL_DEF.dn, ...r.dn}}; };
const regUp = (d?) => d.upDev ?? d.devUp ?? 2, regDn = (d?) => d.dnDev ?? (d.devDn != null ? -d.devDn : -2);
function regFit(pn?, d?){
  const B = pn.bars; if (!B || !B.length || !d.p1 || !d.p2) return null;
  const t0 = Math.min(d.p1.t, d.p2.t), t1 = Math.max(d.p1.t, d.p2.t), ys = [], ts = [], hs = [], ls = [], src = d.src || "close";
  for (const b of B){ if (b.time < t0) continue; if (b.time > t1) break; ys.push(regSrc(b, src)); ts.push(b.time); hs.push(b.high); ls.push(b.low); }
  const n = ys.length; if (n < 2) return null;
  let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++){ sx += i; sy += ys[i]; sxx += i * i; sxy += i * ys[i]; syy += ys[i] * ys[i]; }
  const den = n * sxx - sx * sx; if (Math.abs(den) < 1e-12) return null;
  const m = (n * sxy - sx * sy) / den, a = (sy - m * sx) / n;
  let ss = 0, mxU = 0, mxD = 0; for (let i = 0; i < n; i++){ const f = a + m * i, r = ys[i] - f; ss += r * r; mxU = Math.max(mxU, hs[i] - f); mxD = Math.min(mxD, ls[i] - f); }
  const vy = n * syy - sy * sy, r = vy > 1e-12 ? (n * sxy - sx * sy) / Math.sqrt(den * vy) : 0;
  return {a, m, n, sd:Math.sqrt(ss / (n - 1)), r, mxU, mxD, tA:ts[0], tB:ts[n - 1]};
}
function regLines(pn?, d?, W?){
  const f = regFit(pn, d); if (!f) return null;
  const y0 = f.a, y1 = f.a + f.m * (f.n - 1), P = (t?, p?) => pn.pt({t, p});
  const seg = (off?) => { const A = P(f.tA, y0 + off), B = P(f.tB, y1 + off); if (!A || !B) return null; return extLine(A, B, W, false, !!d.extR); };
  const ou = d.useUp !== false ? regUp(d) * f.sd : f.mxU, od = d.useDn !== false ? regDn(d) * f.sd : f.mxD;
  return {f, c:seg(0), u:ou ? seg(ou) : null, l:od ? seg(od) : null};
}
TD.regression = {n:2, color:"#2962ff", noDash:true, noLine:true, noFillRow:true, noTextBox:true, ext:"r", noAxis:true,
  draw(ctx, pn, d, [a, b]: any, W?){ if (!b) return;
    const R = regLines(pn, d, W); if (!R || !R.c){ stroke(ctx, [a, b]); return; }
    const L = rlOf(d), lowC = L.base.on ? L.base : L.dn;
    if (L.up.on && R.u) fillQuad(ctx, [R.c[0], R.c[1], R.u[1], R.u[0]], withOp(L.up.col, Math.min(.999, L.up.op ?? .3)));
    if (L.dn.on && R.l) fillQuad(ctx, [R.l[0], R.l[1], R.c[1], R.c[0]], withOp(lowC.col, Math.min(.999, lowC.op ?? .3)));
    const ln = (s?, o?, c?) => { if (!s || !o.on) return; ctx.save(); ctx.strokeStyle = c; ctx.lineWidth = o.w || 1; ctx.setLineDash(dashArr(o.dash)); stroke(ctx, s); ctx.restore(); };
    ln(R.u, L.up, L.up.col); ln(R.l, L.dn, L.dn.col); ln(R.c, L.base, L.base.col);
    if (d.pearson !== false){ const low = [R.l, R.c, R.u].filter(Boolean).sort((x?, y?) => y[0].y - x[0].y)[0]; ctx.save(); ctx.font = "12px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.fillStyle = L.dn.col; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(fmt(Math.abs(R.f.r), 4), low[0].x, low[0].y + 4); ctx.restore(); } },
  hit(pn, d, [a, b]: any, x?, y?, tol?, W?){ if (!b) return false; const R = regLines(pn, d, W); if (!R || !R.c) return nearSeg(x, y, a, b, tol);
    return [R.c, R.u, R.l].some((s?) => s && nearSeg(x, y, s[0], s[1], tol)); },
  handles(pn, d, [a, b]: any){ if (!b) return [["p1", a]]; const R = regLines(pn, d, 1e9); if (!R || !R.c) return [["p1", a], ["p2", b]];
    const f = R.f, A = pn.pt({t:f.tA, p:f.a}), B = pn.pt({t:f.tB, p:f.a + f.m * (f.n - 1)}); return [["p1", A || a], ["p2", B || b]]; },
  cfgPrep(d?){ d.rl = rlOf(d); if (d.upDev == null) d.upDev = regUp(d); if (d.dnDev == null) d.dnDev = regDn(d); delete d.devUp; delete d.devDn; },
  cfgTabs:[["Valores", (b?, pn?, d?, ch?) => TD.regression.cfgValues(b, pn, d, ch)]],
  cfgValues(box?, pn?, d?, ch?){
    const cu = CK.check(t("Usar desvio superior"), d.useUp !== false, (v?) => { d.useUp = v; ch(); }), nu = CK.num(regUp(d), (v?) => { d.upDev = v; ch(); }, "0.1", 90);
    const cd = CK.check(t("Usar desvio inferior"), d.useDn !== false, (v?) => { d.useDn = v; ch(); }), nd = CK.num(regDn(d), (v?) => { d.dnDev = v; ch(); }, "0.1", 90);
    /* valores separados das caixas: desmarcar "Usar desvio" não impede de mudar o número */
    box.append(CK.row(t("Desvio superior"), nu), CK.row(t("Desvio inferior"), nd), cu, cd, CK.row(t("Fonte"), CK.sel(REG_SRC.map(([v, l]) => [v, t(l)]), d.src || "close", (v?) => { d.src = v; ch(); }))); },
  cfgStyle(box?, pn?, d?, ch?){ const L = d.rl;
    [["base", "Base"], ["up", "Superior"], ["dn", "Inferior"]].forEach(([k, lab]) => { const o = L[k], cb = CK.check(t(lab), o.on, (v?) => { o.on = v; ch(); }),
      ln = CK.lvLine(o, () => o.col, o.w, ch); box.appendChild(CK.row(null, cb, ln)); CK.dep(cb, ln); });
    box.appendChild(CK.check(t("R de Pearson"), d.pearson !== false, (v?) => { d.pearson = v; ch(); })); },
  coords:(pn?, d?) => [{lab:t("Início"), k:"p1", bar:true}, {lab:t("Fim"), k:"p2", bar:true}].filter((r?) => d[r.k])};

/* ---------- topo/fundo plano e canal separado ---------- */
const flatPts = (pn, d, [a, b, c]: any) => c ? [a, b, {x:b.x, y:c.y}, {x:a.x, y:c.y}] : null;
function disjPts(pn, d, [a, b, c]: any){ if (!b || !c || !d.p3) return null;
  const B2 = pn.pt({t:d.p2.t, p:d.p3.p}), A2 = pn.pt({t:d.p1.t, p:d.p3.p + (d.p2.p - d.p1.p)}); return B2 && A2 ? [a, b, B2, A2] : null; }
/* duas bordas (a–b e A2–B2): fundo, pontas, estender e rótulos de preço */
function drawTwo(ctx?, pn?, d?, Q?, W?, prices?){ const [a, b, B2, A2] = Q, s1 = extLine(a, b, W, d.extL, d.extR), s2 = extLine(A2, B2, W, d.extL, d.extR);
  if (fillOnOf(d)) fillQuad(ctx, [s1[0], s1[1], s2[1], s2[0]], withOp(d.fill || d.color || TD[d.type].color, d.fillOp ?? .2));
  segEnds(ctx, s1[0], s1[1], d); segEnds(ctx, s2[0], s2[1], d);
  const up1 = (a.y + b.y) < (A2.y + B2.y);
  priceTag(ctx, pn, d, a, prices[0], up1, "center"); priceTag(ctx, pn, d, b, prices[1], up1, "center");
  priceTag(ctx, pn, d, A2, prices[3], !up1, "center"); priceTag(ctx, pn, d, B2, prices[2], !up1, "center"); }
const hitTwo = (Q?, W?, d?, x?, y?, tol?) => { const s1 = extLine(Q[0], Q[1], W, d.extL, d.extR), s2 = extLine(Q[3], Q[2], W, d.extL, d.extR); return nearSeg(x, y, s1[0], s1[1], tol) || nearSeg(x, y, s2[0], s2[1], tol); };
const twoCfg = {defaults:{width:2, fillOp:.2}, ends:true, priceLbl:true, ext:"lr", fill:true, noTextBox:true};
TD.flattop = {n:3, color:"#ff9800", ...twoCfg,
  draw(ctx?, pn?, d?, P?, W?){ const [a, b] = P; if (!b) return; const Q = flatPts(pn, d, P); if (!Q){ stroke(ctx, [a, b]); return; }
    drawTwo(ctx, pn, d, Q, W, [d.p1.p, d.p2.p, d.p3.p, d.p3.p]); },
  hit(pn?, d?, P?, x?, y?, tol?, W?){ const [a, b] = P; if (!b) return false; const Q = flatPts(pn, d, P); if (!Q) return nearSeg(x, y, a, b, tol); return hitTwo(Q, W, d, x, y, tol); },
  handles(pn?, d?, P?){ const [a, b] = P; if (!b) return [["p1", a]]; const Q = flatPts(pn, d, P); if (!Q) return [["p1", a], ["p2", b]]; return [["p1", a], ["p2", b], ["p3", Q[2]], ["p4", Q[3]]]; },
  drag(pn?, d?, part?, p?){ if (part === "p1") d.p1 = p; else if (part === "p2") d.p2 = p; else if (part === "p3" || part === "p4") d.p3 = {t:d.p2.t, p:p.p}; },
  coords:(pn?, d?) => [{lab:t("Ponto {0}", 1), k:"p1", price:true, bar:true}, {lab:t("Ponto {0}", 2), k:"p2", price:true, bar:true},
    {lab:t("Nível plano"), get:() => d.p3, set:(p?) => { d.p3 = {t:d.p2.t, p:p.p}; }, price:true}].filter((r?) => r.k ? d[r.k] : d.p3)};
TD.disjoint = {n:3, color:"#089981", ...twoCfg,
  draw(ctx?, pn?, d?, P?, W?){ const Q = disjPts(pn, d, P); if (!Q){ if (P[1]) stroke(ctx, [P[0], P[1]]); return; }
    drawTwo(ctx, pn, d, Q, W, [d.p1.p, d.p2.p, d.p3.p, d.p3.p + (d.p2.p - d.p1.p)]); },
  hit(pn?, d?, P?, x?, y?, tol?, W?){ const Q = disjPts(pn, d, P); if (!Q) return P[1] ? nearSeg(x, y, P[0], P[1], tol) : false; return hitTwo(Q, W, d, x, y, tol); },
  handles(pn?, d?, P?){ const Q = disjPts(pn, d, P); if (!Q) return [["p1", P[0]], ["p2", P[1]]].filter((h?) => h[1]); return [["p1", Q[0]], ["p2", Q[1]], ["p3", Q[2]], ["p4", Q[3]]]; },
  drag(pn?, d?, part?, p?){ if (part === "p1") d.p1 = p; else if (part === "p2") d.p2 = p; else if (part === "p3") d.p3 = {t:d.p2.t, p:p.p}; else if (part === "p4") d.p3 = {t:d.p2.t, p:p.p - (d.p2.p - d.p1.p)}; },
  coords:(pn?, d?) => [{lab:t("Ponto {0}", 1), k:"p1", price:true, bar:true}, {lab:t("Ponto {0}", 2), k:"p2", price:true, bar:true},
    {lab:t("Ponto {0}", 3), get:() => d.p3, set:(p?) => { d.p3 = {t:d.p2.t, p:p.p}; }, price:true}].filter((r?) => r.k ? d[r.k] : d.p3)};

/* ---------- garfos ----------
   Um tipo só ("Garfo") com o estilo escolhido em "Estilo": Original, Schiff, Schiff modificado e Interno.
   Original: mediana do ponto A ao meio de B–C. Schiff: linha A–B inteira; a mediana começa em (tempo de A, preço no meio de A–B).
   Schiff modificado: linha A–B inteira; a mediana começa no meio de A–B. Interno: linhas A–B e C–meio de A–B; sai do meio de B–C
   na direção (C − meio de A–B). Paralelas à mediana em ±nível × (C − B)/2 a partir do meio de B–C; fundo de cada faixa a 20% da cor do nível. */
const FORK_LEVELS = [[.25, "#ffb74d", 0], [.382, "#81c784", 0], [.5, "#089981", 1], [.618, "#089981", 0], [.75, "#00bcd4", 0], [1, "#2962ff", 1], [1.5, "#9c27b0", 0], [1.75, "#e91e63", 0], [2, "#f77c80", 0]];
const FORK_VARS = [["original", "Original"], ["schiff", "Schiff"], ["mschiff", "Schiff modificado"], ["insidefork", "Interno"]];
const forkVar = (d?) => d.variant || ({schiff:"schiff", mschiff:"mschiff", insidefork:"insidefork"})[d.type] || "original";
function forkGeom(type?, a?, b?, c?){
  const mid = lerpPt(b, c, .5), half = {x:(c.x - b.x) / 2, y:(c.y - b.y) / 2};
  let piv = a, dir;
  if (type === "schiff"){ piv = {x:a.x, y:(a.y + b.y) / 2}; dir = {x:mid.x - piv.x, y:mid.y - piv.y}; }
  else if (type === "mschiff"){ piv = lerpPt(a, b, .5); dir = {x:mid.x - piv.x, y:mid.y - piv.y}; }
  else if (type === "insidefork"){ const m01 = lerpPt(a, b, .5); piv = mid; dir = {x:c.x - m01.x, y:c.y - m01.y}; }
  else dir = {x:mid.x - a.x, y:mid.y - a.y};
  return Math.hypot(dir.x, dir.y) < 1e-6 ? null : {piv, dir, mid, half};
}
const forkAll = (d?) => d.levels && d.levels[0] && d.levels[0].r != null ? d.levels : FORK_LEVELS.map(([r, col, on]) => ({r, col, on:!!on}));
const forkLevels = (d?) => forkAll(d).filter((l?) => l.on).slice().sort((x?, y?) => x.r - y.r);
function rayLeft(p?, dir?){ if (dir.x <= 1e-9) return p; const k = p.x / dir.x; return {x:0, y:p.y - dir.y * k}; }
/* linhas de apoio (entre os pontos) de cada estilo */
function forkAux(v?, a?, b?, c?){ const m01 = lerpPt(a, b, .5);
  return v === "original" ? [[b, c]] : v === "insidefork" ? [[a, b], [c, m01], [b, c]] : [[a, b], [b, c]]; }
function drawFork(ctx, pn, d, [a, b, c]: any, W?){
  if (!b){ return; } if (!c){ stroke(ctx, [a, b]); return; }
  const v = forkVar(d), g = forkGeom(v, a, b, c); if (!g) return;
  const L = forkLevels(d), ext = (p?) => rayRight(p, g.dir, W), st = (p?) => d.extL ? rayLeft(p, g.dir) : p, col = d.color || "#f23645";
  const lc = (l?) => d.oneCol ? col : l.col;
  const at = (k?) => ({x:g.mid.x + g.half.x * k, y:g.mid.y + g.half.y * k});
  if (fillOnOf(d)){ let prev = 0; L.forEach((l?) => { [1, -1].forEach((s?) => { const p0 = at(prev * s), p1 = at(l.r * s); fillQuad(ctx, [st(p0), ext(p0), ext(p1), st(p1)], withOp(lc(l), d.fillOp ?? .2)); }); prev = l.r; }); }
  L.forEach((l?) => { ctx.save(); ctx.strokeStyle = withOp(lc(l), l.op ?? d.opacity); ctx.lineWidth = l.w || 2; ctx.setLineDash(dashArr(l.dash)); [1, -1].forEach((s?) => { const p = at(l.r * s); stroke(ctx, [st(p), ext(p)]); }); ctx.restore(); });
  stroke(ctx, [st(g.piv), ext(g.piv)]);   // mediana (cor do desenho)
  forkAux(v, a, b, c).forEach((sg?) => stroke(ctx, sg));
}
function hitFork(pn, d, [a, b, c]: any, x?, y?, tol?, W?){
  if (!b) return false; if (!c) return nearSeg(x, y, a, b, tol);
  const v = forkVar(d), g = forkGeom(v, a, b, c); if (!g) return false;
  const L = forkLevels(d), ext = (p?) => rayRight(p, g.dir, W), st = (p?) => d.extL ? rayLeft(p, g.dir) : p, at = (k?) => ({x:g.mid.x + g.half.x * k, y:g.mid.y + g.half.y * k});
  if (nearSeg(x, y, st(g.piv), ext(g.piv), tol) || forkAux(v, a, b, c).some((sg?) => nearSeg(x, y, sg[0], sg[1], tol))) return true;
  return L.some((l?) => [1, -1].some((s?) => { const p = at(l.r * s); return nearSeg(x, y, st(p), ext(p), tol); }));
}
const forkCfg = {n:3, color:"#f23645", noFillRow:true, noTextBox:true, lineLabel:"Mediana", defaults:{width:2, fillOp:.2}, draw:drawFork, hit:hitFork,
  cfgPrep(d?){ d.levels = JSON.parse(JSON.stringify(forkAll(d))); if (!d.variant) d.variant = forkVar(d); },
  cfgTop(box?, pn?, d?, ch?){ box.appendChild(CK.row(t("Estilo"), CK.sel(FORK_VARS.map(([v, l]) => [v, t(l)]), forkVar(d), (v?) => { d.variant = v; ch(); }))); },
  cfgStyleEnd(box?, pn?, d?, ch?, dc?){
    box.appendChild(CK.check(t("Estender linhas"), d.extL, (v?) => { d.extL = v; ch(); }));
    const lv = CK.el("div", "dlevg"); box.appendChild(lv);
    cfgLevelRows(lv, d, d.levels, ch, dc);
    oneColRow(box, d, ch, lv);
    box.appendChild(CK.fill(d, ch, {defOp:.2, col:() => (d.levels.find((l?) => l.on) || {}).col || dc()})); }};
/* "Usar uma cor": com a caixa marcada todas as linhas usam a cor do desenho */
function oneColRow(box?, d?, ch?, lv?){ const def = TD[d.type] || {};
  const paint = () => lv && lv.querySelectorAll(".cbtn,.cln").forEach((b?) => b.classList.toggle("dis", !!d.oneCol || !b.closest(".drow").querySelector("input[type=checkbox]").checked));
  const cb = CK.check(t("Usar uma cor"), d.oneCol, (v?) => { d.oneCol = v; paint(); ch(); }), cc = CK.color(() => [d.color || def.color || "#787b86", 1], (c?) => { d.color = c; ch(); });
  box.appendChild(CK.row(null, cb, cc)); CK.dep(cb, cc); paint(); if (lv) lv.addEventListener("change", () => setTimeout(paint, 0)); }
Object.assign(TD, {
  pitchfork:{...forkCfg, variant:"original"},
  schiff:{...forkCfg, asType:"pitchfork", variant:"schiff"},
  mschiff:{...forkCfg, asType:"pitchfork", variant:"mschiff"},
  insidefork:{...forkCfg, asType:"pitchfork", variant:"insidefork"}
});

Object.assign(TOOL_NAMES, {regression:"Tendência de regressão", flattop:"Topo/fundo plano", disjoint:"Canal separado",
  pitchfork:"Garfo", schiff:"Garfo de Schiff", mschiff:"Garfo de Schiff modificado", insidefork:"Garfo interno"});
Object.assign(TI, {
  regression:'<svg viewBox="0 0 18 18"><path d="M2 12L16 5"/><path d="M2 8l14-7M2 16l14-7" opacity=".6"/></svg>',
  flattop:'<svg viewBox="0 0 18 18"><path d="M2 4h14"/><path d="M2 15l14-7"/></svg>',
  disjoint:'<svg viewBox="0 0 18 18"><path d="M2 5l14 3"/><path d="M2 15l14-4"/></svg>',
  pitchfork:'<svg viewBox="0 0 18 18"><path d="M2 12l14-4M7 4l9 1M7 16l9-2"/><path d="M7 4v12"/></svg>',
  schiff:'<svg viewBox="0 0 18 18"><path d="M3 10l13-3M7 4l9 1M7 16l9-2"/><path d="M7 4v12"/></svg>',
  mschiff:'<svg viewBox="0 0 18 18"><path d="M5 9l11-2M7 4l9 1M7 16l9-2"/><path d="M7 4v12"/></svg>',
  insidefork:'<svg viewBox="0 0 18 18"><path d="M7 10l9-1M7 4l9 3M7 16l9-5"/><path d="M7 4v12"/></svg>'
});
/* canais e pitchforks entram no grupo "Linhas", em seções (como no TradingView) */
(function(){
  const li = TOOL_GROUPS.find((g?) => g[0] === "lines"), ch = TOOL_GROUPS.findIndex((g?) => g[0] === "chan");
  if (ch >= 0) TOOL_GROUPS.splice(ch, 1);
  li[2] = ["§Linhas"].concat(li[2], ["§Canais", "channel", "regression", "flattop", "disjoint", "§Garfos", "pitchfork", "schiff", "mschiff", "insidefork"]);
})();
