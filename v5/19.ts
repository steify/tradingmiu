/* ======================================================================
   Início
   ====================================================================== */
if (!LC){ $("err").style.display = "block"; }
else {
  store.lastProfile = profileName;
  buildToolbar(); renderListSel(); applyCols(); syncSide();
  render(); renderWatchlist(); renderAlerts(); syncTabs();
  if (IS_APP && window.mgApi.platform) window.mgApi.platform().then((pl?) => document.body.classList.add(pl === "darwin" ? "app-mac" : "app-win"));
}
/* ao voltar para o app depois de um tempo (tela desligada, app em segundo plano, PC suspenso):
   completa o histórico de todos os gráficos para que velas e indicadores fiquem corretos */
let hiddenAt = 0;
/* posição do gráfico ao sair: a distância da última vela até a escala (em velas). Ao voltar, quem estava na ponta continua na
   ponta, com as velas novas andando; quem estava olhando o histórico fica onde estava */
function keepEdge(){ panes.forEach((p?) => { if (!p || p.dead || !p.chart || p._edge == null) return; try { if (p._edge >= -2) p.chart.timeScale().scrollToPosition(p._edge, false); } catch(e) {} }); }
document.addEventListener("visibilitychange", () => {
  if (document.hidden){ hiddenAt = Date.now(); panes.forEach((p?) => { if (p && !p.dead && p.chart) try { p._edge = p.chart.timeScale().scrollPosition(); } catch(e) {} }); return; }
  if (hiddenAt && Date.now() - hiddenAt > 20000) Promise.all(panes.map((p?) => p && p.resync())).then(keepEdge, keepEdge);
  hiddenAt = 0;
  setTimeout(keepEdge, 1200); setTimeout(() => { keepEdge(); panes.forEach((p?) => { if (p) p._edge = null; }); }, 4000);
});
setInterval(() => { const now = Date.now(); if (window.__lastBeat && now - window.__lastBeat > 60000) panes.forEach((p?) => p && p.resync()); window.__lastBeat = now; }, 15000);   // relógio parado = computador/celular dormiu
/* aviso de nova versão (app instalado) */
function updText(s?){
  return s.state === "checking" ? t("Procurando atualizações…") : s.state === "latest" ? t("Você está na versão mais recente.")
    : s.state === "downloading" ? t("Baixando a versão {0}…", (s.next || "") + (s.pct != null ? " (" + s.pct + "%)" : ""))
    : s.state === "ready" ? t("Versão {0} pronta para instalar.", s.next) : s.state === "available-mac" || s.state === "available" ? t("Versão {0} disponível.", s.next)
    : s.state === "error" ? t("Não foi possível verificar: {0}", s.msg || "") : s.state === "dev" ? t("Atualizações só funcionam no app instalado.") : "";
}
/* 0.50.0: nada é baixado nem instalado sozinho. Com versão nova, aparece "Atualização disponível" na barra de
   título (ao lado dos botões da janela, em verde-petróleo como os cartões de alerta), um ponto na foto/Configurações e,
   no Android, um aviso na aba Perfil. Clicando, a pessoa vê as novidades e decide baixar e instalar. */
let UPD: any = { state: "idle" };
const updHas = (s?) => !!s && /^(available|available-mac|downloading|ready)$/.test(s.state);
function updLabel(s?){ return s.state === "downloading" ? t("Baixando atualização… {0}%", s.pct || 0) : s.state === "ready" ? t("Atualização pronta — reiniciar") : t("Atualização disponível"); }
function updUi(s?){
  UPD = s || UPD;
  const st = $("updStatus"); if (st) st.textContent = updText(UPD);
  const ib = $("updInst"); if (ib){ ib.hidden = !updHas(UPD); ib.textContent = updBtnText(UPD); (ib as HTMLButtonElement).disabled = UPD.state === "downloading"; }
  document.querySelectorAll(".upd-dot").forEach((d?) => { d.style.display = updHas(UPD) ? "" : "none"; });
  if (!window.IS_ANDROID){
    const bar = $("titlebar"); let pill = $("updPill");
    if (updHas(UPD) && bar && getComputedStyle(bar).display !== "none"){
      if (!pill){ pill = document.createElement("button"); pill.id = "updPill"; pill.className = "upd-pill"; pill.onclick = () => updDialog(); const dr = bar.querySelector(".tb-drag"); if (dr && dr.nextSibling) bar.insertBefore(pill, dr.nextSibling); else bar.appendChild(pill); }
      pill.innerHTML = ph(UPD.state === "ready" ? "arrow-clockwise" : "download-simple") + "<span></span>"; pill.querySelector("span").textContent = updLabel(UPD); pill.title = t("TradingMiu {0} disponível — clique para ver e instalar", UPD.next || "");
    } else if (pill) pill.remove();
    const hb = $("hdrAv"); if (hb){ let d = hb.querySelector(".upd-dot"); if (!d){ d = document.createElement("i"); d.className = "upd-dot"; hb.appendChild(d); } d.style.display = updHas(UPD) ? "" : "none"; }
  }
  if (window.tmMobileUpd) window.tmMobileUpd(UPD);
  const dl = $("updDlg"); if (dl && dl.isConnected) updDialogPaint();
}
function updBtnText(s?){ return s.state === "ready" ? (window.IS_ANDROID ? t("Instalar") : t("Reiniciar e atualizar")) : s.state === "downloading" ? t("Baixando… {0}%", s.pct || 0) : s.state === "available-mac" ? t("Baixar") : t("Baixar e instalar"); }
function updDialog(){
  const { body, close } = railModal("updDlg", t("Atualização do TradingMiu"), "min(520px, 94vw)");
  body.classList.add("upd-body"); (body as any)._close = close; updDialogPaint();
}
function updDialogPaint(){
  const m = $("updDlg"); if (!m) return; const body = m.querySelector(".upd-body") as HTMLElement; if (!body) return; const s = UPD;
  if (!updHas(s)){ body.innerHTML = '<p class="note">' + escH(updText(s) || t("Você está na versão mais recente.")) + "</p>"; return; }
  body.innerHTML = '<div class="upd-head"><b>TradingMiu ' + escH(s.next || "") + '</b><span class="muted">' + escH(t("Você está na {0}", s.version || "")) + "</span></div>" +
    (s.notes ? '<div class="upd-notes">' + (typeof newsBody === "function" ? newsBody(String(s.notes)) : escH(s.notes)) + "</div>" : "") +
    (s.state === "downloading" ? '<div class="upd-prog"><i style="width:' + (s.pct || 0) + '%"></i></div>' : "") +
    (s.state === "error" ? '<p class="ts-err">' + escH(s.msg || "") + "</p>" : "") +
    '<p class="note">' + escH(window.IS_ANDROID ? t("O Android pede para confirmar a instalação. Seus layouts, listas e alertas continuam.")
      : s.manual ? t("O app baixa o instalador do TradingMiu e o abre; ao terminar, o app volta já atualizado. Suas configurações, layouts, listas e alertas continuam. Se o Windows mostrar \"O Windows protegeu o computador\", clique em \"Mais informações\" › \"Executar assim mesmo\".")
      : t("O app baixa a versão nova e reinicia para instalar. Suas configurações, layouts, listas e alertas continuam.")) + "</p>" +
    '<div class="btns">' + ui.btn(t("Agora não"), { id: "updLater", kind: "quiet" }) + ui.btn("", { id: "updGo", kind: "main" }) + "</div>";
  const go = $("updGo") as HTMLButtonElement; go.textContent = updBtnText(s); go.disabled = s.state === "downloading";
  go.onclick = () => { save(); try { if (allowStoreWrite()) localStorage.setItem(KEY, JSON.stringify(store)); } catch(e) {} window.mgApi.updInstall(); };
  ($("updLater") as HTMLElement).onclick = () => { const c = (body as any)._close; if (c) c(); else m.remove(); };
}
window.tmUpd = { open: updDialog, state: () => UPD, has: () => updHas(UPD) };
if (IS_APP && window.mgApi.onUpd){ window.mgApi.onUpd((s?) => updUi(s)); window.mgApi.updGet().then(updUi); }
/* 0.53.7: o Windows tentou abrir o app de novo — ele já estava aberto (a janela vem para a frente) */
if (IS_APP && window.mgApi && window.mgApi.onAlreadyOpen) window.mgApi.onAlreadyOpen(() => toast(t("O TradingMiu já está aberto"), t("Use esta janela — não é preciso abrir outra.")));
