/* ======================================================================
   Desenhos — rodada 5: projeção e medição.
   Faixa de preço, faixa de datas, faixa de data e preço, previsão de posição, setor, projeção,
   VWAP ancorada, perfil de volume de faixa fixa, perfil de volume ancorado, padrão de barras e Ghost feed.
   Opções e padrões no estilo do TradingView: grupo "Previsão",
   "Baseadas em volume" e "Medidores"; janelas de configurações de cada uma. Geometria e código próprios.
   ====================================================================== */
const R5_FONT = (sz?) => (+sz || 12) + "px -apple-system,Segoe UI,Roboto,sans-serif";
/* linha com ponta de seta (medidores) */
function arrowLine(ctx?, x0?, y0?, x1?, y1?){ ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  const an = Math.atan2(y1 - y0, x1 - x0), s = 7 + (ctx.lineWidth || 1); ctx.beginPath(); ctx.moveTo(x1 - s * Math.cos(an - .45), y1 - s * Math.sin(an - .45)); ctx.lineTo(x1, y1);
  ctx.lineTo(x1 - s * Math.cos(an + .45), y1 - s * Math.sin(an + .45)); ctx.stroke(); }
/* caixa de rótulo com várias linhas, centrada em x, acima (dir = -1) ou abaixo (dir = 1) de y */
function infoBox(ctx?, d?, x?, y?, dir?, lines?, bg?, fg?){ ctx.save(); ctx.setLineDash([]); ctx.font = R5_FONT(d.lblSize); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const lh = (+d.lblSize || 12) + 7, w = Math.max(...lines.map((l?) => ctx.measureText(l).width)) + 20, h = lines.length * lh + 10;
  const cw = ctx.canvas.width / (window.devicePixelRatio || 1) || 1e4, bx = Math.max(2, Math.min(cw - w - 2, x - w / 2)), by = dir < 0 ? y - h - 8 : y + 8;
  ctx.fillStyle = bg; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 4); else ctx.rect(bx, by, w, h); ctx.fill();
  ctx.fillStyle = fg; lines.forEach((l?, i?) => ctx.fillText(l, bx + w / 2, by + 5 + lh / 2 + i * lh)); ctx.restore(); return {x:bx, y:by, w, h}; }
const r5Col = (d?) => d.color || TD[d.type].color;
const nBars = (pn?, d?) => { const a = pn.timeToLogical(d.p1.t), b = pn.timeToLogical(d.p2.t); return a == null || b == null ? 0 : Math.round(b - a); };
function volBetween(pn?, t0?, t1?){ const lo = Math.min(t0, t1), hi = Math.max(t0, t1); let v = 0; for (const b of pn.bars || []){ if (b.time < lo) continue; if (b.time > hi) break; v += b.volume || 0; } return v; }
const priceLine = (pn?, d?) => { const dd = pn.dec || 2, dp = d.p2.p - d.p1.p, pct = d.p1.p ? dp / d.p1.p * 100 : 0; return fmt(dp, dd) + " (" + fmt(pct, 2) + "%) " + fmt(Math.round(dp * 10 ** dd), 0); };
const timeLine = (pn?, d?) => t("{0} barras, {1}", nBars(pn, d), fmtDur(Math.abs(d.p2.t - d.p1.t)));
/* medidores (TradingView): Linha, Borda (só data e preço), Fundo, Estender (faixa de preço), INFO: Estatísticas (lista com caixas), Rótulo (cor + tamanho), Fundo do rótulo */
const RANGE_STATS = [["price", "Intervalo de preços"], ["pct", "Porcentagem de variação"], ["pips", "Variação em pips"], ["bars", "Intervalo de barras"], ["dt", "Intervalo de data/hora"], ["vol", "Volume"]];
const statsOf = (d?) => d.stats || TD[d.type].stats;
function rangeLines(pn?, d?){ const S = statsOf(d), dd = pn.dec || 2, dp = d.p2.p - d.p1.p, out = [];
  const pr = [S.includes("price") && fmt(dp, dd), S.includes("pct") && "(" + fmt(d.p1.p ? dp / d.p1.p * 100 : 0, 2) + "%)", S.includes("pips") && fmt(Math.round(dp * 10 ** dd), 0)].filter(Boolean).join(" ");
  const tm = [S.includes("bars") && t("{0} barras", nBars(pn, d)), S.includes("dt") && fmtDur(Math.abs(d.p2.t - d.p1.t))].filter(Boolean).join(", ");
  if (pr) out.push(pr); if (tm) out.push(tm); if (S.includes("vol")) out.push("Vol " + fmtVol(volBetween(pn, d.p1.t, d.p2.t))); return out; }
const rangeLbl = (ctx?, pn?, d?, x?, y?, dir?) => { const L = rangeLines(pn, d); if (L.length) infoBox(ctx, d, x, y, dir, L, d.lblBgOn === false ? "rgba(0,0,0,0)" : withOp(d.lblBg || "#363a45", d.lblBgOp ?? .9), d.lblCol || "#ffffff"); };
const rangeCfg = {n:2, noAxis:true, noDash:true, noFillRow:true, defaults:{width:2, fillOp:.2},
  cfgStyle(box?, pn?, d?, ch?, dc?){ const def = TD[d.type];
    if (def.border){ const cb = CK.check(t("Borda"), d.border, (v?) => { d.border = v; ch(); }), c = CK.color(() => [d.brdCol || dc(), 1], (col?) => { d.brdCol = col; ch(); }); box.appendChild(CK.row(null, cb, c)); CK.dep(cb, c); }
    const fb = CK.check(t("Fundo"), fillOnOf(d), (v?) => { d.fillOn = v; ch(); }), fc = CK.color(() => [d.fill || dc(), d.fillOp ?? .2], (c?, op?) => { d.fill = c; d.fillOp = op; ch(); }, true);
    box.appendChild(CK.row(null, fb, fc)); CK.dep(fb, fc);
    if (def.extH) box.appendChild(CK.row(t("Estender"), CK.check(t("à esquerda"), d.extL, (v?) => { d.extL = v; ch(); }), CK.check(t("à direita"), d.extR, (v?) => { d.extR = v; ch(); })));
    if (def.extV) box.appendChild(CK.row(t("Estender"), CK.check(t("para cima"), d.extU, (v?) => { d.extU = v; ch(); }), CK.check(t("para baixo"), d.extD, (v?) => { d.extD = v; ch(); })));
    box.appendChild(CK.h("Info"));
    const sv = statsOf(d).slice(); RANGE_STATS.forEach(([k, lab]) => box.appendChild(CK.check(t(lab), sv.includes(k), (v?) => { const i = sv.indexOf(k); if (v && i < 0) sv.push(k); if (!v && i >= 0) sv.splice(i, 1); d.stats = sv.slice(); ch(); })));
    box.appendChild(CK.row(t("Rótulo"), CK.color(() => [d.lblCol || "#ffffff", 1], (c?) => { d.lblCol = c; ch(); }), CK.sel([10, 11, 12, 14, 16, 20].map((s?) => [s, s]), +d.lblSize || 12, (v?) => { d.lblSize = +v; ch(); })));
    const lb = CK.check(t("Fundo do rótulo"), d.lblBgOn !== false, (v?) => { d.lblBgOn = v; ch(); }), lc = CK.color(() => [d.lblBg || "#363a45", d.lblBgOp ?? .9], (c?, op?) => { d.lblBg = c; d.lblBgOp = op; ch(); }, true);
    box.appendChild(CK.row(null, lb, lc)); CK.dep(lb, lc); }};
const fillR = (ctx?, d?, x?, y?, w?, h?) => { if (fillOnOf(d)){ ctx.fillStyle = withOp(d.fill || r5Col(d), d.fillOp ?? .2); ctx.fillRect(x, y, w, h); } };

/* ---------- faixas ---------- */
Object.assign(TD, {
  pricerange:{...rangeCfg, color:"#2962ff", extH:true, stats:["price", "pct", "pips"],
    draw(ctx, pn, d, [a, b]: any, W?){ if (!b) return; const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x);
      const fx1 = d.extL ? 0 : x1, fx2 = d.extR ? W : x2; fillR(ctx, d, fx1, Math.min(a.y, b.y), fx2 - fx1, Math.abs(b.y - a.y));   // fundo também na parte estendida
      [a.y, b.y].forEach((y?) => stroke(ctx, [{x:fx1, y}, {x:fx2, y}]));
      if (Math.abs(a.y - b.y) > 8) arrowLine(ctx, (x1 + x2) / 2, a.y, (x1 + x2) / 2, b.y);
      rangeLbl(ctx, pn, d, (x1 + x2) / 2, b.y, b.y < a.y ? -1 : 1); },
    hit(pn, d, [a, b]: any, x?, y?, tol?, W?){ if (!b) return false; const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x);
      return [a.y, b.y].some((yy?) => nearSeg(x, y, {x:d.extL ? 0 : x1, y:yy}, {x:d.extR ? W : x2, y:yy}, tol)) || nearSeg(x, y, {x:(x1 + x2) / 2, y:a.y}, {x:(x1 + x2) / 2, y:b.y}, tol); }},
  daterange:{...rangeCfg, color:"#2962ff", extV:true, stats:["bars", "dt", "vol"],
    draw(ctx, pn, d, [a, b]: any, W?, H?){ if (!b) return; const y1 = d.extU ? 0 : Math.min(a.y, b.y), y2 = d.extD ? H : Math.max(a.y, b.y);   // Estender para cima/baixo (fundo junto)
      fillR(ctx, d, Math.min(a.x, b.x), y1, Math.abs(b.x - a.x), y2 - y1);
      stroke(ctx, [{x:a.x, y:y1}, {x:a.x, y:y2}]); stroke(ctx, [{x:b.x, y:y1}, {x:b.x, y:y2}]);
      if (Math.abs(a.x - b.x) > 8) arrowLine(ctx, a.x, (y1 + y2) / 2, b.x, (y1 + y2) / 2);
      rangeLbl(ctx, pn, d, (a.x + b.x) / 2, Math.max(a.y, b.y), 1); },
    hit(pn, d, [a, b]: any, x?, y?, tol?, W?){ if (!b) return false; const H = pn.body ? pn.body.clientHeight : 2000, y1 = d.extU ? 0 : Math.min(a.y, b.y), y2 = d.extD ? H : Math.max(a.y, b.y);
      return nearSeg(x, y, {x:a.x, y:y1}, {x:a.x, y:y2}, tol) || nearSeg(x, y, {x:b.x, y:y1}, {x:b.x, y:y2}, tol) || nearSeg(x, y, {x:a.x, y:(y1 + y2) / 2}, {x:b.x, y:(y1 + y2) / 2}, tol); }},
  datepricerange:{...rangeCfg, color:"#2962ff", border:true, stats:["price", "pct", "pips", "bars", "dt", "vol"],
    draw(ctx, pn, d, [a, b]: any){ if (!b) return; const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
      fillR(ctx, d, x1, y1, x2 - x1, y2 - y1);
      if (d.border){ ctx.save(); ctx.strokeStyle = d.brdCol || r5Col(d); ctx.strokeRect(x1, y1, x2 - x1, y2 - y1); ctx.restore(); }
      if (Math.abs(a.y - b.y) > 8) arrowLine(ctx, (x1 + x2) / 2, a.y, (x1 + x2) / 2, b.y);
      if (Math.abs(a.x - b.x) > 8) arrowLine(ctx, a.x, (y1 + y2) / 2, b.x, (y1 + y2) / 2);
      rangeLbl(ctx, pn, d, (x1 + x2) / 2, b.y < a.y ? y1 : y2, b.y < a.y ? -1 : 1); },
    hit(pn, d, [a, b]: any, x?, y?, tol?){ if (!b) return false; const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
      return nearSeg(x, y, {x:(x1 + x2) / 2, y:a.y}, {x:(x1 + x2) / 2, y:b.y}, tol) || nearSeg(x, y, {x:a.x, y:(y1 + y2) / 2}, {x:b.x, y:(y1 + y2) / 2}, tol) ||
        (d.border && [[x1, y1, x2, y1], [x2, y1, x2, y2], [x2, y2, x1, y2], [x1, y2, x1, y1]].some(([p, q, r, s2]) => nearSeg(x, y, {x:p, y:q}, {x:r, y:s2}, tol))); }}
});
TD.pricerange.lineLabel = TD.daterange.lineLabel = TD.datepricerange.lineLabel = "Linha";

/* ---------- previsão de posição ----------
   Ponto 1 = origem (preço e hora), ponto 2 = alvo (preço e hora). Depois da origem, se alguma vela até a hora do alvo
   tocar o preço do alvo, vira "Sucesso"; se a hora do alvo passar sem tocar, vira "Falha". */
function forecastState(pn?, d?){ const up = d.p2.p >= d.p1.p, B = pn.bars || [], t0 = d.p1.t, t1 = d.p2.t; let last = 0;
  for (const b of B){ if (b.time <= t0) continue; if (b.time > t1) break; last = b.time; if (up ? b.high >= d.p2.p : b.low <= d.p2.p) return {s:1, t:b.time}; }
  const end = B.length ? B[B.length - 1].time : 0; return end >= t1 ? {s:-1} : {s:0}; }
/* linha curva da origem ao alvo (como no TradingView: arco que sai na horizontal e chega ao alvo) */
const fcCurve = (a?, b?) => ({x:a.x + (b.x - a.x) * .6, y:a.y});
function fcBox(ctx?, x?, y?, dir?, lines?, bg?, fg?, brd?){ ctx.save(); ctx.setLineDash([]); ctx.font = R5_FONT(11); ctx.textAlign = "left"; ctx.textBaseline = "middle";
  const w = Math.max(...lines.map((l?) => ctx.measureText(l).width)) + 12, h = lines.length * 14 + 6, bx = x - 6, by = dir < 0 ? y - h - 8 : y + 8;
  ctx.fillStyle = bg; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 3); else ctx.rect(bx, by, w, h); ctx.fill(); if (brd){ ctx.strokeStyle = brd; ctx.lineWidth = 1; ctx.stroke(); }
  ctx.fillStyle = fg; lines.forEach((l?, i?) => { ctx.font = R5_FONT(i ? 10 : 12); ctx.fillText(l, bx + 6, by + 10 + i * 14); }); ctx.restore(); return {x:bx, y:by, w, h}; }
const fdt = (tm?) => { const dt = new Date(tm * 1000), z = (n?) => String(n).padStart(2, "0"); return dt.getFullYear() + "-" + z(dt.getMonth() + 1) + "-" + z(dt.getDate()) + " " + z(dt.getHours()) + ":" + z(dt.getMinutes()); };
TD.forecast = {n:2, color:"#2962ff", noAxis:true, noDash:true, noFillRow:true, noTextBox:true, defaults:{width:2},
  draw(ctx, pn, d, [a, b]: any){ if (!b) return; const c = fcCurve(a, b); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(c.x, c.y, b.x, b.y); ctx.stroke();
    const dd = pn.dec || 2, up = d.p2.p >= d.p1.p, dp = d.p2.p - d.p1.p, pct = d.p1.p ? dp / d.p1.p * 100 : 0;
    ctx.save(); ctx.fillStyle = "#131722"; ctx.strokeStyle = r5Col(d); ctx.lineWidth = 1.5; [a, b].forEach((p?) => { ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, 7); ctx.fill(); ctx.stroke(); }); ctx.restore();
    fcBox(ctx, a.x, a.y, up ? 1 : -1, [fmt(d.p1.p, dd), fdt(d.p1.t)], d.srcBg || "#2962ff", d.srcCol || "#ffffff", d.srcBrd || "#2962ff");
    const tb = fcBox(ctx, b.x, b.y, up ? -1 : 1, [(dp >= 0 ? "" : "") + fmt(dp, dd) + " (" + fmt(pct, 2) + "%) " + t("em") + " " + fmtDur(Math.abs(d.p2.t - d.p1.t)), fmt(d.p2.p, dd) + " @ " + fdt(d.p2.t)],
      d.tgtBg || "#2962ff", d.tgtCol || "#ffffff", d.tgtBrd || "#2962ff");
    const st = forecastState(pn, d); if (st.s){ const ok = st.s > 0, h = 16, y = up ? tb.y - h - 2 : tb.y + tb.h + 2;
      ctx.save(); ctx.fillStyle = ok ? (d.okBg || "#4caf50") : (d.badBg || "#f23645"); ctx.fillRect(tb.x, y, Math.max(tb.w, 110), h);
      ctx.fillStyle = ok ? (d.okCol || "#ffffff") : (d.badCol || "#ffffff"); ctx.font = "bold 11px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText((ok ? "✓ " : "✗ ") + t(ok ? "SUCESSO" : "FALHA"), tb.x + Math.max(tb.w, 110) / 2, y + h / 2 + .5); ctx.restore(); } },
  hit(pn, d, [a, b]: any, x?, y?, tol?){ if (!b) return false; const c = fcCurve(a, b); let prev = a;
    for (let i = 1; i <= 24; i++){ const k = i / 24, q = {x:(1 - k) ** 2 * a.x + 2 * (1 - k) * k * c.x + k * k * b.x, y:(1 - k) ** 2 * a.y + 2 * (1 - k) * k * c.y + k * k * b.y}; if (nearSeg(x, y, prev, q, tol)) return true; prev = q; } return false; },
  cfgStyleEnd(box?, pn?, d?, ch?){ [["Texto da origem", "srcCol", "#ffffff"], ["Fundo da origem", "srcBg", "#2962ff"], ["Borda da origem", "srcBrd", "#2962ff"], ["Texto do alvo", "tgtCol", "#ffffff"], ["Fundo do alvo", "tgtBg", "#2962ff"],
    ["Borda do alvo", "tgtBrd", "#2962ff"], ["Texto de sucesso", "okCol", "#ffffff"], ["Fundo de sucesso", "okBg", "#4caf50"], ["Texto de falha", "badCol", "#ffffff"], ["Fundo de falha", "badBg", "#f23645"]].forEach(([lab, k, def]) =>
    box.appendChild(CK.row(t(lab), CK.color(() => [d[k] || def, 1], (c?) => { d[k] = c; ch(); })))); }};
const fmtDateTime = (tm?) => { const dt = new Date(tm * 1000); return dt.toLocaleDateString(typeof LOCALE !== "undefined" ? LOCALE : undefined, {day:"2-digit", month:"short"}) + " " + dt.toLocaleTimeString(typeof LOCALE !== "undefined" ? LOCALE : undefined, {hour:"2-digit", minute:"2-digit"}); };

/* ---------- setor e projeção ---------- */
function sectorPath(ctx?, a?, b?, c?){ const R = Math.hypot(b.x - a.x, b.y - a.y), t0 = Math.atan2(b.y - a.y, b.x - a.x), dt = angDiff(t0, Math.atan2(c.y - a.y, c.x - a.x));
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.arc(a.x, a.y, R, t0, t0 + dt, dt < 0); ctx.closePath(); return {R, t0, dt}; }
function sectorHit(a?, b?, c?, x?, y?, tol?){ const R = Math.hypot(b.x - a.x, b.y - a.y), t0 = Math.atan2(b.y - a.y, b.x - a.x), dt = angDiff(t0, Math.atan2(c.y - a.y, c.x - a.x));
  const e = {x:a.x + R * Math.cos(t0 + dt), y:a.y + R * Math.sin(t0 + dt)}; if (nearSeg(x, y, a, b, tol) || nearSeg(x, y, a, e, tol)) return true;
  const u = angDiff(t0, Math.atan2(y - a.y, x - a.x)); return (dt >= 0 ? u >= 0 && u <= dt : u <= 0 && u >= dt) && Math.abs(Math.hypot(x - a.x, y - a.y) - R) < tol; }
TD.sector = {n:3, color:"#9598a1", noAxis:true, noDash:true, noFillRow:true, noTextBox:true, lineLabel:"Borda", defaults:{width:2}, coords:() => [],
  draw(ctx, pn, d, [a, b, c]: any){ if (!b) return; if (!c){ stroke(ctx, [a, b]); return; } const g = sectorPath(ctx, a, b, c);
    if (d.fillOn !== false){ const e = {x:a.x + g.R * Math.cos(g.t0 + g.dt), y:a.y + g.R * Math.sin(g.t0 + g.dt)}, gr = ctx.createLinearGradient(b.x, b.y, e.x, e.y);
      gr.addColorStop(0, withOp(d.bg1 || "#2962ff", d.bgOp1 ?? .2)); gr.addColorStop(1, withOp(d.bg2 || "#9c27b0", d.bgOp2 ?? .2)); ctx.fillStyle = gr; ctx.fill(); }
    ctx.stroke(); },
  hit(pn, d, [a, b, c]: any, x?, y?, tol?){ if (!b) return false; return c ? sectorHit(a, b, c, x, y, tol) : nearSeg(x, y, a, b, tol); },
  cfgStyle(box?, pn?, d?, ch?){ const cb = CK.check(t("Fundo"), d.fillOn !== false, (v?) => { d.fillOn = v; ch(); }),
      c1 = CK.color(() => [d.bg1 || "#2962ff", d.bgOp1 ?? .2], (c?, op?) => { d.bg1 = c; d.bgOp1 = op; ch(); }, true), c2 = CK.color(() => [d.bg2 || "#9c27b0", d.bgOp2 ?? .2], (c?, op?) => { d.bg2 = c; d.bgOp2 = op; ch(); }, true);
    box.appendChild(CK.row(null, cb, c1, c2)); CK.dep(cb, c1, c2); }};
/* ---------- VWAP ancorada ----------
   Do candle da âncora até o último: VWAP = Σ(fonte × volume) / Σ volume; bandas = VWAP ± k × desvio-padrão ponderado pelo volume. */
const AVWAP_BANDS = [[1, "#4caf50", 1], [2, "#808000", 0], [3, "#00897b", 0]];
const avwapCache = new WeakMap();
function avwapCalc(pn?, d?){ const B = pn.bars || [], key = d.p1.t + "|" + B.length + "|" + (B.length ? B[B.length - 1].close + "|" + B[B.length - 1].volume : "") + "|" + (d.src || "hlc3");
  const c = avwapCache.get(d); if (c && c.key === key) return c;
  const out = []; let pv = 0, v = 0, p2v = 0;
  for (const b of B){ if (b.time < d.p1.t) continue; const s = regSrc(b, d.src || "hlc3"), vol = b.volume || 0; pv += s * vol; v += vol; p2v += s * s * vol;
    const vw = v ? pv / v : s, sd = v ? Math.sqrt(Math.max(0, p2v / v - vw * vw)) : 0; out.push({t:b.time, v:vw, sd}); }
  const r = {key, out}; avwapCache.set(d, r); return r; }
/* bandas: desvio-padrão (VWAP ± k·dp) ou porcentagem (VWAP × (1 ± k/100)) */
const avBands = (d?) => d.bands && d.bands.length ? d.bands : AVWAP_BANDS.map(([k, col, on]) => ({k, col, on:!!on, up:true, dn:true, bg:true}));
const avOff = (d?, q?, k?) => d.bmode === "pct" ? q.v * k / 100 : k * q.sd;
TD.avwap = {n:1, color:"#2196f3", anyPt:true, noAxis:true, noDash:true, noFillRow:true, noTextBox:true, lineLabel:"VWAP", defaults:{width:1, fillOp:.1}, coords:() => [],
  draw(ctx, pn, d, [a]: any, W?){ const S = avwapCalc(pn, d).out; if (!S.length) return;
    const line = (f?, col?, on?) => { const Q = []; for (const q of S){ const p = pn.pt({t:q.t, p:f(q)}); if (p && p.x > -20 && p.x < W + 20) Q.push(p); } if (on !== false && Q.length > 1){ ctx.save(); if (col) ctx.strokeStyle = col; stroke(ctx, Q); ctx.restore(); } return Q; };
    avBands(d).forEach((b?, bi?) => { if (!b.on) return; const U = line((q?) => q.v + avOff(d, q, b.k), b.upCol || b.col, b.up), L = line((q?) => q.v - avOff(d, q, b.k), b.dnCol || b.col, b.dn);
      if (bi === 0 && b.bg !== false && U.length > 1 && L.length > 1){ ctx.save(); ctx.fillStyle = withOp(b.bgCol || b.col, b.bgOp ?? .1); ctx.beginPath(); U.forEach((p?, i?) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); L.slice().reverse().forEach((p?) => ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.fill(); ctx.restore(); } });
    line((q?) => q.v); },
  hit(pn, d, [a]: any, x?, y?, tol?, W?){ const S = avwapCalc(pn, d).out; let prev = null;
    for (const q of S){ const p = pn.pt({t:q.t, p:q.v}); if (!p) continue; if (prev && nearSeg(x, y, prev, p, tol)) return true; prev = p; } return false; },
  handles(pn, d, [a]: any){ const S = avwapCalc(pn, d).out; const p = S.length ? pn.pt({t:S[0].t, p:S[0].v}) : a; return [["p1", p || a]]; },
  drag(pn?, d?, part?, p?){ if (part === "p1") d.p1 = {t:p.t, p:p.p}; },
  cfgPrep(d?){ d.bands = JSON.parse(JSON.stringify(avBands(d))); },
  axisVals(pn?, d?){ if (d.vlbl === false) return []; const S = avwapCalc(pn, d).out; return S.length ? [{p:S[S.length - 1].v, col:d.color || "#2196f3"}] : []; },
  cfgTabs:[["Valores", (box?, pn?, d?, ch?) => { box.appendChild(CK.h(t("Bandas")));
    box.appendChild(CK.row(t("Cálculo das bandas"), CK.sel([["sd", t("Desvio-padrão")], ["pct", t("Porcentagem")]], d.bmode || "sd", (v?) => { d.bmode = v; ch(); })));
    d.bands.forEach((b?, i?) => { const cb = CK.check(t("Multiplicador #{0}", i + 1), b.on, (v?) => { b.on = v; ch(); }), n = CK.num(b.k, (v?) => { b.k = v; ch(); }, "0.1", 80); box.appendChild(CK.row(null, cb, n)); CK.dep(cb, n); });
    box.appendChild(CK.row(t("Fonte"), CK.sel(REG_SRC.map(([v, l]) => [v, t(l)]), d.src || "hlc3", (v?) => { d.src = v; ch(); }))); }]],
  cfgStyleEnd(box?, pn?, d?, ch?){ d.bands.forEach((b?, i?) => {
    [["dn", "Banda inferior #{0}", "dnCol"], ["up", "Banda superior #{0}", "upCol"]].forEach(([k, lab, ck]) => { const cb = CK.check(t(lab, i + 1), b[k] !== false, (v?) => { b[k] = v; ch(); }), c = CK.color(() => [b[ck] || b.col, 1], (col?) => { b[ck] = col; ch(); }); box.appendChild(CK.row(null, cb, c)); CK.dep(cb, c); });
    if (i === 0){ const fb = CK.check(t("Fundo #{0}", i + 1), b.bg !== false, (v?) => { b.bg = v; ch(); }), fc = CK.color(() => [b.bgCol || b.col, b.bgOp ?? .1], (c?, op?) => { b.bgCol = c; b.bgOp = op; ch(); }, true); box.appendChild(CK.row(null, fb, fc)); CK.dep(fb, fc); } });   // como no TradingView: só o Fundo #1
    box.appendChild(CK.check(t("Legenda de preços"), d.vlbl !== false, (v?) => { d.vlbl = v; ch(); })); }};

/* ---------- perfis de volume ----------
   O volume de cada vela é repartido pelas linhas de preço que ela cobre (da mínima à máxima), proporcional à sobreposição.
   Alta = fechamento ≥ abertura. POC = linha de maior volume; área de valor = a partir do POC, soma as linhas vizinhas maiores até 70%. */
const vpCache = new WeakMap();
function vpCalc(pn?, d?, t0?, t1?){ const B = pn.bars || [], rs = Math.max(1, Math.round(+d.rows || ((typeof VPDEF !== "undefined" && VPDEF[d.type]) || {rows:100}).rows)), va = (+d.va || 70) / 100, lay = d.rowsLayout || "num";
  const key = [t0, t1, B.length, B.length ? B[B.length - 1].close + "|" + B[B.length - 1].volume : "", rs, lay, va].join("|"), c = vpCache.get(d); if (c && c.key === key) return c;
  const sel = B.filter((b?) => b.time >= t0 && b.time <= t1); if (!sel.length) return null;
  let hi = -Infinity, lo = Infinity; sel.forEach((b?) => { hi = Math.max(hi, b.high); lo = Math.min(lo, b.low); }); if (!(hi > lo)) hi = lo + (lo * 1e-4 || 1);
  /* "Número de linhas" ou "Ticks por linha" (como no TradingView) */
  const rows = lay === "ticks" ? Math.max(1, Math.min(2000, Math.ceil((hi - lo) / (rs / 10 ** (pn.dec || 2))))) : Math.max(4, Math.min(1000, rs));
  const step = (hi - lo) / rows, up = new Array(rows).fill(0), dn = new Array(rows).fill(0);
  sel.forEach((b?) => { const v = b.volume || 0, bu = b.close >= b.open, span = Math.max(b.high - b.low, 1e-12);
    const i0 = Math.max(0, Math.floor((b.low - lo) / step)), i1 = Math.min(rows - 1, Math.floor((b.high - lo) / step));
    for (let i = i0; i <= i1; i++){ const rl = lo + i * step, rh = rl + step, ov = b.high === b.low ? 1 / (i1 - i0 + 1) : Math.max(0, Math.min(rh, b.high) - Math.max(rl, b.low)) / span;
      (bu ? up : dn)[i] += v * ov; } });
  const tot = up.map((u?, i?) => u + dn[i]), all = tot.reduce((s?, x?) => s + x, 0); let poc = 0; tot.forEach((x?, i?) => { if (x > tot[poc]) poc = i; });
  let a = poc, z = poc, acc = tot[poc]; while (acc < all * va && (a > 0 || z < rows - 1)){ const nx = z < rows - 1 ? tot[z + 1] : -1, pv = a > 0 ? tot[a - 1] : -1; if (nx >= pv){ z++; acc += nx; } else { a--; acc += pv; } }
  const r = {key, lo, hi, step, rows, up, dn, tot, poc, vaLo:a, vaHi:z, max:Math.max(...tot) || 1}; vpCache.set(d, r); return r; }
const VP_UP = "#2962ff", VP_DN = "#fbc02d";
/* cores padrão de cada perfil (prints 77 e 79 do TradingView) */
const VPDEF = {fixedvp:{up:VP_UP, dn:VP_DN, vaUp:VP_UP, vaDn:VP_DN, poc:"#f23645", vah:"#2962ff", val:"#2962ff", dpoc:"#b22833", dva:"#2962ff", rows:100},
  anchoredvp:{up:"#26c6da", dn:"#ec407a", vaUp:"#26c6da", vaDn:"#ec407a", poc:"#e0e3eb", vah:"#787b86", val:"#787b86", dpoc:"#787b86", dva:"#00838f", rows:24}};
const vpd = (d?, k?) => (VPDEF[d.type] || VPDEF.fixedvp)[k];
/* POC e área de valor "em desenvolvimento": recalculados vela a vela desde o início do perfil (mesmas linhas de preço) */
const vpDevCache = new WeakMap();
function vpDev(pn?, d?, V?, t0?, t1?){ const key = V.key, c = vpDevCache.get(d); if (c && c.key === key) return c.out;
  const B = (pn.bars || []).filter((b?) => b.time >= t0 && b.time <= t1), tot = new Array(V.rows).fill(0), va = (+d.va || 70) / 100, out = []; let all = 0;
  B.forEach((b?) => { const v = b.volume || 0, span = Math.max(b.high - b.low, 1e-12), i0 = Math.max(0, Math.floor((b.low - V.lo) / V.step)), i1 = Math.min(V.rows - 1, Math.floor((b.high - V.lo) / V.step));
    for (let i = i0; i <= i1; i++){ const rl = V.lo + i * V.step, ov = b.high === b.low ? 1 / (i1 - i0 + 1) : Math.max(0, Math.min(rl + V.step, b.high) - Math.max(rl, b.low)) / span; tot[i] += v * ov; } all += v;
    let poc = 0; tot.forEach((x?, i?) => { if (x > tot[poc]) poc = i; }); let a = poc, z = poc, acc = tot[poc];
    while (acc < all * va && (a > 0 || z < V.rows - 1)){ const nx = z < V.rows - 1 ? tot[z + 1] : -1, pv = a > 0 ? tot[a - 1] : -1; if (nx >= pv){ z++; acc += nx; } else { a--; acc += pv; } }
    out.push({t:b.time, poc:V.lo + (poc + .5) * V.step, vah:V.lo + (z + 1) * V.step, val:V.lo + a * V.step}); });
  vpDevCache.set(d, {key, out}); return out; }
/* geometria das barras (para desenhar e para selecionar pelas barras) */
function vpRows(pn?, d?, V?, xL?, xR?){ const mode = d.vmode || "updown", wPct = (+d.vpW || 30) / 100, right = (d.place || "right") === "right", maxW = Math.max(20, xR - xL) * wPct, R = [];
  const mxD = mode === "delta" ? Math.max(...V.up.map((u?, k?) => Math.abs(u - V.dn[k]))) || 1 : 1;
  for (let i = 0; i < V.rows; i++){ const yT = pn.series.priceToCoordinate(V.lo + (i + 1) * V.step), yB = pn.series.priceToCoordinate(V.lo + i * V.step); if (yT == null || yB == null) continue;
    const h = Math.max(1, Math.abs(yB - yT) - (Math.abs(yB - yT) > 3 ? 1 : 0)), y = Math.min(yT, yB);
    let wu, wd; if (mode === "total"){ wu = V.tot[i] / V.max * maxW; wd = 0; } else if (mode === "delta"){ const dl = V.up[i] - V.dn[i]; wu = dl >= 0 ? Math.abs(dl) / mxD * maxW : 0; wd = dl < 0 ? Math.abs(dl) / mxD * maxW : 0; }
    else { wu = V.up[i] / V.max * maxW; wd = V.dn[i] / V.max * maxW; }
    const tw = wu + wd; R.push({i, y, h, wu, wd, tw, x0:right ? xR - tw : xL, x1:right ? xR : xL + tw}); } return {R, right}; }
function drawVP(ctx?, pn?, d?, V?, xL?, xR?, t0?, t1?){ if (!V) return; const {R, right} = vpRows(pn, d, V, xL, xR);
  const yHi = pn.series.priceToCoordinate(V.hi), yLo = pn.series.priceToCoordinate(V.lo);
  if (d.boxOn !== false && yHi != null && yLo != null){ ctx.fillStyle = withOp(d.boxCol || vpd(d, "up"), d.boxOp ?? .06); ctx.fillRect(xL, Math.min(yHi, yLo), xR - xL, Math.abs(yLo - yHi)); }
  if (d.vpOn !== false) R.forEach((r?) => { const inVA = r.i >= V.vaLo && r.i <= V.vaHi;
    const cu = inVA ? withOp(d.vaUpCol || vpd(d, "vaUp"), d.vaUpOp ?? .7) : withOp(d.upCol || vpd(d, "up"), d.upOp ?? .3), cd = inVA ? withOp(d.vaDnCol || vpd(d, "vaDn"), d.vaDnOp ?? .7) : withOp(d.dnCol || vpd(d, "dn"), d.dnOp ?? .3);
    const seg = (x0?, w?, col?) => { if (w <= 0) return; ctx.fillStyle = col; ctx.fillRect(right ? xR - x0 - w : xL + x0, r.y, w, r.h); };
    seg(0, r.wu, cu); seg(r.wu, r.wd, cd);
    if (d.vals && r.h >= 8){ ctx.save(); ctx.fillStyle = d.valCol || "#d1d4dc"; ctx.font = "10px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = right ? "right" : "left";
      ctx.fillText(fmtVol(V.tot[r.i]), right ? xR - r.tw - 3 : xL + r.tw + 3, r.y + r.h / 2); ctx.restore(); } });
  const lineAt = (p?, col?, w?, dash?) => { const y = pn.series.priceToCoordinate(p); if (y == null) return; ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dashArr(dash)); stroke(ctx, [{x:xL, y}, {x:xR, y}]); ctx.restore(); };
  if (d.showPoc !== false) lineAt(vpLv(V, "poc"), d.pocCol || vpd(d, "poc"), +d.pocW || 2, d.pocDash);
  if (d.vah) lineAt(vpLv(V, "vah"), d.vahCol || vpd(d, "vah"), +d.vahW || 1, d.vahDash);
  if (d.val) lineAt(vpLv(V, "val"), d.valLCol || vpd(d, "val"), +d.valW || 1, d.valDash);
  if ((d.devPoc || d.devVA) && t0 != null){ const D = vpDev(pn, d, V, t0, t1), path = (k?, col?, w?) => { const Q = D.map((o?) => pn.pt({t:o.t, p:o[k]})).filter(Boolean); if (Q.length > 1){ ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash([]); stroke(ctx, Q); ctx.restore(); } };
    if (d.devPoc) path("poc", d.dpocCol || vpd(d, "dpoc"), 1); if (d.devVA){ path("vah", d.dvaCol || vpd(d, "dva"), 1); path("val", d.dvaCol || vpd(d, "dva"), 1); } } }
const vpLv = (V?, k?) => k === "poc" ? V.lo + (V.poc + .5) * V.step : k === "vah" ? V.lo + (V.vaHi + 1) * V.step : V.lo + V.vaLo * V.step;
/* seleção pelas barras e pelas linhas (POC, VAH, VAL) */
function vpHit(pn?, d?, V?, xL?, xR?, x?, y?, tol?){ if (!V) return false; if (x < Math.min(xL, xR) - tol || x > Math.max(xL, xR) + tol) return false;
  for (const k of ["poc", "vah", "val"]){ if (k === "poc" ? d.showPoc === false : !d[k]) continue; const yy = pn.series.priceToCoordinate(vpLv(V, k)); if (yy != null && Math.abs(yy - y) < tol) return true; }
  if (d.vpOn === false) return false; const {R} = vpRows(pn, d, V, xL, xR); return R.some((r?) => y >= r.y - 1 && y <= r.y + r.h + 1 && x >= r.x0 - tol && x <= r.x1 + tol); }
const vpInputs = (box?, pn?, d?, ch?, fixed?) => {
  box.appendChild(CK.row(t("Tipo de coluna"), CK.sel([["num", t("Número de linhas")], ["ticks", t("Ticks por linha")]], d.rowsLayout || "num", (v?) => { d.rowsLayout = v; ch(); })));
  box.appendChild(CK.row(t("Quant. de linhas"), CK.num(+d.rows || vpd(d, "rows"), (v?) => { d.rows = Math.max(1, Math.round(v)); ch(); }, "1", 90)));
  box.appendChild(CK.row(t("Volume"), CK.sel([["updown", t("Alta/Baixa")], ["total", t("Total")], ["delta", t("Delta")]], d.vmode || "updown", (v?) => { d.vmode = v; ch(); })));
  box.appendChild(CK.row(t("Volume da área do valor"), CK.num(+d.va || 70, (v?) => { d.va = Math.max(1, Math.min(100, v)); ch(); }, "1", 90)));
  if (fixed) box.appendChild(CK.check(t("Estender à direita"), d.extR, (v?) => { d.extR = v; ch(); })); };
const vpStyle = (box?, pn?, d?, ch?) => { const anch = d.type === "anchoredvp";
  const vo = CK.check(t("Perfil de volume"), d.vpOn !== false, (v?) => { d.vpOn = v; ch(); }); box.appendChild(vo);
  const sub = CK.el("div", "dsub"); sub.style.paddingLeft = "22px"; box.appendChild(sub);
  const vc = CK.check(t("Valores"), d.vals, (v?) => { d.vals = v; ch(); }), vcc = CK.color(() => [d.valCol || (anch ? "#9598a1" : "#434651"), 1], (c?) => { d.valCol = c; ch(); }); sub.appendChild(CK.row(null, vc, vcc)); CK.dep(vc, vcc);
  sub.appendChild(CK.row(t("Largura (% da caixa)"), CK.num(+d.vpW || 30, (v?) => { d.vpW = Math.max(1, Math.min(100, v)); ch(); }, "1", 90)));
  sub.appendChild(CK.row(t("Posição"), CK.sel([["left", t("Esquerda")], ["right", t("Direita")]], d.place || "right", (v?) => { d.place = v; ch(); })));
  [["Volume de alta", "upCol", "upOp", "up", .3], ["Volume de baixa", "dnCol", "dnOp", "dn", .3], ["Área de valor de alta", "vaUpCol", "vaUpOp", "vaUp", .7], ["Área de valor de baixa", "vaDnCol", "vaDnOp", "vaDn", .7]].forEach(([lab, kc, ko, dk, dop]) =>
    sub.appendChild(CK.row(t(lab), CK.color(() => [d[kc] || vpd(d, dk), d[ko] ?? dop], (c?, op?) => { d[kc] = c; d[ko] = op; ch(); }, true))));
  CK.dep(vo, sub);
  const lineRow = (lab?, k?, kc?, kw?, kd?, dk?, defOn?, defW?) => { const on = defOn ? d[k] !== false : !!d[k], cb = CK.check(lab, on, (v?) => { d[k] = v; ch(); }),
      ln = CK.line(() => ({c:d[kc] || vpd(d, dk), op:1, w:+d[kw] || defW, dash:d[kd] || "solid"}), (v?) => { if (v.c) d[kc] = v.c; if (v.w) d[kw] = v.w; if (v.dash) d[kd] = v.dash; ch(); });
    box.appendChild(CK.row(null, cb, ln)); CK.dep(cb, ln); };
  lineRow("VAH", "vah", "vahCol", "vahW", "vahDash", "vah", false, 1); lineRow("VAL", "val", "valLCol", "valW", "valDash", "val", false, 1); lineRow("POC", "showPoc", "pocCol", "pocW", "pocDash", "poc", true, 2);
  [["Desenvolvendo o POC", "devPoc", "dpocCol", "dpoc"], ["VA em desenvolvimento", "devVA", "dvaCol", "dva"]].forEach(([lab, k, kc, dk]) => { const cb = CK.check(t(lab), !!d[k], (v?) => { d[k] = v; ch(); }), c = CK.color(() => [d[kc] || vpd(d, dk), 1], (col?) => { d[kc] = col; ch(); }); box.appendChild(CK.row(null, cb, c)); CK.dep(cb, c); });
  box.appendChild(CK.row(t("Caixa do histograma"), CK.color(() => [d.boxCol || vpd(d, "up"), d.boxOn === false ? 0 : d.boxOp ?? .06], (c?, op?) => { d.boxCol = c; d.boxOp = op; d.boxOn = true; ch(); }, true)));
  if (anch) box.appendChild(CK.check(t("Legendas na escala de preço"), d.vpAxis !== false, (v?) => { d.vpAxis = v; ch(); })); };
const lastT = (pn?) => pn.bars && pn.bars.length ? pn.bars[pn.bars.length - 1].time : 0;
TD.fixedvp = {n:2, color:"#2962ff", noAxis:true, noLine:true, noFillRow:true, noTextBox:true, anyPt:true,
  span(pn?, d?){ const t0 = Math.min(d.p1.t, d.p2.t), t1 = d.extR ? lastT(pn) : Math.max(d.p1.t, d.p2.t); return [t0, t1]; },
  xs(pn?, d?){ const [t0, t1] = TD.fixedvp.span(pn, d), a = pn.pt({t:t0, p:d.p1.p}), b = pn.pt({t:t1, p:d.p1.p}); return a && b ? [a.x, b.x, t0, t1] : null; },
  draw(ctx, pn, d, [a, b]: any){ if (!b) { return; } const X = TD.fixedvp.xs(pn, d); if (!X) return; const [xL, xR, t0, t1] = X;
    const V = vpCalc(pn, d, t0, t1); drawVP(ctx, pn, d, V, xL, xR, t0, t1);
    if (selDraw === d || d.id === "tmp"){ ctx.save(); ctx.strokeStyle = withOp("#2962ff", .6); ctx.lineWidth = 1; ctx.setLineDash([4, 4]); const yH = V ? pn.series.priceToCoordinate(V.hi) : a.y, yL = V ? pn.series.priceToCoordinate(V.lo) : b.y;
      ctx.strokeRect(xL, Math.min(yH, yL), xR - xL, Math.abs(yL - yH)); ctx.restore(); } },
  hit(pn, d, [a, b]: any, x?, y?, tol?){ if (!d.p2) return false; const X = TD.fixedvp.xs(pn, d); if (!X) return false; const V = vpCalc(pn, d, X[2], X[3]); return vpHit(pn, d, V, X[0], X[1], x, y, tol); },
  handles(pn, d, [a, b]: any){ if (!b) return [["p1", a]]; const V = vpCalc(pn, d, ...TD.fixedvp.span(pn, d)), y = V ? pn.series.priceToCoordinate(vpLv(V, "poc")) : a && a.y;
    return [["p1", a && {x:a.x, y:y ?? a.y}], ["p2", {x:b.x, y:y ?? b.y}]]; },
  axisVals(pn?, d?){ return []; },
  cfgTabs:[["Valores", (box?, pn?, d?, ch?) => vpInputs(box, pn, d, ch, true)]], cfgStyle:(box?, pn?, d?, ch?) => vpStyle(box, pn, d, ch),
  coords:(pn?, d?) => [{lab:t("Início"), k:"p1", bar:true}, {lab:t("Fim"), k:"p2", bar:true}].filter((r?) => d[r.k])};
/* perfil ancorado: da âncora até a última vela, com as barras encostadas na escala de preços (borda direita do gráfico) */
TD.anchoredvp = {n:1, color:"#2962ff", noAxis:true, noLine:true, noFillRow:true, noTextBox:true, anyPt:true,
  geo(pn?, d?, W?){ const a = pn.pt(d.p1); if (!a) return null; const V = vpCalc(pn, d, d.p1.t, lastT(pn)); return {a, V, xL:a.x, xR:W}; },
  draw(ctx, pn, d, [a]: any, W?){ const G = TD.anchoredvp.geo(pn, d, W); if (!G) return; drawVP(ctx, pn, d, G.V, G.xL, G.xR, d.p1.t, lastT(pn));
    ctx.save(); ctx.strokeStyle = withOp(d.color || "#2962ff", .8); ctx.lineWidth = 1; ctx.setLineDash([4, 4]); stroke(ctx, [{x:G.a.x, y:0}, {x:G.a.x, y:pn.mainPaneHeight ? pn.mainPaneHeight() : 2000}]); ctx.restore(); },
  hit(pn, d, [a]: any, x?, y?, tol?, W?){ const G = TD.anchoredvp.geo(pn, d, W); if (!G) return false; if (Math.abs(x - G.a.x) < tol) return true; return vpHit(pn, d, G.V, G.xL, G.xR, x, y, tol); },
  handles(pn, d, [a]: any){ if (!a) return []; const V = vpCalc(pn, d, d.p1.t, lastT(pn)), y = V ? pn.series.priceToCoordinate(vpLv(V, "poc")) : a.y; return [["p1", {x:a.x, y:y ?? a.y}]]; },
  drag(pn?, d?, part?, p?){ d.p1 = {t:p.t, p:p.p}; },
  axisVals(pn?, d?){ if (d.vpAxis === false) return []; const V = vpCalc(pn, d, d.p1.t, lastT(pn)); if (!V) return []; const L = [];
    if (d.showPoc !== false) L.push({p:vpLv(V, "poc"), col:d.pocCol || vpd(d, "poc")}); if (d.vah) L.push({p:vpLv(V, "vah"), col:d.vahCol || vpd(d, "vah")}); if (d.val) L.push({p:vpLv(V, "val"), col:d.valLCol || vpd(d, "val")}); return L; },
  cfgTabs:[["Valores", (box?, pn?, d?, ch?) => vpInputs(box, pn, d, ch, false)]], cfgStyle:(box?, pn?, d?, ch?) => vpStyle(box, pn, d, ch),
  coords:(pn?, d?) => [{lab:t("Âncora"), k:"p1", bar:true}]};

/* ---------- padrão de barras ----------
   Os 2 pontos escolhem as velas a copiar; a cópia (variações em preço a partir da abertura da 1ª vela) passa a ser
   um desenho que se arrasta pelo gráfico. Espelhado = de cabeça para baixo; Invertido = da direita para a esquerda. */
const BP_MODES = [["hl", "Barras máx-mín"], ["oc", "Barras abertura-fechamento"], ["c", "Linha – fechamento"], ["o", "Linha – abertura"], ["h", "Linha – máxima"], ["l", "Linha – mínima"], ["m", "Linha – (máx + mín)/2"]];
TD.barspattern = {n:2, color:"#2962ff", noAxis:true, noDash:true, noFillRow:true, noTextBox:true, defaults:{width:2, opacity:1},
  norm(pn?, d?){ if (d.bars) return; const t0 = Math.min(d.p1.t, d.p2.t), t1 = Math.max(d.p1.t, d.p2.t), sel = (pn.bars || []).filter((b?) => b.time >= t0 && b.time <= t1); if (!sel.length) return;
    const o0 = sel[0].open; d.bars = sel.map((b?) => [b.open - o0, b.high - o0, b.low - o0, b.close - o0]); d.p1 = {t:sel[0].time, p:o0}; d.p2 = {t:sel[sel.length - 1].time, p:sel[sel.length - 1].close}; },
  geom(pn?, d?){ const L = d.bars, l0 = pn.timeToLogical(d.p1.t); if (!L || l0 == null) return null; const n = L.length, ts = pn.chart.timeScale();
    return L.map((_?, i?) => { const k = d.flip ? n - 1 - i : i, q = L[k].map((v?) => d.p1.p + (d.mirror ? -v : v)); return {x:ts.logicalToCoordinate(l0 + i), o:q[0], h:q[1], l:q[2], c:q[3], m:(q[1] + q[2]) / 2}; }); },
  draw(ctx, pn, d, [a, b]: any){ const G = TD.barspattern.geom(pn, d); if (!G){ if (b){ ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)); ctx.restore(); } return; }
    const Y = (p?) => pn.series.priceToCoordinate(p), m = d.mode || "hl", bw = Math.max(2, (pn.chart.timeScale().options().barSpacing || 6) * .35);
    ctx.save(); ctx.globalAlpha = d.opacity ?? 1; ctx.lineWidth = Math.max(1, Math.min(+d.width || 2, bw));
    if (m === "hl" || m === "oc") G.forEach((g?) => { if (g.x == null) return; const top = m === "hl" ? g.h : Math.max(g.o, g.c), bot = m === "hl" ? g.l : Math.min(g.o, g.c);
      stroke(ctx, [{x:g.x, y:Y(top)}, {x:g.x, y:Y(bot)}]); if (m === "hl"){ stroke(ctx, [{x:g.x - bw, y:Y(g.o)}, {x:g.x, y:Y(g.o)}]); stroke(ctx, [{x:g.x, y:Y(g.c)}, {x:g.x + bw, y:Y(g.c)}]); } });
    else stroke(ctx, G.filter((g?) => g.x != null).map((g?) => ({x:g.x, y:Y(g[m])})));
    ctx.restore(); },
  hit(pn?, d?, P?, x?, y?, tol?){ const G = TD.barspattern.geom(pn, d); if (!G) return false; const Y = (p?) => pn.series.priceToCoordinate(p);
    return G.some((g?) => g.x != null && Math.abs(g.x - x) < tol + 2 && y >= Math.min(Y(g.h), Y(g.l)) - tol && y <= Math.max(Y(g.h), Y(g.l)) + tol); },
  handles(pn?, d?, P?){ const G = TD.barspattern.geom(pn, d); return G && G[0] ? [["p1", {x:G[0].x, y:pn.series.priceToCoordinate(G[0].o)}]] : [["p1", P[0]]]; },
  drag(pn?, d?, part?, p?){ const dt = p.t - d.p1.t; d.p1 = {t:p.t, p:p.p}; d.p2 = {t:d.p2.t + dt, p:d.p2.p}; },
  cfgStyle(box?, pn?, d?, ch?){ box.appendChild(CK.row(t("Cor"), CK.color(() => [d.color || "#2962ff", d.opacity ?? 1], (c?, op?) => { d.color = c; d.opacity = op; ch(); }, true)));
    box.appendChild(CK.row(t("Modo"), CK.sel(BP_MODES.map(([v, l]) => [v, t(l)]), d.mode || "hl", (v?) => { d.mode = v; ch(); })));
    box.appendChild(CK.check(t("Espelhado"), d.mirror, (v?) => { d.mirror = v; ch(); })); box.appendChild(CK.check(t("Invertido"), d.flip, (v?) => { d.flip = v; ch(); })); },
  noLine:true, coords:() => []};

/* ---------- Ghost feed ----------
   Velas hipotéticas que seguem o caminho clicado (um toque por ponto; termina com duplo clique ou Esc).
   Cada trecho entre dois pontos vira uma vela por barra; o fechamento segue a reta com variação (Variância %) e
   máxima-mínima em torno da "Média máx-mín" (em ticks). Sorteio fixo pelo id, para o desenho não mudar ao redesenhar. */
function rng(seed?){ let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
const hashStr = (str?) => { let h = 2166136261; for (let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/* média máx-mín padrão: as 20 velas antes do 1º ponto (em ticks) */
function ghostHL(pn?, t0?){ const B = (pn.bars || []).filter((b?) => b.time <= t0).slice(-20); if (!B.length) return 20; return Math.max(1, Math.round(B.reduce((s?, b?) => s + b.high - b.low, 0) / B.length * 10 ** (pn.dec || 2))); }
function ghostCandles(pn?, d?){ const P = d.pts || []; if (P.length < 2) return []; const tick = 1 / 10 ** (pn.dec || 2), hl = (+d.avgHL || ghostHL(pn, P[0].t)) * tick, va = (d.variance ?? 50) / 100, R = rng(hashStr(String(d.id)));
  const out = []; let prevC = P[0].p;
  for (let k = 1; k < P.length; k++){ const la = pn.timeToLogical(P[k - 1].t), lb = pn.timeToLogical(P[k].t); if (la == null || lb == null) continue;
    const n = Math.max(1, Math.round(Math.abs(lb - la))), dir = lb >= la ? 1 : -1;
    for (let j = 1; j <= n; j++){ const target = P[k - 1].p + (P[k].p - P[k - 1].p) * j / n, o = prevC, c = target + (R() - .5) * hl * va * 2;
      const hi = Math.max(o, c) + R() * hl * .5, lo = Math.min(o, c) - R() * hl * .5; out.push({l:la + dir * j, o, h:hi, lo, c}); prevC = c; } }
  return out; }
TD.ghostfeed = {multi:true, color:"#089981", noAxis:true, noDash:true, noFillRow:true, noTextBox:true, noLine:true,
  draw(ctx?, pn?, d?, P?){ const C = ghostCandles(pn, d), ts = pn.chart.timeScale(), Y = (p?) => pn.series.priceToCoordinate(p), bw = Math.max(1, (ts.options().barSpacing || 6) * .35), op = 1 - (d.transp ?? 50) / 100;
    if (!C.length){ const Q = P.filter(Boolean); if (Q.length > 1){ ctx.save(); ctx.setLineDash([4, 4]); stroke(ctx, Q); ctx.restore(); } return; }
    ctx.save(); ctx.setLineDash([]); ctx.lineWidth = 1;
    C.forEach((c?) => { const x = ts.logicalToCoordinate(c.l); if (x == null) return; const up = c.c >= c.o, yo = Y(c.o), yc = Y(c.c);
      if (d.wickOn !== false){ ctx.strokeStyle = withOp(d.wickCol || "#787b86", op); stroke(ctx, [{x, y:Y(c.h)}, {x, y:Y(c.lo)}]); }
      ctx.fillStyle = withOp(up ? (d.upCol || "#b2dfdb") : (d.dnCol || "#ffcdd2"), op); ctx.fillRect(x - bw, Math.min(yo, yc), bw * 2, Math.max(1, Math.abs(yc - yo)));
      if (d.brdOn !== false){ ctx.strokeStyle = withOp(up ? (d.brdUp || "#089981") : (d.brdDn || "#f23645"), op); ctx.strokeRect(x - bw, Math.min(yo, yc), bw * 2, Math.max(1, Math.abs(yc - yo))); } });
    ctx.restore();
    if (selDraw === d || d.id === "tmp"){ const Q = P.filter(Boolean); ctx.save(); ctx.globalAlpha = .5; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; stroke(ctx, Q); ctx.restore(); } },
  hit(pn?, d?, P?, x?, y?, tol?){ const C = ghostCandles(pn, d), ts = pn.chart.timeScale(), Y = (p?) => pn.series.priceToCoordinate(p);
    return C.some((c?) => { const cx = ts.logicalToCoordinate(c.l); return cx != null && Math.abs(cx - x) < tol + 3 && y >= Y(c.h) - tol && y <= Y(c.lo) + tol; }); },
  cfgTabs:[["Entradas", (box?, pn?, d?, ch?) => {
    box.appendChild(CK.row(t("Média máx-mín em ticks"), CK.num(+d.avgHL || ghostHL(pn, d.pts[0].t), (v?) => { d.avgHL = Math.max(1, Math.round(v)); ch(); }, "1", 100)));
    box.appendChild(CK.row(t("Variância"), CK.num(d.variance ?? 50, (v?) => { d.variance = Math.max(0, Math.min(100, v)); ch(); }, "1", 100))); }]],
  cfgStyle(box?, pn?, d?, ch?){
    box.appendChild(CK.row(t("Velas"), CK.color(() => [d.upCol || "#b2dfdb", 1], (c?) => { d.upCol = c; ch(); }), CK.color(() => [d.dnCol || "#ffcdd2", 1], (c?) => { d.dnCol = c; ch(); })));
    const bo = CK.check(t("Bordas"), d.brdOn !== false, (v?) => { d.brdOn = v; ch(); }), b1 = CK.color(() => [d.brdUp || "#089981", 1], (c?) => { d.brdUp = c; ch(); }), b2 = CK.color(() => [d.brdDn || "#f23645", 1], (c?) => { d.brdDn = c; ch(); });
    box.appendChild(CK.row(null, bo, b1, b2)); CK.dep(bo, b1, b2);
    const wo = CK.check(t("Pavio"), d.wickOn !== false, (v?) => { d.wickOn = v; ch(); }), w1 = CK.color(() => [d.wickCol || "#787b86", 1], (c?) => { d.wickCol = c; ch(); }); box.appendChild(CK.row(null, wo, w1)); CK.dep(wo, w1);
    box.appendChild(CK.row(t("Transparência"), rangePct(d.transp ?? 50, 0, 100, (v?) => { d.transp = v; ch(); }))); }};

/* ---------- posição long/short: como no TradingView ----------
   Entradas: tamanho da conta 1000, lote 1, risco 25 % (ou valor), preço de entrada, alvo e stop em ticks ou preço.
   Rótulos: "Alvo: distância (%) ticks, Valor: conta + ganho", "P&L aberto, Qtd / Razão risco/retorno", "Stop: …, Valor: conta − perda". */
const POS_STATS = [["tpOff", "Preço offset do TP"], ["tpPct", "Percentual do TP"], ["tpTicks", "Ticks do TP"], ["tpAmt", "Valor do TP"], ["slOff", "Preço offset do SL"], ["slPct", "Percentual do SL"], ["slTicks", "Ticks do SL"], ["slAmt", "Valor do SL"], ["pnl", "P&L aberto"], ["qty", "Quantidade"], ["rr", "Razão risco/retorno"]];
const posSt = (d?) => d.pstats || POS_STATS.map((x?) => x[0]);
function posStats(d?){ const en = d.p1.p, tg = d.p2.p, st = d.p3.p, rk = Math.abs(st - en), acct = d.acct ?? 1000, risk = d.risk ?? 25, lot = +d.lot || 1, lev = +d.lev || 1;
  const riskAmt = d.riskMode === "$" ? risk : acct * risk / 100, pq = d.qprec == null || d.qprec === "auto" ? 3 : +d.qprec, k = 10 ** pq;
  let qty = rk ? Math.floor(riskAmt / rk / lot * k) / k * lot : 0; const maxQ = en ? acct * lev / en : qty; if (qty > maxQ) qty = Math.floor(maxQ * k) / k;   // alavancagem limita o tamanho
  return {en, tg, st, rr:rk ? Math.abs(tg - en) / rk : null, qty, win:qty * Math.abs(tg - en), loss:qty * rk, acct, pq}; }
function posLabel(ctx?, d?, x?, y?, lines?, bg?, fg?){ const sz = +d.txtSize || 12; ctx.save(); ctx.font = sz + "px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
  const lh = sz + 4, w = Math.max(...lines.map((l?) => ctx.measureText(l).width)) + 14, h = lines.length * lh + 8, cw = ctx.canvas.width / (window.devicePixelRatio || 1) || 1e4, bx = Math.max(2, Math.min(cw - w - 2, x - w / 2)), by = y - h / 2;
  ctx.fillStyle = bg; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 4); else ctx.rect(bx, by, w, h); ctx.fill();
  ctx.fillStyle = fg; lines.forEach((l?, i?) => ctx.fillText(l, bx + 7, by + 4 + lh / 2 + i * lh)); ctx.restore(); }
// @ts-expect-error -- troca de propósito a função global de outra parte (o app é um script só)
drawPos = function(ctx, pn, d, [a, b, c]: any, long?){
  if (!b || !c) return; const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), dd = pn.dec || 2, S = posStats(d), tc = d.tgtCol || "#089981", sc = d.stopCol || "#f23645";
  ctx.fillStyle = withOp(tc, d.tgtOp ?? .2); ctx.fillRect(x1, Math.min(a.y, b.y), x2 - x1, Math.abs(b.y - a.y));
  ctx.fillStyle = withOp(sc, d.stopOp ?? .2); ctx.fillRect(x1, Math.min(a.y, c.y), x2 - x1, Math.abs(c.y - a.y));
  ctx.save(); ctx.lineWidth = +d.lineW || 1; ctx.setLineDash(dashArr(d.lineDash || "solid")); ctx.strokeStyle = withOp(d.lineCol || "#787b86", d.lineOp ?? 1); stroke(ctx, [{x:x1, y:a.y}, {x:x2, y:a.y}]); ctx.restore();
  const show = d.always || selDraw === d || pn._hovId === d.id || d.id === "tmp"; if (!show) return;   // passar o mouse mostra as informações, como selecionado
  const on = (k?) => posSt(d).includes(k), dist = (v?) => Math.abs(v - S.en), pc = (v?) => (S.en ? dist(v) / S.en * 100 : 0), tk = (v?) => fmt(Math.round(dist(v) * 10 ** dd), 0), fg = d.txtCol || "#ffffff";
  const last = pn.bars && pn.bars.length ? pn.bars[pn.bars.length - 1].close : S.en, pnl = (long ? last - S.en : S.en - last) * S.qty, comp = d.compact;
  const side = (lab?, v?, amt?) => { const k = lab === "Alvo" ? "tp" : "sl", parts = [];
    if (on(k + "Off")) parts.push(fmt(dist(v), dd)); if (on(k + "Pct")) parts.push("(" + fmt(pc(v), comp ? 2 : 3) + "%)"); if (on(k + "Ticks")) parts.push(tk(v));
    let s = (comp ? "" : t(lab) + ": ") + parts.join(" "); if (on(k + "Amt")) s += (parts.length ? (comp ? " " : ", ") : "") + (comp ? "" : t("Valor") + ": ") + fmt(amt, 2); return parts.length || on(k + "Amt") ? [s] : []; };
  const T = side("Alvo", S.tg, S.acct + S.win), L = side("Stop", S.st, S.acct - S.loss);
  if (T.length) posLabel(ctx, d, (x1 + x2) / 2, b.y + (long ? -14 : 14), T, tc, fg);
  if (L.length) posLabel(ctx, d, (x1 + x2) / 2, c.y + (long ? 14 : -14), L, sc, fg);
  const mid = [], m1 = []; if (on("pnl")) m1.push((comp ? "" : t("P&L aberto") + ": ") + fmt(pnl, 2)); if (on("qty")) m1.push((comp ? "" : t("Qtd") + ": ") + fmt(S.qty, S.pq)); if (m1.length) mid.push(m1.join(", "));
  if (on("rr")) mid.push((comp ? "" : t("Razão risco/retorno") + ": ") + (S.rr == null ? t("indisponível") : fmt(S.rr, 2)));
  if (mid.length) posLabel(ctx, d, (x1 + x2) / 2, a.y + (long ? 20 : -20), mid, pnl >= 0 ? tc : sc, fg);
};
/* janela como no TradingView (prints 72–75): aba Valores e aba Estilo */
const posInputs = (box?, pn?, d?, ch?) => { const dd = pn.dec || 2, tick = 1 / 10 ** dd, long = d.type === "long";
  box.appendChild(CK.row(t("Tamanho da conta"), CK.num(d.acct ?? 1000, (v?) => { d.acct = Math.max(0, v); ch(); }, "any", 120), CK.sel([["", t("Padrão")], ["USD", "USD"], ["USDT", "USDT"], ["BRL", "BRL"], ["EUR", "EUR"]], d.cur || "", (v?) => { d.cur = v; ch(); })));
  box.appendChild(CK.row(t("Tamanho do lote"), CK.num(+d.lot || 1, (v?) => { d.lot = Math.max(1e-9, v); ch(); }, "any", 120)));
  box.appendChild(CK.row(t("Risco"), CK.num(d.risk ?? 25, (v?) => { d.risk = Math.max(0, v); ch(); }, "any", 120), CK.sel([["%", "%"], ["$", t("Moeda")]], d.riskMode || "%", (v?) => { d.riskMode = v; ch(); })));
  box.appendChild(CK.row(t("Preço de entrada"), CK.num(+d.p1.p.toFixed(dd), (v?) => { const dt = v - d.p1.p; d.p1.p = v; d.p2.p += dt; d.p3.p += dt; ch(); }, "any", 120)));
  box.appendChild(CK.row(t("Alavancagem"), CK.num(+d.lev || 10000, (v?) => { d.lev = Math.max(1, v); ch(); }, "any", 120)));
  [["Nível de lucro", "p2", long ? 1 : -1], ["Nível de stop", "p3", long ? -1 : 1]].forEach(([lab, k, sg]: any[]) => { box.appendChild(CK.h(t(lab)));
    box.appendChild(CK.row(t("Ticks"), CK.num(Math.round(Math.abs(d[k].p - d.p1.p) / tick), (v?) => { d[k].p = d.p1.p + sg * Math.abs(v) * tick; ch(); }, "1", 120)));
    box.appendChild(CK.row(t("Preço"), CK.num(+d[k].p.toFixed(dd), (v?) => { d[k].p = v; ch(); }, "any", 120))); });
  box.appendChild(CK.row(t("Precisão de quant."), CK.sel([["auto", t("Padrão")], ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n?) => [String(n), n ? "0," + "0".repeat(n - 1) + "1" : "1"])], d.qprec == null ? "auto" : String(d.qprec), (v?) => { d.qprec = v === "auto" ? null : +v; ch(); }))); };
const posStyle = (box?, pn?, d?, ch?) => {
  box.appendChild(CK.row(t("Linhas"), CK.line(() => ({c:d.lineCol || "#787b86", op:d.lineOp ?? 1, w:+d.lineW || 1, dash:d.lineDash || "solid"}), (v?) => { if (v.c) d.lineCol = v.c; if (v.op != null) d.lineOp = v.op; if (v.w) d.lineW = v.w; if (v.dash) d.lineDash = v.dash; ch(); })));
  box.appendChild(CK.row(t("Cor de stop"), CK.color(() => [d.stopCol || "#f23645", d.stopOp ?? .2], (c?, op?) => { d.stopCol = c; if (op != null) d.stopOp = op; ch(); }, true)));
  box.appendChild(CK.row(t("Cor do alvo"), CK.color(() => [d.tgtCol || "#089981", d.tgtOp ?? .2], (c?, op?) => { d.tgtCol = c; if (op != null) d.tgtOp = op; ch(); }, true)));
  box.appendChild(CK.row(t("Texto"), CK.color(() => [d.txtCol || "#ffffff", 1], (c?) => { d.txtCol = c; ch(); }), CK.sel([10, 11, 12, 14, 16, 20].map((s?) => [s, s]), +d.txtSize || 12, (v?) => { d.txtSize = +v; ch(); })));
  box.appendChild(CK.check(t("Legendas de preços"), d.axis !== false, (v?) => { d.axis = v; ch(); }));
  box.appendChild(CK.h("Info"));
  const get = () => posSt(d);
  box.appendChild(CK.row(t("Estatísticas"), CK.multi(POS_STATS.map(([k, lab]) => ({lab:t(lab), get:() => get().includes(k), set:(v?) => { d.pstats = POS_STATS.map((x?) => x[0]).filter((x?) => x === k ? v : get().includes(x)); }})), t("Ocultados"), ch)));
  box.appendChild(CK.check(t("Modo de estatísticas compactas"), d.compact, (v?) => { d.compact = v; ch(); }));
  box.appendChild(CK.check(t("Sempre mostrar estatísticas"), d.always, (v?) => { d.always = v; ch(); })); };
["long", "short"].forEach((k?) => Object.assign(TD[k], {cfgTabs:[["Valores", posInputs]], cfgStyle:posStyle, noLine:true, noAxis:true, coords:() => []}));

/* ---------- nomes, ícones e grupo ---------- */
Object.assign(TOOL_NAMES, {pricerange:"Faixa de preço", daterange:"Faixa de datas", datepricerange:"Faixa de data e preço", forecast:"Previsão de posição",
  sector:"Setor", avwap:"VWAP ancorada", fixedvp:"Perfil de volume de faixa fixa", anchoredvp:"Perfil de volume ancorado",
  barspattern:"Padrão de barras", ghostfeed:"Feed fantasma"});
Object.assign(TI, {
  pricerange:'<svg viewBox="0 0 18 18"><path d="M3 3h12M3 15h12M9 4v10M7 6l2-2 2 2M7 12l2 2 2-2"/></svg>',
  daterange:'<svg viewBox="0 0 18 18"><path d="M3 3v12M15 3v12M4 9h10M6 7L4 9l2 2M12 7l2 2-2 2"/></svg>',
  datepricerange:'<svg viewBox="0 0 18 18"><rect x="3" y="3" width="12" height="12"/><path d="M9 5v8M5 9h8"/></svg>',
  forecast:'<svg viewBox="0 0 18 18"><path d="M3 14l11-9"/><circle cx="3" cy="14" r="1.6"/><circle cx="14" cy="5" r="1.6"/><path d="M11 13h5" stroke-dasharray="2 2"/></svg>',
  sector:'<svg viewBox="0 0 18 18"><path d="M3 15L15 9A12 12 0 0 0 9 3z"/></svg>',
  avwap:'<svg viewBox="0 0 18 18"><path d="M3 4v11"/><path d="M3 10c3 0 4-4 7-4s3 3 5 2"/><circle cx="3" cy="10" r="1.6"/></svg>',
  fixedvp:'<svg viewBox="0 0 18 18"><path d="M3 3v12M15 3v12"/><path d="M4 5h6M4 8h9M4 11h5M4 14h3"/></svg>',
  anchoredvp:'<svg viewBox="0 0 18 18"><path d="M3 3v12"/><path d="M4 5h6M4 8h10M4 11h5M4 14h3"/><circle cx="3" cy="15" r="1.4"/></svg>',
  barspattern:'<svg viewBox="0 0 18 18"><path d="M4 4v8M3 6h1M4 10h1M9 6v9M8 8h1M9 13h1M14 3v7M13 5h1M14 8h1"/></svg>',
  ghostfeed:'<svg viewBox="0 0 18 18"><rect x="3" y="8" width="3" height="5" opacity=".6"/><rect x="8" y="5" width="3" height="5" opacity=".6"/><rect x="13" y="3" width="3" height="4" opacity=".6"/><path d="M4.5 6v9M9.5 3v9M14.5 2v7"/></svg>'
});
(function(){
  const iPos = TOOL_GROUPS.findIndex((g?) => g[0] === "pos"); [ "pos", "meas" ].forEach((id?) => { const k = TOOL_GROUPS.findIndex((g?) => g[0] === id); if (k >= 0) TOOL_GROUPS.splice(k, 1); });
  const grp = ["proj", "Previsão e medição", ["§Previsão", "long", "short", "forecast", "barspattern", "ghostfeed", "sector",
    "§Baseadas em volume", "avwap", "fixedvp", "anchoredvp", "§Medidores", "pricerange", "daterange", "datepricerange", "measure"]];
  TOOL_GROUPS.splice(iPos >= 0 ? iPos : TOOL_GROUPS.length, 0, grp);
})();
