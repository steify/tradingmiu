/* ================= listas de seleção no app do Windows =================
   No WebView2 a lista de um <select> é uma janela nativa à parte, que não aparecia com a composição direta desligada
   (modo de vídeo padrão do app). Aqui o app desenha a própria lista, igual em qualquer modo e no tema do app.
   O <select> continua sendo o campo de verdade: valor, eventos input/change e teclado (setas) não mudam. */
(() => {
  const on = (): boolean => (IS_WINAPP && !/Mac/.test(navigator.platform) || !!(window as any).TM_SELMENU) && !(window as any).TM_SELNATIVE;
  let m: HTMLElement | null = null, sel: HTMLSelectElement | null = null, cur = -1, typed = "", typedAt = 0;
  const opts = (): HTMLElement[] => m ? Array.from(m.querySelectorAll<HTMLElement>("[data-i]")) : [];
  const close = (): void => { if (m) m.remove(); if (sel) sel.removeAttribute("aria-expanded"); m = null; sel = null; cur = -1; typed = ""; };
  const mark = (i: number, scroll = true): void => { cur = i; opts().forEach((o) => { const h = +o.dataset.i! === i; o.classList.toggle("hov", h); if (h && scroll) o.scrollIntoView({ block: "nearest" }); }); };
  const pick = (i: number): void => {
    const s = sel; close(); if (!s) return; s.focus({ preventScroll: true });
    if (i < 0 || !s.options[i] || s.options[i].disabled || i === s.selectedIndex) return;
    s.selectedIndex = i; s.dispatchEvent(new Event("input", { bubbles: true })); s.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const step = (d: number): void => { const l = opts().filter((o) => !o.classList.contains("off")).map((o) => +o.dataset.i!); if (!l.length) return; const k = l.indexOf(cur); mark(l[Math.max(0, Math.min(l.length - 1, k < 0 ? 0 : k + d))]); };
  const open = (s: HTMLSelectElement): void => {
    close(); sel = s; const r = s.getBoundingClientRect(), cs = getComputedStyle(s);
    m = document.createElement("div"); m.className = "selmenu scroll"; m.setAttribute("role", "listbox"); m.dir = cs.direction;
    let h = "", g: Element | null = null;
    Array.from(s.options).forEach((o, i) => {
      if (o.hidden) return; const p = o.parentElement;
      if (p && p !== s && p !== g) h += '<div class="g">' + escH((p as HTMLOptGroupElement).label) + "</div>"; g = p === s ? null : p;
      h += '<div role="option" data-i="' + i + '" class="' + (o.disabled || (g && (g as HTMLOptGroupElement).disabled) ? "off" : "") + (i === s.selectedIndex ? " sel" : "") + '" aria-selected="' + (i === s.selectedIndex) + '">' + (escH(o.label || o.text) || "&nbsp;") + "</div>";
    });
    m.innerHTML = h; m.style.fontSize = Math.max(12, Math.min(15, parseFloat(cs.fontSize) || 13)) + "px"; m.style.minWidth = r.width + "px"; document.body.appendChild(m);
    const below = innerHeight - r.bottom - 8, above = r.top - 8, need = Math.min(m.scrollHeight + 2, 360), up = need > below && above > below;
    m.style.maxHeight = Math.min(360, Math.max(80, up ? above : below)) + "px";
    const w = m.offsetWidth, x = cs.direction === "rtl" ? r.right - w : r.left;
    m.style.left = Math.max(4, Math.min(x, innerWidth - w - 4)) + "px"; m.style.top = (up ? Math.max(4, r.top - m.offsetHeight - 2) : r.bottom + 2) + "px";
    s.setAttribute("aria-expanded", "true"); mark(s.selectedIndex);
  };
  const inMenu = (e: Event): boolean => !!m && m.contains(e.target as Node);
  /* na captura da janela: os outros menus do app fecham com clique fora e não podem ver os cliques nesta lista */
  for (const ev of ["pointerdown", "mousedown", "mouseup", "pointerup", "click", "dblclick", "contextmenu"])
    addEventListener(ev, (e) => {
      if (inMenu(e)){ e.stopImmediatePropagation(); e.preventDefault();
        if (ev === "click"){ const o = (e.target as Element).closest<HTMLElement>("[data-i]"); if (o && !o.classList.contains("off")) pick(+o.dataset.i!); } return; }
      if (ev !== "mousedown") return;
      const s = (e.target as Element).closest ? (e.target as Element).closest("select") : null, was = sel;
      if (m) close();
      if (!s || !on() || s.multiple || s.size > 1 || s.disabled || (e as MouseEvent).button) return;
      e.preventDefault(); s.focus({ preventScroll: true }); if (was !== s) open(s);
    }, true);
  addEventListener("mousemove", (e) => { if (!inMenu(e)) return; const o = (e.target as Element).closest<HTMLElement>("[data-i]"); if (o && !o.classList.contains("off")) mark(+o.dataset.i!, false); }, true);
  addEventListener("keydown", (e) => {
    if (!m || !sel){
      const s = e.target as HTMLSelectElement;
      if (on() && s && s.tagName === "SELECT" && !s.multiple && !(s.size > 1) && !s.disabled && (e.key === "Enter" || e.key === " " || e.key === "F4" || (e.altKey && /^Arrow(Down|Up)$/.test(e.key)))){ e.preventDefault(); e.stopImmediatePropagation(); open(s); }
      return;
    }
    e.stopImmediatePropagation(); const k = e.key;
    if (k === "Tab"){ close(); return; }
    e.preventDefault();
    if (k === "Escape" || k === "F4") close(); else if (k === "Enter" || k === " " && !typed) pick(cur);
    else if (k === "ArrowDown") step(1); else if (k === "ArrowUp") step(-1); else if (k === "PageDown") step(8); else if (k === "PageUp") step(-8); else if (k === "Home") step(-1e6); else if (k === "End") step(1e6);
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey){ typed = Date.now() - typedAt > 800 ? k : typed + k; typedAt = Date.now(); const q = typed.toLowerCase(); const o = opts().find((x) => !x.classList.contains("off") && (x.textContent || "").trim().toLowerCase().startsWith(q)); if (o) mark(+o.dataset.i!); }
  }, true);
  addEventListener("scroll", (e) => { if (m && !inMenu(e)) close(); }, true);
  addEventListener("resize", close); addEventListener("blur", close);
  setInterval(() => { if (sel && !sel.isConnected) close(); }, 500);
})();
