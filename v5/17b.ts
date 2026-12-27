/* ======================================================================
   Painel de alertas no formato do TradingView:
   - Alertas: barra (+, pesquisar, ordenar, ⋯), botão direito no alerta, filtros e colunas do ⋯
   - Registro: limpar, marcar todos como lidos, filtro por alerta, botão direito (editar alerta, remover entrada)
   - não lidos: o número no sino é de disparos não lidos; passar o mouse no disparo marca como lido
   - cartões no canto inferior esquerdo do gráfico: o mais novo embaixo, recolher/expandir, fechar todos
   ====================================================================== */
function alUi(){ const u = store.alUi = store.alUi || {}; u.show = u.show || "all"; u.types = u.types || {}; u.cols = Object.assign({name:true, msg:true, ico:true, logo:true, last:true}, u.cols || {}); u.sort = u.sort || "created_new"; return u; }
let alQ = "", alLogAid = null, alLogShow = 200;
if (store.alSeen == null){ store.alSeen = Date.now(); }   /* 1ª vez: o que já estava no registro conta como lido */
const alOn = (a?) => a.active && !alertExpired(a);
const alCreated = (a?, k?) => a.created || (1e12 - k);   /* sem data (alertas antigos): a ordem da lista, mais novo primeiro */
const alMsg = (a?) => a.note || "";
function alOfCid(cid?){
  if (!cid) return null; cid = String(cid);
  return store.alerts.find((a?) => String(a.id) === cid) || store.alerts.find((a?) => a.kind === "ind" && String(((findIndOfAlert(a) || {}).ind || {}).cid || "") === cid) || null;
}
/* registro: disparos deste aparelho + os da nuvem; chave estável para marcar como lido */
function alLogAll(){
  const loc = (store.alertLog || []).map((l?) => Object.assign({}, l, {key:"l" + l.t + l.text}));
  const cl = typeof Cloud !== "undefined" && Cloud.on() ? (Cloud.loadLog(), Cloud.log.map((e?) => { const a = alOfCid(e.cid); return {t:Date.parse(e.t), text:e.text, sent:e.sent, cloud:true, aid:a ? a.id : null, sym:a ? a.symbol : null, name:a ? alertName(a) : null, key:"c" + Date.parse(e.t) + e.text}; })) : [];
  return loc.concat(cl).sort((x?, y?) => y.t - x.t);
}
function alSeen(){ if (store.alSeen == null){ store.alSeen = Date.now(); } store.alRead = Array.isArray(store.alRead) ? store.alRead : []; return store.alSeen; }
/* chave do disparo: "c"/"l" + horário em ms (13 dígitos) + texto. O mesmo disparo pode chegar pelo app (l…) e pela nuvem (c…)
   com alguns segundos de diferença: o lido de um vale para o outro (mesmo texto, até 2 min) */
const alKeyInfo = (k?) => { const m = /^[cl](\d{13})([\s\S]*)$/.exec(k || ""); return m ? {t:+m[1], text:m[2]} : null; };
let alRdIdx = null, alRdSig = "";
/* só entre origens diferentes: um disparo local (l…) conta como lido se o mesmo disparo da nuvem (c…) foi lido, e vice-versa —
   dois disparos do mesmo alerta com o mesmo texto e a mesma origem continuam separados */
function alReadNear(key?, text?, t?){
  const sig = store.alRead.length + "|" + (store.alRead[store.alRead.length - 1] || "");
  if (sig !== alRdSig){ alRdSig = sig; alRdIdx = {c:new Map(), l:new Map()}; store.alRead.forEach((k?) => { const i = alKeyInfo(k); if (i){ const M = alRdIdx[k[0]], L = M.get(i.text) || []; L.push(i.t); M.set(i.text, L); } }); }
  const other = key && key[0] === "c" ? "l" : "c", L = alRdIdx[other].get(text); return !!L && L.some((x?) => Math.abs(x - t) < 120000);
}
const alUnread = (e?) => e.t > alSeen() && !store.alRead.includes(e.key) && !alReadNear(e.key, e.text, e.t);
/* lido numa janela: o cartão some em todas as janelas abertas */
const alReadBC = (() => { try { const c = new BroadcastChannel("tm-alread"); c.onmessage = (ev?) => { const d = ev.data || {};
  /* "marcar todos como lidos" numa janela: limpa os cartões e o registro em todas */
  if (d.all){ store.alSeen = Math.max(store.alSeen || 0, d.all); store.alRead = []; alCardsClear(); renderAlerts(); return; }
  if (!d.key) return;
  if (store.alRead && !store.alRead.includes(d.key)) store.alRead.push(d.key); alCardDrop(d.key, d.e || alKeyInfo(d.key)); alBadge(); const r = document.querySelector('#alLog .lrow[data-k="' + CSS.escape(d.key) + '"]'); if (r) r.classList.remove("unread"); }; return c; } catch(err) { return null; } })();
function alMarkRead(key?, e?){ alSeen(); if (alReadBC) try { alReadBC.postMessage({key, e:e ? {text:e.text, t:e.t} : null}); } catch(err) {}
  const keys: any = alCloudKeys([key], e); if (keys.length && typeof Cloud !== "undefined") Cloud.readPost(keys.length === 1 ? {key:keys[0]} : {keys});   /* vale nos outros aparelhos da conta */
  alReadAdd([key].concat(keys)); alCardDrop(key, e || alKeyInfo(key)); alBadge(); const r = document.querySelector('#alLog .lrow[data-k="' + CSS.escape(key) + '"]'); if (r) r.classList.remove("unread"); }
/* chaves da nuvem para mandar à conta: as "c…" e, para um disparo local (l…), o mesmo disparo vindo da nuvem (mesmo texto, até 2 min) */
function alCloudKeys(keys?, e?): any[]{
  const out = new Set(), cl = typeof Cloud !== "undefined" && Cloud.on() ? Cloud.log : [];
  keys.forEach((k?) => { if (/^c\d{13}/.test(k)){ out.add(k); return; }
    const i = alKeyInfo(k) || (e ? {t:e.t, text:e.text} : null); if (!i) return;
    const m = cl.find((x?) => x.text === i.text && Math.abs(Date.parse(x.t) - i.t) < 120000); if (m) out.add("c" + Date.parse(m.t) + m.text); });
  return [...out].filter((k?) => !store.alRead.includes(k));
}
function alReadAdd(keys?){ let ch = false; keys.forEach((k?) => { if (k && !store.alRead.includes(k)){ store.alRead.push(k); ch = true; alTrayCancel(k); } }); if (ch){ store.alRead = store.alRead.slice(-1000); save(); } }
/* Android: o disparo lido sai da bandeja (a notificação usa a chave do disparo como id) */
function alTrayCancel(k?){ if (/^c\d{13}/.test(k) && window.TmAndroid && TmAndroid.readCancel) try { TmAndroid.readCancel(k); } catch(e) {} }
/* "Fechar todos" dos cartões: marca como lidos só os disparos dos cartões — antes marcava o registro inteiro,
   em todos os aparelhos (por isso "um lido marcou todos") */
function alCardsCloseAll(){ const L = alCards.slice(); if (!L.length) return; alSeen();
  const keys = alCloudKeys(L.map((c?) => c.key)); if (keys.length && typeof Cloud !== "undefined") Cloud.readPost({keys});
  alReadAdd(L.map((c?) => c.key).concat(keys));
  if (alReadBC) L.forEach((c?) => { try { alReadBC.postMessage({key:c.key, e:{text:c.text, t:c.t}}); } catch(err) {} });
  alCardsClear(); alBadge(); renderAlerts(); }
function alMarkAll(){ store.alSeen = Date.now(); store.alRead = []; save(); if (typeof Cloud !== "undefined") Cloud.readPost({seen:store.alSeen}); if (alReadBC) try { alReadBC.postMessage({all:store.alSeen}); } catch(err) {} alCardsClear(); renderAlerts(); }
function alBadge(){ const n = alLogAll().filter(alUnread).length, b = $("alBadge"); b.textContent = n > 99 ? "99+" : n; b.classList.toggle("on", n > 0);
  /* "Marcar todos como lidos" só aparece com algum disparo não lido */
  const mb = $("alMarkAllBtn"); if (mb) mb.hidden = n === 0;
  /* não lidos também na guia Registro e no ícone de alertas do menu inferior (celular) */
  const txt = n > 99 ? "99+" : String(n);
  document.querySelectorAll('#alTabs [data-tab="log"], #mNav [data-s="alerts"]').forEach((el?) => { let c: any = el.querySelector(".ucnt"); if (!c){ c = document.createElement("span"); c.className = "ucnt"; el.appendChild(c); } c.textContent = n ? txt : ""; c.hidden = !n; });
  return n; }

/* ---------- barra do painel ---------- */
function alTabsDraw(): void { const box = $("alTabs"), had = box.contains(document.activeElement); box.innerHTML = ui.tabs([["list", t("Alertas")], ["log", t("Registro")]], alTab, {box:true}); if (had) (box.querySelector(".on") as HTMLElement).focus(); }
$("alTabs").addEventListener("click", (e) => { const b = (e.target as Element).closest<HTMLElement>("[data-tab]"); if (b && b.dataset.tab !== alTab){ alTab = b.dataset.tab; renderAlerts(); } });
function alBars(){
  const box = $("alListBox"); if (box.querySelector(".al-bar")) return;
  const bar = document.createElement("div"); bar.className = "al-bar";
  const btn = (icon?, title?, fn?, o = {}) => ui.node(ui.icon(icon, t(title), {sm:true, ...o}), fn), sp = () => Object.assign(document.createElement("span"), {className:"sp"});
  const qw = ui.node(ui.input({ph:t("Pesquisar alertas"), type:"search", icon:"magnifying-glass", cls:"al-q"})), q: any = qw.querySelector("input"); qw.hidden = true;
  const qOff = () => { q.value = alQ = ""; qw.hidden = true; renderAlerts(); };
  q.addEventListener("input", () => { alQ = q.value.trim().toLowerCase(); renderAlerts(); });
  q.addEventListener("keydown", (e?) => { if (e.key === "Escape"){ e.stopPropagation(); qOff(); } });
  bar.append(ui.node(ui.btn(t("Criar alerta"), {kind:"main", sm:true, icon:"plus"}), alertNew), sp(),
    btn("magnifying-glass", "Pesquisar", () => { if (qw.hidden){ qw.hidden = false; q.focus(); } else qOff(); }),
    btn("sort-descending", "Ordenar alertas", alSortMenu), btn("dots-three", "Mais opções", alMoreMenu));
  box.prepend(bar, qw);
  /* registro */
  const lb = $("alLogBox"), bar2 = document.createElement("div"); bar2.className = "al-bar";
  bar2.append(btn("broom", "Limpar o registro", () => { store.alertLog = []; save(); renderAlerts(); }), btn("checks", "Marcar todos como lidos", alMarkAll, {id:"alMarkAllBtn"}),
    sp(), btn("download-simple", "Baixar CSV (todos os disparos)", (b?) => alLogCsv(b), {id:"alCsvBtn"}), btn("dots-three", "Filtrar por alerta", alLogMenu));
  lb.prepend(bar2);
  const chip = document.createElement("div"); chip.className = "al-chip"; chip.hidden = true; bar2.after(chip);
}
const ck = (on?) => '<span class="ckb">' + (on ? ph("check") : "") + "</span>", rd = (on?) => '<span class="rdo' + (on ? " on" : "") + '"></span>';
function alSortMenu(b?){
  if (reopenSame(b)){ popClosed.el = null; return; } const u = alUi(), r = b.getBoundingClientRect();
  const it = (k?, txt?, up?) => ["", () => { u.sort = k; save(); renderAlerts(); }, {html:ph(up ? "sort-ascending" : "sort-descending") + " " + escH(t(txt)), on:u.sort === k}];
  menu(r.right - 280, r.bottom + 4, [it("sym_az", "Símbolo (A a Z)", 1), it("sym_za", "Símbolo (Z a A)"), "-", it("name_az", "Nome (A a Z)", 1), it("name_za", "Nome (Z a A)"), "-",
    it("msg_az", "Mensagem (A a Z)", 1), it("msg_za", "Mensagem (Z a A)"), "-", it("created_old", "Data de criação (mais antiga)", 1), it("created_new", "Data de criação (mais nova)"), "-",
    it("fired_old", "Tempo de acionamento (o mais antigo primeiro)", 1), it("fired_new", "Tempo de acionamento (o mais novo primeiro)")]);
}
function alMoreMenu(b?){
  if (reopenSame(b)){ popClosed.el = null; return; } const u = alUi(), r = b.getBoundingClientRect(), A = store.alerts;
  const nAct = A.filter(alOn).length, nIn = A.length - nAct, nPr = A.filter((a?) => a.kind !== "ind").length, nInd = A.length - nPr;
  const set = (fn?) => () => { fn(); save(); renderAlerts(); };
  menu(r.right - 300, r.bottom + 4, [
    ["", alRestartAll, {html:ph("play") + " " + escH(t("Reiniciar todos os inativos")), disabled:!nIn}],
    ["", alPauseAll, {html:ph("pause") + " " + escH(t("Pausar todos")), disabled:!nAct}],
    ["", alDeleteInactive, {html:ph("trash") + " " + escH(t("Excluir todos os inativos")), disabled:!nIn}], "-",
    {h:t("Mostrar alertas")},
    ["", set(() => u.show = "all"), {html:rd(u.show === "all") + escH(t("Todos")) + '<span class="n">' + A.length + "</span>"}],
    ["", set(() => u.show = "active"), {html:rd(u.show === "active") + escH(t("Somente ativos")) + '<span class="n">' + nAct + "</span>"}],
    ["", set(() => u.show = "inactive"), {html:rd(u.show === "inactive") + escH(t("Somente inativos")) + '<span class="n">' + nIn + "</span>"}], "-",
    {h:t("Filtrar alertas")},
    ["", set(() => u.sym = !u.sym), {html:ck(u.sym) + escH(t("Símbolo atual"))}],
    ["", set(() => u.res = !u.res), {html:ck(u.res) + escH(t("Resolução atual"))}], "-",
    {h:t("Mostrar alertas por tipo")},
    ["", set(() => u.types.price = !u.types.price), {html:ck(u.types.price) + escH(t("Preço")) + '<span class="n">' + nPr + "</span>"}],
    ["", set(() => u.types.ind = !u.types.ind), {html:ck(u.types.ind) + escH(t("Indicadores técnicos")) + '<span class="n">' + nInd + "</span>"}], "-",
    {h:t("Lista customizada")},
    ...[["name", "Nome"], ["msg", "Mensagem"], ["ico", "Ícone da fonte"], ["logo", "Logo do instrumento"], ["last", "Último disparo"]].map(([k, txt]) => ["", set(() => u.cols[k] = !u.cols[k]), {html:ck(u.cols[k]) + escH(t(txt))}]), "-",
    ["", alertPrefs, {html:ph("gear") + " " + escH(t("Configurações de alertas…"))}]]);
}
/* CSV com TODOS os disparos: os da nuvem vêm do servidor em páginas, sem o limite de 1000 da tela;
   os deste aparelho entram junto. Alerta já excluído: a linha fica, no mesmo formato (o que não foi guardado sai vazio). O separador segue o idioma (";" onde a vírgula é decimal), para abrir direto no Excel. */
function csvSave(csv: string, name: string): void {
  if (window.TmAndroid && TmAndroid.shareText){ TmAndroid.shareText("\ufeff" + csv, name, "text/csv"); return; }   /* no Android o download por link não funciona: abre o compartilhar */
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], {type:"text/csv"})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 10000);
}
function alCsvText(rows: any[]): string {
  const sep = (1.5).toLocaleString(LOCALE).includes(",") ? ";" : ",", p2 = (n: number) => String(n).padStart(2, "0");
  /* célula que começa com = + - @ viraria fórmula na planilha: ganha um apóstrofo (números ficam como estão) */
  const q = (v: any) => { let s = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d.,]+%?$/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const CH: Record<string, string> = {telegram:"Telegram", push:"Push", webhook:"Webhook"};
  const via = (s: any) => String(s || "").split(",").filter((x) => x && !/^trade:/.test(x)).map((x) => /^webhook!/.test(x) ? t("Falha no webhook: {0}", x.slice(8)) : CH[x] || x).join(" + ");
  return [[t("Data"), t("Hora"), t("Alerta"), t("Símbolo"), t("Tempo gráfico"), t("Mensagem"), t("Enviado por"), t("Origem")]].concat(rows.map((e) => { const d = new Date(e.t);
    return [d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()), p2(d.getHours()) + ":" + p2(d.getMinutes()) + ":" + p2(d.getSeconds()), e.name || "", e.sym || "", e.iv ? ivLabel(e.iv) : "", e.text, via(e.sent), e.cloud ? t("Nuvem") : t("Este aparelho")]; }))
    .map((r) => r.map(q).join(sep)).join("\r\n") + "\r\n";
}
async function alLogCsv(b?): Promise<void> {
  if (b && b.disabled) return; if (b) b.disabled = true;
  try {
    const cloud = typeof Cloud !== "undefined" && Cloud.on(); let part = false, cl: any[] = [];
    if (cloud){ toast(t("Registro"), t("Preparando o CSV…")); const r = await Cloud.logAll(); part = r.partial; cl = r.events; }
    const loc = (store.alertLog || []).map((l?) => ({t:l.t, name:l.name, sym:l.sym, iv:l.iv, text:l.text}));
    const rows = loc.concat(cl.map((e) => { const a = alOfCid(e.cid); return {t:Date.parse(e.t), name:e.name || (a ? alertName(a) : /(?:^|,)trade:/.test(String(e.sent || "")) ? t("Operação") : t("alerta removido")), sym:e.symbol || (a && a.symbol) || "", iv:e.tf || (a && a.interval) || "", text:e.text, sent:e.sent, cloud:true}; }) as any[]).sort((x, y) => y.t - x.t);
    if (!rows.length){ toast(t("Registro"), t("Nenhum disparo ainda.")); return; }
    const d = new Date(), p2 = (n: number) => String(n).padStart(2, "0");
    csvSave(alCsvText(rows), "tradingmiu-alertas-" + d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) + ".csv");
    toast(t("Registro"), part ? t("O servidor ainda não envia o histórico completo: o CSV traz os {0} disparos mais recentes.", cl.length) : t("CSV pronto: {0} disparos", rows.length));
  } catch(e) { toast(t("Registro"), t("Não foi possível baixar o histórico")); }
  finally { if (b) b.disabled = false; }
}
function alLogMenu(b?){
  if (reopenSame(b)){ popClosed.el = null; return; } const r = b.getBoundingClientRect(), ids = [...new Set(alLogAll().map((e?) => e.aid).filter(Boolean))];
  menu(r.right - 280, r.bottom + 4, [["", () => { alLogAid = null; renderAlerts(); }, {html:rd(!alLogAid) + escH(t("Todos os alertas"))}], "-"].concat(
    ids.map((id?) => store.alerts.find((a?) => String(a.id) === String(id))).filter(Boolean).map((a?) => ["", () => alShowLog(a), {html:rd(String(alLogAid) === String(a.id)) + escH(alertName(a))}])).concat(
    typeof Cloud !== "undefined" && Cloud.on() ? ["-", ["", () => Cloud.compareExport(), {html:ph("download-simple") + " " + escH(t("Exportar comparação (TradingMiu × TradingView)"))}],
      ["", () => Cloud.tvHook(false), {html:ph("link") + " " + escH(t("Webhook do TradingView…"))}]] : []));
}
function alShowLog(a?){ alLogAid = a.id; alTab = "log"; store.sideTab = "alPane"; store.sideOpen = true; if (store.pineOpen && !store.pinePush) store.pineOpen = false; syncSide(); renderAlerts(); }
const alDone = (a?) => { save(); renderAlerts(); Quotes.want(); if (a) refreshDrawings(a.symbol); else panes.forEach((p?) => p && p.syncLines()); if (a && a.kind === "ind" || !a) applyInds(); if (typeof Cloud !== "undefined") Cloud.soon(); };
function alRestart(a?){ if (!alOn(a) && typeof planAllowAlert === "function" && !planAllowAlert(a.kind === "ind" ? "script" : "price")) return; if (alertExpired(a)) a.expires = null; a.active = true; a.stopReason = null; a.armedAt = Date.now(); alDone(a); }
function alRestartAll(){ store.alerts.forEach((a?) => { if (!alOn(a)){ if (alertExpired(a)) a.expires = null; a.active = true; a.stopReason = null; a.armedAt = Date.now(); } }); alDone(); }
function alPauseAll(){ store.alerts.forEach((a?) => { if (a.active) a.stopReason = "all"; a.active = false; }); alDone(); }
function alRemove(a?){ const k = store.alerts.indexOf(a); if (k < 0) return; store.alerts.splice(k, 1); const f = a.kind === "ind" && findIndOfAlert(a); if (f){ f.ind.params.alertId = null; f.ind.params.alertsOn = false; } if (selAlert === a) selAlert = null; alDone(a); }
function alDeleteInactive(){ const off = store.alerts.filter((a?) => !alOn(a)); if (!off.length) return; confirmBox(t("Excluir alertas inativos"), t("Excluir {0} alertas inativos?", off.length), t("Excluir"), () => alDeleteInactiveGo(off)); }
function alDeleteInactiveGo(off?){ off.forEach((a?) => { const f = a.kind === "ind" && findIndOfAlert(a); if (f){ f.ind.params.alertId = null; f.ind.params.alertsOn = false; } }); store.alerts = store.alerts.filter(alOn); alDone(); }
function alDuplicate(a?){ if (a.kind === "ind" && !a.ind){ toast(t("Alertas"), t("Alertas de indicador ficam ligados ao indicador no gráfico: duplique o indicador.")); return; }
  const c = JSON.parse(JSON.stringify(a)); c.id = uid(); c.created = Date.now(); delete c.lastFired; delete c.tv; if (c.name) c.name = c.name + " " + t("(cópia)"); store.alerts.unshift(c); alDone(c); }
function alCtx(a?, x?, y?){
  const on = alOn(a);
  menu(x, y, [
    on ? ["", () => { a.active = false; a.stopReason = "manual"; alDone(a); }, {html:ph("pause") + " " + escH(t("Pausar"))}] : ["", () => alRestart(a), {html:ph("play") + " " + escH(t("Reiniciar"))}],
    ["", () => openAlertDlg({edit:a}), {html:ph("gear") + " " + escH(t("Editar…"))}],
    ["", () => setSymbol(P.selected, a.symbol), {html:ph("chart-line") + " " + escH(t("Abrir no gráfico"))}],
    ["", () => alDuplicate(a), {html:ph("copy") + " " + escH(t("Duplicar"))}],
    ["", () => alShowLog(a), {html:ph("list-bullets") + " " + escH(t("Ver os disparos deste alerta"))}],
    ["", () => alRemove(a), {html:ph("trash") + " " + escH(t("Remover"))}], "-",
    [t("Reiniciar todos os inativos"), alRestartAll], [t("Pausar todos"), alPauseAll], [t("Excluir todos os inativos"), alDeleteInactive]]);
}
/* ---------- lista ---------- */
function alSorted(){
  const u = alUi(), cur0 = cur(), idx = new Map(store.alerts.map((a?, k?) => [a, k]));
  let L = store.alerts.filter((a?) => (u.show === "all" || (u.show === "active") === alOn(a)) && (!u.sym || a.symbol === cur0.symbol) && (!u.res || a.kind !== "ind" || a.interval === cur0.interval));
  if (u.types.price || u.types.ind) L = L.filter((a?) => a.kind === "ind" ? u.types.ind : u.types.price);
  if (alQ) L = L.filter((a?) => (alertName(a) + " " + alMsg(a) + " " + symInfo(a.symbol).name).toLowerCase().includes(alQ));
  const cmp = (f?, dir?) => (x?, y?) => { const a = f(x), b = f(y); return (a < b ? -1 : a > b ? 1 : 0) * dir; };
  const S = {sym_az:cmp((a?) => symInfo(a.symbol).name, 1), sym_za:cmp((a?) => symInfo(a.symbol).name, -1), name_az:cmp((a?) => alertName(a).toLowerCase(), 1), name_za:cmp((a?) => alertName(a).toLowerCase(), -1),
    msg_az:cmp((a?) => alMsg(a).toLowerCase(), 1), msg_za:cmp((a?) => alMsg(a).toLowerCase(), -1), created_old:cmp((a?) => alCreated(a, idx.get(a)), 1), created_new:cmp((a?) => alCreated(a, idx.get(a)), -1),
    fired_old:cmp((a?) => a.lastFired || 0, 1), fired_new:cmp((a?) => a.lastFired || 0, -1)}[u.sort];
  return S ? L.slice().sort(S) : L;
}
/* situação do alerta na lista (como no TradingView): Ativo, ou parado com o motivo */
function alStopReason(a?, exp?){
  if (exp) return t("Expirado");
  const cp = typeof Cloud !== "undefined" && Cloud.on() ? (Cloud.problems || {})[String(a.id)] : null;
  if (a.active && cp && !/^webhook/i.test(cp)) return t("Parado: {0}", cp);
  if (a.active) return null;
  if (a.stopReason === "once" || (a.once && a.lastFired && a.stopReason !== "manual")) return t("Disparou (uma vez)");
  if (a.stopReason === "all") return t("Parado (pausar todos)");
  return t("Parado manualmente");
}
function alStatusHtml(a?, exp?){ const r = alStopReason(a, exp);
  return r ? '<span class="ast off" title="' + escH(r) + '">' + escH(r) + "</span> " : '<span class="ast on">' + escH(t("Ativo")) + "</span> "; }
// @ts-expect-error -- troca de propósito a função global de outra parte (o app é um script só)
renderAlerts = function(){
  if (indAlertsSync()) save();
  alBars(); const u = alUi(), ul = $("alList"); ul.innerHTML = "";
  alTabsDraw(); alBadge();
  $("alListBox").hidden = alTab !== "list"; $("alLogBox").hidden = alTab !== "log";
  if (!store.alerts.length){ const li = document.createElement("li"); li.className = "none"; li.innerHTML = ui.empty("bell", t("Nenhum alerta ainda"), t("O app avisa quando o preço chegar no valor que você escolher."), ui.btn(t("Criar alerta"), {icon:"plus"})); li.querySelector("button").onclick = alertNew; ul.appendChild(li); }
  else { const L = alSorted(); if (!L.length) ul.innerHTML = '<li class="empty"><span class="d">' + t("Nenhum alerta com esses filtros.") + "</span></li>";
    L.forEach((a?) => {
      const exp = alertExpired(a), li: any = document.createElement("li"); li.className = "al2" + (!a.active || exp ? " off" : "") + (selAlert === a ? " sel" : "");
      const d = (quotes[a.symbol] && quotes[a.symbol].dec) || decFor(a.price);
      const head = document.createElement("div"); head.className = "h";
      if (u.cols.name){ const n = document.createElement("b"); n.className = "an"; n.textContent = alertName(a); head.appendChild(n); }
      else { const n = document.createElement("b"); n.className = "an"; n.innerHTML = a.kind === "ind" ? escH(a.title || t("Indicador")) : (COND_ICO[a.cond] ? COND_ICO[a.cond]() : "") + " " + fmt(a.price, d); head.appendChild(n); }
      const acts = document.createElement("span"); acts.className = "acts";
      const mk = (icon?, title?, fn?) => ui.node(ui.icon(icon, t(title), {sm:true}), fn);
      acts.append(mk(alOn(a) ? "pause" : "play", alOn(a) ? "Pausar" : "Reiniciar", () => alOn(a) ? (a.active = false, a.stopReason = "manual", alDone(a)) : alRestart(a)), mk("pencil-simple", "Editar", () => openAlertDlg({edit:a})), mk("dots-three", "Mais opções", (b?) => { if (reopenSame(b)){ popClosed.el = null; return; } const r = b.getBoundingClientRect(); alCtx(a, r.right - 240, r.bottom + 4); }));
      head.appendChild(acts); li.appendChild(head);
      if (u.cols.msg && alMsg(a)){ const m = document.createElement("div"); m.className = "amsg"; m.textContent = alMsg(a); li.appendChild(m); }
      const info = document.createElement("div"); info.className = "d";
      if (u.cols.logo) info.appendChild(symLabel(a.symbol, {size:14, ex:false})); else { const s0 = document.createElement("span"); s0.textContent = symInfo(a.symbol).name; info.appendChild(s0); }
      const rest = document.createElement("span"); rest.className = "rest";
      rest.innerHTML = (a.kind === "ind" && a.interval ? " · " + escH(ivLabel(a.interval)) : "") + " " + (u.cols.ico ? cloudIcon(a) : "") +
        alStatusHtml(a, exp) + (a.tv ? '<span class="tag tv">TradingView</span> ' : "") +
        (a.kind !== "ind" && !feedOf(a.symbol) ? '<span class="tag nf">' + t("sem fonte de dados") + "</span> " : "") +
        (u.cols.last && a.lastFired ? '<span class="lf">' + escH(new Date(a.lastFired).toLocaleString(LOCALE, {dateStyle:"short", timeStyle:"short"})) + "</span>" : "");
      info.appendChild(rest); li.appendChild(info);
      li._al = a;   /* dica rica ao passar o mouse (como no TradingView): ver alTipShow */
      /* clicar não troca o ativo do gráfico (diferente do TradingView): "Abrir no gráfico" fica no botão direito */
      li.addEventListener("dblclick", () => openAlertDlg({edit:a}));
      li.addEventListener("contextmenu", (e?) => { e.preventDefault(); e.stopPropagation(); alCtx(a, e.clientX, e.clientY); });
      ul.appendChild(li);
    }); }
  /* registro */
  /* até 1000 da nuvem + 1000 locais; desenha aos poucos ("Mostrar mais") para a janela abrir rápido */
  const hid = new Set(store.alHide || []), all = alLogAll().filter((e?) => !hid.has(e.key)), lgAll = (alLogAid ? all.filter((e?) => String(e.aid) === String(alLogAid)) : all).slice(0, 2000), lg = lgAll.slice(0, alLogShow), chip: any = document.querySelector("#alLogBox .al-chip");
  if (chip){ const fa = alLogAid && store.alerts.find((a?) => String(a.id) === String(alLogAid)); chip.hidden = !alLogAid;
    if (alLogAid){ chip.innerHTML = "<span></span>" + ui.icon("x", t("Todos os alertas"), {sm:true}); chip.firstChild.textContent = t("Disparos de: {0}", fa ? alertName(fa) : t("alerta removido")); chip.lastChild.onclick = () => { alLogAid = null; renderAlerts(); }; } }
  const box = $("alLog"); box.innerHTML = typeof Cloud !== "undefined" && Cloud.state === "err" ? '<div class="clerr">' + ph("cloud") + " " + escH(Cloud.err) + "</div>" : "";
  let day = "";
  lg.forEach((e?) => { const dt = new Date(e.t), dk = dt.toLocaleDateString(LOCALE, {day:"numeric", month:"long"}), a = e.aid ? store.alerts.find((x?) => String(x.id) === String(e.aid)) : null;
    if (dk !== day){ day = dk; const h = document.createElement("div"); h.className = "lday"; h.textContent = dk; box.appendChild(h); }
    const r = document.createElement("div"); r.className = "lrow" + (alUnread(e) ? " unread" : ""); r.dataset.k = e.key;
    r.innerHTML = "<b></b><span></span><small></small>"; r.children[0].textContent = (e.name || (a ? alertName(a) : t("Alerta"))); if (e.cloud) r.children[0].insertAdjacentHTML("beforeend", " " + ph("cloud"));
    r.children[1].textContent = e.text;
    /* 0.45.0: operação da corretora (sent "trade:tipo"): ícone do tipo e o título da operação no lugar do nome do alerta */
    const trk = /(?:^|,)trade:(\w+)/.exec(String(e.sent || ""));
    if (trk){ const k = e.text.indexOf(": "), ic: Record<string, string> = {buy:"trend-up", sell:"trend-down", tp:"target", sl:"warning-octagon", liq:"warning-octagon", cancel:"x-circle", close:"stop-circle", fill:"check-circle"};
      r.children[0].className = "ltr " + trk[1]; r.children[0].innerHTML = ph(ic[trk[1]] || "arrows-down-up"); r.children[0].appendChild(document.createTextNode(k > 0 ? e.text.slice(0, k) : t("Operação")));
      if (e.cloud) r.children[0].insertAdjacentHTML("beforeend", " " + ph("cloud")); if (k > 0) r.children[1].textContent = e.text.slice(k + 2); }
    /* webhook configurado: destaque com o resultado da entrega (como no TradingView) */
    const hk = String(e.sent || "").split(",").find((x?) => /^webhook/.test(x));
    if (hk){ const okH = hk === "webhook", hd = document.createElement("div"); hd.className = "lhook " + (okH ? "ok" : "bad");
      hd.innerHTML = ph(okH ? "check-circle" : "warning") + " <span></span>"; hd.lastChild.textContent = okH ? t("Webhook entregue com sucesso") : t("Falha no webhook: {0}", hk.slice(8) || "?"); r.insertBefore(hd, r.children[2]); }
    const sm = r.querySelector("small"), sym = a && a.noSym ? null : e.sym || (a && a.symbol); if (sym){ sm.appendChild(symLabel(sym, {size:13, ex:false})); }
    sm.appendChild(document.createTextNode((e.iv ? ", " + ivLabel(e.iv) : a && a.interval ? ", " + ivLabel(a.interval) : "") + " • " + dt.toLocaleTimeString(LOCALE)));
    r.title = [e.name || (a && alertName(a)) || "", e.text, a ? t("Condição: {0}", a.kind === "ind" ? (a.title || "") : t(COND[a.cond] || "Cruzar") + " " + fmt(a.price, decFor(a.price))) : "", a && a.created ? t("Criado: {0}", new Date(a.created).toLocaleString(LOCALE)) : "", t("Disparado: {0}", dt.toLocaleString(LOCALE))].filter(Boolean).join("\n");
    r.addEventListener("mouseenter", () => { if (r.classList.contains("unread")) alMarkRead(e.key, e); });
    r.addEventListener("contextmenu", (ev?) => { ev.preventDefault(); ev.stopPropagation();
      menu(ev.clientX, ev.clientY, [["", () => a && openAlertDlg({edit:a}), {html:ph("gear") + " " + escH(t("Editar alerta…")), disabled:!a}],
        ["", () => sym && setSymbol(P.selected, sym), {html:ph("chart-line") + " " + escH(t("Abrir no gráfico")), disabled:!sym}],
        ["", () => a && alShowLog(a), {html:ph("list-bullets") + " " + escH(t("Ver só os disparos deste alerta")), disabled:!a}],
        ["", () => { if (e.cloud){ toast(t("Registro"), t("Entradas da nuvem ficam no servidor; esta foi escondida neste aparelho.")); alMarkRead(e.key); (store.alHide = store.alHide || []).push(e.key); save(); renderAlerts(); return; }
          store.alertLog = store.alertLog.filter((l?) => "l" + l.t + l.text !== e.key); save(); renderAlerts(); }, {html:ph("trash") + " " + escH(t("Remover esta entrada"))}]]); });
    box.appendChild(r);
  });
  if (lgAll.length > lg.length){ box.appendChild(ui.node(ui.btn(t("Mostrar mais ({0} de {1})", lg.length, lgAll.length), {cls:"lmore"}), () => { alLogShow += 300; renderAlerts(); })); }
  if (!box.querySelector(".lrow")) box.insertAdjacentHTML("beforeend", '<div class="lempty">' + t("Nenhum disparo ainda.") + "</div>");
};

/* ---------- cartões de alerta (canto inferior esquerdo do gráfico) ---------- */
let alCards = [], alCollapsed = false;
function alCardsBox(){
  let b = $("alCards"); if (b) return b;
  b = document.createElement("div"); b.id = "alCards"; document.body.appendChild(b);
  addEventListener("resize", alCardsPlace); return b;
}
function alCardsPlace(){ const b = $("alCards"), g = $("gridWrap"); if (!b || !g) return; const r = g.getBoundingClientRect();
  b.style.left = r.left + 12 + "px"; b.style.bottom = Math.max(8, innerHeight - r.bottom + 12) + "px"; b.style.maxHeight = Math.max(120, r.height - 24) + "px"; }
function alCard(title?, text?, a?, key?, evT?){
  if (!key){ const l = (store.alertLog || [])[0]; key = l && l.text === text ? "l" + l.t + l.text : "x" + Date.now() + text; }
  /* mesmo disparo pela nuvem e pelo app: um cartão só (origens diferentes, mesmo texto, horários próximos) */
  if (alCards.some((c?) => c.key === key || (c.text === text && c.key[0] !== key[0] && Math.abs(c.t - (evT || Date.now())) < 120000))) return;
  alCards.push({key, title, text, a, t:evT || Date.now(), sym:a ? (a.noSym ? null : a.symbol) : (store.alertLog[0] && store.alertLog[0].sym)});
  alCardsDraw();
  /* 0.51.0 (Configurações do gráfico › Alertas): esconder os avisos sozinhos depois de 15 s (continuam no registro) */
  if (store.alAutoHide) setTimeout(() => { const k = alCards.findIndex((c?) => c.key === key); if (k >= 0){ alCards.splice(k, 1); alCardsDraw(); } }, 15000);
}
/* lido no registro: some o cartão do mesmo disparo (mesma chave, ou mesmo texto com horário próximo) */
function alCardDrop(key?, e?){ const n = alCards.length; e = e || alKeyInfo(key);
  let i = alCards.findIndex((c?) => c.key === key);
  if (i < 0 && e) i = alCards.findIndex((c?) => c.text === e.text && Math.abs(c.t - e.t) < 120000);
  if (i >= 0) alCards.splice(i, 1); if (alCards.length !== n) alCardsDraw(); }
function alCardsClear(){ alCards = []; alCardsDraw(); }
/* "Mostrar mais / mostrar menos" com deslizamento suave: ao abrir, cada cartão sai de trás do da frente
   até o seu lugar; ao fechar, os cartões descem para trás do da frente e só então a pilha é montada */
function alCardsToggle(){
  const b = alCardsBox(), rect = (el?) => el.getBoundingClientRect(), D = 280, ease = "cubic-bezier(.2,.8,.2,1)";
  const cards = () => [...b.querySelectorAll(".alc")];
  const anim = (el?, kf?) => { try { return el.animate(kf, {duration:D, easing:ease, fill:"both"}); } catch(e) { return null; } };
  if (alCollapsed){
    const front = b.querySelector(".alc.front"), f0 = front ? rect(front) : null;
    alCollapsed = false; alCardsDraw();
    if (!f0) return;
    const L = cards(), n = L.length;
    L.forEach((el?, i?) => { const r = rect(el), last = i === n - 1, dy = f0.top - r.top + (last ? 0 : Math.min(2, n - 1 - i) * 8);
      if (Math.abs(dy) < 1) return;
      const a = anim(el, [{transform:"translateY(" + dy + "px) scaleX(" + (last ? 1 : .94) + ")", opacity:last ? 1 : .35}, {transform:"none", opacity:1}]);
      if (a) a.onfinish = () => a.cancel(); });
    return;
  }
  const L = cards(), n = L.length; if (n < 2){ alCollapsed = true; alCardsDraw(); return; }
  const f = rect(L[n - 1]); let left = n - 1;
  L.slice(0, -1).forEach((el?, i?) => { const r = rect(el), k = n - 1 - i, dy = f.top - r.top + Math.min(2, k) * 8;
    el.style.zIndex = String(n - k);
    const a = anim(el, [{transform:"none", opacity:1}, {transform:"translateY(" + dy + "px) scaleX(" + (k <= 2 ? 1 - k * .04 : .9) + ")", opacity:k <= 2 ? .6 : 0}]);
    if (!a){ left = 0; return; }
    a.onfinish = () => { if (--left <= 0){ alCollapsed = true; alCardsDraw(); } }; });
  L[n - 1].style.zIndex = String(n + 1); L[n - 1].style.position = "relative";
  if (!left){ alCollapsed = true; alCardsDraw(); }
}
function alCardsDraw(){
  const b = alCardsBox(); alCardsPlace(); const seen = new Set([...b.querySelectorAll(".alc")].map((x?) => x.dataset.k)); b.innerHTML = ""; b.hidden = !alCards.length; if (!alCards.length) return;
  /* mais recente embaixo, os mais antigos acima, na ordem em que chegaram (disparos da nuvem podem chegar fora de ordem) */
  alCards.sort((x?, y?) => x.t - y.t);
  const stk = alCollapsed && alCards.length > 1;
  b.classList.toggle("col", stk);
  if (alCards.length > 1){
    /* como no TradingView: "Mostrar mais (n)" / "Mostrar menos" e um X que fecha todos */
    const h = document.createElement("div"); h.className = "alc-top";
    h.innerHTML = ui.btn("", {sm:true, cls:"tg"}) + ui.icon("x", t("Fechar"), {sm:true, kind:"plain", cls:"ca"});
    h.children[0].innerHTML = escH(t(alCollapsed ? "Mostrar mais" : "Mostrar menos")) + (alCollapsed ? " <b>" + (alCards.length - 1) + "</b>" : "");
    h.children[0].onclick = alCardsToggle;
    h.children[1].title = t("Fechar todos"); h.children[1].onclick = alCardsCloseAll;
    b.appendChild(h);
  }
  const mk = (c?, back?) => {
    const d = document.createElement("div"); d.className = "alc" + (back ? " back" : ""); d.dataset.k = c.key;
    d.innerHTML = '<div class="ic">' + ph("alarm") + '</div><div class="bd"><div class="h"><span class="hl"></span><small></small></div><div class="nm"></div><div class="tx"></div></div>' + ui.icon("x", t("Fechar"), {sm:true, cls:"x"});
    const h = d.querySelector(".hl"); h.textContent = t("Alerta em") + " "; if (c.sym){ const ch = document.createElement("span"); ch.className = "chip"; ch.appendChild(symLabel(c.sym, {size:14, ex:false})); h.appendChild(ch); }
    const nm: any = d.querySelector(".nm"); nm.textContent = c.title || ""; nm.hidden = !c.title || c.title === c.text;
    d.querySelector(".tx").textContent = c.text; d.querySelector("small").textContent = new Date(c.t).toLocaleTimeString(LOCALE);
    /* 0.48.2: sem o ativo no alerta, some a linha "Alerta em" e o cartão fica mais baixo; o horário vai para a primeira linha */
    if (!c.sym){ const hd = d.querySelector(".h"), sm = d.querySelector("small"), first = !nm.hidden ? nm : d.querySelector(".tx");
      sm.classList.add("tm"); first.classList.add("withtm"); first.appendChild(sm); hd.remove(); d.classList.add("nosym"); }
    d.querySelector(".x").onclick = (e?) => { e.stopPropagation(); alMarkRead(c.key, {text:c.text, t:c.t}); };
    if (!seen.has(c.key)) d.classList.add("in");
    return d;
  };
  if (stk){
    /* recolhidos: cascata com até 3 cartões — o mais recente na frente e os anteriores por trás, deslizando para baixo */
    const w = document.createElement("div"); const L = alCards.slice(-3); w.className = "alstk n" + L.length;
    L.slice(0, -1).reverse().forEach((c?, k?) => { const g = mk(c, true); g.classList.add("g" + (k + 1)); w.appendChild(g); });
    const top = mk(L[L.length - 1]); top.classList.add("front"); w.appendChild(top); b.appendChild(w);
  } else alCards.forEach((c?) => b.appendChild(mk(c)));
  b.scrollTop = b.scrollHeight;
}

/* ---------- linha do alerta no gráfico: caixa com o nome ao passar o mouse (fica enquanto selecionada); cursor de mover ---------- */
function alLineBox(pane?){
  const a = pane._hovAlert || (selAlert && selAlert.symbol === pane.slot.symbol ? selAlert : null);
  let bx = pane._alBox;
  if (!a || !pane.series || posHidden){ if (bx) bx.hidden = true; return; }
  const y = pane.series.priceToCoordinate(a.price); if (y == null){ if (bx) bx.hidden = true; return; }
  if (!bx){ bx = pane._alBox = document.createElement("div"); bx.className = "albox"; bx.innerHTML = "<span></span>" + ui.icon("trash", t("Remover"), {sm:true}); pane.body.appendChild(bx);
    bx.addEventListener("pointerdown", (e?) => e.stopPropagation());
    bx.querySelector("button").addEventListener("click", (e?) => { e.stopPropagation(); const al = bx._a; if (al) removeAlert(al); bx.hidden = true; });
    bx.addEventListener("dblclick", (e?) => { e.stopPropagation(); if (bx._a) openAlertDlg({edit:bx._a}); }); }
  bx._a = a; bx.hidden = false; bx.firstChild.textContent = alertName(a);
  bx.style.top = Math.round(y - 12) + "px"; bx.style.left = Math.round(pane.body.clientWidth * .14) + "px";
}
(function(){
  const hov = (pane?, a?) => { if (pane._hovAlert !== a){ pane._hovAlert = a; alLineBox(pane); } };
  document.addEventListener("pointermove", (e?) => {
    if (typeof tool === "undefined" || tool !== "cursor") return;
    panes.forEach((p?) => { if (!p || !p.body || !p.series) return; const r = p.body.getBoundingClientRect(), inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      const onBox = e.target.closest && e.target.closest(".albox");
      if (onBox && p._alBox && p._alBox.contains(e.target)) return;
      const a = inside && !(p.hit && p.hit(e.clientX - r.left, e.clientY - r.top)) ? p.hitAlert(e.clientX - r.left, e.clientY - r.top) : null;
      p.body.classList.toggle("alhov", !!a); hov(p, a); });
  }, {passive:true});
  /* acompanha o preço da linha (rolagem, zoom, arrasto) enquanto a caixa estiver à vista */
  const tick = () => { panes.forEach((p?) => { if (p && (p._hovAlert || (selAlert && p.slot && selAlert.symbol === p.slot.symbol) || (p._alBox && !p._alBox.hidden))) alLineBox(p); }); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
})();

/* ======================================================================
   0.36.23 — dica do alerta na lista, como no TradingView:
   título com os valores das entradas do indicador salvo no alerta, condição, ativo e tempo, status, criado e último disparo.
   ====================================================================== */
const _pineMeta = new Map();
function pineMetaOf(src?){
  if (!src) return Promise.resolve([]); if (_pineMeta.has(src)) return _pineMeta.get(src);
  const pr = (async () => { try { return await pineInputsMeta(src); } catch(e) { return []; } })();
  _pineMeta.set(src, pr); return pr;
}
function alTipVal(v?){ if (v == null || v === "") return ""; if (typeof v === "number") return String(+v.toFixed(8)); const s = String(v);
  if (/^[A-Z0-9_]+:[A-Z0-9_.!]+$/i.test(s)) return s.split(":").pop(); return s; }
async function alTipTitle(a?){
  const sn = a.ind || {}, p = sn.params || {};
  if (sn.type === "pine"){ const meta = await pineMetaOf(p.src), iv = p.inputs || {};
    const vals = meta.filter((m?) => m.type !== "bool" && m.type !== "color").map((m?) => alTipVal(m.id in iv ? iv[m.id] : m.defval)).filter(Boolean);
    return (p._title || a.title || "Pine") + (vals.length ? " (" + vals.join(", ") + ")" : ""); }
  const T = sn.type && typeof IND_TYPES !== "undefined" && IND_TYPES[sn.type];
  if (T){ const vals = T.schema.filter((x?) => !["hidden", "bool", "color"].includes(x[2])).map((x?) => alTipVal(p[x[0]] != null ? p[x[0]] : x[3])).filter(Boolean);
    return T.name + (vals.length ? " (" + vals.join(", ") + ")" : ""); }
  return a.title || t("Indicador");
}
let _alTipT = 0, _alTipLi = null;
function alTipHide(){ clearTimeout(_alTipT); _alTipLi = null; const b = document.querySelector(".altip"); if (b) b.remove(); }
async function alTipShow(li?){
  const a = li._al; if (!a) return; const exp = alertExpired(a), d = (quotes[a.symbol] && quotes[a.symbol].dec) || decFor(a.price);
  const row = (k?, v?, cls?) => '<div class="r"><span>' + escH(k) + '</span><b' + (cls ? ' class="' + cls + '"' : "") + ">" + v + "</b></div>";
  const fmtT = (x?) => escH(new Date(x).toLocaleString(LOCALE, {day:"2-digit", month:"short", hour:"2-digit", minute:"2-digit", second:"2-digit"}));
  const head = a.kind === "ind" ? await alTipTitle(a) : alertMsg(a);
  if (_alTipLi !== li) return;
  const st = exp ? [t("Expirado"), "nf"] : !a.active ? [t("Parado"), "off"] : [t("Ativo"), "on"];
  const html = '<div class="tt">' + escH(alertName(a)) + "</div>" +
    (a.kind === "ind" ? '<div class="cond">' + ph("function") + " " + escH(head) + '</div><div class="sub">' + escH(t("Qualquer chamada de função de alerta()")) + "</div>"
      : '<div class="cond">' + (COND_ICO[a.cond] ? COND_ICO[a.cond]() : "") + " " + escH(head) + "</div>") +
    row(t("Símbolo"), escH(a.symbol || "")) + (a.kind === "ind" && a.interval ? row(t("Intervalo"), escH(ivDesc ? ivDesc(a.interval) : ivLabel(a.interval))) : "") +
    row(t("Status"), escH(st[0]), st[1]) + (a.created ? row(t("Criado"), fmtT(a.created)) : "") + (a.lastFired ? row(t("Último acionamento"), fmtT(a.lastFired)) : "") +
    (alMsg(a) ? '<div class="msg">' + escH(alMsg(a)) + "</div>" : "");
  let b: any = document.querySelector(".altip"); if (!b){ b = document.createElement("div"); b.className = "altip"; document.body.appendChild(b); }
  b.innerHTML = html; const r = li.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight;
  const left = r.left - w - 10 >= 6 ? r.left - w - 10 : Math.min(innerWidth - w - 6, r.right + 10);
  b.style.left = left + "px"; b.style.top = Math.max(6, Math.min(innerHeight - h - 6, r.top)) + "px";
}
document.addEventListener("pointerover", (e?) => { if (e.pointerType === "touch") return; const li = e.target.closest && e.target.closest("#alList li.al2");
  if (li === _alTipLi) return; alTipHide(); if (!li) return; _alTipLi = li; _alTipT = setTimeout(() => alTipShow(li), 450); });
document.addEventListener("pointerdown", alTipHide, true); window.addEventListener("blur", alTipHide);
