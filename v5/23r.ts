/* ======================================================================
   Janela "Indicadores, métricas e estratégias" (como no TradingView): pesquisa no topo e grupos
   Pessoal (Favoritos, Meus scripts, No gráfico) e Built-in (Sinais técnicos: Indicadores, Estratégias, Perfis, Padrões).
   No celular o Pine Script fica fora (window.TM_NO_PINE): só os indicadores do app.
   ====================================================================== */
const NO_PINE = !!window.TM_NO_PINE;
/* Estilo salvo como padrão do indicador (Padrões › Salvar como padrão) vale ao adicionar */
const pineDefStyle = (pp?) => { try { const k = pineDefKey(pp), st = store.pineDefS && store.pineDefS[k]; if (st) pp.style = JSON.parse(JSON.stringify(st)); } catch(e) {} return pp; };
const fxFav = () => Array.isArray(store.favInds) ? store.favInds : (store.favInds = []);
const fxSt = {sec:"tech", tab:"ind", q:"", kb:0};
/* indicadores do app que têm o mesmo indicador padrão em Pine: aparecem uma vez só, com o nome completo (o do app é mais leve) */
/* indicadores do app trocados pelo código oficial do TradingView (Pine): somem da lista; gráficos que já os usam continuam funcionando */
const FX_HIDE = new Set(["atr", "ema", "bb", "sma", "vwap", "rsi", "macd", "stochrsi"]);
/* sem Pine (celular) os trocados não existem: os do app voltam para a lista, com o nome completo usado no computador; a busca também acha pela sigla */
const FX_FULL: any = {atr:"Average true range", ema:"Exponential moving average", bb:"Bollinger Bands", sma:"Simple moving average", vwap:"Volume-weighted average price",
  rsi:"Relative strength index", macd:"Moving average convergence divergence", stochrsi:"Stochastic RSI"};
const FX_KEYS: any = {atr:["ATR", "Amplitude média"], ema:["EMA", "MME", "Média móvel exponencial"], bb:["BB", "Bandas de Bollinger"], sma:["SMA", "MMS", "MA", "Média móvel simples"], vwap:["VWAP", "Preço médio ponderado por volume"],
  rsi:["RSI", "IFR", "Índice de força relativa"], macd:["MACD"], stochrsi:["Stoch RSI", "Estocástico RSI"]};
/* busca: além do nome, o shorttitle do script e os nomes em português (TM-ALIAS) — todos levam ao mesmo indicador */
const fxShort = (src?) => { const m = /(?:indicator|strategy)\s*\(([\s\S]*?)\)\s*\n/.exec(String(src || "").slice(0, 4000)); if (!m) return "";
  const st = /shorttitle\s*=\s*["']([^"']+)["']/.exec(m[1]) || /^\s*(?:title\s*=\s*)?["'][^"']*["']\s*,\s*["']([^"']+)["']/.exec(m[1]); return st ? st[1] : ""; };
const FX_TWIN: any = {};   /* (antes: indicadores do app com o mesmo nome de um Pine em português; agora todos foram trocados pelos códigos oficiais) */
const fxNorm = (s?) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
function fxCat(name?, src?){ if (src && /^\s*strategy\s*\(/m.test(src)) return "strat"; if (/perfil|profile|price opportunity|\btpo\b/i.test(name)) return "prof"; if (/padr[õo]es|pattern|candle|wedges|flags|pennants|head and shoulders|triangles and rectangles|tops and bottoms|cup and handle/i.test(name)) return "pat"; return "ind"; }
function fxItems(){
  const L = [], twins = new Set();
  Object.keys(IND_TYPES).forEach((k?) => { const T = IND_TYPES[k]; if (k === "pine" || (!NO_PINE && FX_HIDE.has(k))) return;
    /* indicadores do autor embutidos no app (EMAs MTF, RSI Bands, Multi Alerts RSI): fora da lista — ele usa os próprios códigos Pine,
       que pode editar e excluir. Gráficos que ainda os têm continuam funcionando e podem removê-los pela legenda. */
    if (T.custom) return;
    if (FX_TWIN[k]) twins.add(FX_TWIN[k]);
    L.push({id:"app:" + k, name:NO_PINE && FX_FULL[k] || t(FX_TWIN[k] || T.name), keys:NO_PINE ? FX_KEYS[k] : undefined, grp:T.custom ? "mine" : "tech", cat:"ind", on:(ind?) => ind.type === k,
      add:() => cur().inds.push({type:k, params:userDefParams(k), hidden:false})}); });
  if (!NO_PINE){
    pnScripts().forEach((s?) => L.push({id:"mine:" + s.id, name:s.name, keys:[fxShort(s.src)], grp:"mine", cat:fxCat(s.name, s.src), on:(ind?) => ind.type === "pine" && ind.params.sid === s.id,
      add:() => cur().inds.push({type:"pine", params:pineDefStyle({src:s.src, inputs:pineDefIn(s.id), _title:pnTitleOf(s.src) || s.name, sid:s.id}), hidden:false})}));
    Object.keys(PINE_STD).filter((n?) => !twins.has(n)).forEach((n?) => L.push({id:"std:" + n, name:n, keys:[fxShort(PINE_STD[n]), ...(PINE_ALIAS[n] || [])], grp:"tech", cat:fxCat(n, PINE_STD[n]), on:(ind?) => ind.type === "pine" && ind.params.sid === "std:" + n,
      add:() => cur().inds.push({type:"pine", params:pineDefStyle({src:PINE_STD[n], inputs:pineDefIn("std:" + n), _title:pnTitleOf(PINE_STD[n]) || n, sid:"std:" + n, _stdH:pnHash(PINE_STD[n])}), hidden:false})}));
  }
  /* 0.48.0: scripts publicados na comunidade (de terceiros), como "Comunidade" no TradingView */
  if (!NO_PINE && window.tmCom) tmCom.fxCache().forEach((s?) => L.push({id:"com:" + s.id, name:s.title, keys:[s.handle, "@" + s.handle], grp:"com", cat:s.kind === "strategy" ? "strat" : "ind", s,
    on:(ind?) => ind.type === "pine" && ind.params.sid === "com:" + s.id, async:() => tmCom.addToChart(s)}));
  return L.sort((a?, b?) => a.name.localeCompare(b.name, LOCALE));
}
/* "Meus scripts" só aparece depois que o usuário cria seus scripts */
const FX_SECS = () => [{h:t("Pessoal")}, ["fav", t("Favoritos"), "star"]].concat(fxItems().some((x?) => x.grp === "mine") ? [["mine", t("Meus scripts"), "user"]] : []).concat([["chart", t("No gráfico"), "chart-line"],
  {h:"Built-in"}, ["tech", t("Sinais técnicos"), "chart-line-up"]]).concat(!NO_PINE && window.tmCom ? [{h:t("Comunidade")}, ["com", t("Scripts da comunidade"), "users"]] : []);
/* "Perfis" e "Padrões" têm outro sentido no resto do app (perfil de usuário, valores padrão): aqui a tradução é própria */
const fxTabT = (pt: string, key: string): string => { const x = t(key); return x === key ? pt : x; };
const FX_TABS = () => [["ind", t("Indicadores")], ["strat", t("Estratégias")], ["prof", fxTabT("Perfis", "Perfis (volume)")], ["pat", fxTabT("Padrões", "Padrões gráficos")]];
// @ts-expect-error -- troca de propósito a função global de outra parte (o app é um script só)
buildFx = function(){
  const pop = $("fxPop"); if (pop.parentNode !== document.body) document.body.appendChild(pop);
  fxSt.sec = store.fxSec || fxSt.sec; fxSt.tab = store.fxTab || fxSt.tab;
  /* sem favoritos, abre direto a lista built-in; seção que sumiu (ex.: Meus scripts) também volta para ela */
  if ((fxSt.sec === "fav" && !fxFav().length) || !FX_SECS().some((x?) => Array.isArray(x) && x[0] === fxSt.sec)) fxSt.sec = "tech";
  if (pop.querySelector(".fxb")){ fxNav(); fxMain(); return; }   // já aberta: só atualiza
  pop.innerHTML = '<div class="fxh"><h3></h3>' + ui.icon("x", t("Fechar"), {cls:"fxx"}) + "</div>" + ui.input({type:"search", icon:"magnifying-glass", cls:"fxs2", attrs:{autocomplete:"off", spellcheck:"false", "aria-label":t("Pesquisar")}}) + '<div class="fxb"><nav class="fxnav"></nav><div class="fxmain"></div></div>';
  pop.querySelector("h3").textContent = t("Indicadores, métricas e estratégias");
  const x = pop.querySelector(".fxx"); x.title = t("Fechar"); x.setAttribute("aria-label", x.title); x.addEventListener("click", () => closePops());
  const q = pop.querySelector("input"); q.placeholder = t("Pesquisar"); q.value = fxSt.q = "";
  q.addEventListener("input", () => { fxSt.q = q.value; fxSt.kb = 0; fxMain(); });
  q.addEventListener("keydown", (e?) => { const rows = [...pop.querySelectorAll(".fxmain .fxr")];
    if (e.key === "Escape"){ e.preventDefault(); if (q.value){ q.value = fxSt.q = ""; fxMain(); } else closePops(); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp"){ e.preventDefault(); if (!rows.length) return; fxSt.kb = Math.max(0, Math.min(rows.length - 1, fxSt.kb + (e.key === "ArrowDown" ? 1 : -1)));
      rows.forEach((r?, k?) => r.classList.toggle("kb", k === fxSt.kb)); rows[fxSt.kb].scrollIntoView({block:"nearest"}); }
    else if (e.key === "Enter" && rows[fxSt.kb]){ e.preventDefault(); rows[fxSt.kb].click(); } });
  fxNav(); fxMain();
  if (!matchMedia("(pointer:coarse)").matches) setTimeout(() => q.focus(), 0);
};
function fxNav(){
  const nav = document.querySelector("#fxPop .fxnav"); if (!nav) return; nav.innerHTML = "";
  FX_SECS().forEach((s?: any) => { if (s.h){ const h = document.createElement("h5"); h.textContent = s.h; nav.appendChild(h); return; }
    const b = ui.node(ui.btn(s[1], {kind:"quiet", full:true, icon:s[2], on:fxSt.sec === s[0] && !fxSt.q, cls:"u-side"}));
    if (s[0] === "chart" && cur().inds.length){ const n = document.createElement("span"); n.className = "n"; n.textContent = cur().inds.length; b.appendChild(n); }
    b.addEventListener("click", () => { fxSt.sec = store.fxSec = s[0]; const q: any = document.querySelector("#fxPop .fxs2 input"); if (q) q.value = fxSt.q = ""; fxSt.kb = 0; save(); fxNav(); fxMain(); });
    nav.appendChild(b); });
}
function fxRow(it?, showGrp?){
  const r = document.createElement("div"); r.className = "fxr"; const fav = fxFav().includes(it.id), n = cur().inds.filter(it.on).length;
  r.innerHTML = '<i class="fstar' + (fav ? " on" : "") + '">' + (fav ? STAR_F : STAR_O) + '</i><span class="fxn"></span>' + (n ? '<span class="fxc">' + ph("check") + (n > 1 ? " " + n : "") + "</span>" : "") +
    (showGrp ? '<span class="fxg"></span>' : "") +
    (it.grp === "com" ? '<span class="fxcom">' + '<span class="com-3p">' + escH(t("Terceiros")) + "</span>@" + escH(it.s.handle) + (it.s.likes ? " · 🚀" + it.s.likes : "") + "</span>" : "") +
    (it.grp === "mine" && !NO_PINE ? '<span class="fxact">' + ui.icon("brackets-curly", t("Código-fonte"), {sm:true, cls:"src"}) + ui.icon("trash", t("Excluir script"), {sm:true, cls:"del"}) + "</span>" : "");
  r.dataset.n = it.name; r.querySelector(".fxn").textContent = t(it.name);
  /* Meus scripts: atalho para o código-fonte e excluir, como no TradingView */
  if (it.grp === "mine" && !NO_PINE){ const sid = it.id.slice(5), sc = () => pnScripts().find((x?) => x.id === sid);
    const bs: any = r.querySelector(".fxact .src"), bd: any = r.querySelector(".fxact .del"); bs.title = t("Código-fonte"); bd.title = t("Excluir script");
    bs.addEventListener("click", (e?) => { e.stopPropagation(); const x = sc(); if (!x) return; closePops(); pnLoad({kind:"mine", id:x.id, name:x.name, src:x.src}); fxOpenPine(); });
    /* confirmação na janela do próprio app (o confirm() nativo falhava no Windows/Android) */
    bd.addEventListener("click", (e?) => { e.stopPropagation(); const x = sc(); if (!x) return;
      confirmBox(t("Excluir script"), t("Excluir o script \"{0}\"?", x.name), t("Excluir"), () => {
        pnDelete(x.id); if (typeof pinePanelRefresh === "function") pinePanelRefresh();
        if ($("fxPop") && $("fxPop").classList.contains("open")) fxMain(); }); }); } if (showGrp) r.querySelector(".fxg").textContent = it.grp === "mine" ? t("Meus scripts") : it.grp === "com" ? t("Comunidade") : t("Sinais técnicos");
  const st: any = r.querySelector(".fstar"); st.title = fav ? t("Remover dos favoritos") : t("Adicionar aos favoritos");
  st.addEventListener("click", (e?) => { e.stopPropagation(); const F = fxFav(), k = F.indexOf(it.id); if (k >= 0) F.splice(k, 1); else F.push(it.id); save(); fxMain(); });
  r.addEventListener("click", () => { if (it.async){ it.async().then(() => { fxNav(); fxMain(); }, (e?) => toast(t("Comunidade"), String(e && e.message || e))); return; }
    const L0 = cur().inds, n0 = L0.length; it.add(); const ni = cur().inds[n0];
    if (ni && ni.type === "pine" && /confirm\s*=\s*true/.test(ni.params.src || "")){ pineConfirmAdd(ni, (ok?) => { if (!ok){ const k = cur().inds.indexOf(ni); if (k >= 0) cur().inds.splice(k, 1); } applyInds(); }); return; }
    applyInds(); const m = document.querySelector("#fxPop .fxmain"), top = m ? m.scrollTop : 0; fxNav(); fxMain(); if (m) m.scrollTop = top;
    const again = [...document.querySelectorAll("#fxPop .fxr")].find((x?) => (x as HTMLElement).dataset.n === it.name); if (again){ again.classList.add("added"); setTimeout(() => again.classList.remove("added"), 600); } });
  return r;
}
function fxNote(m?, txt?){ const d = document.createElement("div"); d.className = "fxnote"; d.textContent = txt; m.appendChild(d); }
function fxHead(m?, showGrp?){ const h = document.createElement("div"); h.className = "fxcol"; h.innerHTML = "<span></span>" + (showGrp ? "<span></span>" : ""); h.children[0].textContent = t("Nome do script"); if (showGrp) h.children[1].textContent = t("Grupo"); m.appendChild(h); }
function fxMain(){
  const m = document.querySelector("#fxPop .fxmain"); if (!m) return; m.innerHTML = "";
  const all = fxItems(), q = fxNorm(fxSt.q.trim());
  if (q){ const keys = (it?) => [it.name, ...(it.keys || [])].filter(Boolean).map(fxNorm);
    const sc1 = (n?) => { const w = n.split(/[^a-z0-9%]+/); return n === q ? -2 : n.includes("(" + q + ")") ? -1 : w.includes(q) ? 0 : n.startsWith(q) ? 1 : w.some((x?) => x.startsWith(q)) ? 2 : 3; };
    const sc = (it?) => Math.min(...keys(it).map(sc1));
    const L = all.filter((it?) => keys(it).some((n?) => n.includes(q))).sort((a?, b?) => sc(a) - sc(b) || sc1(fxNorm(a.name)) - sc1(fxNorm(b.name))); if (!L.length) return fxNote(m, t("Nada encontrado."));
    fxHead(m, true); L.forEach((it?) => m.appendChild(fxRow(it, true))); fxKb(m); return; }
  if (fxSt.sec === "chart") return fxChart(m);
  if (fxSt.sec === "fav"){ const F = fxFav(), L = F.map((id?) => all.find((it?) => it.id === id)).filter(Boolean);
    if (!L.length) return fxNote(m, t("Nenhum favorito ainda. Clique na estrela ao lado de um indicador para adicioná-lo aqui."));
    fxHead(m, true); L.forEach((it?) => m.appendChild(fxRow(it, true))); return; }
  if (fxSt.sec === "com"){ const L = all.filter((it?) => it.grp === "com");
    fxNote(m, t("Scripts publicados por outros usuários (terceiros), com código aberto. Confira o código antes de usar."));
    if (!(window.tmAuth && tmAuth.user)){ fxNote(m, t("Entre na sua conta para ver os scripts da comunidade.")); return; }
    if (!L.length){ fxNote(m, t("Carregando…")); tmCom.fxLoad().then((x?) => { if (x.length && fxSt.sec === "com") fxMain(); else if (fxSt.sec === "com"){ m.innerHTML = ""; fxNote(m, t("Nenhum script publicado ainda.")); } }); }
    else { fxHead(m); L.sort((a?, b?) => (b.s.likes * 2 + b.s.uses) - (a.s.likes * 2 + a.s.uses)).forEach((it?) => m.appendChild(fxRow(it))); }
    m.appendChild(ui.node(ui.btn(t("Abrir a Comunidade (impulsionar, publicar)"), {cls:"fxed", icon:"users"}), () => { closePops(); tmCom.open({tab:"scripts"}); }));
    return; }
  if (fxSt.sec === "mine"){ const L = all.filter((it?) => it.grp === "mine");
    fxHead(m); L.forEach((it?) => m.appendChild(fxRow(it)));
    if (!NO_PINE){ m.appendChild(ui.node(ui.btn(t("Abrir o editor Pine Script"), {cls:"fxed", icon:"brackets-curly"}), () => { closePops(); fxOpenPine(); })); }
    return; }
  /* sem Pine só há indicadores: sem as abas de Estratégias, Perfis e Padrões, que ficariam vazias (a aba salva no computador não vale aqui) */
  const tab = NO_PINE ? "ind" : fxSt.tab;
  if (!NO_PINE){ const tabs = ui.node(ui.seg(FX_TABS().map(([k, nm]) => [k, nm] as [string, string]), fxSt.tab, {cls:"fxtabs"}));
  tabs.querySelectorAll("button").forEach((b?) => b.addEventListener("click", () => { fxSt.tab = store.fxTab = b.dataset.v; save(); fxMain(); }));
  m.appendChild(tabs); }
  const L = all.filter((it?) => it.grp === "tech" && it.cat === tab);
  if (!L.length) return fxNote(m, t("Nenhum item nesta categoria ainda."));
  fxHead(m); L.forEach((it?) => m.appendChild(fxRow(it)));
}
function fxKb(m?){ const r = m.querySelectorAll(".fxr")[fxSt.kb]; if (r) r.classList.add("kb"); }
/* indicadores no gráfico ativo: ocultar, configurar, remover; recolher/expandir e copiar para todos os gráficos */
function fxChart(m?){
  const list = cur().inds;
  const h = document.createElement("div"); h.className = "fxnote"; h.style.paddingBottom = "6px"; h.textContent = P.sync.studies ? t("Indicadores (todos os gráficos)") : t("Indicadores do gráfico ativo"); m.appendChild(h);
  if (!list.length) fxNote(m, t("Nenhum indicador neste gráfico."));
  list.forEach((ind?, k?) => {
    fixInd(ind);
    const row = document.createElement("div"); row.className = "ind-row";
    const nm: any = document.createElement("b"); nm.className = "grow"; nm.textContent = indTitle(ind); nm.style.cursor = "pointer"; nm.title = t("Configurações");
    nm.addEventListener("click", () => openIndCfg(ind)); if (ind.hidden) nm.style.opacity = .45;
    const btn = (icon?, title?, fn?) => { const b = ui.node(ui.icon(icon, t(title), {sm:true}), fn); return b; };
    row.append(nm, btn(ind.hidden ? "eye-slash" : "eye", ind.hidden ? "Mostrar" : "Ocultar", () => { ind.hidden = !ind.hidden; applyInds(); fxMain(); }),
      btn("gear", "Configurações", () => openIndCfg(ind)), btn("x", "Remover", () => { list.splice(k, 1); applyInds(); fxNav(); fxMain(); }));
    m.appendChild(row);
  });
  const row = document.createElement("div"); row.className = "row";
  const allCol = allIdx().every((i?) => P.slots[i].legCol), cb = ui.node(ui.btn(allCol ? t("Expandir em todos") : t("Recolher em todos"), {sm:true}));
  cb.title = allCol ? t("Expandir a lista de indicadores em todos os gráficos") : t("Recolher a lista de indicadores em todos os gráficos");
  cb.addEventListener("click", () => { setLegendAll(!allCol); closePops(); });
  const cp = ui.node(ui.btn(t("Copiar para todos os gráficos"), {sm:true}));
  cp.addEventListener("click", () => { const src = JSON.stringify(cur().inds); allIdx().forEach((i?) => P.slots[i].inds = JSON.parse(src)); closePops(); remount(allIdx()); });
  row.append(cb, cp); m.appendChild(row);
}
/* painel lateral do Pine (só no computador) */
/* marcas da linha de status do indicador: alerta ativo (relógio) e código aberto no editor ("{ }") */
function legMarks(el?, ind?){
  if (!el || !ind) return;
  const al = (store.alerts || []).some((a?) => a.kind === "ind" && a.active && !(typeof alertExpired === "function" && alertExpired(a)) && (() => { try { const f = findIndOfAlert(a); return f && f.ind === ind; } catch(e) { return false; } })());
  const ed = !NO_PINE && ind.type === "pine" && !!store.pineOpen && typeof pnSid === "function" && ind.params && ind.params.sid && ind.params.sid === pnSid();
  el.innerHTML = (al ? '<span class="lm al" title="' + escH(t("Alerta ativo")) + '">' + ph("alarm") + "</span>" : "") + (ed ? '<span class="lm ed" title="' + escH(t("Aberto no editor Pine")) + '">' + ph("brackets-curly") + "</span>" : "");
  el.hidden = !al && !ed;
}
function legMarksAll(){ (typeof panes !== "undefined" ? panes : []).forEach((p?) => p && (p.legRows || []).forEach((r?) => legMarks(r.mk, r.ind))); }
function fxOpenPine(){ if (NO_PINE) return; store.pineOpen = true; syncSide(); save(); setTimeout(pinePanelRefresh, 0); }
/* botão { } da linha de status: abre o código do indicador no editor Pine */
function fxShowSource(ind?){
  if (NO_PINE || !ind || ind.type !== "pine") return; const p = ind.params || {}, sid = p.sid || "";
  const mine = pnScripts().find((s?) => s.id === sid);
  if (mine) pnLoad({kind:"mine", id:mine.id, name:mine.name, src:mine.src});
  else if (sid.startsWith("std:") && PINE_STD[sid.slice(4)] != null) pnLoad({kind:"std", name:sid.slice(4), src:PINE_STD[sid.slice(4)]});
  else pnLoad({kind:"new", name:p._title || pnTitleOf(p.src) || t("Sem título"), src:p.src || ""});
  fxOpenPine();
}

/* botão direito na linha de status (cabeçalho do gráfico ou fundo da legenda): o que mostrar, como no TradingView */
/* configurações do Volume embutido (no cabeçalho, sem linha própria): as mesmas do Vol do TradingView — Valores: Período MA e
   "Cor baseado no fechamento anterior"; Estilo: média móvel visível e cor; Visibilidade: no cabeçalho */
function volCfg(i?){
  /* mesmo padrão das outras configurações (abas, quadrado de cor com a paleta, linha com cor/espessura/estilo, prévia ao vivo;
     Cancelar desfaz) — opções como no Vol do TradingView: Valores (Período MA, cor pelo fechamento anterior) e Estilo
     (Volume comprador/vendedor, Volume MA, Legendas na escala de preço, Valores na linha de status) */
  document.getElementById("volCfgModal")?.remove();
  const lk = lookOf(i), KEYS = ["volume", "volUp", "volDn", "volMaShow", "volMaColor", "volMaW", "volMaDash", "volMaLen", "volPrev", "volAxis", "legendVol"];
  /* lookOf é uma cópia (padrões + layout + gráfico): edita a cópia e grava no próprio gráfico a cada mudança */
  const sl = P.slots[i].look, orig: any = {}; KEYS.forEach((k?) => orig[k] = sl[k] === undefined ? undefined : JSON.parse(JSON.stringify(sl[k])));
  const m = CK.el("div", "modal open"); m.id = "volCfgModal"; const dlg = CK.el("div", "dlg dcfg"); m.appendChild(dlg); document.body.appendChild(m);
  const h = CK.el("h3"); h.textContent = "Vol"; const bar = CK.el("div", "dtabs"), body = CK.el("div", "dbody"); dlg.append(h, bar, body);
  const put = () => KEYS.forEach((k?) => { if (lk[k] === undefined) delete sl[k]; else sl[k] = lk[k]; });
  let tm = 0; const ch = () => { put(); clearTimeout(tm); tm = setTimeout(() => remount([i]), 120); };
  const upC = () => lk.volUp || {c:lk.up || "#089981", op:.5}, dnC = () => lk.volDn || {c:lk.down || "#f23645", op:.5};
  const tabs = [[t("Valores"), (b?) => {
      b.appendChild(CK.row(t("Período MA"), CK.num(lk.volMaLen || 20, (v?) => { lk.volMaLen = Math.max(1, Math.min(500, Math.round(v))); ch(); }, 1, 80)));
      b.appendChild(CK.check(t("Cor baseado no fechamento anterior"), !!lk.volPrev, (v?) => { lk.volPrev = v; ch(); })); }],
    [t("Estilo"), (b?) => {
      const cv = CK.check(t("Volume"), lk.volume !== false, (v?) => { lk.volume = v; ch(); }); b.appendChild(cv);
      const r1 = CK.row(t("Comprador"), CK.color(() => [upC().c, upC().op], (c?, op?) => { lk.volUp = {c, op:op ?? upC().op}; ch(); }, true));
      const r2 = CK.row(t("Vendedor"), CK.color(() => [dnC().c, dnC().op], (c?, op?) => { lk.volDn = {c, op:op ?? dnC().op}; ch(); }, true));
      r1.classList.add("dsub"); r2.classList.add("dsub"); b.append(r1, r2); CK.dep(cv, r1, r2);
      const cm = CK.check(t("Volume MA"), !!lk.volMaShow, (v?) => { lk.volMaShow = v; ch(); });
      const ln = CK.line(() => ({c:lk.volMaColor || "#ff9800", op:1, w:lk.volMaW || 1, dash:lk.volMaDash || "solid"}), (v?) => { if (v.c) lk.volMaColor = v.c; if (v.w) lk.volMaW = v.w; if (v.dash) lk.volMaDash = v.dash; ch(); });
      b.appendChild(CK.row(null, cm, ln)); CK.dep(cm, ln);
      b.appendChild(CK.h(t("VALORES DE SAÍDA")));
      b.appendChild(CK.check(t("Legendas na escala de preço"), !!lk.volAxis, (v?) => { lk.volAxis = v; ch(); }));
      b.appendChild(CK.check(t("Valores na linha de status"), lk.legendVol !== false, (v?) => { lk.legendVol = v; ch(); })); }]];
  let tabI = 1;
  const render = () => { body.innerHTML = ""; bar.querySelectorAll("button").forEach((x?, k?) => x.classList.toggle("on", k === tabI)); tabs[tabI][1](body); };
  tabs.forEach(([lab], k?) => { const x = CK.el("button"); x.textContent = lab; x.onclick = () => { tabI = k; render(); }; bar.appendChild(x); });
  const btns = CK.el("div", "btns"), def = CK.el("button"), sp = CK.el("span"), cc = CK.el("button"), ok = CK.el("button", "active");
  def.textContent = t("Padrões"); cc.textContent = t("Cancelar"); ok.textContent = t("Ok"); sp.style.flex = 1; btns.append(def, sp, cc, ok); dlg.appendChild(btns);
  let done = false;
  const close = (keep?) => { if (done) return; done = true; clearTimeout(tm); document.querySelectorAll(".cpop").forEach((p?) => p.remove());
    if (keep) put(); else KEYS.forEach((k?) => { if (orig[k] === undefined) delete sl[k]; else sl[k] = orig[k]; });
    m.remove(); save(); remount([i]); };
  def.onclick = () => { Object.assign(lk, {volume:true, volMaShow:false, volMaLen:20, volPrev:false, volAxis:false, legendVol:true}); ["volUp", "volDn", "volMaColor", "volMaW", "volMaDash"].forEach((k?) => delete lk[k]); render(); ch(); };
  cc.onclick = () => close(false); ok.onclick = () => close(true);
  m.addEventListener("mousedown", (e?) => { if (e.target === m) close(true); });
  m.addEventListener("keydown", (e?) => { if (e.key === "Escape"){ e.stopPropagation(); close(true); } });
  render(); if (typeof floatDlg === "function") floatDlg(m, dlg);
}
let volGearI = null;
/* engrenagem na linha "Exibir barras de volume": abre as configurações sem ligar/desligar o volume */
document.addEventListener("click", (e?) => { const g = e.target.closest && e.target.closest("#ctx .volgear"); if (!g || volGearI == null) return;
  e.preventDefault(); e.stopImmediatePropagation(); closeCtx(); volCfg(volGearI); }, true);
function statusMenu(i?, x?, y?, onVol?){
  const lk = lookOf(i), ck = (on?) => '<span class="ckb">' + (on ? ph("check") : "") + "</span>", it = (k?, txt?) => ["", () => setLook(i, {[k]:!lk[k]}), {html:ck(lk[k] !== false) + escH(t(txt))}];
  /* "Exibir barras de volume" marcado = barras visíveis, com o atalho para as configurações do volume ao lado */
  /* uma linha só: a caixa liga/desliga as barras e a engrenagem ao lado abre as configurações do volume */
  const volRows = [["", () => setLook(i, {volume:!lk.volume}), {html:ck(!!lk.volume) + escH(t("Exibir barras de volume")) + '<i class="volgear" title="' + escH(t("Configurações do volume…")) + '">' + ph("gear") + "</i>"}]];
  volGearI = i;
  if (onVol){ menu(x, y, volRows); return; }
  menu(x, y, [it("legendSym", "Título do símbolo"), it("legend", "Valores do gráfico"), it("legendChg", "Variação de valores de barra"), it("legendVol", "Volume"), "-",
    it("legendInd", "Títulos dos indicadores"), it("legendInputs", "Inputs do indicador"), it("legendLabels", "Rótulos dos valores do indicador"), it("legendVals", "Valores de indicador"), "-",
    ...volRows, "-",
    ["", () => openCfg(i, "status"), {html:ph("gear") + " " + escH(t("Configurações…"))}]]);
}
document.addEventListener("contextmenu", (e?) => {
  const c = e.target.closest(".cell"); if (!c) return;
  const onHead = e.target.closest(".cell-head"), onLeg = e.target.closest(".legend") && !e.target.closest(".ind");
  if (!onHead && !onLeg) return;
  const i = panes.findIndex((p?) => p && p.body && p.body.closest(".cell") === c); if (i < 0) return;
  e.preventDefault(); e.stopPropagation(); select(i); statusMenu(i, e.clientX, e.clientY, !!e.target.closest(".gvol"));
}, true);
