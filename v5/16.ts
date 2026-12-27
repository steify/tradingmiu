/* ======================================================================
   Cotações (lista + alertas) — candle diário em tempo real
   ====================================================================== */
const quotes: any = {};
const Quotes = (() => {
  const active = new Map();   // sym -> unsub
  function want(){
    const need = new Set(currentList().filter((s?) => !s.startsWith("###") && feedOf(s)));
    store.alerts.filter((a?) => a.active && feedOf(a.symbol)).forEach((a?) => need.add(a.symbol));
    try { const cs = typeof cur === "function" && cur() && cur().symbol; if (cs && feedOf(cs)) need.add(cs); } catch(e) {}   // ativo do gráfico (variação do dia no topo do celular)
    active.forEach((un?, s?) => { if (!need.has(s)){ un(); active.delete(s); } });
    need.forEach((s?) => { if (active.has(s)) return; const f = feedOf(s);
      active.set(s, f.src === "cg" ? CG.sub(f.s, (v?) => tickCg(s, v)) : f.src === "yh" ? YHQ.sub(f.s, (v?) => tickYh(s, v)) : Hub.sub(f.src, f.s, "D", (b?) => tick(s, b))); });
  }
  function tickCg(sym?, v?){
    const q = quotes[sym] || (quotes[sym] = {});
    q.prev = q.c; q.c = v.c; q.o = v.pct != null ? v.c / (1 + v.pct / 100) : null; q.big = /^TOTAL/.test(feedOf(sym).s); q.dec = 2;
    checkAlerts(sym, q.prev, q.c); pending.add(sym);
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; pending.forEach((s?) => (rowsBySym.get(s) || []).forEach((li?) => paintRow(li, s, true))); pending.clear(); });
  }
  function tickYh(sym?, v?){
    const q = quotes[sym] || (quotes[sym] = {});
    q.prev = q.c; q.c = v.c; q.o = v.pc; q.dec = v.dec != null ? Math.min(6, +v.dec) : decFor(v.c);
    checkAlerts(sym, q.prev, q.c); pending.add(sym);
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; pending.forEach((s?) => (rowsBySym.get(s) || []).forEach((li?) => paintRow(li, s, true))); pending.clear(); });
  }
  function tick(sym?, b?){
    const q = quotes[sym] || (quotes[sym] = {});
    q.prev = q.c; q.o = b.o; q.c = b.c;
    /* casas decimais pelo passo de preço da corretora (as que aparecem nos preços), sem nunca diminuir */
    const lim = decFor(b.c); let dm = q.dm || 0; [b.o, b.h, b.l, b.c].forEach((v?) => { const s = String(+(+v).toFixed(10)), k = s.indexOf("."); if (k >= 0) dm = Math.max(dm, s.length - k - 1); }); q.dm = dm; q.dec = Math.min(lim, dm);
    checkAlerts(sym, q.prev, q.c);
    pending.add(sym);
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; pending.forEach((s?) => (rowsBySym.get(s) || []).forEach((li?) => paintRow(li, s, true))); pending.clear(); });
  }
  const pending = new Set(); let raf = 0;
  return {want};
})();
function paintRow(li?, sym?, flash?){
  const q = quotes[sym], pr = li.querySelector(".p"), ch = li.querySelector(".c"), cp = li.querySelector(".cp");
  if (!q || q.c == null){
    const live = !!feedOf(sym);
    pr.innerHTML = '<span class="na">' + (live ? "…" : "—") + "</span>"; if (ch) ch.textContent = ""; if (cp) cp.textContent = "";
    if (!live) li.title = sym + t(" — sem cotação pública em tempo real");
    return;
  }
  const has = q.o != null && isFinite(q.o), diff = has ? q.c - q.o : NaN, pct = has && q.o ? diff / q.o * 100 : NaN, cls = diff > 0 ? "up" : diff < 0 ? "down" : "";
  const txt = q.big ? fmtVol(q.c) : fmt(q.c, q.dec);
  /* como no TradingView: o preço fica na cor normal e só os dígitos que mudaram ganham a cor do movimento;
     no instante da mudança o preço inteiro pisca nessa cor */
  const old = li._txt;
  if (flash && q.prev != null && q.prev !== q.c && old != null && old !== txt){
    li._dir = q.c > q.prev ? "up" : "down";
    let k = 0; while (k < txt.length && k < old.length && txt[k] === old[k]) k++;
    li._k = k; li._flashT = Date.now();
    clearTimeout(li._ft); li._ft = setTimeout(() => { if (li._txt === txt) paintPrice(pr, li); }, 450);
  }
  li._txt = txt; paintPrice(pr, li);
  if (ch){ ch.textContent = has ? (diff > 0 ? "+" : "") + (q.big ? fmtVol(diff) : fmt(diff, q.dec)) : ""; ch.className = "c " + cls; }
  if (cp){ cp.textContent = has ? (pct > 0 ? "+" : "") + fmt(pct, 2) + "%" : ""; cp.className = "cp " + cls; }
  const f = feedOf(sym); li.title = sym + (f && f.via ? " — via " + f.via : "");
}
function paintPrice(pr?, li?){
  const txt = li._txt || "";
  pr.className = "p";
  if (!li._dir || li._k == null || li._k >= txt.length){ pr.textContent = txt; return; }
  if (Date.now() - (li._flashT || 0) < 400){ pr.innerHTML = '<span class="' + li._dir + '">' + txt + "</span>"; return; }
  const a = document.createTextNode(txt.slice(0, li._k)), b = document.createElement("span"); b.className = li._dir; b.textContent = txt.slice(li._k);
  pr.textContent = ""; pr.append(a, b);
}
setInterval(() => {
  const ok = Hub.alive(); $("liveDot").classList.toggle("on", ok);
  const l = currentList().filter((s?) => !s.startsWith("###")), live = l.filter((s?) => quotes[s] && quotes[s].c != null).length;
  /* rodapé numa linha: versão + link dos gráficos; a bolinha verde mostra no "passar o mouse" quantos ativos estão em tempo real */
  $("liveDot").dataset.hovertip = ok ? t("Tempo real: {0} de {1}", live, l.length) + " · " + (IS_APP ? t("app") : t("modo navegador")) : t("Aguardando cotações…");
  const fv = $("footVer"); if (fv && !fv.textContent){ fv.textContent = "TradingMiu " + (window.TM_VER || ""); }   /* o status aparece só com o mouse sobre a bolinha (balão acima da versão) */
}, 1000);

