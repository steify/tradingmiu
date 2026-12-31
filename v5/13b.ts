/* ======================================================================
   Barra inferior: períodos, relógio, fechamento da vela e tela cheia
   ====================================================================== */
const RANGES = [["1D",86400],["3D",3*86400],["5D",5*86400],["2S",14*86400],["1M",30*86400],["3M",91*86400],["6M",182*86400],["1A",365*86400],["3A",3*365*86400],["5A",5*365*86400]];
(function buildRanges(){
  const box = $("ranges");
  RANGES.forEach(([l, sec]: any) => {
    const b: any = document.createElement("button"); b.className = "ghost"; b.textContent = l;
    b.title = t("Mostrar {0} no tempo gráfico atual", l.replace("D", t(" dia(s)")).replace("S", t(" semanas")).replace("M", t(" mês(es)")).replace("A", t(" ano(s)")));
    b.addEventListener("click", () => {
      applyRange(sec);
    });
    box.appendChild(b);
  });
  /* 0.52.0: YTD (desde o início do ano) e Tudo (todo o histórico), como no TradingView */
  const ytd: any = document.createElement("button"); ytd.className = "ghost"; ytd.textContent = "YTD"; ytd.title = t("Desde o início do ano");
  ytd.addEventListener("click", () => { const y0 = Date.UTC(new Date().getUTCFullYear(), 0, 1); applyRange((Date.now() - y0) / 1000); }); box.appendChild(ytd);
  const all: any = document.createElement("button"); all.className = "ghost"; all.textContent = t("Tudo"); all.title = t("Todo o histórico");
  all.addEventListener("click", () => { const idx = (P.sync.time || P.sync.interval) ? allIdx() : [P.selected]; idx.forEach((i?) => { const p = panes[i]; if (p && p.showAll) p.showAll(); }); }); box.appendChild(all);
  const c = document.createElement("button"); c.className = "ghost"; c.innerHTML = ph("dots-three"); c.title = "Período personalizado"; c.addEventListener("click", openCustomRange); box.appendChild(c);
})();
function applyRange(sec?, toMs?){
  const idx = (P.sync.time || P.sync.interval) ? allIdx() : [P.selected];
  idx.forEach((i?) => { const p = panes[i]; if (p) p.showRange(sec, toMs); });
}
/* período personalizado: quantidade + unidade, ou intervalo de datas */
function openCustomRange(){
  const dlg = $("rgDlg");
  const today = new Date(), iso = (d?) => d.toISOString().slice(0, 10);
  dlg.innerHTML = '<h3>' + escH(t("Período personalizado")) + "</h3>" +
    '<div class="u-f"><span class="u-lab">' + escH(t("Últimos")) + '</span><div class="bot-pair">' + ui.input({id:"rgN", type:"number", value:10, attrs:{min:1, "aria-label":t("Últimos")}}) +
      ui.select([[3600, "horas"], [86400, "dias"], [604800, "semanas"], [2592000, "meses"], [31536000, "anos"]].map(([v, l]) => [v, t(l as string)] as [number, string]), {id:"rgU", value:86400}) + ui.btn(t("Aplicar"), {id:"rgOk", kind:"main"}) + "</div></div>" +
    '<div class="note" style="text-align:center">' + escH(t("ou")) + "</div>" +
    '<div class="bot-pair">' + ui.field(t("De"), ui.input({id:"rgFrom", type:"date", value:iso(new Date(+today - 30 * 864e5))})) + ui.field(t("Até"), ui.input({id:"rgTo", type:"date", value:iso(today)})) + "</div>" +
    '<div class="btns">' + ui.btn(t("Cancelar"), {id:"rgCancel", kind:"quiet"}) + ui.btn(t("Usar datas"), {id:"rgDates"}) + "</div>";
  const m = $("rgModal"); m.classList.add("open");
  $("rgCancel").onclick = () => m.classList.remove("open");
  $("rgOk").onclick = () => { const n = +$("rgN").value, u = +$("rgU").value; if (n > 0){ m.classList.remove("open"); applyRange(n * u); } };
  $("rgDates").onclick = () => { const f = Date.parse($("rgFrom").value), t = Date.parse($("rgTo").value) + 864e5; if (f < t){ m.classList.remove("open"); applyRange((Date.now() - f) / 1000, Math.min(t, Date.now())); } };
}
const utcLabel = (sec?) => { if (!sec) return "UTC"; const h = Math.floor(Math.abs(sec) / 3600), m = Math.round(Math.abs(sec) % 3600 / 60); return "UTC" + (sec > 0 ? "+" : "−") + h + (m ? ":" + String(m).padStart(2, "0") : ""); };
const tzLabel = utcLabel(TZ);
function tickClock(){
  const d = new Date(Date.now() + TZ * 1000), z = (n?) => String(n).padStart(2, "0");   /* hora no fuso escolhido */
  $("clock").textContent = z(d.getUTCHours()) + ":" + z(d.getUTCMinutes()) + ":" + z(d.getUTCSeconds()) + " (" + tzLabel + ")";
}
/* relógio: escolha do fuso horário dos gráficos, como no TradingView */
const TZ_CITIES = [["Pacific/Honolulu","Honolulu"],["America/Anchorage","Ancoragem"],["America/Juneau","Juneau"],["America/Los_Angeles","Los Angeles"],["America/Vancouver","Vancouver"],
  ["America/Denver","Denver"],["America/Phoenix","Phoenix"],["America/Chicago","Chicago"],["America/Mexico_City","Cidade do México"],["America/El_Salvador","São Salvador"],
  ["America/Bogota","Bogotá"],["America/Lima","Lima"],["America/New_York","Nova York"],["America/Toronto","Toronto"],["America/Caracas","Caracas"],["America/Halifax","Halifax"],
  ["America/Argentina/Buenos_Aires","Buenos Aires"],["America/Santiago","Santiago"],["America/Sao_Paulo","São Paulo"],["Atlantic/Azores","Açores"],["Europe/Dublin","Dublin"],
  ["Europe/Lisbon","Lisboa"],["Europe/London","Londres"],["Atlantic/Reykjavik","Reykjavik"],["Europe/Amsterdam","Amsterdam"],["Europe/Belgrade","Belgrado"],["Europe/Bratislava","Bratislava"],
  ["Europe/Brussels","Bruxelas"],["Europe/Budapest","Budapeste"],["Europe/Berlin","Berlim"],["Africa/Casablanca","Casablanca"],["Europe/Copenhagen","Copenhague"],["Europe/Stockholm","Estocolmo"],
  ["Africa/Lagos","Lagos"],["Europe/Ljubljana","Ljubljana"],["Europe/Luxembourg","Luxemburgo"],["Europe/Madrid","Madri"],["Europe/Malta","Malta"],["Europe/Oslo","Oslo"],["Europe/Paris","Paris"],
  ["Europe/Prague","Praga"],["Europe/Rome","Roma"],["Europe/Vienna","Viena"],["Europe/Warsaw","Varsóvia"],["Europe/Zurich","Zurique"],["Europe/Athens","Atenas"],["Africa/Cairo","Cairo"],
  ["Europe/Helsinki","Helsinque"],["Asia/Jerusalem","Jerusalém"],["Africa/Johannesburg","Joanesburgo"],["Europe/Istanbul","Istambul"],["Europe/Moscow","Moscou"],["Asia/Riyadh","Riad"],
  ["Asia/Dubai","Dubai"],["Asia/Tehran","Teerã"],["Asia/Karachi","Karachi"],["Asia/Kolkata","Calcutá"],["Asia/Kathmandu","Katmandu"],["Asia/Dhaka","Daca"],["Asia/Yangon","Yangon"],
  ["Asia/Bangkok","Bangkok"],["Asia/Jakarta","Jacarta"],["Asia/Ho_Chi_Minh","Ho Chi Minh"],["Asia/Singapore","Singapura"],["Asia/Hong_Kong","Hong Kong"],["Asia/Shanghai","Xangai"],
  ["Asia/Taipei","Taipé"],["Asia/Manila","Manila"],["Australia/Perth","Perth"],["Asia/Seoul","Seul"],["Asia/Tokyo","Tóquio"],["Australia/Adelaide","Adelaide"],["Australia/Brisbane","Brisbane"],
  ["Australia/Sydney","Sydney"],["Pacific/Norfolk","Norfolk"],["Pacific/Auckland","Auckland"],["Pacific/Chatham","Chatham"]];
/* fora do português, a cidade sai do próprio nome do fuso ("Europe/London" → London), a não ser quando só muda o acento */
if (LANG !== "pt") TZ_CITIES.forEach((c) => { const z = c[0].split("/").pop().replace(/_/g, " "); if (c[1].normalize("NFD").replace(/[\u0300-\u036f]/g, "") !== z) c[1] = z; });
function setTimeZone(z?){
  if ((store.tz || "local") === z){ closeCtx(); return; }
  store.tz = z; save(); toast(t("Fuso horário"), t("Aplicando {0}…", z === "local" ? t("o fuso do sistema") : z === "UTC" ? "UTC" : (TZ_CITIES.find((c?) => c[0] === z) || [, z])[1]));
  setTimeout(() => { saveNow(); location.reload(); }, 500);
}
/* clicar de novo no relógio com a lista aberta só fecha (antes o clique fechava e a reabria em seguida) */
let clockWasOpen = false;
$("clock").addEventListener("pointerdown", () => { clockWasOpen = $("ctx").classList.contains("open") && $("ctx").dataset.owner === "clock"; }, true);
$("clock").addEventListener("click", (e?) => {
  if (clockWasOpen){ clockWasOpen = false; closeCtx(); return; }
  const cur0 = store.tz || "local", r = e.currentTarget.getBoundingClientRect();
  const it = (z?, lab?) => [lab, () => setTimeZone(z), {on:cur0 === z, html:(cur0 === z ? ph("check") + " " : "") + escH(lab)}];
  const list = TZ_CITIES.map(([z, n]) => ({z, n, o:tzOffsetSec(z)})).sort((a?, b?) => a.o - b.o || a.n.localeCompare(b.n));
  menu(r.left, r.top, [it("local", t("Fuso do sistema") + " (" + utcLabel(tzOffsetSec("local")) + ")"), it("UTC", t("Horário Universal (UTC)")), "-"]
    .concat(list.map((c?) => it(c.z, "(" + utcLabel(c.o) + ") " + c.n))));
  const m = $("ctx"); m.dataset.owner = "clock"; m.style.maxHeight = Math.max(200, r.top - 12) + "px"; m.style.overflowY = "auto"; m.style.top = Math.max(6, r.top - m.offsetHeight - 6) + "px";
  const on = m.querySelector("button.on"); if (on) on.scrollIntoView({block:"center"});
});
$("clock").style.cursor = "pointer"; $("clock").title = t("Fuso horário dos gráficos");
setInterval(tickClock, 1000);
$("bMax").addEventListener("click", () => toggleMax(P.selected));
$("bFull").addEventListener("click", () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); });
document.addEventListener("fullscreenchange", () => $("bFull").classList.toggle("active", !!document.fullscreenElement));

$("proxyChk").checked = store.proxies !== false;
$("proxyChk").addEventListener("change", () => { store.proxies = $("proxyChk").checked; save(); renderWatchlist(); remount(allIdx()); });

