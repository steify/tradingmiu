/* ======================================================================
   0.36.0 — regra geral para todos os botões que abrem lista/menu/painel:
   clicar de novo no mesmo botão com a lista aberta só FECHA (antes, o clique fora fechava
   e o próprio clique reabria). Vale para qualquer botão, sem tratar caso a caso.
   ====================================================================== */
(function(){
  /* listas fixas (abrem com a classe "open") e listas criadas na hora (somem ao clicar fora: .pnpick, .cpop…) */
  const SEL = "#ctx.open, #ctx2, .pop.open, .open[class*='pop'], .open[class*='Pop'], .open[class*='menu'], .open[class*='Menu'], [id$='Pop'].open, .dd.open, .pnpick, .cpop, [data-popup]";
  const shown = el => { if (!el.isConnected) return false; const cs = getComputedStyle(el); return cs.display !== "none" && cs.visibility !== "hidden" && el.getClientRects().length > 0; };
  const pops = () => [...document.querySelectorAll(SEL)].filter(el => !el.classList.contains("modal") && shown(el));
  const opener = el => el && el.closest ? el.closest("button, [role=button], .tb, .anchor > *, .item, a, label, .pctl, .pact") || el : null;
  let pd = null, last = null;
  window.addEventListener("pointerdown", e => { pd = {t:Date.now(), btn:opener(e.target), open:pops()}; }, true);
  window.addEventListener("click", e => {
    const btn = opener(e.target);
    if (last && btn && btn === last.btn && pd && pd.btn === btn && Date.now() - pd.t < 1500 && last.pops.some(p => pd.open.includes(p))){   // a lista estava aberta quando o botão foi apertado
      e.stopImmediatePropagation(); e.preventDefault();
      last.pops.forEach(p => { if (p.id === "ctx" || p.id === "ctx2"){ if (typeof closeCtx === "function") closeCtx(); } else if (p.classList.contains("open")) p.classList.remove("open"); else if (p.isConnected) p.remove(); });
      if (typeof popClosed !== "undefined") popClosed.el = null;
      last = null; return;
    }
    const before = pd && Date.now() - pd.t < 1500 ? pd.open : pops();
    const note = () => { const now = pops().filter(p => !before.includes(p)); if (now.length) last = {btn, pops:now}; else if (last && !last.pops.some(shown)) last = null; };
    setTimeout(note, 0); setTimeout(note, 80);
  }, true);
  /* o contextmenu (botão direito) também abre menus: o mesmo lugar clicado de novo não reabre */
})();
/* ======================================================================
   0.36.23 — janelas abertas não travam o resto do app:
   clicar fora fecha a janela e o mesmo clique já vale para o botão/gráfico que está embaixo.
   A janela do alerta (como no TradingView) e as perguntas de confirmação continuam presas.
   ====================================================================== */
(function(){
  const KEEP = new Set(["alModal", "askModal", "cfmModal"]);
  let pass = null;
  /* botão que abriu cada janela: clicar nele de novo com a janela aberta só fecha (antes o clique atravessava e reabria) */
  const from = new WeakMap<Element, Element>(), btnOf = (el: Element | null): Element | null => el && el.closest ? el.closest("button, [role=button], a, #curSym") : null;
  const wins = () => [...document.querySelectorAll(".modal.open")];
  window.addEventListener("click", e => {
    const b = btnOf(e.target as Element); if (!b) return; const before = wins();
    const note = () => wins().forEach(m => { if (!before.includes(m)) from.set(m, b); });
    setTimeout(note, 0); setTimeout(note, 80);
  }, true);
  const opts = (e, b) => ({bubbles:true, cancelable:true, composed:true, clientX:e.clientX, clientY:e.clientY, screenX:e.screenX, screenY:e.screenY, button:0, buttons:b,
    pointerId:e.pointerId || 1, pointerType:e.pointerType || "mouse", isPrimary:true, shiftKey:e.shiftKey, ctrlKey:e.ctrlKey, altKey:e.altKey, metaKey:e.metaKey});
  window.addEventListener("pointerdown", e => {
    const m = e.target as HTMLElement; if (e.button !== 0 || !m || !m.classList || !m.classList.contains("modal") || !m.classList.contains("open") || KEEP.has(m.id)) return;
    if (matchMedia("(pointer:coarse)").matches) return;   /* no celular a janela ocupa a tela: tocar fora só fecha, como antes */
    m.style.pointerEvents = "none"; const u = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null; m.style.pointerEvents = "";
    e.preventDefault(); e.stopPropagation();
    m.classList.remove("open");
    if (!u || u === document.body || u === document.documentElement || u.closest(".modal.open")) return;
    const by = from.get(m); if (by && by === btnOf(u)) return;
    pass = {u, x:e.clientX, y:e.clientY, t:Date.now()};
    u.dispatchEvent(new PointerEvent("pointerdown", opts(e, 1))); u.dispatchEvent(new MouseEvent("mousedown", opts(e, 1)));
    if (u.matches("input, textarea, select, [contenteditable]")) try { u.focus(); } catch(err) {}
  }, true);
  window.addEventListener("pointerup", e => {
    if (!pass) return; const q = pass; pass = null; if (!q.u.isConnected) return;
    q.u.dispatchEvent(new PointerEvent("pointerup", opts(e, 0))); q.u.dispatchEvent(new MouseEvent("mouseup", opts(e, 0)));
    if (Math.hypot(e.clientX - q.x, e.clientY - q.y) < 6){ window._tmSynthClick = Date.now(); q.u.dispatchEvent(new MouseEvent("click", opts(e, 0))); }
  }, true);
  /* o clique nativo que vem depois (alvo = a janela que já fechou) não vale de novo */
  window.addEventListener("click", e => { if (e.isTrusted && window._tmSynthClick && Date.now() - window._tmSynthClick < 400 && !((e.target as Element).closest && (e.target as Element).closest("button, a, input, select, label"))){ window._tmSynthClick = 0; e.stopImmediatePropagation(); } }, true);
})();
/* Esc na janela de configurações do indicador fecha mantendo as mudanças (só Cancelar descarta) */
document.addEventListener("keydown", e => { if (e.key !== "Escape") return; const m = $("indModal"); if (!m || !m.classList.contains("open") || document.querySelector("#ctx.open, .cpop, .pnpick")) return;
  e.preventDefault(); e.stopPropagation(); const ae = document.activeElement as HTMLInputElement | null; if (ae && m.contains(ae) && ae.onchange) try { ae.onchange(new Event("change")); } catch(err) {} m.classList.remove("open"); }, true);
