/* Analítica do site (Hub da Steify): conta a visita e avisa erros pela própria API, sem chave no navegador.
   Só no site publicado; nos aplicativos não envia nada. */
(function(){
  if (window.mgApi || location.hostname !== "tradingmiu.steify.com") return;
  function send(path, body){
    try { fetch("/api/telemetry/web/" + path, {method: "POST", body: body, keepalive: true, credentials: "omit"}).catch(function(){}); } catch (e) {}
  }
  send("visita");
  var left = 5, seen = {};
  function report(message, stack){
    message = String(message || "").slice(0, 300);
    if (!message || seen[message] || left <= 0) return;
    seen[message] = true; left--;
    send("erro", JSON.stringify({message: message, stack: String(stack || "").slice(0, 1500), version: window.TM_VER}));
  }
  addEventListener("error", function(e){ report(e.message, e.error && e.error.stack); });
  addEventListener("unhandledrejection", function(e){ var r = e.reason; report(r && r.message || r, r && r.stack); });
})();
