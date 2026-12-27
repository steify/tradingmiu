/* 0.44.6: botões no pé da barra lateral direita — Novidades, Reportar problema e Sobre.
   Novidades: postagens gerais para todos, como um blog. As postagens são escritas
   em todos os idiomas do app e publica na API (src/news/posts.ts); o app busca em /api/news. */

const NEWS_EVERY = 3 * 3600e3;
let newsData: { latest: number; posts: any[] } = { latest: 0, posts: [] };
let newsAt = 0, newsShownLatest = 0;

function newsTxt(m: Record<string, string> | undefined): string {
  if (!m) return "";
  return m[LANG] || m[String(LANG).split("-")[0]] || m.en || m.pt || "";
}

/* corpo da postagem: texto simples → HTML seguro (parágrafos, listas "- ", **negrito**, links https) */
function newsBody(src: string): string {
  const inline = (s: string) => escH(s)
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/https:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + "</a>");
  return String(src || "").split(/\n\s*\n/).map((blk) => {
    const lines = blk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return "";
    if (lines.every((l) => l.startsWith("- "))) return "<ul>" + lines.map((l) => "<li>" + inline(l.slice(2)) + "</li>").join("") + "</ul>";
    return "<p>" + lines.map(inline).join("<br>") + "</p>";
  }).join("");
}

function newsDate(d: string): string {
  try { return new Date(d + "T12:00:00").toLocaleDateString(LOCALE, { day: "2-digit", month: "short", year: "numeric" }); } catch (_) { return d; }
}

function newsUnread(): number {
  const seen = +store.newsSeen || 0;
  return newsData.posts.filter((p) => p.id > seen).length;
}

function newsBadge(): void {
  const b = $("newsBadge"), n = newsUnread(); if (b){ b.textContent = n ? String(n > 9 ? "9+" : n) : ""; b.classList.toggle("on", !!n); }
  if (window.tmCom && tmCom.badges) tmCom.badges();   /* 0.49.2: anúncios contam no sino da comunidade */
  const m = document.querySelector('#mePane [data-a="news"] .badge') as HTMLElement | null;
  if (m){ m.textContent = n ? String(n > 9 ? "9+" : n) : ""; m.classList.toggle("on", !!n); }
}

async function newsFetch(force?: boolean): Promise<void> {
  if (!force && Date.now() - newsAt < NEWS_EVERY) return;
  newsAt = Date.now();
  try {
    const api = window.tmAuth && tmAuth.api ? tmAuth.api : "https://tradingmiu.steify.com/api";
    const r = await fetch(api + "/news", { cache: "no-store" });
    if (!r.ok) return;
    const d = await r.json();
    if (!d || !Array.isArray(d.posts)) return;
    const before = newsData.latest;
    newsData = { latest: +d.latest || 0, posts: d.posts };
    newsBadge();
    /* postagem nova enquanto o app está aberto (ou desde a última vez): avisa uma vez */
    const seen = +store.newsSeen || 0, top = newsData.posts[0];
    if (top && top.id > seen && top.id > newsShownLatest && (before || !store.newsToasted || store.newsToasted < top.id)){
      newsShownLatest = top.id; store.newsToasted = top.id; save();
      toast(t("Novidades") + ": " + newsTxt(top.title), window.TM_MOBILE ? t("Abra Perfil › Novidades para ler.") : t("Clique no sino na barra lateral para ler."));
    }
  } catch (_) { /* sem rede: tenta de novo mais tarde */ }
}

/* 0.46.4: Sobre, Reportar problema e Novidades abrem como painel lateral (encostado na barra da direita) */
function railModal(id: string, title: string, width: string, side = false): { m: HTMLElement; body: HTMLElement; close: () => void } {
  let m = $(id); if (m) m.remove();
  if (side) document.querySelectorAll(".modal.sidepanel").forEach((x) => x.remove());
  m = document.createElement("div"); m.id = id; m.className = "modal open" + (side ? " sidepanel" : "");
  const dlg = document.createElement("div"); dlg.className = "dlg raildlg" + (side ? " sidedlg noglass" : ""); dlg.style.width = width;
  dlg.innerHTML = '<div class="rd-head"><h3></h3>' + ui.icon("x", t("Fechar"), { cls: "rd-x" }) + '</div><div class="rd-body scroll"></div>';
  dlg.querySelector("h3").textContent = title;
  if (side){ const rl = $("siderail"), rr = rl && rl.offsetParent ? rl.getBoundingClientRect() : null, hd = document.querySelector("#tabsbar, header, #top") as HTMLElement | null;
    const right = rr ? Math.max(0, innerWidth - rr.left) : 0; m.style.right = right + "px"; m.style.left = "0"; m.style.width = "auto"; dlg.style.right = right + "px";
    if (rr && rr.top > 0) dlg.style.top = rr.top + "px"; }
  m.appendChild(dlg); document.body.appendChild(m);
  const close = () => { m.classList.remove("open"); setTimeout(() => m.remove(), 0); };
  m.addEventListener("mousedown", (e) => { if (e.target === m) close(); });
  m.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  (dlg.querySelector(".rd-x") as HTMLElement).onclick = close;
  return { m, body: dlg.querySelector(".rd-body") as HTMLElement, close };
}

/* 0.46.5: no Windows, Novidades/Reportar/Sobre abrem NO LUGAR da lista de ativos/alertas (mesmo painel, fundo preto);
   clicar de novo (ou no X) volta para o que estava. No celular seguem como painel por cima. */
const RAIL_PANES: Record<string, string> = { news: "newsPane", report: "reportPane", about: "aboutPane" };
let railPrev = "wlPane", railWasOpen = true;
function railPanel(key: string, title: string, width: string): { body: HTMLElement; close: () => void } {
  const ids: Record<string, string> = { news: "newsModal", report: "reportModal", about: "aboutSide" };
  if (window.TM_MOBILE || !$("wlPane")){ const r = railModal(ids[key], title, width, true); return { body: r.body, close: r.close }; }
  const id = RAIL_PANES[key]; let pn = $(id);
  if (!pn){ pn = document.createElement("div"); pn.className = "tabpane railpane"; pn.id = id; const par = ($("wlPane") as HTMLElement).parentElement as HTMLElement, tp = par.querySelectorAll(":scope > .tabpane"); par.insertBefore(pn, tp[tp.length - 1].nextSibling); }
  pn.innerHTML = '<div class="rp-head"><h3></h3>' + ui.icon("x", t("Fechar"), { cls: "rd-x" }) + '</div><div class="rp-body scroll"></div>';
  (pn.querySelector("h3") as HTMLElement).textContent = title;
  if (!Object.values(RAIL_PANES).includes(store.sideTab)){ railPrev = store.sideTab || "wlPane"; railWasOpen = !!store.sideOpen; }
  const close = () => { if (store.sideTab === id){ store.sideTab = railPrev; store.sideOpen = railWasOpen; syncSide(); save(); } };
  (pn.querySelector(".rd-x") as HTMLElement).onclick = close;
  if (store.pineOpen && !store.pinePush) store.pineOpen = false;
  store.sideTab = id; store.sideOpen = true; syncSide(); save();
  return { body: pn.querySelector(".rp-body") as HTMLElement, close };
}
function openNews(): void {
  const { body } = railPanel("news", t("Novidades"), "min(440px, 100vw)");
  const draw = () => {
    if (!newsData.posts.length){ body.innerHTML = '<p class="note">' + escH(t("Nenhuma novidade por enquanto.")) + "</p>"; return; }
    const seen = +store.newsSeen || 0;
    body.innerHTML = newsData.posts.map((p) =>
      '<article class="npost' + (p.id > seen ? " new" : "") + '"><div class="nmeta">' + escH(newsDate(p.date)) + (p.id > seen ? ' <span class="nnew">' + escH(t("novo")) + "</span>" : "") + "</div>" +
      "<h4>" + escH(newsTxt(p.title)) + "</h4>" + newsBody(newsTxt(p.body)) + "</article>").join("");
    if (newsData.latest > seen){ store.newsSeen = newsData.latest; save(); newsBadge(); }
  };
  draw();
  newsFetch(true).then(() => { if (body.isConnected) draw(); });
}

function openReport(): void {
  const { body, close } = railPanel("report", t("Reportar problema ou sugestão"), "min(420px, 100vw)");
  const logged = !!(window.tmAuth && tmAuth.user && tmAuth.authed);
  const plat = IS_WINAPP ? "windows" : IS_APP ? "android" : "web";
  const tech = () => "TradingMiu " + (window.TM_VER || "") + " · " + plat + " · " + innerWidth + "×" + innerHeight + " · " + navigator.userAgent;
  body.innerHTML =
    /* 0.53.7: aqui fica todo o feedback — problema, sugestão ou mensagem (saiu da tela Sobre) */
    /* 0.54.0: os três botões ficavam cortados — virou lista de seleção, larga e com letra maior */
    ui.field(t("Tipo"), ui.select([["bug", t("Problema")], ["ideia", t("Sugestão")], ["msg", t("Mensagem")]], { id: "rpKind", value: "bug" })) +
    '<p class="note" style="margin-top:0" id="rpHint">' + escH(t("Conte o que aconteceu e, se puder, o que você fez antes. A mensagem vai direto para a Steify.")) + "</p>" +
    ui.field(t("Mensagem"), ui.area({ id: "rpText", ph: t("Ex.: ao abrir o alerta do BTC no 1h, a janela fechou sozinha."), attrs: { rows: 7, maxlength: 4000 } })) +
    ui.check(t("Incluir dados técnicos (versão, sistema e tamanho da tela)"), { id: "rpTech", on: true }) +
    '<p class="btns" style="gap:8px;flex-wrap:wrap">' + ui.btn(t("Enviar"), { id: "rpSend", kind: "main", icon: "paper-plane-tilt" }) +
    '<a class="ab-btn" target="_blank" rel="noopener" id="rpGh">' + ph("github-logo") + escH(t("Abrir no GitHub")) + "</a></p>" +
    '<p class="note" id="rpMsg"></p>';
  const tx = body.querySelector("#rpText") as HTMLTextAreaElement, send = body.querySelector("#rpSend") as HTMLButtonElement;
  const msg = body.querySelector("#rpMsg") as HTMLElement, gh = body.querySelector("#rpGh") as HTMLAnchorElement, tc = body.querySelector("#rpTech") as HTMLInputElement;
  let kind = "bug";
  const HINT: Record<string, [string, string]> = {
    bug: [t("Conte o que aconteceu e, se puder, o que você fez antes. A mensagem vai direto para a Steify."), t("Ex.: ao abrir o alerta do BTC no 1h, a janela fechou sozinha.")],
    ideia: [t("Tem uma ideia ou melhoria? Conte como gostaria que funcionasse."), t("Ex.: poder salvar um modelo de alertas para usar em vários ativos.")],
    msg: [t("Mande uma mensagem para a Steify."), t("Escreva aqui…")] };
  (body.querySelector("#rpKind") as HTMLSelectElement).addEventListener("change", (e) => {
    kind = (e.target as HTMLSelectElement).value || "bug";
    (body.querySelector("#rpHint") as HTMLElement).textContent = HINT[kind][0]; tx.placeholder = HINT[kind][1]; tc.checked = kind === "bug"; gh.href = ghUrl(); });
  const ghUrl = () => ABOUT_LINKS.issues + "?labels=" + (kind === "ideia" ? "enhancement" : kind === "msg" ? "question" : "bug") + "&body=" + encodeURIComponent(tx.value.trim() + (tc.checked ? "\n\n---\n" + tech() : ""));
  gh.href = ghUrl(); tx.oninput = tc.onchange = () => { gh.href = ghUrl(); };
  if (!logged){ send.disabled = true; msg.textContent = t("Entre com uma conta para enviar por aqui, ou abra no GitHub."); }
  setTimeout(() => tx.focus(), 0);
  send.onclick = async () => {
    const text = tx.value.trim();
    if (text.length < 5){ msg.textContent = kind === "bug" ? t("Escreva um pouco mais sobre o problema.") : t("Escreva um pouco mais."); return; }
    send.disabled = true; msg.textContent = t("Enviando…");
    try {
      const r = await tmAuth.authed("/feedback", { method: "POST", body: { kind, text: text + (tc.checked ? "\n\n" + tech() : ""), ver: window.TM_VER || "", plat } });
      if (r.ok){ toast(kind === "bug" ? t("Problema enviado") : t("Mensagem enviada"), t("Obrigado! A Steify vai olhar.")); close(); return; }
      msg.textContent = r.status === 429 ? t("Muitas mensagens seguidas. Tente de novo mais tarde.") : t("Não foi possível enviar.");
    } catch (_) { msg.textContent = t("Sem conexão com o servidor."); }
    send.disabled = false;
  };
}

function openAboutSide(): void { const { body } = railPanel("about", t("Sobre"), "min(420px, 100vw)"); body.classList.add("aboutbody"); renderAbout(body); }
function railExtras(): void {
  const rail = $("siderail"); if (!rail || rail.querySelector(".rail-foot")) return;
  const foot = document.createElement("div"); foot.className = "rail-foot";
  /* 0.49.2: Novidades entraram no sino (notificações) da comunidade; o megafone fica só no celular.
     Reportar problema e Sobre continuam na barra, além do menu da conta. */
  foot.innerHTML = (window.TM_MOBILE ? '<button data-x="news" data-pane="newsPane" title="' + escH(t("Novidades")) + '" aria-label="' + escH(t("Novidades")) + '">' + ph("megaphone") + '<span class="badge" id="newsBadge"></span></button>' : "") +
    '<button data-x="report" data-pane="reportPane" title="' + escH(t("Reportar problema")) + '" aria-label="' + escH(t("Reportar problema")) + '">' + ph("bug") + "</button>" +
    '<button data-x="about" data-pane="aboutPane" title="' + escH(t("Sobre")) + '" aria-label="' + escH(t("Sobre")) + '">' + ph("info") + "</button>";
  /* 0.53.5 e calendário econômico no pé da barra (o botão é movido com os eventos que já tem) */
  const eco = rail.querySelector('[data-tab="ecoPane"]'); if (eco) foot.insertBefore(eco, foot.firstChild);
  foot.addEventListener("click", (e) => {
    const b = (e.target as Element).closest("button[data-x]"); if (!b) return;
    const k = (b as HTMLElement).dataset.x, pid = RAIL_PANES[k];
    if (pid && store.sideTab === pid && store.sideOpen && !window.TM_MOBILE){ store.sideTab = railPrev; store.sideOpen = railWasOpen; syncSide(); save(); return; }   /* clicar de novo fecha */
    const ids: Record<string, string> = { news: "newsModal", report: "reportModal", about: "aboutSide" }, open0 = $(ids[k]);
    if (open0 && open0.classList.contains("open")){ open0.remove(); return; }
    ({ news: openNews, report: openReport, about: openAboutSide } as Record<string, () => void>)[b.dataset.x]();
  });
  rail.appendChild(foot);
  newsBadge();
}

/* 0.46.4: depois de 2 dias de uso, um convite para avaliar o app e apoiar o projeto.
   periódico em todas as versões (Windows, macOS, Android, web):
   - confere a cada hora e ao voltar para o app (antes era só 45 s depois de abrir — quem deixava o app aberto não via);
   - "Agora não" pergunta de novo em 14 dias; estrela/doação/avaliação/reportar, em 60 dias; só "Não perguntar de novo" encerra;
   - fechar no X conta como "Agora não"; com várias janelas abertas, aparece numa só (a que está em foco). */
const RATE_K = "tm-rate";
function rateState(): any {
  let st: any = {}; try { st = JSON.parse(localStorage.getItem(RATE_K) || "{}") || {}; } catch (_) {}
  /* versões antigas gravavam "never" também ao clicar em estrela/doação: vira "acted" (pergunta de novo em 60 dias) */
  if (!st.v){ if (st.never){ st.acted = st.never; delete st.never; } st.v = 2; rateSave(st); }
  return st;
}
function rateSave(o: any): void { try { localStorage.setItem(RATE_K, JSON.stringify(o)); } catch (_) {} }
function rateAsk(force = false): void {
  const st = rateState(), now = Date.now(), DAY = 86400000;
  if (!st.first){ st.first = now; rateSave(st); }
  if (!force && (st.never || now - st.first < 2 * DAY || (st.later && now - st.later < 14 * DAY) || (st.acted && now - st.acted < 60 * DAY)
    || (st.shown && now - st.shown < 3600e3) || document.hidden || (!window.TM_MOBILE && !document.hasFocus()) || $("rateModal") || document.querySelector(".modal.open"))) return;
  st.shown = now; if (!force) st.later = now; rateSave(st);   /* fechar no X conta como "Agora não" (14 dias) */
  const L: any = ABOUT_LINKS, { body, close } = railModal("rateModal", t("Está gostando do TradingMiu?"), "min(440px, 94vw)");
  body.innerHTML = '<p class="note" style="font-size:13px">' + escH(t("O TradingMiu é feito por uma equipe pequena. Se está gostando do app, considere apoiar o projeto dando uma estrela no repositório do GitHub ou até fazendo uma doação — isso ajuda a manter os serviços gratuitos para a maior parte dos usuários e os nossos servidores ativos:")) + "</p>" +
    '<div class="rate-acts">' +
      '<a class="active" href="' + escH(L.repo) + '" target="_blank" rel="noopener" data-r="star">' + ph("star") + escH(t("Dar uma estrela no GitHub")) + "</a>" +
      (L.playStore ? '<a href="' + escH(L.playStore) + '" target="_blank" rel="noopener" data-r="store">' + ph("google-play-logo") + escH(t("Avaliar na Play Store")) + "</a>" : "") +
      ui.btn(t("Fazer uma doação"), { icon: "heart", cls: "u-side", data: { r: "donate" } }) + ui.btn(t("Algo não está bom? Conte para nós"), { icon: "bug", cls: "u-side", data: { r: "bug" } }) +
    '</div><div class="btns">' + ui.btn(t("Não perguntar de novo"), { kind: "quiet", data: { r: "never" } }) + ui.btn(t("Agora não"), { data: { r: "later" } }) + "</div>";
  body.querySelectorAll("[data-r]").forEach((b) => (b as HTMLElement).addEventListener("click", () => { const k = (b as HTMLElement).dataset.r, s2 = rateState();
    if (k === "later") s2.later = Date.now(); else if (k === "never") s2.never = Date.now(); else s2.acted = Date.now();
    rateSave(s2); close();
    if (k === "donate") setTimeout(() => { openAboutSide(); const a = document.querySelector(".aboutbody"), h = a && [...a.querySelectorAll(".u-sec")].pop(); if (h) h.scrollIntoView({ block: "start" }); }, 50);
    if (k === "bug") setTimeout(openReport, 50); }));
}
setTimeout(() => rateAsk(), 45000);
setInterval(() => rateAsk(), 3600e3);
document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(() => rateAsk(), 5000); });

window.tmNews = { open: openNews, report: openReport, about: openAboutSide, rate: rateAsk, fetch: newsFetch, unread: newsUnread, badge: newsBadge,
  posts: () => newsData.posts, markSeen: () => { if (newsData.latest > (+store.newsSeen || 0)){ store.newsSeen = newsData.latest; save(); newsBadge(); } } };
railExtras();
setTimeout(() => newsFetch(true), 4000);
setInterval(() => newsFetch(), 15 * 60e3);
document.addEventListener("visibilitychange", () => { if (!document.hidden) newsFetch(); });
