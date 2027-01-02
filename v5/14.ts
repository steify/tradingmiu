/* ======================================================================
   Layouts e abas
   ====================================================================== */
function buildProfiles(){
  const box = $("profList"); box.innerHTML = "";
  Object.keys(store.profiles).sort((a?, b?) => a.localeCompare(b, LOCALE)).forEach((n?) => {
    box.appendChild(ui.node(ui.btn(n + (TABS.some((k?) => lay(k) === n) && n !== profileName ? " ·" : ""), {kind:"quiet", full:true, on:n === profileName, cls:"u-side"}), () => { closePops(); openTab(n); }));
  });
}
/* ----------------------------------------------------------------------
   Abas (layouts abertos nesta janela) — ficam na barra de título
   ---------------------------------------------------------------------- */
/* 0.49.1: o mesmo layout pode ficar aberto em mais de uma aba da mesma janela. Cada aba tem uma chave: o nome do
   layout e, nas cópias, o nome + TSEP + número (ex.: "Principal⁣2"); lay(chave) devolve o layout. */
const TSEP = "\u2063";
const lay = (k?) => String(k).split(TSEP)[0];
let TABS = (() => {
  const m = location.hash.match(/abas=([^&]*)/);
  let a = m ? m[1].split("|").map((x?) => { try { return decodeURIComponent(x); } catch(e) { return x; } }) : (store.tabs || []);
  a = a.filter((n?, i?) => store.profiles[lay(n)] && a.indexOf(n) === i);
  if (!a.some((k?) => lay(k) === profileName)) a.push(profileName);
  return IS_APP ? a : [profileName];   // no navegador não há barra de abas: um layout por vez
})();
/* aba ativa (chave): vem do "perfil=" do endereço quando for uma cópia aberta */
let curTab = (() => { const m = location.hash.match(/perfil=([^&]+)/); let k = ""; try { k = m ? decodeURIComponent(m[1]) : ""; } catch(e) {}
  return k && lay(k) === profileName && TABS.includes(k) ? k : TABS.includes(profileName) ? profileName : TABS.find((x?) => lay(x) === profileName); })();
const enc = encodeURIComponent;
function syncTabs(){
  TABS = TABS.filter((n?, i?) => store.profiles[lay(n)] && TABS.indexOf(n) === i);
  if (!TABS.includes(curTab) || lay(curTab) !== profileName) curTab = TABS.find((x?) => lay(x) === profileName) || profileName;
  if (!TABS.includes(curTab)) TABS.push(curTab);
  if (!IS_APP) TABS = [curTab];
  const side = typeof sideHash === "function" ? sideHash() : "";
  history.replaceState(null, "", "#perfil=" + enc(curTab) + "&abas=" + TABS.map(enc).join("|") + (side ? "&lado=" + side : ""));
  if (IS_APP) store.tabs = TABS.slice();   // no navegador ficam guardadas as abas do app, que sincronizam pela conta
  save();
  if (IS_APP && window.mgApi.sessionSet) window.mgApi.sessionSet({tabs:TABS, active:curTab, lang:LANG, side});
  renderTabs();
}
function renderTabs(){
  const box = $("tabs"); box.innerHTML = "";
  TABS.forEach((n?) => {
    const tb = document.createElement("div"); tb.className = "tab" + (n === curTab ? " on" : "") + (TABS.length < 2 ? " solo" : ""); tb.title = lay(n); tb.dataset.n = n;
    const sp = document.createElement("span"); sp.textContent = lay(n);
    const x = document.createElement("span"); x.className = "tx"; x.textContent = "×"; x.title = t("Fechar aba");
    x.addEventListener("click", (e?) => { e.stopPropagation(); closeTab(n); });
    tb.append(sp, x);
    tb.addEventListener("pointerdown", (e?) => { if (e.button === 0 && !e.target.closest(".tx")) tabDragStart(e, n); });
    tb.addEventListener("auxclick", (e?) => { if (e.button === 1) closeTab(n); });
    tb.addEventListener("dblclick", () => renameLayout(lay(n)));
    tb.addEventListener("contextmenu", (e?) => { e.preventDefault(); tabMenu(e.clientX, e.clientY, n); });
    box.appendChild(tb);
  });
  if (window.tmComTabs) window.tmComTabs(box);   /* 0.49.1: aba da Comunidade/perfil */
}
/* arrastar abas: na barra muda a ordem; para fora da barra abre a aba numa janela nova (ou numa outra janela do app,
   se soltar em cima dela) — como no TradingView Desktop / Chrome */
function tabDragStart(e?, n?){
  /* como no TradingView/Chrome: a própria aba acompanha o cursor, sem ficar apagada; as vizinhas deslizam
     suavemente para abrir espaço; a ordem só muda ao soltar. A troca de layout (que redesenha os gráficos) fica para depois
     do arraste, para não engasgar a animação. */
  const box = $("tabs"), bar = $("titlebar"), x0 = e.clientX, y0 = e.clientY, id = e.pointerId;
  const el = e.currentTarget && e.currentTarget.classList && e.currentTarget.classList.contains("tab") ? e.currentTarget : box.querySelector('.tab[data-n="' + CSS.escape(n) + '"]');
  if (!el) return;
  if (n !== profileName){ box.querySelectorAll(".tab.on").forEach((x?) => x.classList.remove("on")); el.classList.add("on"); }   // só visual por enquanto
  let ghost = null, dragging = false, out = false, tabs = [], rects = [], idx = 0, target = 0, lo = 0, hi = 0;
  try { box.setPointerCapture(id); } catch(err) {}
  const isOut = (ev?) => { const r = bar.getBoundingClientRect();
    return ev.clientY > r.bottom + 36 || ev.clientY < -8 || ev.clientX < -8 || ev.clientX > innerWidth + 8 || ev.clientY > innerHeight + 8; };
  const layout = (dx?) => {
    /* a vizinha troca de lugar quando a borda da aba arrastada passa do meio dela (indo para a direita, a borda direita;
       para a esquerda, a esquerda) — funciona com abas de larguras diferentes */
    const me = rects[idx], L = me.left + dx, R = L + me.width; target = idx;
    tabs.forEach((x?, i?) => {
      if (i === idx) return;
      const r = rects[i], mid = r.left + r.width / 2; let shift = 0;
      if (i > idx && R > mid){ shift = -me.width; target = Math.max(target, i); }
      if (i < idx && L < mid){ shift = me.width; target = Math.min(target, i); }
      x.style.transform = shift ? "translateX(" + shift + "px)" : "";
    });
  };
  const move = (ev?) => {
    if (ev.pointerId !== id) return;
    if (!dragging){
      if (Math.abs(ev.clientX - x0) < 5 && Math.abs(ev.clientY - y0) < 5) return;
      dragging = true; tabs = [...box.querySelectorAll(".tab")]; rects = tabs.map((x?) => x.getBoundingClientRect()); idx = tabs.indexOf(el);
      lo = rects[0].left - rects[idx].left; hi = rects[rects.length - 1].right - rects[idx].right;
      tabs.forEach((x?) => { if (x !== el) x.classList.add("slide"); });
      el.classList.add("lift"); document.body.classList.add("tabdrag");
    }
    const was = out; out = isOut(ev);
    if (out){
      if (!ghost){ const r = rects[idx]; ghost = el.cloneNode(true); ghost.classList.remove("lift"); ghost.classList.add("tabghost", "out"); ghost.style.width = r.width + "px"; document.body.appendChild(ghost); }
      ghost.style.left = (ev.clientX - (x0 - rects[idx].left)) + "px"; ghost.style.top = (ev.clientY - 14) + "px";
      if (!was){ el.classList.add("gone"); tabs.forEach((x?) => { if (x !== el) x.style.transform = ""; }); }
      return;
    }
    if (ghost){ ghost.remove(); ghost = null; el.classList.remove("gone"); }
    const dx = Math.max(lo, Math.min(hi, ev.clientX - x0));
    el.style.transform = "translateX(" + dx + "px)";
    layout(dx);
  };
  const finish = () => {
    tabs.forEach((x?) => { x.classList.remove("slide", "lift", "gone", "settle"); x.style.transform = ""; });
    document.body.classList.remove("tabdrag");
  };
  const end = async (ev?) => {
    if (ev.pointerId !== id) return;
    box.removeEventListener("pointermove", move); box.removeEventListener("pointerup", end); box.removeEventListener("pointercancel", end);
    try { box.releasePointerCapture(id); } catch(err) {}
    if (!dragging){ if (n !== curTab) switchProfile(n); return; }
    if (ghost){ ghost.remove(); ghost = null; }
    if (ev.type === "pointercancel"){ finish(); renderTabs(); return; }
    if (out){
      finish();
      const solo = TABS.length < 2;
      if (IS_APP && window.mgApi.tabDrop){
        const r = await window.mgApi.tabDrop({name:lay(n), x:ev.screenX, y:ev.screenY, solo}).catch(() => null);
        if (r && r.moved && !solo){ closeTab(n); return; }
      } else if (!solo && (ev.clientX < 0 || ev.clientY < 0 || ev.clientX > innerWidth || ev.clientY > innerHeight)){ openInWindow(n); return; }
      if (n !== curTab) switchProfile(n); else renderTabs();
      return;
    }
    /* encaixa no lugar novo com a mesma animação e só então reordena */
    const dest = target === idx ? 0 : target > idx ? rects[target].right - rects[idx].right : rects[target].left - rects[idx].left;
    el.classList.add("settle"); el.style.transform = dest ? "translateX(" + dest + "px)" : "";
    await new Promise((r?) => setTimeout(r, 170));
    const order = tabs.map((x?) => x.dataset.n); const [mv] = order.splice(idx, 1); order.splice(target, 0, mv);
    finish(); TABS = order;
    if (n !== curTab) switchProfile(n); else { renderTabs(); syncTabs(); }
  };
  box.addEventListener("pointermove", move); box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
}
/* aba vinda de outra janela (arrastada até aqui) */
/* pergunta ao fechar a janela (Windows): visual do app, "Fechar todas" como opção principal (azul) */
if (IS_APP && window.mgApi.onAskClose) window.mgApi.onAskClose((reply?) => {
  let m = $("closeModal");
  if (!m){ m = document.createElement("div"); m.className = "modal"; m.id = "closeModal"; m.innerHTML = '<div class="dlg" id="closeDlg"></div>'; document.body.appendChild(m); }
  if (m.classList.contains("open")) return;
  const d = m.firstChild; let sent = false;
  const answer = (r?) => { if (sent) return; sent = true; m.classList.remove("open"); document.removeEventListener("keydown", key, true); reply(r); };
  const key = (e?) => { if (e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); answer(2); } else if (e.key === "Enter"){ e.preventDefault(); e.stopPropagation(); answer(1); } };
  d.innerHTML = "<h3>" + escH(t("Fechar o TradingMiu?")) + '</h3><div class="note">' + escH(t("Fechando todas, o app reabre na próxima vez com as mesmas janelas e abas.")) + "</div>" +
    '<div class="btns">' + ui.btn(t("Cancelar"), {kind:"quiet", cls:"cl-cancel"}) + '<span style="flex:1"></span>' + ui.btn(t("Fechar só esta janela"), {cls:"cl-one"}) + ui.btn(t("Fechar todas"), {kind:"main", cls:"cl-all"}) + "</div>";
  d.querySelector(".cl-cancel").onclick = () => answer(2); d.querySelector(".cl-one").onclick = () => answer(0); d.querySelector(".cl-all").onclick = () => answer(1);
  m.onmousedown = (e?) => { if (e.target === m) answer(2); };
  /* um "x" do vidro fecha como Cancelar */
  new MutationObserver((ms?, ob?) => { if (!m.classList.contains("open")){ ob.disconnect(); answer(2); } }).observe(m, {attributes:true, attributeFilter:["class"]});
  document.addEventListener("keydown", key, true);
  m.classList.add("open"); setTimeout(() => { const b = d.querySelector(".cl-all"); if (b) b.focus(); }, 60);
});
if (IS_APP && window.mgApi.onTabReceive) window.mgApi.onTabReceive((n?) => {
  if (!store.profiles[n]){ const fresh = loadStore(); if (fresh.profiles[n]) store.profiles[n] = fresh.profiles[n]; }
  if (store.profiles[n]) openTab(n);
});
/* troca para a aba (chave) — ou para o layout, pelo nome */
function switchProfile(key?){
  const name = lay(key);
  if (!store.profiles[name]) return;
  if (window.tmComHide) window.tmComHide();
  profileName = name; P = store.profiles[name]; store.lastProfile = name;
  curTab = TABS.includes(key) ? key : TABS.find((x?) => lay(x) === name) || key;
  if (!TABS.includes(curTab)) TABS.push(curTab);
  render(); syncTabs();
}
/* recarrega os gráficos do layout (busca o histórico de novo e reconecta) */
function reloadTab(n?){ if (n && n !== curTab) switchProfile(n); else render(); }
document.addEventListener("keydown", (e?) => {
  if (!IS_APP) return;   // no navegador, F5 continua recarregando a página
  if (e.key === "F5" || ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === "r" || e.key === "R"))){ e.preventDefault(); reloadTab(); }
}, true);
document.addEventListener("keydown", (e?) => {   // Ctrl+Tab / Ctrl+Shift+Tab (e Ctrl+PgDn / Ctrl+PgUp) alternam as abas; Ctrl+T abre a escolha de layout
  if (!IS_APP || !(e.ctrlKey || e.metaKey) || e.altKey) return;   // no navegador, esses atalhos são das abas dele
  const step = e.key === "Tab" ? (e.shiftKey ? -1 : 1) : e.key === "PageDown" && !e.shiftKey ? 1 : e.key === "PageUp" && !e.shiftKey ? -1 : 0;
  if (step){ e.preventDefault(); e.stopPropagation(); if (TABS.length > 1){ closePops(); const i = TABS.indexOf(curTab); switchProfile(TABS[(i + step + TABS.length) % TABS.length]); } return; }
  if ((e.key === "t" || e.key === "T") && !e.shiftKey){ e.preventDefault(); e.stopPropagation(); openLayoutPicker(); }
}, true);
document.addEventListener("keydown", (e?) => {   // Alt+Shift+→ rola o gráfico selecionado até a vela mais recente
  if (e.altKey && e.shiftKey && e.key === "ArrowRight"){ const pn = panes[P.selected]; if (pn && pn.chart){ e.preventDefault(); goRealTime(pn.chart); } }
});
/* abre o layout numa aba; dup = mesmo já aberto, abre outra aba com ele (sem pular para a que já existe) */
function openTab(name?, atEnd?, dup?){
  if (!IS_APP){ switchProfile(name); return; }   // no navegador o layout troca no lugar
  let k = name;
  if (dup && TABS.includes(name)){ let i = 2; while (TABS.includes(name + TSEP + i)) i++; k = name + TSEP + i; }
  else if (!dup && !TABS.includes(name)){ const ex = TABS.find((x?) => lay(x) === name); if (ex) k = ex; }
  if (!TABS.includes(k)){ if (atEnd) TABS.push(k); else TABS.splice(TABS.indexOf(curTab) + 1, 0, k); }
  switchProfile(k);
}
function closeTab(key?){
  if (TABS.length < 2) return;
  const i = TABS.indexOf(key); if (i < 0) return;
  TABS.splice(i, 1);
  if (key === curTab) switchProfile(TABS[Math.max(0, i - 1)]); else syncTabs();
}
function uniqueName(base?){ let n = base, k = 2; while (store.profiles[n]) n = base + " " + k++; return n; }
async function newLayout(copyOf?){
  const n = await ask(copyOf ? t("Nome do novo layout (cópia de \"{0}\"):", copyOf) : t("Nome do novo layout:"), uniqueName(copyOf ? copyOf + " " + t("(cópia)") : t("Novo layout")));
  if (!n) return; if (store.profiles[n]){ toast(t("Layout"), t("Já existe um layout com esse nome.")); return; }
  addLayout(n, copyOf);
}
/* sem perguntar nada (também usados pelos comandos do MCP, 35b.ts) */
function addLayout(n, copyOf?){
  store.profiles[n] = copyOf ? JSON.parse(JSON.stringify(store.profiles[copyOf])) : fixProfile(newProfile());
  openTab(n, !copyOf);   // layout novo vai para o fim da barra (à direita); a cópia fica ao lado do original
}
async function renameLayout(old?){
  const n = await ask(t("Novo nome para o layout \"{0}\":", old), old); if (!n || n === old) return;
  if (store.profiles[n]){ toast(t("Layout"), t("Já existe um layout com esse nome.")); return; }
  moveLayout(old, n);
}
function moveLayout(old, n){
  store.profiles[n] = store.profiles[old]; delete store.profiles[old];
  TABS = TABS.map((x?) => lay(x) === old ? n + String(x).slice(old.length) : x); if (profileName === old){ profileName = n; curTab = n + String(curTab).slice(old.length); }
  if (store.lastProfile === old) store.lastProfile = n;
  syncTop(); syncTabs();
}
async function deleteLayout(n?){
  if (Object.keys(store.profiles).length < 2){ toast(t("Layout"), t("É preciso manter pelo menos um layout.")); return; }
  const c = await ask(t("Digite o nome do layout para confirmar a exclusão:"), ""); if (c !== n) return;
  dropLayout(n);
}
function dropLayout(n){
  delete store.profiles[n];
  const i = Math.max(0, TABS.findIndex((x?) => lay(x) === n)); TABS = TABS.filter((x?) => lay(x) !== n);
  if (!TABS.length) TABS.push(Object.keys(store.profiles)[0]);
  if (n === profileName) switchProfile(TABS[Math.max(0, i - 1)] || TABS[0]); else syncTabs();
}
function openInWindow(k?){
  const n = lay(k), hash = "perfil=" + enc(n) + "&abas=" + enc(n);
  if (TABS.length > 1 && TABS.includes(k)) closeTab(k);   // a aba "muda" para a nova janela
  if (IS_APP && window.mgApi.newWindow) window.mgApi.newWindow(hash); else window.open(location.href.split("#")[0] + "#" + hash, "_blank");
}
function tabMenu(x?, y?, k?){
  const n = lay(k);
  menu(x, y, [
    [t("Recarregar") + "   F5 / Ctrl+R", () => reloadTab(k)],
    "-",
    [t("Renomear…"), () => renameLayout(n)],
    [t("Duplicar"), () => newLayout(n)],
    [t("Abrir em outra aba"), () => openTab(n, false, true)],
    [t("Abrir em nova janela"), () => openInWindow(k)],
    "-",
    [t("Fechar aba"), () => closeTab(k)],
    [t("Excluir layout…"), () => deleteLayout(n)]
  ]);
}
/* "+" da barra de abas e Ctrl+T: cards com "Criar novo layout" (do zero) e os layouts salvos (abre numa aba) */
function layoutPreview(p?){
  const L = LAYOUTS[p.layout] || LAYOUTS["1"], g = document.createElement("div"); g.className = "lpv";
  g.style.gridTemplateColumns = "repeat(" + L.c + ",1fr)"; g.style.gridTemplateRows = "repeat(" + L.r + ",1fr)";
  L.cells.forEach(([r, c, rs, cs], i?) => { const d = document.createElement("i"); d.style.gridArea = (r + 1) + "/" + (c + 1) + "/span " + rs + "/span " + cs;
    const sl = p.slots && p.slots[i]; if (sl && sl.symbol) d.textContent = symInfo(sl.symbol).name; g.appendChild(d); });
  return g;
}
function openLayoutPicker(){
  closePops();
  let m = $("layModal");
  if (!m){ m = document.createElement("div"); m.className = "modal top"; m.id = "layModal";
    m.innerHTML = '<div class="dlg laydlg"><div class="layhd"><h3></h3><input class="lsrch" type="search"><span class="lx" title="Esc">×</span></div><div class="lgrid"></div></div>';
    document.body.appendChild(m);
    m.addEventListener("mousedown", (e?) => { if (e.target === m) m.classList.remove("open"); });
    m.querySelector(".lx").onclick = () => m.classList.remove("open"); }
  const dlg = m.firstChild, grid = dlg.querySelector(".lgrid"), q = dlg.querySelector(".lsrch");
  dlg.querySelector("h3").textContent = t("Layouts"); q.placeholder = t("Buscar layout"); q.value = "";
  const close = () => m.classList.remove("open");
  const names = Object.keys(store.profiles).sort((a?, b?) => a.localeCompare(b, LOCALE));
  const fill = () => {
    const f = q.value.trim().toLowerCase(); grid.innerHTML = "";
    const nw = document.createElement("button"); nw.className = "lcard lnew"; nw.innerHTML = '<div class="lpv"><b>+</b></div><span class="ln"></span><small></small>';
    nw.querySelector(".ln").textContent = t("Criar novo layout"); nw.querySelector("small").textContent = t("Começa do zero");
    nw.onclick = () => { close(); newLayout(null); }; grid.appendChild(nw);
    names.filter((n?) => !f || n.toLowerCase().includes(f)).forEach((n?) => {
      const p = store.profiles[n], b = document.createElement("button"); b.className = "lcard" + (n === profileName ? " cur" : ""); b.dataset.n = n;
      const L = LAYOUTS[p.layout] || LAYOUTS["1"], nm = document.createElement("span"), sm = document.createElement("small"); nm.className = "ln"; nm.textContent = n;
      sm.textContent = t(L.cells.length === 1 ? "{0} gráfico" : "{0} gráficos", L.cells.length) + (n === profileName ? " · " + t("atual") : TABS.some((k?) => lay(k) === n) ? " · " + t("aberto") : "");
      b.append(layoutPreview(p), nm, sm); b.title = n;
      b.onclick = () => { close(); openTab(n, true, true); }; grid.appendChild(b);   // já aberto: abre outra aba com ele
    });
  };
  q.oninput = fill;
  q.onkeydown = (e?) => { if (e.key === "Enter"){ const c = grid.querySelector(".lcard:not(.lnew)") ; if (q.value.trim() && c) c.click(); else if (!q.value.trim()) grid.querySelector(".lnew").click(); } };
  m.onkeydown = (e?) => { if (e.key === "Escape"){ e.stopPropagation(); close(); } };
  fill(); m.classList.add("open"); q.focus();
}
$("tabAdd").addEventListener("click", openLayoutPicker);
function ask(text?, value?): Promise<any>{
  closePops();
  return new Promise((res?) => {
    const m = $("askModal"); if (!$("mInput")) m.innerHTML = '<div class="dlg">' + '<label class="u-lab" id="mText" for="mInput"></label>' + ui.input({id:"mInput"}) + '<div class="btns">' + ui.btn(t("Cancelar"), {id:"mCancel", kind:"quiet"}) + ui.btn(t("Ok"), {id:"mOk", kind:"main"}) + "</div></div>";
    const inp = $("mInput"), ok = $("mOk"), cancel = $("mCancel");
    $("mText").textContent = text; inp.value = value || ""; m.classList.add("open"); inp.focus(); inp.select();
    const done = (v?) => { m.classList.remove("open"); ok.onclick = cancel.onclick = inp.onkeydown = null; res(v); };
    ok.onclick = () => done(inp.value.trim()); cancel.onclick = () => done(null);
    inp.onkeydown = (e?) => { if (e.key === "Enter") done(inp.value.trim()); if (e.key === "Escape") done(null); };
  });
}
$("pNew").addEventListener("click", () => newLayout(profileName));
$("pRen").addEventListener("click", () => renameLayout(profileName));
$("pDel").addEventListener("click", () => deleteLayout(profileName));
$("pWin").addEventListener("click", () => { closePops(); openInWindow(profileName); });
window.addEventListener("hashchange", () => { const n = profileFromHash(); if (n && n !== profileName){ if (!store.profiles[n]) store.profiles[n] = newProfile(); switchProfile(n); } });
window.addEventListener("storage", (e?) => {
  /* outra janela entrou/saiu da conta: recarrega. Renovação do token (tm-auth com o mesmo usuário) não recarrega */
  const rl = () => (window.tmReload || (() => location.reload()))();
  if (e.key === "tm-auth"){ const uid = (v?) => { try { const j = JSON.parse(v || "null"); return j && j.user ? String(j.user.id || "") : ""; } catch(err) { return ""; } }; if (uid(e.oldValue) !== uid(e.newValue)) rl(); return; }
  /* só recarrega quando o valor novo é diferente do que esta janela já conhece */
  if (e.key === "tm-epoch"){ if (!window.tmAuth || (e.newValue || "0") !== tmAuth.epoch) rl(); return; }
  if (e.key === "tm-owner"){ if (e.oldValue !== e.newValue && !(e.newValue === "anon" && !e.oldValue)) rl(); return; }
  if (e.key !== KEY) return;
  /* janela ainda conferindo a conta (bloqueada): ignora — a conferência relê tudo; recarregar aqui fazia as janelas
     se derrubarem em ping-pong a cada abertura */
  /* sem tm-epoch salvo (instalações antigas / deslogado) vale "0": antes, isso fazia QUALQUER gravação de uma janela recarregar a outra, em ping-pong */
  if (window.tmAuth && tmAuth.blocked) return;
  if (window.tmAuth && tmAuth.epoch && (localStorage.getItem("tm-epoch") || "0") !== tmAuth.epoch){ rl(); return; }
  sTell(); sSeen++; const pineWas = pnKeep(), was = sFoto; sRaw = localStorage.getItem(KEY);
  const fresh = loadStore(); fresh.profiles[profileName] = P; const miss = sJoin(fresh); store = fresh; pnRejoin(pineWas); sShow(was); if (miss) save();
  renderListSel(); applyCols(); renderWatchlist(); renderAlerts(); panes.forEach((p?) => { if (p){ p.syncLines(); p.layer.update(); } });
  TABS = TABS.filter((n?) => store.profiles[lay(n)]); if (!TABS.includes(curTab)) TABS.push(curTab); renderTabs();
});

