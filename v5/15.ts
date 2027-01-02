/* ======================================================================
   Barra lateral: lista de observação
   ====================================================================== */
const aside = $("aside");
/* estado do painel lateral por janela: fica no endereço da janela (lado=aba ou -aba quando fechado) e volta igual ao reabrir o app;
   store.sideOpen/sideTab só servem de padrão para janelas novas */
(function(){ const m = location.hash.match(/lado=(-?)([A-Za-z]+)(_p)?(_t)?/); if (m && $(m[2]) && m[2] !== "pinePane"){ store.sideOpen = !m[1]; store.sideTab = m[2]; store.pineOpen = !!m[3]; } })();
if (store.sideTab === "pinePane"){ store.sideTab = "wlPane"; store.pineOpen = true; }   /* versões anteriores: Pine era uma aba */
/* 0.48.0: Comunidade e Bots usam um painel mais largo que a lista de ativos */
const sideW = () => store.sideTab === "comPane" ? Math.max(store.wlWidth || 0, 380) : store.sideTab === "botPane" ? Math.max(store.wlWidth || 0, 400) : store.wlWidth;
function sideHash(){ return (store.sideOpen ? "" : "-") + (store.sideTab || "wlPane") + (store.pineOpen && !window.TM_NO_PINE ? "_p" : "") + (store.tradeOpen && !window.TM_MOBILE ? "_t" : ""); }
/* 22/12/2026 (etapa 3 do Design System): um painel por vez. São três lugares: s = lista, alertas, bots, chat…; p = editor Pine; t = Negociar.
   Abrir um fecha os outros, para o gráfico não sumir. Quem quiser dois juntos liga o fixar do Pine (store.pinePush) ou o do Negociar (store.tradePin, desligado por padrão). */
let sideWas: any = {}, sideLast = "";
const sideNow = (): any => ({s:store.sideOpen ? store.sideTab || "wlPane" : "", p:store.pineOpen && !window.TM_NO_PINE ? "1" : "", t:store.tradeOpen ? "1" : ""});
const sideShut = (k: string): void => { if (k === "s") store.sideOpen = false; else if (k === "p") store.pineOpen = false; else store.tradeOpen = false; };
function onePanel(): void {
  if (window.TM_MOBILE) return; const n = sideNow(), top = ["t", "p", "s"].find((k) => n[k] && n[k] !== sideWas[k]);
  if (top) sideLast = top; else if (!n[sideLast]) sideLast = ["t", "p", "s"].find((k) => n[k]) || "";
  const pinned = (k: string) => k === "p" ? !!store.pinePush : k === "t" && !!store.tradePin;
  Object.keys(n).forEach((k) => { if (n[k] && k !== sideLast && !pinned(k) && !pinned(sideLast)) sideShut(k); });
  sideWas = sideNow();
}
/* Esc sem nada por cima fecha o painel da direita aberto por último */
function sideEsc(): boolean { const n = sideNow(), k = n[sideLast] ? sideLast : ["t", "p", "s"].find((x) => n[x]); if (!k) return false; if (k === "t" && window.tmTrade) window.tmTrade.toggle(false); else { sideShut(k); syncSide(); save(); } return true; }
function syncSide(){ setTimeout(() => { if (typeof legMarksAll === "function") legMarksAll(); }, 0);
  if (store.sideTab === "pinePane"){ store.sideTab = "wlPane"; store.pineOpen = true; }
  store.sideTab = store.sideTab || "wlPane";
  if (!$(store.sideTab)) store.sideTab = "wlPane";   /* 0.46.5: painel de Novidades/Sobre/Reportar não volta sozinho ao reabrir */
  onePanel();
  document.querySelectorAll("#siderail [data-pane]").forEach((b?: any) => b.classList.toggle("on", store.sideOpen && b.dataset.pane === store.sideTab));
  const pine = !!store.pineOpen && !window.TM_NO_PINE;
  aside.classList.toggle("collapsed", !store.sideOpen); aside.style.setProperty("--wlw", sideW() + "px");
  aside.classList.toggle("pine-on", pine); aside.classList.remove("pine-over");
  aside.style.setProperty("--pnw", (store.pineWidth = store.pineWidth || 520) + "px");
  /* 0.45.0: painel de trade à parte (como o Pine), empurrando a lista e os gráficos */
  aside.classList.toggle("trade-on", !!store.tradeOpen && !window.TM_MOBILE); aside.style.setProperty("--trw", (store.tradeWidth = store.tradeWidth || 560) + "px");
  const trb = $("trRail"); if (trb) trb.classList.toggle("on", !!store.tradeOpen);
  const rail = $("siderail"); if (rail) aside.style.setProperty("--railw", rail.offsetWidth + "px");
  document.querySelectorAll("#siderail [data-tab]").forEach((b?: any) => b.classList.toggle("on", b.dataset.tab === "pinePane" ? pine : store.sideOpen && b.dataset.tab === store.sideTab));
  document.querySelectorAll(".tabpane").forEach((p?) => p.classList.toggle("on", p.id === store.sideTab));
  const h0 = location.hash.replace(/^#/, ""), h = h0.replace(/(^|&)lado=[^&]*/, "").replace(/^&/, ""), want = (h ? h + "&" : "") + "lado=" + sideHash();
  if (h0 !== want){ try { history.replaceState(null, "", "#" + want); } catch(e) {}
    if (IS_APP && window.mgApi.sessionSet && typeof TABS !== "undefined") window.mgApi.sessionSet({tabs:TABS, active:typeof curTab !== "undefined" ? curTab : profileName, lang:LANG, side:sideHash()}); }
}
/* trilho lateral: troca de painel; clicar no painel já aberto recolhe/expande */
document.querySelectorAll("#siderail [data-tab]").forEach((b?: any) => b.addEventListener("click", () => {
  if (b.dataset.tab === "pinePane"){ store.pineOpen = !store.pineOpen; syncSide(); save(); return; }
  if (store.sideTab === b.dataset.tab) store.sideOpen = !store.sideOpen;
  else { store.sideTab = b.dataset.tab; store.sideOpen = true; }
  syncSide(); save();
}));
$("trRail") && $("trRail").addEventListener("click", () => { if (window.tmTrade) window.tmTrade.toggle(); });
$("pnSplit") && $("pnSplit").addEventListener("pointerdown", (e?) => {
  e.preventDefault(); const x0 = e.clientX, w0 = store.pineWidth || 520; document.body.classList.add("resizing", "col");
  const move = (ev?) => { store.pineWidth = Math.max(280, Math.min(1100, w0 - (ev.clientX - x0))); syncSide(); };
  const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); document.body.classList.remove("resizing", "col"); save(); };
  window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
});
$("wlSplit").addEventListener("pointerdown", (e?) => {
  e.preventDefault(); const x0 = e.clientX, w0 = sideW(); document.body.classList.add("resizing", "col");
  const move = (ev?) => { store.wlWidth = Math.max(180, Math.min(600, w0 - (ev.clientX - x0))); syncSide(); };
  const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); document.body.classList.remove("resizing", "col"); save(); };
  window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
});
function applyCols(){
  const c = store.cols, tpl = ["4px", "minmax(0,1fr)", "minmax(64px,auto)"], head = ["", "Símbolo", "Preço"];
  if (c.chg){ tpl.push("58px"); head.push("Var"); }
  if (c.pct){ tpl.push("54px"); head.push("Var%"); }
  document.documentElement.style.setProperty("--wlcols", tpl.join(" "));
  $("wlCols").innerHTML = head.map((h?) => "<span>" + h + "</span>").join("");
  document.querySelectorAll("[data-col]").forEach((cb?: any) => cb.checked = !!c[cb.dataset.col]);
}
document.querySelectorAll("[data-col]").forEach((cb?: any) => cb.addEventListener("change", () => { store.cols[cb.dataset.col] = cb.checked; save(); applyCols(); renderWatchlist(); }));
const listSel = $("listSel");
const flagOf = (sym?) => store.flags[sym] || null;
const FLAG_ORDER = ["red","orange","yellow","green","cyan","blue","purple","pink"];
function flagList(c?){ return Object.keys(store.flags).filter((s?) => store.flags[s] === c); }
function listLabel(n?){ return n.startsWith("flag:") ? t("Etiqueta") + " " + t(FLAG_NAMES[n.slice(5)]) : n; }
function renderListSel(){ $("listName").textContent = listLabel(store.activeList); }
function useList(n?){ store.activeList = n; save(); renderListSel(); renderWatchlist(); }
/* menu das listas: escolher, criar, renomear, excluir, importar e exportar (.txt no formato do TradingView) */
function listMenu(){
  const r = listSel.getBoundingClientRect(), names = Object.keys(store.lists), act = store.activeList, flag = isFlagList();
  /* segurar o toque (ou botão direito) sobre uma lista = excluir essa lista */
  const items: any[] = ([{h:t("Listas")}] as any[]).concat(names.map((n?) => [n + "  (" + store.lists[n].filter((s?) => !s.startsWith("###")).length + ")", () => useList(n), {on:n === act, long:() => askDeleteList(n)}]));
  /* etiquetas: só as que têm ativos (e a aberta, mesmo vazia) */
  const tags = FLAG_ORDER.filter((c?) => flagList(c).length > 0 || act === "flag:" + c);
  if (tags.length) items.push("-", {h:t("Etiquetas")});
  tags.forEach((c?) => items.push(["", () => useList("flag:" + c), {on:act === "flag:" + c, html:'<span style="display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:8px;background:' + FLAG_COLORS[c] + '"></span>' + t("Etiqueta") + " " + t(FLAG_NAMES[c]) + " (" + flagList(c).length + ")"}]));
  items.push("-",
    [t("Nova lista…"), async () => { const n = await ask(t("Nome da nova lista:"), ""); if (!n) return; if (store.lists[n]){ toast(t("Listas"), t("Já existe uma lista com esse nome.")); return; } store.lists[n] = []; useList(n); }]);
  if (!flag){
    items.push([t("Renomear lista…"), async () => { const n = await ask(t("Novo nome para a lista \"{0}\":", act), act); if (!n || n === act || store.lists[n]) return;
      const o: any = {}; Object.keys(store.lists).forEach((k?: any) => o[k === act ? n : k] = store.lists[k]); store.lists = o;
      if (store.closedSecs[act]){ store.closedSecs[n] = store.closedSecs[act]; delete store.closedSecs[act]; } useList(n); }]);
    items.push([t("Copiar lista…"), async () => { const n = await ask(t("Nome da cópia:"), act + " " + t("(cópia)")); if (!n || store.lists[n]) return; store.lists[n] = store.lists[act].slice(); useList(n); }]);
  }
  items.push("-", [t("Importar lista (.txt)…"), () => fileIn.click()], [t("Exportar lista (.txt)"), () => exportList()]);
  if (!flag) items.push("-", ["", () => askDeleteList(act), {html:TRASH + " " + t("Excluir lista…")}]);
  menu(r.left, r.bottom + 4, items);
}
function askDeleteList(n?){
  if (Object.keys(store.lists).length < 2){ toast(t("Listas"), t("É preciso manter pelo menos uma lista.")); return; }
  confirmBox(t("Excluir a lista \"{0}\"?", n), t("A lista e as seções dela serão apagadas. Os ativos continuam disponíveis nas outras listas."), t("Excluir"), () => dropList(n));
}
function dropList(n){
  delete store.lists[n]; delete store.closedSecs[n];
  if (store.activeList === n) useList(Object.keys(store.lists)[0]); else { save(); }
}
function exportList(){
  const txt = currentList().join(","), a = $("dlLink");
  a.href = URL.createObjectURL(new Blob([txt], {type:"text/plain"})); a.download = listLabel(store.activeList).replace(/[\\/:*?"<>|]/g, "_") + ".txt"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
listSel.addEventListener("click", (e?) => { e.stopPropagation(); if ($("ctx").classList.contains("open")) closeCtx(); else listMenu(); });
const isFlagList = () => String(store.activeList).startsWith("flag:");
const currentList = () => isFlagList() ? flagList(store.activeList.slice(5)) : (store.lists[store.activeList] || []);
const rowsBySym = new Map();
const TRASH = ph("trash");
let wlDrag = null;
function moveItem(list?, from?, to?){ if (from === to || from + 1 === to) return; const [x] = list.splice(from, 1); list.splice(to > from ? to - 1 : to, 0, x); }
/* etiquetas são globais (valem em todas as listas) e só existem para ativos que estão em alguma lista */
function pruneFlags(){
  const all = new Set(); Object.values(store.lists).forEach((l?: any) => l.forEach((s?) => all.add(s)));
  let ch = false; Object.keys(store.flags).forEach((s?) => { if (!all.has(s)){ delete store.flags[s]; ch = true; } });
  if (ch) save(); return ch;
}
/* lista vazia: adicionar ativo e, sem conta, entrar para trazer a lista já sincronizada */
function wlEmpty(){
  const li = document.createElement("li"); li.className = "wlempty";
  const a = window.tmAuth, out = !!(a && !a.user);
  li.innerHTML = ui.empty("list", t("Sua lista está vazia."), out ? t("Já tem conta? Entre para trazer suas listas, layouts, desenhos e alertas.") : "", '<div class="u-row">' + ui.btn(t("Adicionar ativo"), {kind:"main", icon:"plus", cls:"wl-add"}) + (out ? ui.btn(t("Entrar para sincronizar"), {cls:"wl-in"}) : "") + "</div>");
  (li.querySelector(".wl-add") as HTMLElement).onclick = (e?) => { e.stopPropagation(); openSearch("", {list:store.activeList, at:null}); };
  if (out) (li.querySelector(".wl-in") as HTMLElement).onclick = (e?) => { e.stopPropagation(); a.login(); };
  return li;
}
function renderWatchlist(){
  pruneFlags();
  const ul = $("wl"); ul.innerHTML = ""; rowsBySym.clear();
  const list = currentList(), editable = !isFlagList(), closed = new Set(store.closedSecs[store.activeList] || []);
  let curSec = null;
  /* arrastar para reordenar (dentro da lista) */
  const dnd = (li?, idx?) => {
    if (!editable) return;
    li.addEventListener("dragover", (e?) => { if (wlDrag == null) return; e.preventDefault(); const r = li.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
      ul.querySelectorAll(".dropb,.dropa").forEach((x?) => x.classList.remove("dropb", "dropa")); li.classList.add(after ? "dropa" : "dropb"); li._after = after; });
    li.addEventListener("dragleave", () => li.classList.remove("dropb", "dropa"));
    li.addEventListener("drop", (e?) => { if (wlDrag == null) return; e.preventDefault(); e.stopPropagation(); const to = idx + (li._after ? 1 : 0); moveItem(list, wlDrag, to); wlDrag = null; save(); renderWatchlist(); });
  };
  if (!isFlagList() && !list.some((s?) => !s.startsWith("###"))) ul.appendChild(wlEmpty());
  list.forEach((sym?, idx?) => {
    if (sym.startsWith("###")){
      curSec = sym.slice(3); const name = curSec;
      const li = document.createElement("li"); li.className = "sec" + (closed.has(curSec) ? " closed" : ""); li.innerHTML = ph("caret-down") + " "; li.appendChild(document.createTextNode(curSec)); li.draggable = editable;
      li.addEventListener("click", () => { const s = new Set(store.closedSecs[store.activeList] || []); s.has(name) ? s.delete(name) : s.add(name); store.closedSecs[store.activeList] = [...s]; save(); renderWatchlist(); });
      li.addEventListener("contextmenu", (e?) => { e.preventDefault(); e.stopPropagation(); openWlCtx(e.clientX, e.clientY, idx, null, name); });
      li.addEventListener("dragstart", (e?) => { wlDrag = idx; e.dataTransfer.setData("text/plain", "sec:" + idx); e.dataTransfer.effectAllowed = "move"; });
      li.addEventListener("dragend", () => { wlDrag = null; ul.querySelectorAll(".dropb,.dropa").forEach((x?) => x.classList.remove("dropb", "dropa")); });
      dnd(li, idx); ul.appendChild(li); return;
    }
    if (curSec && closed.has(curSec)) return;
    const li = document.createElement("li"); li.className = "row"; li.draggable = true; li.dataset.sym = sym; li.title = sym;
    const flag = document.createElement("span"); flag.className = "flag"; if (flagOf(sym)) flag.style.background = FLAG_COLORS[flagOf(sym)];
    const t = document.createElement("span"); t.className = "t";
    t.appendChild(symLabel(sym, {size:16, icon:store.cols.ico, ex:store.cols.ex}));
    /* apelido do ativo: aparece ao lado do código na lista */
    const nk = store.nicks && store.nicks[sym]; if (nk){ const n = document.createElement("span"); n.className = "nk"; n.textContent = nk; t.appendChild(n); li.title = nk + " — " + sym; }
    const pr = document.createElement("span"); pr.className = "p"; li.append(flag, t, pr);
    if (store.cols.chg){ const c = document.createElement("span"); c.className = "c"; li.appendChild(c); }
    if (store.cols.pct){ const c = document.createElement("span"); c.className = "cp"; li.appendChild(c); }
    if (editable){ const x = document.createElement("button"); x.className = "x"; x.innerHTML = TRASH; x.title = "Remover desta lista"; x.addEventListener("click", (e?) => { e.stopPropagation(); list.splice(idx, 1); save(); renderWatchlist(); }); li.appendChild(x); }
    li.addEventListener("click", () => setSymbol(P.selected, sym));
    li.addEventListener("contextmenu", (e?) => { e.preventDefault(); e.stopPropagation(); openWlCtx(e.clientX, e.clientY, idx, sym); });
    li.addEventListener("dragstart", (e?) => { wlDrag = editable ? idx : null; e.dataTransfer.setData("text/plain", "sym:" + sym); e.dataTransfer.effectAllowed = "copyMove"; document.body.classList.add("dragging"); });
    li.addEventListener("dragend", () => { wlDrag = null; endDrag(); ul.querySelectorAll(".dropb,.dropa").forEach((x?) => x.classList.remove("dropb", "dropa")); });
    dnd(li, idx);
    ul.appendChild(li);
    if (!rowsBySym.has(sym)) rowsBySym.set(sym, []); rowsBySym.get(sym).push(li);
    paintRow(li, sym, false);
  });
  markInChart(); syncTop(); Quotes.want();
}
/* menu do botão direito na lista de observação */
function openWlCtx(x?, y?, idx?, sym?, secName?){
  const m = $("ctx"); m.innerHTML = "";
  const list = currentList(), editable = !isFlagList(), it = list[idx];
  /* a lista pode ter mudado em outra janela com o menu aberto: acha o item de novo */
  const at = () => { if (list[idx] !== it) idx = it == null ? list.length - 1 : list.indexOf(it); return idx; };
  const add = (label?, fn?, html?) => { const b = document.createElement("button"); if (html) b.innerHTML = html; else b.textContent = label; b.addEventListener("click", () => { closeCtx(); fn(); }); m.appendChild(b); };
  const sep = () => { const s = document.createElement("div"); s.className = "csep"; m.appendChild(s); };
  if (sym){
    const fl = document.createElement("div"); fl.className = "flagrow";
    [null].concat(FLAG_ORDER).forEach((c?) => {
      const b = document.createElement("button"); b.className = "fl" + (flagOf(sym) === c ? " on" : ""); b.title = c ? t("Etiqueta") + " " + t(FLAG_NAMES[c]) : t("Sem etiqueta");
      b.style.background = c ? FLAG_COLORS[c] : "transparent"; if (!c) b.innerHTML = ph("circle-dashed"); b.setAttribute("aria-label", b.title);
      b.addEventListener("click", () => { closeCtx(); if (c) store.flags[sym] = c; else delete store.flags[sym]; save(); renderListSel(); renderWatchlist(); });
      fl.appendChild(b);
    });
    const h = document.createElement("div"); h.className = "ctxh"; h.textContent = t("Etiqueta"); m.append(h, fl); sep();
    add("Abrir no gráfico ativo", () => setSymbol(P.selected, sym));
    add("", async () => { const cur = (store.nicks || {})[sym] || ""; const n = await ask(t("Apelido do ativo (vazio para tirar):"), cur); if (n == null) return;
      store.nicks = store.nicks || {}; const v = String(n).trim().slice(0, 40); if (v) store.nicks[sym] = v; else delete store.nicks[sym]; save(); renderWatchlist(); },
      ph("tag") + " " + t((store.nicks || {})[sym] ? "Editar apelido…" : "Dar um apelido…"));
  }
  if (editable){
    add("Adicionar símbolo…", () => openSearch("", {list:store.activeList, at:at() + 1}));
    add("Adicionar seção…", async () => { const n = await ask("Nome da nova seção:", ""); if (!n) return; list.splice(sym || secName ? Math.max(0, at()) : list.length, 0, "###" + n); save(); renderWatchlist(); });
    if (secName){
      add("Renomear seção…", async () => { const n = await ask("Novo nome da seção:", secName); if (!n || at() < 0) return; list[idx] = "###" + n; save(); renderWatchlist(); });
      sep(); add("Remover seção (mantém os ativos)", () => { if (at() < 0) return; list.splice(idx, 1); save(); renderWatchlist(); });
    }
    if (sym){ sep(); add("", () => { if (at() < 0) return; list.splice(idx, 1); save(); renderWatchlist(); }, TRASH + " " + t("Remover desta lista")); }
  }
  placeCtx(m, x, y);
}
$("wl").addEventListener("contextmenu", (e?) => { if (e.target.closest("li")) return; e.preventDefault(); openWlCtx(e.clientX, e.clientY, currentList().length - 1, null); });
$("wlAdd").addEventListener("click", () => openSearch("", {list:isFlagList() ? Object.keys(store.lists)[0] : store.activeList, at:null}));
function markInChart(){ const s = new Set(P.slots.slice(0, visibleCount()).map((x?) => x.symbol)); document.querySelectorAll("#wl li.row").forEach((li?: any) => li.classList.toggle("inchart", s.has(li.dataset.sym))); }
const fileIn = $("fileIn");
fileIn.addEventListener("change", async () => {
  const f = fileIn.files[0]; if (!f) return;
  const syms = (await f.text()).split(/[,\n\r]+/).map((s?) => s.trim()).filter(Boolean);
  let name = f.name.replace(/\.txt$/i, ""), k = 2; const base = name; while (store.lists[name]) name = base + " " + k++;
  store.lists[name] = syms; fileIn.value = ""; useList(name); toast(t("Listas"), t("Lista \"{0}\" importada com {1} itens.", name, syms.length));
});

