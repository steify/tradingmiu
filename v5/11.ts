/* ======================================================================
   Menu do botão direito
   ====================================================================== */
function openCtx(x?, y?, pane?, price?, drawing?){
  const m = $("ctx"); m.innerHTML = "";
  const d = pane.dec || 2;
  const add = (label?, fn?, icon?) => { const b = document.createElement("button"); if (icon){ b.innerHTML = ph(icon) + " "; b.appendChild(document.createTextNode(label)); } else b.textContent = label; b.addEventListener("click", () => { closeCtx(); fn(); }); m.appendChild(b); };
  const sep = () => { const s = document.createElement("div"); s.className = "csep"; m.appendChild(s); };
  if (drawing){ drawItems(pane, drawing).forEach((it?) => it === "-" ? sep() : add(it[0], it[1])); sep(); }
  /* 0.52.0: mesma ordem do menu do TradingView */
  add(t("Resetar gráfico"), () => askResetView(pane), "arrow-counter-clockwise");
  sep();
  if (price != null && pane.src){
    add(t("Copiar preço {0}", fmt(price, d)), () => { try { navigator.clipboard.writeText(price.toFixed(d)); toast(t("Preço copiado"), price.toFixed(d)); } catch(e) {} }, "copy-simple");
    if (!pane.rp) add(t("Criar alerta em {0}", fmt(price, d)), () => quickAlert(pane.slot.symbol, +price.toFixed(d)), "alarm");
    add(t("Desenhar linha horizontal em {0}", fmt(price, d)), () => pane.commit({id:uid(), type:"hline", p1:{t:0, p:price}, color:"#2962ff"}));
    sep();
  }
  /* travar a linha vertical da mira no horário do clique (fica no gráfico até destravar) */
  if (pane._vlock != null) add(t("Destravar a linha vertical"), () => pane.setVLock(null));
  else if (pane._ctxTime != null) add(t("Travar a linha vertical por tempo"), () => pane.setVLock(pane._ctxTime));
  if (typeof openObjTree === "function" && document.getElementById("objPane")) add(t("Árvore de objetos"), () => openObjTree(), "tree-structure");
  const clip = (window as any).__indClip; if (clip) add(t("Colar {0}", indTitle(clip)), () => { pane.slot.inds = pane.slot.inds || []; pane.slot.inds.push(JSON.parse(JSON.stringify(clip))); select(pane.i); applyInds(true); }, "copy-simple");
  const nInd = (pane.slot.inds || []).length;
  if (nInd) add(nInd === 1 ? t("Remover 1 indicador") : t("Remover {0} indicadores", nInd), () => { pane.slot.inds = []; applyInds(true); }, "trash");
  add(t("Remover desenhos deste ativo"), () => { histPush(pane.slot.symbol); store.drawings[drawKey(pane.slot.symbol)] = []; selDraw = null; save(); refreshDrawings(pane.slot.symbol); }, "trash");
  sep();
  add(t("Configurações do gráfico…"), () => openCfg(pane.i), "gear");
  if (!document.getElementById("tmMore")) add(t("Configurações do app…"), () => openAppCfg(), "sliders");   /* sem a barra de título (site), o painel do app abre por aqui */
  m.classList.add("open");
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(x, innerWidth - r.width - 6) + "px"; m.style.top = Math.min(y, innerHeight - r.height - 6) + "px";
}
/* recolhe/expande a lista de indicadores (linha de status) em todos os gráficos do layout */
function setLegendAll(col?){
  allIdx().forEach((i?) => { P.slots[i].legCol = col; const p = panes[i]; if (p){ p.buildLegendRows(); p.updLegend(); } });
  save();
}
function closeCtx(){ $("ctx").classList.remove("open"); const f = $("ctx2"); if (f) f.style.display = "none"; }
/* menu genérico: itens [rótulo, ação, {on, html}] | "-" (separador) | {h:"título"} */
function menu(x?, y?, items?){
  const m = $("ctx"); m.innerHTML = ""; delete m.dataset.owner;
  items.forEach((it?) => {
    if (it === "-"){ const s = document.createElement("div"); s.className = "csep"; m.appendChild(s); return; }
    if (it && it.h){ const h = document.createElement("div"); h.className = "ctxh"; h.textContent = it.h; m.appendChild(h); return; }
    const [label, fn, o] = it, b: any = document.createElement("button");
    if (o && o.html) b.innerHTML = o.html; else b.textContent = label; if (o && o.on) b.className = "on"; if (o && o.disabled){ b.disabled = true; b.style.opacity = .45; }
    b.addEventListener("click", () => { if (b._long){ b._long = false; return; } closeCtx(); fn(); }); m.appendChild(b);
    /* segurar o toque (ou botão direito) num item: ação alternativa, ex.: excluir a lista */
    if (o && o.long){ let tm = 0; const fire = (ev?) => { if (ev) ev.preventDefault(); b._long = true; closeCtx(); o.long(); };
      b.addEventListener("pointerdown", () => { clearTimeout(tm); tm = setTimeout(() => { fire(); if (navigator.vibrate) try { navigator.vibrate(15); } catch(e) {} }, 550); });
      ["pointerup", "pointerleave", "pointercancel"].forEach((k?) => b.addEventListener(k, () => clearTimeout(tm)));
      b.addEventListener("contextmenu", (e?) => { clearTimeout(tm); fire(e); }); }
  });
  placeCtx(m, x, y);
}
function placeCtx(m?, x?, y?){ m.classList.add("open"); const r = m.getBoundingClientRect(); m.style.left = Math.max(6, Math.min(x, innerWidth - r.width - 6)) + "px"; m.style.top = Math.max(6, Math.min(y, innerHeight - r.height - 6)) + "px"; }
/* altera uma opção de aparência só deste gráfico */
function setLook(i?, v?){ Object.assign(P.slots[i].look, v); save(); remount([i]); }
/* janela de confirmação simples (no celular vira folha de baixo) */
/* texto em português que gerou esta tradução (para saber se o botão apaga algo, em qualquer idioma) */
const ptOf = (s: string): string => ["Excluir", "Remover", "Desconectar", "Apagar", "Limpar", "Sair"].find((k) => t(k) === s) || s;
function confirmBox(title?, text?, okLabel?, fn?){
  let m = $("cfmModal");
  if (!m){ m = document.createElement("div"); m.className = "modal"; m.id = "cfmModal"; m.innerHTML = '<div class="dlg" style="width:380px"></div>'; document.body.appendChild(m);
    m.addEventListener("mousedown", (e?) => { if (e.target === m) m.classList.remove("open"); }); }
  const close = () => window.closeSheets ? window.closeSheets() : m.classList.remove("open");
  const d = m.firstChild; d.innerHTML = "<h3></h3>" + '<div class="note"></div><div class="btns">' + ui.btn(t("Cancelar"), {kind:"quiet", cls:"no"}) + ui.btn(okLabel, {kind:/^(Excluir|Remover|Desconectar|Apagar|Limpar|Sair)/.test(ptOf(okLabel)) ? "bad" : "main", cls:"ok"}) + "</div>";
  d.querySelector("h3").textContent = title; d.querySelector(".note").textContent = text;
  d.querySelector(".no").onclick = close; d.querySelector(".ok").onclick = () => { close(); fn(); };
  m.classList.add("open");
}
function askResetView(pane?){ if (pane) confirmBox(t("Resetar o gráfico?"), t("Volta o zoom, a posição e a escala de preço ao padrão. Indicadores e desenhos não são apagados."), t("Resetar"), () => resetView(pane)); }
function resetView(pane?){ const ps = pane.chart.priceScale(pane.sc), ts = pane.chart.timeScale(); ps.setAutoScale(true); delete pane.slot.view; ts.applyOptions({barSpacing:DEF_BAR_SPACING}); ts.scrollToPosition(ts.options().rightOffset, false); save(); }
/* menu do botão direito sobre a escala de preço (como no TradingView) */
function openScaleCtx(x?, y?, pane?){
  select(pane.i);
  const m = $("ctx"); m.innerHTML = ""; const lk = lookOf(pane.i), i = pane.i;
  const add = (label?, fn?, on?, key?) => { const b = document.createElement("button"); b.className = "ck";
    b.innerHTML = '<span class="mk">' + (on ? ph("check") : "") + '</span><span class="lbl"></span>' + (key ? '<span class="key' + (/^(Alt|Ctrl|Shift)/.test(key) ? " kb" : "") + '">' + key + "</span>" : "");
    b.querySelector(".lbl").textContent = label; b.addEventListener("click", () => { closeCtx(); fn(); }); m.appendChild(b); };
  const sep = () => { const s = document.createElement("div"); s.className = "csep"; m.appendChild(s); };
  const ps = pane.chart.priceScale(pane.sc);
  add("Auto (adapta dados à tela)", () => { if (lk.lockRatio) setLook(i, {lockRatio:false}); ps.setAutoScale(true); }, ps.options().autoScale && !lk.lockRatio);
  const ratio = pane.priceRatio();
  add("Fixar razão preço por barra", () => { if (lk.lockRatio) setLook(i, {lockRatio:false}); else if (ratio){ setLook(i, {lockRatio:true, ratio}); } }, !!lk.lockRatio,
    ratio ? (lk.lockRatio && lk.ratio ? lk.ratio : ratio).toLocaleString(LOCALE, {maximumFractionDigits:4, minimumFractionDigits:4}) : "");
  add("Apenas escala de preço", () => setLook(i, {priceOnly:!lk.priceOnly}), lk.priceOnly);
  add("Inverter escala", () => setLook(i, {invert:!lk.invert}), lk.invert, "Alt + I");
  sep();
  add("Regular", () => setLook(i, {mode:"normal"}), lk.mode === "normal");
  add("Percentual", () => setLook(i, {mode:lk.mode === "pct" ? "normal" : "pct"}), lk.mode === "pct", "Alt + P");
  add("Indexada em 100", () => setLook(i, {mode:"idx"}), lk.mode === "idx");
  add("Logarítmica", () => setLook(i, {mode:lk.mode === "log" ? "normal" : "log"}), lk.mode === "log", "Alt + L");
  sep();
  add(lk.scaleLeft ? "Mover a escala para direita" : "Mover a escala para esquerda", () => setLook(i, {scaleLeft:!lk.scaleLeft}));
  sep();
  /* submenus, como no TradingView: no Windows abrem ao lado ao passar o mouse; no celular (toque) trocam o menu, com "voltar" */
  const touch = matchMedia("(pointer:coarse)").matches;
  const sub = (label?, items?) => { const b = document.createElement("button"); b.className = "ck sub";
    b.innerHTML = '<span class="mk"></span><span class="lbl"></span><span class="key">' + ph("caret-right") + "</span>"; b.querySelector(".lbl").textContent = t(label);
    if (touch){
      b.addEventListener("click", (e?) => { e.stopPropagation(); m.innerHTML = "";
        const bk = document.createElement("button"); bk.className = "ck back"; bk.innerHTML = '<span class="mk">' + ph("arrow-left") + '</span><span class="lbl"></span>'; bk.querySelector(".lbl").textContent = t(label);
        bk.addEventListener("click", (ev?) => { ev.stopPropagation(); openScaleCtx(x, y, pane); }); m.appendChild(bk); sep(); items(m); });
    } else {
      const open = () => {
        let f = $("ctx2"); if (!f){ f = document.createElement("div"); f.id = "ctx2"; f.className = "ctxsub"; document.body.appendChild(f); }
        if (f.dataset.for === label && f.style.display === "block") return;
        m.querySelectorAll(".ck.sub.on").forEach((x?) => x.classList.remove("on")); b.classList.add("on");
        f.innerHTML = ""; f.dataset.for = label; items(f); f.style.display = "block";
        const r = b.getBoundingClientRect(), w = f.offsetWidth, h = f.offsetHeight;
        const left = r.right + w + 4 <= innerWidth ? r.right - 2 : Math.max(4, r.left - w + 2);
        f.style.left = left + "px"; f.style.top = Math.max(4, Math.min(innerHeight - h - 4, r.top - 6)) + "px";
      };
      b.addEventListener("mouseenter", open); b.addEventListener("click", (e?) => { e.stopPropagation(); open(); });
    }
    m.appendChild(b); };
  /* itens dos submenus vão para o painel do submenu (to) */
  const addTo = (to?, label?, fn?, on?) => { const b = document.createElement("button"); b.className = "ck";
    b.innerHTML = '<span class="mk">' + (on ? ph("check") : "") + '</span><span class="lbl"></span>'; b.querySelector(".lbl").textContent = t(label);
    b.addEventListener("click", () => { closeCtx(); fn(); }); to.appendChild(b); };
  /* passar o mouse num item comum fecha o submenu aberto */
  m.addEventListener("mouseover", (e?) => { const b = e.target.closest(".ck"); if (b && !b.classList.contains("sub") && !touch){ const f = $("ctx2"); if (f) f.style.display = "none"; m.querySelectorAll(".ck.sub.on").forEach((x?) => x.classList.remove("on")); } });
  sub("Legendas", (to?) => {
    addTo(to, "Legenda do símbolo", () => setLook(i, {symLabel:!lk.symLabel}), lk.symLabel);
    addTo(to, "Legenda de último preço do símbolo", () => setLook(i, {lastLabel:!lk.lastLabel}), lk.lastLabel);
    addTo(to, "Legenda do fechamento do dia anterior", () => setLook(i, {prevLabel:!lk.prevLabel}), lk.prevLabel);
    addTo(to, "Legenda de preços máximo e mínimo", () => setLook(i, {hiloLabel:!lk.hiloLabel}), lk.hiloLabel);
    addTo(to, "Legenda do nome de indicadores", () => setLook(i, {indNames:!lk.indNames}), lk.indNames);
    addTo(to, "Legenda de indicadores", () => setLook(i, {indLabels:!lk.indLabels}), lk.indLabels);
    addTo(to, "Contagem para fechamento", () => setLook(i, {countdown:!lk.countdown}), lk.countdown);
  });
  sub("Linhas", (to?) => {
    addTo(to, "Linha de preços", () => setLook(i, {lastLine:!lk.lastLine}), lk.lastLine);
    addTo(to, "Linha de fechamento anterior", () => setLook(i, {prevLine:!lk.prevLine}), lk.prevLine);
    addTo(to, "Linhas de preço máximo e mínimo", () => setLook(i, {hiloLine:!lk.hiloLine}), lk.hiloLine);
  });
  add("Botão '+'", () => setLook(i, {plusBtn:lk.plusBtn === false}), lk.plusBtn !== false);
  sep();
  add("Mais configurações…", () => openCfg(i, "scales"));
  placeCtx(m, x, y);
}
/* atalhos do TradingView para a escala (gráfico ativo) */
document.addEventListener("keydown", (e?) => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.target.matches("input,select,textarea")) return;
  const k = e.key.toLowerCase(), i = P.selected, lk = lookOf(i);
  if (k === "l"){ e.preventDefault(); setLook(i, {mode:lk.mode === "log" ? "normal" : "log"}); }
  else if (k === "p"){ e.preventDefault(); setLook(i, {mode:lk.mode === "pct" ? "normal" : "pct"}); }
  else if (k === "i"){ e.preventDefault(); setLook(i, {invert:!lk.invert}); }
  else if (k === "r"){ e.preventDefault(); const p = panes[i]; if (p) resetView(p); }
});
/* clicar no mesmo botão com o menu aberto só fecha (antes fechava no mousedown e o clique reabria) */
let popClosed = {t:0, el:null};
document.addEventListener("mousedown", (e?) => { if (!e.target.closest("#ctx,#ctx2,#mBar")){ if ($("ctx").classList.contains("open")) popClosed = {t:Date.now(), el:e.target}; closeCtx(); } });
const reopenSame = (b?) => b && popClosed.el && b.contains(popClosed.el) && Date.now() - popClosed.t < 450;

