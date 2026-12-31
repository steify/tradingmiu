/* ======================================================================
   Atalhos de teclado equivalentes aos do TradingView (Central de Ajuda › Atalhos do teclado), além dos que o app já tinha.
   Ctrl+/ abre a lista de atalhos. Os atalhos antigos continuam valendo.
   ====================================================================== */
/** grupos de atalhos: [título do grupo, [[o que faz, teclas], …]] */
const SHORTCUTS: [string, [string, string][]][] = [
  [t("Gráfico"), [
    [t("Busca rápida"), "Ctrl + K"], [t("Abrir indicadores"), "/"], [t("Carregar layout"), "."], [t("Salvar layout"), "Ctrl + S"],
    [t("Mudar ativo"), t("Qualquer letra")], [t("Mudar intervalo"), t("Qualquer número ou ,")],
    [t("Mover o gráfico 1 barra para a esquerda / direita"), "← / →"], [t("Mover mais para a esquerda / direita"), "Ctrl + ← / →"],
    [t("Ampliar / reduzir"), "Ctrl + ↑ / ↓"], [t("Mover o gráfico para os lados"), "Shift + " + t("roda do mouse")],
    [t("Ir para a vela mais recente"), "Alt + Shift + →"], [t("Resetar o gráfico"), "Alt + R"],
    [t("Inverter escala"), "Alt + I"], [t("Escala logarítmica"), "Alt + L"], [t("Escala percentual"), "Alt + P"],
    [t("Desfazer / refazer"), "Ctrl + Z / Ctrl + Y"], [t("Criar alerta"), "Alt + A"],
    [t("Baixar / copiar imagem do gráfico"), "Ctrl + Alt + S / Ctrl + Shift + S"]]],
  [IS_APP ? t("Grade e abas") : t("Grade"), [
    [t("Próximo / anterior gráfico da grade"), "Tab / Shift + Tab"], [t("Maximizar / restaurar o gráfico"), "Alt + Enter"],
    ...(IS_APP ? [[t("Nova aba (layout)"), "Ctrl + T"], [t("Próxima / anterior aba"), "Ctrl + Tab / Ctrl + Shift + Tab"]] as [string, string][] : []), [t("Recarregar"), "F5"]]],
  [t("Desenhos"), [
    [t("Linha de tendência"), "Alt + T"], [t("Linha horizontal"), "Alt + H"], [t("Raio horizontal"), "Alt + J"], [t("Linha vertical"), "Alt + V"],
    [t("Linha de cruzamento"), "Alt + C"], [t("Retração de Fibonacci"), "Alt + F"], [t("Retângulo"), "Alt + Shift + R"],
    [t("Ocultar / mostrar todos os desenhos"), "Ctrl + Alt + H"], [t("Copiar / colar desenho"), "Ctrl + C / Ctrl + V"], [t("Excluir desenho selecionado"), "Delete"]]],
  [t("Lista de observação"), [
    [t("Adicionar o ativo do gráfico à lista"), "Alt + W"], [t("Próximo / anterior ativo da lista"), t("Espaço / Shift + Espaço")]]],
  [t("Editor Pine"), [[t("Paleta de comandos"), "F1"], [t("Mostrar sugestões"), "Ctrl + Space"], [t("Lista completa no editor"), "F1 → " + t("digite o comando")]]],
  [t("Geral"), [[t("Lista de atalhos"), "Ctrl + /"]]]
];
function openShortcuts(){
  let m = $("kbModal"); if (m) m.remove();
  m = document.createElement("div"); m.id = "kbModal"; m.className = "modal open";
  const d = document.createElement("div"); d.className = "dlg kbdlg"; m.appendChild(d); document.body.appendChild(m);
  d.innerHTML = "<h3>" + escH(t("Atalhos do teclado")) + '</h3><input class="kbq" placeholder="' + escH(t("Encontrar atalho")) + '"><div class="kbl"></div>';
  const q = d.querySelector(".kbq") as HTMLInputElement, list = d.querySelector(".kbl") as HTMLElement;
  const keys = (s: string) => s.split(/(\s\/\s|\s\+\s)/).map(p => p === " + " ? '<i>+</i>' : p === " / " ? '<i>/</i>' : "<kbd>" + escH(p) + "</kbd>").join("");
  const draw = () => { const f = fxNorm(q.value); list.innerHTML = SHORTCUTS.map(([g, rows]) => { const r = rows.filter(([a, k]) => !f || fxNorm(a + " " + k).includes(f));
    return r.length ? "<h4>" + escH(g) + "</h4>" + r.map(([a, k]) => '<div class="kbr"><span>' + escH(a) + "</span><span>" + keys(k) + "</span></div>").join("") : ""; }).join("") || '<div class="note">' + escH(t("Nada encontrado")) + "</div>"; };
  q.oninput = draw; draw(); setTimeout(() => q.focus(), 0);
  m.addEventListener("mousedown", e => { if (e.target === m) m.remove(); });
  m.addEventListener("keydown", e => { if (e.key === "Escape") m.remove(); });
}
(function(){
  const typing = e => e.target && e.target.matches && e.target.matches("input,select,textarea,[contenteditable]");
  const anyModal = () => ui.isOpen() || !!document.querySelector(".modal.open");
  const pane = () => panes[P.selected];
  const scrollBy = n => { const p = pane(); if (!p || !p.chart) return; const ts = p.chart.timeScale(); try { ts.scrollToPosition(ts.scrollPosition() - n, false); } catch(e) {} };
  const zoom = f => { const p = pane(); if (!p || !p.chart) return; const ts = p.chart.timeScale(), r = ts.getVisibleLogicalRange(); if (!r) return;
    const c = r.to, w = (r.to - r.from) * f; ts.setVisibleLogicalRange({from:c - w, to:c}); };
  const listSyms = () => (typeof currentList === "function" ? currentList() : []).filter(x => typeof x === "string" && x.includes(":"));
  const stepList = d => { const L = listSyms(); if (!L.length) return; const cur = P.slots[P.selected].symbol, i = L.indexOf(cur);
    setSymbol(P.selected, L[i < 0 ? 0 : (i + d + L.length) % L.length]); };
  document.addEventListener("keydown", e => {
    if (e.defaultPrevented) return;
    const k = e.key, ctrl = e.ctrlKey || e.metaKey;
    /* Ctrl+/ : lista de atalhos (vale até com janela aberta, menos digitando) */
    if (ctrl && !e.altKey && (k === "/" || e.code === "Slash" || e.code === "IntlRo") && !typing(e)){ e.preventDefault(); openShortcuts(); return; }
    if (typing(e) || anyModal() || (store.pineOpen && document.activeElement && document.activeElement.closest && document.activeElement.closest("#pinePane"))) return;
    /* 0.52.2: Ctrl+K abre a busca rápida, como no TradingView (o ativo se busca digitando no gráfico, ou pela própria busca rápida) */
    if (ctrl && !e.altKey && !e.shiftKey && k.toLowerCase() === "k"){ e.preventDefault(); if (typeof openQuickSearch === "function") openQuickSearch(); else openSearch(""); return; }
    if (ctrl && !e.altKey && !e.shiftKey && k.toLowerCase() === "s"){ e.preventDefault(); save(); toast(t("Layout salvo"), profileName); return; }
    if (ctrl && e.altKey && !e.shiftKey && e.code === "KeyH"){ e.preventDefault(); setHide({draw:!drawHidden}); return; }
    if (ctrl && !e.altKey && !e.shiftKey && (k === "ArrowLeft" || k === "ArrowRight")){ e.preventDefault(); scrollBy(k === "ArrowLeft" ? -10 : 10); return; }
    if (ctrl && !e.altKey && !e.shiftKey && (k === "ArrowUp" || k === "ArrowDown")){ e.preventDefault(); zoom(k === "ArrowUp" ? .8 : 1.25); return; }
    if (ctrl) return;
    if (e.altKey && !e.shiftKey && k === "Enter"){ e.preventDefault(); toggleMax(P.selected); return; }
    if (e.altKey && !e.shiftKey && e.code === "KeyW"){ e.preventDefault(); const s = P.slots[P.selected].symbol, L = store.lists[store.activeList];
      if (Array.isArray(L) && !L.includes(s)){ L.push(s); save(); if (typeof renderWatchlist === "function") renderWatchlist(); toast(t("Adicionado à lista"), symInfo(s).name); } return; }
    if (e.altKey) return;
    if (k === "/" && !e.shiftKey){ e.preventDefault(); $("fxBtn").click(); return; }
    if (k === "." && !e.shiftKey){ e.preventDefault(); openLayoutPicker(); return; }
    if (k === ","){ e.preventDefault(); openIv(""); return; }
    if (k === "Tab"){ const n = visibleCount(); if (n > 1){ e.preventDefault(); P.selected = (P.selected + (e.shiftKey ? -1 : 1) + n) % n; markSelected(); syncTop(); } return; }
    if (k === " " ){ e.preventDefault(); stepList(e.shiftKey ? -1 : 1); return; }
    if (!e.shiftKey && !selDraw && (k === "ArrowLeft" || k === "ArrowRight")){ e.preventDefault(); scrollBy(k === "ArrowLeft" ? -1 : 1); return; }
  });
})();
