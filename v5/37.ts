/* ================= legenda dos botões da barra de desenhos e da barra da direita =================
   Os botões ficam só com o ícone; o nome aparece ao parar o mouse em cima (ou ao chegar pelo teclado), ao lado do botão.
   O texto é o title do próprio botão. Enquanto a legenda está à vista o title sai, para o sistema não mostrar outra igual. */
(() => {
  if (window.TM_MOBILE) return;
  const Q = "#toolbar button,#siderail button"; let tip: HTMLElement | null = null, on: HTMLElement | null = null, tm = 0, last = 0;
  const hide = (): void => {
    clearTimeout(tm); if (tip){ tip.remove(); tip = null; last = Date.now(); }
    if (on){ if (!on.title && on.dataset.t0) on.title = on.dataset.t0; delete on.dataset.t0; on = null; }
  };
  const show = (b: HTMLElement): void => {
    const txt = b.title || b.dataset.t0 || b.getAttribute("aria-label"); if (!txt || !b.isConnected || document.querySelector(".tfly,#ctx.open")) return;
    b.dataset.t0 = txt; b.removeAttribute("title");
    tip = document.createElement("div"); tip.className = "u-tip"; tip.textContent = txt; document.body.appendChild(tip);
    const r = b.getBoundingClientRect(), left = r.left > innerWidth / 2;
    tip.style.left = (left ? r.left - tip.offsetWidth - 8 : r.right + 8) + "px";
    tip.style.top = Math.max(4, Math.min(innerHeight - tip.offsetHeight - 4, r.top + (r.height - tip.offsetHeight) / 2)) + "px";
  };
  const enter = (b: HTMLElement): void => {
    if (b === on) return; hide(); on = b; if (b.title){ b.dataset.t0 = b.title; b.removeAttribute("title"); }
    /* passando de um botão para o outro a próxima legenda vem na hora */
    if (Date.now() - last < 400) show(b); else tm = window.setTimeout(() => show(b), 300);
  };
  const of = (e: Event): HTMLElement | null => (e.target as Element).closest ? (e.target as Element).closest<HTMLElement>(Q) : null;
  document.addEventListener("pointerover", (e) => { if (e.pointerType === "touch") return; const b = of(e); if (b) enter(b); else if (on) hide(); });
  document.addEventListener("pointerleave", hide); addEventListener("blur", hide);
  document.addEventListener("pointerdown", hide, true); addEventListener("keydown", hide, true);
  document.addEventListener("focusin", (e) => { const b = of(e); if (b && b.matches(":focus-visible")) enter(b); }); document.addEventListener("focusout", (e) => { if (of(e)) hide(); });
})();

/* ================= Esc (etapa 3 do Design System) =================
   Fecha primeiro o que estiver por cima (janela, menu, desenho escolhido, ferramenta). Sem nada por cima, fecha o painel da direita. */
(() => {
  if (window.TM_MOBILE) return; let busy = false, win: Element | null = null;
  const above = (e: KeyboardEvent): boolean => ui.isOpen() || !!document.querySelector(".modal.open,.pop.open,#ctx.open,#avPop,.tfly,.pnpal,.pnpick,.pick-bar,.dinl,.cpop") || !!selDraw || !!selAlert || tool !== "cursor" ||
    panes.some((p?) => p && p.meas) || !!($("comPage") && $("comPage").offsetParent) || (e.target as Element).matches("input,select,textarea,[contenteditable]");
  addEventListener("keydown", (e) => { if (e.key !== "Escape") return; busy = above(e); win = ui.isOpen() ? null : [...document.querySelectorAll(".modal.open")].pop() || null; }, true);
  /* janela aberta sem o foco dentro dela (ex.: vinda da busca do Ctrl+K) não recebe a tecla: fecha como um clique fora */
  addEventListener("keydown", (e) => { if (e.key === "Escape" && win && !e.defaultPrevented && win.isConnected && win.classList.contains("open") && !win.contains(e.target as Node)) win.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !busy && !e.defaultPrevented && sideEsc()) e.preventDefault(); });
})();
