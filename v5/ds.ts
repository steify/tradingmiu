/* ===== Design System: as peças da interface (aparência em v5/ds.css) =====
   Cada função devolve HTML pronto, com o texto já escapado. Menu e janela abrem na tela e cuidam de Esc, foco e clique fora.
   Tela nova usa só estas peças. Se faltar uma variação, ela entra aqui, e não na tela. */
interface UiBase { id?: string; cls?: string; title?: string; off?: boolean; data?: Record<string, string | number> }
interface UiBtn extends UiBase { kind?: "main" | "plain" | "quiet" | "bad" | "buy" | "sell"; sm?: boolean; icon?: string; tail?: string; on?: boolean; full?: boolean; busy?: boolean }
interface UiField extends UiBase { value?: string | number; ph?: string; sm?: boolean; err?: boolean; icon?: string; unit?: string; lead?: string; end?: string; type?: string; attrs?: Record<string, string | number> }
interface UiItem { label: string; icon?: string; key?: string; bad?: boolean; off?: boolean; fn?: () => void }
interface UiWin { el: HTMLElement; close: () => void }
const ui = (() => {
  const esc = (s: unknown): string => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const attr = (o: Record<string, string | number | undefined>): string => Object.entries(o).filter((x) => x[1] !== undefined && x[1] !== "").map(([k, v]) => " " + k + '="' + esc(v) + '"').join("");
  const base = (o: UiBase): string => attr({ id: o.id, title: o.title }) + attr(Object.fromEntries(Object.entries(o.data || {}).map(([k, v]) => ["data-" + k, v]))) + (o.off ? " disabled" : "");
  const cls = (...c: (string | false | undefined)[]): string => ' class="' + c.filter(Boolean).join(" ") + '"';
  const svg = (n?: string): string => n ? ph(n) : "";
  let seq = 0;
  /** botão. kind: main = a ação principal da tela (uma só), plain = as outras, quiet = sem moldura, bad = apaga ou desfaz algo, buy e sell = só para enviar ordem. tail = ícone depois do texto */
  const btn = (label: string, o: UiBtn = {}): string => '<button type="button"' + cls("u-btn", "k-" + (o.kind || "plain"), o.sm && "sm", o.on && "on", o.full && "full", o.busy && "busy", o.cls) + base(o) + (o.on !== undefined ? ' aria-pressed="' + !!o.on + '"' : "") + (o.busy ? ' aria-busy="true"' : "") + ">" + svg(o.icon) + "<span>" + esc(label) + "</span>" + svg(o.tail) + "</button>";
  /** botão só com ícone: o nome é obrigatório, aparece ao parar o mouse e é lido por leitores de tela */
  const icon = (name: string, label: string, o: UiBtn = {}): string => '<button type="button"' + cls("u-btn", "ico", "k-" + (o.kind || "quiet"), o.sm && "sm", o.on && "on", o.cls) + base({ ...o, title: o.title || label }) + ' aria-label="' + esc(label) + '"' + (o.on !== undefined ? ' aria-pressed="' + !!o.on + '"' : "") + ">" + svg(name) + "</button>";
  /** lead = nome dentro da moldura (formulários apertados, como o de ordens). end = HTML depois do campo (um botão) */
  const wrap = (o: UiField, inner: string, k = ""): string => "<span" + cls("u-in", k, o.lead && "led", o.sm && "sm", o.err && "err", o.cls) + ">" + svg(o.icon) + (o.lead ? "<label" + attr({ for: o.id }) + ">" + esc(o.lead) + "</label>" : "") + inner + (o.unit ? "<small>" + esc(o.unit) + "</small>" : "") + (o.end || "") + "</span>";
  const input = (o: UiField = {}): string => wrap(o, "<input" + attr({ type: o.type || "text", value: o.value, placeholder: o.ph, ...o.attrs }) + base(o) + (o.err ? ' aria-invalid="true"' : "") + ">");
  const area = (o: UiField = {}): string => wrap(o, "<textarea" + attr({ placeholder: o.ph, rows: 4, ...o.attrs }) + base(o) + ">" + esc(o.value) + "</textarea>", "area");
  /** lista de escolha: opções como [valor, texto] */
  const select = (opts: [string | number, string][], o: UiField = {}): string => wrap(o, "<select" + base(o) + ">" + opts.map(([v, l]) => '<option value="' + esc(v) + '"' + (String(v) === String(o.value) ? " selected" : "") + ">" + esc(l) + "</option>").join("") + "</select>" + svg("caret-down"));
  /** botão com cara de campo, para listas próprias */
  const pick = (label: string, o: UiBase & { sm?: boolean } = {}): string => '<button type="button" aria-haspopup="listbox"' + cls("u-in", o.sm && "sm", o.cls) + base(o) + "><span>" + esc(label) + "</span>" + svg("caret-down") + "</button>";
  /** opções menos usadas, recolhidas. html é o conteúdo */
  const more = (label: string, html: string, open = false, id = ""): string => '<details class="u-more"' + attr({ id }) + (open ? " open" : "") + "><summary><span>" + esc(label) + "</span>" + svg("caret-down") + "</summary><div>" + html + "</div></details>";
  const sec = (title: string): string => '<div class="u-sec">' + esc(title) + "</div>";
  /** campo com nome, ajuda e erro. O control é o HTML de input, select ou area */
  const field = (label: string, control: string, o: { help?: string; err?: string; row?: boolean; cls?: string } = {}): string => {
    const m = control.match(/<(?:input|select|textarea)[^>]*? id="([^"]+)"/), id = m ? m[1] : "u" + ++seq, c = m ? control : control.replace(/<(input|select|textarea)/, '<$1 id="' + id + '"'), hint = o.err || o.help;
    return "<div" + cls("u-f", o.row && "row", o.cls) + '><label for="' + id + '">' + esc(label) + "</label>" + (hint ? c.replace(/<(input|select|textarea)/, '<$1 aria-describedby="' + id + '-h"') : c) + (hint ? '<p id="' + id + '-h"' + (o.err ? ' class="err"' : "") + ">" + esc(hint) + "</p>" : "") + "</div>";
  };
  const mark = (k: string) => (label: string, o: UiBase & { on?: boolean; help?: string } = {}): string => "<label" + cls("u-chk", k, o.cls) + '><input type="checkbox"' + (k ? ' role="switch"' : "") + base(o) + (o.on ? " checked" : "") + "><span>" + esc(label) + (o.help ? "<small>" + esc(o.help) + "</small>" : "") + "</span></label>";
  /** check = marcar numa lista ou formulário; toggle = liga e desliga na hora */
  /** peça com campo dentro: [a peça inteira, o input/select/textarea] */
  const pair = (html: string): [HTMLElement, any] => { const d = document.createElement("div"); d.innerHTML = html; const w = d.firstElementChild as HTMLElement; return [w, w.querySelector("input,select,textarea")]; };
  /** transforma HTML de uma peça em elemento, já com o clique */
  const node = <T extends HTMLElement = HTMLElement>(html: string, fn?: (el: T, e: Event) => void): T => { const d = document.createElement("div"); d.innerHTML = html; const el = d.firstElementChild as T; if (fn) el.addEventListener("click", (e) => { e.stopPropagation(); fn(el, e); }); return el; };
  const check = mark(""), toggle = mark("sw");
  /** abas: itens como [id, texto]. box = escolha curta, dentro de uma tela */
  const tabs = (items: [string, string][], cur: string, o: { id?: string; box?: boolean; cls?: string } = {}): string => "<div" + cls("u-tabs", o.box && "box", o.cls) + attr({ id: o.id }) + ' role="tablist">' + items.map(([id, l]) => '<button type="button" role="tab"' + cls("u-tab", id === cur && "on") + ' data-tab="' + esc(id) + '" aria-selected="' + (id === cur) + '" tabindex="' + (id === cur ? 0 : -1) + '">' + esc(l) + "</button>").join("") + "</div>";
  /** escolha curta que não é aba (Comprar/Vender, Limite/Mercado): cada botão leva o valor em data-<key> */
  const seg = (items: [string, string][], cur: string, o: { id?: string; key?: string; cls?: string; data?: Record<string, string | number> } = {}): string => "<div" + cls("u-tabs", "box", "u-seg", o.cls) + base({ id: o.id, data: o.data }) + ' role="group">' + items.map(([v, l]) => '<button type="button"' + cls("u-tab", v === cur && "on") + base({ data: { [o.key || "v"]: v } }) + ' aria-pressed="' + (v === cur) + '">' + esc(l) + "</button>").join("") + "</div>";
  /** marca o escolhido sem redesenhar */
  const segSet = (el: Element, b: Element): void => el.querySelectorAll(".u-tab").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
  /** caminho com título e explicação, para telas de "o que você quer fazer?" */
  const choice = (ic: string, title: string, text: string, o: UiBase = {}): string => '<button type="button"' + cls("u-choice", o.cls) + base(o) + ">" + svg(ic) + "<span><b>" + esc(title) + "</b><small>" + esc(text) + "</small></span>" + svg("caret-right") + "</button>";
  const note = (text: string, kind: "info" | "ok" | "warn" | "bad" = "info"): string => "<div" + cls("u-note", kind) + (kind === "bad" ? ' role="alert"' : "") + ">" + svg({ info: "info", ok: "check-circle", warn: "warning", bad: "warning-octagon" }[kind]) + "<span>" + esc(text) + "</span></div>";
  const tag = (text: string, kind = ""): string => "<span" + cls("u-tag", kind) + ">" + esc(text) + "</span>";
  /** tela vazia: diz o que aparece ali e sempre oferece o próximo passo (action = HTML de btn) */
  const empty = (ic: string, title: string, text: string, action = ""): string => '<div class="u-empty">' + svg(ic) + "<b>" + esc(title) + "</b><p>" + esc(text) + "</p>" + action + "</div>";
  const head = (title: string, actions = ""): string => '<div class="u-head"><b>' + esc(title) + "</b>" + actions + "</div>";

  /* o que está aberto, do mais antigo ao mais novo: Esc fecha só o de cima e devolve o foco a quem abriu */
  const open: { el: HTMLElement; close: () => void }[] = [];
  const push = (el: HTMLElement, done: () => void, from: Element | null): (() => void) => {
    const me = { el, close: () => { const i = open.indexOf(me); if (i < 0) return; open.splice(i, 1); el.remove(); done(); if (from && (from as HTMLElement).isConnected) (from as HTMLElement).focus({ preventScroll: true }); } };
    open.push(me); document.body.appendChild(el); return me.close;
  };
  addEventListener("keydown", (e) => {
    const top = open[open.length - 1];
    if (top && e.key === "Escape"){ e.preventDefault(); e.stopImmediatePropagation(); top.close(); return; }
    if (top && (e.key === "Tab" || /^Arrow(Up|Down)$/.test(e.key) && top.el.classList.contains("u-menu"))){
      const f = [...top.el.querySelectorAll<HTMLElement>("button,input,select,textarea,a[href],[tabindex='0']")].filter((x) => !(x as HTMLButtonElement).disabled && x.tabIndex >= 0 && x.getClientRects().length); if (!f.length) return;
      const back = e.key === "ArrowUp" || e.shiftKey, i = f.indexOf(document.activeElement as HTMLElement), menu = top.el.classList.contains("u-menu");
      if (menu || i < 0 || (back ? i === 0 : i === f.length - 1)){ e.preventDefault(); f[((i < 0 ? (back ? 0 : -1) : i) + (back ? -1 : 1) + f.length) % f.length].focus(); }
      return;
    }
    const tb = (e.target as Element).closest ? (e.target as Element).closest<HTMLElement>(".u-tab") : null, d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (tb && d){ const l = [...tb.parentElement!.querySelectorAll<HTMLElement>(".u-tab")], n = l[(l.indexOf(tb) + (getComputedStyle(tb).direction === "rtl" ? -d : d) + l.length) % l.length]; e.preventDefault(); n.click(); const id = n.dataset.tab; (n.isConnected ? n : document.querySelector<HTMLElement>('.u-tab.on[data-tab="' + id + '"]') || n).focus(); }
  }, true);
  addEventListener("pointerdown", (e) => { const top = open[open.length - 1]; if (top && top.el.classList.contains("u-menu") && !top.el.contains(e.target as Node)) top.close(); }, true);
  /** menu junto do botão que o abriu. null na lista = linha separadora */
  const menu = (anchor: Element, items: (UiItem | null)[]): (() => void) => {
    const el = document.createElement("div"); el.className = "u-menu"; el.setAttribute("role", "menu");
    el.innerHTML = items.map((x, i) => x ? '<button type="button" role="menuitem"' + cls("u-mi", x.bad && "bad") + ' data-i="' + i + '"' + (x.off ? " disabled" : "") + ">" + svg(x.icon) + "<span>" + esc(x.label) + "</span>" + (x.key ? "<kbd>" + esc(x.key) + "</kbd>" : "") + "</button>" : "<hr>").join("");
    anchor.setAttribute("aria-expanded", "true"); const close = push(el, () => anchor.removeAttribute("aria-expanded"), anchor);
    el.onclick = (e) => { const b = (e.target as Element).closest<HTMLElement>("[data-i]"); if (!b) return; const x = items[+b.dataset.i!]; close(); if (x && x.fn) x.fn(); };
    const r = anchor.getBoundingClientRect(), up = r.bottom + el.offsetHeight + 8 > innerHeight && r.top > innerHeight - r.bottom;
    el.style.left = Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8)) + "px"; el.style.top = Math.max(8, up ? r.top - el.offsetHeight - 4 : Math.min(r.bottom + 4, innerHeight - el.offsetHeight - 8)) + "px";
    const f = el.querySelector<HTMLElement>("button:not(:disabled)"); if (f) f.focus({ preventScroll: true }); return close;
  };
  /** janela no centro (no celular, sobe de baixo). body e foot são HTML; [data-close] fecha. onClose roda sempre que ela sai */
  const win = (o: { title: string; body: string; foot?: string; lg?: boolean; id?: string; onClose?: () => void }): UiWin => {
    const el = document.createElement("div"), t0 = "u" + ++seq; el.className = "u-back"; if (o.id) el.id = o.id;
    el.innerHTML = "<div" + cls("u-win", o.lg && "lg") + ' role="dialog" aria-modal="true" tabindex="-1" aria-labelledby="' + t0 + '"><div class="u-head"><b id="' + t0 + '">' + esc(o.title) + "</b>" + icon("x", t("Fechar"), { data: { close: 1 } }) + '</div><div class="u-body">' + o.body + "</div>" + (o.foot ? '<div class="u-foot">' + o.foot + "</div>" : "") + "</div>";
    const close = push(el, () => o.onClose && o.onClose(), document.activeElement); let down: EventTarget | null = null;
    el.onpointerdown = (e) => { down = e.target; }; el.onclick = (e) => { if ((e.target as Element).closest("[data-close]") || (e.target === el && down === el)) close(); };
    /* no toque não abre o teclado sozinho */
    (!matchMedia("(pointer:coarse)").matches && el.querySelector<HTMLElement>(".u-body input:not([type=checkbox]),.u-body select,.u-body textarea") || el.querySelector<HTMLElement>(".u-win")!).focus({ preventScroll: true }); return { el, close };
  };
  return { btn, icon, input, area, select, pick, more, sec, field, check, toggle, tabs, seg, segSet, choice, note, tag, empty, head, node, pair, menu, win, isOpen: (): boolean => open.length > 0,
    /** fecha o que está por cima (botão Voltar do Android). false = não havia nada aberto */
    back: (): boolean => { const top = open[open.length - 1]; if (top) top.close(); return !!top; } };
})();
