/* Analítica do site (Hub da Steify): visitas, telas abertas e quem está online vão para a aba Analítica; os erros passam
   pela própria API. A chave abaixo é pública e só vale a partir deste domínio. Nos aplicativos não envia nada. */
(function(){
  if (window.mgApi || location.hostname !== "tradingmiu.steify.com") return;
  var VISITS = "https://api.steify.com/api/public/support/48be40742c27507439fd2a08ea315590/telemetry";
  function post(url, body, type){
    try { fetch(url, {method: "POST", body: body, headers: type ? {"Content-Type": type} : {}, keepalive: true, credentials: "omit"}).catch(function(){}); } catch (e) {}
  }
  /* identificador aleatório, sem ligação com a conta: só para não contar a mesma pessoa duas vezes */
  var id = "";
  try { id = localStorage.getItem("tm-visit-id") || ""; } catch (e) {}
  if (id.length < 8){
    id = window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
    try { localStorage.setItem("tm-visit-id", id); } catch (e) {}
  }
  var query = new URLSearchParams(location.search), from = document.referrer;
  function seen(pageView){
    var data = {visitorId: id, path: location.pathname.replace(/\/(index|m)\.html$/, "/"), hostname: location.hostname, referrer: from, pageView: pageView};
    ["source", "medium", "campaign"].forEach(function(k){ var v = query.get("utm_" + k); if (v) data["utm" + k[0].toUpperCase() + k.slice(1)] = v.slice(0, 100); });
    post(VISITS, JSON.stringify(data), "application/json");
  }
  seen(true);
  /* mantém o "online" enquanto a aba está à vista */
  setInterval(function(){ if (document.visibilityState === "visible") seen(false); }, 45000);
  var left = 5, sent = {};
  function report(message, stack){
    message = String(message || "").slice(0, 300);
    if (!message || sent[message] || left <= 0) return;
    sent[message] = true; left--;
    post("/api/telemetry/web/erro", JSON.stringify({message: message, stack: String(stack || "").slice(0, 1500), version: window.TM_VER}));
  }
  addEventListener("error", function(e){ report(e.message, e.error && e.error.stack); });
  addEventListener("unhandledrejection", function(e){ var r = e.reason; report(r && r.message || r, r && r.stack); });
})();
