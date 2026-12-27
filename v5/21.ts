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
function chartShot(pane?){
  pane = pane || panes[P.selected]; if (!pane || !pane.chart || !pane.bars.length) return null;
  const cy0 = pane._crossY; pane._crossY = null;   // sem o rótulo da mira na imagem
  let src; try { src = pane.chart.takeScreenshot(true, false); } catch(e) { src = pane.chart.takeScreenshot(); }
  pane._crossY = cy0;   // inclui desenhos, rótulos e etiquetas (camada de cima), sem a mira
  const f = src.width / Math.max(1, pane.body.clientWidth), lk = lookOf(pane.i), inf = symInfo(pane.slot.symbol), b = pane.bars[pane.bars.length - 1], d = pane.dec || 2;
  const tmp = document.createElement("canvas").getContext("2d"), fam = "-apple-system,Segoe UI,Roboto,sans-serif";
  const up = b.close >= b.open, cU = up ? lk.up : lk.down, prev = pane.bars[pane.bars.length - 2], ch = prev ? b.close - prev.close : 0, pc = prev && prev.close ? ch / prev.close * 100 : 0;
  /* cabeçalho como no TradingView: linha de crédito/data e, abaixo, ativo + OHLC + variação, quebrando linha quando não cabe */
  const pad = 10 * f, W = src.width, LH = 20 * f;
  const items: any[] = [{t:inf.name + (inf.kind === "P" ? " (P)" : "") + " · " + ivLabel(pane.slot.interval) + (inf.ex ? " · " + inf.ex : ""), c:"#e0e3eb", b:true}];
  [["Abr", b.open], ["Máx.", b.high], ["Mín.", b.low], ["Fch", b.close]].forEach(([l, v]) => items.push({l:t(l), t:fmt(v, d), c:cU}));
  items.push({t:(ch >= 0 ? "+" : "") + fmt(ch, d) + " (" + (ch >= 0 ? "+" : "") + fmt(pc, 2) + "%)", c:cU});
  const fontOf = (it?) => (it.b ? "600 " + Math.round(14 * f) : Math.round(12.5 * f)) + "px " + fam;
  const widthOf = (it?) => { tmp.font = fontOf(it); let w = tmp.measureText(it.t).width; if (it.l){ tmp.font = Math.round(12.5 * f) + "px " + fam; w += tmp.measureText(it.l).width + 3 * f; } return w; };
  const rows = [[]]; let x = pad;
  items.forEach((it?) => { const w = widthOf(it); if (x + w > W - pad && rows[rows.length - 1].length){ rows.push([]); x = pad; } rows[rows.length - 1].push({...it, x, w}); x += w + 10 * f; });
  const top = 22 * f, H = Math.round(top + rows.length * LH + 6 * f);
  const c = document.createElement("canvas"); c.width = W; c.height = src.height + H;
  const g = c.getContext("2d"); g.fillStyle = lk.bg || "#151924"; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, H);
  g.textBaseline = "middle";
  g.font = Math.round(11.5 * f) + "px " + fam; g.fillStyle = "#787b86";
  g.fillText("TradingMiu · " + new Date().toLocaleString(LOCALE, {day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit"}), pad, top / 2 + 3 * f);
  rows.forEach((r?, k?) => r.forEach((it?) => { const y = top + k * LH + LH / 2; let x = it.x;
    if (it.l){ g.font = Math.round(12.5 * f) + "px " + fam; g.fillStyle = "#868993"; g.fillText(it.l, x, y); x += g.measureText(it.l).width + 3 * f; }
    g.font = fontOf(it); g.fillStyle = it.c; g.fillText(it.t, x, y); }));
  return c;
}
function shotName(pane?){ const d = new Date(), z = (n?) => String(n).padStart(2, "0");
  return "TradingMiu_" + symInfo(pane.slot.symbol).name + "_" + ivLabel(pane.slot.interval) + "_" + d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + "_" + z(d.getHours()) + "-" + z(d.getMinutes()) + ".png"; }
function shotDownload(){
  const pn = panes[P.selected], c = chartShot(pn); if (!c) return;
  c.toBlob((bl?) => { const a = $("dlLink"); a.href = URL.createObjectURL(bl); a.download = shotName(pn); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, "image/png");
}
function shotCopy(){
  const c = chartShot(); if (!c) return;
  c.toBlob(async (bl?) => {
    try { await navigator.clipboard.write([new ClipboardItem({"image/png":bl})]); toast(t("Captura do gráfico"), t("Imagem copiada para a área de transferência.")); }
    catch(e) { toast(t("Captura do gráfico"), t("Não foi possível copiar a imagem; use \"Baixar imagem\".")); }
  }, "image/png");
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
