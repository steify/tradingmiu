/* ======================================================================
   Barra de ferramentas de desenho (única, à esquerda)
   ====================================================================== */
/* clique na setinha do botão (abre a lista de opções): vale onde ela estiver, com ou sem o nome embaixo do ícone */
const gmoreHit = (b?, e?) => { const g = b.querySelector(".gmore"); if (!g || !e || !e.detail) return false; const r = g.getBoundingClientRect(); return e.clientX > r.left - 6 && e.clientX < r.right + 5 && e.clientY > r.top - 6 && e.clientY < r.bottom + 5; };
function buildToolbar(){
  const tb = $("toolbar");
  TOOLS.forEach(([id, label, svg]) => {
    const b = document.createElement("button"); b.dataset.tool = id; b.title = label; b.innerHTML = svg;
    b.addEventListener("mousedown", (e?) => e.preventDefault());   // não fica com foco (evita o contorno depois de usar o teclado)
    b.addEventListener("click", () => setTool(id)); tb.appendChild(b);
  });
  const sep = document.createElement("div"); sep.className = "tsep"; tb.appendChild(sep);
  const mk = (txt?, title?, fn?, id?) => { const b = document.createElement("button"); b.innerHTML = txt; b.title = title; b.setAttribute("aria-label", title); if (id) b.id = id; b.addEventListener("mousedown", (e?) => e.preventDefault()); b.addEventListener("click", fn); tb.appendChild(b); return b; };
  mk('<svg viewBox="0 0 18 18"><path d="M3 15l.6-3.2 7.6-7.6 2.6 2.6-7.6 7.6zM9.8 5.6l2.6 2.6"/><rect x="11" y="12" width="5.5" height="4.2" rx=".8"/><path d="M12.2 12v-1.2a1.55 1.55 0 0 1 3.1 0V12"/></svg>', t("Continue desenhando"), () => { toolLock = !toolLock; $("tLock").classList.toggle("active", toolLock); }, "tLock");
  const mag = mk(ph("magnet") + '<span class="gmore"></span>', t("Ímã: prende os pontos dos desenhos nos candles (Ctrl inverte)"), (e?) => { if (gmoreHit(mag, e)) return magMenu(mag);
    store.magnet = !magnetSet(); save(); $("tMag").classList.toggle("active", store.magnet); }, "tMag");
  /* como no TradingView: setinha / botão direito / segurar abre Ímã fraco, Ímã forte e Encaixe nos indicadores */
  mag.classList.add("teye"); mag.addEventListener("contextmenu", (e?) => { e.preventDefault(); magMenu(mag); });
  { let lp = 0; mag.addEventListener("pointerdown", (e?) => { if (e.pointerType === "touch") lp = setTimeout(() => { lp = -1; magMenu(mag); }, 450); }); ["pointerup", "pointerleave", "pointercancel"].forEach((k?) => mag.addEventListener(k, () => { if (lp > 0) clearTimeout(lp); })); }   // só liga/desliga: não remonta o gráfico (antes recarregava os indicadores)
  /* 0.52.1: travar todos os desenhos (não seleciona nem move), como no TradingView */
  mk(ph(store.drawLock ? "lock-simple" : "lock-open"), store.drawLock ? t("Destravar desenhos") : t("Travar todos os desenhos"), () => { store.drawLock = !store.drawLock; save();
    const b = $("tDrawLock"); if (b){ b.classList.toggle("active", !!store.drawLock); b.innerHTML = ph(store.drawLock ? "lock-simple" : "lock-open"); b.title = store.drawLock ? t("Destravar desenhos") : t("Travar todos os desenhos"); b.setAttribute("aria-label", b.title); }
    if (store.drawLock && selDraw){ selDraw = null; objBar(null); panes.forEach((p?) => { if (p && p.layer) p.layer.update(); }); }
    toast(t("Desenhos"), store.drawLock ? t("Travados: não dá para selecionar nem mover.") : t("Destravados.")); }, "tDrawLock");
  if (store.drawLock) $("tDrawLock").classList.add("active");
  /* olho: clique esconde/mostra os desenhos; a setinha (ou botão direito / segurar) abre o menu como no TradingView */
  const eye = mk(ph("eye") + '<span class="gmore"></span>', t("Esconder desenhos"), (e?) => { if (gmoreHit(eye, e)) return eyeMenu(eye); setHide({draw:!drawHidden}); }, "tHide");
  eye.classList.add("teye"); eye.addEventListener("contextmenu", (e?) => { e.preventDefault(); eyeMenu(eye); });
  { let lp = 0; eye.addEventListener("pointerdown", (e?) => { if (e.pointerType === "touch") lp = setTimeout(() => { lp = -1; eyeMenu(eye); }, 450); }); ["pointerup", "pointerleave", "pointercancel"].forEach((k?) => eye.addEventListener(k, () => { if (lp > 0) clearTimeout(lp); })); }
  mk(ph("globe-simple"), t("Sincronizar desenhos em todos os layouts"), () => toggleDrawSync(), "tSync");
  /* lixeira numa seção própria, no fim; a estrela (favoritos) fica no canto de baixo */
  const sep2 = document.createElement("div"); sep2.className = "tsep"; tb.appendChild(sep2);
  mk(ph("trash"), "Remover desenhos / indicadores do gráfico ativo", (e?) => trashMenu(e && e.currentTarget), "tTrash");
  const sp = document.createElement("div"); sp.className = "tspace"; tb.appendChild(sp);
  mk(ph("star"), t("Barra de desenhos favoritos"), () => { store.favBar = !store.favBar; save(); favBar(); }, "tFav");
  if (typeof buildToolGroups === "function") buildToolGroups();
  setTool("cursor");
}
function setTool(t?){
  if (/^c_/.test(t)){ setCursorMode(t); t = "cursor"; }
  tool = t;
  document.querySelectorAll("#toolbar [data-tool]").forEach((b?: any) => b.classList.toggle("active", b.dataset.grp === "cur" ? t === "cursor" : b.dataset.tool === t));
  document.querySelectorAll(".chart").forEach((c?) => c.classList.toggle("tool", t !== "cursor"));
  if (t !== "cursor" && (selDraw || selAlert)){ const s0 = selDraw; selDraw = null; selAlert = null; objBar(null); panes.forEach((p?) => { if (p && p.layer){ p.syncLines(); p.layer.update(); } }); }
  panes.forEach((p?) => { if (p && p.temp && p.temp.type !== t){ p.temp = null; if (p.lockChart) p.lockChart(false); p.layer.update(); } });
  /* pincel e marca-texto: a barra de estilo aparece já ao escolher a ferramenta (vale para os próximos traços) */
  const ob: any = document.querySelector(".objbar.tooldef");
  if (TD[t] && TD[t].free){ const pn = panes[P.selected], def = TD[t]; if (pn && pn.body && !(ob && ob._type === t)){
    const o = styleDefaults({_tool:true, id:"tooldef", type:t, color:def.color, width:def.width, opacity:def.opacity}); objBar(pn, o); } }
  else if (ob) ob.remove();
}
document.addEventListener("keydown", (e?) => {
  if (e.target.matches("input,select,textarea")) return;
  if ((e.key === "Delete" || e.key === "Backspace") && selDraw){ const s = cur().symbol, l = drawsOf(s), k = l.indexOf(selDraw); if (k >= 0){ histPush(s); l.splice(k, 1); selDraw = null; objBar(null); save(); refreshDrawings(s); } }
  if (e.key === "Escape" && drawCfgOpen && $("drawModal") && $("drawModal").classList.contains("open")){ e.preventDefault(); drawCfgOpen(false); return; }   // ESC na janela do desenho = Cancelar (o desenho continua selecionado)
  if (e.key === "Escape"){ setTool("cursor"); if (selDraw || selAlert){ selDraw = null; selAlert = null; objBar(null); panes.forEach((p?) => { if (p && p.layer){ p.syncLines(); p.layer.update(); } }); } closePops(); closeCtx(); panes.forEach((p?) => { if (p && p.meas){ p.meas = null; if (p.lockChart) p.lockChart(false); p.layer.update(); } }); }
});


function trashMenu(btn?){
  if (reopenSame(btn)){ popClosed.el = null; return; }   // clicar de novo com o menu aberto só fecha
  const sl = cur(), sym = sl.symbol, all = store.drawings[drawKey(sym)] || [], rmL = !!store.rmLocked;
  const dr = all.filter((d?) => rmL || !d.locked), inds = (sl.inds || []).length;
  const rmDraw = () => { histPush(sym); store.drawings[drawKey(sym)] = rmL ? [] : all.filter((d?) => d.locked); selDraw = null; objBar(null); save(); refreshDrawings(sym); };
  const rmInds = () => { sl.inds = []; save(); remount([P.selected]); };
  const r = btn ? btn.getBoundingClientRect() : {right:60, top:200};
  menu(r.right + 6, r.top, [
    [t("Remover {0} desenhos", dr.length), rmDraw],
    [t("Remover {0} indicadores", inds), rmInds],
    [t("Remover {0} desenhos e {1} indicadores", dr.length, inds), () => { rmDraw(); rmInds(); }],
    "-",
    [t("Todos os desenhos salvos…"), () => drawManager()],
    [t("Sempre remover os desenhos bloqueados"), () => { store.rmLocked = !rmL; save(); }, {on:rmL, html:'<span class="ckb">' + (rmL ? ph("check") : "") + "</span>" + t("Sempre remover os desenhos bloqueados")}]
  ]);
}
/* lista de todos os desenhos guardados (de todos os ativos e layouts), com o tamanho de cada um: abrir ou remover */
function drawManager(){
  let m = $("dwModal");
  if (!m){ m = document.createElement("div"); m.className = "modal"; m.id = "dwModal"; m.innerHTML = '<div class="dlg" style="width:560px;max-width:96vw"></div>'; document.body.appendChild(m);
    m.addEventListener("mousedown", (e?) => { if (e.target === m) m.classList.remove("open"); }); }
  const d = m.firstChild, kb = (n?) => n >= 1024 ? (n / 1024).toFixed(n >= 102400 ? 0 : 1) + " KB" : n + " B";
  const NAME = {image:t("imagem"), trend:t("linha de tendência"), hline:t("linha horizontal"), rect:t("retângulo"), text:t("texto"), fib:t("Fibonacci")};
  const paint = () => {
    const rows = Object.entries(store.drawings || {}).filter(([, L]: any) => L && L.length).map(([k, L]: any) => { const lay = /^L:([^|]*)\|/.exec(k), sym = k.replace(/^L:[^|]*\|/, "");
      const types: any = {}; L.forEach((x?) => { types[x.type] = (types[x.type] || 0) + 1; });
      return {k, sym, lay:lay ? lay[1] : "", n:L.length, size:JSON.stringify(L).length, types}; }).sort((a?, b?) => b.size - a.size);
    const total = rows.reduce((n?, r?) => n + r.size, 0);
    d.innerHTML = "<h3>" + t("Desenhos salvos") + "</h3><div class=\"note\">" + t("{0} grupos · {1} no total. Os maiores primeiro.", rows.length, kb(total)) + "</div><div class=\"dwl\"></div><div class=\"btns\"><span style=\"flex:1\"></span>" + ui.btn(t("Fechar"), {cls:"no"}) + "</div>";
    const box = d.querySelector(".dwl");
    if (!rows.length) box.textContent = t("Nenhum desenho salvo.");
    rows.forEach((r?) => { const row = document.createElement("div"); row.className = "dwr";
      const info = document.createElement("span"); info.innerHTML = "<b>" + escH(symInfo(r.sym).name || r.sym) + "</b> <small>" + escH(r.sym) + "</small><br><small>" + escH((r.lay ? t("só no layout {0}", r.lay) + " · " : "") + Object.entries(r.types).map(([ty, n]) => n + " " + (NAME[ty] || ty)).join(", ") + " · " + kb(r.size)) + "</small>";
      const go = ui.node(ui.btn(t("Abrir"), {sm:true}));
      go.onclick = () => { m.classList.remove("open"); if (r.lay && r.lay !== profileName && P.drawSync === false) { switchProfile(r.lay); setTimeout(() => setSymbol(P.selected, r.sym), 800); } else setSymbol(P.selected, r.sym); };
      const rm = ui.node(ui.btn(t("Remover"), {sm:true, kind:"bad"}));
      rm.onclick = () => { histPush(r.sym); delete store.drawings[r.k]; if (selDraw && !Object.values(store.drawings).some((L?: any) => L.includes(selDraw))){ selDraw = null; objBar(null); } save(); refreshDrawings(r.sym); paint(); };
      row.append(info, go, rm); box.appendChild(row); });
    d.querySelector(".no").onclick = () => m.classList.remove("open");
  };
  paint(); m.classList.add("open");
}
/* ---------- ocultar (olho): desenhos, indicadores, posições e ordens (long/short e linhas de alerta), tudo ---------- */
let indHidden = false, posHidden = false;   /* posições/ordens da corretora e alertas no gráfico (menu do olho) */
function setHide(o?){ if (o.draw != null) drawHidden = o.draw; const wasInd = indHidden; if (o.ind != null) indHidden = o.ind; if (o.pos != null) posHidden = o.pos;
  const any = drawHidden || indHidden, eye = $("tHide");
  if (eye){ eye.classList.toggle("active", any); eye.innerHTML = ph(drawHidden ? "eye-slash" : "eye") + '<span class="gmore"></span>'; eye.title = drawHidden ? t("Mostrar desenhos") : t("Esconder desenhos"); }
  panes.forEach((p?) => { if (!p) return; applyIndVis(p); if (p.syncLines) p.syncLines(); if (p.layer) p.layer.update(); if (p.indLayer) p.indLayer.update();
    (p.custom || []).forEach((c?) => { if (c.pl) c.pl.update(); });
    if (wasInd !== indHidden && p._barCol && p.series) try { p.series.setData(p.bars.map((b?, i?) => p.seriesPoint(b, i))); } catch(e) {} });
  if (selDraw && drawHidden){ selDraw = null; objBar(null); } }
function applyIndVis(p?){ (p.indSeries || []).forEach((x?) => x.series.forEach((s?) => { try { s.applyOptions({visible:!indHidden && !x.ind.hidden}); } catch(e){} }));
  (p.custom || []).forEach((c?) => (c.series || []).forEach((s?) => { try { s.applyOptions({visible:!indHidden && !(c.ind && c.ind.hidden)}); } catch(e){} })); }
function magMenu(b?){ if (reopenSame(b)){ popClosed.el = null; return; } const r = b.getBoundingClientRect(), on = magnetSet(), md = store.magnetMode === "strong" ? "strong" : "weak";
  const set = (m?) => { store.magnetMode = m; store.magnet = true; save(); $("tMag").classList.toggle("active", true); };
  menu(r.right + 6, r.top, [[t("Ímã fraco"), () => set("weak"), {on:on && md === "weak"}], [t("Ímã forte"), () => set("strong"), {on:on && md === "strong"}], "-",
    [t("Encaixe nos indicadores"), () => { store.magnetInd = !store.magnetInd; save(); }, {on:!!store.magnetInd}]]); }
function eyeMenu(b?){ if (reopenSame(b)){ popClosed.el = null; return; } const r = b.getBoundingClientRect(), all = drawHidden && indHidden, ck = (on?) => '<span class="ckb">' + (on ? ph("check") : "") + "</span>";
  menu(r.right + 6, r.top, [
    ["", () => setHide({draw:!drawHidden}), {html:ck(drawHidden) + t("Esconder desenhos")}],
    ["", () => setHide({ind:!indHidden}), {html:ck(indHidden) + t("Ocultar indicadores")}],
    ["", () => setHide({pos:!posHidden}), {html:ck(posHidden) + t("Esconder posições e ordens")}],
    ["", () => setHide({draw:!all, ind:!all, pos:!all}), {html:ck(all) + t("Ocultar tudo")}]]); }
/* ---------- globo: desenhos do ativo em todos os layouts (ligado) ou só neste layout ---------- */
function syncBtn(){ const b = $("tSync"); if (b){ const on = P.drawSync !== false; b.classList.toggle("active", on); b.title = on ? t("Desenhos sincronizados em todos os layouts com o mesmo ativo") : t("Desenhos só deste layout"); } }
function toggleDrawSync(){ const syms: any[] = [...new Set((P.slots || []).map((s?) => s.symbol))], was = P.drawSync !== false;
  if (was){ syms.forEach((sym?) => { const k = "L:" + profileName + "|" + sym; if (!store.drawings[k] || !store.drawings[k].length) store.drawings[k] = JSON.parse(JSON.stringify(store.drawings[sym] || [])); }); }   // começa com os desenhos que já estavam no gráfico
  P.drawSync = !was; selDraw = null; objBar(null); save(); syms.forEach((sym?) => refreshDrawings(sym)); syncBtn();
  toast(t("Desenhos"), P.drawSync !== false ? t("Sincronizados em todos os layouts com o mesmo ativo.") : t("Só deste layout.")); }
