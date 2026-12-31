/* ======================================================================
   Alertas de preço
   ====================================================================== */
const COND = {cross:"Cruzar", up:"Cruzar para cima", down:"Cruzar para baixo"};
const COND_ICO = {cross:() => ph("arrows-down-up"), up:() => ph("arrow-up"), down:() => ph("arrow-down")};
let IS_LEADER = true;   // com várias janelas abertas, só a mais antiga dispara alertas (sem duplicar)
if (IS_APP && window.mgApi.onLeader){ window.mgApi.onLeader((v?) => { IS_LEADER = !!v; }); window.mgApi.leaderGet().then((v?) => { IS_LEADER = !!v; }); }
/* ---------- sons de notificação (sintetizados no app) ---------- */
/* sons dos alertas: categoria TV classic, na ordem numerada dos arquivos.
   Os arquivos (assets/sounds/*.mp3) entram embutidos no build; o nome aparece no idioma do app. */
const SND_DATA: any = /*@@SND@@*/{};
const SND_LIST = (SND_DATA.list || []).slice().sort((x?, y?) => x.order - y.order);
const SND_OLD = {clock:"alarm", call:"calling", chirp:"chirpy", pop:"thin"};   // nomes dos sons antigos (sintetizados)
const sndKey = (k?) => { k = SND_OLD[k] || k || "bell"; return SND_LIST.some((x?) => x.key === k) ? k : (SND_LIST[0] || {}).key || "bell"; };
const sndOn = (a?) => !a || (a.soundOn !== false && a.sound !== "none");   // alertas antigos com "Sem som" ficam com a caixa desmarcada
/* 0.55.6: nomes dos sons nos idiomas completos (ordem: thin, reverb3, alarm, beep, calling, chirpy; "Falha" e "Sino de mão" vêm do dicionário) */
const SND_I18N: Record<string, string[]> = {de:["Dünn","3-Ton-Hall","Wecker","Piep-piep","Anruf","Zwitschern"], fr:["Fin","Réverb 3 notes","Réveil","Bip-bip","Appel","Gazouillis"],
  it:["Sottile","Riverbero 3 note","Sveglia","Bip-bip","Chiamata","Cinguettio"], pl:["Cienki","Pogłos 3 nuty","Budzik","Pip-pip","Dzwonienie","Ćwierkanie"],
  tr:["İnce","3 notalı yankı","Çalar saat","Bip-bip","Arama","Cıvıltı"], ru:["Тонкий","Реверб 3 ноты","Будильник","Бип-бип","Звонок","Щебет"],
  id:["Tipis","Reverb 3 nada","Jam alarm","Bip-bip","Panggilan","Kicau"], ms:["Nipis","Gema 3 not","Jam loceng","Bip-bip","Panggilan","Kicauan"],
  th:["บาง","รีเวิร์บ 3 โน้ต","นาฬิกาปลุก","บี๊บ-บี๊บ","เสียงเรียก","เสียงนกร้อง"], vi:["Mảnh","Vang 3 nốt","Đồng hồ báo thức","Bíp-bíp","Cuộc gọi","Líu lo"],
  ja:["細い音","3 音リバーブ","目覚まし時計","ピピッ","着信","さえずり"], ko:["얇은 소리","3음 리버브","알람 시계","삐삐","전화","지저귐"],
  "zh-CN":["清脆","三音混响","闹钟","哔哔","来电","啁啾"], "zh-TW":["清脆","三音殘響","鬧鐘","嗶嗶","來電","啁啾"],
  ar:["رفيع","صدى 3 نغمات","منبّه","بيب-بيب","اتصال","زقزقة"], he:["דק","הדהוד 3 צלילים","שעון מעורר","ביפ-ביפ","שיחה","ציוץ"],
  nl:["Dun","Galm 3 tonen","Wekker","Piep-piep","Bellen","Getjilp"], sv:["Tunn","Eko 3 toner","Väckarklocka","Pip-pip","Samtal","Kvitter"],
  uk:["Тонкий","Реверб 3 ноти","Будильник","Біп-біп","Дзвінок","Щебет"], fil:["Manipis","Reverb 3 nota","Alarm clock","Beep-beep","Tawag","Huni"],
  hi:["पतला","रिवर्ब 3 सुर","अलार्म घड़ी","बीप-बीप","कॉल","चहचहाहट"], ur:["باریک","گونج 3 سُر","الارم گھڑی","بیپ بیپ","کال","چہچہاہٹ"],
  fa:["نازک","پژواک ۳ نت","ساعت زنگ‌دار","بیپ بیپ","تماس","جیک‌جیک"]};
const SND_IX: Record<string, number> = {thin:0, reverb3:1, alarm:2, beep:3, calling:4, chirpy:5};
const SOUNDS = Object.fromEntries(SND_LIST.map((x?) => [x.key, LANG === "pt" ? x.pt : (DICT && (DICT["snd:" + x.key] || DICT[x.pt])) || (SND_I18N[LANG] && SND_IX[x.key] != null ? SND_I18N[LANG][SND_IX[x.key]] : "") || x.en]));   /* 0.55.6: os idiomas completos traduzem pelo nome em português */   /* 0.54.3: nome traduzido quando o idioma tem (ex.: espanhol) */   // "Sem som" virou a caixa "Som" do alerta
const SOUND_REP = {1:"Uma vez", 3:"3 vezes", 5:"5 vezes"};
let _ac = null; const _buf: any = {};
function sndBuffer(ac?, k?){
  if (!_buf[k]){ const x = SND_LIST.find((s?) => s.key === k); if (!x) return Promise.resolve(null);
    const bin = atob(x.b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    _buf[k] = ac.decodeAudioData(u.buffer).catch(() => null); }
  return _buf[k];
}
/* volume dos sons (configurações gerais, vai com a conta): 0,5 = original, 1 = dobro; "sem som" é só deste aparelho (celular) */
const sndMuted = () => { try { return !!window.TmAndroid && localStorage.getItem("tm-sndmute") === "1"; } catch(e) { return false; } };
/* som/repetição padrão e volume também para o push com o app fechado (o Android toca sozinho) */
function sndNative(){ try { if (!window.TmAndroid || !TmAndroid.setSoundDefault) return; const D = alDef(), x = SND_LIST.find((s?) => s.key === sndKey(D.sound || store.notify.soundName));
  /* "sem som" do aparelho vale para tudo; o liga/desliga de cada alerta vai no próprio push */
  TmAndroid.setSoundPrefs(store.sndVol ?? 0.5, sndMuted()); if (x) TmAndroid.setSoundDefault(D.soundOn === false ? "none" : x.file, +D.repeat || 1);
  /* mapa chave → arquivo para o push tocar o som escolhido em cada alerta (com o app fechado) */
  if (TmAndroid.setSoundMap) TmAndroid.setSoundMap(JSON.stringify(Object.fromEntries(SND_LIST.map((s?) => [s.key, s.file])))); } catch(e) {} }
setTimeout(sndNative, 1500);
/* modelos de mensagem do webhook: só os genéricos. Os marcadores do TradingView
   ({{ticker}}, {{close}}…) são preenchidos pelo servidor. */
const HOOK_TPLS = [
  {k:"", n:"Personalizado"},
  {k:"text", n:"Texto do alerta", msg:() => "{{message}}"},
  {k:"json", n:"JSON (ativo, preço, horário, mensagem)", msg:() => '{"ticker":"{{ticker}}","exchange":"{{exchange}}","price":"{{close}}","interval":"{{interval}}","time":"{{timenow}}","message":"{{message}}"}'}];
const copyTxt = (s?) => { const ta = document.createElement("textarea"); ta.value = s; ta.style.cssText = "position:fixed;left:-9999px"; document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch(e) {} ta.remove(); if (!ok && navigator.clipboard) navigator.clipboard.writeText(s).then(() => toast(t("Copiado")), () => {}); else toast(ok ? t("Copiado") : s); };
function playSound(name?, times?, test?){
  const k = sndKey(name);
  if (sndMuted() && !test) return;
  const vol = Math.max(0, Math.min(1, store.sndVol ?? 0.5)) * 2;
  if (!vol) return;
  /* Android: toca pelo próprio app no fluxo de MÍDIA (sai mesmo com o celular no vibrar) */
  if (window.TmAndroid && TmAndroid.playSound){ try { const x = SND_LIST.find((s?) => s.key === k); if (x && TmAndroid.playSound(x.file, vol, Math.max(1, Math.min(5, +times || 1)))) return; } catch(e) {} }
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)(); const ac = _ac; if (ac.state === "suspended") ac.resume();
    const n = Math.max(1, Math.min(5, +times || 1));
    sndBuffer(ac, k).then((buf?) => { if (!buf) return; let at = ac.currentTime + .02; const g = ac.createGain(); g.gain.value = vol; g.connect(ac.destination);
      for (let i = 0; i < n; i++){ const s = ac.createBufferSource(); s.buffer = buf; s.connect(g); s.start(at); at += buf.duration + .25; } });
  } catch(e) {}
}
/* lista de sons como no TradingView: por categoria, com um play ao lado de cada som (ouvir sem escolher).
   O <select> continua guardando o valor (fica escondido); o botão mostra o som escolhido. */
const SND_CATS = {classic:"TV classic" /* nome próprio: igual em todos os idiomas */, miu:"TradingMiu" /* sons próprios, sintetizados do zero */, soft:"Suave", nature:"Natureza", voice:"Vozes", fun:"Divertido"};
function sndPicker(sel?){
  if (!sel || sel._pk) return; sel._pk = 1; sel.hidden = true;
  const b = ui.node(ui.pick("", {cls:"sndpk"}));
  const paint = () => { b.firstElementChild.textContent = SOUNDS[sel.value] || sel.value; }; paint();
  (sel.closest(".u-in") || sel).after(b); if (sel.closest(".u-in")) sel.closest(".u-in").hidden = true; sel.addEventListener("change", paint);
  let pop = null; const close = () => { if (pop){ pop.remove(); pop = null; document.removeEventListener("pointerdown", out, true); } };
  const out = (e?) => { if (pop && !pop.contains(e.target) && !b.contains(e.target)) close(); };
  b.onclick = (e?) => { e.preventDefault(); if (pop){ close(); return; }
    pop = document.createElement("div"); pop.className = "sndpop";
    const cats = []; SND_LIST.forEach((x?) => { if (!cats.includes(x.cat)) cats.push(x.cat); });
    cats.forEach((c?) => { const h = document.createElement("div"); h.className = "sndh"; h.textContent = t(SND_CATS[c] || c); pop.appendChild(h);
      SND_LIST.filter((x?) => x.cat === c).forEach((x?) => { const r = document.createElement("div"); r.className = "sndi" + (x.key === sel.value ? " on" : "");
        r.innerHTML = '<span class="sndn">' + escH(SOUNDS[x.key]) + "</span>" + ui.icon("play", t("Ouvir"), {sm:true, cls:"sndplay"});
        r.onclick = (ev?) => { if (ev.target.closest(".sndplay")){ ev.stopPropagation(); playSound(x.key, 1); return; } sel.value = x.key; sel.dispatchEvent(new Event("change", {bubbles:true})); close(); };
        pop.appendChild(r); }); });
    document.body.appendChild(pop);
    const r = b.getBoundingClientRect(), ph0 = Math.min(pop.offsetHeight, innerHeight - 16);
    pop.style.minWidth = Math.max(r.width, 200) + "px"; pop.style.left = Math.min(r.left, innerWidth - pop.offsetWidth - 8) + "px";
    pop.style.top = (r.bottom + 4 + ph0 > innerHeight - 8 ? Math.max(8, r.top - 4 - ph0) : r.bottom + 4) + "px";
    setTimeout(() => document.addEventListener("pointerdown", out, true), 0);
    const on = pop.querySelector(".sndi.on"); if (on) on.scrollIntoView({block:"nearest"}); };
  new MutationObserver(() => { if (!b.isConnected) close(); }).observe(document.body, {childList:true});
}
/* ---------- alertas: nome, validade e canais (como no TradingView) ---------- */
/* últimas escolhas do alerta (som, repetição, canais, disparo): ficam no store e vão para a conta */
const alDef = () => store.alertDef || {};
/* mensagem do alerta de preço: a escrita no alerta ou a padrão do TradingView ("BTCUSDT.P Cruzando 70.352,5") */
function alertMsg(a?){
  if (a.note) return a.note;
  const d = (quotes[a.symbol] && quotes[a.symbol].dec) || decFor(a.price);
  return String(a.symbol || "").split(":").pop() + " " + t({cross:"Cruzando", up:"Cruzando para cima", down:"Cruzando para baixo"}[a.cond] || "Cruzando") + " " + fmt(a.price, d);
}
/* alerta de preço criado direto no gráfico (sem abrir a janela), com as últimas escolhas, como no TradingView */
function quickAlert(sym?, price?){
  if (typeof planAllowAlert === "function" && !planAllowAlert("price")) return null;
  const D = alDef(), clOn = typeof Cloud !== "undefined" && Cloud.on();
  const a = {id:uid(), created:Date.now(), armedAt:Date.now(), kind:"price", symbol:sym, cond:"cross", price:+price, note:"", once:D.once !== false, name:"", expires:null,
    app:D.app !== false, telegram:D.telegram !== false, sound:D.sound || store.notify.soundName || "bell", soundOn:D.soundOn !== false, repeat:D.repeat || 1, cloud:clOn, active:true};
  store.alerts.unshift(a); save(); renderAlerts(); Quotes.want(); refreshDrawings(sym);
  if (typeof Cloud !== "undefined") Cloud.soon();
  toast(t("Alerta criado"), alertMsg(a));
  return a;
}
const alertExpired = (a?) => !!(a && a.expires && Date.now() > a.expires);
function alertName(a?){
  if (a.name) return a.name;
  if (a.kind === "ind") return (a.title || t("Indicador")) + " · " + symInfo(a.symbol).name;
  const d = (quotes[a.symbol] && quotes[a.symbol].dec) || decFor(a.price);
  return symInfo(a.symbol).name + " " + t({cross:"Cruzando", up:"Cruzando para cima", down:"Cruzando para baixo"}[a.cond] || "Cruzando") + " " + fmt(a.price, d);
}
const IND_ALERT_TYPES = ["multirsi", "pine"];
/* alertas de indicador (kind "ind"), como no TradingView: cada alerta guarda uma cópia do indicador (a.ind: tipo e
   configurações no momento em que foi criado), o ativo e o tempo gráfico. Vários alertas do mesmo indicador, cada um com
   as suas entradas; o alerta continua mesmo se o indicador sair do gráfico. O params.alertId do indicador aponta para o
   último alerta criado (status na legenda e aviso local sem conta). */
function eachInd(fn?){ const seen = new Set();
  Object.values(store.profiles || {}).concat(typeof P !== "undefined" ? [P] : []).forEach((pf?: any) => (pf && pf.slots || []).forEach((sl?) => (sl.inds || []).forEach((ind?) => { if (seen.has(ind)) return; seen.add(ind); fn(ind, sl); }))); }
/* nome padrão de um alerta novo do indicador: o título, com número se já houver outro com o mesmo nome */
function indAlertName(title?){ const names = new Set(store.alerts.map((x?) => x.name || (x.kind === "ind" ? x.title : ""))); if (!names.has(title)) return ""; let n = 2; while (names.has(title + " " + n)) n++; return title + " " + n; }
function indSnap(ind?){ const p = JSON.parse(JSON.stringify(ind.params || {})); delete p.alertId; delete p.alertsOn; return {type:ind.type, params:p}; }
function indAlertsSync(){
  const byId = new Map(store.alerts.filter((a?) => a.kind === "ind").map((a?) => [String(a.id), a])), used = new Set();
  let ch = false;
  eachInd((ind?, sl?) => {
    if (!IND_ALERT_TYPES.includes(ind.type) || !ind.params) return;
    const p = ind.params;
    if (!p.alertId && p.alertsOn){   /* alerta antigo ligado pela chave do indicador: entra na lista */
      const a = {id:uid(), created:Date.now(), kind:"ind", symbol:sl.symbol, interval:sl.interval, title:indTitle(ind), active:true, cloud:typeof Cloud !== "undefined" && Cloud.on(), app:true, telegram:true, sound:"bell", repeat:1};
      store.alerts.unshift(a); byId.set(String(a.id), a); p.alertId = String(a.id); ch = true;
    }
    const a: any = p.alertId && byId.get(String(p.alertId)); if (!a){ if (p.alertId){ p.alertId = null; p.alertsOn = false; ch = true; } return; }
    used.add(String(a.id));
    if (!a.ind){ a.ind = indSnap(ind); ch = true; }   /* alerta antigo: guarda a cópia do indicador */
    const on = !!a.active && !alertExpired(a); if (p.alertsOn !== on){ p.alertsOn = on; ch = true; }
    if (ind.type === "multirsi" && !!p.cloud !== !!a.cloud){ p.cloud = !!a.cloud; ch = true; }
    if (a.symbol !== sl.symbol || a.interval !== sl.interval){ a.symbol = sl.symbol; a.interval = sl.interval; }
  });
  /* sai da lista só o alerta antigo sem cópia e sem indicador; com a cópia, o alerta é independente */
  const n0 = store.alerts.length; store.alerts = store.alerts.filter((a?) => a.kind !== "ind" || a.ind || used.has(String(a.id))); if (store.alerts.length !== n0) ch = true;
  /* 0.44.5: no alerta de alert() o ativo vem na mensagem do script (Multi Alerts RSI vigia vários ativos);
     o ativo do gráfico onde o alerta foi criado não aparece mais no aviso. Uma vez por alerta; depois vale a escolha do usuário. */
  store.alerts.forEach((a?) => { if (a.kind === "ind" && !a.noSymV){ a.noSym = true; a.noSymV = 1; ch = true; } });
  return ch;
}
function findIndOfAlert(a?){ let r = null; eachInd((ind?, sl?) => { if (!r && ind.params && String(ind.params.alertId) === String(a.id)) r = {ind, sl}; }); return r; }
function checkAlerts(sym?, prev?, now?){
  if (prev == null || prev === now || !IS_LEADER) return;
  store.alerts.forEach((a?) => {
    if (!a.active || a.symbol !== sym || a.kind === "ind" || alertExpired(a)) return;
    if (typeof Cloud !== "undefined" && Cloud.handles(a)) return;   /* na nuvem: o servidor dispara e o aviso chega na hora pelo stream */
    const upX = prev < a.price && now >= a.price, dnX = prev > a.price && now <= a.price;
    if ((a.cond === "cross" && (upX || dnX)) || (a.cond === "up" && upX) || (a.cond === "down" && dnX)) fire(a, now, upX);
  });
}
function fire(a?, price?, upward?){
  const q = quotes[a.symbol] || {}, d = q.dec || decFor(price), name = symInfo(a.symbol).name;
  const text = alertMsg(a);   /* curta, como no TradingView: o preço acabou de cruzar */
  a.lastFired = Date.now();
  if (a.once){ a.active = false; a.stopReason = "once"; }
  store.alertLog.unshift({t:Date.now(), text, name:alertName(a), aid:a.id, sym:a.symbol}); store.alertLog = store.alertLog.slice(0, 1000);
  save(); renderAlerts(); Quotes.want(); refreshDrawings(a.symbol);
  notify(alertName(a), text, a.cloud && typeof Cloud !== "undefined" && Cloud.linked, a);
}
/* Pausa de alertas por horário (Configurações › Alertas e sons): no horário escolhido os disparos seguem no
   registro, mas sem cartão, som e notificação (no servidor: sem Telegram e push; o webhook continua). Vale para a conta toda.
   q = {on, from:"22:00", to:"07:00", days:[0..6] (0 = domingo; dia em que a pausa começa), tz} */
function quietNow(q?, now?){
  q = q || store.quiet; if (!q || !q.on) return false;
  const tz = q.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  let hm, wd;
  try { const P = new Intl.DateTimeFormat("en-US", {timeZone:tz, hour:"2-digit", minute:"2-digit", weekday:"short", hourCycle:"h23"}).formatToParts(new Date(now || Date.now()));
    const g = (k?) => (P.find((x?) => x.type === k) || {}).value; hm = +g("hour") * 60 + +g("minute"); wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(g("weekday")); } catch(e) { return false; }
  const mm = (s?) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const a = mm(q.from), b = mm(q.to); if (a == null || b == null || a === b) return false;
  const days = Array.isArray(q.days) && q.days.length ? q.days : [0, 1, 2, 3, 4, 5, 6];
  if (a < b) return hm >= a && hm < b && days.includes(wd);
  if (hm >= a) return days.includes(wd);                     /* atravessa a meia-noite: começou hoje */
  if (hm < b) return days.includes((wd + 6) % 7);            /* …ou começou ontem */
  return false;
}
/* a = alerta (opcional): usa os canais e o som escolhidos nele */
function notify(title?, text?, noTg?, a?){
  if (quietNow()) return;   /* pausa de alertas: só o registro */
  const app = !a || a.app !== false;
  if (app){
    if (typeof alCard === "function") alCard(title, text, a); else toast(title, text);
    if (IS_WINAPP && store.notify.desktop && "Notification" in window && Notification.permission === "granted"){ try { new Notification(title, {body:text}); } catch(e) {} }
  }
  if (store.notify.sound && sndOn(a)) playSound(a ? a.sound : store.notify.soundName, a ? a.repeat : 1);
  /* Telegram: só pelo @TradingMiuBot (alertas na nuvem); a opção de bot próprio saiu */
}
/* alertas vindos dos indicadores (enquanto o app estiver aberto) */
const indFired = new Map();
function notifyInd(pane?, text?, title?, noTg?, p?){
  if (!IS_LEADER || (pane && pane.rp)) return;   /* replay: vela passada não dispara alerta de verdade */
  if (p && p.alertsOn && !p.alertId && indAlertsSync()) save();   /* alerta ligado antes da lista de alertas: entra nela agora */
  const a = p && p.alertId ? store.alerts.find((x?) => String(x.id) === String(p.alertId)) : null;
  if (p && (!a || !a.active || alertExpired(a))) return;
  if (a && typeof Cloud !== "undefined" && Cloud.handles(a)) return;   /* na nuvem: o servidor avalia o indicador e avisa */
  const k = String(text).replace(/-?\d+(?:[.,]\d+)*(?![A-Za-z\d])/g, "#"), now = Date.now(); if (indFired.has(k) && now - indFired.get(k) < 60000) return; indFired.set(k, now);
  const msg = text + " · " + ivLabel(pane.slot.interval);
  if (a) a.lastFired = now;
  store.alertLog.unshift({t:now, text:msg, name:a ? alertName(a) : title, aid:a ? a.id : null, sym:pane.slot.symbol, iv:pane.slot.interval}); store.alertLog = store.alertLog.slice(0, 1000); save(); renderAlerts();
  notify(a ? alertName(a) : title || t("Indicador: {0}", symInfo(pane.slot.symbol).name), msg, noTg, a);
}
function beep(){ playSound(store.notify.soundName || "bell", 1); }
function beepOld(){
  try { const ac = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.25].forEach((t?) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(0.15, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t + 0.2); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.22); }); } catch(e) {}
}
async function sendTelegram(text?){
  const n = store.notify; if (!n.tgToken || !n.tgChat) return false;
  try { const r = await fetch("https://api.telegram.org/bot" + encodeURIComponent(n.tgToken) + "/sendMessage?chat_id=" + encodeURIComponent(n.tgChat) + "&text=" + encodeURIComponent(text)); return r.ok; }
  catch(e) { return false; }
}
function toast(title?, body?){
  window.tradingMiuToast(title, body);
}
/* painel de alertas com duas abas, como no TradingView: "Alertas" (lista) e "Registro" (disparos) */
let alTab = "list";
function cloudIcon(a?){
  const on = typeof Cloud !== "undefined" && Cloud.on();
  if (!on) return '<span class="tag nc" title="' + escH(t("Não sincronizado na nuvem: o alerta só funciona com o app aberto. Para receber com o app fechado, entre com uma conta.")) + '">' + ph("cloud-slash") + "</span> ";
  if (!a.cloud) return '<span class="tag nc" title="' + escH(t("Só neste aparelho: funciona com o app aberto.")) + '">' + ph("cloud-slash") + "</span> ";
  const cp = Cloud.problems[String(a.id)] || (a.kind === "ind" && !a.ind ? Cloud.problems[String((findIndOfAlert(a) || {ind:{}}).ind.cid)] : null);
  return '<span class="tag cl" title="' + escH(cp || t("Na nuvem: o servidor acompanha e avisa mesmo com o app fechado")) + '">' + ph(cp ? "warning" : "cloud-check") + (cp ? " " + escH(/^erro|motor/i.test(cp) ? t("nuvem: erro") : t("nuvem: não suportado")) : "") + "</span> ";
}
function renderAlerts(){}   /* a lista e o registro são desenhados em 17b.ts */
/* criar/editar alerta, no nível do TradingView: condição, nome, validade, notificações (app, Telegram, som) e nuvem.
   pre: {symbol, price} (preço) | {ind, sl} (indicador) | {edit: alerta existente} */
const EXP_OPTS = [["never", "Nunca expira"], ["eod", "Fim do dia"], ["1w", "1 semana"], ["1m", "1 mês"], ["custom", "Data personalizada"]];
function expiresFrom(kind?, custom?){
  const d = new Date();
  if (kind === "eod"){ d.setHours(23, 59, 0, 0); return +d; }
  if (kind === "1w") return Date.now() + 7 * 864e5;
  if (kind === "1m"){ d.setMonth(d.getMonth() + 1); return +d; }
  if (kind === "custom"){ const v = Date.parse(custom); return isFinite(v) ? v : null; }
  return null;
}
function openAlertDlg(pre?){
  const dlg = $("alDlg"), ed = pre.edit || null, isInd = ed ? ed.kind === "ind" : !!pre.ind;
  const indInfo = ed && isInd ? findIndOfAlert(ed) : pre.ind ? {ind:pre.ind, sl:pre.sl} : null;
  const sym0 = ed ? ed.symbol : isInd ? indInfo.sl.symbol : (pre.symbol || "");
  const clOn = typeof Cloud !== "undefined" && Cloud.on();
  const indT = indInfo ? indInfo.ind.type : ed && ed.ind ? ed.ind.type : "";
  const cloudOk = !isInd || indT === "multirsi" || indT === "pine";   /* Pine também roda no servidor */
  const tr = (pairs?): [string, string][] => pairs.map(([k, l]) => [k, t(l)]), R = {row:true};
  const hk0 = ed && ed.hook && ed.hook.url, extra = !!(ed && (ed.name || ed.expires || ed.note || hk0));   /* editar um alerta que já usa estas opções: abre com elas à vista */
  dlg.innerHTML = "<h3>" + escH(ed ? t("Editar alerta em {0}", symInfo(sym0).name) : t("Criar alerta em {0}", symInfo(sym0).name)) + "</h3>" +
    (isInd
      ? '<div class="ro"><b>' + ph("function") + " " + escH(indInfo ? indTitle(indInfo.ind) : ed.title) + "</b><span>" + t("Qualquer chamada de alert() do indicador") + "</span><span>" + t("Mesmo que o gráfico") + " · " + ivLabel(indInfo ? indInfo.sl.interval : ed.interval) + "</span></div>"
      : ui.field(t("Símbolo"), ui.input({id:"aSym"}), R) +
        ui.field(t("Condição"), ui.select(tr(Object.entries(COND)), {id:"aCond", value:ed ? ed.cond : "cross"}), R) +
        ui.field(t("Preço"), ui.input({id:"aPrice", type:"number", attrs:{step:"any", inputmode:"decimal"}}), R) +
        ui.field(t("Disparo"), ui.select(tr([["1", "Só uma vez"], ["0", "Toda vez que cruzar"]]), {id:"aOnce", value:ed ? (ed.once ? "1" : "0") : alDef().once === false ? "0" : "1"}), R)) +
    ui.sec(t("Onde avisar")) +
    ui.toggle(t(IS_WINAPP ? "No app (aviso na tela e notificação do sistema)" : "No app (aviso na tela)"), {id:"aApp"}) +
    ui.toggle(t("Telegram (@TradingMiuBot, com o alerta na nuvem)"), {id:"aTg"}) + '<div class="note tgst" id="aTgSt"></div>' +
    ui.toggle(t("Som"), {id:"aSndOn"}) +
    '<div class="snd" id="aSndBox">' + ui.select(tr(Object.entries(SOUNDS)), {id:"aSnd", value:sndKey(ed ? ed.sound : alDef().sound || store.notify.soundName)}) + ui.select(tr(Object.entries(SOUND_REP)), {id:"aRep", value:ed ? ed.repeat || 1 : alDef().repeat || 1}) + "</div>" +
    ui.more(t("Mais opções"),
      ui.field(t("Nome do alerta"), ui.input({id:"aName", attrs:{maxlength:80}}), R) +
      ui.field(t("Validade"), ui.select(tr(EXP_OPTS), {id:"aExp", value:ed && ed.expires ? "custom" : "never"}), R) +
      '<div id="aExpC">' + ui.field(t("Data personalizada"), ui.input({id:"aExpAt", type:"datetime-local"}), R) + "</div>" +
      (isInd ? "" : ui.field(t("Mensagem"), ui.input({id:"aNote", ph:t("opcional")}), R)) +
      /* no Multi Alerts RSI o ativo do gráfico onde o script está é indiferente (cada disparo já diz o par) */
      ui.toggle(t("Mostrar no aviso o ativo do gráfico do alerta"), {id:"aShowSym"}) +
      ui.toggle(t("Webhook (com o alerta na nuvem)"), {id:"aHook"}) +
      '<div id="aHookBox">' +
        ui.field(t("Endereço (URL)"), ui.input({id:"aHookUrl", type:"url", ph:"https://…", attrs:{maxlength:500}}), R) +
        ui.field(t("Modelo"), ui.select(tr(HOOK_TPLS.map((x?) => [x.k, x.n])), {id:"aHookTpl", value:""}), R) +
        ui.field(t("Mensagem"), ui.area({id:"aHookMsg", ph:"{{message}}", attrs:{rows:5, maxlength:4000, spellcheck:"false"}})) +
        '<div class="note" id="aHookHelp"></div><div class="note" id="aHookIp"></div>' + ui.btn(t("Enviar teste"), {id:"aHookTest", icon:"paper-plane-tilt"}) +
      "</div>", extra, "aMore") +
    '<input type="checkbox" id="aCloud" hidden>' +
    '<div class="note" id="aNoteCl"></div>' +
    '<div class="btns">' + ui.btn(t("Cancelar"), {id:"aCancel", kind:"quiet"}) + ui.btn(ed ? t("Salvar") : t("Criar alerta"), {id:"aOk", kind:"main"}) + "</div>";
  const $v = (id?) => $(id);
  if (!isInd){ $v("aSym").value = sym0; $v("aPrice").value = ed ? ed.price : pre.price || ""; $v("aNote").value = ed ? ed.note || "" : ""; }
  $v("aName").value = ed ? ed.name || "" : isInd && indInfo ? indAlertName(indTitle(indInfo.ind)) : "";   /* 2º alerta do mesmo indicador: já vem numerado */ $v("aName").placeholder = ed ? alertName(Object.assign({}, ed, {name:""})) : isInd ? (indInfo ? indTitle(indInfo.ind) : "") + " · " + symInfo(sym0).name : t("Automático");
  const pad = (n?) => String(n).padStart(2, "0"), loc = (ms?) => { const d = new Date(ms); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()); };
  $v("aExpAt").value = loc(ed && ed.expires ? ed.expires : Date.now() + 864e5);
  const expShow = () => { $v("aExpC").style.display = $v("aExp").value === "custom" ? "" : "none"; }; $v("aExp").onchange = expShow; expShow();
  $v("aApp").checked = ed ? ed.app !== false : alDef().app !== false; $v("aShowSym").checked = ed ? !ed.noSym : isInd ? false : !alDef().noSym; $v("aTg").checked = ed ? ed.telegram !== false : alDef().telegram !== false;
  /* Telegram: mostra aqui mesmo se está ligado e, se não estiver, o botão para ligar (abre a conversa com o bot; é só tocar em Iniciar) */
  const tgPaint = (s?) => { const el = $v("aTgSt"); if (!el) return;
    if (typeof Cloud === "undefined" || !Cloud.on()){ el.innerHTML = t("Para o Telegram, entre na sua conta.") + " " + ui.btn(t("Entrar"), {sm:true, cls:"tg-in"}); el.querySelector(".tg-in").onclick = () => tmAuth.login(); return; }
    if (!s){ el.textContent = "…"; return; }
    if (s.error || !s.enabled){ el.textContent = s.error || t("O bot do Telegram ainda não foi configurado no servidor."); return; }
    if (s.linked){ el.innerHTML = ph("check") + " " + t("Telegram conectado") + (s.username ? " (@" + escH(s.username) + ")" : ""); return; }
    el.innerHTML = t("Telegram ainda não conectado.") + (s.webhook && s.webhook.problem ? " " + ph("warning") + " " + escH(t("Servidor: {0}.", s.webhook.problem)) : "") + " " + ui.btn(t("Conectar Telegram"), {sm:true, cls:"tg-on"});
    el.querySelector(".tg-on").onclick = (e?) => { const b = e.currentTarget; b.disabled = true; b.textContent = t("Aguardando o Telegram…"); Cloud.connect(() => Cloud.tgStatus(true).then(tgPaint)); };
  };
  tgPaint(null); if (typeof Cloud !== "undefined" && Cloud.on()) Cloud.tgStatus(false).then(tgPaint).catch(() => {}); else tgPaint(null);
  /* webhook: endereço + mensagem com os marcadores do TradingView (modelos genéricos) */
  { const hk = ed && ed.hook || null, box = $v("aHookBox"), cb = $v("aHook");
    cb.checked = !!(hk && hk.url && hk.on !== false); $v("aHookUrl").value = hk ? hk.url || "" : ""; $v("aHookMsg").value = hk ? hk.msg || "" : "";
    const show = () => { box.style.display = cb.checked ? "" : "none"; if (cb.checked) paintIp(); }; cb.onchange = show;
    const help = (k?) => { const x: any = HOOK_TPLS.find((y?) => y.k === k); $v("aHookHelp").innerHTML = x && x.help ? escH(t(x.help)) : escH(t("Marcadores: {{ticker}}, {{exchange}}, {{close}}, {{interval}}, {{timenow}}, {{message}} (a mensagem do alerta).")); };
    $v("aHookTpl").onchange = () => { const k = $v("aHookTpl").value, x: any = HOOK_TPLS.find((y?) => y.k === k); help(k); if (!x || !x.msg) return;
      const cur = $v("aHookMsg").value.trim(); if (cur && !confirm(t("Trocar a mensagem atual pelo modelo?"))) return;
      $v("aHookMsg").value = x.msg(isInd ? sym0 : $v("aSym").value || sym0); if (x.url && !$v("aHookUrl").value) $v("aHookUrl").value = x.url; };
    help("");
    function paintIp(){ const el = $v("aHookIp"); if (typeof Cloud === "undefined" || !Cloud.on()){ el.innerHTML = t("Para o webhook, entre na sua conta (o envio sai do servidor)."); return; }
      el.textContent = "…"; Cloud.hookInfo().then((ip?) => { el.innerHTML = ip ? ph("shield-check") + " " + t("Se o serviço pedir o IP de origem, libere: {0}", '<b class="sel">' + escH(ip) + "</b>") + " " + ui.btn(t("Copiar"), {id:"aHookIpCp", sm:true}) : t("IP do servidor indisponível no momento.");
        const c = el.querySelector("#aHookIpCp"); if (c) c.onclick = () => copyTxt(ip); }); }
    $v("aHookTest").onclick = async (e?) => { const b = e.currentTarget, u = $v("aHookUrl").value.trim(); if (!u){ toast(t("Informe o endereço do webhook")); return; }
      if (typeof Cloud === "undefined" || !Cloud.on()){ toast(t("Entre na sua conta para usar o webhook")); return; }
      b.disabled = true; const r = await Cloud.hookTest(u, $v("aHookMsg").value, isInd ? sym0 : $v("aSym").value || sym0, isInd && indInfo ? indInfo.sl.interval : ""); b.disabled = false;
      toast(r && r.ok ? t("Webhook recebido (HTTP {0})", r.status) : t("Webhook falhou: {0}", r && (r.err || (r.status ? "HTTP " + r.status : "")) || "?")); };
    show(); }
  $v("aCloud").checked = cloudOk && clOn; $v("aCloud").disabled = !clOn || !cloudOk;   /* com a conta, todo alerta fica na nuvem */
  $v("aNoteCl").innerHTML = !cloudOk ? ph("cloud-slash") + " " + t("Este indicador roda só no app: o alerta funciona com o app aberto.")
    : clOn ? ph("cloud") + " " + t("Na nuvem: o servidor calcula o alerta e avisa pelo Telegram e pelo push em todos os aparelhos da conta, mesmo com o app fechado.")
    : ph("cloud-slash") + " " + t("Não sincronizado: o alerta só funciona com o app aberto. Para continuar recebendo com o app fechado, entre com uma conta.");
  sndPicker($v("aSnd"));
  /* o som só toca no play (escolher na lista não toca); a caixa "Som" decide só se ele toca quando o alerta disparar */
  $v("aSndOn").checked = ed ? sndOn(ed) : alDef().soundOn != null ? !!alDef().soundOn : sndOn(store.notify.soundName === "none" ? {sound:"none"} : null);
  const sndShow = () => { $v("aSndBox").hidden = !$v("aSndOn").checked; }; $v("aSndOn").onchange = sndShow; sndShow();
  const m = $("alModal"); m.classList.add("open"); if (typeof floatDlg === "function") floatDlg(m, dlg); if (!isInd && !ed) $v("aPrice").focus();
  $v("aCancel").onclick = () => m.classList.remove("open");
  $v("aOk").onclick = () => {
    const common: any = {name:$v("aName").value.trim(), expires:expiresFrom($v("aExp").value, $v("aExpAt").value), app:$v("aApp").checked, noSym:!$v("aShowSym").checked, noSymV:1, telegram:$v("aTg").checked,
      sound:$v("aSnd").value, soundOn:$v("aSndOn").checked, repeat:+$v("aRep").value, sndAt:Date.now(), cloud:$v("aCloud").checked && !$v("aCloud").disabled, active:true, armedAt:Date.now()};
    if (common.expires && common.expires < Date.now()) common.expires = null;
    { const u = $v("aHookUrl").value.trim(); common.hook = u ? {on:$v("aHook").checked, url:u, msg:$v("aHookMsg").value} : null;
      if ($v("aHook").checked && u && !/^https?:\/\/\S{3,}$/i.test(u)){ $v("aMore").open = true; $v("aHookUrl").focus(); toast(t("Endereço do webhook inválido")); return; } }
    /* guarda as escolhas para o próximo alerta (vai para a conta com o resto) */
    store.alertDef = Object.assign({}, alDef(), {app:common.app, telegram:common.telegram, sound:common.sound, soundOn:common.soundOn, repeat:common.repeat}, isInd ? {} : {once:$v("aOnce").value === "1"}); sndNative();
    let sym;
    /* 0.54.1: limite do plano só para alerta novo ligado (editar um que já existe não conta) */
    if (!ed && typeof planAllowAlert === "function" && !planAllowAlert(isInd ? "script" : "price")) return;
    if (isInd){
      sym = sym0;
      if (ed) Object.assign(ed, common);
      else { const a = Object.assign({id:uid(), created:Date.now(), kind:"ind", symbol:sym0, interval:indInfo.sl.interval, title:indTitle(indInfo.ind), ind:indSnap(indInfo.ind)}, common);
        if (!a.name) a.name = indAlertName(a.title); store.alerts.unshift(a); indInfo.ind.params.alertId = String(a.id); }
    } else {
      sym = $v("aSym").value.trim().toUpperCase(); const price = parseFloat($v("aPrice").value);
      if (!sym || !isFinite(price)) return;
      const f = Object.assign({symbol:sym, cond:$v("aCond").value, price, note:$v("aNote").value.trim(), once:$v("aOnce").value === "1"}, common);
      if (ed){ const old = ed.symbol; Object.assign(ed, f); if (old !== sym) refreshDrawings(old); }
      else store.alerts.unshift(Object.assign({id:uid(), created:Date.now(), kind:"price"}, f));
    }
    m.classList.remove("open"); indAlertsSync(); save(); renderAlerts(); Quotes.want(); refreshDrawings(sym); if (isInd) applyInds();
    if (typeof Cloud !== "undefined") Cloud.soon();
    if (store.notify.desktop && "Notification" in window && Notification.permission === "default") Notification.requestPermission();
  };
}
/* Alt+A: alerta de preço no gráfico ativo (como no TradingView) */
document.addEventListener("keydown", (e?) => {
  if (!e.altKey || e.ctrlKey || e.metaKey || (e.key || "").toLowerCase() !== "a" || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "")) return;
  e.preventDefault(); const pn = panes[P.selected]; openAlertDlg({symbol:cur().symbol, price:pn && pn.bars.length ? +rpLivePx(pn).toFixed(pn.dec) : ""});
});
function alertNew(): void { const pn = panes[P.selected]; openAlertDlg({symbol:cur().symbol, price:pn && pn.bars.length ? +rpLivePx(pn).toFixed(pn.dec) : ""}); }
/* avisos deste aparelho e do Telegram */
function alertPrefs(): void {
  const n = store.notify;
  const w = ui.win({id:"ntWin", title:t("Notificações de alerta"), body:'<div id="clSec"></div>' + ui.sec(t("Neste aparelho")) + ui.toggle(t("Som"), {id:"nSound", on:!!n.sound}) +
    /* notificação do sistema só no app do Windows */
    (IS_WINAPP ? ui.toggle(t("Notificação do sistema (Windows) além do cartão no app"), {id:"nDesk", on:!!n.desktop}) : "")});
  if (typeof Cloud !== "undefined") Cloud.section($("clSec"));
  /* chave: vale na hora, sem botão Salvar */
  w.el.addEventListener("change", (e) => { if (!(e.target as Element).matches("#nSound,#nDesk")) return; n.sound = ($("nSound") as HTMLInputElement).checked; n.desktop = !!($("nDesk") && ($("nDesk") as HTMLInputElement).checked); save();
    if (n.desktop && "Notification" in window && Notification.permission === "default") Notification.requestPermission(); });
}
