/* ======================================================================
   Desenhos e alertas no gráfico: opções, configurações e barra de ações (toque)
   ====================================================================== */
function tick(){ try { if (window.TmAndroid && TmAndroid.tick) TmAndroid.tick(); else if (navigator.vibrate) navigator.vibrate(8); } catch(e) {} }
const DRAW_COLORS = ["#2962ff","#f23645","#089981","#ff9800","#9c27b0","#00bcd4","#ffeb3b","#e91e63","#787b86","#ffffff"];
function removeDraw(pane?, d?){
  const l = drawsOf(pane.slot.symbol), k = l.indexOf(d); if (k >= 0){ histPush(pane.slot.symbol); l.splice(k, 1); }
  if (selDraw === d) selDraw = null; save(); refreshDrawings(pane.slot.symbol); objBar(null);
}
function removeAlert(a?){
  const k = store.alerts.indexOf(a); if (k >= 0) store.alerts.splice(k, 1);
  if (selAlert === a) selAlert = null; save(); renderAlerts(); Quotes.want(); refreshDrawings(a.symbol); objBar(null);
}
/* opções de um desenho (botão direito no Windows; segurar o toque no celular) */
function drawItems(pane?, d?){
  const sym = pane.slot.symbol, items = [];
  if (d.type === "hline") items.push([t("Adicionar alerta neste preço"), () => quickAlert(sym, +d.p1.p.toFixed(pane.dec || 2)), {html:ph("alarm") + " " + t("Adicionar alerta neste preço")}]);
  items.push([t("Configurações do desenho…"), () => openDrawCfg(pane, d)]);
  items.push([t("Duplicar"), () => dupDraw(pane, d), {html:t("Duplicar") + '<span style="float:right;color:var(--muted);margin-left:28px">Ctrl + C, Ctrl + V</span>'}]);
  items.push([d.locked ? t("Desbloquear") : t("Bloquear"), () => { d.locked = !d.locked; save(); refreshDrawings(sym); if (pane._touchUI) objBar(pane, d); }]);
  items.push("-", [t("Remover"), () => removeDraw(pane, d)]);
  return items;
}
/* cópia do desenho um pouco abaixo do original (Duplicar e Ctrl+C / Ctrl+V) */
function dupDraw(pane?, d?){
  const sym = pane.slot.symbol, c = JSON.parse(JSON.stringify(d, (k?, v?) => k[0] === "_" ? undefined : v)); c.id = uid(); c.locked = false;
  /* cópia deslocada ~24 px para a direita e para baixo (fácil de ver que duplicou); fora da tela, só no preço */
  const dp = (pane.series.coordinateToPrice(0) - pane.series.coordinateToPrice(24)) || 0;
  const mv = (q?) => { const s = pane.pt(q), n = s && pane.fromXY(s.x + 24, s.y + 24); if (n){ q.t = n.t; q.p = n.p; } else q.p -= dp; };
  ["p1", "p2", "p3"].forEach((k?) => { if (c[k]) mv(c[k]); }); if (c.pts) c.pts.forEach(mv);
  histPush(sym); drawsOf(sym).push(c); selDraw = c; save(); refreshDrawings(sym); objBar(pane, c); return c;
}
let drawClip = null;
document.addEventListener("keydown", (e?) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.target.matches("input,select,textarea") || document.querySelector(".modal.open")) return;
  const k = e.key.toLowerCase();
  if (k === "c" && selDraw && !selDraw._tool){ drawClip = JSON.parse(JSON.stringify(selDraw, (k2?, v?) => k2[0] === "_" ? undefined : v)); e.preventDefault(); }
  else if (k === "v" && drawClip){ const pn = panes[P.selected]; if (!pn || !pn.series) return; e.preventDefault(); drawClip = JSON.parse(JSON.stringify(dupDraw(pn, drawClip))); }
});
function alertItems(pane?, a?){
  return [[t("Editar alerta…"), () => openAlertDlg({edit:a})],
    [t("Desativar alerta"), () => { a.active = false; a.stopReason = "manual"; if (selAlert === a) selAlert = null; save(); renderAlerts(); Quotes.want(); refreshDrawings(a.symbol); objBar(null); }],
    "-", [t("Remover alerta"), () => removeAlert(a)]];
}
const isAlert = (o?) => o && o.cond !== undefined && o.price !== undefined && !o.p1;
function objMenu(pane?, o?, b?){ if (b && reopenSame(b)){ popClosed.el = null; return; } const r = b ? b.getBoundingClientRect() : pane.body.getBoundingClientRect(); menu(b ? r.left : r.left + r.width / 2 - 120, b ? r.bottom + 4 : r.top + 60, isAlert(o) ? alertItems(pane, o) : drawItems(pane, o)); }
function objCfg(pane?, o?){ if (isAlert(o)) openAlertDlg({edit:o}); else openDrawCfg(pane, o); }
/* barra flutuante do objeto selecionado (mouse e toque), como no TradingView:
   cor da linha, cor do texto, espessura, estilo, configurações, alerta, bloquear, mais e remover */
const HAS_FILL = (d?) => ["rect", "channel", "ellipse", "triangle"].includes(d.type) || !!(TD[d.type] && TD[d.type].fill && true);
const lnSvg = (w?, dash?) => '<svg viewBox="0 0 40 10" width="40" height="10"><line x1="2" y1="5" x2="38" y2="5" stroke="currentColor" stroke-width="' + w + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + "/></svg>";
const DASHES = [["solid", ""], ["dashed", "6 4"], ["dotted", "2 3"]];
/* limite de cima da barra rápida: logo abaixo da barra das abas (Windows); no celular, o topo do gráfico */
const objBarTop = () => { const tb = $("titlebar"); return tb && !$("mNav") && tb.offsetHeight ? tb.getBoundingClientRect().bottom + 2 : 2; };
let objBarPos = null; try { objBarPos = JSON.parse(localStorage.getItem("tm-objbar") || "null"); } catch(e) {}
function objBar(pane?, o?){
  document.querySelectorAll(".objbar").forEach((b?) => b.remove());
  if (!pane || !o){ histSettle(); return; }
  const td = !!o._tool;   // estilo padrão da ferramenta (pincel/marca-texto), sem desenho selecionado
  if (!isAlert(o) && !td) histArm(pane.slot.symbol);
  const bar: any = document.createElement("div"), al = isAlert(o), sym = pane.slot.symbol, apply = () => { if (!al) rememberStyle(o); save(); refreshDrawings(sym); };
  bar.className = "objbar" + (td ? " tooldef" : ""); bar._type = o.type; bar.addEventListener("pointerdown", (e?) => e.stopPropagation());
  const btn = (svg?, title?, fn?, cls?, under?) => { const b = document.createElement("button"); b.innerHTML = (String(svg).startsWith("<svg") ? svg : '<svg viewBox="0 0 24 24">' + svg + "</svg>") + (under != null ? '<i style="background:' + under + '"></i>' : ""); b.title = title; if (title) b.setAttribute("aria-label", title); if (cls) b.className = cls;
    b.addEventListener("click", (e?) => { e.stopPropagation(); fn(b); }); bar.appendChild(b); return b; };
  /* alça para arrastar a barra (posição fica salva) */
  const grip = document.createElement("span"); grip.className = "grip"; grip.innerHTML = ph("dots-six-vertical"); bar.appendChild(grip);
  grip.addEventListener("pointerdown", (e?) => {
    e.preventDefault(); const r = bar.getBoundingClientRect(), pr = pane.body.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mv = (ev?) => { const x = Math.max(0, Math.min(pr.width - r.width, ev.clientX - pr.left - dx)), y = Math.max(objBarTop() - pr.top, Math.min(pr.height - r.height, ev.clientY - pr.top - dy));   // pode subir até a barra das abas (cobre a barra de botões, nunca as abas)
      setPos(x, y); objBarPos = {x:x / pr.width, y}; };
    const upf = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", upf); try { localStorage.setItem("tm-objbar", JSON.stringify(objBarPos)); } catch(e) {} };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", upf);
  });
  if (!al){
    const def = TD[o.type];
    if (!["measure", "long", "short"].includes(o.type) && !(def && def.noColor)) btn(ph("pencil-simple"), t("Cor da linha"), (b?) => colorPop(b, o.color || (def ? def.color : "#2962ff"), o.opacity ?? 1, (c?, op?) => { o.color = c; o.opacity = op; b.querySelector("i").style.background = c; apply(); }), "", o.color || (def ? def.color : "#2962ff"));
    if (HAS_FILL(o)) btn(ph("paint-bucket"), t("Preenchimento"), (b?) => colorPop(b, o.fill || o.color || "#2962ff", o.fillOp ?? .13, (c?, op?) => { o.fill = c; o.fillOp = op; b.querySelector("i").style.background = c; apply(); }), "", o.fill || o.color || "#2962ff");
    if (o.text || o.type === "text") btn(ph("text-t"), t("Cor do texto"), (b?) => colorPop(b, o.tcolor || o.color || (def && def.color) || "#2962ff", null, (c?) => { if (o.type === "text") o.color = c; o.tcolor = c; b.querySelector("i").style.background = c; apply(); }), "", o.tcolor || o.color || (def && def.color) || "#2962ff");
    if (o.type !== "text" && o.type !== "long" && o.type !== "short" && !(def && def.noWidth)){
      const wb = btn("", t("Espessura"), (b?) => menuAt(b, ((def && def.widths) || [1, 2, 3, 4]).map((w?) => [w + "px", () => { o.width = w; apply(); objBar(pane, o); }, {html:(def && def.pxList ? "" : lnSvg(w) + " ") + w + "px", on:Math.round(+o.width || 2) === w}])), "wide");
      wb.innerHTML = (def && def.pxList ? "" : '<span class="lw"><b style="height:' + Math.max(1, Math.min(6, +o.width || 2)) + 'px"></b></span>') + "<small>" + (Math.round(+o.width || 2)) + "px</small>";
      const sb = def && def.noDash ? null : btn("", t("Estilo"), (b?) => menuAt(b, DASHES.map(([v, da]) => [v, () => { o.dash = v; apply(); objBar(pane, o); }, {html:lnSvg(2, da), on:(o.dash || "solid") === v}])), "wide");
      if (sb) sb.innerHTML = lnSvg(2, (DASHES.find((x?) => x[0] === (o.dash || "solid")) || DASHES[0])[1]);
    }
  }
  if (td) btn(ph("gear"), t("Configurações"), () => openDrawCfg(pane, o));   // pincel/marca-texto: fundo, pontas e modelos valem para os próximos traços
  if (!td){
  btn(ph("gear"), t("Configurações"), () => objCfg(pane, o));
  if (!al && (o.type === "hline" || o.type === "hray")) btn(ph("alarm"), t("Adicionar alerta neste preço"), () => quickAlert(sym, +o.p1.p.toFixed(pane.dec || 2)));
  if (!al) btn(ph(o.locked ? "lock-simple" : "lock-open"), o.locked ? t("Desbloquear") : t("Bloquear"), () => { o.locked = !o.locked; apply(); objBar(pane, o); }, o.locked ? "on" : "");
  btn(ph("trash"), t("Remover"), () => al ? removeAlert(o) : removeDraw(pane, o), "del");   // lixeira ao lado do cadeado, antes do "⋯"
  btn(ph("dots-three"), t("Mais"), (b?) => objMenu(pane, o, b));
  }
  pane.body.appendChild(bar);
  /* no computador a barra fica solta na janela (posição fixa), para poder subir até a barra superior sem ser cortada pelo gráfico */
  const loose = !$("mNav");   // a versão do celular tem o menu de navegação #mNav
  function setPos(x?, y?){ const pr = pane.body.getBoundingClientRect(); bar.style.transform = "none";
    if (loose){ bar.style.left = pr.left + x + "px"; bar.style.top = pr.top + y + "px"; } else { bar.style.left = x + "px"; bar.style.top = Math.max(0, y) + "px"; } }
  if (loose){ const r = bar.getBoundingClientRect(); document.body.appendChild(bar); bar.style.position = "fixed"; bar.style.zIndex = 60; bar.style.left = r.left + "px"; bar.style.top = r.top + "px"; bar.style.transform = "none"; }
  if (objBarPos){ const pr = pane.body.getBoundingClientRect(), r = bar.getBoundingClientRect();
    setPos(Math.max(0, Math.min(pr.width - r.width, objBarPos.x * pr.width)), Math.max(objBarTop() - pr.top, Math.min(pr.height - r.height, objBarPos.y))); }
}
function escH(s?){ return String(s).replace(/[&<>"']/g, (c?) => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"})[c]); }   /* também ' (atributos entre aspas simples) */
/* menu pequeno abaixo de um botão */
function menuAt(b?, items?){ if (reopenSame(b)){ popClosed.el = null; return; } const r = b.getBoundingClientRect(); menu(r.left, r.bottom + 4, items); }

/* ===== captura do gráfico (câmera): baixar imagem ou copiar para a área de transferência ===== */
const SHOT_FAM = "-apple-system,Segoe UI,Roboto,sans-serif";
/* pixels do gráfico: inclui desenhos, rótulos e etiquetas (camada de cima), sem a mira */
function shotSrc(pane?){
  const cy0 = pane._crossY; pane._crossY = null;   // sem o rótulo da mira na imagem
  try { try { return pane.chart.takeScreenshot(true, false); } catch(e) { return pane.chart.takeScreenshot(); } }
  finally { pane._crossY = cy0; }
}
/* textos do cabeçalho (ativo + OHLC + variação), quebrados em linhas que cabem em W; f = pixels da imagem por pixel da tela */
function shotHead(pane?, f?, W?, pad?){
  const lk = lookOf(pane.i), inf = symInfo(pane.slot.symbol), d = pane.dec || 2, b = pane.bars[pane.bars.length - 1];
  const items: any[] = [{t:inf.name + (inf.kind === "P" ? " (P)" : "") + " · " + ivLabel(pane.slot.interval) + (inf.ex ? " · " + inf.ex : ""), c:pane.cell.classList.contains("lightbg") ? "#131722" : "#e0e3eb", b:true}];
  if (b){
    const cU = b.close >= b.open ? lk.up : lk.down, prev = pane.bars[pane.bars.length - 2], ch = prev ? b.close - prev.close : 0, pc = prev && prev.close ? ch / prev.close * 100 : 0;
    [["Abr", b.open], ["Máx.", b.high], ["Mín.", b.low], ["Fch", b.close]].forEach(([l, v]) => items.push({l:t(l), t:fmt(v, d), c:cU}));
    items.push({t:(ch >= 0 ? "+" : "") + fmt(ch, d) + " (" + (ch >= 0 ? "+" : "") + fmt(pc, 2) + "%)", c:cU});
  }
  const tmp = document.createElement("canvas").getContext("2d");
  const widthOf = (it?) => { tmp.font = shotFont(it, f); let w = tmp.measureText(it.t).width; if (it.l){ tmp.font = shotFont({}, f); w += tmp.measureText(it.l).width + 3 * f; } return w; };
  const rows = [[]]; let x = pad;
  items.forEach((it?) => { const w = widthOf(it); if (x + w > W - pad && rows[rows.length - 1].length){ rows.push([]); x = pad; } rows[rows.length - 1].push({...it, x, w}); x += w + 10 * f; });
  return rows;
}
const shotFont = (it?, f?) => (it.b ? "600 " + Math.round(14 * f) : Math.round(12.5 * f)) + "px " + SHOT_FAM;
/* escreve o cabeçalho em (x0, y0); halo = cor do contorno, para o texto que fica por cima das velas */
function shotHeadDraw(g?, rows?, f?, LH?, x0?, y0?, halo?){
  const put = (s?, x?, y?) => { if (halo){ g.strokeStyle = halo; g.lineWidth = 4 * f; g.lineJoin = "round"; g.strokeText(s, x, y); } g.fillText(s, x, y); };
  g.textBaseline = "middle";
  rows.forEach((r?, k?) => r.forEach((it?) => { const y = y0 + k * LH + LH / 2; let x = x0 + it.x;
    if (it.l){ g.font = shotFont({}, f); g.fillStyle = "#868993"; put(it.l, x, y); x += g.measureText(it.l).width + 3 * f; }
    g.font = shotFont(it, f); g.fillStyle = it.c; put(it.t, x, y); }));
}
function shotCredit(g?, f?, pad?, top?){
  g.textBaseline = "middle"; g.font = Math.round(11.5 * f) + "px " + SHOT_FAM; g.fillStyle = "#787b86";
  g.fillText("TradingMiu · " + new Date().toLocaleString(LOCALE, {day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit"}), pad, top / 2 + 3 * f);
}
function chartShot(pane?){
  pane = pane || panes[P.selected]; if (!pane || !pane.chart || !pane.bars.length) return null;
  const src = shotSrc(pane), f = src.width / Math.max(1, pane.body.clientWidth);
  /* cabeçalho como no TradingView: linha de crédito/data e, abaixo, ativo + OHLC + variação, quebrando linha quando não cabe */
  const pad = 10 * f, W = src.width, LH = 20 * f, rows = shotHead(pane, f, W, pad), top = 22 * f, H = Math.round(top + rows.length * LH + 6 * f);
  const c = document.createElement("canvas"); c.width = W; c.height = src.height + H;
  const g = c.getContext("2d"); g.fillStyle = lookOf(pane.i).bg || "#151924"; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, H);
  shotCredit(g, f, pad, top); shotHeadDraw(g, rows, f, LH, 0, top);
  return c;
}
/* a grade inteira, com cada gráfico no lugar e no tamanho em que está na tela e o cabeçalho por cima das velas, como no app.
   Com um gráfico só (layout de 1 ou gráfico maximizado), é a imagem desse gráfico */
function screenShot(){
  if (visibleCount() < 2 || maxIdx != null) return chartShot(panes[maxIdx != null ? maxIdx : P.selected]);
  const shots = allIdx().map((i?) => { const pn = panes[i]; return pn && pn.chart && pn.bars.length ? {pn, src:shotSrc(pn)} : {pn, src:null}; });
  const first = shots.find((s?) => s.src); if (!first) return null;
  const f0 = first.src.width / Math.max(1, first.pn.body.clientWidth), f = Math.abs(f0 - Math.round(f0)) < .02 ? Math.round(f0) : f0, G = grid.getBoundingClientRect(), px = (v?) => Math.round(v * f), top = px(26);
  const c = document.createElement("canvas"); c.width = px(G.width); c.height = px(G.height) + top;
  const g = c.getContext("2d"); g.fillStyle = "#151924"; g.fillRect(0, 0, c.width, top); g.fillStyle = "#2a2e39"; g.fillRect(0, top, c.width, c.height - top);   // o fundo da grade é a linha entre os gráficos
  shotCredit(g, f, 10 * f, 20 * f);
  shots.forEach(({pn, src}: any, i?) => {
    const box = (el?) => { const r = el.getBoundingClientRect(), x = px(r.left - G.left), y = px(r.top - G.top); return [x, y + top, px(r.right - G.left) - x, px(r.bottom - G.top) - y]; };
    const cell = cellAt(i), bg = lookOf(i).bg || "#151924", [x, y, w, h] = box(cell);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h);
    if (src){ const [bx, by] = box(pn.body); g.drawImage(src, bx, by); }   // sem esticar: a biblioteca arredonda o tamanho do gráfico em até 1 px
    if (pn && pn.slot){ const pad = 8 * f; shotHeadDraw(g, shotHead(pn, f, w - px(64), pad), f, 18 * f, x, y + 4 * f, bg); }   // 64: a escala de preço
    g.restore();
  });
  return c;
}
/* nome do arquivo: o ativo, ou a quantidade de gráficos quando a imagem é da grade (sem pane) */
function shotName(pane?){ const d = new Date(), z = (n?) => String(n).padStart(2, "0");
  return "TradingMiu_" + (pane ? symInfo(pane.slot.symbol).name + "_" + ivLabel(pane.slot.interval) : "grade-" + visibleCount()) + "_" + d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + "_" + z(d.getHours()) + "-" + z(d.getMinutes()) + ".png"; }
/* PNG pronto na hora, dentro do próprio clique: o toBlob só entrega quando a página fica ociosa, o que demora com os gráficos
   andando, e aí o navegador pode não aceitar mais o download ou a cópia como pedido da pessoa */
function shotBlob(c?){ const b = atob(c.toDataURL("image/png").split(",")[1]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Blob([a], {type:"image/png"}); }
/* gráfico na tela que ainda está buscando as velas (o que falhou mostra o erro no lugar de "Carregando…") */
function shotLoading(){
  return (maxIdx != null ? [maxIdx] : allIdx()).some((i?) => { const pn = panes[i]; if (!pn || pn.dead || !pn.src || !pn.plan || pn.bars.length) return false;
    const m = pn.body.querySelector(".msg"); return !m || m.textContent === t("Carregando…"); });
}
/* {blob, name} da tela, ou uma promessa disso enquanto houver gráfico carregando (espera até 8 s e usa o que já chegou) */
function shotTake(): any {
  const take = () => { const c = screenShot(); if (!c) throw new Error("sem gráfico carregado");
    return {blob:shotBlob(c), name:shotName(visibleCount() < 2 || maxIdx != null ? panes[maxIdx != null ? maxIdx : P.selected] : null)}; };
  if (!shotLoading()) return take();
  toast(t("Captura do gráfico"), t("Carregando…")); const t0 = Date.now();
  return new Promise<void>((ok) => { const w = () => shotLoading() && Date.now() - t0 < 8000 ? setTimeout(w, 100) : ok(); w(); }).then(take);
}
async function shotDownload(){
  try { const r = shotTake(), s = r.then ? await r : r, a = $("dlLink"), u = URL.createObjectURL(s.blob); a.href = u; a.download = s.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
  catch(e) { console.error("captura:", e); toast(t("Captura do gráfico"), t("Não foi possível salvar.")); }
}
async function shotCopy(){
  try { const r = shotTake(); window.focus();   // a cópia só é aceita com a página em foco
    await navigator.clipboard.write([new ClipboardItem({"image/png":r.then ? r.then((s?) => s.blob) : r.blob})]); toast(t("Captura do gráfico"), t("Imagem copiada para a área de transferência.")); }
  catch(e) { console.error("captura:", e); toast(t("Captura do gráfico"), t("Não foi possível copiar a imagem; use \"Baixar imagem\".")); }
}
{ const cam = $("camBtn");
  if (cam) cam.addEventListener("click", (e?) => { e.stopPropagation(); const r = cam.getBoundingClientRect(), k = (s?) => '<span style="float:right;color:var(--muted);margin-left:28px">' + s + "</span>";
    menu(r.right - 280, r.bottom + 4, [{h:t("Captura do gráfico")},
      ["", shotDownload, {html:"⤓ " + t("Baixar imagem") + k("Ctrl + Alt + S")}],
      ["", shotCopy, {html:"⧉ " + t("Copiar imagem") + k("Ctrl + Shift + S")}]]); });
  document.addEventListener("keydown", (e?) => {
    if (e.code !== "KeyS" || !e.ctrlKey || e.target.matches("input,select,textarea")) return;
    if (e.altKey && !e.shiftKey){ e.preventDefault(); shotDownload(); }
    else if (e.shiftKey && !e.altKey){ e.preventDefault(); shotCopy(); }
  });
}
