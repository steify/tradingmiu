/* ======================================================================
   Ferramentas de desenho adicionais, paleta de cores completa, configurações
   numa tela só e barra de atalhos do desenho selecionado.
   Geometria das ferramentas baseada no OpenCharts (MIT — © 2024 OpenCharts Contributors,
   github.com/cklawkc/opencharts), adaptada para este app.
   ====================================================================== */

/* ---------- cores ---------- */
function hexRgb(h?){ h = String(h || "#2962ff").replace("#", ""); if (h.length === 3) h = h.split("").map((c?) => c + c).join(""); const n = parseInt(h.slice(0, 6), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function withOp(col?, op?){ if (op == null || op >= 1) return col; const [r, g, b] = hexRgb(col); return "rgba(" + r + "," + g + "," + b + "," + Math.max(0, op) + ")"; }
const toHex = (r?, g?, b?) => "#" + [r, g, b].map((v?) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const mix = (col?, w?, k?) => { const [r, g, b] = hexRgb(col), t = w ? 255 : 0; return toHex(r + (t - r) * k, g + (t - g) * k, b + (t - b) * k); };
const PAL_GRAY = ["#ffffff","#d1d4dc","#b2b5be","#9598a1","#787b86","#5d606b","#434651","#2a2e39","#131722","#000000"];
const PAL_MAIN = ["#f23645","#ff9800","#ffeb3b","#4caf50","#089981","#00bcd4","#2962ff","#673ab7","#9c27b0","#e91e63"];
const PAL_ROWS = [[1, .8], [1, .6], [1, .4], [1, .2], [0, .2], [0, .4]].map(([w, k]) => PAL_MAIN.map((c?) => mix(c, w, k)));
let customCols = []; try { customCols = JSON.parse(localStorage.getItem("tm-cols") || "[]"); } catch(e) {}
/* painel de cores (como o do TradingView): cinzas, cores principais, tons, cores personalizadas (+) e opacidade */
/* paleta de cores (como no TradingView): cinzas e cores sólidas em cima, degradês separados embaixo, cor escolhida
   bem marcada, opacidade com o degradê da própria cor; opcionalmente espessura e estilo no mesmo painel.
   opts: {width, widths, onWidth, dash, onDash, pxList} */
function colorPop(anchor?, col?, op?, onChange?, opts?){
  opts = opts || {};
  if (reopenSame(anchor)){ popClosed.el = null; return null; }
  document.querySelectorAll(".cpop").forEach((p?) => p.remove());
  const pop = document.createElement("div"); pop.className = "cpop";
  const sw = (c?) => '<button class="sw' + (c.toLowerCase() === String(col).toLowerCase() ? " on" : "") + '" data-c="' + c + '"><i style="background:' + c + '"></i></button>';
  pop.innerHTML = '<div class="pr">' + PAL_GRAY.map(sw).join("") + '</div><div class="pr">' + PAL_MAIN.map(sw).join("") + '</div><div class="pgap"></div>' +
    PAL_ROWS.map((r?) => '<div class="pr">' + r.map(sw).join("") + "</div>").join("") +
    '<div class="sep"></div><div class="pr cust">' + customCols.map(sw).join("") + '<label class="add" title="' + t("Cor personalizada") + '">+<input type="color" value="' + (String(col).startsWith("#") ? col : "#2962ff") + '"></label></div>' +
    (op != null ? '<div class="oplbl">' + t("Opacidade") + '</div><div class="oprow"><span class="opslot"></span></div>' : "") +
    (opts.widths ? '<div class="oplbl">' + t("Espessura") + '</div>' + (opts.pxList ? '<select class="cwsel">' + opts.widths.map((w?) => '<option value="' + w + '"' + (+opts.width === w ? " selected" : "") + ">" + w + "px</option>").join("") + "</select>"
      : '<div class="cwrow">' + opts.widths.map((w?) => '<button data-w="' + w + '" class="' + (+opts.width === w ? "on" : "") + '"><svg viewBox="0 0 40 10"><path d="M4 5h32" stroke="currentColor" stroke-width="' + w + '"/></svg></button>').join("") + "</div>") : "") +
    (opts.onDash ? '<div class="oplbl">' + t("Estilo da linha") + '</div><div class="cwrow">' + DASHES.map(([v, da]) => '<button data-d="' + v + '" class="' + ((opts.dash || "solid") === v ? "on" : "") + '"><svg viewBox="0 0 40 10"><path d="M4 5h32" stroke="currentColor" stroke-width="2"' + (da ? ' stroke-dasharray="' + da + '"' : "") + "/></svg></button>").join("") + "</div>" : "");
  let osl = null; if (op != null){ const box: any = opSliderPct(() => col, op, (v?) => { op = v; onChange(col, op); }); osl = box._sl; pop.querySelector(".opslot").replaceWith(box); }
  const grad = () => { if (osl) osl._paint(); };
  const set = (c?) => { col = c; pop.querySelectorAll(".sw").forEach((b?: any) => b.classList.toggle("on", b.dataset.c === c)); grad(); onChange(col, op); };
  pop.addEventListener("pointerdown", (e?) => e.stopPropagation());
  pop.addEventListener("click", (e?) => { const b = e.target.closest(".sw"); if (b) set(b.dataset.c);
    const w = e.target.closest("[data-w]"); if (w && opts.onWidth){ pop.querySelectorAll("[data-w]").forEach((x?) => x.classList.toggle("on", x === w)); opts.onWidth(+w.dataset.w); }
    const dd = e.target.closest("[data-d]"); if (dd && opts.onDash){ pop.querySelectorAll("[data-d]").forEach((x?) => x.classList.toggle("on", x === dd)); opts.onDash(dd.dataset.d); } });
  const ws: any = pop.querySelector(".cwsel"); if (ws) ws.onchange = () => opts.onWidth && opts.onWidth(+ws.value);
  const ci: any = pop.querySelector('input[type=color]');
  ci.addEventListener("change", () => { const c = ci.value; if (!customCols.includes(c)){ customCols = [c, ...customCols].slice(0, 10); try { localStorage.setItem("tm-cols", JSON.stringify(customCols)); } catch(e) {} } set(c); });
  grad();
  /* Esc fecha só a paleta (a janela de trás continua aberta) */
  const esc = (e?) => { if (e.key !== "Escape") return; if (!pop.isConnected){ window.removeEventListener("keydown", esc, true); return; } e.preventDefault(); e.stopImmediatePropagation(); pop.remove(); window.removeEventListener("keydown", esc, true); };
  window.addEventListener("keydown", esc, true);
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect(), pr = pop.getBoundingClientRect();
  pop.style.left = Math.max(6, Math.min(innerWidth - pr.width - 6, r.left)) + "px";
  pop.style.top = (r.bottom + pr.height + 6 < innerHeight ? r.bottom + 6 : Math.max(6, r.top - pr.height - 6)) + "px";
  setTimeout(() => document.addEventListener("pointerdown", function cl(e?: any){ if (!pop.contains(e.target)){ if (anchor.contains(e.target)) popClosed = {t:Date.now(), el:e.target}; pop.remove(); document.removeEventListener("pointerdown", cl, true); } }, true), 0);
  return pop;
}
/* barra de opacidade (xadrez + degradê da cor): a bolinha encosta nas duas pontas (0% e 100%) */
function opSlider(getCol?, op?, onChange?, rev?){
  const w: any = document.createElement("div"); w.className = "opbar"; w.innerHTML = '<i class="opgr"></i><b class="opk"></b>'; w.tabIndex = 0;
  const k: any = w.querySelector(".opk"), g: any = w.querySelector(".opgr");
  const put = () => { const f = Math.max(0, Math.min(1, isFinite(+op) ? +op : 0)); k.style.left = "calc(" + (f * 100) + "% - 9px)";   /* 0.46.3: centro da bolinha vai de ponta a ponta */ };
  w._paint = () => { const c = getCol(); g.style.background = "linear-gradient(to " + (rev ? "left" : "right") + "," + withOp(c, 0) + "," + withOp(c, .999) + ")"; put(); };
  w._set = (v?) => { op = v; put(); };
  const at = (e?) => { const r = w.getBoundingClientRect(); op = Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width))) * 100) / 100; put(); onChange(op); };
  w.addEventListener("pointerdown", (e?) => { if (w.classList.contains("dis")) return; e.preventDefault(); e.stopPropagation(); w.setPointerCapture(e.pointerId); at(e);
    const mv = (ev?) => at(ev), up = () => { w.removeEventListener("pointermove", mv); w.removeEventListener("pointerup", up); w.removeEventListener("pointercancel", up); };
    w.addEventListener("pointermove", mv); w.addEventListener("pointerup", up); w.addEventListener("pointercancel", up); });
  w.addEventListener("keydown", (e?) => { const s = e.key === "ArrowRight" ? .01 : e.key === "ArrowLeft" ? -.01 : 0; if (!s) return; e.preventDefault(); op = Math.round(Math.max(0, Math.min(1, op + s)) * 100) / 100; put(); onChange(op); });
  w._paint(); return w;
}
/* barra de opacidade com o percentual ao lado: o campo pode ser digitado e acompanha a barra */
function pctField(get?, set?, min?, max?){ const w: any = document.createElement("span"); w.className = "pctf"; const i: any = document.createElement("input"); i.type = "number"; i.min = min ?? 0; i.max = max ?? 100; i.step = 1; i.value = Math.round(get());
  i.addEventListener("input", () => { const v = Math.max(+i.min, Math.min(+i.max, Math.round(+i.value || 0))); set(v); }); i.addEventListener("change", () => { i.value = Math.max(+i.min, Math.min(+i.max, Math.round(+i.value || 0))); });
  w.append(i, document.createTextNode("%")); w._upd = () => { if (document.activeElement !== i) i.value = Math.round(get()); }; return w; }
function opSliderPct(getCol?, op?, onChange?){ const box: any = document.createElement("span"); box.className = "oppair";
  let pf; const sl: any = opSlider(getCol, op, (v?) => { op = v; pf._upd(); onChange(v); });
  pf = pctField(() => op * 100, (v?) => { op = v / 100; sl._set(op); onChange(op); });
  box.append(sl, pf); box._sl = sl; return box; }
/* controle deslizante com o valor ao lado, editável — o mesmo do fundo (a bolinha vai de ponta a ponta);
   transparência: faixa da cor cheia até transparente */
function rangePct(val?, min?, max?, set?, unit?){ const box: any = document.createElement("span"); box.className = "oppair";
  const tr = unit == null && min === 0 && max === 100, span = Math.max(1, max - min); let v = val;
  const sl: any = opSlider(() => tr ? "#d1d4dc" : "#2962ff", (v - min) / span, (f?) => { v = Math.round(min + f * span); pf._upd(); set(v); }, tr);
  if (!tr){ const g: any = sl.querySelector(".opgr"); g.style.background = "#5d606b"; sl.style.background = "#5d606b"; }   /* cor fixa cinza, sem degradê */
  sl._paint = () => {};
  const pf: any = pctField(() => v, (x?) => { v = x; sl._set((x - min) / span); set(x); }, min, max); if (unit != null) pf.lastChild.textContent = unit;
  box.append(sl, pf); box._sl = sl; return box; }
/* amostra de cor com transparência (xadrez por baixo) */
const swatchBg = (c?, op?) => "linear-gradient(" + withOp(c, op ?? 1) + "," + withOp(c, op ?? 1) + "),repeating-conic-gradient(#3a3e4a 0 25%,#1e222d 0 50%) 0 0/8px 8px";

/* ---------- geometria ---------- */
const lineAt = (a?, b?, x?) => b.x === a.x ? null : a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x);
function extend(a?, b?, W?, back?){   // segmento a→b prolongado até a borda (e para trás, se back)
  if (b.x === a.x) return [{x:a.x, y:back ? -1e4 : a.y}, {x:b.x, y:b.y > a.y ? 1e4 : -1e4}];
  const xr = b.x > a.x ? W : 0, xl = b.x > a.x ? 0 : W;
  return [back ? {x:xl, y:lineAt(a, b, xl)} : a, {x:xr, y:lineAt(a, b, xr)}];
}
function stroke(ctx?, pts?){ ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke(); }
/* seleção só pelas linhas: o fundo não seleciona (fillHit sempre falso); fillHitAny = ponto dentro do polígono (formas sólidas, ex.: marcador de seta) */
function fillHit(..._a: any[]){ return false; }
function fillHitAny(x?, y?, P?){ let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++){ if ((P[i].y > y) !== (P[j].y > y) && x < (P[j].x - P[i].x) * (y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; } return c; }
/* ponta de seta aberta em "V" (como no TradingView), com a mesma cor e espessura da linha */
function arrowHead(ctx?, a?, b?, s?){ const ang = Math.atan2(b.y - a.y, b.x - a.x), k = Math.max(7, Math.min(16, s * .75)), sp = .5;
  ctx.save(); ctx.setLineDash([]); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath();
  ctx.moveTo(b.x - k * Math.cos(ang - sp), b.y - k * Math.sin(ang - sp)); ctx.lineTo(b.x, b.y); ctx.lineTo(b.x - k * Math.cos(ang + sp), b.y - k * Math.sin(ang + sp)); ctx.stroke(); ctx.restore(); }
function labelBox(ctx?, x?, y?, lines?, bg?, fg?, align?){
  ctx.font = "12px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
  const w = Math.max(...lines.map((l?) => ctx.measureText(l).width)) + 14, h = lines.length * 16 + 8;
  const cw = ctx.canvas.width / (window.devicePixelRatio || 1) || 1e4;
  const bx = Math.max(2, Math.min(cw - w - 2, align === "right" ? x - w : align === "center" ? x - w / 2 : x)), by = y - h / 2;
  ctx.fillStyle = bg; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 4); else ctx.rect(bx, by, w, h); ctx.fill();
  ctx.fillStyle = fg; lines.forEach((l?, i?) => ctx.fillText(l, bx + 7, by + 12 + i * 16));
  return {x:bx, y:by, w, h};
}
const FIBX = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.618, 2, 2.618];
const FIBX_COL = ["#787b86","#f23645","#ff9800","#4caf50","#089981","#00bcd4","#787b86","#2962ff","#9c27b0","#e91e63","#673ab7"];
function nearSeg(x?, y?, a?, b?, tol?){ return a && b && distSeg(x, y, a.x, a.y, b.x, b.y) < tol; }

/* ---------- família das linhas ----------
   Estender: "à esquerda" continua antes do 1º ponto e "à direita" depois do 2º. Ponto intermediário, pontas com seta,
   caixa de informações (estatísticas escolhidas, posição, sempre visível ou só com a linha selecionada). */
const STATS = [["price", "Intervalo de preços"], ["pct", "Porcentagem de variação"], ["pips", "Variação em pips"], ["bars", "Intervalo de barras"], ["time", "Intervalo de data/hora"], ["dist", "Distância"], ["ang", "Ângulo"]];
const dv = (d?, k?) => d[k] !== undefined ? d[k] : ((TD[d.type] || {}).defaults || {})[k];
const beyond = (from?, to?) => { const dx = to.x - from.x, dy = to.y - from.y, L = Math.hypot(dx, dy); return L < 1e-6 ? to : {x:to.x + dx / L * 6000, y:to.y + dy / L * 6000}; };
const lineSeg = (d?, a?, b?) => [dv(d, "extL") ? beyond(b, a) : a, dv(d, "extR") ? beyond(a, b) : b];
function statIcon(ctx?, k?, x?, y?){ ctx.save(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.2; ctx.setLineDash([]); ctx.beginPath();
  if (k === 0){ ctx.moveTo(x + 1, y - 6); ctx.lineTo(x + 11, y - 6); ctx.moveTo(x + 1, y + 6); ctx.lineTo(x + 11, y + 6); ctx.moveTo(x + 6, y - 4); ctx.lineTo(x + 6, y + 4); ctx.moveTo(x + 3.5, y - 1.5); ctx.lineTo(x + 6, y - 4); ctx.lineTo(x + 8.5, y - 1.5); ctx.moveTo(x + 3.5, y + 1.5); ctx.lineTo(x + 6, y + 4); ctx.lineTo(x + 8.5, y + 1.5); }
  else if (k === 1){ ctx.rect(x - .5, y - 3, 3, 6); ctx.moveTo(x + 1, y - 6); ctx.lineTo(x + 1, y + 6); ctx.rect(x + 10.5, y - 3, 3, 6); ctx.moveTo(x + 12, y - 6); ctx.lineTo(x + 12, y + 6); ctx.moveTo(x + 4, y); ctx.lineTo(x + 9, y); ctx.moveTo(x + 5.5, y - 1.5); ctx.lineTo(x + 4, y); ctx.lineTo(x + 5.5, y + 1.5); ctx.moveTo(x + 7.5, y - 1.5); ctx.lineTo(x + 9, y); ctx.lineTo(x + 7.5, y + 1.5); }
  else { ctx.moveTo(x + 9, y - 6); ctx.lineTo(x + 1, y + 5); ctx.lineTo(x + 13, y + 5); ctx.moveTo(x + 6.5, y + 5); ctx.arc(x + 1, y + 5, 5.5, 0, -0.94, true); }
  ctx.stroke(); ctx.restore(); }
function drawStats(ctx?, pn?, d?, a?, b?, W?, H?){
  const S = dv(d, "stats") || []; if (!S.length) return; const has = (k?) => S.includes(k), dd = pn.dec || 2;
  const dp = d.p2.p - d.p1.p, pct = d.p1.p ? dp / d.p1.p * 100 : 0, nb = Math.round((pn.timeToLogical(d.p2.t) ?? 0) - (pn.timeToLogical(d.p1.t) ?? 0));
  const L = [];
  let s1 = []; if (has("price")) s1.push(fmt(dp, dd)); if (has("pct")) s1.push("(" + fmt(pct, 2) + "%)"); let l1 = s1.join(" "); if (has("pips")) l1 += (l1 ? ", " : "") + fmt(Math.round(dp * 10 ** dd), 0); if (l1) L.push([0, l1]);
  let s2 = []; if (has("bars")) s2.push(t("{0} barras", nb)); if (has("time")) s2.push("(" + fmtDur(Math.abs(d.p2.t - d.p1.t)) + ")"); let l2 = s2.join(" "); if (has("dist")) l2 += (l2 ? ", " : "") + t("distância: {0} px", Math.round(Math.hypot(b.x - a.x, b.y - a.y))); if (l2) L.push([1, l2]);
  if (has("ang")) L.push([2, (Math.atan2(a.y - b.y, b.x - a.x) * 180 / Math.PI).toFixed(2).replace(".", ",") + "°"]);
  if (!L.length) return;
  ctx.save(); ctx.setLineDash([]); ctx.font = "600 13px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
  const w = Math.max(...L.map((l?) => ctx.measureText(l[1]).width)) + 58, h = L.length * 26 + 14, pos = dv(d, "statsPos") || "right";
  const an = pos === "left" ? a : pos === "center" ? {x:(a.x + b.x) / 2, y:(a.y + b.y) / 2} : b;
  const bx = Math.max(4, Math.min(W - w - 4, an.x + 14)), by = Math.max(4, Math.min(H - h - 4, an.y + 14));
  ctx.fillStyle = "rgba(67,70,81,.94)"; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 5); else ctx.rect(bx, by, w, h); ctx.fill();
  L.forEach(([k, txt], i?) => { const y = by + 20 + i * 26; statIcon(ctx, k, bx + 16, y); ctx.fillStyle = "#fff"; ctx.fillText(txt, bx + 44, y + .5); });
  ctx.restore();
}
function drawLine(ctx, pn, d, [a, b]: any, W?, H?){ if (!b) return;
  stroke(ctx, lineSeg(d, a, b)); const s = 8 + (+d.width || 2) * 2;
  if (d.arrowStart) arrowHead(ctx, b, a, s); if (d.arrowEnd) arrowHead(ctx, a, b, s);
  if (d.mid){ ctx.save(); ctx.setLineDash([]); ctx.fillStyle = "#131722"; ctx.beginPath(); ctx.arc((a.x + b.x) / 2, (a.y + b.y) / 2, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore(); }
  if (d.type === "angle"){ const ang = Math.atan2(a.y - b.y, b.x - a.x), r = Math.min(60, Math.hypot(b.x - a.x, b.y - a.y));
    ctx.save(); ctx.setLineDash([3, 3]); ctx.lineWidth = 1; stroke(ctx, [a, {x:a.x + r * (b.x >= a.x ? 1 : -1), y:a.y}]);
    ctx.beginPath(); if (b.x >= a.x) ctx.arc(a.x, a.y, r * .6, -ang, 0, ang < 0); else ctx.arc(a.x, a.y, r * .6, Math.PI, -ang, ang > 0); ctx.stroke(); ctx.restore();
    ctx.fillStyle = ctx.strokeStyle; ctx.font = "12px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    ctx.fillText(Math.round(ang * 180 / Math.PI) + "°", a.x + r * .7 * (b.x >= a.x ? 1 : -1) + (b.x >= a.x ? 4 : -28), a.y - 8); }
  if (dv(d, "statsAlways") || (selDraw && selDraw.id === d.id) || pn._hovId === d.id || d.id === "tmp") drawStats(ctx, pn, d, a, b, W, H);
}
const LINE = {n:2, color:"#2962ff", ends:true, ext:"lr", draw:drawLine,
  hit(pn, d, [a, b]: any, x?, y?, tol?){ if (!b) return false; const [p, q] = lineSeg(d, a, b); return nearSeg(x, y, p, q, tol); },
  cfgStyle(box?, pn?, d?, ch?){ box.appendChild(CK.check(t("Ponto intermediário"), d.mid, (v?) => { d.mid = v; ch(); })); },
  cfgInfo(box?, pn?, d?, ch?){ box.appendChild(CK.h(t("Info")));
    const get = () => d.stats || (d.stats = []);
    box.appendChild(CK.row(t("Estatísticas"), CK.multi(STATS.map(([k, lab]) => ({lab:t(lab), get:() => get().includes(k), set:(v?) => { d.stats = STATS.map((x?) => x[0]).filter((x?) => x === k ? v : get().includes(x)); }})), t("Ocultados"), ch)));
    box.appendChild(CK.row(t("Info de posição"), CK.sel([["left", t("Esquerda")], ["center", t("Centro")], ["right", t("Direita")], ["auto", t("Auto")]], d.statsPos || "right", (v?) => { d.statsPos = v; ch(); })));
    const sa = CK.check(t("Sempre mostrar informações"), d.statsAlways, (v?) => { d.statsAlways = v; ch(); }); box.appendChild(sa);
    if (!(dv(d, "stats") || []).length){ sa.classList.add("dis"); sa.title = t("Escolha as estatísticas acima para mostrá-las sempre (sem precisar selecionar a linha)"); } }};
const ALL_STATS = STATS.map((x?) => x[0]);

/* ---------- ferramentas ----------
   n = pontos para criar; draw(ctx, pane, d, P, W, H) com P = [a, b, c] em pixels; hit(...) → true quando acerta o corpo */
const TD: any = {
  /* família das linhas (tendência, raio, informação, estendida, ângulo): mesmo desenho, padrões diferentes — ver LINE abaixo */
  hray:{n:1, color:"#2962ff", axis:true, draw(ctx, pn, d, [a]: any, W?){ stroke(ctx, [a, {x:W, y:a.y}]); },
    hit(pn, d, [a]: any, x?, y?, tol?){ return Math.abs(a.y - y) < tol && x >= a.x - tol; }},
  cross:{n:1, color:"#2962ff", axis:true, noTextBox:true, draw(ctx, pn, d, [a]: any, W?, H?){ stroke(ctx, [{x:0, y:a.y}, {x:W, y:a.y}]); stroke(ctx, [{x:a.x, y:0}, {x:a.x, y:H}]); },
    hit(pn, d, [a]: any, x?, y?, tol?){ return Math.abs(a.y - y) < tol || Math.abs(a.x - x) < tol; }},
  arrow:{n:2, color:"#2962ff", draw(ctx, pn, d, [a, b]: any){ if (!b) return; stroke(ctx, [a, b]); ctx.fillStyle = ctx.strokeStyle; arrowHead(ctx, a, b, 8 + (+d.width || 1.3) * 2); },
    hit(pn, d, [a, b]: any, x?, y?, tol?){ return nearSeg(x, y, a, b, tol); }},
  channel:{n:3, color:"#2962ff", fill:true,
    /* p3 fica sempre na ponta direita da paralela (mesmo tempo de p2): o deslocamento em preço = p3.p − p2.p */
    norm(pn?, d?){ if (!d.p3 || !d.p2) return; const a = pn.pt(d.p1), b = pn.pt(d.p2), c = pn.pt(d.p3); if (!a || !b || !c) return;
      const ly = lineAt(a, b, c.x) ?? a.y, dyPx = c.y - ly, pr = pn.series.coordinateToPrice(b.y + dyPx);
      if (pr != null) d.p3 = {t:d.p2.t, p:pr}; },
    handles(pn, d, [a, b, c]: any){ if (!b || !c) return [["p1", a], ["p2", b]].filter((h?) => h[1]); const dy = c.y - b.y, a2 = {x:a.x, y:a.y + dy};
      return [["p1", a], ["p2", b], ["a2", a2], ["p3", c], ["mt", {x:(a.x + b.x) / 2, y:(a.y + b.y) / 2}], ["mb", {x:(a2.x + c.x) / 2, y:(a2.y + c.y) / 2}]]; },
    drag(pn?, d?, part?, p?, o?){ const off = o.o3 && o.o2 ? o.o3.p - o.o2.p : 0, dp = p.p - o.start.p;
      if (part === "p1") d.p1 = p;
      else if (part === "p2"){ d.p2 = p; d.p3 = {t:p.t, p:p.p + off}; }
      else if (part === "a2") d.p1 = {t:p.t, p:p.p - off};
      else if (part === "p3"){ d.p2 = {t:p.t, p:p.p - off}; d.p3 = {t:p.t, p:p.p}; }
      else if (part === "mt"){ d.p1 = {t:o.o1.t, p:o.o1.p + dp}; d.p2 = {t:o.o2.t, p:o.o2.p + dp}; d.p3 = {...o.o3}; }
      else if (part === "mb") d.p3 = {t:o.o3.t, p:o.o3.p + dp}; }, draw(ctx, pn, d, [a, b, c]: any){ if (!b) return;
      if (!c){ stroke(ctx, [a, b]); return; }
      const dy = c.y - (lineAt(a, b, c.x) ?? a.y), a2 = {x:a.x, y:a.y + dy}, b2 = {x:b.x, y:b.y + dy};
      ctx.fillStyle = withOp(d.fill || d.color || "#2962ff", d.fillOp ?? .12); ctx.beginPath(); [a, b, b2, a2].forEach((p?, i?) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();
      stroke(ctx, [a, b]); stroke(ctx, [a2, b2]); ctx.save(); ctx.setLineDash([4, 4]); ctx.globalAlpha = .6; stroke(ctx, [{x:a.x, y:a.y + dy / 2}, {x:b.x, y:b.y + dy / 2}]); ctx.restore(); },
    hit(pn, d, [a, b, c]: any, x?, y?, tol?){ if (!b) return false; if (!c) return nearSeg(x, y, a, b, tol);
      const dy = c.y - (lineAt(a, b, c.x) ?? a.y), P = [a, b, {x:b.x, y:b.y + dy}, {x:a.x, y:a.y + dy}]; return fillHit(x, y, P) || nearSeg(x, y, P[2], P[3], tol) || nearSeg(x, y, a, b, tol); }},
  measure:{n:2, color:"#2962ff", draw(ctx, pn, d, [a, b]: any, W?, H?){ if (!b) return; drawMeasure(ctx, pn, W, H, d); },
    hit(pn, d, [a, b]: any, x?, y?, tol?){ if (!b) return false; const c = {x:b.x, y:a.y}, e = {x:a.x, y:b.y}; return nearSeg(x, y, a, c, tol) || nearSeg(x, y, c, b, tol) || nearSeg(x, y, b, e, tol) || nearSeg(x, y, e, a, tol); }, noText:true},
  fibext:{n:3, color:"#787b86", draw(ctx, pn, d, [a, b, c]: any, W?){ if (!b) return;
      ctx.save(); ctx.setLineDash([4, 4]); stroke(ctx, c ? [a, b, c] : [a, b]); ctx.restore(); if (!c) return;
      const x1 = Math.min(c.x, b.x), mv = d.p2.p - d.p1.p; ctx.font = "10px sans-serif"; ctx.textBaseline = "bottom";
      FIBX.forEach((f?, i?) => { const pr = d.p3.p + mv * f, y = pn.series.priceToCoordinate(pr); if (y == null) return;
        ctx.strokeStyle = withOp(FIBX_COL[i], d.opacity); stroke(ctx, [{x:x1, y}, {x:W, y}]); ctx.fillStyle = FIBX_COL[i]; ctx.fillText(f + " (" + fmt(pr, decFor(pr)) + ")", x1 + 3, y - 2); }); },
    hit(pn, d, [a, b, c]: any, x?, y?, tol?, W?){ if (!b) return false; if (nearSeg(x, y, a, b, tol) || (c && nearSeg(x, y, b, c, tol))) return true; if (!c) return false;
      const x1 = Math.min(c.x, b.x), mv = d.p2.p - d.p1.p; return x >= x1 - tol && FIBX.some((f?) => { const yy = pn.series.priceToCoordinate(d.p3.p + mv * f); return yy != null && Math.abs(yy - y) < tol; }); }},
  ellipse:{n:2, color:"#ff9800", fill:true, draw(ctx, pn, d, [a, b]: any){ if (!b) return;
      ctx.beginPath(); ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2 || 1, Math.abs(b.y - a.y) / 2 || 1, 0, 0, Math.PI * 2);
      if (fillOnOf(d)){ ctx.fillStyle = withOp(d.fill || d.color || "#ff9800", d.fillOp ?? .13); ctx.fill(); } ctx.stroke(); },
    hit(pn, d, [a, b]: any, x?, y?, tol?){ if (!b) return false; const rx = Math.abs(b.x - a.x) / 2 + tol, ry = Math.abs(b.y - a.y) / 2 + tol, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      const k = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2, ri = ((x - cx) / Math.max(1, rx - 2 * tol)) ** 2 + ((y - cy) / Math.max(1, ry - 2 * tol)) ** 2; return k <= 1 && ri >= 1; }},
  triangle:{n:3, color:"#9c27b0", fill:true, draw(ctx, pn, d, [a, b, c]: any){ if (!b) return; if (!c){ stroke(ctx, [a, b]); return; }
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.closePath();
      if (fillOnOf(d)){ ctx.fillStyle = withOp(d.fill || d.color || "#9c27b0", d.fillOp ?? .13); ctx.fill(); } ctx.stroke(); },
    hit(pn, d, [a, b, c]: any, x?, y?, tol?){ if (!b) return false; if (!c) return nearSeg(x, y, a, b, tol); return fillHit(x, y, [a, b, c]) || nearSeg(x, y, a, b, tol) || nearSeg(x, y, b, c, tol) || nearSeg(x, y, c, a, tol); }},
  text:{n:1, color:"#2962ff", draw(ctx, pn, d, [a]: any){ const s = textStyle(d, 14); ctx.font = s.font; ctx.fillStyle = s.color; ctx.textBaseline = "top"; ctx.textAlign = "left";
      const L = String(d.text || t("Texto")).split("\n"); L.forEach((l?, i?) => ctx.fillText(l, a.x, a.y + i * (s.size + 4)));
      d._bb = {w:Math.max(...L.map((l?) => ctx.measureText(l).width)), h:L.length * (s.size + 4)}; },
    hit(pn, d, [a]: any, x?, y?, tol?){ const bb = d._bb || {w:60, h:16}; return x >= a.x - tol && x <= a.x + bb.w + tol && y >= a.y - tol && y <= a.y + bb.h + tol; },
    noText:true, after(pn?, d?){ setTimeout(() => openDrawCfg(pn, d, true), 50); }},
  long:{n:1, color:"#089981", draw(ctx?, pn?, d?, P?, W?){ drawPos(ctx, pn, d, P, true); }, hit(pn?, d?, P?, x?, y?, tol?){ return hitPos(pn, d, P, x, y, tol); }, create:(pn?, p?) => mkPos(pn, p, true)},
  short:{n:1, color:"#f23645", draw(ctx?, pn?, d?, P?, W?){ drawPos(ctx, pn, d, P, false); }, hit(pn?, d?, P?, x?, y?, tol?){ return hitPos(pn, d, P, x, y, tol); }, create:(pn?, p?) => mkPos(pn, p, false)}
};
Object.assign(TD, {
  trend:{...LINE, defaults:{stats:[], statsPos:"right"}},
  ray:{...LINE, defaults:{extR:true, stats:[], statsPos:"right"}},
  xline:{...LINE, defaults:{extL:true, extR:true, stats:[], statsPos:"right"}},
  infoline:{...LINE, defaults:{stats:ALL_STATS, statsPos:"center", statsAlways:true}},
  angle:{...LINE, ends:false, noTextBox:true, defaults:{stats:[], statsPos:"right"}}
});
const axisOn = (d?) => (d.type === "hline" || d.type === "hray" || d.type === "cross") ? d.axis !== false : d.axis === true;
/* posição long/short: p1 = entrada; p2 = alvo (canto direito); p3 = stop (canto direito) */
function mkPos(pn?, p?, long?){
  const ts = pn.chart.timeScale(), vr = ts.getVisibleLogicalRange(), span = vr ? (vr.to - vr.from) : 80, l = pn.timeToLogical(p.t) ?? 0;
  const h = pn.series.coordinateToPrice(0) - pn.series.coordinateToPrice(pn.mainPaneHeight()), mv = Math.abs(h) * 0.08 || p.p * 0.01;
  const t2 = pn.logicalToTime(l + Math.max(10, Math.round(span * 0.15)));
  return {id:uid(), type:long ? "long" : "short", p1:p, p2:{t:t2, p:p.p + (long ? mv : -mv)}, p3:{t:t2, p:p.p + (long ? -mv : mv)}};
}
function drawPos(ctx, pn, d, [a, b, c]: any, long?){
  if (!b || !c) return;
  const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), dd = pn.dec || 2;
  ctx.fillStyle = "rgba(8,153,129,.2)"; ctx.fillRect(x1, Math.min(a.y, b.y), x2 - x1, Math.abs(b.y - a.y));
  ctx.fillStyle = "rgba(242,54,69,.2)"; ctx.fillRect(x1, Math.min(a.y, c.y), x2 - x1, Math.abs(c.y - a.y));
  ctx.save(); ctx.lineWidth = 1; ctx.setLineDash([]); ctx.strokeStyle = "#787b86"; stroke(ctx, [{x:x1, y:a.y}, {x:x2, y:a.y}]); ctx.restore();
  const tg = d.p2.p, st = d.p3.p, en = d.p1.p, rr = Math.abs(st - en) ? Math.abs(tg - en) / Math.abs(st - en) : 0;
  const pc = (v?) => (en ? (v - en) / en * 100 : 0);
  labelBox(ctx, (x1 + x2) / 2, b.y + (long ? -14 : 14), [t("Alvo") + ": " + fmt(tg, dd) + " (" + fmt(pc(tg), 2) + "%)"], "#089981", "#fff", "center");
  labelBox(ctx, (x1 + x2) / 2, c.y + (long ? 14 : -14), [t("Stop") + ": " + fmt(st, dd) + " (" + fmt(pc(st), 2) + "%)"], "#f23645", "#fff", "center");
  labelBox(ctx, (x1 + x2) / 2, a.y + (long ? 14 : -14), [(long ? "Long" : "Short") + " · R:R " + fmt(rr, 2)], "rgba(30,34,45,.92)", "#d1d4dc", "center");
}
function hitPos(pn, d, [a, b, c]: any, x?, y?, tol?){ if (!b || !c) return false; const x1 = Math.min(a.x, b.x) - tol, x2 = Math.max(a.x, b.x) + tol;
  return x >= x1 && x <= x2 && y >= Math.min(b.y, c.y) - tol && y <= Math.max(b.y, c.y) + tol; }

/* ---------- texto em qualquer desenho ---------- */
function textStyle(d?, def?){ const size = +d.tsize || def || 12; return {size, color:withOp(d.tcolor || d.color || (TD[d.type] || {}).color || "#2962ff", 1), font:(d.italic ? "italic " : "") + (d.bold ? "bold " : "") + size + "px -apple-system,Segoe UI,Roboto,sans-serif"}; }
function drawDrawText(ctx?, pn?, d?, P?, W?){
  if (!d.text || TD[d.type] && TD[d.type].noText) return;
  const s = textStyle(d, 12), a = P[0], b = P[1] || null; let x, y;
  if (d.type === "hline" || d.type === "hray"){ y = a ? a.y : pn.series.priceToCoordinate(d.p1.p); x = d.halign === "left" ? (d.type === "hray" ? a.x + 6 : 6) : d.halign === "center" ? W / 2 : W - 8; }
  else if (d.type === "vline"){ x = a.x + 6; y = 20; }
  else if (b){ x = d.halign === "left" ? Math.min(a.x, b.x) : d.halign === "center" ? (a.x + b.x) / 2 : Math.max(a.x, b.x); y = d.halign === "left" ? (a.x < b.x ? a.y : b.y) : d.halign === "center" ? (a.y + b.y) / 2 : (a.x < b.x ? b.y : a.y); }
  else { x = a.x + 6; y = a.y; }
  if (y == null) return;
  ctx.save(); ctx.font = s.font; ctx.fillStyle = s.color; ctx.setLineDash([]);
  ctx.textAlign = d.halign === "left" ? "left" : d.halign === "center" ? "center" : "right";
  ctx.textBaseline = d.valign === "bottom" ? "top" : d.valign === "middle" ? "middle" : "bottom";
  const L = String(d.text).split("\n"), lh = s.size + 3, off = d.valign === "bottom" ? 4 : d.valign === "middle" ? 0 : -4;
  L.forEach((l?, i?) => ctx.fillText(l, x, y + off + (d.valign === "bottom" ? i * lh : -(L.length - 1 - i) * lh)));
  ctx.restore();
}

/* ---------- desenho/acerto genérico para as ferramentas novas (chamado pela camada de desenhos e pelo hit do gráfico) ---------- */
function ptsOf(pn?, d?){ if (d.pts) return d.pts.map((q?) => pn.pt(q)); return [d.p1 ? pn.pt(d.p1) : null, d.p2 ? pn.pt(d.p2) : null, d.p3 ? pn.pt(d.p3) : null]; }
function handlesOf(pn?, d?, P?){ const def = TD[d.type]; if (def.handles) return def.handles(pn, d, P); if (d.pts) return P.map((p?, i?) => ["q" + i, p]).filter((h?) => h[1]); return [["p1", P[0]], ["p2", P[1]], ["p3", P[2]]].filter((h?) => h[1]); }
function drawTD(ctx?, pn?, d?, W?, H?, sel?){
  const def = TD[d.type], P = ptsOf(pn, d); if (!P[0] && !d.pts) return;
  ctx.save(); def.draw(ctx, pn, d, P, W, H); ctx.restore();
  drawDrawText(ctx, pn, d, P, W);
  if (sel && !d.locked && d.id !== "tmp"){ ctx.save(); ctx.setLineDash([]); handlesOf(pn, d, P).forEach(([k, p]) => { ctx.fillStyle = "#131722"; ctx.strokeStyle = d.color || def.color; ctx.lineWidth = 2;
    const r = pn._touchUI ? 7 : 4.5; ctx.beginPath();
    if (def.sq && def.sq.includes(k)){ if (ctx.roundRect) ctx.roundRect(p.x - r, p.y - r, 2 * r, 2 * r, 2); else ctx.rect(p.x - r, p.y - r, 2 * r, 2 * r); } else ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); ctx.stroke(); }); ctx.restore(); }
}
function hitTD(pn?, d?, x?, y?, K?, W?){
  const def = TD[d.type], P = ptsOf(pn, d); if (!P[0] && !d.pts && !def.anyPt) return null;   // anyPt: VWAP/perfis acertam pela linha mesmo com a âncora fora da tela
  for (const [k, p] of handlesOf(pn, d, P)) if (p && Math.hypot(p.x - x, p.y - y) < 7 * K) return k;
  return def.hit(pn, d, P, x, y, 6 * K, W) ? "all" : null;
}
/* arrastar pontas com regras próprias (posição long/short: alvo e stop dividem a borda direita) */
function dragTD(d?, part?){ if ((d.type === "long" || d.type === "short") && d.p2 && d.p3){ if (part === "p2") d.p3.t = d.p2.t; if (part === "p3") d.p2.t = d.p3.t; } }

/* ---------- legendas na escala de preços e na linha do tempo (opção "Legendas de preços") ----------
   Um ponto só (raio horizontal, cruzamento): sempre visível. Desenhos de vários pontos: enquanto estiverem selecionados —
   todos os pontos marcados com a cor da linha e a faixa entre eles preenchida a 20% (sem contar as extensões). */
/* 0.29: todo desenho selecionado marca seus pontos nas escalas de preço e de tempo; "Legendas de preços" (só no grupo Linhas) fixa as marcas mesmo sem seleção */
const inLinesGroup = (d?) => { const g = TOOL_GROUPS.find((x?) => x[0] === "lines"); return d.type === "arrow" || (!!g && g[2].includes(d.type)); };   // a Seta também tem "Legendas de preços" no TradingView
const axisSel = (d?) => !!selDraw && selDraw.id === d.id && !(TD[d.type] && (TD[d.type].free || TD[d.type].noAxisSel)) && !((d.type === "long" || d.type === "short") && d.axis === false);
const axisPts = (d?) => d.pts ? d.pts : [d.p1, d.p2, d.p3].filter(Boolean);
const axisCol = (d?) => d.color || (TD[d.type] ? TD[d.type].color : null) || "#2962ff";
const fmtAxisT = (pn?, t?) => { try { return String(fmtTime(t, pn.slot.interval)); } catch(e){ return ""; } };
class DrawAxis { [k: string]: any;
  constructor(pane?){ this.pane = pane; const self = this; this._v = {zOrder:() => "top", renderer:() => ({draw:(t2?) => self.draw(t2)})}; this._tv = {zOrder:() => "top", renderer:() => ({draw:(t2?) => self.drawTime(t2)})}; }
  priceAxisPaneViews(){ return [this._v]; } timeAxisPaneViews(){ return [this._tv]; } paneViews(){ return []; } updateAllViews(){}
  list(){ const pn = this.pane; if (drawHidden) return [];
    return drawsOf(pn.slot.symbol).filter((d?) => d.type !== "hline" && d.type !== "vline" && (axisSel(d) || (inLinesGroup(d) && axisOn(d)))); }
  draw(target?){
    const pn = this.pane, list = this.list();
    /* valores próprios na escala (VWAP ancorada, POC/VAH/VAL do perfil ancorado) */
    const extra = drawHidden ? [] : drawsOf(pn.slot.symbol).filter((d?) => TD[d.type] && TD[d.type].axisVals).flatMap((d?) => { try { return TD[d.type].axisVals(pn, d); } catch(e){ return []; } });
    if (extra.length) target.useMediaCoordinateSpace(({context:ctx, mediaSize}) => { const fs = +pn.chart.options().layout.fontSize || 12, lh = Math.round(fs * (1 + 5 / 12)) + 2;
      ctx.font = fs + "px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textBaseline = "middle";
      extra.forEach((o?) => { const y = pn.series.priceToCoordinate(o.p); if (y == null) return; ctx.fillStyle = o.col; ctx.fillRect(0, Math.round(y - lh / 2), mediaSize.width, lh);
        ctx.fillStyle = (() => { const [r, g, b] = hexRgb(o.col); return r * .299 + g * .587 + b * .114 > 160 ? "#131722" : "#fff"; })(); ctx.fillText(pn.series.priceFormatter().format(o.p), 7, y + .5); }); });
    if (!list.length) return;
    target.useMediaCoordinateSpace(({context:ctx, mediaSize}) => {
      const fs = +pn.chart.options().layout.fontSize || 12, lh = Math.round(fs * (1 + 5 / 12)) + 2;
      ctx.font = fs + "px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textBaseline = "middle";
      list.forEach((d?) => { const one = d.type === "hray" || d.type === "cross", P = one ? [d.p1] : axisPts(d), col = axisCol(d);
        const Y = P.map((p?) => pn.series.priceToCoordinate(p.p)).filter((y?) => y != null); if (!Y.length) return;
        if (Y.length > 1){ ctx.fillStyle = withOp(d.fill || col, .2); ctx.fillRect(0, Math.min(...Y), mediaSize.width, Math.max(...Y) - Math.min(...Y)); }
        P.forEach((p?) => { const y = pn.series.priceToCoordinate(p.p); if (y == null) return;
          ctx.fillStyle = col; ctx.fillRect(0, Math.round(y - lh / 2), mediaSize.width, lh);
          ctx.fillStyle = "#fff"; ctx.fillText(pn.series.priceFormatter().format(p.p), 7, y + .5); }); });
    });
  }
  drawTime(target?){
    const pn = this.pane; if (drawHidden) return;
    const list = drawsOf(pn.slot.symbol).filter((d?) => ((d.type === "cross" || d.type === "vline") ? d.taxis !== false || axisSel(d) : (d.type !== "hline" && d.type !== "hray" && axisSel(d))));
    if (!list.length) return;
    target.useMediaCoordinateSpace(({context:ctx, mediaSize}) => {
      const fs = +pn.chart.options().layout.fontSize || 12; ctx.font = fs + "px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "center";
      list.forEach((d?) => { const one = d.type === "cross" || d.type === "vline", P = one ? [d.p1] : axisPts(d), col = axisCol(d);
        const X = P.map((p?) => { const q = pn.pt(p); return q ? q.x : null; }).filter((x?) => x != null); if (!X.length) return;
        if (X.length > 1){ ctx.fillStyle = withOp(d.fill || col, .2); ctx.fillRect(Math.min(...X), 0, Math.max(...X) - Math.min(...X), mediaSize.height); }
        P.forEach((p?) => { const q = pn.pt(p); if (!q) return; const txt = fmtAxisT(pn, p.t), w = ctx.measureText(txt).width + 12, x = Math.max(w / 2, Math.min(mediaSize.width - w / 2, q.x));
          ctx.fillStyle = col; ctx.fillRect(Math.round(x - w / 2), 0, w, mediaSize.height);
          ctx.fillStyle = "#fff"; ctx.fillText(txt, x, mediaSize.height / 2); }); });
    });
  }
}

/* ---------- barra de ferramentas em grupos (como no TradingView) ---------- */
const TI = {   // ícones 18×18 das ferramentas novas
  zoomin:'<svg viewBox="0 0 18 18"><circle cx="7.5" cy="7.5" r="5"/><path d="M11.2 11.2L16 16M5.2 7.5h4.6M7.5 5.2v4.6"/></svg>',
  infoline:'<svg viewBox="0 0 18 18"><path d="M3 13L13 4"/><rect x="9" y="11" width="7" height="5" rx="1"/></svg>',
  xline:'<svg viewBox="0 0 18 18"><path d="M1 16L17 2"/><circle cx="6" cy="11.6" r="1.4"/><circle cx="12" cy="6.4" r="1.4"/></svg>',
  angle:'<svg viewBox="0 0 18 18"><path d="M3 14L15 5M3 14h12"/><path d="M8 14a5 5 0 0 0-1-3"/></svg>',
  hray:'<svg viewBox="0 0 18 18"><path d="M5 9h12"/><circle cx="4" cy="9" r="1.6"/></svg>',
  cross:'<svg viewBox="0 0 18 18"><path d="M1 9h16M9 1v16"/><circle cx="9" cy="9" r="1.6"/></svg>',
  channel:'<svg viewBox="0 0 18 18"><path d="M2 11L13 3M5 16l11-8"/></svg>',
  fibext:'<svg viewBox="0 0 18 18"><path d="M2 3h14M2 7h14M2 11h14M2 15h14"/><path d="M3 15l4-8 4 4" stroke-dasharray="2 2"/></svg>',
  ellipse:'<svg viewBox="0 0 18 18"><ellipse cx="9" cy="9" rx="7" ry="5"/></svg>',
  triangle:'<svg viewBox="0 0 18 18"><path d="M9 3l7 12H2z"/></svg>',
  arrow:'<svg viewBox="0 0 18 18"><path d="M3 15L14 4"/><path d="M8 4h6v6"/></svg>',
  text:'<svg viewBox="0 0 18 18"><path d="M3 4h12M9 4v11"/></svg>',
  long:'<svg viewBox="0 0 18 18"><rect x="3" y="3" width="12" height="6" fill="rgba(8,153,129,.35)"/><rect x="3" y="9" width="12" height="5" fill="rgba(242,54,69,.35)"/><path d="M3 9h12"/></svg>',
  short:'<svg viewBox="0 0 18 18"><rect x="3" y="3" width="12" height="5" fill="rgba(242,54,69,.35)"/><rect x="3" y="8" width="12" height="7" fill="rgba(8,153,129,.35)"/><path d="M3 8h12"/></svg>'
};
const TOOL_NAMES = {trend:"Linha de tendência", ray:"Raio", infoline:"Linha de informação", xline:"Linha estendida", angle:"Ângulo de tendência", hline:"Linha horizontal",
  hray:"Raio horizontal", vline:"Linha vertical", cross:"Linha de cruzamento", channel:"Canal paralelo", fib:"Retração de Fibonacci", fibext:"Extensão de Fibonacci baseada em tendência",
  rect:"Retângulo", ellipse:"Elipse", triangle:"Triângulo", arrow:"Seta", text:"Texto", long:"Posição long", short:"Posição short", measure:"Régua (Shift + clique)", zoomin:"Zoom (arraste sobre o trecho)"};
const TOOL_KEYS = {trend:"Alt+T", hline:"Alt+H", hray:"Alt+J", vline:"Alt+V", cross:"Alt+C", fib:"Alt+F", rect:"Alt+Shift+R"};
const TOOL_GROUPS: any[] = [
  ["lines", "Linhas", ["trend", "ray", "infoline", "xline", "angle", "hline", "hray", "vline", "cross"]],
  ["chan", "Canais", ["channel"]],
  ["fibo", "Fibonacci", ["fib", "fibext"]],
  ["shapes", "Formas", ["rect", "ellipse", "triangle", "arrow"]],
  ["txt", "Texto", ["text"]],
  ["pos", "Previsão", ["long", "short"]],
  ["meas", "Medidor", ["measure"]]
];
const iconOf = (id?) => { const r = TOOLS.find((x?) => x[0] === id); return r ? r[2] : TI[id] || ""; };
let groupCur: any = {}; try { groupCur = JSON.parse(localStorage.getItem("tm-toolgrp") || "{}"); } catch(e) {}
function buildToolGroups(){
  const tb = $("toolbar"); if (!tb) return;
  /* troca os botões soltos das ferramentas (menos o cursor) pelos grupos */
  /* o botão solto do cursor vira o grupo "Cursor" (seta, mira, ponto, demonstração, borracha) */
  [...tb.querySelectorAll("[data-tool]")].forEach((b?) => b.remove());
  const sep = tb.querySelector(".tsep");
  TOOL_GROUPS.forEach(([gid, glabel, ids, gopt]: any) => {
    if (gopt && gopt.sepBefore){ const s2 = document.createElement("div"); s2.className = "tsep"; tb.insertBefore(s2, sep); }   // separador antes do botão (ex.: régua isolada)
    ids = ids.filter((x?) => x[0] !== "§");   // "§Nome" = título de seção na lista
    const cur = gid === "cur" ? cursorMode : ids.includes(groupCur[gid]) ? groupCur[gid] : ids[0];
    const b: any = document.createElement("button"); b.className = "tgrp"; b.dataset.tool = cur; b.dataset.grp = gid; b.title = t(TOOL_NAMES[cur]) + (TOOL_KEYS[cur] ? " (" + TOOL_KEYS[cur] + ")" : "");
    b.innerHTML = iconOf(cur) + (ids.length > 1 ? '<span class="gmore"></span>' : "");
    b.addEventListener("mousedown", (e?) => e.preventDefault());
    let lpT = 0, lpDone = false;
    b.addEventListener("pointerdown", () => { lpDone = false; clearTimeout(lpT); if (ids.length > 1) lpT = setTimeout(() => { lpDone = true; toolFly(b, gid, ids); }, 450); });
    ["pointerup", "pointerleave", "pointercancel"].forEach((k?) => b.addEventListener(k, () => clearTimeout(lpT)));
    b.addEventListener("click", (e?) => {
      if (lpDone){ lpDone = false; return; }
      if (ids.length > 1 && (gmoreHit(b, e) || b.classList.contains("active") && e.detail)) { toolFly(b, gid, ids); return; }
      setTool(b.dataset.tool);
    });
    b.addEventListener("contextmenu", (e?) => { if (ids.length > 1){ e.preventDefault(); toolFly(b, gid, ids); } });
    tb.insertBefore(b, sep);
    /* logo abaixo do Zoom: "Desfazer zoom" (aparece só depois de usar o Zoom no gráfico ativo) */
    if (gid === "zoom" && !$("tZoomOut")){ const z = document.createElement("button"); z.id = "tZoomOut"; z.className = "thist"; z.style.display = "none"; z.title = t("Desfazer zoom"); z.setAttribute("aria-label", t("Desfazer zoom"));
      z.innerHTML = '<svg viewBox="0 0 18 18"><circle cx="7.5" cy="7.5" r="5"/><path d="M11.2 11.2L16 16M5.2 7.5h4.6"/></svg>'; z.addEventListener("mousedown", (e?) => e.preventDefault()); z.addEventListener("click", zoomOut); tb.insertBefore(z, sep); }
  });
  /* desfazer / refazer (Ctrl+Z / Ctrl+Y) */
  const mkH = (id?, icon?, title?, dir?) => { const b = document.createElement("button"); b.id = id; b.className = "thist"; b.innerHTML = icon; b.title = t(title); b.setAttribute("aria-label", t(title));
    b.addEventListener("mousedown", (e?) => e.preventDefault()); b.addEventListener("click", () => histGo(dir));
    /* 0.52.0: no computador ficam na barra de cima, depois do Alerta, como no TradingView; no celular continuam na barra de desenhos */
    const hh = $("histH"); if (hh && !window.TmAndroid && innerWidth > 760){ b.classList.add("ghost", "hicon"); hh.insertBefore(b, hh.firstChild); } else tb.insertBefore(b, sep.nextSibling); return b; };
  if (!$("tUndo")){ const r = mkH("tRedo", '<svg viewBox="0 0 18 18"><path d="M14 7H7a4 4 0 0 0 0 8h3"/><path d="M11 4l3 3-3 3"/></svg>', "Refazer (Ctrl+Y)", 1);
    mkH("tUndo", '<svg viewBox="0 0 18 18"><path d="M4 7h7a4 4 0 0 1 0 8H8"/><path d="M7 4L4 7l3 3"/></svg>', "Desfazer (Ctrl+Z)", -1); }
  histBtns();
  toolbarGrip(tb);
}
/* tocar de novo no botão com a lista aberta só fecha a lista */
let flyClosed = {gid:null, at:0};
function toolFly(btn?, gid?, ids?){
  if (flyClosed.gid === gid && Date.now() - flyClosed.at < 500){ flyClosed.gid = null; return; }
  document.querySelectorAll(".tfly").forEach((f?) => f.remove());
  const f = document.createElement("div"); f.className = "tfly";
  const all: any = TOOL_GROUPS.find((g?) => g[0] === gid)[2];
  f.innerHTML = (all[0][0] === "§" ? "" : '<div class="fh">' + t(TOOL_GROUPS.find((g?) => g[0] === gid)[1]) + "</div>") + all.map((id?) => id[0] === "§" ? '<div class="fh">' + t(id.slice(1)) + "</div>" : '<button data-id="' + id + '"' + (btn.dataset.tool === id ? ' class="on"' : "") + ">" + iconOf(id) + "<span>" + t(TOOL_NAMES[id]) + "</span><small>" + (TOOL_KEYS[id] || "") + "</small>" + (gid === "cur" ? "" : favStar(id)) + "</button>").join("");
  f.addEventListener("pointerdown", (e?) => e.stopPropagation());
  f.addEventListener("click", (e?) => { const st = e.target.closest(".fstar"); if (st){ e.stopPropagation(); toggleFav(st.dataset.fav); st.outerHTML = favStar(st.dataset.fav); return; }   // estrela: favorita sem escolher a ferramenta
    const x = e.target.closest("button[data-id]"); if (!x) return; pickGroupTool(gid, x.dataset.id); f.remove(); });
  document.body.appendChild(f);
  const r = btn.getBoundingClientRect(), fr = f.getBoundingClientRect();
  f.style.left = (r.right + 6) + "px"; f.style.top = Math.max(6, Math.min(innerHeight - fr.height - 6, r.top)) + "px";
  setTimeout(() => document.addEventListener("pointerdown", function cl(e?: any){ if (!f.contains(e.target)){ f.remove(); document.removeEventListener("pointerdown", cl, true);
    if (btn.contains(e.target)) flyClosed = {gid, at:Date.now()}; } }, true), 0);
}
function pickGroupTool(gid?, id?){
  if (gid !== "cur") groupCur[gid] = id; try { localStorage.setItem("tm-toolgrp", JSON.stringify(groupCur)); } catch(e) {}
  const b: any = document.querySelector('#toolbar .tgrp[data-grp="' + gid + '"]');
  if (b){ b.dataset.tool = id; b.title = t(TOOL_NAMES[id]) + (TOOL_KEYS[id] ? " (" + TOOL_KEYS[id] + ")" : ""); b.innerHTML = iconOf(id) + (TOOL_GROUPS.find((g?) => g[0] === gid)[2].length > 1 ? '<span class="gmore"></span>' : ""); }
  setTool(id);
}
/* atalhos de teclado das ferramentas */
document.addEventListener("keydown", (e?) => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.target.matches("input,textarea,select")) return;
  const k = e.key.toUpperCase(), map = e.shiftKey ? {R:"rect"} : {T:"trend", H:"hline", J:"hray", V:"vline", C:"cross", F:"fib"};
  const id = map[k]; if (!id) return; e.preventDefault();
  const g = TOOL_GROUPS.find((g?) => g[2].includes(id)); if (g) pickGroupTool(g[0], id); else setTool(id);
});

/* pontos já marcados durante a criação: bem visíveis (no toque o 1º ponto parecia não ter sido marcado) */
function markTemp(ctx?, pn?, d?){
  if (TD[d.type] && TD[d.type].free) return;   // pincel/marca-texto: só o traço, sem as bolinhas
  const col = d.color || "#2962ff", r = pn._touchUI ? 9 : 5.5;
  ctx.save(); ctx.setLineDash([]);
  (d.pts ? d.pts.slice(0, -1) : [d.p1, d.p3 ? d.p2 : null]).forEach((q?) => { const p = q && pn.pt(q); if (!p) return;
    ctx.fillStyle = withOp(col, .25); ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.2, 0, 7); ctx.fill();
    ctx.fillStyle = col; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); ctx.stroke(); });
  ctx.restore();
}

/* alça para mover a barra de ferramentas de desenho (celular); a posição fica salva */
function toolbarGrip(tb?){
  if (tb.querySelector(".tbgrip")) return;
  const g = document.createElement("div"); g.className = "tbgrip"; g.textContent = "⋯⋯"; g.title = t("Mover");
  tb.appendChild(g);   // alça embaixo da barra
  /* a barra nunca passa da área do gráfico: a altura máxima desconta a posição (senão a alça some atrás do menu de baixo) */
  /* limite de baixo: o topo da barra inferior do gráfico (#mBar: ativo, tempo gráfico, lápis…), do menu de navegação ou da tela — o que vier primeiro */
  const bottomLim = () => { const pr = tb.offsetParent.getBoundingClientRect(); let lim = Math.min(pr.bottom, window.visualViewport ? visualViewport.height : innerHeight);
    ["mBar", "mNav"].forEach((id?) => { const e = $(id); if (!e || !e.offsetParent) return; const r = e.getBoundingClientRect(); if (r.height && r.top > pr.top + 40) lim = Math.min(lim, r.top); });
    return lim - pr.top; };
  const fit = () => { if (!tb.offsetParent) return; const lim = bottomLim(); if (tb.offsetTop > lim - 140) tb.style.top = Math.max(0, lim - 140) + "px";
    tb.style.maxHeight = Math.max(120, lim - tb.offsetTop - 6) + "px"; };
  const place = () => { let ps = null; try { ps = JSON.parse(localStorage.getItem("tm-tbpos") || "null"); } catch(e) {}
    if (!tb.offsetParent) return; const pr = tb.offsetParent.getBoundingClientRect();
    if (ps){ tb.style.left = Math.max(0, Math.min(pr.width - tb.offsetWidth, ps.x)) + "px"; tb.style.top = Math.max(0, Math.min(Math.max(0, bottomLim() - 140), ps.y)) + "px"; }
    fit(); };
  window.addEventListener("resize", () => { if (document.body.classList.contains("m-draw")) place(); });
  g.addEventListener("pointerdown", (e?) => {
    e.preventDefault(); e.stopPropagation(); const r = tb.getBoundingClientRect(), pr = tb.offsetParent.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    let ps = null; const lim = bottomLim();
    const mv = (ev?) => { const x = Math.max(0, Math.min(pr.width - r.width, ev.clientX - pr.left - dx)), y = Math.max(0, Math.min(Math.max(0, lim - 140), ev.clientY - pr.top - dy));
      tb.style.left = x + "px"; tb.style.top = y + "px"; ps = {x, y}; fit(); };
    const upf = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", upf); window.removeEventListener("pointercancel", upf);
      if (ps) try { localStorage.setItem("tm-tbpos", JSON.stringify(ps)); } catch(e) {} };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", upf); window.addEventListener("pointercancel", upf);
  });
  new MutationObserver(() => { if (document.body.classList.contains("m-draw")) requestAnimationFrame(place); }).observe(document.body, {attributes:true, attributeFilter:["class"]});
}
