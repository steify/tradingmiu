/* ===================== Comunidade (0.48.0 → 0.49.0) =====================
   0.48.0 — , no modelo da comunidade do TradingView: ideias e "Minds", perfil com bio, mensagens
   diretas, indicadores publicados (código aberto) que aparecem na janela de indicadores marcados como de terceiros.
   0.49.0 — conferido no TradingView (página de script, perfil público e menu do avatar):
   - Comunidade e Chat são botões separados no pé da barra da direita; o Chat tem a contagem de mensagens novas.
   - A Comunidade abre como página inteira (no lugar dos gráficos, como uma aba), no visual do TradingView: grade de cartões
     com prévia, página do script com "Gráfico | Código-fonte", "Adicionar aos favoritos", "Usar no gráfico", foguete
     "Impulsionar", autor com "Seguir", descrição e aviso de terceiros ao lado.
   - Sem nota de 1 a 5: só impulsionar; favoritar um script conta como impulso.
   - Notificações: impulsos, favoritos, comentários, seguidores e pedidos de amizade (sino na página e aviso na hora).
   - Todo usuário cadastrado já tem perfil público (o servidor cria com apelido gerado do nome): seguir, adicionar como
     amigo e mandar mensagem; no próprio perfil, bio e publicações.
   - Foto do usuário redonda no canto esquerdo da barra de cima (ao lado do ativo), com menu no estilo do TradingView.
   Android: a Comunidade continua em tela cheia (Perfil › Comunidade / Mensagens). */

type ComView = { tab: "ideas" | "scripts" | "people" | "notes" | "dm" | "profile"; sub?: string; id?: string; handle?: string; feedTab?: string; symOnly?: boolean; edit?: any; q?: string };
let comV: ComView = { tab: "ideas", feedTab: "recent" }, comMe: any = null, comUnread = 0, comNotes = 0, comDmPoll: any = 0;
const comBack: ComView[] = [];
let chatV: { handle?: string } = {};
const comLogged = () => !!(window.tmAuth && tmAuth.user && tmAuth.authed);
async function comApi(path: string, method: ApiOpt["method"] = "GET", body?: any): Promise<any> {
  if (!comLogged()) throw new Error(t("Entre na sua conta para usar a comunidade."));
  const r: any = await tmAuth.authed("/community" + path, body !== undefined ? { method, body } : { method });
  if (!r || !r.ok){ const m = r && r.data && (Array.isArray(r.data.message) ? r.data.message.join(", ") : r.data.message); throw new Error(m || t("Falha ao falar com o servidor ({0}).", r ? r.status : "?")); }
  return r.data;
}
const comErr = (e: any) => toast(t("Comunidade"), String((e && e.message) || e));
function comAgo(ts: any): string { const d = (Date.now() - new Date(ts).getTime()) / 1000; if (!isFinite(d)) return "";
  if (d < 60) return t("agora"); if (d < 3600) return t("{0} min", Math.floor(d / 60)); if (d < 86400) return t("{0} h", Math.floor(d / 3600)); if (d < 86400 * 30) return t("{0} d", Math.floor(d / 86400));
  try { return new Date(ts).toLocaleDateString(LOCALE); } catch (_) { return ""; } }
/* texto do usuário: escapado, com quebras de linha, links clicáveis (https) e @apelido */
function comText(s: string): string {
  return escH(String(s || "")).replace(/https:\/\/[^\s<]+/g, (u) => '<a href="' + u + '" target="_blank" rel="noopener nofollow ugc">' + u + "</a>")
    .replace(/(^|\s)@([A-Za-z0-9_]{3,20})\b/g, '$1<a class="com-at" data-h="$2">@$2</a>').replace(/\n/g, "<br>"); }
function comAva(u: any, sz = 32): string { const n = String(u.name || u.handle || "?"), ini = escH(n.trim().charAt(0).toUpperCase() || "?");
  return u.avatar ? '<img class="com-ava" style="width:' + sz + "px;height:" + sz + 'px" src="' + escH(u.avatar) + '" alt="" loading="lazy" referrerpolicy="no-referrer">'
    : '<span class="com-ava ini" style="width:' + sz + "px;height:" + sz + "px;font-size:" + Math.round(sz * 0.45) + 'px">' + ini + "</span>"; }
function comWho(u: any, sz = 28): string { return '<a class="com-user" data-h="' + escH(u.handle) + '">' + comAva(u, sz) + "<b>" + escH(u.name || u.handle) + "</b>" + (u.staff ? '<span class="com-staff">' + escH(t("Equipe")) + "</span>" : "") + '<span class="com-h">@' + escH(u.handle) + "</span></a>"; }
function comBy(u: any): string { return '<a class="cg-by" data-h="' + escH(u.handle) + '"><span>' + escH(t("por")) + " " + escH(u.handle) + "</span></a>"; }
const COM_BIAS: Record<string, [string, string]> = { long: ["Long", "up"], short: ["Short", "dn"], neutral: ["Neutro", "neu"], edu: ["Educação", "edu"] };
const comBoost = (tp: string, x: any, big = false) => '<button class="ghost com-boost' + (x.liked ? " on" : "") + (big ? " big" : "") + '" data-like="' + tp + ":" + escH(x.id) + '" title="' + escH(x.liked ? t("Você impulsionou") : t("Impulsionar")) + '">' + ph("rocket-launch") + "<span>" + (Number(x.likes) || 0) + "</span></button>";
function comGo(v: ComView, push = true): void { if (push) comBack.push(comV); comV = v; comRender(); }
function comBackGo(): boolean { const v = comBack.pop(); if (!v) return false; comV = v; comRender(); return true; }
const comImgUrl = (kind: string, id: string) => tmAuth.api + "/community/" + kind + "/" + id + "/image";

/* ---------- página da Comunidade (Windows: no lugar dos gráficos; Android: tela cheia) ---------- */
function comBox(): HTMLElement | null { return window.TM_MOBILE ? $("comMobile") : $("comPage"); }
/* 0.49.1: no Windows a Comunidade/perfil abre numa aba de verdade, ao lado das abas de layout (como no TradingView
   Desktop), em vez de ficar por cima de um gráfico. Sem barra de abas (site no navegador), continua por cima, com o X. */
const comTab = { open: false, active: false, title: "" };
const comTabMode = () => { const tb = $("titlebar"); return !window.TM_MOBILE && !!tb && getComputedStyle(tb).display !== "none" && !!$("tabs"); };
function comSetTitle(s: string): void { comTab.title = s; const el = document.querySelector("#tabs .comtab span"); if (el) el.textContent = s; const tb = document.querySelector("#tabs .comtab") as HTMLElement | null; if (tb) tb.title = s; }
function comTabRender(box: HTMLElement): void {
  if (!comTab.open || !comTabMode()) return;
  box.querySelectorAll(".tab.on").forEach((x) => { if (comTab.active) x.classList.remove("on"); });
  const tb = document.createElement("div"); tb.className = "tab comtab" + (comTab.active ? " on" : ""); tb.title = comTab.title || t("Comunidade");
  tb.innerHTML = ph("users") + "<span></span>"; (tb.querySelector("span") as HTMLElement).textContent = comTab.title || t("Comunidade");
  const x = document.createElement("span"); x.className = "tx"; x.textContent = "×"; x.title = t("Fechar aba"); tb.appendChild(x);
  x.addEventListener("click", (e) => { e.stopPropagation(); comPageClose(); });
  tb.addEventListener("auxclick", (e) => { if ((e as MouseEvent).button === 1) comPageClose(); });
  tb.addEventListener("click", () => { if (!comTab.active) comPageShow(); });
  box.appendChild(tb);
}
window.tmComTabActive = () => comTab.open && comTab.active && comTabMode();
function comPagePlace(): void {
  const pg = $("comPage"); if (!pg || pg.style.display === "none") return;
  const tb = $("titlebar"), rail = $("siderail"), aside = rail && rail.closest("aside");
  const top = tb && getComputedStyle(tb).display !== "none" ? tb.getBoundingClientRect().bottom : 0;
  /* cobre tudo menos a barra da direita; com o Chat aberto, ele fica visível ao lado */
  let right = innerWidth; const side = !!store.sideOpen;   /* painel da direita aberto (lista, alertas, chat…) continua visível, como no TradingView */
  if (side && aside){ const r = (aside as HTMLElement).getBoundingClientRect(); if (r.width) right = r.left; } else if (rail){ const r = rail.getBoundingClientRect(); if (r.width) right = r.left; }
  pg.style.top = top + "px"; pg.style.width = Math.max(320, right) + "px";
}
function comPageOpen(v?: ComView): void {
  if (window.TM_MOBILE){ comOpenMobile(v ? v.tab : "ideas", v); return; }
  let pg = $("comPage"); if (!pg){ pg = document.createElement("div"); pg.id = "comPage"; pg.className = "com-page"; document.body.appendChild(pg); addEventListener("resize", comPagePlace); }
  if (v){ comBack.length = 0; comV = v; } comMe = null;
  comTab.open = true; comPageShow(); comRender();
}
/* mostra a aba da comunidade (sem recarregar) */
function comPageShow(): void {
  const pg = $("comPage"); if (!pg) return comPageOpen();
  comTab.active = true; pg.style.display = "flex"; document.body.classList.add("com-open"); comPagePlace(); comSyncRail();
  if (comTabMode() && typeof renderTabs === "function") renderTabs();
}
/* volta aos gráficos, mas deixa a aba da comunidade aberta */
function comPageHide(): void {
  const pg = $("comPage"); if (pg) pg.style.display = "none"; document.body.classList.remove("com-open"); comTab.active = false; comSyncRail();
  if (comTabMode() && typeof renderTabs === "function") renderTabs();
}
function comPageClose(): void { comTab.open = false; comPageHide(); }
const comPageIsOpen = () => { const b = comBox(); return !!b && b.style.display !== "none" && b.style.display !== ""; };

function comRender(): void {
  const box = comBox(); if (!box) return;
  const M = !!window.TM_MOBILE, TABM = comTabMode();
  const nav: [string, string, string][] = [["ideas", t("Ideias"), "lightbulb"], ["scripts", t("Scripts"), "brackets-curly"], ["people", t("Pessoas"), "users"]];
  if (M) nav.push(["dm", t("Mensagens"), "chat-circle-dots"]);
  const meBtn = comMe && comMe.handle ? '<button class="ghost cp-me" id="cpMeBtn" title="' + escH(t("Meu perfil")) + '">' + comAva(comMe, 28) + "</button>" : '<button class="ghost cp-me" id="cpMeBtn" title="' + escH(t("Meu perfil")) + '">' + ph("user-circle") + "</button>";
  box.innerHTML = (TABM ? "" : '<div class="cp-top">' + (M ? '<button class="ghost com-x" id="comClose">' + ph("caret-left") + "</button>" : "") +
    '<span class="cp-brand">' + ph("users") + "<b>" + escH(t("Comunidade")) + "</b></span>" +
    '<nav class="cp-nav">' + nav.map(([k, l, ic]) => '<button data-t="' + k + '" class="' + (comV.tab === k ? "on" : "") + '">' + ph(ic) + "<span>" + escH(l) + "</span>" + (k === "dm" && comUnread ? '<i class="com-badge">' + comUnread + "</i>" : "") + "</button>").join("") + "</nav>" +
    '<span class="cp-sp"></span>' +
    '<button class="ghost cp-ic" id="cpBell" title="' + escH(t("Notificações")) + '">' + ph("bell-simple") + (comNotes ? '<i class="com-badge">' + comNotes + "</i>" : "") + "</button>" +
    (!M ? '<button class="ghost cp-ic" id="cpChat" title="' + escH(t("Mensagens")) + '">' + ph("chat-circle-dots") + (comUnread ? '<i class="com-badge">' + comUnread + "</i>" : "") + "</button>" : "") +
    meBtn + (!M ? '<button class="ghost cp-ic" id="comClose" title="' + escH(t("Fechar a comunidade (voltar aos gráficos)")) + '">' + ph("x") + "</button>" : "") +
    "</div>") + '<div class="cp-scroll com-body"><div class="cp-wrap"></div></div>';
  const body = box.querySelector(".cp-wrap") as HTMLElement;
  box.querySelectorAll(".cp-nav button").forEach((b) => ((b as HTMLElement).onclick = () => { comBack.length = 0; comGo({ tab: (b as HTMLElement).dataset.t as any, feedTab: "recent" }, false); }));
  const cx = $("comClose"); if (cx) cx.onclick = M ? comCloseMobile : comPageClose;
  const bl = $("cpBell"); if (bl) bl.onclick = () => comGo({ tab: "notes" });
  const ch = $("cpChat"); if (ch) ch.onclick = () => chatOpen();
  const mb = $("cpMeBtn"); if (mb) mb.onclick = () => comGo({ tab: "profile" });
  comSetTitle(comTitleOf(comV));
  if (!comLogged() && comV.tab === "notes"){ comNotesView(body).catch(comErr); return; }
  if (!comLogged()){ body.innerHTML = '<div class="com-empty">' + ph("users") + "<p>" + escH(t("A comunidade do TradingMiu: ideias, scripts e conversa entre traders. Entre na sua conta para participar.")) + '</p><button class="active" id="comLogin">' + escH(t("Entrar")) + "</button></div>";
    ($("comLogin") as HTMLElement).onclick = () => tmAuth.login(); return; }
  body.innerHTML = '<p class="note">' + escH(t("Carregando…")) + "</p>";
  const run = async () => {
    if (!comMe){ comMe = await comApi("/me"); comNotes = comMe.notes || 0; comUnread = comMe.unread || 0; const b = $("cpMeBtn"); if (b) b.innerHTML = comAva(comMe, 28); comBadges(); comSetTitle(comTitleOf(comV)); }
    if (comV.tab === "ideas") return comV.sub === "post" ? comPostView(body, comV.id) : comV.sub === "new" ? comComposer(body) : comFeed(body);
    if (comV.tab === "scripts") return comV.sub === "script" ? comScriptView(body, comV.id) : comV.sub === "publish" ? comPublish(body, comV.edit) : comScripts(body);
    if (comV.tab === "people") return comPeople(body);
    if (comV.tab === "notes") return comNotesView(body);
    if (comV.tab === "dm") return comV.handle ? comThread(body, comV.handle, () => comBackGo() || comGo({ tab: "dm" }, false)) : comConvs(body, (h) => comGo({ tab: "dm", handle: h }));
    if (comV.tab === "profile") return comV.sub === "edit" ? comProfileForm(body) : comProfile(body, comV.handle || comMe.handle);
  };
  run().catch((e) => { body.innerHTML = '<p class="ts-err">' + escH(String(e && e.message || e)) + '</p><button id="comRetry">' + escH(t("Tentar de novo")) + "</button>"; const r = $("comRetry"); if (r) r.onclick = comRender; });
  box.onclick = (e: MouseEvent) => { const a = (e.target as Element).closest("[data-h]") as HTMLElement | null; if (a && a.dataset.h && box.contains(a)){ e.preventDefault(); e.stopPropagation(); comGo({ tab: "profile", handle: a.dataset.h }); } };
}
function comTitleOf(v: ComView): string {
  if (v.tab === "profile" && !v.sub) return (v.handle || (comMe && comMe.handle) || t("Perfil")) + " — " + t("Perfil");
  return t("Comunidade") + " — " + ({ ideas: t("Ideias"), scripts: t("Scripts"), people: t("Pessoas"), notes: t("Notificações"), dm: t("Mensagens"), profile: t("Editar perfil") } as Record<string, string>)[v.tab];
}
/* navegação da comunidade dentro da página (no Windows não há barra no topo: a página é uma aba) */
/* 0.49.2: menu lateral à esquerda na página da comunidade (Seguindo, Notificações, Bate-papos,
   Meus posts; Explorar mais: Ideias, Indicadores, Pessoas). O perfil fica sem menu, como lá. */
function comSubnav(body: HTMLElement): void {
  if (!comTabMode()) return;
  const cur = comV.tab === "ideas" && comV.feedTab === "following" ? "following" : comV.tab;
  const item = (k: string, ic: string, l: string, n = 0) => '<button data-t="' + k + '" class="' + (cur === k ? "on" : "") + '">' + ph(ic) + "<span>" + escH(l) + "</span>" + (n ? '<i class="com-badge">' + (n > 99 ? "99+" : n) + "</i>" : "") + "</button>";
  const side = document.createElement("aside"); side.className = "cp-side";
  side.innerHTML = item("following", "check-circle", t("Seguindo")) + item("notes", "bell-simple", t("Notificações"), comNotes + comNewsUnread()) + item("dm", "chat-circle-dots", t("Bate-papos"), comUnread) + item("me", "user", t("Meus posts")) +
    "<h6>" + escH(t("Explorar mais")) + "</h6>" + item("ideas", "lightbulb", t("Ideias")) + item("scripts", "chart-line-up", t("Indicadores")) + item("people", "users", t("Pessoas"));
  side.querySelectorAll("button").forEach((bt) => ((bt as HTMLElement).onclick = () => { const k = (bt as HTMLElement).dataset.t;
    if (k === "dm") return chatOpen(); if (k === "me") return comGo({ tab: "profile" }); comBack.length = 0;
    comGo(k === "following" ? { tab: "ideas", feedTab: "following" } : { tab: k as any, feedTab: "recent" }, false); }));
  const main = document.createElement("div"); main.className = "cp-main"; while (body.firstChild) main.appendChild(body.firstChild);
  const wrap = document.createElement("div"); wrap.className = "cp-2col"; wrap.append(side, main); body.appendChild(wrap);
}
const comBackBtn = (fb: ComView) => { const b = document.createElement("button"); b.className = "ghost com-backb"; b.innerHTML = ph("caret-left") + escH(t("Voltar")); b.onclick = () => comBackGo() || comGo(fb, false); return b; };

/* ---------- ideias ---------- */
function comChartSym(): string { try { return String(P.slots[P.selected].symbol || ""); } catch (_) { return ""; } }
function comPostCard(p: any): string {
  const b = p.bias && COM_BIAS[p.bias], sym = p.symbol ? p.symbol.replace(/^[A-Z0-9_]+:/, "") : "";
  const ex = p.excerpt != null ? p.excerpt + (p.excerpt.length >= 600 ? "…" : "") : p.body;
  return '<div class="cg-card' + (p.kind === "mind" ? " mind" : "") + '" data-post="' + escH(p.id) + '">' +
    (p.kind === "idea" ? '<div class="cg-img">' + (p.hasImage ? '<img loading="lazy" src="' + escH(comImgUrl("posts", p.id)) + '" alt="">' : '<div class="cg-ph">' + ph("chart-line-up") + "<b>" + escH(sym || "—") + "</b></div>") +
      (b ? '<span class="cg-badge ' + b[1] + '">' + escH(t(b[0])) + "</span>" : "") + (sym ? '<a class="cg-sym" data-sym="' + escH(p.symbol) + '">' + escH(sym) + (p.tf ? " · " + escH(p.tf) : "") + "</a>" : "") + "</div>" : "") +
    '<div class="cg-b">' + (p.kind === "idea" ? "<h4>" + escH(p.title) + "</h4>" : "") + '<div class="cg-ex">' + comText(ex) + "</div>" +
    comFoot(p, "post") + "</div></div>"; }
function comDate(ts: any): string { try { return new Date(ts).toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric" }); } catch (_) { return ""; } }
/* rodapé do cartão como no TradingView: "por autor" e a data embaixo; à direita, comentários e o foguete num quadro */
function comFoot(x: any, tp: string): string {
  const upd = x.upd && x.at && new Date(x.upd).getTime() - new Date(x.at).getTime() > 60000;
  return '<div class="cg-foot"><div class="cg-who">' + comBy(x) + '<span class="muted">' + escH((upd ? t("Atualizado") + " " : "") + comDate(upd ? x.upd : x.at)) + '</span></div><span class="cg-acts"><span class="cg-cm">' + ph("chat-teardrop-text") + (Number(x.comments) ? "<b>" + Number(x.comments) + "</b>" : "") + "</span>" + comBoost(tp, x) + "</span></div>"; }
function comBindCards(root: HTMLElement): void {
  root.querySelectorAll(".cg-card[data-post]").forEach((el) => ((el as HTMLElement).onclick = (e) => { if ((e.target as Element).closest("a,button")) return; comGo({ tab: "ideas", sub: "post", id: (el as HTMLElement).dataset.post }); }));
  root.querySelectorAll(".cg-card[data-scr]").forEach((el) => ((el as HTMLElement).onclick = (e) => { if ((e.target as Element).closest("a,button")) return; comGo({ tab: "scripts", sub: "script", id: (el as HTMLElement).dataset.scr }); }));
  root.querySelectorAll("[data-like]").forEach((el) => ((el as HTMLElement).onclick = async (e) => { e.stopPropagation(); const [tp, id] = (el as HTMLElement).dataset.like.split(":"), on = !el.classList.contains("on");
    try { const r = await comApi("/" + tp + "/" + id + "/like", on ? "POST" : "DELETE"); root.querySelectorAll('[data-like="' + tp + ":" + id + '"]').forEach((x) => { x.classList.toggle("on", on); (x.querySelector("span") as HTMLElement).textContent = String(r.likes); (x as HTMLElement).title = on ? t("Você impulsionou") : t("Impulsionar"); }); } catch (er) { comErr(er); } }));
  root.querySelectorAll("[data-sym]").forEach((el) => ((el as HTMLElement).onclick = (e) => { e.stopPropagation(); try { setSymbol(P.selected, (el as HTMLElement).dataset.sym); if (!window.TM_MOBILE) comPageClose(); toast(t("Comunidade"), t("{0} aberto no gráfico selecionado.", (el as HTMLElement).dataset.sym)); } catch (_) {} }));
}
function comHead(title: string, sub?: string, right = ""): string { return '<div class="cp-head"><div><h1>' + escH(title) + "</h1>" + (sub ? '<p class="muted">' + escH(sub) + "</p>" : "") + "</div>" + right + "</div>"; }
async function comFeed(body: HTMLElement): Promise<void> {
  const ft = comV.feedTab || "recent", sym = comChartSym();
  body.innerHTML = comHead(t("Ideias da comunidade"), t("Análises e posts curtos de outros traders. Não é recomendação de investimento."), '<button class="active" id="comNew">' + ph("plus") + escH(t("Publicar ideia")) + "</button>") +
    '<div class="cp-bar"><div class="cp-pills">' + [["recent", t("Recentes")], ["following", t("Seguindo")], ["popular", t("Populares")]].map(([k, l]) => '<button data-f="' + k + '" class="' + (ft === k ? "on" : "") + '">' + escH(l) + "</button>").join("") +
    '</div><label class="com-chk"><input type="checkbox" id="comSymOnly"' + (comV.symOnly ? " checked" : "") + "> " + escH(t("Só do ativo do gráfico ({0})", sym.replace(/^[A-Z0-9_]+:/, "") || "—")) + '</label></div><div class="cg-grid"><p class="note">' + escH(t("Carregando…")) + "</p></div>";
  comSubnav(body);
  body.querySelectorAll("[data-f]").forEach((b) => ((b as HTMLElement).onclick = () => comGo({ ...comV, feedTab: (b as HTMLElement).dataset.f }, false)));
  ($("comNew") as HTMLElement).onclick = () => comGo({ tab: "ideas", sub: "new" });
  ($("comSymOnly") as HTMLInputElement).onchange = (e) => comGo({ ...comV, symOnly: (e.target as HTMLInputElement).checked }, false);
  const qs = (x: string) => "/feed?tab=" + ft + x + (comV.symOnly && sym ? "&symbol=" + encodeURIComponent(sym) : "");
  const L: any[] = await comApi(qs(""));
  const list = body.querySelector(".cg-grid") as HTMLElement;
  list.innerHTML = L.length ? L.map(comPostCard).join("") : '<p class="note">' + escH(ft === "following" ? t("Ninguém que você segue publicou ainda. Siga traders pelo perfil deles.") : t("Nenhuma publicação ainda. Seja o primeiro!")) + "</p>";
  if (L.length >= 20) { const more = document.createElement("button"); more.className = "com-more"; more.textContent = t("Carregar mais"); list.after(more);
    let off = L.length, last = L[L.length - 1].at;
    more.onclick = async () => { const N: any[] = await comApi(qs(ft === "popular" ? "&offset=" + off : "&before=" + encodeURIComponent(last)));
      list.insertAdjacentHTML("beforeend", N.map(comPostCard).join("")); comBindCards(list); off += N.length; if (N.length) last = N[N.length - 1].at; if (N.length < 20) more.remove(); }; }
  comBindCards(list);
}
/* imagem: do gráfico selecionado ou de um arquivo, reduzida a JPEG (o servidor aceita até 600 KB) */
function comShrink(src: CanvasImageSource & { width: number; height: number }): string {
  let k = Math.min(1, 1920 / src.width), out = "";
  for (let q = 0.82; q > 0.3; q -= 0.12){ const cv = document.createElement("canvas"); cv.width = Math.round(src.width * k); cv.height = Math.round(src.height * k);
    (cv.getContext("2d") as CanvasRenderingContext2D).drawImage(src, 0, 0, cv.width, cv.height); out = cv.toDataURL("image/jpeg", q); if (out.length * 0.75 < 590e3) break; k *= 0.85; }
  return out;
}
function comChartImage(): string | undefined { const c: any = typeof chartShot === "function" ? chartShot(panes[P.selected]) : null; return c ? comShrink(c) : undefined; }
function comFileImage(f: File): Promise<string> { return new Promise((res, rej) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(comShrink(im)); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error(t("Imagem inválida."))); }; im.src = u; }); }
/* escolha da imagem: "do gráfico" | "arquivo" | "sem imagem" (com prévia) */
function comImgPicker(box: HTMLElement, def: "chart" | "none" | "keep", keepUrl?: string): () => Promise<string | null | undefined> {
  let mode: string = def, file: string | null = null;
  const draw = () => {
    const im = (k: string, l: string, icon?: string) => ui.btn(l, { sm: true, icon, on: mode === k, data: { im: k } });
    box.innerHTML = '<div class="u-row">' + (keepUrl ? im("keep", t("Manter a atual")) : "") + im("chart", t("Gráfico selecionado"), "chart-line-up") + im("file", t("Enviar imagem…"), "image") + im("none", t("Sem imagem")) + "</div>" +
      '<div class="cp-prev"></div><input type="file" accept="image/png,image/jpeg,image/webp" hidden>';
    box.querySelectorAll("[data-im]").forEach((b) => { (b as HTMLElement).onclick = () => { const m = (b as HTMLElement).dataset.im; if (m === "file") (box.querySelector("input") as HTMLInputElement).click(); else { mode = m; draw(); } }; });
    (box.querySelector("input") as HTMLInputElement).onchange = async (e) => { const f = (e.target as HTMLInputElement).files[0]; if (!f) return; try { file = await comFileImage(f); mode = "file"; draw(); } catch (er) { comErr(er); } };
    const pv = box.querySelector(".cp-prev") as HTMLElement, src = mode === "keep" ? keepUrl : mode === "file" ? file : mode === "chart" ? comChartImage() : null;
    pv.innerHTML = src ? '<img src="' + escH(src) + '" alt="">' : mode === "chart" ? '<p class="note">' + escH(t("Sem gráfico para capturar.")) + "</p>" : "";
  };
  draw();
  return async () => mode === "keep" ? undefined : mode === "none" ? null : mode === "file" ? file : comChartImage() || null;
}
function comComposer(body: HTMLElement): void {
  const sym = comChartSym(), iv = (() => { try { return ivLabel(P.slots[P.selected].interval); } catch (_) { return ""; } })();
  const TFMAP: Record<string, string> = { "1m": "1m", "3m": "3m", "5m": "5m", "15m": "15m", "30m": "30m", "1h": "1h", "2h": "2h", "4h": "4h", "6h": "6h", "12h": "12h", "D": "1D", "1D": "1D", "3D": "3D", "S": "1W", "W": "1W", "1W": "1W", "M": "1M", "1M": "1M" };
  let kind = "idea", bias = "neutral";
  const draw = () => {
    body.innerHTML = '<div class="com-form cp-narrow"></div>';
    const f = body.querySelector(".com-form") as HTMLElement; f.before(comBackBtn({ tab: "ideas" }));
    f.innerHTML = "<h2>" + escH(t("Nova publicação")) + '</h2><div class="cp-pills">' + [["idea", t("Ideia")], ["mind", t("Mind (post curto)")]].map(([k, l]) => '<button data-k="' + k + '" class="' + (kind === k ? "on" : "") + '">' + escH(l) + "</button>").join("") + "</div>" +
      (kind === "idea" ? '<input id="cpTitle" maxlength="140" placeholder="' + escH(t("Título da ideia")) + '">' +
        '<div class="com-row"><span class="tr-tag">' + escH(sym.replace(/^[A-Z0-9_]+:/, "") || "—") + '</span><span class="tr-tag">' + escH(TFMAP[iv] || iv || "") + '</span><div class="seg com-bias-seg">' + Object.entries(COM_BIAS).map(([k, [l, c]]) => '<button data-b="' + k + '" class="' + c + (bias === k ? " on" : "") + '">' + escH(t(l)) + "</button>").join("") + "</div></div>" : "") +
      '<textarea id="cpBody" rows="' + (kind === "idea" ? 9 : 4) + '" maxlength="20000" placeholder="' + escH(kind === "idea" ? t("Explique a ideia: o que você vê no gráfico, entrada, alvos, invalidação…") : t("O que está pensando sobre o mercado?")) + '"></textarea>' +
      "<h5>" + escH(t("Imagem")) + '</h5><div id="cpImgBox"></div>' +
      '<p class="note">' + escH(t("Publicações são públicas para quem tem conta no TradingMiu. Não é recomendação de investimento: escreva com responsabilidade.")) + "</p>" +
      '<div class="cp-foot">' + ui.btn(t("Cancelar"), { id: "cpNo", kind: "quiet" }) + ui.btn(t("Publicar"), { id: "cpGo", kind: "main" }) + "</div>";
    const pick = comImgPicker($("cpImgBox") as HTMLElement, kind === "idea" ? "chart" : "none");
    body.querySelectorAll("[data-k]").forEach((b) => ((b as HTMLElement).onclick = () => { kind = (b as HTMLElement).dataset.k; draw(); }));
    body.querySelectorAll("[data-b]").forEach((b) => ((b as HTMLElement).onclick = () => { bias = (b as HTMLElement).dataset.b; body.querySelectorAll("[data-b]").forEach((x) => x.classList.toggle("on", x === b)); }));
    ($("cpNo") as HTMLElement).onclick = () => comBackGo() || comGo({ tab: "ideas" }, false);
    ($("cpGo") as HTMLElement).onclick = async () => { const go = $("cpGo") as HTMLButtonElement; go.disabled = true;
      try { const image = (await pick()) || undefined;
        const p = await comApi("/posts", "POST", { kind, title: kind === "idea" ? ($("cpTitle") as HTMLInputElement).value : "", body: ($("cpBody") as HTMLTextAreaElement).value, symbol: sym || undefined, tf: TFMAP[iv] || undefined, bias: kind === "idea" ? bias : undefined, image });
        comBack.length = 0; comGo({ tab: "ideas", sub: "post", id: p.id }, false);
      } catch (e) { go.disabled = false; comErr(e); } };
  };
  draw();
}
async function comComments(box: HTMLElement, tp: string, id: string, ownerMine: boolean): Promise<void> {
  const L: any[] = await comApi("/" + tp + "/" + id + "/comments");
  box.innerHTML = "<h3>" + escH(t("Comentários")) + " <span class=\"muted\">" + L.length + "</span></h3>" +
    '<div class="com-cin">' + ui.area({ ph: t("Escreva um comentário…"), attrs: { rows: 2, maxlength: 2000, "aria-label": t("Escreva um comentário…") } }) + ui.icon("paper-plane-tilt", t("Enviar"), { kind: "main" }) + "</div>" +
    L.map((c) => '<div class="com-cm">' + comWho(c) + '<span class="muted">' + comAgo(c.at) + "</span>" + (c.mine || ownerMine || (tmAuth.isAdmin && tmAuth.isAdmin()) ? ui.icon("trash", t("Excluir"), { sm: true, cls: "com-del", data: { dc: c.id } }) : ui.icon("flag", t("Denunciar"), { sm: true, cls: "com-del", data: { rc: c.id } })) + '<div class="com-txt">' + comText(c.body) + "</div></div>").join("");
  const ta = box.querySelector(".com-cin textarea") as HTMLTextAreaElement;
  (box.querySelector(".com-cin button") as HTMLElement).onclick = async () => { if (!ta.value.trim()) return; try { await comApi("/" + tp + "/" + id + "/comments", "POST", { body: ta.value }); comComments(box, tp, id, ownerMine); } catch (e) { comErr(e); } };
  box.querySelectorAll("[data-dc]").forEach((b) => ((b as HTMLElement).onclick = () => confirmBox(t("Excluir comentário"), t("Excluir este comentário?"), t("Excluir"), async () => { await comApi("/comments/" + (b as HTMLElement).dataset.dc, "DELETE"); comComments(box, tp, id, ownerMine); })));
  box.querySelectorAll("[data-rc]").forEach((b) => ((b as HTMLElement).onclick = () => comReport("comment", (b as HTMLElement).dataset.rc)));
}
function comReport(type: string, id: string): void {
  const { body, close } = railModal("comRep", t("Denunciar"), "min(420px, 94vw)");
  body.innerHTML = '<p class="note">' + escH(t("Conte o motivo (spam, golpe, ofensa, conteúdo ilegal…). A equipe analisa as denúncias.")) + '</p><textarea id="crTxt" rows="3" maxlength="500" style="width:100%;box-sizing:border-box"></textarea><p class="btns" style="gap:8px"><button id="crNo">' + escH(t("Cancelar")) + '</button><button class="active" id="crGo">' + escH(t("Enviar denúncia")) + "</button></p>";
  ($("crNo") as HTMLElement).onclick = close;
  ($("crGo") as HTMLElement).onclick = async () => { try { await comApi("/report", "POST", { type, id, reason: ($("crTxt") as HTMLTextAreaElement).value }); close(); toast(t("Comunidade"), t("Denúncia enviada. Obrigado!")); } catch (e) { comErr(e); } };
}
/* barra de ações da publicação/script, como no TradingView: impulsionar, comentários, autor e Seguir */
function comAuthorBar(x: any, tp: string, extra = ""): string {
  return '<div class="sp-acts">' + extra + comBoost(tp, x, true) + '<a class="ghost sp-cm" href="#cms">' + ph("chat-circle") + "<span>" + (Number(x.comments) || 0) + "</span></a>" + (tp === "script" ? '<span class="muted sp-uses" title="' + escH(t("Adicionado aos gráficos")) + '">' + ph("eye") + (Number(x.uses) || 0) + "</span>" : "") +
    '<span class="cp-sp"></span><span class="sp-author">' + comWho(x, 30) + (!x.mine ? ui.btn(t("Seguir"), { data: { fol: x.handle } }) : "") + "</span></div>"; }
async function comBindFollow(root: HTMLElement): Promise<void> {
  const b = root.querySelector("[data-fol]") as HTMLElement | null; if (!b) return;
  try { const p = await comApi("/u/" + encodeURIComponent(b.dataset.fol)); let on = !!p.isFollowing; const paint = () => { (b.querySelector("span") as HTMLElement).textContent = on ? t("Seguindo") : t("Seguir"); b.classList.toggle("on", on); }; paint();
    b.onclick = async () => { try { await comApi("/u/" + encodeURIComponent(b.dataset.fol) + "/follow", on ? "DELETE" : "POST", on ? undefined : {}); on = !on; paint(); } catch (e) { comErr(e); } }; } catch (_) { b.remove(); }
}
async function comPostView(body: HTMLElement, id: string): Promise<void> {
  const p = await comApi("/posts/" + id), b = p.bias && COM_BIAS[p.bias], sym = p.symbol ? p.symbol.replace(/^[A-Z0-9_]+:/, "") : "";
  body.innerHTML = '<article class="sp"><div class="sp-tag">' + (b ? '<span class="cg-badge ' + b[1] + '">' + escH(t(b[0])) + "</span>" : '<span class="cg-badge neu">' + escH(p.kind === "mind" ? "Mind" : t("Ideia")) + "</span>") +
    (sym ? '<a class="cg-sym inl" data-sym="' + escH(p.symbol) + '">' + escH(sym) + (p.tf ? " · " + escH(p.tf) : "") + "</a>" : "") + '<span class="muted">' + comAgo(p.at) + "</span></div>" +
    (p.kind === "idea" ? "<h1>" + escH(p.title) + "</h1>" : "") + (p.hasImage ? '<div class="sp-media"><img src="' + escH(comImgUrl("posts", p.id)) + '" alt=""></div>' : "") +
    comAuthorBar(p, "post") + '<div class="sp-cols"><div class="sp-desc com-txt">' + comText(p.body) + '</div><aside class="sp-side"><div class="sp-own"></div><p class="note">' + escH(t("As publicações são opiniões dos autores e não constituem recomendação de investimento.")) + "</p></aside></div>" +
    '<section class="com-cms" id="cms"></section></article>';
  body.prepend(comBackBtn({ tab: "ideas" }));
  const own = body.querySelector(".sp-own") as HTMLElement, adm = tmAuth.isAdmin && tmAuth.isAdmin();
  own.innerHTML = (p.mine ? ui.btn(t("Editar"), { icon: "pencil-simple", sm: true, data: { x: "edit" } }) + ui.btn(t("Excluir"), { icon: "trash", kind: "bad", sm: true, data: { x: "del" } }) : ui.btn(t("Denunciar"), { icon: "flag", kind: "quiet", sm: true, data: { x: "rep" } })) + (adm && !p.mine ? ui.btn(t("Remover (moderação)"), { kind: "bad", sm: true, data: { x: "del" } }) : "");
  own.querySelectorAll("[data-x]").forEach((bt) => ((bt as HTMLElement).onclick = () => { const x = (bt as HTMLElement).dataset.x;
    if (x === "rep") comReport("post", p.id);
    if (x === "del") confirmBox(t("Excluir publicação"), t("Excluir esta publicação?"), t("Excluir"), async () => { await comApi("/posts/" + p.id, "DELETE"); comBack.length = 0; comGo({ tab: "ideas" }, false); });
    if (x === "edit"){ const d = body.querySelector(".sp-desc") as HTMLElement; d.outerHTML = '<div class="sp-desc"><textarea class="com-edit" rows="10">' + escH(p.body) + '</textarea><p class="btns"><button class="active" id="cpSave">' + escH(t("Salvar")) + "</button></p></div>";
      ($("cpSave") as HTMLElement).onclick = async () => { try { await comApi("/posts/" + p.id, "PUT", { title: p.title, body: (body.querySelector(".com-edit") as HTMLTextAreaElement).value }); comRender(); } catch (e) { comErr(e); } }; } }));
  comBindCards(body); comBindFollow(body);
  await comComments(body.querySelector(".com-cms") as HTMLElement, "post", p.id, !!p.mine);
}

/* ---------- scripts ---------- */
const comSort = () => store.comSort || "popular";
function comScriptCard(s: any): string {
  const ex = s.excerpt != null ? s.excerpt + (s.excerpt.length >= 400 ? "…" : "") : "";
  return '<div class="cg-card" data-scr="' + escH(s.id) + '"><div class="cg-img">' + (s.hasImage ? '<img loading="lazy" src="' + escH(comImgUrl("scripts", s.id) + "?v=" + s.version) + '" alt="">' : '<div class="cg-ph code">' + ph("brackets-curly") + "<b>" + escH(s.title) + "</b></div>") +
    '<span class="cg-kind">' + escH(s.kind === "strategy" ? t("Estratégia") : t("Indicador")) + "</span></div>" +
    '<div class="cg-b"><h4>' + escH(s.title) + '</h4><div class="cg-ex">' + comText(ex) + "</div>" +
    comFoot(s, "script") + "</div></div>"; }
async function comScripts(body: HTMLElement): Promise<void> {
  body.innerHTML = comHead(t("Indicadores e estratégias"), t("Scripts Pine publicados por usuários (terceiros), com o código aberto."), '<button class="active" id="csPub">' + ph("plus") + escH(t("Publicar script")) + "</button>") +
    '<div class="cp-bar"><div class="cp-pills">' + [["popular", t("Populares")], ["recent", t("Recentes")], ["fav", t("Meus favoritos")]].map(([k, l]) => '<button data-s="' + k + '" class="' + (comSort() === k ? "on" : "") + '">' + escH(l) + "</button>").join("") +
    '</div><input type="search" id="csQ" placeholder="' + escH(t("Buscar scripts ou autores")) + '" value="' + escH(comV.q || "") + '"></div>' +
    '<p class="note">' + escH(t("O TradingMiu não revisa nem garante esses códigos: confira o código antes de usar.")) + '</p><div class="cg-grid"></div>';
  comSubnav(body);
  const list = body.querySelector(".cg-grid") as HTMLElement, q = $("csQ") as HTMLInputElement;
  const load = async () => { comV.q = q.value; const so = comSort();
    const L: any[] = await comApi("/scripts?sort=" + (so === "fav" ? "recent&fav=1" : so) + (q.value.trim() ? "&q=" + encodeURIComponent(q.value.trim()) : ""));
    list.innerHTML = L.length ? L.map(comScriptCard).join("") : '<p class="note">' + escH(so === "fav" ? t("Você ainda não favoritou nenhum script.") : t("Nenhum script encontrado.")) + "</p>";
    comBindCards(list); };
  let tq: any = 0; q.oninput = () => { clearTimeout(tq); tq = setTimeout(load, 300); };
  body.querySelectorAll("[data-s]").forEach((b) => ((b as HTMLElement).onclick = () => { store.comSort = (b as HTMLElement).dataset.s; save(); comRender(); }));
  ($("csPub") as HTMLElement).onclick = () => comGo({ tab: "scripts", sub: "publish" });
  await load();
}
/* adicionar um script da comunidade ao gráfico (só no computador: o Pine roda no app) */
async function comAddToChart(s: any): Promise<void> {
  if (window.TM_NO_PINE){ toast(t("Comunidade"), t("Scripts Pine rodam na versão para computador.")); return; }
  const full = s.source ? s : await comApi("/scripts/" + s.id);
  cur().inds.push({ type: "pine", params: { src: full.source, inputs: {}, _title: (typeof pnTitleOf === "function" && pnTitleOf(full.source)) || full.title, sid: "com:" + full.id, com: { id: full.id, h: full.handle, v: full.version } }, hidden: false });
  applyInds(); comApi("/scripts/" + escH(full.id) + "/use", "POST", {}).catch(() => {}); toast(t("Comunidade"), t("\"{0}\" (de @{1}) adicionado ao gráfico.", full.title, full.handle));
}
/* código-fonte como no editor Pine: números de linha e as cores do próprio editor (pnHlHtml em 23q.ts, classe pn-src em head.html) */
function comCode(src: string, hidden = false): string {
  const code = String(src || "").replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  const f = Number(store.pnFont) || 13;   /* o tamanho escolhido no editor (pnFont em 23s.ts) */
  return '<div class="sp-code" style="--pf:' + f + "px;--pl:" + Math.round(f * 1.45) + 'px" dir="ltr" tabindex="0" role="region" aria-label="' + escH(t("Código-fonte")) + '"' + (hidden ? " hidden" : "") + '><pre class="sp-gut" aria-hidden="true">' + code.split("\n").map((_, i) => i + 1).join("\n") + '</pre><pre class="pn-src">' + (typeof pnHlHtml === "function" ? pnHlHtml(code) : escH(code)) + "</pre></div>"; }
async function comScriptView(body: HTMLElement, id: string): Promise<void> {
  const s = await comApi("/scripts/" + id);
  body.innerHTML = '<article class="sp"><div class="sp-tag"><span class="cg-badge src">' + escH(t("Script de código aberto")) + '</span><span class="com-3p">' + escH(t("Terceiros")) + '</span><span class="muted">' + comAgo(s.upd || s.at) + (s.version > 1 ? " · v" + s.version : "") + "</span></div>" +
    '<h1>' + escH(s.title) + '</h1><div class="sp-tabs">' + (s.hasImage ? ui.seg([["chart", t("Gráfico")], ["src", t("Código-fonte")]], "chart", { id: "csView", cls: "sp-view" }) : '<b class="sp-lab">' + escH(t("Código-fonte")) + "</b>") + '<span class="cp-sp"></span>' + ui.btn(s.fav ? t("Nos favoritos") : t("Adicionar aos favoritos"), { id: "csFav", icon: "star", on: !!s.fav }) + "</div>" +
    (s.hasImage ? '<div class="sp-media"><img src="' + escH(comImgUrl("scripts", s.id) + "?v=" + s.version) + '" alt="' + escH(t("Gráfico")) + '"></div>' : "") + comCode(s.source, s.hasImage) +
    comAuthorBar(s, "script", !window.TM_NO_PINE ? ui.btn(t("Usar no gráfico"), { id: "csAdd", icon: "chart-line-up", kind: "main" }) : "") +
    '<div class="sp-cols"><div class="sp-desc com-txt">' + comText(s.description) + '</div><aside class="sp-side"><div class="sp-own"></div>' +
      '<div class="sp-info"><div><span class="muted">' + escH(t("Tipo")) + "</span><b>" + escH(s.kind === "strategy" ? t("Estratégia") : t("Indicador")) + '</b></div><div><span class="muted">' + escH(t("Versão")) + "</span><b>v" + (Number(s.version) || 0) + '</b></div><div><span class="muted">' + escH(t("Favoritos")) + "</span><b>" + (Number(s.favs) || 0) + "</b></div></div>" +
      '<p class="note"><b>' + escH(t("Aviso")) + "</b><br>" + escH(t("Publicado por terceiros (@{0}), com o código aberto. O TradingMiu não revisa o código; use por sua conta e risco. Não é recomendação de investimento.", s.handle)) + "</p></aside></div>" +
    '<section class="com-cms" id="cms"></section></article>';
  body.prepend(comBackBtn({ tab: "scripts" }));
  const vw = $("csView"); if (vw) vw.onclick = (e) => { const b = (e.target as Element).closest<HTMLElement>("[data-v]"); if (!b) return; ui.segSet(vw, b); const src = b.dataset.v === "src";
    (body.querySelector(".sp-code") as HTMLElement).hidden = !src; (body.querySelector("div.sp-media") as HTMLElement).hidden = src; };
  const add = $("csAdd"); if (add) add.onclick = () => comAddToChart(s).then(() => comPageClose()).catch(comErr);
  ($("csFav") as HTMLElement).onclick = async () => { try { const r = await comApi("/scripts/" + escH(s.id) + "/favorite", s.fav ? "DELETE" : "POST", s.fav ? undefined : {}); s.fav = r.fav;
    const fb = $("csFav") as HTMLElement; fb.classList.toggle("on", r.fav); fb.setAttribute("aria-pressed", String(!!r.fav)); (fb.querySelector("span") as HTMLElement).textContent = r.fav ? t("Nos favoritos") : t("Adicionar aos favoritos");
    body.querySelectorAll('[data-like="script:' + escH(s.id) + '"]').forEach((x) => { x.classList.toggle("on", r.liked); (x.querySelector("span") as HTMLElement).textContent = String(r.likes); });
    if (r.fav) toast(t("Comunidade"), t("Adicionado aos favoritos — e impulsionado.")); comFxRefresh(); } catch (e) { comErr(e); } };
  const own = body.querySelector(".sp-own") as HTMLElement;
  own.innerHTML = s.mine ? ui.btn(t("Publicar nova versão"), { id: "csEdit", icon: "pencil-simple", sm: true }) + ui.btn(t("Excluir"), { id: "csDel", icon: "trash", kind: "bad", sm: true }) : ui.btn(t("Denunciar"), { id: "csRep", icon: "flag", kind: "quiet", sm: true });
  const ed = $("csEdit"); if (ed) ed.onclick = () => comGo({ tab: "scripts", sub: "publish", edit: s });
  const dl = $("csDel"); if (dl) dl.onclick = () => confirmBox(t("Excluir script"), t("Tirar \"{0}\" da comunidade?", s.title), t("Excluir"), async () => { await comApi("/scripts/" + s.id, "DELETE"); comBack.length = 0; comFxRefresh(); comGo({ tab: "scripts" }, false); });
  const rp = $("csRep"); if (rp) rp.onclick = () => comReport("script", s.id);
  comBindCards(body); comBindFollow(body);
  await comComments(body.querySelector(".com-cms") as HTMLElement, "script", s.id, !!s.mine);
}
/* publicar (edit = nova versão de um script já publicado): cada campo diz o que é e mostra o próprio erro */
function comPublish(body: HTMLElement, edit?: any): void {
  const mine: any[] = typeof pnScripts === "function" ? pnScripts() : [], fb: ComView = edit ? { tab: "scripts", sub: "script", id: edit.id } : { tab: "scripts" };
  const noSrc = mine.length ? t("Cole o código ou escolha um script da lista.") : t("Cole aqui o código Pine do script.");
  body.innerHTML = '<div class="com-form cp-narrow cp-pub"><h2>' + escH(edit ? t("Nova versão de \"{0}\"", edit.title) : t("Publicar indicador ou estratégia")) + "</h2>" +
    (edit ? ui.note(t("A página, os comentários e os impulsos continuam os mesmos. Quem já usa o script fica com a versão anterior até adicioná-lo de novo ao gráfico.")) : '<div id="cpUpd"></div>') +
    (mine.length ? ui.field(edit ? t("Trazer o código do seu editor") : t("Qual script você quer publicar?"), ui.select([["", edit ? t("Escolha um script") : t("Escolha um script ou cole o código abaixo")], ...mine.map((s: any): [string, string] => [s.id, s.name])], { id: "cpPick" }),
      { help: edit ? t("O código publicado é trocado pelo que está salvo no seu editor.") : t("São os scripts salvos no seu editor Pine. Ao escolher um, o nome e o código abaixo são preenchidos.") }) : "") +
    ui.field(t("Nome na Comunidade"), ui.input({ id: "cpT", value: edit ? edit.title : "", attrs: { maxlength: 80 } }), { help: t("É o título que todos vão ver. Pode ser diferente do nome no seu editor.") }) +
    ui.field(t("Descrição"), ui.area({ id: "cpD", value: edit ? edit.description : "", ph: t("Descrição: o que o script faz, como ler os sinais, configurações recomendadas…"), attrs: { rows: 7, maxlength: 20000 } }), { help: t("Explique o que o script faz e como usar, com pelo menos 20 caracteres.") }) +
    '<div class="u-f"><span class="u-lab">' + escH(t("Prévia (imagem)")) + '</span><div id="cpImgBox"></div><p>' + escH(t("Coloque o indicador no gráfico selecionado antes de publicar para a prévia mostrar como ele fica.")) + "</p></div>" +
    ui.field(t("Código que será publicado"), ui.area({ id: "cpS", cls: "com-code", value: edit ? edit.source : "", ph: '//@version=6\nindicator("…")', attrs: { rows: 12, spellcheck: "false" } }), { help: noSrc }) +
    ui.check(t("Sou o autor do código (ou tenho permissão para publicá-lo). Ele fica aberto para todos verem e usarem."), { id: "cpOk" }) +
    '<div class="cp-foot">' + ui.btn(t("Cancelar"), { id: "cpNo", kind: "quiet" }) + ui.btn(edit ? t("Publicar nova versão") : t("Publicar"), { id: "cpGo", kind: "main" }) + "</div></div>";
  body.prepend(comBackBtn(fb));
  const T = $("cpT") as HTMLInputElement, D = $("cpD") as HTMLTextAreaElement, S = $("cpS") as HTMLTextAreaElement, ok = $("cpOk") as HTMLInputElement, go = $("cpGo") as HTMLButtonElement;
  const pick = comImgPicker($("cpImgBox") as HTMLElement, edit && edit.hasImage ? "keep" : "chart", edit && edit.hasImage ? comImgUrl("scripts", edit.id) + "?v=" + edit.version : undefined);
  ($("cpNo") as HTMLElement).onclick = () => comBackGo() || comGo(fb, false);
  /* erro no próprio campo, no lugar da ajuda; some quando a pessoa corrige */
  const bad = (el: HTMLElement, msg: string): void => { const p = $(el.id + "-h") as HTMLElement, w = el.closest(".u-in") as HTMLElement; if (p.dataset.help == null) p.dataset.help = p.textContent || "";
    p.textContent = msg || p.dataset.help; p.classList.toggle("err", !!msg); w.classList.toggle("err", !!msg); if (msg) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid"); };
  [T, D, S].forEach((el) => (el.oninput = () => bad(el, "")));
  const pk = $("cpPick") as HTMLSelectElement | null; let auto = "";
  if (pk) pk.onchange = () => { const s = mine.find((x: any) => x.id === pk.value); if (!s) return; S.value = s.src; bad(S, "");
    /* o nome acompanha o script escolhido, menos quando a pessoa já escreveu o dela */
    if (!edit && (!T.value || T.value === auto)){ T.value = auto = ((typeof pnTitleOf === "function" && pnTitleOf(s.src)) || s.name).slice(0, 80); bad(T, ""); } };
  /* quem já publicou algo vê aqui o caminho para atualizar, em vez de publicar outra vez */
  const up = $("cpUpd");
  if (up && comMe && comMe.handle) comApi("/scripts?sort=recent&limit=100&handle=" + encodeURIComponent(comMe.handle)).then((L: any[]) => { if (!L.length || !up.isConnected) return;
    const b = ui.node(ui.choice("arrow-clockwise", t("Atualizar um script já publicado"), t("A página, os comentários e os impulsos continuam os mesmos.")), (el) => ui.menu(el, L.map((x) => ({ label: x.title, icon: "brackets-curly", fn: () => { comApi("/scripts/" + x.id).then((s) => comGo({ tab: "scripts", sub: "publish", edit: s })).catch(comErr); } }))));
    up.appendChild(b); }).catch(() => {});
  go.onclick = async () => {
    const e: [HTMLElement, string][] = [[T, T.value.trim().length < 3 ? t("Use um nome com pelo menos 3 caracteres.") : ""], [D, D.value.trim().length < 20 ? t("Explique o que o script faz e como usar, com pelo menos 20 caracteres.") : ""], [S, !S.value.trim() ? noSrc : ""]];
    e.forEach(([el, m]) => bad(el, m)); const first = e.find((x) => x[1]); if (first){ first[0].focus(); return; }
    if (!ok.checked){ ok.focus(); toast(t("Comunidade"), t("Confirme que você pode publicar o código.")); return; }
    go.disabled = true;
    try { const image = await pick(), b: any = { title: T.value, description: D.value, source: S.value };
      if (image !== undefined) b.image = image;
      const s = await comApi(edit ? "/scripts/" + edit.id : "/scripts", edit ? "PUT" : "POST", b);
      comBack.length = 0; comFxRefresh(); comGo({ tab: "scripts", sub: "script", id: s.id }, false); }
    catch (er) { go.disabled = false; comErr(er); } };
}

/* ---------- pessoas e notificações ---------- */
async function comPeople(body: HTMLElement): Promise<void> {
  body.innerHTML = comHead(t("Pessoas"), t("Todo trader com conta no TradingMiu tem perfil público: siga, adicione como amigo ou mande mensagem.")) +
    '<div class="cp-bar"><input type="search" id="cuQ" placeholder="' + escH(t("Buscar por @apelido ou nome")) + '" value="' + escH(comV.q || "") + '"></div><div class="cu-friends"></div><div class="cu-list"></div>';
  comSubnav(body);
  const list = body.querySelector(".cu-list") as HTMLElement, q = $("cuQ") as HTMLInputElement;
  const row = (u: any, extra = "") => '<div class="cu-row" data-h="' + escH(u.handle) + '">' + comAva(u, 40) + '<div class="grow"><b>' + escH(u.name || u.handle) + "</b>" + (u.staff ? ' <span class="com-staff">' + escH(t("Equipe")) + "</span>" : "") + ' <span class="com-h">@' + escH(u.handle) + "</span>" + (u.bio ? '<div class="muted">' + escH(u.bio) + "</div>" : "") + "</div>" + extra + "</div>";
  const load = async () => { comV.q = q.value; const L: any[] = await comApi("/people" + (q.value.trim() ? "?q=" + encodeURIComponent(q.value.trim()) : ""));
    list.innerHTML = "<h3>" + escH(q.value.trim() ? t("Resultados") : t("Traders na comunidade")) + "</h3>" + (L.length ? L.map((u) => row(u, '<span class="muted">' + escH(t("{0} seguidores", u.followers)) + "</span>")).join("") : '<p class="note">' + escH(t("Ninguém encontrado.")) + "</p>"); };
  let tq: any = 0; q.oninput = () => { clearTimeout(tq); tq = setTimeout(load, 300); };
  const F: any[] = await comApi("/friends").catch(() => []), fb = body.querySelector(".cu-friends") as HTMLElement;
  if (F.length) fb.innerHTML = "<h3>" + escH(t("Amigos")) + "</h3>" + F.map((u) => row(u, u.status === "ok" ? '<button class="ghost" data-msg="' + escH(u.handle) + '" title="' + escH(t("Mensagem")) + '">' + ph("envelope-simple") + "</button>"
    : u.sentByMe ? '<span class="muted">' + escH(t("Pedido enviado")) + "</span>" : '<button class="active" data-acc="' + escH(u.handle) + '">' + escH(t("Aceitar")) + '</button><button data-dec="' + escH(u.handle) + '">' + escH(t("Recusar")) + "</button>")).join("");
  fb.querySelectorAll("[data-msg]").forEach((b) => ((b as HTMLElement).onclick = (e) => { e.stopPropagation(); chatOpen((b as HTMLElement).dataset.msg); }));
  fb.querySelectorAll("[data-acc],[data-dec]").forEach((b) => ((b as HTMLElement).onclick = async (e) => { e.stopPropagation(); const h = (b as HTMLElement).dataset.acc || (b as HTMLElement).dataset.dec;
    try { await comApi("/u/" + encodeURIComponent(h) + "/friend", (b as HTMLElement).dataset.acc ? "POST" : "DELETE", (b as HTMLElement).dataset.acc ? {} : undefined); comRender(); } catch (er) { comErr(er); } }));
  await load();
}
const COM_NOTE: Record<string, [string, string]> = { boost: ["rocket-launch", "impulsionou"], fav: ["star", "favoritou"], comment: ["chat-circle", "comentou em"], follow: ["user-plus", "começou a seguir você"], friend_req: ["user-plus", "quer ser seu amigo"], friend_ok: ["user-check", "aceitou sua amizade"] };
/* novidades do app (anúncios oficiais, 28.ts) entram na mesma lista das notificações: um sino só */
const comNewsUnread = () => (window.tmNews && tmNews.unread ? tmNews.unread() : 0);
async function comNotesView(body: HTMLElement): Promise<void> {
  const nf = comV.q === "comment" || comV.q === "news" ? comV.q : "all";
  const N: any[] = comLogged() ? await comApi("/notifications").catch(() => []) : [];
  if (window.tmNews && tmNews.fetch) await tmNews.fetch(true).catch(() => {});
  const NW: any[] = (window.tmNews && tmNews.posts ? tmNews.posts() : []).map((p: any) => ({ news: true, id: "n" + p.id, nid: p.id, title: p.title, body: p.body, at: p.date + "T12:00:00" }));
  const seen = +store.newsSeen || 0;
  let L: any[] = nf === "news" ? NW : nf === "comment" ? N.filter((n) => n.kind === "comment") : N.concat(NW);
  L = L.slice().sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  const pills = [["all", t("Todos")], ["comment", t("Comentários")], ["news", t("Anúncios do app")]];
  const logo = '<span class="cn-logo">' + ((window as any).tmLogo ? (window as any).tmLogo("N") : ph("megaphone")) + "</span>";
  const row = (n: any) => {
    if (n.news){ const isNew = n.nid > seen;
      return '<div class="cn-row cn-news' + (isNew ? " new" : "") + '" data-nid="' + (Number(n.nid) || 0) + '">' + logo + '<div class="grow"><div><b>TradingMiu</b> <span class="cn-off">' + escH(t("anúncio oficial")) + "</span></div><div class=\"cn-tt\">" + escH(newsTxt(n.title)) + '</div><div class="cn-nb" hidden>' + newsBody(newsTxt(n.body)) + '</div><div class="muted">' + escH(newsDate(String(n.at).slice(0, 10))) + "</div></div></div>"; }
    const k = COM_NOTE[n.kind] || ["bell", ""], verb = n.kind === "boost" || n.kind === "fav" || n.kind === "comment" ? t(k[1]) + " " + (n.targetType === "script" ? t("seu script") : t("sua publicação")) : t(k[1]);
    const thumb = n.hasImage && n.targetId ? '<img class="cn-th" loading="lazy" src="' + escH(comImgUrl(n.targetType === "script" ? "scripts" : "posts", n.targetId)) + '" alt="">' : "";
    return '<div class="cn-row' + (n.readAt ? "" : " new") + '" data-k="' + escH(n.kind) + '" data-tt="' + escH(n.targetType || "") + '" data-tid="' + escH(n.targetId || "") + '" data-hh="' + escH(n.handle || "") + '">' + (n.handle ? comAva(n, 44) : '<span class="cn-ic">' + ph(k[0]) + "</span>") +
      '<div class="grow"><div><b>' + escH(n.handle || "?") + "</b> " + escH(verb) + "</div>" + (n.title ? '<div class="cn-tt">' + escH(n.title) + "</div>" : "") + '<div class="muted">' + comAgo(n.at) + "</div>" +
      (n.kind === "friend_req" ? '<div class="cn-btns"><button class="active" data-acc="' + escH(n.handle) + '">' + escH(t("Aceitar")) + '</button><button data-dec="' + escH(n.handle) + '">' + escH(t("Recusar")) + "</button></div>" : "") + "</div>" + thumb + "</div>"; };
  body.innerHTML = '<div class="cp-pills cn-pills">' + pills.map(([k, l]) => '<button data-nf="' + k + '" class="' + (nf === k ? "on" : "") + '">' + escH(l) + (k === "news" && comNewsUnread() ? ' <i class="com-badge">' + comNewsUnread() + "</i>" : "") + "</button>").join("") + '</div><div class="cn-list">' +
    (L.length ? L.map(row).join("") : '<p class="note">' + escH(!comLogged() && nf !== "news" ? t("Entre na sua conta para ver as notificações da comunidade.") : t("Nada por aqui ainda.")) + "</p>") + "</div>";
  body.querySelectorAll("[data-nf]").forEach((b) => ((b as HTMLElement).onclick = () => comGo({ ...comV, q: (b as HTMLElement).dataset.nf }, false)));
  body.querySelectorAll(".cn-row").forEach((r) => ((r as HTMLElement).onclick = (e) => { if ((e.target as Element).closest("button,a")) return; const d = (r as HTMLElement).dataset;
    if (d.nid){ const nb = r.querySelector(".cn-nb") as HTMLElement; nb.hidden = !nb.hidden; r.classList.toggle("open", !nb.hidden); return; }
    if (d.tid && d.tt === "script") comGo({ tab: "scripts", sub: "script", id: d.tid }); else if (d.tid && d.tt === "post") comGo({ tab: "ideas", sub: "post", id: d.tid }); else if (d.hh) comGo({ tab: "profile", handle: d.hh }); }));
  body.querySelectorAll("[data-acc],[data-dec]").forEach((b) => ((b as HTMLElement).onclick = async () => { const h = (b as HTMLElement).dataset.acc || (b as HTMLElement).dataset.dec;
    try { await comApi("/u/" + encodeURIComponent(h) + "/friend", (b as HTMLElement).dataset.acc ? "POST" : "DELETE", (b as HTMLElement).dataset.acc ? {} : undefined); toast(t("Comunidade"), (b as HTMLElement).dataset.acc ? t("Agora vocês são amigos.") : t("Pedido recusado.")); comRender(); } catch (er) { comErr(er); } }));
  comSubnav(body);
  /* abrir marca tudo como visto: notificações no servidor e anúncios no aparelho */
  if (N.some((n) => !n.readAt)) comApi("/notifications/read", "POST", {}).then(() => { comNotes = 0; comBadges(); }).catch(() => {});
  if (NW.length && window.tmNews && tmNews.markSeen) { tmNews.markSeen(); comBadges(); }
}

/* ---------- mensagens (Windows: painel "Chat" na barra da direita; Android: aba da Comunidade) ---------- */
async function comConvs(body: HTMLElement, open: (h: string) => void): Promise<void> {
  const [L, F]: any[] = await Promise.all([comApi("/dm"), comApi("/friends").catch(() => [])]);
  const fr = F.filter((f: any) => f.status === "ok" && !L.some((c: any) => c.handle === f.handle));
  body.innerHTML = '<div class="com-bar"><input id="cdTo" placeholder="' + escH(t("Nova conversa: @apelido")) + '"><button class="active" id="cdGo">' + ph("paper-plane-tilt") + "</button></div>" +
    (L.length ? L.map((c: any) => '<div class="com-conv' + (c.unread ? " unread" : "") + '" data-c="' + escH(c.handle) + '">' + comAva(c, 36) + '<div class="grow"><b>' + escH(c.name || c.handle) + '</b> <span class="com-h">@' + escH(c.handle) + '</span><div class="muted">' + (c.lastMine ? escH(t("Você")) + ": " : "") + escH(c.last) + '</div></div><div class="com-cr"><span class="muted">' + comAgo(c.at) + "</span>" + (c.unread ? '<i class="com-badge">' + (Number(c.unread) || 0) + "</i>" : "") + "</div></div>").join("")
      : '<p class="note">' + escH(t("Nenhuma conversa ainda. Abra o perfil de alguém e toque em Mensagem, ou digite o @apelido acima.")) + "</p>") +
    (fr.length ? "<h5>" + escH(t("Amigos")) + "</h5>" + fr.map((f: any) => '<div class="com-conv" data-c="' + escH(f.handle) + '">' + comAva(f, 30) + '<div class="grow"><b>' + escH(f.name || f.handle) + '</b> <span class="com-h">@' + escH(f.handle) + "</span></div></div>").join("") : "");
  body.querySelectorAll("[data-c]").forEach((c) => ((c as HTMLElement).onclick = () => open((c as HTMLElement).dataset.c)));
  const go = () => { const h = ($("cdTo") as HTMLInputElement).value.trim().replace(/^@/, ""); if (h) open(h); };
  ($("cdGo") as HTMLElement).onclick = go; ($("cdTo") as HTMLInputElement).onkeydown = (e) => { if (e.key === "Enter") go(); };
}
async function comThread(body: HTMLElement, h: string, back: () => void): Promise<void> {
  clearInterval(comDmPoll); comDmPoll = 0;
  const d = await comApi("/dm/" + encodeURIComponent(h));
  body.innerHTML = '<div class="com-thead"><button class="ghost" id="cdBk">' + ph("caret-left") + "</button>" + comWho(d.with) + '</div><div class="com-msgs"></div>' +
    (d.canDm ? '<div class="com-cin"><textarea rows="2" maxlength="2000" placeholder="' + escH(t("Mensagem…")) + '"></textarea><button class="active">' + ph("paper-plane-tilt") + "</button></div>" : '<p class="note">' + escH(t("Esta pessoa não recebe mensagens suas (privacidade ou bloqueio). Amigos sempre podem conversar.")) + "</p>");
  ($("cdBk") as HTMLElement).onclick = back;
  const box = body.querySelector(".com-msgs") as HTMLElement; let first = true;
  const paint = (M: any[]) => { const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = M.map((m) => '<div class="com-msg' + (m.mine ? " me" : "") + '"><div>' + comText(m.body) + '</div><small>' + comAgo(m.at) + (m.mine && m.readAt ? " · " + escH(t("lida")) : "") + "</small></div>").join("") || '<p class="note">' + escH(t("Diga olá!")) + "</p>";
    if (atEnd || first){ box.scrollTop = box.scrollHeight; first = false; } };
  paint(d.messages);
  comApi("/dm/" + encodeURIComponent(h) + "/read", "POST", {}).then(comUnreadPull).catch(() => {});
  const ta = body.querySelector(".com-cin textarea") as HTMLTextAreaElement | null;
  const send = async () => { if (!ta || !ta.value.trim()) return; const v = ta.value; ta.value = "";
    try { await comApi("/dm/" + encodeURIComponent(h), "POST", { body: v }); const n = await comApi("/dm/" + encodeURIComponent(h)); first = true; paint(n.messages); } catch (e) { ta.value = v; comErr(e); } };
  if (ta){ (body.querySelector(".com-cin button") as HTMLElement).onclick = send; ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !window.TM_MOBILE){ e.preventDefault(); send(); } }; }
  comDmPoll = setInterval(async () => { if (!body.isConnected || !box.isConnected) return clearInterval(comDmPoll);
    try { const n = await comApi("/dm/" + encodeURIComponent(h)); if (n.messages.length !== box.querySelectorAll(".com-msg").length){ paint(n.messages); comApi("/dm/" + encodeURIComponent(h) + "/read", "POST", {}).then(comUnreadPull).catch(() => {}); } } catch (_) {} }, 15000);
}
function chatRender(): void {
  const pn = $("comPane"); if (!pn) return;
  pn.innerHTML = '<div class="rp-head"><h3>' + escH(t("Mensagens")) + '</h3><button class="rd-x" aria-label="' + escH(t("Fechar")) + '">' + ph("x") + '</button></div><div class="com-body chat-body"></div>';
  (pn.querySelector(".rd-x") as HTMLElement).onclick = () => { if (store.sideTab === "comPane"){ store.sideOpen = false; syncSide(); save(); } };
  const body = pn.querySelector(".chat-body") as HTMLElement;
  if (!comLogged()){ body.innerHTML = '<div class="com-empty">' + ph("chat-circle-dots") + "<p>" + escH(t("Entre na sua conta para conversar com outros traders.")) + '</p><button class="active" id="chLogin">' + escH(t("Entrar")) + "</button></div>"; ($("chLogin") as HTMLElement).onclick = () => tmAuth.login(); return; }
  body.innerHTML = '<p class="note">' + escH(t("Carregando…")) + "</p>";
  const p = chatV.handle ? comThread(body, chatV.handle, () => { chatV = {}; chatRender(); }) : comConvs(body, (h) => { chatV = { handle: h }; chatRender(); });
  p.catch((e) => { body.innerHTML = '<p class="ts-err">' + escH(String(e && e.message || e)) + "</p>"; });
  body.onclick = (e: MouseEvent) => { const a = (e.target as Element).closest("[data-h]") as HTMLElement | null; if (a && a.dataset.h){ e.preventDefault(); comPageOpen({ tab: "profile", handle: a.dataset.h }); } };
}
function chatOpen(h?: string): void {
  if (window.TM_MOBILE){ comOpenMobile("dm", h ? { tab: "dm", handle: h } : undefined); return; }
  chatV = h ? { handle: h } : {};
  if (store.pineOpen && !store.pinePush) store.pineOpen = false;
  store.sideTab = "comPane"; store.sideOpen = true; syncSide(); save(); chatRender(); comSyncRail();
}
async function comUnreadPull(): Promise<void> {
  if (!comLogged()) return; try { const r = await comApi("/dm-unread"); comUnread = r.unread || 0; comNotes = r.notes || 0; } catch (_) { return; }
  comBadges();
}
function comBadges(): void {
  const set = (sel: string, n: number) => document.querySelectorAll(sel).forEach((b) => { (b as HTMLElement).textContent = n ? String(n > 99 ? "99+" : n) : ""; (b as HTMLElement).style.display = n ? "" : "none"; });
  const nw = comNewsUnread();
  set(".chat-rail-badge", comUnread); set(".com-rail-badge", 0); set(".note-rail-badge", comNotes + nw); set(".av-badge", comUnread + comNotes + nw);
  const tb = document.querySelector('.cp-nav [data-t="dm"]'); if (tb){ let i = tb.querySelector(".com-badge") as HTMLElement; if (!i && comUnread){ i = document.createElement("i"); i.className = "com-badge"; tb.appendChild(i); } if (i){ i.textContent = String(comUnread); i.style.display = comUnread ? "" : "none"; } }
  const bell = $("cpBell"); if (bell){ let i = bell.querySelector(".com-badge") as HTMLElement; if (!i && comNotes){ i = document.createElement("i"); i.className = "com-badge"; bell.appendChild(i); } if (i){ i.textContent = String(comNotes); i.style.display = comNotes ? "" : "none"; } }
  const chb = $("cpChat"); if (chb){ let i = chb.querySelector(".com-badge") as HTMLElement; if (!i && comUnread){ i = document.createElement("i"); i.className = "com-badge"; chb.appendChild(i); } if (i){ i.textContent = String(comUnread); i.style.display = comUnread ? "" : "none"; } }
}
/* mensagem nova (aviso do servidor pelo stream) */
function comOnDm(d: any): void {
  comUnreadPull();
  const pn = $("comPane"), chatShown = !window.TM_MOBILE && pn && pn.offsetParent && store.sideTab === "comPane";
  if (chatShown){ if (!chatV.handle || (d && String(d.from).toLowerCase() === chatV.handle.toLowerCase())) chatRender(); return; }
  if (window.TM_MOBILE && comPageIsOpen() && comV.tab === "dm"){ if (!comV.handle || (d && String(d.from).toLowerCase() === comV.handle.toLowerCase())) comRender(); return; }
  if (d && d.from && !quietNow()) toast(t("Mensagem de @{0}", d.from), window.TM_MOBILE ? t("Abra Comunidade › Mensagens para responder.") : t("Abra o Chat (barra da direita) para responder."));
}
/* notificação da comunidade (impulso, comentário, seguidor, amizade) */
function comOnNote(d: any): void {
  comUnreadPull();
  if (comPageIsOpen() && comV.tab === "notes"){ comRender(); return; }
  if (d && d.text && !quietNow()) toast(t("Comunidade"), String(d.text));
}

/* ---------- perfil público ---------- */
async function comProfile(body: HTMLElement, h: string): Promise<void> {
  const p = await comApi("/u/" + encodeURIComponent(h)), tab = comV.sub || "ideas";
  const LINKS: Record<string, [string, (v: string) => string]> = { x: ["X", (v) => "https://x.com/" + v], youtube: ["YouTube", (v) => "https://youtube.com/@" + v], instagram: ["Instagram", (v) => "https://instagram.com/" + v], telegram: ["Telegram", (v) => "https://t.me/" + v], tradingview: ["TradingView", (v) => "https://www.tradingview.com/u/" + v + "/"], site: ["Site", (v) => v] };
  const links = Object.entries(p.links || {}).map(([k, v]) => { const L = LINKS[k]; if (!L) return ""; const url = /^https:/.test(String(v)) ? String(v) : L[1](String(v)); return '<a href="' + escH(url) + '" target="_blank" rel="noopener nofollow">' + escH(L[0]) + "</a>"; }).filter(Boolean).join(" · ");
  const FR: Record<string, [string, string, string]> = { none: [t("Adicionar amigo"), "user-plus", ""], sent: [t("Pedido enviado"), "user-plus", "sent"], received: [t("Aceitar amizade"), "user-check", "recv"], friends: [t("Amigos"), "user-check", "ok"] };
  const fr = FR[p.friend || "none"] || FR.none;
  const actions = p.isMe ? '<button class="pf-cfg" id="pfEdit">' + ph("gear") + escH(t("Editar perfil")) + '</button><button class="pf-cfg" id="pfNew">' + ph("plus") + escH(t("Publicar")) + "</button>"
    : '<button class="' + (p.isFollowing ? "pf-cfg" : "active pf-main") + '" id="pfFol">' + escH(p.isFollowing ? t("Seguindo") : t("Seguir")) + '</button><button class="pf-cfg pf-fr ' + fr[2] + '" id="pfFr">' + ph(fr[1]) + escH(fr[0]) + "</button>" +
      (p.canDm ? '<button class="pf-cfg pf-ic" id="pfMsg" title="' + escH(t("Mensagem")) + '">' + ph("envelope-simple") + "</button>" : "") + '<button class="pf-cfg pf-ic" id="pfMore">' + ph("dots-three") + "</button>";
  body.innerHTML = '<div class="pf-top"><div class="pf-ava">' + comAva(p, 168) + '</div><div class="pf-main-col"><div class="pf-name"><h1>' + escH(p.handle) + "</h1>" + (p.staff ? '<span class="pf-badge">' + escH(t("Equipe")) + "</span>" : "") + (p.name && p.name !== p.handle ? '<span class="muted pf-real">' + escH(p.name) + "</span>" : "") + "</div>" +
    '<div class="pf-cnt"><div><span>' + escH(t("Seguidores")) + "</span><b>" + (Number(p.followers) || 0) + "</b></div><div><span>" + escH(t("Seguindo")) + "</span><b>" + (Number(p.following) || 0) + "</b></div><div><span>" + escH(t("Amigos")) + "</span><b>" + (Number(p.friends) || 0) + "</b></div><div><span>" + escH(t("Ideias")) + "</span><b>" + (Number(p.ideas) || 0) + "</b></div><div><span>" + escH(t("Scripts")) + "</span><b>" + (Number(p.scripts) || 0) + "</b></div></div>" +
    (p.bio ? '<div class="pf-bio">' + comText(p.bio) + (p.isMe ? ' <button class="ghost pf-pen" id="pfPen" title="' + escH(t("Editar bio")) + '">' + ph("pencil-simple") + "</button>" : "") + "</div>"
      : p.isMe ? '<div class="pf-bio muted">' + escH(t("Escreva uma bio para os outros traders conhecerem você.")) + ' <button class="ghost pf-pen" id="pfPen">' + ph("pencil-simple") + "</button></div>" : "") +
    '<div class="pf-join">' + ph("calendar") + escH(t("Entrou em {0}", comDate(p.joined))) + (links ? '<span class="pf-links">' + links + "</span>" : "") + "</div></div>" +
    '<div class="pf-act">' + actions + "</div></div>" +
    '<div class="pf-tabs">' + [["ideas", t("Ideias")], ["minds", "Minds"], ["scripts", t("Scripts")]].map(([k, l]) => '<button data-pt="' + k + '" class="' + (tab === k ? "on" : "") + '">' + escH(l) + "</button>").join("") + '</div><div class="pf-list"></div>';
  if (comBack.length) body.prepend(comBackBtn({ tab: "ideas" }));
  const ed = $("pfEdit"); if (ed) ed.onclick = () => comGo({ tab: "profile", sub: "edit" });
  const pen = $("pfPen"); if (pen) pen.onclick = () => comGo({ tab: "profile", sub: "edit" });
  const nw = $("pfNew"); if (nw) nw.onclick = () => menuAt(nw, [[t("Ideia ou Mind"), () => comGo({ tab: "ideas", sub: "new" })], [t("Script (indicador ou estratégia)"), () => comGo({ tab: "scripts", sub: "publish" })]]);
  const fo = $("pfFol"); if (fo) fo.onclick = async () => { try { await comApi("/u/" + encodeURIComponent(p.handle) + "/follow", p.isFollowing ? "DELETE" : "POST", p.isFollowing ? undefined : {}); comRender(); } catch (e) { comErr(e); } };
  const fb = $("pfFr"); if (fb) fb.onclick = async () => {
    const go = async (m: "POST" | "DELETE") => { try { await comApi("/u/" + encodeURIComponent(p.handle) + "/friend", m, m === "POST" ? {} : undefined); comRender(); } catch (e) { comErr(e); } };
    if (p.friend === "friends") menuAt(fb, [[t("Desfazer amizade"), () => go("DELETE")]]);
    else if (p.friend === "sent") menuAt(fb, [[t("Cancelar pedido"), () => go("DELETE")]]);
    else if (p.friend === "received") menuAt(fb, [[t("Aceitar amizade"), () => go("POST")], [t("Recusar"), () => go("DELETE")]]);
    else go("POST"); };
  const ms = $("pfMsg"); if (ms) ms.onclick = () => chatOpen(p.handle);
  const mo = $("pfMore"); if (mo) mo.onclick = () => menuAt(mo, [[p.blocked ? t("Desbloquear") : t("Bloquear"), async () => { await comApi("/u/" + encodeURIComponent(p.handle) + "/block", p.blocked ? "DELETE" : "POST", p.blocked ? undefined : {}); comRender(); }], [t("Denunciar perfil"), () => comReport("user", p.id)]]);
  body.querySelectorAll("[data-pt]").forEach((b) => ((b as HTMLElement).onclick = () => comGo({ ...comV, handle: p.handle, sub: (b as HTMLElement).dataset.pt }, false)));
  const box = body.querySelector(".pf-list") as HTMLElement;
  const empty = (ic: string, h: string, msg: string, btn: string, go: () => void) => { box.innerHTML = '<div class="pf-empty">' + ph(ic) + "<b>" + escH(h) + "</b><p>" + escH(msg) + '</p><button class="pf-light">' + escH(btn) + "</button></div>"; (box.querySelector("button") as HTMLElement).onclick = go; };
  if (tab === "scripts"){
    box.innerHTML = '<div class="pf-sh"><h2>' + escH(t("Indicadores e estratégias")) + '</h2><span class="cp-sp"></span><label class="pf-q">' + ph("magnifying-glass") + '<input type="search" placeholder="' + escH(t("Pesquisar")) + '"></label></div><div class="cg-grid pf-grid"></div>';
    const grid = box.querySelector(".cg-grid") as HTMLElement, q = box.querySelector("input") as HTMLInputElement;
    const L: any[] = await comApi("/scripts?sort=recent&limit=100&handle=" + encodeURIComponent(p.handle));
    const draw = () => { const f = q.value.trim().toLowerCase(), M = L.filter((x) => !f || (x.title + " " + (x.excerpt || "")).toLowerCase().includes(f));
      grid.innerHTML = M.length ? M.map(comScriptCard).join("") : '<p class="note">' + escH(L.length ? t("Nenhum script encontrado.") : t("Nenhum script publicado.")) + "</p>"; comBindCards(grid); };
    q.oninput = draw; draw();
    if (!L.length) empty("brackets-curly", t("Nenhum script publicado aqui ainda"), p.isMe ? t("Publique um indicador ou estratégia para a comunidade usar e impulsionar.") : t("Quando publicar, os scripts aparecem aqui."), p.isMe ? t("Publicar script") : t("Descubra scripts"), () => comGo(p.isMe ? { tab: "scripts", sub: "publish" } : { tab: "scripts" }));
  } else {
    const kind = tab === "minds" ? "mind" : "idea", L: any[] = await comApi("/feed?handle=" + encodeURIComponent(p.handle) + "&kind=" + kind);
    if (!L.length){ const idea = kind === "idea";
      empty(idea ? "lightbulb" : "chat-circle", idea ? t("Nenhuma ideia publicada aqui ainda") : t("Nenhum mind publicado aqui ainda"), p.isMe ? t("Compartilhe suas ideias e inicie novas discussões com outros traders.") : t("Quando publicar, aparece aqui."), p.isMe ? t("Publicar") : t("Descubra ideias"), () => comGo(p.isMe ? { tab: "ideas", sub: "new" } : { tab: "ideas", feedTab: "recent" })); }
    else { box.innerHTML = '<div class="cg-grid pf-grid"></div>'; const grid = box.querySelector(".cg-grid") as HTMLElement; grid.innerHTML = L.map(comPostCard).join(""); comBindCards(grid); }
  }
}
function comProfileForm(body: HTMLElement): void {
  const m = comMe || {}, L = m.links || {};
  body.innerHTML = '<div class="com-form cp-narrow"><h2>' + escH(t("Editar perfil")) + "</h2>" +
    '<label class="bot-mini">' + escH(t("Apelido")) + '<div class="bot-in"><span>@</span><input id="pfH" maxlength="20" value="' + escH(m.handle || "") + '"></div></label>' +
    '<label class="bot-mini">' + escH(t("Bio")) + '<textarea id="pfB" rows="4" maxlength="500" placeholder="' + escH(t("Conte quem você é, como opera, mercados que acompanha…")) + '">' + escH(m.bio || "") + "</textarea></label>" +
    "<h5>" + escH(t("Links")) + '</h5><div class="bot-grid">' + [["x", "X (@usuário)"], ["youtube", "YouTube (@canal)"], ["instagram", "Instagram"], ["telegram", "Telegram"], ["tradingview", "TradingView"], ["site", t("Site (https://…)")]].map(([k, l]) => '<label class="bot-mini">' + escH(l) + '<input data-l="' + k + '" value="' + escH(L[k] || "") + '"></label>').join("") + "</div>" +
    '<label class="bot-mini">' + escH(t("Quem pode me mandar mensagem")) + '<select id="pfDm">' + [["all", t("Todos")], ["following", t("Só quem eu sigo (e amigos)")], ["none", t("Só amigos (e quem eu já escrevi)")]].map(([k, l]) => '<option value="' + k + '"' + ((m.dm || "all") === k ? " selected" : "") + ">" + escH(l) + "</option>").join("") + "</select></label>" +
    '<p class="note">' + escH(t("Nome e foto vêm da sua conta (Configurações › Perfil).")) + "</p>" +
    '<div class="cp-foot">' + ui.btn(t("Cancelar"), { id: "pfNo", kind: "quiet" }) + ui.btn(t("Salvar"), { id: "pfGo", kind: "main" }) + "</div></div>";
  ($("pfNo") as HTMLElement).onclick = () => comBackGo() || comGo({ tab: "profile" }, false);
  ($("pfGo") as HTMLElement).onclick = async () => { const links: Record<string, string> = {}; body.querySelectorAll("[data-l]").forEach((i) => { const v = (i as HTMLInputElement).value.trim(); if (v) links[(i as HTMLElement).dataset.l] = v; });
    try { comMe = await comApi("/me", "PUT", { handle: ($("pfH") as HTMLInputElement).value.trim().replace(/^@/, ""), bio: ($("pfB") as HTMLTextAreaElement).value, links, dm: ($("pfDm") as HTMLSelectElement).value });
      comBack.length = 0; comGo({ tab: "profile" }, false); } catch (e) { comErr(e); } };
}

/* ---------- scripts da comunidade na janela de indicadores ---------- */
let comFxCache: { at: number; list: any[] } = { at: 0, list: [] };
async function comFxLoad(force = false): Promise<any[]> {
  if (!comLogged() || window.TM_NO_PINE) return [];
  if (!force && Date.now() - comFxCache.at < 300000) return comFxCache.list;
  try { comFxCache = { at: Date.now(), list: await comApi("/scripts?sort=popular&limit=100") }; } catch (_) {}
  return comFxCache.list;
}
function comFxRefresh(): void { comFxCache.at = 0; comFxLoad(true).then(() => { if ($("fxPop") && $("fxPop").classList.contains("open") && typeof fxMain === "function") fxMain(); }); }

/* ---------- foto do usuário no canto esquerdo da barra de cima, com menu como no TradingView ---------- */
window.TM_HDR_AV = !window.TM_MOBILE;
function hdrAvPaint(): void {
  if (window.TM_MOBILE) return; const hd = document.querySelector("header"), sym = $("curSym"); if (!hd || !sym) return;
  let b = $("hdrAv"); if (!b){ b = document.createElement("button"); b.id = "hdrAv"; b.className = "ghost hdr-av"; hd.insertBefore(b, hd.firstChild); const s = document.createElement("span"); s.className = "sep"; b.after(s); b.onclick = (e) => { e.stopPropagation(); avMenu(); }; }
  const u = window.tmAuth && tmAuth.user, pic = u && (u.avatarUrl || u.photoURL || u.picture || u.avatar);
  b.title = u ? t("Conta e configurações") + " — " + ((tmAuth.label) || u.displayName || u.email || "") : t("Entrar e configurações");
  b.innerHTML = '<i class="upd-dot" style="display:' + (window.tmUpd && tmUpd.has() ? "" : "none") + '"></i>' + (u ? (pic ? '<img src="' + escH(pic) + '" alt="" referrerpolicy="no-referrer">' : '<span class="ini">' + escH(((u.displayName || u.email || "?").trim().charAt(0) || "?").toUpperCase()) + "</span>") : ph("user-circle")) + '<i class="av-badge" style="display:none"></i>';
  comBadges();
}
window.tmHdrAv = hdrAvPaint;
function avMenu(): void {
  let pop = $("avPop"); if (pop){ pop.remove(); return; }
  pop = document.createElement("div"); pop.id = "avPop"; pop.className = "av-pop"; document.body.appendChild(pop);
  const u = window.tmAuth && tmAuth.user, me = comMe;
  const it = (k: string, ic: string, label: string, extra = "") => '<button data-a="' + k + '">' + ph(ic) + "<span>" + escH(label) + "</span>" + extra + "</button>";
  const badge = (n: number) => n ? '<i class="com-badge">' + n + "</i>" : "";
  let cur = ""; try { cur = localStorage.getItem("tm-lang") || ""; } catch (_) {}
  const langName = (LANGS.find((x: any) => x[0] === (cur || LANG)) || [0, t("Automático")])[1];
  pop.innerHTML = (u ? '<div class="av-head" data-a="profile">' + comAva({ avatar: u.avatarUrl || u.photoURL || u.picture || u.avatar, name: u.displayName || u.email }, 40) + '<div class="grow"><b>' + escH(u.displayName || (me && me.handle) || "") + '</b><span class="muted">' + escH(me && me.handle ? "@" + me.handle : t("Perfil público")) + "</span></div>" + ph("caret-right") + "</div>"
      : '<div class="av-head" data-a="login">' + ph("user-circle") + '<div class="grow"><b>' + escH(t("Entrar")) + '</b><span class="muted">' + escH(t("Sincroniza com os outros aparelhos")) + "</span></div></div>") +
    dlRow() +
    '<div class="av-sep"></div>' +
    (u ? it("community", "users", t("Comunidade"), badge(comNotes)) + it("chat", "chat-circle-dots", t("Mensagens"), badge(comUnread)) + it("notes", "bell-simple", t("Notificações e novidades"), badge(comNotes + comNewsUnread())) + '<div class="av-sep"></div>' : "") +
    (window.tmUpd && tmUpd.has() ? it("upd", "download-simple", t("Atualização disponível"), '<span class="av-upd">' + escH((tmUpd.state().next || "")) + "</span>") : "") +
    it("cfg", "gear", t("Configurações"), window.tmUpd && tmUpd.has() ? '<i class="upd-dot"></i>' : "") + it("lang", "globe-simple", t("Idioma"), '<span class="av-val">' + escH(langName) + "</span>" + ph("caret-right")) +
    it("keys", "keyboard", t("Atalhos do teclado"), '<span class="av-val">Ctrl + /</span>') +
    it("stream", "eye-slash", t("Modo transmissão"), '<span class="av-val">' + escH(typeof streamOn === "function" && streamOn() ? t("Ligado") : t("Desligado")) + "</span>") +
    '<div class="av-sep"></div>' + (!u ? it("notes", "bell-simple", t("Novidades do app"), badge(comNewsUnread())) : "") + it("report", "bug", t("Reportar problema")) + it("about", "info", t("Sobre")) +
    (u ? '<div class="av-sep"></div>' + it("logout", "sign-out", t("Sair")) : "");
  const r = ($("hdrAv") as HTMLElement).getBoundingClientRect(); pop.style.left = Math.max(4, r.left) + "px"; pop.style.top = r.bottom + 4 + "px";
  const close = () => { pop.remove(); removeEventListener("mousedown", out, true); removeEventListener("keydown", esc, true); };
  const out = (e: MouseEvent) => { if (!pop.contains(e.target as Node) && !(e.target as Element).closest("#hdrAv")) close(); };
  const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
  setTimeout(() => { addEventListener("mousedown", out, true); addEventListener("keydown", esc, true); }, 0);
  dlFill(pop); const dl = pop.querySelector<HTMLElement>("a.dl-app"); if (dl) dl.onclick = () => setTimeout(close, 0);
  pop.onclick = (e) => { const b = (e.target as Element).closest("[data-a]") as HTMLElement | null; if (!b) return; const a = b.dataset.a;
    if (a === "lang"){ const items: any[] = [[t("Automático (idioma do aparelho)") + (!cur ? " ✓" : ""), () => setL("")]].concat(LANGS.map(([c, n]: any) => [n + (cur === c ? " ✓" : ""), () => setL(c)])); close(); menuAt($("hdrAv"), items); return; }
    close();
    ({ profile: () => comPageOpen({ tab: "profile" }), login: () => tmAuth.login(), community: () => comPageOpen({ tab: "ideas", feedTab: "recent" }), chat: () => chatOpen(), notes: () => comPageOpen({ tab: "notes" }),
      cfg: () => openAppCfg(window.tmUpd && tmUpd.has() ? "upd" : undefined), upd: () => tmUpd.open(), keys: () => openShortcuts(), news: () => openNews(), report: () => openReport(), about: () => openAboutSide(), stream: () => streamSet(!streamOn()),
      logout: () => confirmBox(t("Sair"), [t("Sair da conta neste aparelho?"), trAutoNote()].filter(Boolean).join("\n\n"), t("Sair"), () => tmAuth.logout()) } as Record<string, () => void>)[a]();
  };
  function setL(c: string){ try { if (c) localStorage.setItem("tm-lang", c); else localStorage.removeItem("tm-lang"); if (allowStoreWrite()) localStorage.setItem(KEY, JSON.stringify(store)); } catch (_) {} location.reload(); }
}

/* ---------- botões Comunidade e Chat no pé da barra da direita (Windows) ---------- */
function comRailButtons(): void {
  const rail = $("siderail"); if (!rail || window.TM_MOBILE || $("comRail")) return;
  let foot = rail.querySelector(".rail-foot") as HTMLElement | null; if (!foot){ setTimeout(comRailButtons, 300); return; }
  const grp = document.createElement("div"); grp.className = "rail-com";
  grp.innerHTML = '<button id="comRail" title="' + escH(t("Comunidade")) + '" aria-label="' + escH(t("Comunidade")) + '">' + ph("users") + '<span class="badge com-rail-badge" style="display:none"></span></button>' +
    '<button id="noteRail" title="' + escH(t("Notificações e novidades")) + '" aria-label="' + escH(t("Notificações")) + '">' + ph("bell-simple") + '<span class="badge note-rail-badge" style="display:none"></span></button>' +
    '<button id="chatRail" title="' + escH(t("Chat (mensagens)")) + '" aria-label="' + escH(t("Chat")) + '">' + ph("chat-circle-dots") + '<span class="badge chat-rail-badge" style="display:none"></span></button>';
  foot.insertBefore(grp, foot.firstChild);
  ($("comRail") as HTMLElement).onclick = () => comPageIsOpen() ? (comTabMode() ? comPageHide() : comPageClose()) : comTab.open && $("comPage") ? comPageShow() : comPageOpen({ tab: "ideas", feedTab: "recent" });
  ($("noteRail") as HTMLElement).onclick = () => { if (comPageIsOpen() && comV.tab === "notes"){ if (comTabMode()) comPageHide(); else comPageClose(); } else comPageOpen({ tab: "notes" }); };
  ($("chatRail") as HTMLElement).onclick = () => { if (store.sideTab === "comPane" && store.sideOpen){ store.sideOpen = false; syncSide(); save(); } else chatOpen(chatV.handle); };
  comSyncRail(); comBadges();
}
function comSyncRail(): void { comPagePlace(); const nt = comPageIsOpen() && comV.tab === "notes"; const c = $("comRail"); if (c) c.classList.toggle("on", comPageIsOpen() && !nt); const nb = $("noteRail"); if (nb) nb.classList.toggle("on", nt); const h = $("chatRail"); if (h) h.classList.toggle("on", store.sideTab === "comPane" && !!store.sideOpen); }

/* ---------- Android ---------- */
function comOpenMobile(tab: ComView["tab"], v?: ComView): void {
  let ov = $("comMobile"); if (!ov){ ov = document.createElement("div"); ov.id = "comMobile"; ov.className = "com-page"; document.body.appendChild(ov); }
  ov.style.display = "flex"; comBack.length = 0; comV = v || { tab, feedTab: "recent" }; comMe = null; comRender();
}
function comCloseMobile(): void { const ov = $("comMobile"); if (ov) ov.style.display = "none"; clearInterval(comDmPoll); }
if (window.TM_MOBILE){ const _b = window.tmBack; window.tmBack = () => { const ov = $("comMobile"); if (ov && ov.style.display !== "none" && !document.querySelector(".modal.open")){ if (!comBackGo()) comCloseMobile(); return true; } return _b ? _b() : false; }; }
else addEventListener("keydown", (e) => { if (e.key === "Escape" && comPageIsOpen() && !document.querySelector(".modal.open,#avPop,#ctx[style*=block]") && !(e.target as Element).closest("input,textarea")){ if (!comBackGo() && !comTabMode()) comPageClose(); } });
window.tmComHide = () => { if (comTab.active) comPageHide(); };
window.tmComTabs = comTabRender;
/* clicar numa aba de layout com a comunidade na frente volta aos gráficos (a aba da comunidade continua aberta) */
document.addEventListener("pointerdown", (e) => { const tb = (e.target as Element).closest && (e.target as Element).closest("#tabs .tab:not(.comtab)"); if (tb && comTab.active && !(e.target as Element).closest(".tx")) comPageHide(); }, true);

window.tmCom = { badges: comBadges, render: comRender, onDm: comOnDm, onNote: comOnNote, open: comPageOpen, close: comPageClose, chat: chatOpen, openMobile: comOpenMobile, closeMobile: comCloseMobile, isMobileOpen: () => { const ov = $("comMobile"); return !!ov && ov.style.display !== "none" && ov.style.display !== ""; }, unread: comUnreadPull, fxLoad: comFxLoad, fxCache: () => comFxCache.list, addToChart: comAddToChart,
  publish: (src?: string, name?: string) => { comPageOpen({ tab: "scripts", sub: "publish" }); setTimeout(() => { const s = $("cpS") as HTMLTextAreaElement, ti = $("cpT") as HTMLInputElement; if (s && src) s.value = src; if (ti && name) ti.value = name; }, 400); } };
/* o painel lateral "comPane" agora é o Chat */
document.addEventListener("click", (e) => { const b = (e.target as Element).closest && (e.target as Element).closest('[data-tab="comPane"]'); if (b) setTimeout(() => { chatRender(); comUnreadPull(); }, 0); });
setTimeout(() => { hdrAvPaint(); comRailButtons(); if (store.sideTab === "comPane" && store.sideOpen && !window.TM_MOBILE) chatRender(); }, 0);
setInterval(comSyncRail, 1500);
setTimeout(() => { comUnreadPull(); comFxLoad(); }, 8000); setInterval(comUnreadPull, 120000);
