/* ======================================================================
   Desenhos — rodada 6: texto e notas.
   Nota, Nota de preço, Alfinete, Tabela, Balão, Rótulo de preço, Placa, Bandeira e Imagem (arquivo local).
   Opções e padrões no estilo do TradingView: menu "Texto e notas"
   e "Conteúdo"; janelas de configurações de cada uma. Post, Ideia e Comentário ficam de fora (dependem da rede social).
   Geometria, ícones e código próprios.
   ====================================================================== */
const R6_FONT = (d?, def?) => (d.italic ? "italic " : "") + (d.bold ? "bold " : "") + (+d.tsize || def || 14) + "px -apple-system,Segoe UI,Roboto,sans-serif";
const r6Lines = (d?, ph?) => String(d.text || ph || "").split("\n");
function rrect(ctx?, x?, y?, w?, h?, r?){ ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
/* quebra de linhas por largura (Balão com "Quebrar texto") */
function wrapLines(ctx?, L?, maxW?){ const out = []; L.forEach((l?) => { let cur = ""; l.split(" ").forEach((w?) => { const tr = cur ? cur + " " + w : w; if (cur && ctx.measureText(tr).width > maxW){ out.push(cur); cur = w; } else cur = tr; }); out.push(cur); }); return out; }
/* caixa de texto: devolve {x, y, w, h}; ax/ay = canto de referência; place: "above" (centro acima), "right" etc. */
function textBox(ctx?, d?, L?, x?, y?, o?){ ctx.save(); ctx.setLineDash([]); ctx.font = R6_FONT(d, o.size); ctx.textBaseline = "middle"; ctx.textAlign = "left";
  const sz = +d.tsize || o.size || 14, lh = sz + 5, pad = o.pad ?? 8, w = Math.max(...L.map((l?) => ctx.measureText(l).width), o.minW || 0) + pad * 2, h = L.length * lh + pad * 2 - 4;
  const bx = o.cx ? x - w / 2 : x, by = o.above ? y - h : y;
  if (o.bg){ ctx.fillStyle = o.bg; rrect(ctx, bx, by, w, h, o.r ?? 4); ctx.fill(); }
  if (o.brd){ ctx.strokeStyle = o.brd; ctx.lineWidth = 1; rrect(ctx, bx + .5, by + .5, w - 1, h - 1, o.r ?? 4); ctx.stroke(); }
  ctx.fillStyle = o.fg; const al = o.align || "left"; ctx.textAlign = al;
  L.forEach((l?, i?) => ctx.fillText(l, al === "center" ? bx + w / 2 : al === "right" ? bx + w - pad : bx + pad, by + pad + lh / 2 - 2 + i * lh));
  ctx.restore(); return {x:bx, y:by, w, h}; }
const inBox = (b?, x?, y?, tol?) => b && x >= b.x - tol && x <= b.x + b.w + tol && y >= b.y - tol && y <= b.y + b.h + tol;
/* aba Texto (como no TradingView): cor (opcional), tamanho, B, I e a caixa; extra(box) acrescenta linhas */
function r6TextTab(o?){ return (box?, pane?, d?, ch?) => {
  const ta = CK.el("textarea", "dtxt"); ta.rows = 4; ta.placeholder = t("Adicionar texto"); ta.value = d.text || ""; ta.addEventListener("input", () => { d.text = ta.value; ch(); });
  box.append(CK.row(null, o.noColor ? null : CK.color(() => [d.tcolor || o.color || d.color || TD[d.type].color, 1], (c?) => { d.tcolor = c; ch(); }),
    CK.sel([10, 11, 12, 14, 16, 20, 24, 28, 32, 40].map((s?) => [s, s]), +d.tsize || o.size, (v?) => { d.tsize = +v; ch(); }),
    CK.tog("<b>B</b>", d.bold, (v?) => { d.bold = v; ch(); }), CK.tog("<i>I</i>", d.italic, (v?) => { d.italic = v; ch(); })), ta);
  if (o.extra) o.extra(box, pane, d, ch);
  return ta; }; }
const openText = (pn?, d?) => setTimeout(() => openDrawCfg(pn, d, true), 50);
const R6 = {noLine:true, noAxis:true, noFillRow:true, noText:true, noWidth:true, noDash:true};
const colRow = (lab?, k?, def?, d?, ch?) => CK.row(t(lab), CK.color(() => [d[k] || def, 1], (c?) => { d[k] = c; ch(); }));

/* ---------- Nota: ponto + caixa de texto acima (fundo escuro, borda opcional, linha até o ponto) ---------- */
TD.note = {...R6, n:1, color:"#2962ff",
  draw(ctx, pn, d, [a]: any){ const L = r6Lines(d, t("Nota")), up = 26;
    ctx.save(); ctx.strokeStyle = d.lineCol || "#e0e3eb"; ctx.lineWidth = 1; ctx.setLineDash([]); stroke(ctx, [a, {x:a.x, y:a.y - up}]);
    ctx.fillStyle = d.lineCol || "#e0e3eb"; ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, 7); ctx.fill(); ctx.restore();
    d._bx = textBox(ctx, d, L, a.x, a.y - up, {cx:true, above:true, size:14, bg:d.bgOn === false ? null : withOp(d.bg || "#1e222d", d.bgOp ?? .95), brd:d.brdOn ? d.brd || "#434651" : null,
      fg:d.text ? d.tcolor || d.color || "#2962ff" : withOp(d.tcolor || d.color || "#2962ff", .5)}); },
  hit(pn, d, [a]: any, x?, y?, tol?){ return Math.hypot(x - a.x, y - a.y) < tol + 5 || inBox(d._bx, x, y, tol); },
  cfgTop(box?, pane?, d?, ch?){
    const bb = CK.check(t("Fundo do rótulo"), d.bgOn !== false, (v?) => { d.bgOn = v; ch(); }), bc = CK.color(() => [d.bg || "#1e222d", d.bgOp ?? .95], (c?, op?) => { d.bg = c; d.bgOp = op; ch(); }, true);
    box.appendChild(CK.row(null, bb, bc)); CK.dep(bb, bc);
    const rb = CK.check(t("Borda do rótulo"), !!d.brdOn, (v?) => { d.brdOn = v; ch(); }), rc = CK.color(() => [d.brd || "#2962ff", 1], (c?) => { d.brd = c; ch(); });
    box.appendChild(CK.row(null, rb, rc)); CK.dep(rb, rc);
    box.appendChild(colRow("Cor da linha", "lineCol", "#787b86", d, () => ch()));
    box.appendChild(colRow("Marcador", "color", "#2962ff", d, ch)); },
  textTab:r6TextTab({color:null, size:14}), after:openText};

/* ---------- Nota de preço: linha do ponto ao rótulo com o preço do ponto; texto acima/abaixo do rótulo ---------- */
TD.pricenote = {...R6, n:2, color:"#2962ff",
  draw(ctx, pn, d, [a, b]: any){ const c = d.color || "#2962ff"; ctx.save(); ctx.setLineDash([]); ctx.strokeStyle = d.lineCol || c; ctx.lineWidth = 1;
    if (b) stroke(ctx, [a, b]); ctx.fillStyle = d.lineCol || c; ctx.beginPath(); ctx.arc(a.x, a.y, 3.5, 0, 7); ctx.fill(); ctx.restore();
    if (!b) return; const lf = {tsize:d.lsize || 12, bold:d.lbold, italic:d.lital};
    const lb = textBox(ctx, lf, [fmt(d.p1.p, pn.dec || 2)], b.x, b.y - ((+d.lsize || 12) + 13) / 2, {size:12, cx:true, above:false, pad:6, r:3, bg:d.lbg || c, brd:d.lbrd || c, fg:d.lcol || "#ffffff"});
    d._lb = lb;
    d._tb = null; if (d.text){ const top = (d.valign || "top") === "top", L = r6Lines(d);
      const al = d.halign || "center", x = al === "left" ? lb.x : al === "right" ? lb.x + lb.w : lb.x + lb.w / 2;
      ctx.save(); ctx.font = R6_FONT(d, 14); const tw = Math.max(...L.map((l?) => ctx.measureText(l).width)) + 16; ctx.restore();
      d._tb = textBox(ctx, d, L, al === "left" ? x : al === "right" ? x - tw : x, top ? lb.y - 2 : lb.y + lb.h + 2, {size:14, cx:al === "center", above:top, pad:8, fg:d.tcolor || c, align:al}); } },
  hit(pn, d, [a, b]: any, x?, y?, tol?){ return b && (nearSeg(x, y, a, b, tol) || inBox(d._lb, x, y, tol) || inBox(d._tb, x, y, tol)); },
  cfgTop(box?, pane?, d?, ch?){ const dc = d.color || "#2962ff";
    box.appendChild(CK.row(t("Texto do rótulo"), CK.color(() => [d.lcol || "#ffffff", 1], (c?) => { d.lcol = c; ch(); }),
      CK.sel([10, 11, 12, 14, 16, 20].map((s?) => [s, s]), +d.lsize || 12, (v?) => { d.lsize = +v; ch(); }),
      CK.tog("<b>B</b>", d.lbold, (v?) => { d.lbold = v; ch(); }), CK.tog("<i>I</i>", d.lital, (v?) => { d.lital = v; ch(); })));
    box.appendChild(colRow("Fundo do rótulo", "lbg", dc, d, ch)); box.appendChild(colRow("Borda do rótulo", "lbrd", dc, d, ch));
    box.appendChild(CK.row(t("Cor da linha"), CK.color(() => [d.lineCol || d.color || "#2962ff", 1], (c?) => { d.lineCol = c; d.color = c; ch(); }))); },
  textTab:r6TextTab({color:"#2962ff", size:14, extra(box?, pane?, d?, ch?){
    box.appendChild(CK.row(t("Alinhamento do texto"), CK.sel([["top", t("Acima")], ["bottom", t("Abaixo")]], d.valign || "top", (v?) => { d.valign = v; ch(); }),
      CK.sel([["left", t("Esquerda")], ["center", t("Centro")], ["right", t("Direita")]], d.halign || "center", (v?) => { d.halign = v; ch(); }))); }})};

/* ---------- Alfinete: marcador de mapa; o texto aparece num balão acima ---------- */
function pinShape(ctx?, x?, y?, col?){ ctx.save(); ctx.setLineDash([]); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x - 4, y - 7, x - 9, y - 11, x - 9, y - 17);
  ctx.arc(x, y - 17, 9, Math.PI, 0); ctx.bezierCurveTo(x + 9, y - 11, x + 4, y - 7, x, y); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x, y - 17, 3.5, 0, 7); ctx.fill(); ctx.restore(); }
TD.pin = {...R6, n:1, color:"#2962ff",
  draw(ctx, pn, d, [a]: any){ pinShape(ctx, a.x, a.y, d.color || "#2962ff"); d._bx = null;
    if (d.text) d._bx = textBox(ctx, d, r6Lines(d), a.x, a.y - 32, {cx:true, above:true, size:14, bg:withOp("#1e222d", .95), brd:withOp(d.color || "#2962ff", .8), fg:d.tcolor || d.color || "#2962ff"}); },
  hit(pn, d, [a]: any, x?, y?, tol?){ return (Math.abs(x - a.x) < 10 + tol && y <= a.y + tol && y >= a.y - 28 - tol) || inBox(d._bx, x, y, tol); },
  cfgTop(box?, pane?, d?, ch?){ box.appendChild(colRow("Rótulo", "color", "#2962ff", d, ch)); },
  textTab:r6TextTab({color:null, size:14}), after:openText};

/* ---------- Tabela: canto superior esquerdo no ponto; células editadas na aba "Células" ---------- */
const tblCells = (d?) => d.cells || (d.cells = [["", "", ""], ["", "", ""], ["", "", ""]]);
TD.table = {...R6, n:1, color:"#d1d4dc", coords:() => [],
  draw(ctx, pn, d, [a]: any){ const C = tblCells(d), nr = C.length, nc = Math.max(...C.map((r?) => r.length)), sz = +d.tsize || 14, rh = sz + 14;
    ctx.save(); ctx.setLineDash([]); ctx.font = R6_FONT(d, 14); ctx.textBaseline = "middle";
    const cw = []; for (let j = 0; j < nc; j++) cw.push(Math.max(70, ...C.map((r?) => ctx.measureText(r[j] || "").width + 16)));
    const W = cw.reduce((s?, v?) => s + v, 0), H = nr * rh;
    ctx.fillStyle = withOp(d.bg || "#000000", d.bgOp ?? 1); ctx.fillRect(a.x, a.y, W, H);
    ctx.strokeStyle = d.brd || "#4a4a4a"; ctx.lineWidth = 1; ctx.strokeRect(a.x + .5, a.y + .5, W - 1, H - 1);
    let x = a.x; for (let j = 1; j < nc; j++){ x += cw[j - 1]; stroke(ctx, [{x:Math.round(x) + .5, y:a.y}, {x:Math.round(x) + .5, y:a.y + H}]); }
    for (let i = 1; i < nr; i++) stroke(ctx, [{x:a.x, y:Math.round(a.y + i * rh) + .5}, {x:a.x + W, y:Math.round(a.y + i * rh) + .5}]);
    const al = d.talign || "left"; ctx.textAlign = al; ctx.fillStyle = d.tcolor || "#d1d4dc";
    C.forEach((r?, i?) => { let cx = a.x; for (let j = 0; j < nc; j++){ const s = r[j] || ""; if (s) ctx.fillText(s, al === "center" ? cx + cw[j] / 2 : al === "right" ? cx + cw[j] - 8 : cx + 8, a.y + i * rh + rh / 2); cx += cw[j]; } });
    ctx.restore(); d._bx = {x:a.x, y:a.y, w:W, h:H}; },
  hit(pn, d, [a]: any, x?, y?, tol?){ return inBox(d._bx || {x:a.x, y:a.y, w:210, h:84}, x, y, tol); },
  cfgTabs:[["Células", (box?, pane?, d?, ch?) => {
    const C = tblCells(d), nc = () => Math.max(...C.map((r?) => r.length)), redo = () => { ch(); box.innerHTML = ""; TD.table.cfgTabs[0][1](box, pane, d, ch); };
    const g = CK.el("div", "dtbl"); g.style.cssText = "display:grid;gap:4px;grid-template-columns:repeat(" + nc() + ",minmax(60px,1fr));margin:4px 0 10px";
    C.forEach((r?, i?) => { for (let j = 0; j < nc(); j++){ const inp = CK.el("input"); inp.type = "text"; inp.value = r[j] || ""; inp.style.minWidth = 0; inp.dataset.cell = i + "," + j;
      inp.addEventListener("input", () => { r[j] = inp.value; ch(); }); g.appendChild(inp); } });
    const bt = (lab?, fn?) => { const b = CK.el("button", "tb"); b.textContent = lab; b.onclick = () => { fn(); redo(); }; return b; };
    box.append(g, CK.row(t("Linhas"), bt("+", () => C.push(Array(nc()).fill(""))), bt("−", () => { if (C.length > 1) C.pop(); })),
      CK.row(t("Colunas"), bt("+", () => C.forEach((r?) => { while (r.length < nc()) r.push(""); r.push(""); })), bt("−", () => { if (nc() > 1) C.forEach((r?) => { r.length = Math.min(r.length, nc() - 1); }); }))); }]],
  cfgTop(box?, pane?, d?, ch?){
    box.appendChild(CK.row(t("Fundo"), CK.color(() => [d.bg || "#000000", d.bgOp ?? 1], (c?, op?) => { d.bg = c; d.bgOp = op; ch(); }, true)));
    box.appendChild(colRow("Borda", "brd", "#4a4a4a", d, ch));
    box.appendChild(CK.row(t("Texto"), CK.color(() => [d.tcolor || "#d1d4dc", 1], (c?) => { d.tcolor = c; ch(); }), CK.sel([10, 11, 12, 14, 16, 20, 24].map((s?) => [s, s]), +d.tsize || 14, (v?) => { d.tsize = +v; ch(); })));
    box.appendChild(CK.row(t("Alinhamento do texto"), CK.sel([["left", t("Esquerda")], ["center", t("Centro")], ["right", t("Direita")]], d.talign || "left", (v?) => { d.talign = v; ch(); }))); },
  after:openText};

/* ---------- Balão: ponta no 1º ponto, caixa no 2º ---------- */
TD.callout = {...R6, n:2, color:"#00897b", noStyle:true, noWidth:false,
  draw(ctx, pn, d, [a, b]: any){ if (!b) return; const ph = !d.text, L0 = r6Lines(d, t("Adicionar texto"));
    ctx.save(); ctx.font = R6_FONT(d, 14); const L = d.wrap ? wrapLines(ctx, L0, 200) : L0; ctx.restore();
    const bg = withOp(d.bg || "#00897b", d.bgOp ?? .85), bc = d.brd || "#00acc1";
    ctx.save(); ctx.font = R6_FONT(d, 14); const sz = +d.tsize || 14, lh = sz + 5, w = Math.max(...L.map((l?) => ctx.measureText(l).width)) + 20, h = L.length * lh + 12; ctx.restore();
    const bx = b.x - w / 2, by = b.y - h / 2, cx = b.x, cy = b.y, ang = Math.atan2(a.y - cy, a.x - cx), bw = Math.min(w, h) * .3;
    const l1 = {x:cx + Math.cos(ang + Math.PI / 2) * bw, y:cy + Math.sin(ang + Math.PI / 2) * bw}, l2 = {x:cx - Math.cos(ang + Math.PI / 2) * bw, y:cy - Math.sin(ang + Math.PI / 2) * bw};
    ctx.save(); ctx.setLineDash(d.dash === "dashed" ? [6, 4] : d.dash === "dotted" ? [2, 3] : []); ctx.fillStyle = bg; ctx.strokeStyle = bc; ctx.lineWidth = +d.width || 1;
    ctx.beginPath(); ctx.moveTo(l1.x, l1.y); ctx.lineTo(a.x, a.y); ctx.lineTo(l2.x, l2.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    rrect(ctx, bx, by, w, h, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(l1.x, l1.y); ctx.lineTo(a.x, a.y); ctx.lineTo(l2.x, l2.y); ctx.closePath(); ctx.fill();   // tampa a borda da caixa na base da ponta
    ctx.restore();
    textBox(ctx, d, L, bx, by, {size:14, pad:10, fg:ph ? withOp(d.tcolor || "#ffffff", .6) : d.tcolor || "#ffffff"}); d._bx = {x:bx, y:by, w, h}; },
  hit(pn, d, [a, b]: any, x?, y?, tol?){ return b && (inBox(d._bx, x, y, tol) || nearSeg(x, y, a, b, tol + 4)); },
  textTab:r6TextTab({color:"#ffffff", size:14, extra(box?, pane?, d?, ch?){
    box.appendChild(CK.row(t("Fundo"), CK.color(() => [d.bg || "#00897b", d.bgOp ?? .85], (c?, op?) => { d.bg = c; d.bgOp = op; ch(); }, true)));
    box.appendChild(CK.row(t("Borda"), CK.line(() => ({c:d.brd || "#00acc1", op:1, w:+d.width || 1, dash:d.dash}), (v?) => { if (v.c) d.brd = v.c; if (v.w) d.width = v.w; if (v.dash) d.dash = v.dash; ch(); }, {widths:[1, 2, 3, 4]})));
    box.appendChild(CK.check(t("Quebrar texto"), !!d.wrap, (v?) => { d.wrap = v; ch(); })); }}), after:openText};

/* ---------- Rótulo de preço: caixa com o preço e ponta no ponto ---------- */
TD.pricelabel = {...R6, n:1, color:"#2962ff", noTextBox:true,
  draw(ctx, pn, d, [a]: any){ const c = d.bg || d.color || "#2962ff", L = [fmt(d.p1.p, pn.dec || 2)];
    ctx.save(); ctx.font = R6_FONT({tsize:d.tsize || 14}, 14); const w = ctx.measureText(L[0]).width + 16, h = (+d.tsize || 14) + 12; ctx.restore();
    const bx = a.x + 8, by = a.y - h - 6;
    ctx.save(); ctx.setLineDash([]); ctx.fillStyle = c; ctx.strokeStyle = d.brd || c; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(bx + 4, by + h); ctx.lineTo(bx + 14, by + h); ctx.closePath(); ctx.fill(); ctx.stroke();
    rrect(ctx, bx, by, w, h, 3); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(bx + 4, by + h - 1); ctx.lineTo(bx + 14, by + h - 1); ctx.closePath(); ctx.fill(); ctx.restore();
    textBox(ctx, {tsize:d.tsize || 14}, L, bx, by, {size:14, pad:8, fg:d.tcolor || "#ffffff"}); d._bx = {x:bx, y:by, w, h}; },
  hit(pn, d, [a]: any, x?, y?, tol?){ return Math.hypot(x - a.x, y - a.y) < tol + 4 || inBox(d._bx, x, y, tol); },
  cfgTop(box?, pane?, d?, ch?){
    box.appendChild(CK.row(t("Texto"), CK.color(() => [d.tcolor || "#ffffff", 1], (c?) => { d.tcolor = c; ch(); }), CK.sel([10, 11, 12, 14, 16, 20, 24].map((s?) => [s, s]), +d.tsize || 14, (v?) => { d.tsize = +v; ch(); })));
    box.appendChild(CK.row(t("Fundo"), CK.color(() => [d.bg || d.color || "#2962ff", 1], (c?) => { d.bg = c; d.color = c; ch(); })));
    box.appendChild(colRow("Borda", "brd", d.color || "#2962ff", d, ch)); }};

/* ---------- Placa: haste a partir da máxima/mínima da barra até a placa com o texto (e emoji opcional) ---------- */
const SIGN_EMOJI = ["🙂", "🚀", "🔥", "⭐", "💰", "📈", "📉", "⚠️", "✅", "❌", "🎯", "💡", "🐂", "🐻", "📌", "❗", "❓", "🔔", "⏰", "💎"];
function barAt(pn?, tm?){ const B = pn.bars || []; let lo = 0, hi = B.length - 1; if (!B.length) return null; while (lo < hi){ const m = (lo + hi + 1) >> 1; B[m].time <= tm ? lo = m : hi = m - 1; } return B[lo]; }
TD.signpost = {...R6, n:1, color:"#2962ff",
  draw(ctx, pn, d, [a]: any){ const c = d.color || "#2962ff", bar = barAt(pn, d.p1.t);
    let y0 = a.y; if (bar){ const yh = pn.series.priceToCoordinate(bar.high), yl = pn.series.priceToCoordinate(bar.low); if (yh != null && yl != null) y0 = a.y <= yh ? yh : a.y >= yl ? yl : a.y; }
    const up = a.y <= y0;
    ctx.save(); ctx.setLineDash([]); ctx.strokeStyle = c; ctx.lineWidth = 1; stroke(ctx, [{x:a.x, y:y0}, a]); ctx.restore();
    const L = r6Lines(d, t("Texto")); let bx;
    if (d.emojiOn){ ctx.save(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(a.x, a.y + (up ? -13 : 13), 13, 0, 7); ctx.fill(); ctx.font = "15px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(d.emoji || "🙂", a.x, a.y + (up ? -12 : 14)); ctx.restore(); }
    const off = d.emojiOn ? 28 : 0;
    bx = textBox(ctx, d, L, a.x, up ? a.y - off : a.y + off, {cx:true, above:up, size:12, pad:6, r:4, bg:c, fg:d.text ? "#ffffff" : withOp("#ffffff", .6)});
    d._bx = bx; d._pole = [{x:a.x, y:y0}, {x:a.x, y:a.y}]; },
  hit(pn, d, [a]: any, x?, y?, tol?){ return inBox(d._bx, x, y, tol) || (d._pole && nearSeg(x, y, d._pole[0], d._pole[1], tol)) || Math.hypot(x - a.x, y - a.y) < tol + 13; },
  cfgTop(box?, pane?, d?, ch?){ const cb = CK.check(t("Emoji"), !!d.emojiOn, (v?) => { d.emojiOn = v; ch(); }), es = CK.sel(SIGN_EMOJI.map((e?) => [e, e]), d.emoji || "🙂", (v?) => { d.emoji = v; ch(); });
    box.appendChild(CK.row(null, cb, es, CK.color(() => [d.color || "#2962ff", 1], (c?) => { d.color = c; ch(); }))); CK.dep(cb, es); },
  textTab:r6TextTab({noColor:true, size:12}), after:openText};

/* ---------- Bandeira ---------- */
TD.flagmark = {...R6, n:1, color:"#2962ff", noTextBox:true,
  draw(ctx, pn, d, [a]: any){ const c = d.color || "#2962ff"; ctx.save(); ctx.setLineDash([]); ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 2;
    stroke(ctx, [{x:a.x, y:a.y}, {x:a.x, y:a.y - 22}]); ctx.beginPath(); ctx.moveTo(a.x, a.y - 22); ctx.lineTo(a.x + 15, a.y - 22); ctx.lineTo(a.x + 11, a.y - 17.5); ctx.lineTo(a.x + 15, a.y - 13); ctx.lineTo(a.x, a.y - 13); ctx.closePath(); ctx.fill(); ctx.restore(); },
  hit(pn, d, [a]: any, x?, y?, tol?){ return x >= a.x - tol && x <= a.x + 16 + tol && y >= a.y - 23 - tol && y <= a.y + tol; },
  cfgTop(box?, pane?, d?, ch?){ box.appendChild(colRow("Cor", "color", "#2962ff", d, ch)); }};

/* ---------- Imagem: arquivo local (até 2 MB), sem envio; fica no desenho (reduzida) ---------- */
const IMG_CACHE = new Map();
function imgOf(src?, sym?){ let im = IMG_CACHE.get(src); if (!im){ im = new Image(); im.onload = () => refreshDrawings(sym); im.src = src; IMG_CACHE.set(src, im); } return im.complete && im.naturalWidth ? im : null; }
function pickImage(cb?){ const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/png,image/jpeg,image/gif,image/webp,image/svg+xml";
  inp.onchange = () => { const f = inp.files[0]; if (!f) return cb(null);
    if (f.size > 2 * 1024 * 1024){ toast(t("Imagem maior que 2 MB")); return cb(null); }
    const fr = new FileReader(); fr.onload = () => { const im: any = new Image(); im.onload = () => { const k = Math.min(1, 800 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k)); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
      cb(Object.assign(shrinkCanvas(cv), {})); }; im.onerror = () => cb(null); im.src = fr.result; }; fr.readAsDataURL(f); };
  inp.click(); }
/* imagem dos desenhos: PNG só se for pequena; senão WebP, reduzindo até ~250 KB (o estado da conta tem limite de tamanho) */
const IMG_MAX = 250000;
function shrinkCanvas(cv?){
  let url = cv.toDataURL("image/png"); if (url.length <= IMG_MAX) return {src:url, w:cv.width, h:cv.height};
  for (const q of [.85, .75, .6]){ url = cv.toDataURL("image/webp", q); if (url.length <= IMG_MAX) return {src:url, w:cv.width, h:cv.height}; }
  const k = Math.sqrt(IMG_MAX / url.length) * .95, c2 = document.createElement("canvas");
  c2.width = Math.max(1, Math.round(cv.width * k)); c2.height = Math.max(1, Math.round(cv.height * k)); c2.getContext("2d").drawImage(cv, 0, 0, c2.width, c2.height);
  return {src:c2.toDataURL("image/webp", .75), w:cv.width, h:cv.height};
}
/* 0.35.1: imagens grandes já salvas (e a cópia que ia no estilo lembrado) — o estado passava de 1 MB e a conta parava de receber as mudanças */
function shrinkSavedImages(){
  let ch = false;
  if (store.drawDefs && store.drawDefs.image && store.drawDefs.image.img){ delete store.drawDefs.image.img; delete store.drawDefs.image.iw; delete store.drawDefs.image.ih; ch = true; }
  const big = []; Object.values(store.drawings || {}).forEach((L?: any) => (L || []).forEach((d?) => { if (d && d.type === "image" && typeof d.img === "string" && d.img.length > IMG_MAX) big.push(d); }));
  if (ch && !big.length) save();
  big.forEach((d?) => { const im = new Image(); im.onload = () => { const cv = document.createElement("canvas"); cv.width = im.naturalWidth; cv.height = im.naturalHeight; cv.getContext("2d").drawImage(im, 0, 0);
    const r = shrinkCanvas(cv); if (r.src.length < d.img.length){ d.img = r.src; save(); } }; im.src = d.img; });
}
setTimeout(() => { try { shrinkSavedImages(); } catch(e) {} }, 1500);
TD.image = {...R6, n:1, color:"#2962ff", noTextBox:true, coords:() => [],
  draw(ctx, pn, d, [a]: any){ const k = (+d.scale || 100) / 100, w = (d.iw || 160) * k * (d.iw > 320 ? 320 / d.iw : 1), h = (d.ih || 100) * k * (d.iw > 320 ? 320 / d.iw : 1);
    const im = d.img ? imgOf(d.img, pn.slot.symbol) : null; ctx.save();
    if (im){ ctx.globalAlpha = 1 - (d.transp ?? 0) / 100; ctx.drawImage(im, a.x, a.y, w, h); }
    else { ctx.setLineDash([4, 4]); ctx.strokeStyle = "#787b86"; ctx.strokeRect(a.x + .5, a.y + .5, w, h); ctx.fillStyle = "#787b86"; ctx.font = "12px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(t("Imagem"), a.x + w / 2, a.y + h / 2); }
    ctx.restore(); d._bx = {x:a.x, y:a.y, w, h}; },
  hit(pn, d, [a]: any, x?, y?, tol?){ return inBox(d._bx || {x:a.x, y:a.y, w:160, h:100}, x, y, tol); },
  cfgTop(box?, pane?, d?, ch?){ const b = CK.el("button", "tb"); b.textContent = t("Escolher arquivo…"); b.onclick = () => pickImage((r?) => { if (r){ d.img = r.src; d.iw = r.w; d.ih = r.h; ch(); } });
    box.appendChild(CK.row(t("Imagem"), b));
    box.appendChild(CK.row(t("Tamanho"), rangePct(d.scale || 100, 20, 300, (v?) => { d.scale = v; ch(); })));
    box.appendChild(CK.row(t("Transparência"), rangePct(d.transp ?? 0, 0, 100, (v?) => { d.transp = v; ch(); }))); },
  after(pn?, d?){ if (d.img) return; pickImage((r?) => { const sym = pn.slot.symbol; if (r){ d.img = r.src; d.iw = r.w; d.ih = r.h; save(); refreshDrawings(sym); }
    else { const L = drawsOf(sym), i = L.indexOf(d); if (i >= 0 && !d.img){ L.splice(i, 1); if (selDraw === d){ selDraw = null; objBar(null); } save(); refreshDrawings(sym); } } }); }};

/* Ctrl+V com uma imagem copiada: entra no gráfico ativo como desenho de imagem (como no TradingView), onde estava o cursor */
function imageFromBlob(blob?, cb?){ const fr = new FileReader(); fr.onload = () => { const im: any = new Image(); im.onload = () => { const k = Math.min(1, 800 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k)); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); cb(shrinkCanvas(cv)); }; im.onerror = () => cb(null); im.src = fr.result; }; fr.readAsDataURL(blob); }
document.addEventListener("paste", (e?) => {
  const a: any = document.activeElement; if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable || a.closest(".cm-editor, #pinePane, .modal.open"))) return;
  const items = [...((e.clipboardData && e.clipboardData.items) || [])], it = items.find((x?) => x.kind === "file" && /^image\//.test(x.type)); if (!it) return;
  const f = it.getAsFile(); if (!f) return; e.preventDefault(); e.stopPropagation();
  const pn = typeof panes !== "undefined" && panes[P.selected]; if (!pn) return;
  imageFromBlob(f, (r?) => { if (!r) return toast(t("Não deu para ler a imagem copiada"));
    const el = pn.body.getBoundingClientRect(), m = pn._lastXY && Date.now() - pn._lastXY.at < 120000 ? pn._lastXY : {x:el.width * .35, y:el.height * .3};
    const p = pn.fromXY(m.x, m.y); if (!p || p.t == null || p.p == null) return;
    pn.commit({id:uid(), type:"image", p1:{t:p.t, p:p.p}, img:r.src, iw:r.w, ih:r.h}); });
}, true);
/* ---------- nomes, ícones e grupo ---------- */
Object.assign(TOOL_NAMES, {note:"Nota", pricenote:"Nota de preço", pin:"Alfinete", table:"Tabela", callout:"Balão", pricelabel:"Rótulo de preço",
  signpost:"Placa", flagmark:"Bandeira", image:"Imagem"});
Object.assign(TI, {
  note:'<svg viewBox="0 0 18 18"><path d="M3 3h12v9H8l-3 3v-3H3z"/><path d="M6 6.5h6M6 9h4"/></svg>',
  pricenote:'<svg viewBox="0 0 18 18"><circle cx="4" cy="14" r="1.6"/><path d="M5 13l5-5"/><rect x="9" y="3" width="7" height="5" rx="1"/></svg>',
  pin:'<svg viewBox="0 0 18 18"><path d="M9 16c-3-4-5-6-5-9a5 5 0 0 1 10 0c0 3-2 5-5 9z"/><circle cx="9" cy="7" r="1.8"/></svg>',
  table:'<svg viewBox="0 0 18 18"><rect x="2.5" y="3.5" width="13" height="11"/><path d="M2.5 7.5h13M2.5 11h13M7 3.5v11M11.5 3.5v11"/></svg>',
  callout:'<svg viewBox="0 0 18 18"><rect x="6" y="3" width="10" height="7" rx="1.5"/><path d="M8 10l-5 5 7-5"/></svg>',
  pricelabel:'<svg viewBox="0 0 18 18"><rect x="6" y="3" width="10" height="7" rx="1"/><path d="M3 15l4-5h3"/></svg>',
  signpost:'<svg viewBox="0 0 18 18"><path d="M9 16V9"/><rect x="3.5" y="3" width="11" height="6" rx="1.5"/></svg>',
  flagmark:'<svg viewBox="0 0 18 18"><path d="M5 16V3h9l-2 3 2 3H5"/></svg>',
  image:'<svg viewBox="0 0 18 18"><rect x="2.5" y="3.5" width="13" height="11" rx="1"/><circle cx="6.5" cy="7" r="1.3"/><path d="M3 13l4-4 3 3 2-2 3 3"/></svg>'
});
(function(){ const k = TOOL_GROUPS.findIndex((g?) => g[0] === "txt");
  const grp = ["txt", "Texto e notas", ["§Texto e notas", "text", "note", "pricenote", "pin", "table", "callout", "pricelabel", "signpost", "flagmark", "§Conteúdo", "image"]];
  if (k >= 0) TOOL_GROUPS[k] = grp; else TOOL_GROUPS.push(grp); })();
/* ordem dos grupos como no TradingView: Cursor, Linhas, Fibonacci/Gann, Padrões, Previsão e medição,
   um grupo só com Pincéis + Setas + Formas, Texto e notas e, separada, a Régua como botão isolado */
(function(){ const g = (id?) => TOOL_GROUPS.find((x?) => x[0] === id), take = (id?) => { const k = TOOL_GROUPS.findIndex((x?) => x[0] === id); return k >= 0 ? TOOL_GROUPS.splice(k, 1)[0] : null; };
  const br = take("brushes"), ar = take("arrows"), sh = take("shapes"), proj = take("proj"), txt = take("txt");
  const ids = (id?) => (id ? id[2] : []).filter((x?) => x[0] !== "§");
  if (proj) proj[2] = proj[2].filter((x?) => x !== "measure");
  const merged = ["shapes", "Pincéis, setas e formas", ["§Pincéis"].concat(ids(br), ["§Setas"], ids(ar), ["§Formas"], ids(sh))];
  const iPat = TOOL_GROUPS.findIndex((x?) => x[0] === "pat");
  TOOL_GROUPS.splice(iPat + 1, 0, ...[proj, merged, txt].filter(Boolean));
  if (!g("meas")) TOOL_GROUPS.push(["meas", "Régua", ["measure"], {sepBefore:true}]); else g("meas")[3] = {sepBefore:true};
  /* Zoom: botão próprio logo abaixo da régua, como no TradingView */
  const im = TOOL_GROUPS.findIndex((x?) => x[0] === "meas"); if (!g("zoom")) TOOL_GROUPS.splice(im + 1, 0, ["zoom", "Zoom", ["zoomin"]]);
})();
