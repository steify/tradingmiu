/* ======================================================================
   Alertas na nuvem (com a conta): o servidor avalia os alertas marcados "na nuvem" e avisa pelo
   @TradingMiuBot no Telegram, mesmo com o app fechado. API: /api/alerts, /api/telegram (tradingmiu-api, PR #4).
   - com a conta, TODOS os alertas vão para a nuvem: preço, Multi Alerts RSI e indicadores em Pine (o script roda no servidor);
     o servidor avisa pelo Telegram e pelo push de todos os aparelhos ligados à conta; sem conta, só no app aberto
   - disparos chegam na hora pelo GET /alerts/stream (Server-Sent Events); o app não repete o que a nuvem já avisa
   - Telegram: Notificações de alerta › Conectar Telegram (link de uso único t.me/TradingMiuBot?start=…)
   ====================================================================== */
/** disparo da nuvem no registro (GET /alerts/log e evento "alert" do stream); chave do lido = "c" + ms + text */
interface CloudEvent { t: string; text: string; sent?: string; cid?: string | null; tk?: string }
/** "lido" da conta (GET/POST /alerts/read e evento "read" do stream) */
interface ReadState { seen?: number | null; read?: string[]; key?: string | null }
/** regra de alerta mandada ao servidor (PUT /alerts) */
interface CloudRule { cid: string; kind: "price" | "multirsi" | "pine"; active: boolean; armedAt: number; params: Record<string, unknown> }
const Cloud = (() => {
  const CLOUD_LOG_N = 1000;
  let tg: any = null, tgAt = 0, problems: Record<string, string> = {}, unsupported: string[] = [], lastSig = "", syncT: any = 0, state = "idle", log: CloudEvent[] = [], logAt = 0, err = "";
  const on = () => !!(window.tmAuth && tmAuth.user);
  /* fonte que o app usa para o símbolo (o servidor consulta a mesma) */
  const feedHint = sym => { const f = feedOf(String(sym || "").toUpperCase()); return f ? {src:f.src, s:f.s} : null; };
  const api = <T = any>(path: string, opt?: ApiOpt): Promise<ApiRes<T>> => tmAuth.authed<T>(path, opt || {});
  /* regras que vão para o servidor */
  function rules(): CloudRule[] {
    const out: CloudRule[] = [];
    /* fuso do aparelho: o servidor põe o horário do disparo no aviso do Telegram/push ("Nome (13:42:05)") */
    let tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch(e) {}
    /* som do alerta vai junto: é o mesmo em todos os aparelhos da conta (o escolhido por último vale) */
    sndMig();
    const ch = a => ({tg:a.telegram !== false, push:a.app !== false, expiresAt:a.expires || 0, name:a.name || "", ...(tz ? {tz} : {}), ...(a.noSym ? {noSym:true} : {}),
      snd:{s:typeof sndKey === "function" ? sndKey(a.sound || "bell") : (a.sound || "bell"), on:a.soundOn !== false, r:+a.repeat || 1, at:+a.sndAt || 0},
      ...(a.hook && a.hook.on !== false && a.hook.url ? {hook:{url:a.hook.url, msg:a.hook.msg || ""}} : {})});
    const armed = a => +a.armedAt || +a.created || 0;   /* quando foi ligado/editado: o servidor não religa um "uma vez" que já disparou depois disso */
    store.alerts.filter(a => a.kind !== "ind").forEach(a => out.push({cid:String(a.id), kind:"price", active:!!a.active && !alertExpired(a), armedAt:armed(a), params:Object.assign({symbol:a.symbol, feed:feedHint(a.symbol), cond:a.cond || "cross", price:+a.price, once:!!a.once, note:a.note || "", msg:typeof alertMsg === "function" ? alertMsg(a) : ""}, ch(a))}));
    /* indicadores em Pine com alerta na nuvem: o script vai junto e roda no servidor */
    /* a cópia do indicador guardada no alerta (vários alertas por indicador, cada um com as suas entradas) */
    const snapOf = a => { if (a.ind && a.ind.params) return {ind:a.ind, sl:{symbol:a.symbol, interval:a.interval}}; const f = findIndOfAlert(a); return f ? {ind:f.ind, sl:f.sl} : null; };
    store.alerts.filter(a => a.kind === "ind").forEach(a => { const f = snapOf(a); if (!f || f.ind.type !== "multirsi") return;
      const P0 = f.ind.params, feeds = {}; for (let i = 1; i <= 10; i++){ const s = P0["s" + i]; if (s) feeds[s] = feedHint(s); }
      out.push({cid:String(a.id), kind:"multirsi", active:!!a.active && !alertExpired(a), armedAt:armed(a), params:Object.assign({}, P0, {chartTf:f.sl.interval, feeds}, ch(a))}); });
    store.alerts.filter(a => a.kind === "ind").forEach(a => { const f = snapOf(a); if (!f || f.ind.type !== "pine" || !f.ind.params || !f.ind.params.src) return;
      const p = f.ind.params, feeds = {}; ((p.src.match(/request\.security\(\s*["']([^"']+)["']/g) || []).map(x => x.replace(/^.*["']([^"']+)["']$/, "$1"))).forEach(sy => { if (sy.includes(":")) feeds[sy] = feedHint(sy); });
      out.push({cid:String(a.id), kind:"pine", active:!!a.active && !alertExpired(a), armedAt:armed(a), params:Object.assign({src:p.src, libs:pineLibsOf(p.src), inputs:p.inputs || {}, symbol:f.sl.symbol, tf:f.sl.interval, title:p._title || "", feed:feedHint(f.sl.symbol), feeds}, ch(a))}); });
    return out;
  }
  async function sync(force){
    if (!on()) return;
    /* com a conta, todos os alertas ficam na nuvem (o servidor calcula e avisa todos os aparelhos da conta) */
    let mark = false; store.alerts.forEach(a => { if (!a.cloud){ a.cloud = true; mark = true; } }); if (mark && typeof save === "function") save();
    let r = rules(), sig = JSON.stringify(r);
    if (!force && sig === lastSig) return;
    state = "sync";
    try {
      /* antes de mandar: traz o que mudou nos outros aparelhos (alertas novos, excluídos, já disparados) */
      if (await pull()){ r = rules(); sig = JSON.stringify(r); }
      /* cada aparelho manda os seus alertas (merge) e diz quais excluiu; os dos outros aparelhos continuam no servidor */
      const cids = r.map(x => x.cid), removed = (store.cloudMine || []).filter(c => !cids.includes(c));
      const res = await api("/alerts", {method:"PUT", body:{rules:r, merge:true, removed}});
      if (res.ok){ lastSig = sig; store.cloudMine = cids; _saveCloud0(); unsupported = res.data.unsupported || []; if (typeof planLimited === "function") planLimited(res.data.limited || []); err = ""; state = "ok"; await loadRules(); }
      else { state = "err"; err = res.status === 404 ? t("o servidor ainda não tem os alertas na nuvem") : ((res.data && res.data.message) || "HTTP " + res.status); }
    } catch(e){ state = "err"; err = t("sem conexão com o servidor"); }
    if (typeof renderAlerts === "function") renderAlerts();
  }
  async function loadRules(){ await pull(); }
  /* alertas da conta no servidor → este aparelho. Devolve true se mudou algo aqui. */
  let pulling = null;
  function pull(){ return pulling || (pulling = doPull().finally(() => { pulling = null; })); }
  async function doPull(){ sndMig();
    let r; try { r = await api("/alerts"); } catch(e){ return false; }
    if (!r.ok || !r.data) return false;
    const srv = r.data.rules || [], gone = new Set(r.data.gone || []), by = new Map(srv.map(x => [x.cid, x]));
    problems = {}; srv.forEach(x => { if (x.problem) problems[x.cid] = x.problem; });
    let ch = false; const syms = new Set();
    /* excluídos em outro aparelho */
    store.alerts.slice().forEach(a => { const c = cidOf(a); if (!c || !gone.has(c) || by.has(c)) return;
      store.alerts.splice(store.alerts.indexOf(a), 1); syms.add(a.symbol); ch = true;
      const f = a.kind === "ind" && findIndOfAlert(a); if (f){ f.ind.params.alertId = null; f.ind.params.alertsOn = false; } });
    /* criados em outro aparelho */
    const local = new Set(store.alerts.map(cidOf).filter(Boolean)), had = new Set(store.cloudMine || []);   /* "had" e não está aqui = excluído neste aparelho, ainda vai sair do servidor */
    srv.forEach(x => { if (x.kind !== "price" || local.has(x.cid) || had.has(x.cid)) return; const p = x.params || {};
      store.alerts.unshift({id:x.cid, created:Date.now(), armedAt:0, kind:"price", symbol:String(p.symbol || ""), cond:p.cond || "cross", price:+p.price, note:p.note || "", once:!!p.once,
        name:p.name || "", expires:p.expiresAt || null, app:p.push !== false, noSym:!!p.noSym, telegram:p.tg !== false, ...sndFrom(p, store.alertDef || {}), cloud:true, active:!!x.active,
        lastFired:Date.parse(x.lastFiredAt || "") || 0});
      (store.cloudMine = store.cloudMine || []).push(x.cid);   /* já está no servidor: excluir aqui tira de lá */
      syms.add(String(p.symbol || "")); ch = true; });
    /* alertas de indicador que estão na nuvem e não neste aparelho (criados em outro, ou de versões antigas que não
       mostravam na lista): entram na lista com a cópia do indicador que o servidor tem, para pausar/editar/excluir */
    const D = store.alertDef || {};
    srv.forEach(x => { if ((x.kind !== "pine" && x.kind !== "multirsi") || local.has(x.cid) || had.has(x.cid)) return; const p = x.params || {};
      const snap = x.kind === "pine" ? {type:"pine", params:{src:String(p.src || ""), inputs:p.inputs || {}, _title:p.title || ""}}
        : {type:"multirsi", params:Object.fromEntries(Object.entries(p).filter(([k]) => !["chartTf", "feeds", "tg", "push", "expiresAt", "name", "noSym"].includes(k)))};
      const sym = String(x.kind === "pine" ? p.symbol || "" : p.s1 || ""), iv = String(x.kind === "pine" ? p.tf || "" : p.chartTf || "");
      store.alerts.unshift({id:x.cid, created:Date.now(), armedAt:0, kind:"ind", symbol:sym, interval:iv, title:(x.kind === "pine" ? p.title : "Multi Alerts RSI (Miu)") || "Pine", ind:snap,
        name:p.name || "", expires:p.expiresAt || null, app:p.push !== false, noSym:!!p.noSym, telegram:p.tg !== false, ...sndFrom(p, D),
        cloud:true, active:!!x.active, lastFired:Date.parse(x.lastFiredAt || "") || 0});
      (store.cloudMine = store.cloudMine || []).push(x.cid);
      ch = true; });
    /* som escolhido em outro aparelho depois do daqui: passa a valer aqui também */
    srv.forEach(x => { const sd = x.params && x.params.snd; if (!sd || !sd.s) return; const a = store.alerts.find(q => cidOf(q) === x.cid); if (!a) return;
      if ((+sd.at || 0) > (+a.sndAt || 0) && (a.sound !== sd.s || (a.soundOn !== false) !== (sd.on !== false) || (+a.repeat || 1) !== (+sd.r || 1))){
        a.sound = sd.s; a.soundOn = sd.on !== false; a.repeat = +sd.r || 1; a.sndAt = +sd.at; ch = true; }
      else if ((+sd.at || 0) > (+a.sndAt || 0)) a.sndAt = +sd.at; });
    /* "uma vez" que já disparou na nuvem (com este aparelho fechado): desliga aqui também e tira a linha do gráfico */
    srv.forEach(x => { if (x.active) return; const a = store.alerts.find(q => cidOf(q) === x.cid); const f = Date.parse(x.lastFiredAt || "") || 0;
      if (a && a.kind !== "ind" && a.active && f && f > (+a.armedAt || +a.created || 0)){ a.active = false; a.stopReason = "once"; a.lastFired = f; syms.add(a.symbol); ch = true; } });
    /* alerta deste aparelho que sumiu do servidor sem ter sido excluído (ex.: app antigo noutro aparelho): manda de novo */
    const mine = new Set(store.cloudMine || []);
    if (store.alerts.some(a => { const c = cidOf(a); return c && mine.has(c) && !by.has(c) && !gone.has(c); })){ lastSig = ""; soon(); }
    if (ch){ if (typeof indAlertsSync === "function") indAlertsSync(); _saveCloud0(); if (typeof renderAlerts === "function") renderAlerts();
      if (typeof Quotes !== "undefined") Quotes.want(); if (typeof refreshDrawings === "function") syms.forEach(s => s && refreshDrawings(s)); if (typeof applyInds === "function") applyInds(); }
    return ch;
  }
  function sndFrom(p, D){ const sd = p.snd; return sd && sd.s ? {sound:sd.s, soundOn:sd.on !== false, repeat:+sd.r || 1, sndAt:+sd.at || 0}
    : {sound:D.sound || store.notify.soundName || "bell", soundOn:D.soundOn !== false, repeat:D.repeat || 1, sndAt:0}; }
  /* alertas de antes desta versão sem a data do som: no Windows (onde foram escolhidos) contam como mais novos, nos outros
     aparelhos como mais antigos — assim o celular adota os sons do Windows na primeira sincronização */
  function sndMig(){ if (store.sndMig) return; store.sndMig = 1; const w = typeof IS_WINAPP !== "undefined" && IS_WINAPP; (store.alerts || []).forEach(a => { if (a.sndAt == null) a.sndAt = w ? Date.now() : 0; }); }
  /* ---- "lido" da conta: o que um aparelho marca como lido vale para os outros (POST/GET /alerts/read + evento "read") ---- */
  function readPost(body: {seen?: number; key?: string; keys?: string[]}){ if (!on()) return; api("/alerts/read", {method:"POST", body}).catch(() => {}); }
  function readApply(d: ReadState, quiet?: boolean){ if (!d) return; let ch = false;
    if (+d.seen && +d.seen > (store.alSeen || 0)){ store.alSeen = +d.seen; store.alRead = []; ch = true; if (typeof alCardsClear === "function") alCardsClear(); }
    (d.read || []).concat(d.key ? [d.key] : []).forEach(k => { if (!Array.isArray(store.alRead)) store.alRead = []; if (!store.alRead.includes(k)){ store.alRead.push(k); ch = true; if (typeof alTrayCancel === "function") alTrayCancel(k); }
      /* o cartão pode ter vindo do app (chave l…) ou do stream: casa também pelo texto e horário */
      if (typeof alCardDrop === "function") alCardDrop(k); });
    if (ch){ store.alRead = store.alRead.slice(-1000); if (typeof save === "function") save(); if (typeof alBadge === "function") alBadge(); if (!quiet && typeof renderAlerts === "function") renderAlerts(); } }
  async function readPull(){ if (!on()) return; try { const r = await api("/alerts/read"); if (r.ok) readApply(r.data); } catch(e) {} }
  /* grava sem pedir outra sincronização (o save do app chama Cloud.soon) */
  function _saveCloud0(){ _saveCloud(); }
  /* traz as mudanças dos outros aparelhos: ao voltar para o app e a cada minuto com ele na tela */
  setInterval(() => { if (on() && document.visibilityState === "visible"){ pull(); readPull(); listPull(); } }, 60000);
  document.addEventListener("visibilitychange", () => { if (on() && document.visibilityState === "visible"){ pull(); readPull(); listPull(); } });
  /* lista de ativos de outro aparelho (aviso "sync" do stream, ao voltar para o app e a cada minuto): a mais nova vale;
     se a daqui for a mais nova (mudou com a conta fora do ar), manda de novo */
  async function listPull(){ if (!on()) return; try { const r = await api("/state/sync"); if (!r.ok || !r.data) return;
    let push = false;
    [["lists", window.tmListApply], ["quiet", window.tmQuietApply]].forEach(([g, apply]: [string, any]) => { const d = r.data[g]; if (!d) return;
      const mine = +(store.syncAt || {})[g] || 0;
      if (+d.at > mine){ if (typeof apply === "function") apply(d); } else if (mine > +d.at) push = true; });
    if (push && window.tmAuth && tmAuth.dirty) tmAuth.dirty(); } catch(e) {} }
  function soon(){ clearTimeout(syncT); syncT = setTimeout(() => sync(false), 2500); }
  async function tgStatus(force){
    if (!on()) return null;
    if (!force && tg && Date.now() - tgAt < 60000) return tg;
    try { const r = await api("/telegram"); tg = r.ok ? r.data : {enabled:false, linked:false, error:r.status === 404 ? t("o servidor ainda não tem os alertas na nuvem") : "HTTP " + r.status}; }
    catch(e){ tg = {enabled:false, linked:false, error:t("sem conexão com o servidor")}; }
    tgAt = Date.now(); return tg;
  }
  /* abre o link do bot fora do app */
  function openExt(url){
    if (window.TmAndroid && TmAndroid.openUrl) TmAndroid.openUrl(url);
    else if (window.mgApi && window.mgApi.openExternal) window.mgApi.openExternal(url);
    else window.open(url, "_blank", "noopener");
  }
  async function connect(after){
    try {
      const r = await api("/telegram/link", {method:"POST"});
      if (!r.ok){ toast("Telegram", r.status === 503 ? t("O bot do Telegram ainda não foi configurado no servidor.") : t("Não foi possível gerar o link ({0}).", r.status)); return; }
      openExt(r.data.url);
      toast("Telegram", t("No Telegram, toque em \"Iniciar\" na conversa com o @{0}.", r.data.bot));
      /* espera a ligação (até 2 min); sem resposta, diz o motivo que o servidor informa */
      let done = false, s = null;
      for (let i = 0; i < 40; i++){ await new Promise(ok => setTimeout(ok, 3000)); s = await tgStatus(true); if (s && s.linked){ done = true; toast("Telegram", t("Conectado como {0}.", s.username ? "@" + s.username : s.firstName || t("você"))); break; } }
      if (!done) toast("Telegram", s && s.webhook && s.webhook.problem ? t("O servidor não recebeu o \"Iniciar\": {0}.", s.webhook.problem) : t("O Telegram não confirmou a ligação. Toque de novo em \"Conectar Telegram\"."));
    } catch(e){ toast("Telegram", t("sem conexão com o servidor")); }
    if (after) after();
  }
  async function disconnect(after){ try { await api("/telegram", {method:"DELETE"}); } catch(e) {} await tgStatus(true); if (after) after(); }
  async function test(){ try { const r = await api("/telegram/test", {method:"POST"}); toast("Telegram", r.ok && r.data.ok ? t("Mensagem de teste enviada.") : t("Falhou: conecte o Telegram primeiro.")); } catch(e){ toast("Telegram", t("sem conexão com o servidor")); } }
  /* registro da nuvem: os últimos 1000 disparos. A carga inteira sai na abertura e a cada 10 min;
     no meio, só os disparos mais novos que o último que já temos (since), para não baixar 1000 a cada 30 s. */
  let logFull = 0;
  async function loadLog(force?: boolean){
    if (!on() || (!force && Date.now() - logAt < 30000)) return; logAt = Date.now();
    const full = force || !log.length || Date.now() - logFull > 600000;
    try {
      const r = await api<{events: CloudEvent[]}>("/alerts/log?limit=" + CLOUD_LOG_N + (full ? "" : "&since=" + encodeURIComponent(log[0].t)));
      if (!r.ok) return;
      const ev = r.data.events || [];
      if (full){ log = ev; logFull = Date.now(); }
      else if (ev.length){ const have = new Set(log.map(e => e.t + e.text)); log = ev.filter(e => !have.has(e.t + e.text)).concat(log).slice(0, CLOUD_LOG_N); }
      else return;
      if (typeof renderAlerts === "function") renderAlerts();
    } catch(e) {}
  }
  /* histórico completo do servidor, em páginas; servidor antigo (404): os 1000 mais recentes, com aviso */
  async function logAll(): Promise<{events: any[]; partial: boolean}> {
    const out: any[] = []; let cur = "";
    for (let i = 0; i < 2000; i++){
      let r: any = await api("/alerts/log/all" + (cur ? "?cursor=" + encodeURIComponent(cur) : ""));
      if (r.status === 429){ await new Promise((ok) => setTimeout(ok, 15000)); r = await api("/alerts/log/all" + (cur ? "?cursor=" + encodeURIComponent(cur) : "")); }
      if (r.status === 404 && !cur){ const o: any = await api("/alerts/log?limit=" + CLOUD_LOG_N); if (!o.ok) throw new Error("log"); const ev = o.data.events || []; return {events:ev, partial:ev.length >= CLOUD_LOG_N}; }
      if (!r.ok || !r.data) throw new Error("log");
      out.push(...(r.data.events || [])); cur = r.data.next || ""; if (!cur) break;
    }
    return {events:out, partial:false};
  }
  /* seção "Telegram — alertas na nuvem" (Notificações de alerta) */
  async function section(box){
    const draw = s => {
      if (!on()){ box.innerHTML = ui.sec(t("Alertas na nuvem (Telegram)")) + '<div class="note">' + t("Entre na sua conta para receber os alertas pelo @TradingMiuBot no Telegram, mesmo com o app fechado.") + "</div>" + ui.btn(t("Entrar ou criar conta"), {cls:"cl-in"});
        box.querySelector(".cl-in").onclick = () => { closeSheets && closeSheets(); tmAuth.login(); }; return; }
      if (!s){ box.innerHTML = ui.sec(t("Alertas na nuvem (Telegram)")) + '<div class="note">…</div>'; return; }
      const who = s.linked ? (s.username ? "@" + s.username : s.firstName || "") : "";
      box.innerHTML = ui.sec(t("Alertas na nuvem (Telegram)")) +
        '<div class="note">' + (s.error ? ph("warning") + " " + escH(s.error) : !s.enabled ? t("O bot do Telegram ainda não foi configurado no servidor.") :
          s.linked ? ph("check") + " " + t("Conectado") + (who ? " (" + escH(who) + ")" : "")   /* sem o texto extra sobre a nuvem */
          : t("Toque em Conectar: o Telegram abre a conversa com o @{0}; é só tocar em \"Iniciar\".", escH(s.bot || "TradingMiuBot"))) + "</div>" +
        '<div class="u-row">' + (s.enabled && !s.error ? (s.linked ? ui.btn(t("Testar"), {cls:"cl-test"}) + ui.btn(t("Desconectar"), {cls:"cl-off", kind:"quiet"}) : ui.btn(t("Conectar Telegram"), {cls:"cl-on", kind:"main"})) : "") + "</div>";
      const b = c => box.querySelector(c);
      if (b(".cl-on")) b(".cl-on").onclick = () => { b(".cl-on").disabled = true; b(".cl-on").textContent = t("Aguardando o Telegram…"); connect(() => tgStatus(true).then(draw)); };
      if (b(".cl-off")) b(".cl-off").onclick = () => disconnect(() => draw(tg));
      if (b(".cl-test")) b(".cl-test").onclick = test;
    };
    draw(null); draw(await tgStatus(true)); pushSection(box);
  }
  /* ---- push do Android (Firebase): registra o aparelho na conta ---- */
  const pushOk = () => !!(window.TmAndroid && TmAndroid.pushAvailable && TmAndroid.pushAvailable());
  let pushReg = null, pushOnce = false; try { pushReg = localStorage.getItem("tm-push-reg"); } catch(e) {}
  window.tmPushToken = async token => {
    if (!on() || !token) return; const k = tmAuth.user.id + "|" + token;
    if (pushReg === k && pushOnce) return; pushOnce = true;   /* registra uma vez a cada abertura do app (o servidor pode ter removido o aparelho) */
    try { const r = await api("/push/devices", {method:"POST", body:{token, platform:"android"}}); if (r.ok){ pushReg = k; try { localStorage.setItem("tm-push-reg", k); } catch(e) {} } } catch(e) {}
  };
  function pushInit(){ if (on() && pushOk() && store.pushOn !== false) TmAndroid.pushToken(); }
  setTimeout(pushInit, 4000);
  /* ---- Windows (app instalado): sem bandeja; com a janela minimizada, os alertas na nuvem chegam como notificação do Windows ---- */
  const trayOk = () => !!(IS_APP && window.mgApi && mgApi.cloudNotify && !window.TmAndroid);
  let seenT = null;
  async function trayPoll(){
    if (!trayOk() || !on() || typeof IS_LEADER !== "undefined" && !IS_LEADER) return;
    try {
      const r = await api("/alerts/log?limit=20"); if (!r.ok || !r.data) return;
      const ev = (r.data.events || []).filter(e => e && e.t && e.text), newest = ev.reduce((m, e) => e.t > m ? e.t : m, "");
      if (seenT == null){ seenT = newest; return; }   /* 1ª leitura: só marca o ponto de partida */
      const fresh = ev.filter(e => e.t > seenT).sort((a, b) => a.t < b.t ? -1 : 1); if (newest > seenT) seenT = newest;
      if (document.visibilityState === "hidden" && store.notify.desktop) fresh.forEach(e => mgApi.cloudNotify({t:e.t, text:e.text}).catch(() => {}));
      if (fresh.length && typeof alCard === "function") fresh.forEach(e => { const a = alOfCid(e.cid); alCard(a ? alertName(a) : t("Alerta"), e.text, a, "c" + Date.parse(e.t) + e.text, Date.parse(e.t)); });
      else if (fresh.length){ log = r.data.events; if (typeof renderAlerts === "function") renderAlerts(); }
    } catch(e) {}
  }
  if (trayOk()){ setTimeout(trayPoll, 6000); setInterval(() => { if (!esUp) trayPoll(); }, 45000); }   /* consulta só se o stream cair */
  /* ---- disparos em tempo real (GET /alerts/stream, Server-Sent Events): o servidor avisa na hora, sem consultas periódicas ---- */
  let es = null, esUp = false, esRetry = 0, esRx = 0, esSeen = false, esT: any = 0;
  /* o servidor manda um sinal a cada 25 s: 60 s sem nada = conexão muda, abre outra */
  setInterval(() => { if (es && Date.now() - esRx > 60000) es.abort(); }, 10000);
  /* voltou para o app ou a rede voltou: confere a conexão e busca os disparos que chegaram no meio-tempo (antes só ao reabrir o app) */
  function wake(){ if (!on() || document.visibilityState !== "visible") return;
    if (!es){ esRetry = 0; stream(); } else if (Date.now() - esRx > 30000){ esRetry = 0; es.abort(); }
    loadLog(); }
  document.addEventListener("visibilitychange", wake); window.addEventListener("online", () => { wake(); if (on()) pull(); });
  async function stream(){
    if (es || !on() || !window.fetch || !window.TextDecoder || !tmAuth.token) return;
    clearTimeout(esT); const ctl = new AbortController(); es = ctl; esRx = Date.now();
    try {
      const tok = await tmAuth.token();
      const r = await fetch(tmAuth.api + "/alerts/stream", {headers:{Authorization:"Bearer " + tok, Accept:"text/event-stream"}, signal:ctl.signal, cache:"no-store"});
      if (!r.ok || !r.body) throw new Error("HTTP " + r.status);
      esUp = true; esRetry = 0; esRx = Date.now(); if (esSeen) loadLog(true); esSeen = true;   /* reconectou: o que disparou enquanto estava fora */
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;){ const {value, done} = await rd.read(); if (done) break; esRx = Date.now(); buf += dec.decode(value, {stream:true});
        let k; while ((k = buf.indexOf("\n\n")) >= 0){ const blk = buf.slice(0, k); buf = buf.slice(k + 2);
          const ev = /^event: (.*)$/m.exec(blk), dt = /^data: (.*)$/m.exec(blk); if (ev && ev[1] === "alert" && dt) try { onLive(JSON.parse(dt[1])); } catch(e) {}
            if (ev && ev[1] === "read" && dt) try { readApply(JSON.parse(dt[1])); } catch(e) {}
            if (ev && ev[1] === "sync") listPull();
            if (ev && ev[1] === "dm" && dt) try { if (window.tmCom) tmCom.onDm(JSON.parse(dt[1])); } catch(e) {}
            if (ev && ev[1] === "cn" && dt) try { if (window.tmCom) tmCom.onNote(JSON.parse(dt[1])); } catch(e) {} } }
    } catch(e) {}
    esUp = false; es = null;
    if (on()) esT = setTimeout(stream, Math.min(60000, 2000 * 2 ** esRetry++));
  }
  function onLive(e: CloudEvent){
    if (!e || !e.text) return;
    log = ([{t:e.t, text:e.text, sent:e.sent || (e.tk ? "trade:" + e.tk : ""), cid:e.cid}] as CloudEvent[]).concat(log).slice(0, CLOUD_LOG_N);
    /* 0.45.0: aviso de operação (ordem executada, TP/SL, liquidação) — cartão com o título da operação; o som próprio já tocou no aparelho que acompanha */
    if (e.tk){ const k = e.text.indexOf(": "), ttl = k > 0 ? e.text.slice(0, k) : t("Operação"), body = k > 0 ? e.text.slice(k + 2) : e.text;
      if (!quietNow() && typeof alCard === "function") alCard(ttl, body, null, "c" + Date.parse(e.t) + e.text, Date.parse(e.t));
      if (typeof renderAlerts === "function") renderAlerts(); return; }
    const a = typeof alOfCid === "function" ? alOfCid(e.cid) : null, hidden = document.visibilityState === "hidden";
    const quiet = quietNow();   /* pausa de alertas: fica no registro, sem cartão/som/notificação */
    if (!quiet && typeof alCard === "function") alCard(a ? alertName(a) : t("Alerta"), e.text, a, "c" + Date.parse(e.t) + e.text, Date.parse(e.t));
    if (!quiet && (typeof IS_LEADER === "undefined" || IS_LEADER)){
      if (store.notify.sound && (!a || sndOn(a))) playSound(a ? a.sound : store.notify.soundName, a ? a.repeat : 1);
      if (store.notify.desktop && hidden){ if (IS_APP && window.mgApi && mgApi.cloudNotify) mgApi.cloudNotify({t:e.t, text:e.text}).catch(() => {});
        else if ("Notification" in window && Notification.permission === "granted") try { new Notification(a ? alertName(a) : "TradingMiu", {body:e.text}); } catch(x) {} }
    }
    if (a){ a.lastFired = Date.parse(e.t) || Date.now(); if (a.once && a.kind !== "ind"){ a.active = false; a.stopReason = "once"; } save(); }
    if (typeof renderAlerts === "function") renderAlerts();
  }
  setTimeout(stream, 3000);
  /* o servidor cuida deste alerta (sincronizado e sem problema): o app não dispara de novo localmente */
  function cidOf(a){ return String(a.id); }   /* cada alerta é uma regra no servidor (também os de indicador) */
  function handles(a){ if (!on() || !a || state === "err" || !lastSig) return false; const c = cidOf(a); return !!c && !problems[c] && !unsupported.some(u => String(u).startsWith(c + ":")); }   /* fonte que o servidor não acompanha: o app avisa sozinho */
  /* ---- site / PWA: Web Push (o servidor manda direto para o navegador, mesmo com a página fechada) ---- */
  const webPushOk = () => !IS_APP && !window.TmAndroid && location.protocol === "https:" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const b64key = s => { const p = (s + "===".slice((s.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/"), raw = atob(p), a = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i); return a; };
  const browserLabel = () => { const u = navigator.userAgent; const b = /Edg\//.test(u) ? "Edge" : /Firefox\//.test(u) ? "Firefox" : /Chrome\//.test(u) ? "Chrome" : /Safari\//.test(u) ? "Safari" : "Navegador"; const o = /Windows/.test(u) ? "Windows" : /Android/.test(u) ? "Android" : /iPhone|iPad/.test(u) ? "iOS" : /Mac OS/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : ""; return (b + (o ? " · " + o : "")).slice(0, 120); };
  async function webSub(){ const reg = await navigator.serviceWorker.getRegistration("/"); return reg ? reg.pushManager.getSubscription() : null; }
  async function webPushOn(){
    const st = await api("/push"); const key = st.ok && st.data && st.data.web && st.data.web.key;
    if (!key) throw new Error(t("O push do navegador ainda não foi configurado no servidor."));
    if (await Notification.requestPermission() !== "granted") throw new Error(t("As notificações estão bloqueadas neste navegador."));
    const reg = await navigator.serviceWorker.register("/sw.js", {scope:"/"}); await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:b64key(key)});
    const j = sub.toJSON(), r = await api("/push/web", {method:"POST", body:{endpoint:j.endpoint, keys:{p256dh:j.keys.p256dh, auth:j.keys.auth}, label:browserLabel()}});
    if (!r.ok) throw new Error((r.data && r.data.message) || ("HTTP " + r.status));
  }
  async function webPushOff(){
    const sub = await webSub().catch(() => null); if (!sub) return;
    await api("/push/web", {method:"DELETE", body:{endpoint:sub.endpoint}}).catch(() => {}); await sub.unsubscribe().catch(() => {});
  }
  async function webPushSection(box){
    const has = !!(await webSub().catch(() => null)) && Notification.permission === "granted";
    box.insertAdjacentHTML("beforeend", ui.toggle(t("Notificação neste navegador (push) para os alertas na nuvem"), {on:has, off:!on(), data:{wpush:1}}) + '<div class="note cl-wnote">' +
      (!on() ? t("Entre na conta para receber.") : Notification.permission === "denied" ? ph("warning") + " " + t("As notificações estão bloqueadas neste navegador.") : t("Chega como notificação do sistema, mesmo com a página fechada. Instalando o site como app (PWA), funciona como um app.")) + "</div>");
    const cb = box.querySelector("[data-wpush]"), note = box.querySelector(".cl-wnote");
    cb.onchange = async () => { cb.disabled = true;
      try { if (cb.checked){ await webPushOn(); note.innerHTML = ph("check") + " " + t("Ativado neste navegador."); } else { await webPushOff(); note.textContent = t("Desativado neste navegador."); } }
      catch(e){ cb.checked = !cb.checked; note.innerHTML = ph("warning") + " " + (e && e.message || e); }
      cb.disabled = false; };
  }
  function pushSection(box){
    if (webPushOk()) webPushSection(box);
    if (!window.TmAndroid) return;
    const avail = pushOk(), allowed = avail && TmAndroid.pushAllowed && TmAndroid.pushAllowed();
    box.insertAdjacentHTML("beforeend", ui.toggle(t("Notificação no celular (push) para os alertas na nuvem"), {on:store.pushOn !== false && avail, off:!(avail && on()), data:{push:1}}) + '<div class="note">' +
      (!avail ? t("Esta versão do app ainda não tem o push ligado (falta o projeto do Firebase).") : !on() ? t("Entre na conta para receber.") : !allowed ? ph("warning") + " " + t("As notificações do TradingMiu estão bloqueadas nas configurações do Android.") : t("Chega como notificação do Android, mesmo com o app fechado.")) + "</div>");
    const cb = box.querySelector("[data-push]"); if (!cb) return;
    cb.onchange = async () => { store.pushOn = cb.checked; save();
      if (cb.checked){ pushReg = null; TmAndroid.pushToken(); }
      else { const tok = (pushReg || "").split("|")[1]; pushReg = null; try { localStorage.removeItem("tm-push-reg"); } catch(e) {} if (tok) api("/push/devices", {method:"DELETE", body:{token:tok}}).catch(() => {}); } };
    /* diagnóstico do push escondido depois que o push funcionou; pushDiagUI continua no código para depuração */
  }
  /* diagnóstico do push: o que o aparelho e o servidor sabem, teste local e teste pelo servidor */
  function pushDiagUI(box){
    const w = document.createElement("div"); w.className = "pushdiag";
    w.innerHTML = '<div class="btns"><button class="pd-srv active">' + escH(t("Testar notificação")) + '</button><button class="pd-loc">' + escH(t("Teste local")) + '</button><button class="pd-set">' + escH(t("Config. do Android")) + "</button></div><pre class=\"pd-out\"></pre>";
    box.appendChild(w); const out = w.querySelector(".pd-out");
    const dev = () => { try { return JSON.parse(TmAndroid.pushDiag ? TmAndroid.pushDiag() : "{}"); } catch(e) { return {}; } };
    const fmt = ms => ms ? new Date(ms).toLocaleString() : t("nunca");
    const local = d => [t("Notificações do app: {0}", d.allowed === false ? t("BLOQUEADAS") : t("permitidas")),
      t("Canal \"Alertas\": {0}", d.channel === 0 ? t("DESLIGADO") : d.channel == null ? "?" : d.channel < 0 ? t("ainda não criado") : t("ligado")),
      t("Bateria: {0}", d.battery === "livre" ? t("sem restrição") : t("otimizada (alguns aparelhos atrasam ou bloqueiam o push com o app fechado)")),
      t("Projeto do Firebase no app: {0}", d.project || "?"), t("Token do aparelho: …{0}", (d.token || "—").slice(-8)), t("Último push recebido: {0}", fmt(d.last)), (d.maker || "") + " · Android SDK " + (d.sdk || "?")];
    const show = lines => { out.textContent = lines.join("\n"); };
    show(local(dev()));
    (w.querySelector(".pd-loc") as HTMLElement).onclick = () => { const ok = TmAndroid.pushLocalTest && TmAndroid.pushLocalTest("TradingMiu", t("Teste local: a bandeja de notificações está funcionando.")); show([ok ? t("Notificação local enviada — confira a bandeja.") : t("O Android recusou a notificação local.")].concat(local(dev()))); };
    (w.querySelector(".pd-set") as HTMLElement).onclick = () => TmAndroid.pushSettings && TmAndroid.pushSettings();
    (w.querySelector(".pd-srv") as HTMLElement).onclick = async e => { const b = e.currentTarget as HTMLButtonElement; b.disabled = true; show([t("Registrando o aparelho e enviando pelo servidor…")]);
      pushReg = null; pushOnce = false; TmAndroid.pushToken(); await new Promise(r => setTimeout(r, 2500));
      let r; try { r = await api("/push/test", {method:"POST", body:{}}); } catch(err) { r = {ok:false}; }
      const d = dev(), j = r && r.data || {};
      const lines = !r.ok ? [t("O servidor não respondeu ao teste.")] : [
        j.sent ? t("Servidor entregou ao Firebase ({0}). Se não aparecer na bandeja em alguns segundos, o problema está no aparelho.", j.sent) : t("Servidor NÃO entregou a notificação."),
        t("Push no servidor: {0}", j.enabled ? t("ligado") : t("DESLIGADO (falta a credencial do Firebase)")),
        t("Projeto do Firebase no servidor: {0}", j.project || "—") + (j.project && d.project && j.project !== d.project ? "  ⚠ " + t("DIFERENTE do app") : ""),
        t("Aparelhos registrados na conta: {0}", j.devices == null ? "?" : j.devices)].concat((j.diag || []).map(x => "• " + x.stage + (x.token ? " (…" + x.token + ")" : "") + (x.status ? " HTTP " + x.status : "") + (x.code ? " " + x.code : "")));
      show(lines.concat([""], local(d))); b.disabled = false; };
  }
  /* depois de entrar: manda as regras */
  setTimeout(() => { if (on()) sync(true); }, 3000);
  window.addEventListener("focus", () => { if (on()){ Cloud.loadLog(); pull(); } });
  /* comparação modo vivo × modo antigo da nuvem: baixa a lista do servidor como arquivo CSV */
  async function compareExport(){
    let r; try { r = await api("/alerts/compare"); } catch(e){ toast(t("Não foi possível baixar a comparação")); return; }
    if (!r.ok){ toast(t("Não foi possível baixar a comparação")); return; }
    const it = (r.data && r.data.items) || [], q = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    /* desde a 0.40.0 o compilador próprio envia os alertas e o PineTS roda em sombra (só registra) */
    const md = x => ({stream:"pinets", tradingview:"tradingview", start:"pinets_inicio", legacy:"antigo"})[x.src] || x.src;
    const sm = r.data && r.data.summary, head = [];
    if (sm){
      head.push(["resumo", "gerado em", sm.at], ["resumo", "motor que envia", sm.mode === "primary" ? "pineapple" : "pinets"], ["resumo", "PineTS em sombra", sm.pinetsShadow ? "sim" : "não"]);
      (sm.rules || []).forEach(x => head.push(["comparação", x.name + " (" + x.rule + ")", "iguais " + x.both + " · só Pineapple " + x.onlyPineapple + " · só PineTS " + x.onlyPinets + (x.avgDelayMs != null ? " · pineapple − PineTS " + (x.avgDelayMs / 1000).toFixed(1) + " s" : "") + (x.since ? " · desde " + x.since : "")]));
      const rs = sm.resources || {};
      head.push(["consumo", "pineapple CPU (soma das regras, % de um núcleo, último minuto)", rs.pineappleCpuPctLast60s], ["consumo", "PineTS CPU (soma dos processos, % de um núcleo)", rs.pinetsCpuPct], ["consumo", "PineTS memória (soma dos processos, MB)", rs.pinetsRssMB]);
      (rs.pinetsProcs || []).forEach((x, i) => head.push(["consumo", "PineTS processo " + (i + 1), x.streams + " scripts · " + x.rssMB + " MB · CPU " + x.cpuPct + "%"]));
      if (rs.apiProcess) head.push(["consumo", "processo da API (inclui o Pineapple)", rs.apiProcess.rssMB + " MB"]);
      (rs.rules || []).forEach(x => head.push(["consumo", x.name + " (" + x.rule + ")", (x.pineapple ? "pineapple: carga " + x.pineapple.loadMs + " ms, CPU " + x.pineapple.cpuPctLast60s + "%" : "pineapple: —") + " · " + (x.pinets ? "PineTS: carga " + Math.round((x.pinets.loadMs || 0) / 1000) + " s, reinícios " + x.pinets.restarts : "PineTS: —")]));
    }
    const csv = (head.length ? "secao;item;valor\n" + head.map(x => x.map(q).join(";")).join("\n") + "\n\n" : "") +
      "modo;horario;vela;alerta;mensagem;regra;instancia;enviado\n" + it.map(x => [md(x), new Date(x.at).toISOString(), x.bar ? new Date(x.bar).toISOString() : "", x.name, x.msg, x.rule ? String(x.rule).slice(0, 8) : "", x.inst || "", x.sent === true ? "sim" : x.sent === false ? "não" : ""].map(q).join(";")).join("\n");
    /* no Android o download por link não funciona: abre o compartilhar do sistema (salvar, Telegram, e-mail...) */
    if (window.TmAndroid && TmAndroid.shareText){ TmAndroid.shareText("\ufeff" + csv, "tradingmiu-comparacao-alertas.csv", "text/csv"); toast(t("Comparação: {0} disparos", it.length)); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], {type:"text/csv"})); a.download = "tradingmiu-comparacao-alertas.csv"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast(t("Comparação: {0} disparos", it.length));
  }
  /* webhook do TradingView: endereço secreto da conta para colar nos alertas de lá (Notificações › Webhook URL);
     os disparos do TradingView entram na comparação ao lado dos do TradingMiu */
  async function tvHook(renew){
    let r; try { r = await api("/alerts/tv-hook" + (renew ? "?renew=1" : "")); } catch(e){ r = null; }
    if (!r || !r.ok || !r.data || !r.data.path){ toast(t("Não foi possível obter o endereço")); return; }
    const url = "https://tradingmiu.steify.com" + r.data.path;
    confirmBox(t("Webhook do TradingView"), t("Cole este endereço no alerta do TradingView, em Notificações › Webhook URL. Cada disparo de lá entra na comparação com os alertas do TradingMiu (não gera aviso). Não compartilhe: quem tiver o endereço pode escrever na sua comparação.") + "\n\n" + (typeof streamOn === "function" && streamOn() ? url.replace(/[^/]{6}(?=[^/]*$)/, "••••••") : url), t("Copiar"), () => {
      const ta = document.createElement("textarea"); ta.value = url; ta.style.cssText = "position:fixed;left:-9999px"; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch(e) {} ta.remove();
      if (!ok && navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast(t("Endereço copiado")), () => {}); else toast(ok ? t("Endereço copiado") : url);
    });
  }
  /* webhook dos alertas: IP de saída do servidor (para liberar no serviço que recebe) e envio de teste */
  let hookIp = null;
  async function hookInfo(){ if (hookIp) return hookIp; try { const r = await api("/alerts/webhook-info"); if (r.ok && r.data && r.data.ip) hookIp = r.data.ip; } catch(e) {} return hookIp; }
  async function hookTest(url, msg, symbol, tf){ try { const r = await api("/alerts/webhook-test", {method:"POST", body:{url, msg, symbol, tf}}); return r.ok ? r.data : {ok:false, err:(r.data && r.data.message) || ("HTTP " + r.status)}; } catch(e){ return {ok:false, err:String(e.message || e)}; } }
  setTimeout(readPull, 4000);
  return {logAll, listPull, readPost, readPull, compareExport, tvHook, hookInfo, hookTest, on, sync, soon, rules, pull, loadRules, section, loadLog, tgStatus, connect, trayPoll, handles, stream, get live(){ return esUp; }, get problems(){ return problems; }, get unsupported(){ return unsupported; }, get state(){ return state; }, get err(){ return err; }, get log(){ return log; },
    get linked(){ return !!(tg && tg.linked); }};
})();
/* toda gravação do app pode mudar os alertas: sincroniza (só quando a lista de regras muda) */
const _saveCloud = save;
// @ts-expect-error -- troca de propósito a função global de outra parte (o app é um script só)
save = function(){ _saveCloud.apply(this, arguments); if (Cloud.on()) Cloud.soon(); };
