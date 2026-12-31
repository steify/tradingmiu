/* ======================================================================
   Pine Script — roda o código Pine original no app com o Pineapple Compiler (compiler/, próprio).
   Saídas suportadas nesta etapa: plot (linha, histograma, colunas, degraus), fill entre plots,
   line.new, label.new e polyline.new. request.security usa os mesmos dados de outros
   tempos gráficos do app (tfDataOf).
   ====================================================================== */
IND_TYPES.pine = {name:"Pine Script (teste)", custom:true, schema:[]};
/* timeframe do Pine ↔ intervalo do app */
const pineToApp = (tf?) => { tf = String(tf || "").toUpperCase(); const m = tf.match(/^(\d*)([SDWM]?)$/); if (!m) return tf;
  if (m[2]) return (m[1] && m[1] !== "1" ? m[1] : "") + m[2]; return m[1]; };
const appToPine = (iv?) => /^[DWM]$/.test(iv) ? iv : String(iv);
/* símbolo do Pine (às vezes chega sem a corretora: "ETHUSDT.P") → símbolo do app */
function pineSym(pane?, tk?){
  tk = String(tk || ""); const main = pane.slot.symbol;
  if (!tk || tk === main || main.endsWith(":" + tk)) return main;
  if (tk.includes(":")) return tk;
  for (const ex of [main.split(":")[0], "BINANCE", "BYBIT", "COINBASE", "OKX"]) if (feedOf(ex + ":" + tk)) return ex + ":" + tk;
  return main.split(":")[0] + ":" + tk;
}
function pineProvider(pane?, used?){
  const conv = (bars?, iv?) => bars.map((b?) => ({openTime:b.t, open:b.o, high:b.h, low:b.l, close:b.c, volume:b.v || 0, closeTime:tfNext(iv, b.t)}));
  return {
    configure(){},
    async getSymbolInfo(tk?){ const sym = pineSym(pane, tk), other = sym !== pane.slot.symbol, nm = symInfo(sym).name;
      let dec = pane.dec || 2; if (other){ const d = symData(sym, pane.slot.interval); used.push(d); try { await d.ready; dec = d.dec; } catch(e) {} }
      const mt = 1 / 10 ** dec;
      return {ticker:sym.split(":").pop(), tickerid:sym, prefix:sym.split(":")[0], root:nm, description:nm, type:"crypto", currency:"USD", basecurrency:nm,
        timezone:"Etc/UTC", session:"24x7", mintick:mt, minmove:1, pricescale:Math.round(1 / mt), pointvalue:1, volumetype:"base"}; },
    async getMarketData(tk?, tf?, limit?, s?, e?){
      const iv = pineToApp(tf), sym = pineSym(pane, tk); let bars;
      if (sym !== pane.slot.symbol){ const d = symData(sym, iv || pane.slot.interval); used.push(d); await d.ready; bars = rpBars(pane, sym, iv || pane.slot.interval, d.bars); }   // request.security de outro ativo
      else if (iv === pane.slot.interval || !iv) bars = pane.raw;
      else { const td = tfDataOf(pane, iv); await td.ready; bars = td.bars; }
      let out = conv(bars, iv || pane.slot.interval);
      /* request.security: o PineTS pede só ~30 velas antes do gráfico; médias longas (EMA de 27 dias…) precisam do histórico
         inteiro para dar o mesmo valor do TradingView — então vai tudo o que houver até o fim pedido (antes era cortado no início) */
      const main = sym === pane.slot.symbol && (iv === pane.slot.interval || !iv);
      if (s && main) out = out.filter((b?) => b.openTime >= s); if (e) out = out.filter((b?) => b.openTime <= e);
      return out;
    }
  };
}
const PINE_SKIP = /^(__|.*background color$)/;
/* converte cor do Pine (#RRGGBBAA) para o canvas/biblioteca */
const pcol = (c?) => { if (!c || typeof c !== "string") return null; if (/^#[0-9a-f]{8}$/i.test(c)){ const a = parseInt(c.slice(7), 16) / 255; return a >= .999 ? c.slice(0, 7) : alpha(c.slice(0, 7), +a.toFixed(3)); }
  /* segurança: cores de scripts (inclusive da comunidade) vão para atributos style; só passam cores de verdade */
  return /^#[0-9a-f]{3,8}$/i.test(c) || /^(rgb|hsl)a?\([\d\s.,%]+\)$/i.test(c) || /^[a-z]{3,20}$/i.test(c) ? c : null; };
/* ---------- configurações: código + entradas do script (geradas pelo próprio Pine) ---------- */
const _openIndCfg = openIndCfg;
// @ts-expect-error -- troca de propósito a função global de outra parte (o app é um script só)
openIndCfg = function(ind?, local?){ if (ind.type !== "pine") return _openIndCfg(ind, local); openPineCfg(ind, local); };
const _indTitle = indTitle;
// @ts-expect-error -- troca de propósito a função global de outra parte (o app é um script só)
indTitle = function(ind?){ return ind.type === "pine" ? (ind.params._title || "Pine") + " · " + t("teste") : _indTitle(ind); };
/* padrão do usuário para um indicador Pine ("Salvar como padrão"): pelo id do script (Meus scripts / prontos) ou pelo título */
const pineDefKey = (p?) => (p && (p.sid || p._title)) || "";
function pineDefIn(key?){ const d = key && store.pineDef && store.pineDef[key]; return d ? JSON.parse(JSON.stringify(d)) : {}; }
/* tempos do input.timeframe(): como no TradingView, por extenso no idioma do app ("" = o do gráfico) */
const PINE_TFS = ["", "1", "3", "5", "15", "30", "45", "60", "120", "180", "240", "360", "480", "720", "1D", "3D", "1W", "1M"];
const pineTfDesc = (v?) => !v ? t("Gráfico") : ivDesc(pineToApp(v));
/* dica (tooltip) do input: ícone (i) com o texto num balão enquanto o mouse estiver em cima */
function pineTip(txt?){ const b = document.createElement("span"); b.className = "ptip"; b.innerHTML = ph("info"); b.dataset.tip = txt; return b; }
document.addEventListener("pointerover", (e?) => { const b = e.target.closest && e.target.closest(".ptip,[data-hovertip]"); if (!b) return;
  let pop: any = document.querySelector(".tipbal"); if (!pop){ pop = document.createElement("div"); pop.className = "tipbal"; document.body.appendChild(pop); }
  pop.textContent = b.dataset.tip || b.dataset.hovertip || ""; pop.style.display = "block"; const an = b.dataset.tipat ? (b.closest(b.dataset.tipat) || b) : b, r = an.getBoundingClientRect(), pr = pop.getBoundingClientRect();
  pop.style.left = Math.max(6, Math.min(innerWidth - pr.width - 6, b.dataset.tipat ? r.left : r.left + r.width / 2 - pr.width / 2)) + "px"; pop.style.top = Math.max(6, r.top - pr.height - 8) + "px";
  const out = () => { pop.style.display = "none"; b.removeEventListener("pointerleave", out); }; b.addEventListener("pointerleave", out); });
/* cor do Pine "#RRGGBBAA" ⇄ cor + opacidade da paleta */
const pineColIn = (v?) => { const h = String(v || "#2962ff"); return [h.slice(0, 7), h.length >= 9 ? parseInt(h.slice(7, 9), 16) / 255 : 1]; };
const pineColOut = (c?, op?) => c.slice(0, 7) + (op == null || op >= 1 ? "" : Math.round(op * 255).toString(16).padStart(2, "0"));
/* entradas na mesma disposição do TradingView: grupos em maiúsculas, mesma linha para o mesmo inline=, caixa antes do nome,
   cor em quadradinho com a paleta dos desenhos, campos do tamanho do conteúdo e dica no (i) */
function pineForm(box?, meta?, vals?){
  const groups = [], gmap = new Map();
  meta.forEach((m?) => { const g = m.group || ""; if (!gmap.has(g)){ const x = {g, rows:[], rmap:new Map()}; gmap.set(g, x); groups.push(x); }
    const G = gmap.get(g), k = m.inline ? "i:" + m.inline : "n:" + m.id; if (!G.rmap.has(k)){ const r = {inline:!!m.inline, items:[]}; G.rmap.set(k, r); G.rows.push(r); } G.rmap.get(k).items.push(m); });
  const ctl = (m?) => {
    const cur = m.id in vals ? vals[m.id] : m.defval, ar = {"aria-label":String(m.title || m.name || "")}; let el, w;
    if (m.type === "color"){ el = CK.color(() => pineColIn(m.id in vals ? vals[m.id] : m.defval), (c?, op?) => { vals[m.id] = pineColOut(c, op); box.dispatchEvent(new Event("change")); }, true); el.classList.add("pcol"); }
    else if (m.type === "timeframe"){ const list = PINE_TFS.includes(String(cur || "")) ? PINE_TFS : [...PINE_TFS, String(cur)];
      [w, el] = ui.pair(ui.select(list.map((o?) => [o, pineTfDesc(o)] as [string, string]), {value:cur || ""})); el.onchange = () => vals[m.id] = el.value; }
    else if (m.options && m.options.length){ [w, el] = ui.pair(ui.select(m.options.map((o?) => [o, o] as [string, string]), {value:cur}));
      el.onchange = () => vals[m.id] = (m.type === "int" || m.type === "float") ? +el.value : el.value; }
    else if (m.type === "int" || m.type === "float"){ [w, el] = ui.pair(ui.input({type:"number", value:cur, cls:"pnumw", attrs:{step:m.step || (m.type === "int" ? 1 : "any"), class:"pnum", ...ar, ...(m.minval != null ? {min:m.minval} : {}), ...(m.maxval != null ? {max:m.maxval} : {})}}));
      el.onchange = () => { const v = parseFloat(el.value); if (isFinite(v)) vals[m.id] = v; }; }
    else if (m.type === "symbol"){ el = ui.node(ui.btn("", {cls:"psym"}));
      const paint = () => { const v = m.id in vals ? vals[m.id] : m.defval; el.innerHTML = ""; if (v) el.appendChild(symLabel(String(v), {size:16})); else el.textContent = t("Escolher ativo"); }; paint();
      el.onclick = () => openSearch("", {pick:(sym?) => { vals[m.id] = sym; paint(); box.dispatchEvent(new Event("change")); }}); }
    else if (m.type === "text_area"){ [w, el] = ui.pair(ui.area({value:cur == null ? "" : cur, cls:"ptxtw", attrs:{class:"ptxt", rows:3, ...ar}})); el.onchange = () => vals[m.id] = el.value; }
    else { [w, el] = ui.pair(ui.input({value:cur == null ? "" : cur, cls:"pstrw", attrs:{class:"pstr", ...ar}})); el.onchange = () => vals[m.id] = el.value; }
    return w || el; };
  /* cada subseção é uma grade de 3 colunas — caixa | nome | controles — alinhada só dentro dela (como no TradingView, mas
     por subseção): caixa de seleção sem nome fica colada no campo (ativo, tempo gráfico), nome e campo não quebram de linha */
  const chkOf = (m?, lab?) => { const [l, i] = ui.pair(ui.check(lab || "", {on:!!(m.id in vals ? vals[m.id] : m.defval), cls:"pchk"})); if (!lab) i.setAttribute("aria-label", String(m.title || m.name || "")); i.onchange = () => vals[m.id] = i.checked; return l; };
  const labOf = (m?) => m.title || m.name || "";
  groups.forEach((G?) => {
    if (G.g){ const h = document.createElement("h4"); h.className = "pgrp"; h.textContent = G.g; box.appendChild(h); }
    const grid = document.createElement("div"); grid.className = "pgbox"; box.appendChild(grid);
    let anyChk = false;
    G.rows.forEach((r?) => {
      const it = r.items.slice(), c1 = document.createElement("div"), c2 = document.createElement("div"), c3 = document.createElement("div");
      c1.className = "pc1"; c2.className = "pc2"; c3.className = "pc3"; const tips = [];
      const f = it[0];
      if (f.type === "bool"){ anyChk = true; const lab = labOf(f); it.shift(); if (f.tooltip) tips.push(f.tooltip);
        if (lab){ c1.appendChild(chkOf(f, "")); const s = document.createElement("span"); s.textContent = lab; s.className = "plab"; s.onclick = () => c1.querySelector("input").click(); c2.appendChild(s); }
        else { c1.appendChild(chkOf(f, "")); const n = it[0]; if (n && n.type !== "bool" && labOf(n)){ const s = document.createElement("span"); s.className = "plab"; s.textContent = labOf(n); c2.appendChild(s); n._noLab = true; } } }
      else if (labOf(f)){ const s = document.createElement("span"); s.className = "plab"; s.textContent = labOf(f); c2.appendChild(s); f._noLab = true; }
      it.forEach((m?) => { if (m.tooltip) tips.push(m.tooltip);
        if (m.type === "bool"){ c3.appendChild(chkOf(m, labOf(m))); return; }
        if (!m._noLab && labOf(m)){ const s = document.createElement("span"); s.className = "plab2"; s.textContent = labOf(m); c3.appendChild(s); }
        delete m._noLab; c3.appendChild(ctl(m)); });
      tips.forEach((tp?) => (c3.childNodes.length || !c2.childNodes.length ? c3 : c2).appendChild(pineTip(tp)));
      if (!c3.childNodes.length) c2.classList.add("wide");   /* só caixa e nome: o nome ocupa até o fim */
      grid.append(c1, c2); if (c3.childNodes.length) grid.appendChild(c3);
    });
    if (!anyChk) grid.classList.add("nochk");
  });
}
/* input(..., confirm = true): como no TradingView, ao adicionar o indicador abre antes uma janela só com essas entradas
   (ex.: o ativo do Correlation coefficient); Cancelar desiste de adicionar */
function pineTimePick(p?, tms?){ return new Promise((res?) => {
  closePops(); const fx = $("fxPop"); if (fx) fx.classList.remove("open");   // a janela de indicadores fecha para clicar no gráfico
  const pane = panes[P.selected] || panes.find(Boolean); if (!pane || !pane.chart) return res(false);
  p.inputs = p.inputs || {}; let k = 0, fin = false;
  const bar = document.createElement("div"); bar.className = "pick-bar";
  const paint = () => { const x = tms[k]; bar.innerHTML = ph("cursor-click") + "<span></span>" + ui.btn(t("Cancelar"), {sm:true});
    (bar.querySelector(":scope > span") as HTMLElement).textContent = t("{0}: clique no gráfico na barra {1} ({2} de {3})", p._title || "Pine", String(x.title || x.name).toLowerCase(), k + 1, tms.length);
    (bar.querySelector("button") as HTMLElement).onclick = () => end(false); };
  /* clique direto no gráfico (o subscribeClick do gráfico ignora dois cliques rápidos, tratados como clique duplo) */
  const onClick = (e?) => { if ((e.target as Element).closest(".pick-bar,.legend")) return; e.preventDefault(); e.stopPropagation();
    const B = pane.bars, ts = pane.chart.timeScale(), rc = pane.body.getBoundingClientRect(), lg = ts.coordinateToLogical(e.clientX - rc.left); if (!B.length || lg == null) return;
    const i = Math.max(0, Math.min(B.length - 1, Math.round(+lg))); p.inputs[tms[k].id] = B[i].time * 1000; k++;
    if (k >= tms.length) end(true); else paint(); };
  const esc = (e?) => { if (e.key === "Escape"){ e.stopPropagation(); end(false); } };
  function end(ok?){ if (fin) return; fin = true; pane.body.removeEventListener("click", onClick, true); bar.remove(); pane.cell.classList.remove("picking"); removeEventListener("keydown", esc, true); res(ok); }
  paint(); pane.cell.appendChild(bar); pane.cell.classList.add("picking"); pane.body.addEventListener("click", onClick, true); addEventListener("keydown", esc, true);
}); }
async function pineConfirmAdd(ind?, done?){
  const p = ind.params; let meta = [];
  try { meta = (await pineInputsMeta(p.src)).filter((m?) => m.confirm); } catch(e) {}
  if (!meta.length) return done(true);
  /* 0.50.2: entradas de horário com confirm (ex.: Fixed Range Volume Profile) se escolhem clicando no gráfico,
     como no TradingView: primeiro o início, depois o fim; Esc ou Cancelar desistem */
  const tms = meta.filter((x?) => x.type === "time");
  if (tms.length){ const rest = meta.filter((x?) => x.type !== "time");
    const ok = await pineTimePick(p, tms); if (!ok) return done(false);
    if (!rest.length) return done(true); meta = rest; }
  closePops(); const dlg = $("indDlg"), m = $("indModal"), vals = Object.assign({}, p.inputs || {});
  dlg.innerHTML = '<h3>' + escH(p._title || "Pine") + '</h3><p class="pnote">' + t("Confirme as entradas para adicionar o indicador") + '</p><div class="pin"></div>' +
    '<div class="btns">' + ui.btn(t("Cancelar"), {kind:"quiet", cls:"cc"}) + ui.btn(t("Aplicar"), {kind:"main", cls:"ok"}) + "</div>";
  pineForm(dlg.querySelector(".pin"), meta, vals);
  let fin = false; const end = (ok?) => { if (fin) return; fin = true; m.classList.remove("open"); if (ok) p.inputs = Object.assign(p.inputs || {}, vals); done(ok); };
  dlg.querySelector(".cc").onclick = () => end(false); dlg.querySelector(".ok").onclick = () => end(true);
  new MutationObserver((ms?, ob?) => { if (!m.classList.contains("open")){ ob.disconnect(); end(false); } }).observe(m, {attributes:true, attributeFilter:["class"]});
  m.classList.add("open"); floatDlg(m, dlg);
}
/* aba Estilo do indicador Pine (como no TradingView): plots, linhas fixas, preenchimentos, fundo e valores de saída/entrada */
function pineStyleForm(box?, ind?, onCh?){
  if (!box) return; const p = ind.params; let cat: any = null;
  for (const pn of panes){ const c = pn && (pn.custom || []).find((c?) => c.ind === ind && !c.dead); if (c && c.styleCat){ cat = c.styleCat; break; } }
  box.innerHTML = ""; if (!cat){ box.innerHTML = '<p class="pnote">' + escH(t("O indicador ainda está carregando.")) + "</p>"; return; }
  const S = () => (p.style || (p.style = {})), grp = (k?) => (S()[k] || (S()[k] = {}));
  const h = (txt?) => { const x = document.createElement("h4"); x.className = "pst-h"; x.textContent = txt; box.appendChild(x); };
  const sel = (opts?, val?, fn?) => { const [w, e] = ui.pair(ui.select(opts.map(([v, l]) => [v, t(l)]), {value:String(val)})); e.onchange = () => { fn(e.value); onCh(); }; return w; };
  const DASH = [["solid", "Contínua"], ["dashed", "Tracejada"], ["dotted", "Pontilhada"]], dashOf = (x?) => /dot/.test(x || "") ? "dotted" : /dash/.test(x || "") ? "dashed" : "solid";
  const row = (title?, on?, setOn?, extra?) => { const r = document.createElement("div"); r.className = "pst-r"; const [l, cb] = ui.pair(ui.check(title, {on}));
    cb.onchange = () => { setOn(cb.checked); onCh(); }; r.appendChild(l); (extra || []).forEach((e?) => r.appendChild(e)); box.appendChild(r); };
  const colBtn = (get?, set?) => CK.color(() => colParse(get()), (c?, op?) => { set(withOp(c, op == null ? 1 : op)); onCh(); }, true);
  if (cat.plots.length){ h(t("Plots"));
    cat.plots.forEach((x?) => { const o = () => grp("plots")[x.k] || {}, put = (kv?) => { grp("plots")[x.k] = Object.assign({}, o(), kv); };
      row(x.title, !o().hide, (v?) => put({hide:!v}), [colBtn(() => o().color || x.color, (c?) => put({color:c})),
        sel([["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]], o().width || x.width, (v?) => put({width:+v})), sel(DASH, dashOf(o().dash || x.dash), (v?) => put({dash:v}))]); }); }
  if (cat.hlines.length){ h(t("Linhas fixas"));
    cat.hlines.forEach((x?) => { const o = () => grp("hlines")[x.k] || {}, put = (kv?) => { grp("hlines")[x.k] = Object.assign({}, o(), kv); };
      const [nw, num] = ui.pair(ui.input({type:"number", value:isFinite(o().price) ? o().price : x.price, cls:"pnumw", attrs:{step:"any", class:"pnum"}})); num.onchange = () => { const v = parseFloat(num.value); if (isFinite(v)){ put({price:v}); onCh(); } };
      row(x.title, !o().hide, (v?) => put({hide:!v}), [colBtn(() => o().color || x.color, (c?) => put({color:c})), sel(DASH, dashOf(o().dash || x.dash), (v?) => put({dash:v})), nw]); }); }
  if (cat.fills.length){ h(t("Preenchimentos"));
    cat.fills.forEach((x?) => { const o = () => grp("fills")[x.k] || {}, put = (kv?) => { grp("fills")[x.k] = Object.assign({}, o(), kv); };
      row(x.title, !o().hide, (v?) => put({hide:!v}), [colBtn(() => o().color || x.color, (c?) => put({color:c}))]); }); }
  if (cat.bg){ h(t("Fundo")); row(t("Fundo"), !S().bgHide, (v?) => { S().bgHide = !v; }, [colBtn(() => S().bgColor || "rgba(41,98,255,0.12)", (c?) => { S().bgColor = c; })]); }
  h(t("Valores de saída"));
  { const f = document.createElement("div"); f.className = "f"; const sp = document.createElement("span"); sp.textContent = t("Precisão");
    f.append(sp, sel([["auto", "Padrão"], ["0", "Inteiro"], ["1", "1 casa decimal"], ["2", "2 casas decimais"], ["3", "3 casas decimais"], ["4", "4 casas decimais"], ["5", "5 casas decimais"], ["6", "6 casas decimais"], ["7", "7 casas decimais"], ["8", "8 casas decimais"]],
      S().prec == null ? "auto" : S().prec, (v?) => { if (v === "auto") delete S().prec; else S().prec = +v; })); box.appendChild(f); }
  const lk = lookOf(P.selected);
  row(t("Rótulos na escala de preço"), S().scaleLbl != null ? !!S().scaleLbl : true, (v?) => { S().scaleLbl = v; });
  row(t("Valores na linha de status"), S().statusVals !== false, (v?) => { S().statusVals = v; });
  h(t("Valores de entrada"));
  row(t("Entradas na linha de status"), S().statusInputs != null ? !!S().statusInputs : !!lk.legendInputs, (v?) => { S().statusInputs = v; });
}
async function openPineCfg(ind?, local?, tab0?){
  closePops(); const at = indAt(ind), ap = () => indApply(ind, at, local);
  const p = ind.params, dlg = $("indDlg"); p.inputs = p.inputs || {};
  /* 0.53.0: abas como no TradingView — Entradas, Estilo (0.53.1: em todos os indicadores) e, nas estratégias,
     Propriedades. A aba Código saiu: o código se vê pelo botão do editor Pine (a área de texto fica escondida, só para o Ok gravar). */
  dlg.innerHTML = '<h3>' + escH(p._title || t("Pine Script (teste)")) + '</h3>' +
    '<div class="dtabs"><button class="dt on" data-t="v">' + t("Entradas") + '</button><button class="dt" data-t="s" hidden>' + t("Estilo") + '</button>' + (/^\s*strategy\s*\(/m.test(p.src || "") ? '<button class="dt" data-t="p">' + t("Propriedades") + "</button>" : "") + "</div>" +
    '<div class="dpage" data-p="v"><div class="pin"></div></div><div class="dpage" data-p="s" hidden><div class="pstyle"></div></div><div class="dpage" data-p="p" hidden><div class="pprops"></div></div>' +
    '<div class="dpage" data-p="c" hidden><p class="pnote">' + t("Cole o código Pine v5/v6. Roda no app com o Pineapple Compiler.") + '</p>' +
    '<div class="pex">' + Object.keys(PINE_EX).map((k?) => '<button data-ex="' + k + '">' + k + "</button>").join("") + "</div>" +
    '<textarea class="pcode" spellcheck="false" placeholder="//@version=6\nindicator(&quot;Meu indicador&quot;, overlay=true)\nplot(ta.ema(close, 21))"></textarea></div>' +
    '<div class="btns">' + ui.btn(t("Padrões"), {tail:"caret-down", cls:"pdef"}) + '<span style="flex:1"></span>' + ui.btn(t("Cancelar"), {kind:"quiet", cls:"cc"}) + ui.btn(t("Ok"), {kind:"main", cls:"ok"}) + "</div>";
  const tab = (k?) => { dlg.querySelectorAll(".dt").forEach((b?) => b.classList.toggle("on", b.dataset.t === k)); dlg.querySelectorAll(".dpage").forEach((x?) => x.hidden = x.dataset.p !== k); };
  dlg.querySelectorAll(".dt").forEach((b?) => b.onclick = () => tab(b.dataset.t));
  if (!(p.src || "").trim()) tab("c");
  /* estratégia: aba Propriedades (capital, ordem, comissão…); muda e roda de novo na hora, Cancelar volta */
  const origProps = JSON.stringify(p.props || {}); let liveP = 0;
  const pbox = dlg.querySelector(".pprops"); if (pbox) stPropsForm(pbox, p, () => { clearTimeout(liveP); liveP = setTimeout(() => ap(), 350); });
  if (tab0 === "props" && pbox) tab("p");
  const ta = dlg.querySelector(".pcode"), box = dlg.querySelector(".pin"); ta.value = p.src || "";
  let vals = Object.assign({}, p.inputs), srcAt = ta.value;
  const form = async () => {
    box.innerHTML = '<p class="pnote">' + t("Lendo as entradas do script…") + "</p>";
    let meta = [];
    try { meta = await pineInputsMeta(ta.value); }
    catch(e){ box.innerHTML = '<p class="pnote err">' + ph("warning") + " " + escH(String(e.message || e).slice(0, 200)) + "</p>"; return; }
    box.innerHTML = ""; pineForm(box, meta, vals);
    if (!meta.length) box.innerHTML = '<p class="pnote">' + t("O script não tem entradas.") + "</p>";
    /* texto das entradas para a linha de status ("Entradas na linha de status" do Estilo / da linha de status do gráfico) */
    p._inTxt = meta.filter((m?) => m.type !== "bool" && m.type !== "color" && m.type !== "text_area" && m.display !== "none").slice(0, 8)
      .map((m?) => { const v = m.id in vals ? vals[m.id] : m.defval; return typeof v === "string" && /^[A-Z_]+:/.test(v) ? symInfo(v).name : v; }).filter((v?) => v !== "" && v != null).join(" ");
    /* aba Estilo em todos os indicadores, como no TradingView */
    const sb: any = dlg.querySelector('.dt[data-t="s"]'); if (sb){ sb.hidden = false; pineStyleForm(dlg.querySelector(".pstyle"), ind, () => liveS()); }
  };
  let ls = 0; const liveS = () => { clearTimeout(ls); ls = setTimeout(() => { if (!done) ap(); }, 250); };
  dlg.querySelectorAll(".pex button").forEach((b?) => b.onclick = () => { ta.value = PINE_EX[b.dataset.ex]; vals = {}; srcAt = ta.value; form(); tab("v"); });
  let tm = 0; ta.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(() => { if (ta.value !== srcAt){ srcAt = ta.value; vals = {}; form(); } }, 700); });
  const m = $("indModal"); m.classList.add("open");
  /* prévia ao vivo (como nos desenhos): cada mudança nos valores já roda no gráfico; Cancelar volta ao que era */
  const orig = {src:ta.value, inputs:JSON.stringify(p.inputs || {}), style:JSON.stringify(p.style || null)}; let done = false, lt = 0;
  const live = () => { clearTimeout(lt); lt = setTimeout(() => { if (done || ta.value !== orig.src) return; p.inputs = JSON.parse(JSON.stringify(vals)); ap(); }, 350); };
  box.addEventListener("change", live);
  const revert = () => { if (done) return; done = true; clearTimeout(lt); let ch = false; if (JSON.stringify(p.inputs || {}) !== orig.inputs){ p.inputs = JSON.parse(orig.inputs); ch = true; }
    if (JSON.stringify(p.props || {}) !== origProps){ p.props = JSON.parse(origProps); if (!Object.keys(p.props).length) delete p.props; ch = true; }
    if (JSON.stringify(p.style || null) !== orig.style){ const o0 = JSON.parse(orig.style); if (o0) p.style = o0; else delete p.style; ch = true; } if (ch) ap(); };
  new MutationObserver((ms?, ob?) => { if (!m.classList.contains("open")){ ob.disconnect(); commit(); } }).observe(m, {attributes:true, attributeFilter:["class"]});
  /* Ok, ×, Esc e clique fora gravam; só Cancelar descarta */
  function commit(){ if (done) return; done = true; clearTimeout(lt); const ae: any = document.activeElement; if (ae && dlg.contains(ae) && ae.onchange) try { ae.onchange(); } catch(e) {}
    p.src = ta.value; p.inputs = vals; p._title = (ta.value.match(/(?:indicator|strategy)\s*\(\s*(?:title\s*=\s*)?['"]([^'"]+)/) || [])[1] || "Pine"; ap(); }
  dlg.querySelector(".cc").onclick = () => { revert(); m.classList.remove("open"); };
  floatDlg(m, dlg);
  /* "Padrões" (como no TradingView): voltar às entradas do script ou guardar as atuais como padrão deste indicador
     (vale para as próximas vezes que ele for adicionado; fica na conta) */
  /* + presets com nome (como os modelos dos desenhos): "Salvar configuração como…" e a lista salva, com lixeira; ficam na conta */
  dlg.querySelector(".pdef").onclick = (e?) => { const k = pineDefKey(p), L = (store.pineTpl && store.pineTpl[k]) || [];
    const items: any[] = [[t("Salvar configuração como…"), async () => { const n = await ask(t("Nome da configuração"), ""); if (!n) return;
        const all = store.pineTpl || (store.pineTpl = {}), list = all[k] || (all[k] = []), j = list.findIndex((x?) => x.name === n), it: any = {name:n, v:JSON.parse(JSON.stringify(vals))};
        if (p.props) it.pp = JSON.parse(JSON.stringify(p.props)); if (p.style) it.st = JSON.parse(JSON.stringify(p.style));
        if (j >= 0) list[j] = it; else list.push(it); save(); toast(t("Configuração \"{0}\" salva", n)); }]];
    if (L.length){ items.push("-"); L.forEach((x?, i?) => items.push([x.name, () => { vals = JSON.parse(JSON.stringify(x.v || {}));
        if (x.pp){ p.props = JSON.parse(JSON.stringify(x.pp)); const pb = dlg.querySelector(".pprops"); if (pb) stPropsForm(pb, p, () => ap()); }
        if (x.st) p.style = JSON.parse(JSON.stringify(x.st)); else delete p.style;
        form().then(live); },
      {html:'<span class="tpln">' + escH(x.name) + '</span><span class="mtrp" data-k="' + escH(k) + '" data-i="' + i + '" title="' + t("Remover configuração") + '">' + ph("trash") + "</span>"}])); items.push("-"); }
    menuAt(e.currentTarget, items.concat([
    [t("Redefinir configurações"), () => { vals = {}; delete p.style; if (p.props){ delete p.props; const pb = dlg.querySelector(".pprops"); if (pb) stPropsForm(pb, p, () => ap()); ap(); } form().then(live); }],
    [t("Salvar como padrão"), () => { const all = store.pineDef || (store.pineDef = {}); all[pineDefKey(p)] = JSON.parse(JSON.stringify(vals));
      if (p.props){ (store.pineDefP || (store.pineDefP = {}))[pineDefKey(p)] = JSON.parse(JSON.stringify(p.props)); }
      if (p.style) (store.pineDefS || (store.pineDefS = {}))[pineDefKey(p)] = JSON.parse(JSON.stringify(p.style)); else if (store.pineDefS) delete store.pineDefS[pineDefKey(p)]; save(); toast(t("Configuração salva como padrão deste indicador")); }]])); };
  if (!(openPineCfg as any)._tr){ (openPineCfg as any)._tr = 1; $("ctx").addEventListener("click", (ev?) => { const x = ev.target.closest(".mtrp"); if (!x) return; ev.stopPropagation(); ev.preventDefault();
    const list = store.pineTpl && store.pineTpl[x.dataset.k]; if (list){ list.splice(+x.dataset.i, 1); save(); } const bt = x.closest("button"); if (bt) bt.remove(); }, true); }
  dlg.querySelector(".ok").onclick = () => { commit(); m.classList.remove("open"); };
  if (ta.value.trim()) form(); else box.innerHTML = "";
}
