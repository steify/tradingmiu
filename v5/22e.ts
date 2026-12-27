/* ======================================================================
   Desenhos — rodada 4: padrões gráficos, ondas de Elliott e ciclos.
   Opções, cores e desenho no estilo do TradingView; geometria própria.
   Padrões: XABCD, Cifra, OCO (cabeça e ombros), ABCD, triângulo e três avanços — razões sempre por diferença de PREÇO.
   Elliott: impulso (1-2-3-4-5), correção (A-B-C), triângulo (A-B-C-D-E), combinação dupla (W-X-Y) e tripla (W-X-Y-X-Z), com grau.
   Ciclos: linhas cíclicas, ciclos de tempo e linha senoidal.
   ====================================================================== */
const PAT_FONT = (d?) => (d.lblI ? "italic " : "") + (d.lblB ? "bold " : "") + (+d.lblSize || 12) + "px -apple-system,Segoe UI,Roboto,sans-serif";
/* etiqueta em caixa (letra do ponto ou razão): fundo da cor da linha, texto na cor do rótulo */
function tagBox(ctx?, d?, x?, y?, txt?, col?){ ctx.save(); ctx.setLineDash([]); ctx.font = PAT_FONT(d); const w = ctx.measureText(txt).width + 10, h = (+d.lblSize || 12) + 8;
  ctx.fillStyle = col; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h / 2, w, h, 4); else ctx.rect(x - w / 2, y - h / 2, w, h); ctx.fill();
  ctx.fillStyle = d.lblCol || "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, x, y + .5); ctx.restore(); }
/* o ponto i é um topo (rótulo em cima) ou um fundo (rótulo embaixo)? */
function isPeak(Q?, i?){ const a = Q[i - 1], b = Q[i + 1], y = Q[i].y; if (a && b) return y <= (a.y + b.y) / 2; const o = a || b; return o ? y <= o.y : true; }
const ptTag = (ctx?, d?, Q?, i?, txt?, col?) => { const up = isPeak(Q, i), h = (+d.lblSize || 12) + 8; tagBox(ctx, d, Q[i].x, Q[i].y + (up ? -1 : 1) * (h / 2 + 7), txt, col); };
function dotted(ctx?, a?, b?){ ctx.save(); ctx.setLineDash([2, 4]); ctx.lineWidth = Math.max(1, ctx.lineWidth - .5); stroke(ctx, [a, b]); ctx.restore(); }
const ratio = (num?, den?) => Math.abs(den) < 1e-12 ? null : Math.abs(num / den);
const rTxt = (r?) => r == null ? "" : String(+r.toFixed(3)).replace(".", ",");
function ratioTag(ctx?, d?, a?, b?, r?, col?){ dotted(ctx, a, b); if (r != null) tagBox(ctx, d, (a.x + b.x) / 2, (a.y + b.y) / 2, rTxt(r), col); }
const patCol = (d?) => d.color || TD[d.type].color;
const patFill = (ctx?, d?, P?) => { if (fillOnOf(d)) fillQuad(ctx, P, withOp(d.fill || patCol(d), d.fillOp ?? .15)); };
/* janela: Rótulo (cor, tamanho, B, I), Borda (linha) e Fundo — como no TradingView */
const patCfg = {pts:true, noTextBox:true, noAxis:true, lineLabel:"Borda", defaults:{fillOp:.15},
  cfgTop(box?, pn?, d?, ch?){ const w = CK.el("span", "dfont");
    w.append(CK.color(() => [d.lblCol || "#ffffff", 1], (c?) => { d.lblCol = c; ch(); }), CK.sel([10, 11, 12, 14, 16, 20, 24].map((s?) => [s, s]), +d.lblSize || 12, (v?) => { d.lblSize = +v; ch(); }),
      CK.tog("<b>B</b>", d.lblB, (v?) => { d.lblB = v; ch(); }), CK.tog("<i>I</i>", d.lblI, (v?) => { d.lblI = v; ch(); })); box.appendChild(CK.row(t("Rótulo"), w)); },
  hit(pn?, d?, P?, x?, y?, tol?){ return nearPoly(x, y, P.filter(Boolean), tol); }};
const linesX = (a?, b?, c?, e?) => { const d1 = {x:b.x - a.x, y:b.y - a.y}, d2 = {x:e.x - c.x, y:e.y - c.y}, den = d1.x * d2.y - d1.y * d2.x; if (Math.abs(den) < 1e-9) return null;
  const k = ((c.x - a.x) * d2.y - (c.y - a.y) * d2.x) / den; return {x:a.x + d1.x * k, y:a.y + d1.y * k, k}; };
/* harmônicos de 5 pontos: X-A-B-C-D, fundo nos triângulos XAB e BCD, razões nas ligações pontilhadas */
function drawHarm(ctx?, pn?, d?, P?, names?, rat?){ const Q = P.filter(Boolean), col = patCol(d), p = d.pts.map((q?) => q.p); if (Q.length < 2) return;
  if (Q.length >= 3) patFill(ctx, d, [Q[0], Q[1], Q[2]]); if (Q.length >= 5) patFill(ctx, d, [Q[2], Q[3], Q[4]]);
  stroke(ctx, Q);
  const R = rat(p), link = [[0, 2], [1, 3], [2, 4], [0, 4]];
  link.forEach(([i, j], k?) => { if (Q[i] && Q[j] && Q.length > j) ratioTag(ctx, d, Q[i], Q[j], R[k], col); });
  Q.forEach((q?, i?) => ptTag(ctx, d, Q, i, names[i], col)); }
/* pescoço do OCO: reta pelos pontos 3 e 5, estendida até cruzar a 1ª e a última perna */
function neck(Q?){ const a = Q[2], b = Q[4]; if (!a || !b) return null; const L = Q[1] ? linesX(a, b, Q[0], Q[1]) : null, R = Q[6] ? linesX(a, b, Q[5], Q[6]) : null;
  const lp = L && L.x <= a.x && L.x >= Math.min(Q[0].x, Q[1].x) - 1 ? L : a, rp = R && R.x >= b.x && R.x <= Math.max(Q[5].x, Q[6].x) + 1 ? R : b; return [lp, rp]; }

Object.assign(TD, {
  xabcd:{n:5, color:"#2962ff", fill:true, ...patCfg,
    draw(ctx?, pn?, d?, P?){ drawHarm(ctx, pn, d, P, ["X", "A", "B", "C", "D"], (p?) => [ratio(p[2] - p[1], p[1] - p[0]), ratio(p[3] - p[2], p[2] - p[1]), ratio(p[4] - p[3], p[3] - p[2]), ratio(p[4] - p[1], p[1] - p[0])]); }},
  cypher:{n:5, color:"#2962ff", fill:true, ...patCfg,
    draw(ctx?, pn?, d?, P?){ drawHarm(ctx, pn, d, P, ["X", "A", "B", "C", "D"], (p?) => [ratio(p[2] - p[1], p[1] - p[0]), ratio(p[3] - p[0], p[1] - p[0]), ratio(p[4] - p[3], p[3] - p[2]), ratio(p[4] - p[3], p[3] - p[0])]); }},
  headshoulders:{n:7, color:"#089981", fill:true, ...patCfg,
    draw(ctx?, pn?, d?, P?){ const Q = P.filter(Boolean), col = patCol(d); if (Q.length < 2) return; const N = neck(Q);
      if (N){ if (Q[1]) patFill(ctx, d, [N[0], Q[1], Q[2]]); if (Q[3]) patFill(ctx, d, [Q[2], Q[3], Q[4]]); if (Q[5]) patFill(ctx, d, [Q[4], Q[5], N[1]]); }
      stroke(ctx, Q); if (N) dotted(ctx, N[0], N[1]);
      [[1, "Ombro esquerdo"], [3, "Cabeça"], [5, "Ombro direito"]].forEach(([i, nm]) => { if (Q[i]) ptTag(ctx, d, Q, i, t(nm), col); }); }},
  abcd:{n:4, color:"#089981", ...patCfg, defaults:{},
    draw(ctx?, pn?, d?, P?){ const Q = P.filter(Boolean), col = patCol(d), p = d.pts.map((q?) => q.p); if (Q.length < 2) return; stroke(ctx, Q);
      if (Q[2]) ratioTag(ctx, d, Q[0], Q[2], ratio(p[2] - p[1], p[1] - p[0]), col); if (Q[3]) ratioTag(ctx, d, Q[1], Q[3], ratio(p[3] - p[2], p[2] - p[1]), col);
      Q.forEach((q?, i?) => ptTag(ctx, d, Q, i, "ABCD"[i], col)); }},
  /* padrão de triângulo: retas por A–C e por B–D prolongadas até se cruzarem (vértice), com o fundo entre elas */
  tripat:{n:4, color:"#673ab7", fill:true, ...patCfg,
    draw(ctx?, pn?, d?, P?){ const Q = P.filter(Boolean), col = patCol(d), p = d.pts.map((q?) => q.p); if (Q.length < 2) return;
      if (Q.length >= 4){ const X = linesX(Q[0], Q[2], Q[1], Q[3]), top0 = {x:Q[0].x, y:lineAt(Q[1], Q[3], Q[0].x) ?? Q[1].y};
        const end = X && X.x > Math.max(Q[2].x, Q[3].x) ? X : null, e1 = end || beyond(Q[0], Q[2]), e2 = end || beyond(Q[1], Q[3]);
        if (end) patFill(ctx, d, [Q[0], top0, end]); dotted(ctx, Q[0], e1); dotted(ctx, top0, e2); }
      stroke(ctx, Q);
      if (Q[2]) tagBox(ctx, d, (Q[0].x + Q[2].x) / 2, (Q[0].y + Q[2].y) / 2, rTxt(ratio(p[2] - p[1], p[1] - p[0])), col);
      Q.forEach((q?, i?) => ptTag(ctx, d, Q, i, "ABCD"[i], col)); }},
  /* três avanços: razões de cada avanço sobre a correção anterior, nas ligações entre os topos */
  threedrives:{n:7, color:"#673ab7", ...patCfg, defaults:{},
    draw(ctx?, pn?, d?, P?){ const Q = P.filter(Boolean), col = patCol(d), p = d.pts.map((q?) => q.p); if (Q.length < 2) return; stroke(ctx, Q);
      if (Q[3]) ratioTag(ctx, d, Q[1], Q[3], ratio(p[3] - p[2], p[2] - p[1]), col); if (Q[5]) ratioTag(ctx, d, Q[3], Q[5], ratio(p[5] - p[4], p[4] - p[3]), col); }}
});

/* ---------- ondas de Elliott ---------- */
const EW_DEG: any[] = [["supermillennium", "Supermilênio", 0], ["millennium", "Milênio", 1], ["submillennium", "Submilênio", 2], ["grandsupercycle", "Grande superciclo", 3], ["supercycle", "Superciclo", 4], ["cycle", "Ciclo", 5],
  ["primary", "Primário", 0], ["intermediate", "Intermediário", 1], ["minor", "Menor", 2], ["minute", "Minuto", 6], ["minuette", "Minueto", 7], ["subminuette", "Subminueto", 8], ["micro", "Micro", 0], ["submicro", "Submicro", 1], ["minuscule", "Minúsculo", 2]];
const ROMAN = ["0", "I", "II", "III", "IV", "V"];
/* notação por grau: algarismos, romanos maiúsculos ou minúsculos; sem parênteses, com um ou com dois */
function ewLabel(deg?, s?){ const k = (EW_DEG.find((x?) => x[0] === deg) || EW_DEG[7])[2], num = /^\d$/.test(s), fam = Math.floor(k / 3), wrap = k % 3;
  let v = s; if (fam === 1) v = num ? ROMAN[+s] : s.toLowerCase(); else if (fam === 2) v = num ? ROMAN[+s].toLowerCase() : s.toLowerCase();
  return wrap === 0 ? "((" + v + "))" : wrap === 1 ? "(" + v + ")" : v; }
const ewCfg = (n?, names?, col?) => ({n, pts:true, color:col, noTextBox:true, noAxis:true, noLine:true, ewNames:names,
  cfgStyle(box?, pn?, d?, ch?, dc?){ box.appendChild(CK.row(t("Cor"), CK.color(() => [dc(), d.opacity ?? 1], (c?, op?) => { d.color = c; d.opacity = op; ch(); }, true)));
    const cb = CK.check(t("Onda"), d.wave !== false, (v?) => { d.wave = v; ch(); }), ln = CK.line(() => ({c:dc(), op:1, w:+d.width || 2, dash:d.dash}), (v?) => { if (v.c) d.color = v.c; if (v.w) d.width = v.w; if (v.dash) d.dash = v.dash; ch(); });
    box.appendChild(CK.row(null, cb, ln)); CK.dep(cb, ln);
    box.appendChild(CK.row(t("Grau"), CK.sel(EW_DEG.map(([v, l]) => [v, t(l)]), d.deg || "intermediate", (v?) => { d.deg = v; ch(); }))); },
  draw(ctx?, pn?, d?, P?){ const Q = P.filter(Boolean), c = d.color || col; if (!Q.length) return; if (d.wave !== false && Q.length > 1) stroke(ctx, Q);
    ctx.save(); ctx.setLineDash([]); ctx.font = "15px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.fillStyle = withOp(c, d.opacity ?? 1); ctx.textAlign = "center";
    Q.forEach((q?, i?) => { const up = isPeak(Q, i); ctx.textBaseline = up ? "bottom" : "top"; ctx.fillText(ewLabel(d.deg || "intermediate", names[i]), q.x, q.y + (up ? -8 : 8)); }); ctx.restore(); },
  hit(pn?, d?, P?, x?, y?, tol?){ const Q = P.filter(Boolean); return nearPoly(x, y, Q, tol) || Q.some((q?) => Math.hypot(q.x - x, q.y - y) < 14); }});
Object.assign(TD, {
  ewimpulse:ewCfg(6, ["0", "1", "2", "3", "4", "5"], "#3d85c6"),
  ewcorrection:ewCfg(4, ["0", "A", "B", "C"], "#3d85c6"),
  ewtriangle:ewCfg(6, ["0", "A", "B", "C", "D", "E"], "#ff9800"),
  ewdouble:ewCfg(4, ["0", "W", "X", "Y"], "#6aa84f"),
  ewtriple:ewCfg(6, ["0", "W", "X", "Y", "X", "Z"], "#6aa84f")
});

/* ---------- ciclos ---------- */
/* linhas cíclicas: verticais a cada (2º − 1º ponto), em barras, do 1º ponto em diante */
function cycXs(pn?, d?, W?){ const l0 = pn.timeToLogical(d.p1.t), l1 = pn.timeToLogical(d.p2.t); if (l0 == null || l1 == null) return []; const st = Math.abs(l1 - l0); if (st < 1e-6) return [];
  const X = []; for (let k = 0; k < 600; k++){ const x = lgX(pn, l0 + st * k); if (x == null) break; if (x > W + 2) break; if (x >= -2) X.push(x); } return X; }
/* ciclos de tempo: meias-voltas com diâmetro (2º − 1º ponto) sobre a linha do 1º ponto, repetidas para os dois lados */
function tcGeom(a?, b?, W?){ const dia = Math.abs(b.x - a.x); if (dia < 4) return null; const x0 = Math.min(a.x, b.x), k0 = Math.floor((0 - x0) / dia) - 1, k1 = Math.ceil((W - x0) / dia) + 1, C = [];
  for (let k = Math.max(k0, -400); k < Math.min(k1, 400); k++) C.push(x0 + dia * k + dia / 2); return {r:dia / 2, C, y:a.y}; }
/* senoide: o 1º ponto é um extremo e o 2º o extremo oposto seguinte (meio período e amplitude) */
function sinePts(a?, b?, W?){ const hp = b.x - a.x; if (Math.abs(hp) < 2) return []; const P = []; for (let x = -4; x <= W + 4; x += 3) P.push({x, y:a.y + (b.y - a.y) * (1 - Math.cos(Math.PI * (x - a.x) / hp)) / 2}); return P; }
Object.assign(TD, {
  cyclic:{n:2, color:"#80ccdb", noTextBox:true, noAxis:true, lineLabel:"Linhas",
    draw(ctx, pn, d, [a, b]: any, W?, H?){ if (!b) return; cycXs(pn, d, W).forEach((x?) => stroke(ctx, [{x, y:0}, {x, y:H}])); },
    hit(pn, d, [a, b]: any, x?, y?, tol?, W?){ if (!b) return false; return cycXs(pn, d, W).some((v?) => Math.abs(v - x) < tol); },
    coords:(pn?, d?) => [{lab:t("Ponto {0}", 1), k:"p1", bar:true}, {lab:t("Ponto {0}", 2), k:"p2", bar:true}].filter((r?) => d[r.k])},
  timecycles:{n:2, color:"#159980", fill:true, noTextBox:true, noAxis:true, defaults:{fill:"#6aa84f", fillOp:.5},
    norm(pn?, d?){ d.p2 = {t:d.p2.t, p:d.p1.p}; }, drag(pn?, d?, part?, p?){ if (part === "p1"){ d.p1 = p; d.p2 = {t:d.p2.t, p:p.p}; } else if (part === "p2"){ d.p2 = {t:p.t, p:d.p1.p}; } },
    draw(ctx, pn, d, [a, b]: any, W?){ if (!b) return; const G = tcGeom(a, {x:b.x, y:a.y}, W); if (!G) return;
      if (fillOnOf(d)){ ctx.fillStyle = withOp(d.fill || "#6aa84f", d.fillOp ?? .5); G.C.forEach((c?) => { ctx.beginPath(); ctx.arc(c, G.y, G.r, Math.PI, 0); ctx.closePath(); ctx.fill(); }); }
      G.C.forEach((c?) => { ctx.beginPath(); ctx.arc(c, G.y, G.r, Math.PI, 0); ctx.stroke(); }); },
    hit(pn, d, [a, b]: any, x?, y?, tol?, W?){ if (!b) return false; const G = tcGeom(a, {x:b.x, y:a.y}, W); if (!G || y > G.y + tol) return false; return G.C.some((c?) => Math.abs(Math.hypot(x - c, y - G.y) - G.r) < tol); },
    coords:(pn?, d?) => [{lab:t("Ponto {0}", 1), k:"p1", bar:true, price:true}, {lab:t("Ponto {0}", 2), k:"p2", bar:true}].filter((r?) => d[r.k])},
  sine:{n:2, color:"#159980", noTextBox:true, noAxis:true,
    draw(ctx, pn, d, [a, b]: any, W?){ if (!b) return; const P = sinePts(a, b, W); if (P.length > 1) stroke(ctx, P); },
    hit(pn, d, [a, b]: any, x?, y?, tol?, W?){ if (!b) return false; return polyHit(sinePts(a, b, W), x, y, tol); }}
});

Object.assign(TOOL_NAMES, {xabcd:"Padrão XABCD", cypher:"Padrão Cifra", headshoulders:"Cabeça e ombros (OCO)", abcd:"Padrão ABCD", tripat:"Padrão de triângulo", threedrives:"Padrão de três avanços",
  ewimpulse:"Onda de impulso de Elliott (1·2·3·4·5)", ewcorrection:"Onda de correção de Elliott (A·B·C)", ewtriangle:"Onda triângulo de Elliott (A·B·C·D·E)",
  ewdouble:"Onda de combinação dupla de Elliott (W·X·Y)", ewtriple:"Onda de combinação tripla de Elliott (W·X·Y·X·Z)",
  cyclic:"Linhas cíclicas", timecycles:"Ciclos de tempo", sine:"Linha senoidal"});
const EW_ICON = (a?, b?) => '<svg viewBox="0 0 18 18"><path d="M2 15l4-5 3 3 6-7"/><text x="3" y="6" font-size="6" stroke="none" fill="currentColor">' + a + '</text><text x="13" y="5" font-size="6" stroke="none" fill="currentColor">' + b + "</text></svg>";
Object.assign(TI, {
  xabcd:'<svg viewBox="0 0 18 18"><path d="M2 15L6 4l3 6 4-7 3 12"/><path d="M2 15l7-5M9 10l7 5" stroke-dasharray="1.5 2"/></svg>',
  cypher:'<svg viewBox="0 0 18 18"><path d="M2 15L6 5l3 5 4-8 3 13"/><path d="M2 15h14" stroke-dasharray="1.5 2"/></svg>',
  headshoulders:'<svg viewBox="0 0 18 18"><path d="M1 15l3-6 2 4 3-10 3 10 2-4 3 6"/><path d="M4 13h10" stroke-dasharray="1.5 2"/></svg>',
  abcd:'<svg viewBox="0 0 18 18"><path d="M2 15L7 5l4 6 5-8"/><path d="M2 15l9-4M7 5l9-2" stroke-dasharray="1.5 2"/></svg>',
  tripat:'<svg viewBox="0 0 18 18"><path d="M2 3l14 6L2 15z"/><path d="M4 13l3-8 3 6 2-4"/></svg>',
  threedrives:'<svg viewBox="0 0 18 18"><path d="M1 15l3-6 2 3 3-7 2 3 3-6 3 5"/></svg>',
  ewimpulse:EW_ICON("1", "5"), ewcorrection:EW_ICON("A", "C"), ewtriangle:EW_ICON("A", "E"), ewdouble:EW_ICON("W", "Y"), ewtriple:EW_ICON("W", "Z"),
  cyclic:'<svg viewBox="0 0 18 18"><path d="M3 2v14M7 2v14M11 2v14M15 2v14"/></svg>',
  timecycles:'<svg viewBox="0 0 18 18"><path d="M1 13a4 4 0 0 1 8 0a4 4 0 0 1 8 0"/><path d="M1 13h16"/></svg>',
  sine:'<svg viewBox="0 0 18 18"><path d="M1 9c2-8 5-8 8 0s6 8 8 0"/></svg>'
});
(function(){
  const k = TOOL_GROUPS.findIndex((g?) => g[0] === "fibo");
  TOOL_GROUPS.splice(k + 1, 0, ["pat", "Padrões", ["§Padrões gráficos", "xabcd", "cypher", "headshoulders", "abcd", "tripat", "threedrives",
    "§Ondas de Elliott", "ewimpulse", "ewcorrection", "ewtriangle", "ewdouble", "ewtriple", "§Ciclos", "cyclic", "timecycles", "sine"]]);
})();
