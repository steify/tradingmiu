/* ======================================================================
   Sugestões do editor Pine enquanto digita (como no TradingView): funções, variáveis e constantes que o compilador reconhece,
   nomes do próprio script e, dentro de uma função, os parâmetros e os valores que cabem em cada um (color= → cores,
   style= → estilos…). ↑/↓ escolhem, Enter ou Tab aceitam, Esc fecha, o mouse também escolhe; Ctrl+Espaço abre na hora.
   A lista de funções sai do compilador no build (tools/pine-ref.js).
   ====================================================================== */
interface PnSug { l: string; k: "fn" | "var" | "const" | "key" | "param" | "ns"; d?: string; c?: string; ins?: string }
interface PnCall { fn: string; idx: number; arg: string; named: boolean; used: Set<string> }
interface PnCtx { call: PnCall | null; word: string; from: number; str: number; off: boolean }
const PN_REF: { f: Record<string, string[]>; pos: string[]; v: string[]; c: Record<string, string[]>; col: Record<string, string>; col5: Record<string, string> } = PINE_REF;
const pnPosOnly = new Set<string>(PN_REF.pos || []);
/* valores que cabem em cada parâmetro: "função.parâmetro" vale antes de "parâmetro" */
const pnConst = (ns: string, re?: RegExp) => (PN_REF.c[ns] || []).filter(x => !re || re.test(x)).map(x => ns + "." + x);
const PN_BOOL = ["true", "false"], PN_SRC = "close open high low hl2 hlc3 ohlc4 hlcc4 volume".split(" "), PN_TFV = ["timeframe.period", ...["1", "5", "15", "30", "60", "240", "1D", "1W", "1M"].map(x => '"' + x + '"')];
const PN_BOOLP = new Set(("overlay trackprice join editable force_overlay fillgaps disable_alert immediately confirm active curved closed handle_na biased developing floor useTrueRange timeframe_gaps explicit_plot_zorder " +
  "calc_on_order_fills calc_on_every_tick process_orders_on_close use_bar_magnifier fill_orders_on_standard_ohlc dynamic_requests behind_chart ignore_invalid_symbol ignore_invalid_currency ignore_invalid_timeframe").split(" "));
const PN_VALS: Record<string, () => string[]> = {
  "plot.style": () => pnConst("plot", /^style/), "plot.linestyle": () => pnConst("plot", /^linestyle/), "hline.linestyle": () => pnConst("hline"),
  "plotshape.style": () => pnConst("shape"), "label.new.style": () => pnConst("label"), "label.set_style.style": () => pnConst("label"),
  "line.new.style": () => pnConst("line"), "line.set_style.style": () => pnConst("line"), "box.set_border_style.style": () => pnConst("line", /solid|dashed|dotted/),
  border_style: () => pnConst("line", /solid|dashed|dotted/), line_style: () => pnConst("line", /solid|dashed|dotted/),
  location: () => pnConst("location"), size: () => pnConst("size"), text_size: () => pnConst("size"), xloc: () => pnConst("xloc"), yloc: () => pnConst("yloc"), extend: () => pnConst("extend"),
  display: () => pnConst("display"), position: () => pnConst("position"), textalign: () => pnConst("text", /^align_(left|center|right)/), text_halign: () => pnConst("text", /^align_(left|center|right)/),
  text_valign: () => pnConst("text", /^align_(top|center|bottom)/), text_wrap: () => pnConst("text", /^wrap/), text_formatting: () => pnConst("text", /^format/), text_font_family: () => pnConst("font"),
  "str.tostring.format": () => pnConst("format", /mintick|percent|volume/), "indicator.format": () => pnConst("format"), "strategy.format": () => pnConst("format"), "plot.format": () => pnConst("format"), scale: () => pnConst("scale"), freq: () => pnConst("alert"),
  gaps: () => pnConst("barmerge", /^gaps/), lookahead: () => pnConst("barmerge", /^look/), order: () => pnConst("order"), currency: () => pnConst("currency"),
  direction: () => ["strategy.long", "strategy.short"], "strategy.risk.allow_entry_in.value": () => pnConst("strategy", /^direction/), oca_type: () => pnConst("strategy", /^oca/),
  default_qty_type: () => ["strategy.fixed", "strategy.cash", "strategy.percent_of_equity"], commission_type: () => pnConst("strategy", /^commission/), close_entries_rule: () => ['"FIFO"', '"ANY"'],
  "strategy.risk.max_drawdown.type": () => ["strategy.cash", "strategy.percent_of_equity"], "strategy.risk.max_intraday_loss.type": () => ["strategy.cash", "strategy.percent_of_equity"],
  "ta.pivot_point_levels.type": () => ["Traditional", "Fibonacci", "Woodie", "Classic", "DM", "Camarilla"].map(x => '"' + x + '"'),
  symbol: () => ["syminfo.tickerid"], tickerid: () => ["syminfo.tickerid"], timeframe: () => PN_TFV, "input.timeframe.defval": () => PN_TFV.slice(1), "input.bool.defval": () => PN_BOOL, "input.source.defval": () => PN_SRC,
  timezone: () => ["syminfo.timezone", '"UTC"', '"America/New_York"', '"America/Sao_Paulo"', '"Europe/London"', '"Asia/Tokyo"'],
  source: () => PN_SRC, source1: () => PN_SRC, source2: () => PN_SRC, series: () => PN_SRC,
};
function pnValues(fn: string, p: string): string[] {
  const v = PN_VALS[fn + "." + p]; if (v) return v();
  if (/^(str|array|matrix|map)\./.test(fn)) return fn === "array.sort" || fn === "array.sort_indices" || fn === "matrix.sort" ? (p === "order" ? pnConst("order") : []) : [];
  if (/^colou?r|color$|color_?(up|down)$/.test(p) || fn === "input.color" && p === "defval") return [...pnConst("color"), "color.new", "color.rgb"];
  if (PN_BOOLP.has(p)) return PN_BOOL;
  return PN_VALS[p] ? PN_VALS[p]() : [];
}
/* onde o cursor está: função aberta, qual parâmetro, palavra em digitação, e se é comentário ou texto */
function pnContext(src: string, at: number): PnCtx {
  const st: { fn: string; ch: string; idx: number; from: number; used: Set<string> }[] = [];
  let i = 0, str = -1, com = false;
  const take = (to: number) => { const t0 = st[st.length - 1]; if (!t0) return; const m = /^\s*([A-Za-z_]\w*)\s*=(?!=)/.exec(src.slice(t0.from, to)); if (m) t0.used.add(m[1]); };
  while (i < at){
    const c = src[i];
    if (c === "/" && src[i + 1] === "/"){ const e = src.indexOf("\n", i); if (e < 0 || e >= at){ com = true; break; } i = e; continue; }
    if (c === '"' || c === "'"){ let j = i + 1; while (j < at && src[j] !== c && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1; if (j >= at){ str = i; break; } i = j + 1; continue; }
    /* comando novo na coluna 0: parêntese esquecido lá em cima não vale para o resto do script */
    if (c === "\n" && st.length && /[A-Za-z_]/.test(src[i + 1] || "") && i + 1 < at && /^(?:(?:if|for|while|switch|var|varip|import|export|method|type|enum)\b|[\w.<>\[\] ]*\b[A-Za-z_]\w*\s*:?=(?!=)\s*\S|[A-Za-z_][\w.]*\()/.test(src.slice(i + 1, i + 200)) && !/[,(\[]\s*$/.test(src.slice(Math.max(0, i - 40), i))) st.length = 0;
    if (c === "(" || c === "["){ const m = c === "(" ? /([A-Za-z_][\w.]*)\s*(?:<[\w.<>, ]*>)?\s*$/.exec(src.slice(Math.max(0, i - 120), i)) : null;
      st.push({fn: m && !PN_KW.has(m[1]) ? m[1] : "", ch: c, idx: 0, from: i + 1, used: new Set()}); }
    else if (c === ")" || c === "]") st.pop();
    else if (c === "," && st.length){ const x = st[st.length - 1]; take(i); x.idx++; x.from = i + 1; }
    i++;
  }
  const w = str < 0 ? (/(?:^|[^\w.])([A-Za-z_][\w.]*)$/.exec(src.slice(Math.max(0, at - 120), at)) || [])[1] || "" : "", from = str < 0 ? at - w.length : str;
  const x = st[st.length - 1]; let call: PnCall | null = null;
  if (x && x.fn && x.ch === "("){ const arg = src.slice(x.from, from); call = {fn: x.fn, idx: x.idx, arg, named: x.used.size > 0, used: x.used}; }
  return {call, word: w, from, str, off: com || (str >= 0 && !call) || (str < 0 && !w && !call && /[\w.]$/.test(src.slice(Math.max(0, at - 1), at)))};
}
/* nomes do próprio script: variáveis e funções (com os parâmetros) */
let pnOwnSrc = "", pnOwnRes: { vars: string[]; fns: Record<string, string[]> } = {vars: [], fns: {}};
function pnOwn(src: string){
  if (src === pnOwnSrc) return pnOwnRes; const vars = new Set<string>(), fns: Record<string, string[]> = {}; let m: RegExpExecArray | null;
  const rf = /^[ \t]*(?:export[ \t]+)?(?:method[ \t]+)?([A-Za-z_]\w*)[ \t]*\(([^\n]*)\)[ \t]*=>/gm; while ((m = rf.exec(src))) fns[m[1]] = m[2].split(",").map(p => (/([A-Za-z_]\w*)\s*$/.exec(p.split("=")[0]) || [])[1] || "").filter(Boolean);
  const rv = /^[ \t]*(?:(?:export|var|varip|const|simple|series)[ \t]+)*(?:[A-Za-z_][\w.]*(?:<[^>\n]*>|\[\])?[ \t]+)?([A-Za-z_]\w*)[ \t]*=(?![=>])/gm; while ((m = rv.exec(src))) if (!PN_KW.has(m[1])) vars.add(m[1]);
  const rt = /^[ \t]*\[([\w, \t]+)\][ \t]*=(?!=)/gm; while ((m = rt.exec(src))) m[1].split(",").forEach(x => { x = x.trim(); if (x && x !== "_") vars.add(x); });
  pnOwnSrc = src; return (pnOwnRes = {vars: [...vars], fns}); }
let pnAllC: PnSug[] | null = null;
/* tudo o que existe na linguagem, uma vez só */
function pnAll(): PnSug[] {
  if (pnAllC) return pnAllC; const out: PnSug[] = [], ns = new Set<string>();
  Object.keys(PN_REF.f).forEach(k => out.push({l: k, k: "fn", d: "(" + PN_REF.f[k].join(", ") + ")"}));
  const vs = new Set<string>(PN_REF.v); PN_REF.v.forEach(k => out.push({l: k, k: "var"}));
  Object.keys(PN_REF.c).forEach(n => PN_REF.c[n].forEach(x => { const l = n + "." + x; if (!vs.has(l)) out.push({l, k: "const"}); }));
  out.forEach(x => { const p = x.l.split("."); for (let i = 1; i < p.length; i++) ns.add(p.slice(0, i).join(".")); });
  /* nome que é função e também espaço (plot, strategy): fica a função; nos de conversão (color(x), line(x)), o espaço */
  for (const n of ns){ const p = PN_REF.f[n]; if (p && p.join() !== "x") continue; const i = out.findIndex(x => x.l === n && x.k === "fn"); if (i >= 0) out.splice(i, 1); out.push({l: n, k: "ns", ins: n + "."}); }
  [...PN_KW, ...PN_LIT].forEach(k => out.push({l: k, k: "key"}));
  ["int", "float", "bool", "string"].forEach(k => { if (!PN_REF.f[k]) out.push({l: k, k: "key"}); });
  return (pnAllC = out); }
const pnColOf = (l: string, src: string) => { const n = /^color\.(\w+)$/.exec(l); return n ? pnColor(n[1], src) : undefined; };
/* lista de sugestões para a posição: {itens, chamada aberta, vi = tem palavra em digitação} */
function pnSuggest(src: string, at: number, force?: boolean): { items: PnSug[]; ctx: PnCtx; sig: { fn: string; ps: string[]; cur: number } | null } {
  const ctx = pnContext(src, at), own = pnOwn(src), none = {items: [] as PnSug[], ctx, sig: null}; if (ctx.off && !force) return none;
  const call = ctx.call, ps = call ? own.fns[call.fn] || PN_REF.f[call.fn] || null : null; let sig = null, vals: string[] = [], params: PnSug[] = [];
  if (call && ps){
    const nm = /^\s*([A-Za-z_]\w*)\s*=(?!=)/.exec(call.arg), cur = nm ? ps.indexOf(nm[1]) : call.named ? -1 : call.idx, p = nm ? nm[1] : cur >= 0 ? ps[cur] : "";
    sig = {fn: call.fn, ps, cur};
    /* no começo do valor (ou de cada lado de um "cond ? a : b") cabem os valores do parâmetro */
    const rest = nm ? call.arg.slice(nm[0].length) : call.arg;
    if (p && (!rest.trim() || /[?:]\s*$/.test(rest))) vals = pnValues(call.fn, p);
    if (!nm && !call.arg.trim() && !pnPosOnly.has(call.fn) && ctx.str < 0) params = ps.filter((x, i) => !call.used.has(x) && (call.named || i >= call.idx)).map(x => ({l: x + "=", k: "param" as const}));
  }
  const mk = (l: string): PnSug => ({l, k: /^"/.test(l) || /^(true|false)$/.test(l) ? "const" : PN_REF.f[l] && !PN_SRC.includes(l) ? "fn" : PN_REF.v.includes(l) ? "var" : "const", d: PN_REF.f[l] && /\./.test(l) ? "(" + PN_REF.f[l].join(", ") + ")" : ""});
  let items: PnSug[] = vals.map(mk);
  if (ctx.str >= 0){ const q = src.slice(ctx.str + 1, at).toLowerCase(); items = items.filter(x => x.l[0] === '"' && x.l.toLowerCase().includes(q)); }
  else if (!ctx.word) items = /[\w.]$/.test(src.slice(Math.max(0, at - 1), at)) ? [] : [...items, ...params];
  else {
    const w = ctx.word.toLowerCase(), dot = w.includes("."), seen = new Set<string>(), rk: [number, PnSug][] = [];
    /* 0: começa igual; 1: a parte depois do ponto começa igual (ema → ta.ema); 2: contém */
    const rank = (l: string) => { const x = l.toLowerCase(); return x.startsWith(w) ? 0 : dot ? (x.includes(w) ? 2 : -1) : w.length > 1 && x.slice(x.lastIndexOf(".") + 1).startsWith(w) ? 1 : w.length > 2 && x.includes(w) ? 2 : -1; };
    const add = (L: PnSug[], bonus: number) => L.forEach(x => { if (seen.has(x.k + x.l)) return; const r = rank(x.l); if (r < 0) return; seen.add(x.k + x.l); rk.push([r * 10 + bonus, x]); });
    add(items, 0); vals.forEach(l => { seen.add("fn" + l); seen.add("var" + l); seen.add("const" + l); seen.add("key" + l); }); add(params, 1);
    add(own.vars.map(l => ({l, k: "var" as const})), 2); add(Object.keys(own.fns).map(l => ({l, k: "fn" as const, d: "(" + own.fns[l].join(", ") + ")"})), 2);
    /* depois de "nome." só o que está dentro dele, sem repetir o próprio espaço */
    add(pnAll().filter(x => !(dot && x.k === "ns" && x.l.length <= w.length)), 3);
    /* a palavra em digitação que só existe nela mesma (nome novo sendo escrito) não é sugestão */
    items = rk.sort((a, b) => a[0] - b[0] || a[1].l.length - b[1].l.length || (a[1].l < b[1].l ? -1 : 1)).map(x => x[1]).slice(0, 120);
    if (items.length === 1 && items[0].l === ctx.word && items[0].k !== "fn") items = [];
    const uses = items.findIndex(x => x.l === ctx.word && x.k === "var" && own.vars.includes(x.l) && !PN_REF.v.includes(x.l));
    if (uses >= 0 && (src.match(new RegExp("(?:^|[^\\w.])" + ctx.word + "(?!\\w)", "g")) || []).length < 2) items.splice(uses, 1);
  }
  items.forEach(x => { const c = pnColOf(x.l, src); if (c) x.c = c; });
  return {items, ctx, sig}; }

(function(){
  const ta = $("pnCode") as HTMLTextAreaElement | null; if (!ta || !ta.parentElement) return;
  const ICON: Record<string, string> = {fn: "function", var: "code", const: "tag", key: "key", param: "sliders", ns: "brackets-curly"};
  let box: HTMLElement | null = null, items: PnSug[] = [], sel = -1, ctx: PnCtx | null = null, typed = false;
  const close = () => { if (box){ box.remove(); box = null; } items = []; sel = -1; };
  /* ponto da tela onde a palavra começa: mede a linha com a mesma fonte do editor */
  const cv = document.createElement("div"); cv.className = "pn-mir"; cv.setAttribute("aria-hidden", "true"); ta.parentElement.appendChild(cv);
  const place = () => { if (!box || !ctx) return; const cs = getComputedStyle(ta), v = ta.value, from = Math.min(ctx.from, v.length), ls = v.lastIndexOf("\n", from - 1) + 1, ln = v.slice(0, from).split("\n").length - 1, lh = parseFloat(cs.lineHeight) || 18, r = ta.getBoundingClientRect();
    cv.style.fontSize = cs.fontSize; cv.textContent = v.slice(ls, from); const w = cv.getBoundingClientRect().width;
    const x = r.left + (parseFloat(cs.paddingLeft) || 8) + w - ta.scrollLeft, top = r.top + (parseFloat(cs.paddingTop) || 8) + ln * lh - ta.scrollTop, bw = box.offsetWidth, bh = box.offsetHeight;
    box.style.left = Math.max(6, Math.min(innerWidth - bw - 6, x - 8)) + "px";
    box.style.top = (top + lh + bh + 6 > innerHeight && top - bh - 4 > 6 ? top - bh - 4 : top + lh + 2) + "px"; };
  const paintSel = () => { if (!box) return; box.querySelectorAll<HTMLElement>(".it").forEach((e, i) => { const on = i === sel; e.classList.toggle("on", on); e.setAttribute("aria-selected", String(on)); if (on) e.scrollIntoView({block: "nearest"}); }); };
  function open(force?: boolean){
    if (ta!.selectionStart !== ta!.selectionEnd) return close();
    const v = ta!.value, r = pnSuggest(v, ta!.selectionStart, force); ctx = r.ctx; items = r.items;
    if (force && !items.length && !r.ctx.word && r.ctx.str < 0) items = [...pnOwn(v).vars.map(l => ({l, k: "var" as const})), ...pnAll().filter(x => !x.l.includes(".")).sort((a, b) => a.l < b.l ? -1 : 1)].slice(0, 250);
    /* só o cabeçalho com os parâmetros aparece quando não há o que escolher; ao digitar um valor livre ele também fica */
    if (!items.length && !r.sig) return close();
    if (!box){ box = document.createElement("div"); box.className = "pnac"; box.setAttribute("role", "listbox"); document.body.appendChild(box);
      box.addEventListener("pointerdown", e => { e.preventDefault(); const it = (e.target as HTMLElement).closest<HTMLElement>(".it"); if (it && e.button === 0) accept(+it.dataset.i!); });
      box.addEventListener("mousedown", e => e.preventDefault()); }
    /* com uma palavra já em digitação a primeira vem marcada; sem palavra, Enter continua sendo quebra de linha até usar as setas */
    sel = items.length && (ctx.word || ctx.str >= 0 && v[ta!.selectionStart - 1] !== v[ctx.str]) ? 0 : -1;
    const g = r.sig, hd = g ? '<div class="sg">' + escH(g.fn) + "(" + g.ps.map((p, i) => i === g.cur ? "<b>" + escH(p) + "</b>" : escH(p)).join(", ") + ")</div>" : "";
    box.innerHTML = hd + (items.length ? '<div class="ls">' + items.map((x, i) => '<div class="it k-' + x.k + '" role="option" data-i="' + i + '">' + (x.c ? '<i class="sw" style="background:' + x.c + '"></i>' : ph(ICON[x.k])) + "<span>" + escH(x.l) + "</span>" + (x.d ? "<small>" + escH(x.d) + "</small>" : "") + "</div>").join("") + "</div>" : "");
    const b = box.querySelector(".sg b"); if (b) b.scrollIntoView({block: "nearest", inline: "center"});
    paintSel(); place();
  }
  function accept(i: number){
    const x = items[i]; if (!x || !ctx) return close(); const v = ta!.value, at = ta!.selectionStart; let a = ctx.from, b = at, text = x.ins || x.l, back = 0, again = !!x.ins || x.k === "param";
    if (ctx.str >= 0){ const q = v[ctx.str]; if (v[b] === q) b++; if (q === "'") text = text.replace(/"/g, "'"); }
    else b += (/^\w*/.exec(v.slice(b)) || [""])[0].length;
    if (x.k === "param" && /^\s*=(?!=)/.test(v.slice(b))) text = x.l.slice(0, -1);
    if (x.k === "fn" && !/^\s*\(/.test(v.slice(b)) && !/^\s*</.test(v.slice(b))){ const ps = pnOwn(v).fns[x.l] || PN_REF.f[x.l] || []; text += "()"; back = ps.length ? 1 : 0; again = !!ps.length; }
    close(); window.pnEdit(a, b, text, a + text.length - back); if (again) open();
  }
  /* as teclas chegam aqui antes dos atalhos do editor (23s) */
  ta.parentElement.addEventListener("keydown", e => {
    if (e.target !== ta) return; const c = e.ctrlKey || e.metaKey, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    typed = !c && !e.altKey && !e.isComposing && (e.key.length === 1 || e.key === "Backspace" || e.key === "Unidentified");
    if (c && !e.altKey && e.code === "Space"){ stop(); open(true); return; }
    if (!box) return;
    if (e.key === "Escape"){ stop(); close(); return; }
    if (c || e.altKey || e.key === "Shift") { if (e.key !== "Shift" && e.key !== "Control" && e.key !== "Alt" && e.key !== "Meta") close(); return; }
    const n = items.length;
    if (n && !e.shiftKey && (e.key === "ArrowDown" || e.key === "ArrowUp")){ const up = e.key === "ArrowUp"; if (sel < 0 && up){ close(); return; } stop(); sel = sel < 0 ? 0 : (sel + (up ? -1 : 1) + n) % n; paintSel(); return; }
    if (n && !e.shiftKey && (e.key === "PageDown" || e.key === "PageUp") && sel >= 0){ stop(); sel = Math.max(0, Math.min(n - 1, sel + (e.key === "PageUp" ? -8 : 8))); paintSel(); return; }
    if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey && sel >= 0){ const x = items[sel];
      /* palavra já completa (close, true…): Enter quebra a linha normalmente */
      if (x.k !== "fn" && x.k !== "ns" && x.k !== "param" && ctx && x.l === ctx.word){ close(); return; }
      stop(); accept(sel); return; }
    if (/^(Enter|Tab|Home|End|Arrow\w+|Page\w+)$/.test(e.key)) close();
  }, true);
  /* espera o fim da tecla: ao digitar "(" ou aspas o editor fecha o par e só depois põe o cursor no meio */
  ta.addEventListener("input", () => { if (!typed) return close(); typed = false; Promise.resolve().then(() => document.activeElement === ta ? open() : close()); });
  ta.addEventListener("blur", close); ta.addEventListener("pointerdown", close); ta.addEventListener("scroll", () => { if (box) place(); });
  addEventListener("resize", close);
})();
