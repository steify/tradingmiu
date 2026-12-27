/* ======================================================================
   Configurações do desenho (como no TradingView): abas Estilo / Texto / Coordenadas (e abas próprias, ex.: "Valores"),
   prévia ao vivo no gráfico, Cancelar desfaz tudo, Ok confirma; rodapé com "Modelo" (salvar como, voltar aos padrões,
   modelos salvos — sincronizados com a conta). Campos que dependem de uma caixa desmarcada ficam acinzentados.
   ====================================================================== */
const fillOnOf = (d?) => { const def = TD[d.type]; return def && def.fillToggle ? !!d.fillOn : d.fillOn !== false; };
/* barra relativa à última vela (0 = última, negativo = passado, positivo = futuro, extrapolado pelo intervalo) */
const barOfT = (pn?, t?) => { const l = pn.timeToLogical(t); return l == null ? 0 : Math.round(l) - (pn.times.length - 1); };
const tOfBar = (pn?, b?) => pn.logicalToTime(b + pn.times.length - 1);
/* estilo = tudo o que não é geometria nem identidade do desenho */
const GEO_KEYS = new Set(["id", "type", "p1", "p2", "p3", "pts", "text", "locked", "closed", "_bb", "_tool"]);
function styleOf(d?){ const s: any = {}; Object.keys(d).forEach((k?) => { if (!GEO_KEYS.has(k) && d[k] !== undefined) s[k] = JSON.parse(JSON.stringify(d[k])); }); return s; }
function styleReset(d?){ const def = TD[d.type] || {}, v = d.variant; Object.keys(d).forEach((k?) => { if (!GEO_KEYS.has(k)) delete d[k]; }); if (v && def.variant) d.variant = v;
  d.color = def.color || "#2962ff"; if (def.defaults) Object.entries(def.defaults).forEach(([k, x]) => { d[k] = JSON.parse(JSON.stringify(x)); });
  if (d.width === undefined && !def.noWidth) d.width = def.width || 2; if (def.opacity != null) d.opacity = def.opacity; }

/* ---------- peças da janela (reaproveitadas pelas configurações próprias de cada ferramenta) ---------- */
const CK = {
  el(tag?, cls?, html?){ const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; },
  row(label?, ...kids){ const r = CK.el("div", "drow"); if (label != null){ const s = CK.el("span", "dlab"); s.textContent = label; r.appendChild(s); } kids.filter(Boolean).forEach((k?) => r.appendChild(k)); return r; },
  h(txt?){ const h = CK.el("h4"); h.textContent = txt; return h; },
  check(label?, val?, set?){ const l = CK.el("label", "ckb"), i = CK.el("input"); i.type = "checkbox"; i.checked = !!val; l.appendChild(i); if (label) l.appendChild(document.createTextNode(label));
    i.addEventListener("change", () => set(i.checked)); l._in = i; return l; },
  /* campos acinzentados enquanto a caixa estiver desmarcada */
  dep(chk?, ...els){ const inp = chk._in || chk; const upd = () => els.filter(Boolean).forEach((e?) => { e.classList.toggle("dis", !inp.checked); e.querySelectorAll && e.querySelectorAll("input,select,button,textarea").forEach((x?) => x.disabled = !inp.checked); if (e.matches && e.matches("input,select,button,textarea")) e.disabled = !inp.checked; });
    inp.addEventListener("change", upd); upd(); },
  num(val?, set?, step?, w?){ const i = CK.el("input", "dnum"); i.type = "number"; i.step = step || "any"; i.value = val; if (w) i.style.width = w + "px";
    i.addEventListener("input", () => { const v = parseFloat(String(i.value).replace(",", ".")); if (isFinite(v)) set(v); }); return i; },
  sel(opts?, val?, set?){ const s = CK.el("select"); opts.forEach(([v, lab]) => { const o = CK.el("option"); o.value = v; o.textContent = lab; s.appendChild(o); }); s.value = val; s.addEventListener("change", () => set(s.value)); return s; },
  tog(html?, val?, set?, title?){ const b = CK.el("button", "tb" + (val ? " on" : ""), html); if (title) b.title = title; b.onclick = () => { val = !val; b.classList.toggle("on", val); set(val); }; return b; },
  /* cor (+ opacidade) */
  color(get?, set?, withOp?){ const b = CK.el("button", "cbtn", "<i></i>"), i = b.firstChild, paint = () => { const [c, op] = get(); i.style.background = swatchBg(c, withOp ? op : 1); }; paint();
    b.onclick = () => { const [c, op] = get(); colorPop(b, c, withOp ? (op ?? 1) : null, (c2?, op2?) => { set(c2, op2); paint(); }); }; b._paint = paint; return b; },
  /* botão único de linha: cor + opacidade + espessura + estilo (como no TradingView) */
  line(get?, set?, opts?){ opts = opts || {}; const b = CK.el("button", "cln", '<i class="sw"></i><svg viewBox="0 0 40 10"><path d="M3 5h34" stroke="currentColor"/></svg>');
    const paint = () => { const s = get(), da = (DASHES.find((x?) => x[0] === (s.dash || "solid")) || DASHES[0])[1], p = b.querySelector("path");
      b.querySelector(".sw").style.background = swatchBg(s.c, s.op ?? 1); p.setAttribute("stroke-width", Math.min(6, s.w || 1)); if (da) p.setAttribute("stroke-dasharray", da); else p.removeAttribute("stroke-dasharray"); b.style.color = s.c; };
    paint();
    b.onclick = () => { const s = get(); colorPop(b, s.c, s.op ?? 1, (c?, op?) => { set({c, op}); paint(); },
      {widths:opts.noWidth ? null : (opts.widths || [1, 2, 3, 4]), width:s.w, pxList:opts.pxList, onWidth:(w?) => { set({w}); paint(); }, dash:s.dash, onDash:opts.noDash ? null : (v?) => { set({dash:v}); paint(); }}); };
    b._paint = paint; return b; },
  /* linha guardada num objeto de nível ({col, op, w, dash}) com valores padrão */
  lvLine(o?, dc?, dw?, ch?, opts?){ return CK.line(() => ({c:o.col || dc(), op:o.op ?? 1, w:o.w ?? dw, dash:o.dash || "solid"}), (v?) => { if (v.c) o.col = v.c; if (v.op != null) o.op = v.op; if (v.w) o.w = v.w; if (v.dash) o.dash = v.dash; ch(); }, opts); },
  /* rótulos de texto: cor, tamanho, negrito, itálico (ex.: rótulos de preço) */
  font(o?, keys?, ch?, defCol?){ const [kc, ks, kb, ki] = keys, w = CK.el("span", "dfont");
    w.append(CK.color(() => [o[kc] || defCol, 1], (c?) => { o[kc] = c; ch(); }),
      CK.sel([10, 11, 12, 14, 16, 20, 24].map((s?) => [s, s]), o[ks] || 12, (v?) => { o[ks] = +v; ch(); }),
      CK.tog("<b>B</b>", o[kb], (v?) => { o[kb] = v; ch(); }), CK.tog("<i>I</i>", o[ki], (v?) => { o[ki] = v; ch(); })); return w; },
  /* pontas da linha: dois botões (seta na ponta esquerda / direita), ligado ou desligado */
  ends(d?, ch?){ const w = CK.el("span", "dends"), ic = (arrow?, flip?) => '<svg viewBox="0 0 26 12" width="26" height="12"' + (flip ? ' style="transform:scaleX(-1)"' : "") + '><path d="M3 6h20" fill="none" stroke="currentColor" stroke-width="1.4"/>' + (arrow ? '<path d="M8 2L3 6l5 4" fill="none" stroke="currentColor" stroke-width="1.4"/>' : '<circle cx="4" cy="6" r="2" fill="#1e222d" stroke="currentColor" stroke-width="1.2"/>') + "</svg>";
    const mk = (key?, flip?, title?) => { const b = CK.el("button", "tb wide"); b.title = title; const paint = () => { b.innerHTML = ic(!!d[key], flip); b.classList.toggle("on", !!d[key]); }; paint(); b.onclick = () => { d[key] = !d[key]; paint(); ch(); }; return b; };
    w.append(mk("arrowStart", false, t("Seta na ponta esquerda")), mk("arrowEnd", true, t("Seta na ponta direita"))); return w; },
  /* opacidade do fundo: o mesmo controle deslizante da paleta */
  slider(getCol?, get?, set?){ const s: any = opSliderPct(getCol, get(), (v?) => set(v)); s._sl.classList.add("dsl"); return s; },
  /* lista suspensa com caixas (ex.: Estender, Estatísticas) */
  multi(items?, empty?, ch?){ const b = CK.el("button", "dsel"), sum = () => { const on = items.filter((i?) => i.get()); b.innerHTML = "<span>" + escH(on.length ? on.map((i?) => i.lab).join(", ") : empty) + '</span><svg viewBox="0 0 10 6" width="10" height="6"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>'; };
    sum();
    b.onclick = () => { const old: any = document.querySelector(".dmulti"); if (old){ const mine = old._for === b; old.remove(); if (mine) return; }
      const m = CK.el("div", "dmulti"); m._for = b; items.forEach((i?) => m.appendChild(CK.check(i.lab, i.get(), (v?) => { i.set(v); sum(); ch(); })));
      document.body.appendChild(m); const r = b.getBoundingClientRect(), mr = m.getBoundingClientRect();
      m.style.left = Math.max(6, Math.min(innerWidth - mr.width - 6, r.left)) + "px"; m.style.top = (r.bottom + mr.height + 6 < innerHeight ? r.bottom + 4 : r.top - mr.height - 4) + "px"; m.style.minWidth = r.width + "px";
      setTimeout(() => document.addEventListener("pointerdown", function cl(e?){ if (m.contains(e.target)) return; if (!b.contains(e.target)) m.remove(); document.removeEventListener("pointerdown", cl, true); }, true), 0); };
    return b; },
  /* "Estender": lista com à esquerda (antes do 1º ponto) e à direita (depois do último) */
  extend(d?, ch?, which?){ const it = []; if (which.includes("l")) it.push({lab:t("Estender linha à esquerda"), get:() => !!d.extL, set:(v?) => { d.extL = v; }}); if (which.includes("r")) it.push({lab:t("Estender linha à direita"), get:() => !!d.extR, set:(v?) => { d.extR = v; }});
    return CK.row(t("Estender"), CK.multi(it, t("Não estender"), ch)); },
  /* linha "Fundo": caixa + (cor) + opacidade deslizante */
  fill(d?, ch?, o?){ o = o || {}; const def = TD[d.type] || {}, defOp = o.defOp ?? (def.defaults && def.defaults.fillOp) ?? .2, col = o.col || (() => d.fill || d.color || def.color || "#2962ff");
    const cb = CK.check(t("Fundo"), fillOnOf(d), (v?) => { d.fillOn = v; if (v && d.fillOp == null) d.fillOp = defOp; ch(); });
    /* como no TradingView: caixa + um quadrado de cor (com a opacidade); a paleta escolhe a cor e a opacidade */
    if (!o.color){ const sl = CK.slider(col, () => d.fillOp ?? defOp, (v?) => { d.fillOp = v; ch(); }); const r = CK.row(null, cb, sl); CK.dep(cb, sl); return r; }   // fundo com as cores dos níveis (Fibonacci/Gann): só a transparência
    const cc = CK.color(() => [col(), d.fillOp ?? defOp], (c?, op?) => { d.fill = c; if (op != null) d.fillOp = op; ch(); }, true);
    const r = CK.row(null, cb, cc); CK.dep(cb, cc); return r; }
};

/* ---------- abas padrão ---------- */
function cfgStyleTab(box?, pane?, d?, ch?){
  const def = TD[d.type] || {}, isTxt = d.type === "text", isPos = d.type === "long" || d.type === "short";
  const dc = () => d.color || def.color || "#2962ff";
  if (def.cfgTop) def.cfgTop(box, pane, d, ch, dc);
  if (!isPos && !def.noLine && d.type !== "measure"){
    if (isTxt) box.appendChild(CK.row(t("Cor"), CK.color(() => [dc(), 1], (c?) => { d.color = c; ch(); })));
    else box.appendChild(CK.row(t(def.lineLabel || "Linha"), CK.line(() => ({c:dc(), op:d.opacity ?? def.opacity ?? 1, w:+d.width || def.width || 2, dash:d.dash}),
      (v?) => { if (v.c) d.color = v.c; if (v.op != null) d.opacity = v.op; if (v.w) d.width = v.w; if (v.dash) d.dash = v.dash; ch(); }, {noWidth:def.noWidth, noDash:def.noDash, widths:def.widths, pxList:def.pxList}),
      def.ends ? CK.ends(d, ch) : null));
  }
  if (def.ext) box.appendChild(CK.extend(d, ch, def.ext));
  if (def.cfgStyle) def.cfgStyle(box, pane, d, ch, dc);
  if ((HAS_FILL(d) || def.fillToggle) && !def.noFillRow) box.appendChild(CK.fill(d, ch, {color:true, defOp:def.fillToggle ? .2 : (def.defaults && def.defaults.fillOp) ?? .13}));
  if (def.priceLbl){ const cb = CK.check(t("Rótulos de preço"), !!d.plbl, (v?) => { d.plbl = v; ch(); }), f = CK.font(d, ["plCol", "plSize", "plBold", "plItal"], ch, dc());
    box.appendChild(CK.row(null, cb, f)); CK.dep(cb, f); }
  if (def.cfgStyleEnd) def.cfgStyleEnd(box, pane, d, ch, dc);
  if (!def.noAxis && d.type !== "vline" && !isPos && inLinesGroup(d)) box.appendChild(CK.check(t("Legendas de preços"), axisOn(d), (v?) => { d.axis = v; ch(); }));
  if (d.type === "cross" || d.type === "vline") box.appendChild(CK.check(t("Legenda de tempo"), d.taxis !== false, (v?) => { d.taxis = v; ch(); }));
  if (def.cfgInfo) def.cfgInfo(box, pane, d, ch, dc);
}
function cfgTextTab(box?, pane?, d?, ch?){
  const isTxt = d.type === "text";
  const ta = CK.el("textarea", "dtxt"); ta.rows = 3; ta.placeholder = t("Adicionar texto"); ta.value = d.text || ""; ta.addEventListener("input", () => { d.text = ta.value; ch(); });
  const r = CK.row(null, !isTxt ? CK.color(() => [d.tcolor || d.color || (TD[d.type] || {}).color || "#2962ff", 1], (c?) => { d.tcolor = c; ch(); }) : null,
    CK.sel([10, 11, 12, 14, 16, 20, 24, 28, 32, 40].map((s?) => [s, s]), +d.tsize || (isTxt ? 14 : 12), (v?) => { d.tsize = +v; ch(); }),
    CK.tog("<b>B</b>", d.bold, (v?) => { d.bold = v; ch(); }), CK.tog("<i>I</i>", d.italic, (v?) => { d.italic = v; ch(); }));
  box.append(r, ta);
  if (!isTxt) box.appendChild(CK.row(t("Posição"), CK.sel([["top", t("Acima")], ["middle", t("Meio")], ["bottom", t("Abaixo")]], d.valign || "top", (v?) => { d.valign = v; ch(); }),
    CK.sel([["left", t("Esquerda")], ["center", t("Centro")], ["right", t("Direita")]], d.halign || "right", (v?) => { d.halign = v; ch(); })));
  return ta;
}
/* linhas de coordenadas: {lab, get, set, price, bar} — preço e barra (como no TradingView) */
function coordRows(pane?, d?){
  const def = TD[d.type] || {}; if (def.coords) return def.coords(pane, d);
  const isPos = d.type === "long" || d.type === "short";
  if (d.type === "hline") return [{lab:t("Preço"), k:"p1", price:true}];
  if (d.type === "vline") return [{lab:t("Ponto {0}", 1), k:"p1", bar:true}];
  if (isPos) return [{lab:t("Entrada"), k:"p1", price:true, bar:true}, {lab:t("Alvo"), k:"p2", price:true}, {lab:t("Stop"), k:"p3", price:true}];
  if (d.pts) return def.free ? [] : d.pts.map((q?, i?) => ({lab:t("Ponto {0}", i + 1), get:() => d.pts[i], set:(p?) => { d.pts[i] = p; }, price:true, bar:true}));
  return ["p1", "p2", "p3"].filter((k?) => d[k]).map((k?, i?) => ({lab:t("Ponto {0}", i + 1), k, price:true, bar:true}));
}
function cfgCoordTab(box?, pane?, d?, ch?){
  const dd = pane.dec || 2;
  coordRows(pane, d).forEach((r?) => {
    const get = r.get || (() => d[r.k]), set = r.set || ((p?) => { d[r.k] = p; });
    if (r.off){ box.appendChild(CK.row(r.lab, CK.num(+r.offGet().toFixed(dd), (v?) => { r.offSet(v); ch(); }))); return; }
    const kids = [];
    if (r.price){ const lb = CK.el("small", "dcl", t("Preço")), i = CK.num(+(+get().p).toFixed(dd), (v?) => { const q = get(); set({t:q.t, p:v}); if (def0(d).norm) def0(d).norm(pane, d); ch(); }); kids.push(lb, i); }
    if (r.bar){ const lb = CK.el("small", "dcl", t("Barra")), i = CK.num(barOfT(pane, get().t), (v?) => { const q = get(), tt = tOfBar(pane, Math.round(v)); if (tt != null){ set({t:tt, p:q.p}); ch(); } }, "1", 76);
      i.title = t("0 = última barra; negativo = barras anteriores"); kids.push(lb, i); }
    box.appendChild(CK.row(r.lab, ...kids));
  });
}
const def0 = (d?) => TD[d.type] || {};

/* ---------- janela ---------- */
let drawCfgOpen = null;
function openDrawCfg(pane?, d?, focusText?){
  closePops(); document.querySelectorAll(".cpop").forEach((p?) => p.remove());
  if (drawCfgOpen) drawCfgOpen(false);
  const sym = pane.slot.symbol;
  { const a = TD[d.type]; if (a && a.asType){ d.variant = d.variant || a.variant; d.type = a.asType; } }   // tipos antigos do garfo viram "Pitchfork" com o estilo
  let m = $("drawModal");
  if (!m){ m = document.createElement("div"); m.className = "modal"; m.id = "drawModal"; m.innerHTML = '<div class="dlg dcfg"></div>'; document.body.appendChild(m);
    m.addEventListener("mousedown", (e?) => { if (e.target === m) m.classList.remove("open"); });
    new MutationObserver(() => { if (!m.classList.contains("open") && drawCfgOpen) drawCfgOpen(false, true); }).observe(m, {attributes:true, attributeFilter:["class"]}); }
  const dlg = m.firstChild, def = TD[d.type] || {}, isPos = d.type === "long" || d.type === "short";
  const orig = JSON.stringify(d, (k?, v?) => k === "_bb" ? undefined : v), before = snap(sym);
  if (def.defaults) Object.entries(def.defaults).forEach(([k, v]) => { if (d[k] === undefined) d[k] = JSON.parse(JSON.stringify(v)); });   // padrões visíveis nos campos
  if (def.cfgPrep) def.cfgPrep(d);
  const ch = () => refreshDrawings(sym);   // prévia ao vivo: nada é salvo até o Ok
  if (d._tool){ ["width", "opacity", "color"].forEach((k?) => { if (d[k] === undefined && def[k] !== undefined) d[k] = def[k]; }); }
  const tabs = [];
  (def.cfgTabs || []).forEach(([lab, fn]) => tabs.push([t(lab), (b?) => fn(b, pane, d, ch)]));
  if (!def.noStyle) tabs.push([t("Estilo"), (b?) => cfgStyleTab(b, pane, d, ch)]);
  if (def.textTab) tabs.push([t("Texto"), (b?) => { b._ta = def.textTab(b, pane, d, ch); }]);
  else if (!isPos && !def.noTextBox && !(def.noText && d.type !== "text") && d.type !== "measure") tabs.push([t("Texto"), (b?) => { b._ta = cfgTextTab(b, pane, d, ch); }]);
  if (coordRows(pane, d).length) tabs.push([t("Coordenadas"), (b?) => cfgCoordTab(b, pane, d, ch)]);
  let tabI = Math.min(tabs.length - 1, focusText ? Math.max(0, tabs.findIndex((x?) => x[0] === t("Texto"))) : (def.cfgTabs ? def.cfgTabs.length : 0));
  dlg.innerHTML = "";
  const h = CK.el("h3"); h.textContent = t(TOOL_NAMES[d.type] || "Desenho"); dlg.appendChild(h);
  const bar = CK.el("div", "dtabs"); dlg.appendChild(bar);
  const body = CK.el("div", "dbody"); dlg.appendChild(body);
  const render = () => { if (def.cfgPrep) def.cfgPrep(d); body.innerHTML = ""; bar.querySelectorAll("button").forEach((b?, i?) => b.classList.toggle("on", i === tabI)); tabs[tabI][1](body); return body; };
  tabs.forEach(([lab], i?) => { const b = CK.el("button"); b.textContent = lab; b.onclick = () => { tabI = i; render(); }; bar.appendChild(b); });
  if (tabs.length < 2) bar.style.display = "none";
  const btns = CK.el("div", "btns");
  const tplB = CK.el("button", "dtpl", t("Modelo") + ' <svg viewBox="0 0 10 6" width="10" height="6"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>');
  const cancel = CK.el("button"); cancel.textContent = t("Cancelar");
  const ok = CK.el("button", "active"); ok.textContent = t("Ok");
  const sp = CK.el("span"); sp.style.flex = 1;
  btns.append(tplB, sp, cancel, ok); dlg.appendChild(btns);
  const close = () => { m.classList.remove("open"); };
  drawCfgOpen = (save_?, already?) => {
    drawCfgOpen = null; document.querySelectorAll(".cpop").forEach((p?) => p.remove());
    document.querySelectorAll(".dmulti").forEach((p?) => p.remove());
    if (save_){ rememberStyle(d); save(); if (snap(sym) !== before) histPush(sym, before); }
    else { Object.keys(d).forEach((k?) => { if (k !== "_bb") delete d[k]; }); Object.assign(d, JSON.parse(orig)); }
    if (!d._tool && drawsOf(sym).includes(d)) selDraw = d;   // continua selecionado
    refreshDrawings(sym); if (selDraw === d || d._tool) objBar(pane, d); else document.querySelectorAll(".objbar").forEach((b?: any) => b.style.visibility = "");
    if (!already){ if (window.closeSheets) closeSheets(); else close(); }
  };
  cancel.onclick = () => drawCfgOpen && drawCfgOpen(false);
  ok.onclick = () => drawCfgOpen && drawCfgOpen(true);
  dlg.onkeydown = (e?) => { if (e.key === "Enter" && !e.target.matches("textarea")){ e.preventDefault(); ok.click(); } if (e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); cancel.click(); } };
  /* modelos: salvar como…, voltar aos padrões e a lista salva (lixeira ao passar o mouse); ficam na conta (store) */
  tplB.onclick = () => {
    const L = (store.drawTpl && store.drawTpl[d.type]) || [];
    const items: any[] = [[t("Salvar como…"), async () => { const n = await ask(t("Nome do modelo"), ""); if (!n) return;
        const all = store.drawTpl || (store.drawTpl = {}), list = all[d.type] || (all[d.type] = []), k = list.findIndex((x?) => x.name === n), it = {name:n, s:styleOf(d)};
        if (k >= 0) list[k] = it; else list.push(it); save(); }],
      [t("Voltar aos padrões"), () => { styleReset(d); ch(); render(); }]];
    if (L.length){ items.push("-"); L.forEach((x?, i?) => items.push([x.name, () => { Object.assign(d, JSON.parse(JSON.stringify(x.s))); ch(); render(); },
      {html:'<span class="tpln">' + escH(x.name) + '</span><span class="mtr" data-ty="' + d.type + '" data-i="' + i + '" title="' + t("Remover modelo") + '">' + ph("trash") + "</span>"}])); }
    menuAt(tplB, items);
  };
  if (!(openDrawCfg as any)._tr){ (openDrawCfg as any)._tr = 1; $("ctx").addEventListener("click", (e?) => { const x = e.target.closest(".mtr"); if (!x) return; e.stopPropagation(); e.preventDefault();
    const list = store.drawTpl && store.drawTpl[x.dataset.ty]; if (list){ list.splice(+x.dataset.i, 1); save(); } const b = x.closest("button"); if (b) b.remove(); }, true); }
  render();
  document.querySelectorAll(".objbar").forEach((b?: any) => b.style.visibility = "hidden");   // a barra rápida some com a janela aberta e volta ao fechar
  m.classList.add("open");
  if (focusText){ const ta = body._ta || body.querySelector(".dtxt"); if (ta) setTimeout(() => { ta.focus(); ta.select(); }, 30); }
}
/* com uma janela aberta, a rodinha do mouse fora dela continua rolando a lista que está por baixo (lista de observação, alertas…) */
document.addEventListener("wheel", (e?) => {
  const m: any = e.target; if (!m || !m.classList || !m.classList.contains("modal")) return;
  m.style.pointerEvents = "none"; const u = document.elementFromPoint(e.clientX, e.clientY); m.style.pointerEvents = "";
  let s = u; while (s && s !== document.body){ const cs = getComputedStyle(s); if (/(auto|scroll)/.test(cs.overflowY) && s.scrollHeight > s.clientHeight) break; s = s.parentElement; }
  if (s && s !== document.body){ s.scrollTop += e.deltaY; e.preventDefault(); }
}, {passive:false});
