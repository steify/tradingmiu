/* ======================================================================
   Barra superior
   ====================================================================== */
/* tempos gráficos: lista completa por grupo, favoritos (estrela) na barra e intervalos personalizados */
const IV_GROUPS = [["Segundos", ["1S","5S","10S","15S","30S","45S"]], ["Minutos", ["1","2","3","5","10","15","30","45"]],
  ["Horas", ["60","120","180","240","360","480","720"]], ["Dias", ["D","2D","3D","W","M"]]];
const IV_BASE = IV_GROUPS.flatMap((g?) => g[1]);
const ivSecM = (k?) => k === "M" ? 2592000 : ivSec(k);
function ivFavs(){
  if (!Array.isArray(store.ivFav)) store.ivFav = IV_QUICK.slice();
  if (!Array.isArray(store.ivCustom)) store.ivCustom = [];
  return store.ivFav.filter((k?) => isFinite(ivSecM(k))).sort((a?, b?) => ivSecM(a) - ivSecM(b));
}
function toggleIvFav(k?){ ivFavs(); const i = store.ivFav.indexOf(k); if (i >= 0) store.ivFav.splice(i, 1); else store.ivFav.push(k); save(); }
function setIntervalSel(v?){
  ivFavs(); if (v && !IV_BASE.includes(v) && !store.ivCustom.includes(v)){ store.ivCustom.push(v); save(); }
  const idx = targets("interval"); idx.forEach((i?) => P.slots[i].interval = v); remount(idx);
}
/* grupos com os personalizados incluídos; segundos só quando a fonte do gráfico tem */
function ivGroupsFull(){
  const src = chartSource(cur().symbol), okSec = !src || !!planIv(src.src, "1S");
  const g: any[] = IV_GROUPS.map(([n, l]) => [n, l.slice()]);
  ivFavs(); store.ivCustom.forEach((k?) => { const s = ivSecM(k); if (!isFinite(s)) return; const gg: any = g[s < 60 ? 0 : s < 3600 ? 1 : s < 86400 ? 2 : 3][1]; if (!gg.includes(k)) gg.push(k); });
  g.forEach((x?) => x[1].sort((a?, b?) => ivSecM(a) - ivSecM(b)));
  return okSec ? g : g.slice(1);
}
const STAR_SVG = ph("star");
function buildTfPop(){
  const pop = $("tfPop"); pop.innerHTML = ""; const curIv = cur().interval, fav = new Set(ivFavs());
  const add = document.createElement("button"); add.className = "tfadd"; add.innerHTML = ph("plus") + " " + t("Adicionar intervalo personalizado…");
  add.onclick = () => { closePops(); openIv(""); }; pop.appendChild(add);
  store.tfClosed = store.tfClosed || {};
  ivGroupsFull().forEach(([n, l]: any) => {
    const h = document.createElement("div"); h.className = "tfg" + (store.tfClosed[n] ? " closed" : ""); h.innerHTML = "<span></span><span class=car>" + ph("caret-up") + "</span>"; h.firstChild.textContent = t(n);
    h.onclick = () => { store.tfClosed[n] = !store.tfClosed[n]; save(); h.classList.toggle("closed"); };
    const box = document.createElement("div"); box.className = "tfl";
    l.forEach((k?) => {
      const it = document.createElement("div"); it.className = "tfi" + (k === curIv ? " active" : "");
      const lb = document.createElement("span"); lb.textContent = ivDesc(k);
      const st = document.createElement("button"); st.className = "st" + (fav.has(k) ? " on" : ""); st.innerHTML = STAR_SVG; st.title = t("Favoritos na barra");
      st.onclick = (e?) => { e.stopPropagation(); toggleIvFav(k); st.classList.toggle("on"); buildTfs(); markTfs(); };
      it.onclick = () => { closePops(); setIntervalSel(k); };
      it.append(lb, st); box.appendChild(it);
    });
    pop.append(h, box);
  });
}
$("tfMore").addEventListener("click", () => { const was = $("tfPop").classList.contains("open"); closePops(); if (!was){ buildTfPop(); $("tfPop").classList.add("open"); } });
function markTfs(){ $("tfs").querySelectorAll("button").forEach((b?) => b.classList.toggle("active", b.dataset.v === cur().interval)); }
function buildTfs(){
  const box = $("tfs"); box.innerHTML = "";
  const list = ivFavs(); if (!list.includes(cur().interval)) list.push(cur().interval);
  list.forEach((v?) => {
    const b = document.createElement("button"); b.className = "ghost"; b.textContent = ivLabel(v); b.dataset.v = v; b.title = ivDesc(v);
    b.addEventListener("click", () => setIntervalSel(v)); box.appendChild(b);
  });
}
(function buildStyles(){
  const pop = $("stylePop");
  STYLES.forEach((x?) => {
    if (!x){ const sp = document.createElement("div"); sp.className = "psep"; pop.appendChild(sp); return; }
    const b = document.createElement("button"); b.className = "item stl"; b.dataset.v = x[0]; b.innerHTML = styleIcon(x[0]) + "<span></span>"; b.querySelector("span").textContent = x[1];
    b.addEventListener("click", () => { closePops(); const idx = targets("style"); idx.forEach((i?) => P.slots[i].style = x[0]); remount(idx); });
    pop.appendChild(b);
  });
})();
$("styleBtn").addEventListener("click", () => togglePop("stylePop"));
function togglePop(id?){
  const p = $(id), was = p.classList.contains("open"); closePops();
  if (!was){ p.classList.add("open"); if (id === "fxPop") buildFx(); if (id === "layPop") buildLayouts(); if (id === "profPop") buildProfiles(); }
}
function closePops(){ document.querySelectorAll(".pop.open").forEach((p?) => p.classList.remove("open")); }
document.addEventListener("mousedown", (e?) => { if (!e.target.closest(".anchor,.pop,#mBar") && !e.target.closest("#ctx")) closePops(); });
$("fxBtn").addEventListener("click", () => togglePop("fxPop"));
$("layBtn").addEventListener("click", () => togglePop("layPop"));
$("profBtn").addEventListener("click", () => togglePop("profPop"));
$("colBtn").addEventListener("click", () => togglePop("colPop"));
$("alertBtn").addEventListener("click", () => { const pn = panes[P.selected]; const last = pn && pn.bars.length ? pn.bars[pn.bars.length - 1].close : ""; openAlertDlg({symbol:cur().symbol, price:last ? +last.toFixed(pn.dec) : ""}); });
function syncTop(){
  const s = cur();
  $("curSym").innerHTML = ""; $("curSym").appendChild(symLabel(s.symbol, {size:18})); paintAltSrc(P.selected);
  buildTfs();
  $("tfs").querySelectorAll("button").forEach((b?) => b.classList.toggle("active", b.dataset.v === s.interval));
  $("styleBtn").innerHTML = styleIcon(s.style); $("styleBtn").title = t("Tipo de gráfico: {0}", t((STYLES.find((x?) => x && x[0] === s.style) || [, "Velas"])[1]));
  document.querySelectorAll("#stylePop .stl").forEach((b?: any) => b.classList.toggle("active", b.dataset.v === s.style));
  const n = (s.inds || []).length;
  $("fxBtn").textContent = "ƒx " + t("Indicadores") + (n ? " (" + n + ")" : ""); 
  $("profName").textContent = profileName;
  const mg = $("tMag"); if (mg) mg.classList.toggle("active", magnetSet());
  document.querySelectorAll("[data-sync]").forEach((cb?: any) => cb.checked = !!P.sync[cb.dataset.sync]);
  document.querySelectorAll("#wl li.row").forEach((li?: any) => li.classList.toggle("cur", li.dataset.sym === s.symbol));
}
document.querySelectorAll("[data-sync]").forEach((cb?: any) => cb.addEventListener("change", () => { P.sync[cb.dataset.sync] = cb.checked; if (!P.sync.crosshair) panes.forEach((p?) => p && p.chart.clearCrosshairPosition()); save(); }));

function buildFx(){
  const pop = $("fxPop"); pop.innerHTML = "";
  const h = document.createElement("h4"); h.textContent = P.sync.studies ? "Indicadores (todos os gráficos)" : "Indicadores do gráfico ativo"; pop.appendChild(h);
  const list = cur().inds;
  if (!list.length){ const n = document.createElement("div"); n.className = "note"; n.textContent = "Nenhum indicador neste gráfico."; pop.appendChild(n); }
  list.forEach((ind?, k?) => {
    fixInd(ind);
    const T = IND_TYPES[ind.type], row = document.createElement("div"); row.className = "ind-row";
    const nm: any = document.createElement("b"); nm.className = "grow"; nm.textContent = indTitle(ind); nm.style.cursor = "pointer"; nm.title = "Configurações";
    nm.addEventListener("click", () => openIndCfg(ind));
    if (ind.hidden) nm.style.opacity = .45;
    const eye = document.createElement("button"); eye.innerHTML = ph(ind.hidden ? "eye-slash" : "eye"); eye.title = ind.hidden ? "Mostrar" : "Ocultar"; eye.setAttribute("aria-label", eye.title);
    eye.addEventListener("click", () => { ind.hidden = !ind.hidden; applyInds(); buildFx(); });
    const cfg = document.createElement("button"); cfg.innerHTML = ph("gear"); cfg.title = "Configurações"; cfg.setAttribute("aria-label", cfg.title); cfg.addEventListener("click", () => openIndCfg(ind));
    const x = document.createElement("button"); x.innerHTML = ph("x"); x.title = "Remover"; x.setAttribute("aria-label", x.title); x.addEventListener("click", () => { list.splice(k, 1); applyInds(); buildFx(); });
    row.append(nm, eye, cfg, x);
    pop.appendChild(row);
  });
  const add = (title?, keys?) => {
    const h2 = document.createElement("h4"); h2.style.marginTop = "10px"; h2.textContent = title; pop.appendChild(h2);
    const g = document.createElement("div"); g.className = "add-grid";
    keys.forEach((k?) => { const T = IND_TYPES[k], b = document.createElement("button"); b.textContent = "+ " + T.name;
      b.addEventListener("click", () => { list.push({type:k, params:userDefParams(k), hidden:false}); applyInds(); buildFx(); if (k === "pine") openIndCfg(list[list.length - 1]); }); g.appendChild(b); });
    pop.appendChild(g);
  };
  add("Meus indicadores (Pine)", Object.keys(IND_TYPES).filter((k?) => IND_TYPES[k].custom));
  add("Indicadores padrão", Object.keys(IND_TYPES).filter((k?) => !IND_TYPES[k].custom));
  const row = document.createElement("div"); row.className = "row";
  const allCol = allIdx().every((i?) => P.slots[i].legCol), cb = document.createElement("button");
  cb.textContent = allCol ? "Expandir em todos" : "Recolher em todos"; cb.title = allCol ? "Expandir a lista de indicadores em todos os gráficos" : "Recolher a lista de indicadores em todos os gráficos";
  cb.addEventListener("click", () => { setLegendAll(!allCol); closePops(); });
  const all = document.createElement("button"); all.textContent = "Copiar para todos os gráficos";
  all.addEventListener("click", () => { const src = JSON.stringify(cur().inds); allIdx().forEach((i?) => P.slots[i].inds = JSON.parse(src)); closePops(); remount(allIdx()); });
  row.append(cb, all); pop.appendChild(row);
}
/* janela de configurações de um indicador (gerada a partir do esquema) */
/* janela de configurações do indicador: livre (arrasta pelo título), com fundo de vidro fosco e botão de fechar */
function floatDlg(m?, dlg?){
  m.classList.add("glassm"); dlg.classList.add("glass"); dlg.style.transform = "";
  const own = dlg.querySelector(":scope > .layhd, :scope > .rd-head");   /* 0.46.4: painéis com cabeçalho próprio (Sobre, Novidades, TP/SL…) não ganham 2º X nem 2ª rolagem */   /* janela com cabeçalho próprio (escolha de layout): só vidro + arrastar */
  const h = own || dlg.querySelector("h3"); if (!h) return;
  const fa: any = document.activeElement;
  /* conteúdo entre o título e os botões numa área que rola */
  if (!own && !dlg.querySelector(":scope > .dbody, :scope > .dpage, :scope > .dtabs")){
    const body = document.createElement("div"); body.className = "dbody";
    [...dlg.children].filter((c?) => c !== h && !c.classList.contains("btns")).forEach((c?) => body.appendChild(c));
    dlg.insertBefore(body, dlg.querySelector(":scope > .btns"));
  }
  if (fa && fa !== document.activeElement && dlg.contains(fa)) fa.focus();   // mover o conteúdo não pode tirar o foco (Esc, digitação)
  if (!own && !h.querySelector(".dx")){ const x = document.createElement("span"); x.className = "dx"; x.innerHTML = ph("x"); x.title = t("Fechar"); x.onclick = () => m.classList.remove("open"); h.appendChild(x); }
  /* 0.53.0: "Fixar à direita" na janela do indicador, como no TradingView — vira um painel ao lado do gráfico
     (o gráfico encolhe e continua usável); a escolha fica gravada para as próximas vezes */
  if (m.id === "indModal" && !matchMedia("(pointer:coarse)").matches){ let pin = h.querySelector(".dpin");
    if (!pin){ pin = document.createElement("span"); pin.className = "dpin"; h.insertBefore(pin, h.querySelector(".dx")); pin.onclick = (e?) => { e.stopPropagation(); store.indDock = !store.indDock; save(); indDockSync(m, dlg); }; }
    indDockSync(m, dlg); }
  if (matchMedia("(pointer:coarse)").matches) return;   /* no celular a janela fica fixa */
  let ox = 0, oy = 0;
  h.onpointerdown = (e?) => {
    if (e.button !== 0 || e.target.closest(".dx, .lx, .dpin, input, button, select, textarea") || m.classList.contains("dock")) return;
    const m0 = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(dlg.style.transform) || [0, 0, 0]; ox = +m0[1]; oy = +m0[2];
    const x0 = e.clientX, y0 = e.clientY, r = dlg.getBoundingClientRect(); h.setPointerCapture(e.pointerId); dlg.classList.add("moving");
    h.onpointermove = (ev?) => {
      const dx = Math.max(-r.left, Math.min(innerWidth - r.right, ev.clientX - x0)), dy = Math.max(-r.top, Math.min(innerHeight - 40 - r.top, ev.clientY - y0));
      dlg.style.transform = "translate(" + (ox + dx) + "px," + (oy + dy) + "px)";
    };
    h.onpointerup = h.onpointercancel = () => { h.onpointermove = null; dlg.classList.remove("moving"); };
  };
}
function indDockSync(m?, dlg?){
  const on = !!store.indDock && m.classList.contains("open"), pin = dlg.querySelector(".dpin");
  if (pin){ pin.innerHTML = ph(store.indDock ? "push-pin-slash" : "push-pin"); pin.title = store.indDock ? t("Soltar da direita") : t("Fixar à direita"); }
  m.classList.toggle("dock", !!store.indDock); document.body.classList.toggle("inddock", on);
  if (store.indDock){ dlg.style.transform = ""; const g = $("gridWrap"); requestAnimationFrame(() => { const r = g.getBoundingClientRect(), c = g.parentElement.getBoundingClientRect();
    m.style.setProperty("--dkT", r.top + "px"); m.style.setProperty("--dkB", Math.max(0, innerHeight - r.bottom) + "px"); m.style.setProperty("--dkR", Math.max(0, innerWidth - c.right) + "px"); }); }
  /* ao fechar a janela, o gráfico volta a ocupar o espaço */
  if (!(m as any)._dkObs){ (m as any)._dkObs = new MutationObserver(() => { if (!m.classList.contains("open")) document.body.classList.remove("inddock"); else if (store.indDock) document.body.classList.add("inddock"); });
    (m as any)._dkObs.observe(m, {attributes:true, attributeFilter:["class"]}); }
  setTimeout(() => { try { window.dispatchEvent(new Event("resize")); } catch(e) {} }, 30);
}
/* TODAS as janelas (.modal) ganham o mesmo visual de vidro fosco e podem ser arrastadas pelo título, como a dos indicadores.
   Janela sem título ganha uma faixa de arrastar com o nome de data-title (ou só o ×). No celular continuam como folha de baixo. */
const DLG_TITLES = {askModal:"", srchModal:"Buscar ativo", ivModal:"Mudar intervalo", cfmModal:""};
function glassify(m?){
  if (matchMedia("(pointer:coarse)").matches) return;
  const dlg = m.querySelector(":scope > .dlg"); if (!dlg || dlg.classList.contains("noglass")) return;
  if (!dlg.querySelector(":scope > h3, :scope > .layhd, :scope > .rd-head")){ const h = document.createElement("h3"); h.className = "dgrip"; h.textContent = t(m.dataset.title || DLG_TITLES[m.id] || ""); dlg.insertBefore(h, dlg.firstChild); }
  floatDlg(m, dlg);
  /* o topo da janela fica onde abriu: ao trocar de aba (conteúdo maior/menor) só a parte de baixo se ajusta */
  if (!m.classList.contains("top")){ dlg.style.alignSelf = ""; dlg.style.marginTop = ""; const r = dlg.getBoundingClientRect(); if (r.height){ const mt = Math.max(8, Math.min(r.top, innerHeight * .22, innerHeight - Math.min(r.height, innerHeight - 16) - 8)); dlg.style.alignSelf = "flex-start"; dlg.style.marginTop = mt + "px"; dlg.style.maxHeight = "calc(100vh - " + (mt + 8) + "px)"; } }
}
(function(){
  const seen = new WeakSet();
  const watch = (m?) => { if (seen.has(m)) return; seen.add(m);
    let wasOpen = false;
    new MutationObserver(() => { const o = m.classList.contains("open"); if (o && !wasOpen) try { glassify(m); } catch(err) { console.warn(err); } wasOpen = o; }).observe(m, {attributes:true, attributeFilter:["class"]});
    if (m.classList.contains("open")) glassify(m); };
  const scan = (root?) => { if (root.classList && root.classList.contains("modal")) watch(root); if (root.querySelectorAll) root.querySelectorAll(".modal").forEach(watch); };
  const start = () => { scan(document.body); new MutationObserver((ms?) => ms.forEach((r?) => r.addedNodes.forEach(scan))).observe(document.body, {childList:true}); };
  if (document.body) start(); else addEventListener("DOMContentLoaded", start);
})();
/* a janela de configurações guarda em qual gráfico (e posição) o indicador estava: se o gráfico selecionado mudar ou a
   lista for recriada (sincronia, outro gráfico), o Ok ainda grava no indicador certo — antes só valia no 2º Ok */
function indAt(ind?){ const si = P.slots.findIndex((s?) => (s.inds || []).includes(ind)); return {si, ii:si >= 0 ? P.slots[si].inds.indexOf(ind) : -1}; }
function indApply(ind?, at?, local?){
  if (at && at.si >= 0 && P.slots[at.si]){ const L = P.slots[at.si].inds || (P.slots[at.si].inds = []);
    if (!L.includes(ind)){ if (L[at.ii] && L[at.ii].type === ind.type) L[at.ii] = ind; }
    applyInds(local, at.si); }
  else applyInds(local);
}
function openIndCfg(ind?, local?){
  closePops(); const at = indAt(ind);
  const T = IND_TYPES[ind.type], dlg = $("indDlg"); dlg.innerHTML = "";
  const h = document.createElement("h3"); h.textContent = T.name; dlg.appendChild(h);
  const body = document.createElement("div"); body.className = "dbody"; dlg.appendChild(body);
  const inputs: any = {}; let group = null;
  T.schema.forEach(([k, label, type, def, grp, opts]) => {
    if (type === "hidden") return;
    if (grp && grp !== group){ group = grp; body.appendChild(ui.node(ui.sec(grp))); }
    const v = ind.params[k];
    if (type === "bool"){ const [l, cb] = ui.pair(ui.check(label, {on:!!v})); body.appendChild(l); inputs[k] = () => cb.checked; return; }
    let w: HTMLElement, el: any;
    if (type === "color"){ el = w = Object.assign(document.createElement("input"), {type:"color", value:v}); inputs[k] = () => el.value;
      const f = document.createElement("div"); f.className = "u-f row"; const sp = document.createElement("span"); sp.className = "u-lab"; sp.textContent = label; f.append(sp, el); body.appendChild(f); return; }
    const html = type === "tf" ? ui.select(TF_OPTS.map((o?) => [o, ivLabel(o)] as [string, string]), {value:v}) : type === "sel" ? ui.select(opts.map(([val, lab]) => [val, t(lab)]), {value:v == null ? def : v})
      : type === "text" ? ui.input({value:v}) : ui.input({type:"number", value:v, attrs:{step:type === "float" ? "0.1" : "1"}});
    [w, el] = ui.pair(ui.field(label, html, {row:true})); if (type === "tf" || type === "sel" || type === "text") inputs[k] = () => el.value;
    else { inputs[k] = () => { const n = parseFloat(el.value); return isFinite(n) ? (type === "int" ? Math.round(n) : n) : def; }; }
    body.appendChild(w);
  });
  const btns = document.createElement("div"); btns.className = "btns";
  const reset = ui.node(ui.btn(t("Padrões"), {tail:"caret-down", cls:"pdef"}));
  const sp: any = document.createElement("span"); sp.style.flex = 1;
  const cancel = ui.node(ui.btn(t("Cancelar"), {kind:"quiet"})), ok = ui.node(ui.btn(t("Ok"), {kind:"main", cls:"ok"}));
  btns.append(reset, sp, cancel, ok); dlg.appendChild(btns);
  const m = $("indModal"); m.classList.add("open"); floatDlg(m, dlg);
  /* prévia ao vivo: cada mudança já aparece no gráfico; só Cancelar volta ao que era; Ok, ×, Esc e clique fora confirmam */
  const orig = JSON.stringify(ind.params); let done = false, tm = 0;
  const live = () => { clearTimeout(tm); tm = setTimeout(() => { if (done) return; try { Object.keys(inputs).forEach((k?) => ind.params[k] = inputs[k]()); indApply(ind, at, local); } catch(e) {} }, 140); };
  body.addEventListener("input", live); body.addEventListener("change", live);
  const commit = () => { if (done) return; done = true; clearTimeout(tm); try { Object.keys(inputs).forEach((k?) => ind.params[k] = inputs[k]()); } catch(e) {} indApply(ind, at, local); };
  const revert = () => { if (done) return; done = true; clearTimeout(tm); if (JSON.stringify(ind.params) !== orig){ ind.params = JSON.parse(orig); indApply(ind, at, local); } };
  new MutationObserver((ms?, ob?) => { if (!m.classList.contains("open")){ ob.disconnect(); commit(); } }).observe(m, {attributes:true, attributeFilter:["class"]});
  cancel.onclick = () => { revert(); m.classList.remove("open"); };
  /* "Padrões": configurações com nome, voltar aos valores de fábrica e
     "Salvar como padrão" (vale para os próximos deste indicador). Ficam na conta (store.indTpl / store.indDef, por tipo). */
  const cur = () => { const o = JSON.parse(JSON.stringify(ind.params)); try { Object.keys(inputs).forEach((k?) => o[k] = inputs[k]()); } catch(e) {} delete o.alertId; return o; };
  const load = (vals?) => { const aid = ind.params.alertId; ind.params = Object.assign(defaultParams(ind.type), JSON.parse(JSON.stringify(vals))); if (aid) ind.params.alertId = aid;
    done = true; m.classList.remove("open"); indApply(ind, at, local); setTimeout(() => openIndCfg(ind, local), 0); };
  reset.onclick = (e?) => { const L = (store.indTpl && store.indTpl[ind.type]) || [];
    const items: any[] = [[t("Salvar configuração como…"), async () => { const n = await ask(t("Nome da configuração"), ""); if (!n) return;
      const all = store.indTpl || (store.indTpl = {}), list = all[ind.type] || (all[ind.type] = []), j = list.findIndex((x?) => x.name === n), it = {name:n, v:cur()};
      if (j >= 0) list[j] = it; else list.push(it); save(); toast(t("Configuração \"{0}\" salva", n)); }]];
    if (L.length){ items.push("-"); L.forEach((x?, i?) => items.push([x.name, () => load(x.v),
      {html:'<span class="tpln">' + escH(x.name) + '</span><span class="mtri" data-k="' + escH(ind.type) + '" data-i="' + i + '" title="' + t("Remover configuração") + '">' + ph("trash") + "</span>"}])); items.push("-"); }
    menuAt(e.currentTarget, items.concat([
      [t("Redefinir configurações"), () => load({})],
      [t("Salvar como padrão"), () => { (store.indDef || (store.indDef = {}))[ind.type] = cur(); save(); toast(t("Configuração salva como padrão deste indicador")); }]])); };
  if (!(openIndCfg as any)._tr){ (openIndCfg as any)._tr = 1; $("ctx").addEventListener("click", (ev?) => { const x = ev.target.closest(".mtri"); if (!x) return; ev.stopPropagation(); ev.preventDefault();
    const list = store.indTpl && store.indTpl[x.dataset.k]; if (list){ list.splice(+x.dataset.i, 1); save(); } const bt = x.closest("button"); if (bt) bt.remove(); }, true); }
  ok.onclick = () => { done = true; clearTimeout(tm); Object.keys(inputs).forEach((k?) => ind.params[k] = inputs[k]()); m.classList.remove("open"); indApply(ind, at, local); };
}
/* local = alteração feita pelos botões dentro do gráfico: vale só para ele, mesmo com a sincronia ligada */
function applyInds(local?, si?){
  if (si == null || !P.slots[si]) si = P.selected;
  const idx = local ? [si] : targets("studies"), src = JSON.stringify(P.slots[si].inds || []);
  if (!idx.includes(si)) idx.push(si);
  idx.forEach((i?) => { if (i !== si) P.slots[i].inds = JSON.parse(src); const p = panes[i]; if (p && p.bars.length){ p.buildInds(); p.updLegend(); } fillHead(i); });
  syncTop(); save();
  if (typeof stRefresh === "function") stRefresh();
}
function buildLayouts(){
  const box = $("layList"); box.innerHTML = "";
  const groups: any = {};
  Object.entries(LAYOUTS).forEach(([id, l]) => (groups[l.cells.length] = groups[l.cells.length] || []).push(id));
  Object.keys(groups).map(Number).sort((a?, b?) => a - b).forEach((n?) => {
    const row = document.createElement("div"); row.className = "lay-row"; row.innerHTML = '<span class="n">' + n + "</span>";
    groups[n].forEach((id?) => {
      const l = LAYOUTS[id], b = document.createElement("button");
      b.className = "lay-ico" + (id === P.layout ? " active" : ""); b.title = t("{0} gráficos", n);
      b.style.gridTemplateColumns = "repeat(" + l.c + ",1fr)"; b.style.gridTemplateRows = "repeat(" + l.r + ",1fr)";
      l.cells.forEach(([r0, c0, rs, cs]) => { const i = document.createElement("i"); i.style.gridRow = (r0 + 1) + "/span " + rs; i.style.gridColumn = (c0 + 1) + "/span " + cs; b.appendChild(i); });
      b.addEventListener("click", () => { P.layout = id; render(); buildLayouts(); });
      row.appendChild(b);
    });
    box.appendChild(row);
  });
}

