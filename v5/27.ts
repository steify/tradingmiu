/* ======================================================================
   Testador de estratégia (como o "Strategy Tester" do TradingView): painel embaixo dos gráficos, empurra a barra inferior.
   Métricas (principais estatísticas, curva de L&P com buy & hold, análise de desempenho por sinal/lado, análise de negociações:
   expectativa, maiores lucros/perdas, distribuição dos retornos, sequências) e lista de negociações (entrada/saída, sinal, preço,
   tamanho, L&P, retorno, L&P acumulado, comissão, excursão favorável/adversa), com exportação em CSV.
   Propriedades da estratégia (capital inicial, tamanho da ordem, piramidação, comissão, slippage, margem) entram no strategy()
   antes de rodar (pineApplyProps), como a aba "Propriedades" do TradingView.
   ====================================================================== */
/* ---------- propriedades: reescreve os argumentos do strategy(...) ---------- */
const ST_PROPS = [["initial_capital", "num"], ["default_qty_value", "num"], ["default_qty_type", "id"], ["pyramiding", "num"], ["commission_value", "num"], ["commission_type", "id"], ["slippage", "num"], ["margin_long", "num"], ["margin_short", "num"]];
function stCallRange(src){ const m = /^\s*strategy\s*\(/m.exec(src); if (!m) return null; let i = m.index + m[0].length, d = 1, q = null;
  for (; i < src.length && d > 0; i++){ const c = src[i]; if (q){ if (c === "\\") i++; else if (c === q) q = null; continue; } if (c === '"' || c === "'") q = c; else if (c === "(") d++; else if (c === ")") d--; }
  return d === 0 ? [m.index + m[0].length, i - 1] : null; }
function pineApplyProps(src, props){
  src = String(src || ""); if (!props || !Object.keys(props).length) return src; const r = stCallRange(src); if (!r) return src;
  let args = src.slice(r[0], r[1]);
  ST_PROPS.forEach(([k, ty]) => { if (props[k] == null || props[k] === "") return;
    args = args.replace(new RegExp("\\s*,?\\s*\\b" + k + "\\s*=\\s*(?:strategy\\.[\\w.]+|[-\\d.e]+|\"[^\"]*\"|'[^']*')", "g"), "");
    const v = ty === "id" ? props[k] : +props[k]; args += ", " + k + " = " + v; });
  return src.slice(0, r[0]) + args.replace(/^\s*,\s*/, "") + src.slice(r[1]); }
/* valores atuais (o que o script declarou ou o padrão do TradingView), para a aba Propriedades */
function stPropsOf(src){ const r = stCallRange(String(src || "")), a = r ? String(src).slice(r[0], r[1]) : "", get = (k, d) => { const m = new RegExp("\\b" + k + "\\s*=\\s*(strategy\\.[\\w.]+|[-\\d.e]+)").exec(a); return m ? (/^strategy/.test(m[1]) ? m[1] : +m[1]) : d; };
  return {initial_capital:get("initial_capital", 1000000), default_qty_value:get("default_qty_value", 1), default_qty_type:get("default_qty_type", "strategy.fixed"), pyramiding:get("pyramiding", 1),
    commission_value:get("commission_value", 0), commission_type:get("commission_type", "strategy.commission.percent"), slippage:get("slippage", 0), margin_long:get("margin_long", 100), margin_short:get("margin_short", 100)}; }
/* aba "Propriedades" na janela de configurações do Pine (só para estratégias) */
function stPropsForm(box, p, onChange){
  const base = stPropsOf(p.src), cur = Object.assign({}, base, p.props || {}), set = (k, v) => { p.props = Object.assign({}, p.props || {}); p.props[k] = v; onChange && onChange(); };
  const h = t => { const e = document.createElement("h4"); e.className = "pgrp"; e.textContent = t; box.appendChild(e); };
  const row = (lab, ...els) => { const r = document.createElement("div"); r.className = "prow2"; const s = document.createElement("span"); s.className = "plab"; s.textContent = lab; r.appendChild(s); els.forEach(e => r.appendChild(e)); box.appendChild(r); return r; };
  const num = (k: string, step?: number) => { const [w, i] = ui.pair(ui.input({type:"number", value:cur[k], cls:"pnumw", attrs:{step:step ? String(step) : "any", class:"pnum"}})); i.onchange = () => { const v = parseFloat(i.value); if (isFinite(v)) set(k, v); }; return w; };
  const sel = (k, opts) => { const [w, s] = ui.pair(ui.select(opts, {value:cur[k]})); s.onchange = () => set(k, s.value); return w; };
  box.innerHTML = ""; h(t("Geral"));
  row(t("Capital inicial"), num("initial_capital"), Object.assign(document.createElement("span"), {className:"plab2", textContent:"USDT"}));
  row(t("Tamanho padrão da ordem"), num("default_qty_value"), sel("default_qty_type", [["strategy.fixed", t("Contratos")], ["strategy.cash", "USDT"], ["strategy.percent_of_equity", t("% do patrimônio")]]));
  row(t("Piramidação"), num("pyramiding", 1));
  h(t("Simulação da corretora"));
  row(stL("Comissão", "Commission"), num("commission_value"), sel("commission_type", [["strategy.commission.percent", t("Percentual")], ["strategy.commission.cash_per_contract", t("USDT por contrato")], ["strategy.commission.cash_per_order", t("USDT por ordem")]]));
  row(t("Margem para posições compradas (%)"), num("margin_long"));
  row(t("Margem para posições vendidas (%)"), num("margin_short"));
  row(t("Slippage (ticks)"), num("slippage", 1));
  const n = document.createElement("p"); n.className = "pnote"; n.textContent = t("Os valores entram no strategy() do script antes de rodar, como na aba Propriedades do TradingView."); box.appendChild(n);
}

/* ---------- cálculo das estatísticas ---------- */
function stStats(S, bars){
  const cap = +S.config.initial_capital || 1000000, cl = S.closed || [], op = S.open || [];
  const ret = x => { const v = Math.abs(x.entry_price * x.size); return v ? x.profit / v * 100 : 0; };
  const wins = cl.filter(x => x.profit > 0), loss = cl.filter(x => x.profit < 0), even = cl.filter(x => !x.profit);
  const gp = wins.reduce((a, x) => a + x.profit, 0), gl = -loss.reduce((a, x) => a + x.profit, 0), comm = cl.reduce((a, x) => a + (+x.commission || 0), 0);
  let eq = 0, peak = 0, dd = 0, ddp = 0; const curve = cl.map(x => { eq += x.profit; peak = Math.max(peak, eq); const d = peak - eq; if (d > dd){ dd = d; ddp = d / (cap + peak) * 100; } return {t:x.exit_time, v:eq}; });
  const openPnl = op.reduce((a, x) => a + (+x.profit || 0), 0), net = gp - gl;
  const bySig = {}; cl.forEach(x => { const k = x.entry_id || "?"; bySig[k] = (bySig[k] || 0) + x.profit; });
  const long = cl.filter(x => x.size > 0).reduce((a, x) => a + x.profit, 0), short = cl.filter(x => x.size < 0).reduce((a, x) => a + x.profit, 0);
  let sw = 0, sl = 0, mw = 0, ml = 0; cl.forEach(x => { if (x.profit > 0){ sw++; sl = 0; } else if (x.profit < 0){ sl++; sw = 0; } else { sw = sl = 0; } mw = Math.max(mw, sw); ml = Math.max(ml, sl); });
  const avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN, bars_ = x => x.exit_bar_index != null && x.entry_bar_index != null ? x.exit_bar_index - x.entry_bar_index : NaN;
  const b0 = bars && bars.length ? bars[0] : null, bN = bars && bars.length ? bars[bars.length - 1] : null;
  const bhPct = S.bh_pct != null && isFinite(S.bh_pct) ? S.bh_pct : (b0 && bN ? (bN.c / b0.c - 1) * 100 : NaN);
  return {cap, cl, op, wins, loss, even, gp, gl, comm, net, netPct:net / cap * 100, openPnl, dd:S.max_drawdown != null && isFinite(S.max_drawdown) ? S.max_drawdown : dd, ddPct:S.max_dd_pct != null && isFinite(S.max_dd_pct) ? S.max_dd_pct : ddp,
    pf:gl ? gp / gl : (gp ? Infinity : NaN), curve, bySig, long, short, mw, ml, bhPct, bh:isFinite(bhPct) ? cap * bhPct / 100 : NaN, ret,
    expect:cl.length ? net / cl.length : NaN, expectPct:avg(cl.map(ret)), maxW:wins.length ? Math.max(...wins.map(x => x.profit)) : 0, maxL:loss.length ? -Math.min(...loss.map(x => x.profit)) : 0,
    avgW:avg(wins.map(ret)), avgL:avg(loss.map(ret)), avgBars:avg(cl.map(bars_)), avgBarsW:avg(wins.map(bars_)), avgBarsL:avg(loss.map(bars_))};
}

/* ---------- painel ---------- */
const stSt: {view: string; open: boolean; sel: any; h?: number; bh?: number; g?: any} = {view:"m", open:true, sel:null};
/* rótulos que já existem no dicionário com outro sentido (ex.: "Saída" = output): traduz aqui direto */
const stL = (pt, en) => LANG !== "pt" ? en : pt;
const stFmt = (v: number, d?: number) => !isFinite(v) ? "—" : fmt(v, d == null ? 2 : d);
const stCur = v => '<span class="stc">' + (v >= 0 ? "" : "") + stFmt(v) + '</span><small> USDT</small>';
const stPct = v => !isFinite(v) ? "" : '<small class="' + (v > 0 ? "up" : v < 0 ? "dn" : "") + '">' + (v > 0 ? "+" : "") + stFmt(v) + "%</small>";
function stCtxs(){ const pn = panes[P.selected]; return pn && pn.custom ? pn.custom.filter(c => !c.dead && c.strat && c.ind && !c.ind.hidden) : []; }
let stRT = 0;
function stRefresh(){ clearTimeout(stRT); stRT = setTimeout(stRender, 120); }
function stRender(){
  let el = $("stPanel"); if (el && el.querySelector(".stdrag.on")) return stRefresh();   /* redesenhar no meio do arraste soltaria a borda */
  const L = stCtxs();
  if (!L.length){ if (el) el.hidden = true; return; }
  if (!el){ el = document.createElement("div"); el.id = "stPanel"; $("center").appendChild(el); }
  el.hidden = false;
  let c = L.find(x => x === stSt.sel) || L[L.length - 1]; stSt.sel = c;
  const S = c.strat, st = stStats(S, c.stBars), title = (S.config && (S.config.shorttitle || S.config.title)) || c.ind.params._title || "Strategy";
  const bars = c.stBars || [], d0 = st.cl.length ? Math.min(...st.cl.map(x => x.entry_time)) : (bars[0] || {}).t, d1 = (bars[bars.length - 1] || {}).t;
  const dfmt = ms => ms ? new Date(ms).toLocaleDateString(LOCALE, {day:"numeric", month:"short", year:"numeric"}) : "";
  const h = stSt.h || store.stH || 360; el.style.height = stSt.open ? h + "px" : "38px";
  el.innerHTML = '<div class="stdrag" title="' + t("Arraste para ajustar a altura") + '"></div>' +
    '<div class="sthead"><button class="stname">' + ph("chart-line-up") + " " + escH(title) + (L.length > 1 ? " " + ph("caret-down") : "") + '</button>' +
    '<span class="stseg"><button data-v="m" class="' + (stSt.view === "m" ? "on" : "") + '" title="' + t("Métricas") + '">' + ph("chart-line") + '</button><button data-v="l" class="' + (stSt.view === "l" ? "on" : "") + '" title="' + t("Lista de negociações") + '">' + ph("list-bullets") + "</button></span>" +
    '<span class="stinfo">' + ph("calendar") + " " + dfmt(d0) + " — " + dfmt(d1) + "</span>" +
    '<span class="stinfo">' + ph("currency-circle-dollar") + " " + pineVol(st.cap) + " USDT</span>" +
    '<button class="stprops ghost" title="' + t("Propriedades da estratégia") + '">' + ph("gear") + "</button>" +
    '<span style="flex:1"></span><button class="stcsv ghost" title="' + t("Exportar negociações (CSV)") + '">' + ph("download-simple") + '</button><button class="stmin ghost" title="' + (stSt.open ? t("Recolher") : t("Expandir")) + '">' + ph(stSt.open ? "caret-down" : "caret-up") + "</button></div>" +
    '<div class="stbody"></div>';
  const body = el.querySelector(".stbody"); body.hidden = !stSt.open;
  if (stSt.open){ if (stSt.view === "l") stList(body, st, c); else stMetrics(body, st, c); }
  el.querySelectorAll(".stseg button").forEach(b => b.onclick = () => { stSt.view = b.dataset.v; stRender(); });
  el.querySelector(".stmin").onclick = () => { stSt.open = !stSt.open; stRender(); };
  el.querySelector(".stprops").onclick = () => openPineCfg(c.ind, true, "props");
  el.querySelector(".stcsv").onclick = () => stCsv(st, title);
  el.querySelector(".stname").onclick = e => { if (L.length < 2) return; menuAt(e.currentTarget, L.map(x => [(x.strat.config.shorttitle || x.strat.config.title || "Strategy"), () => { stSt.sel = x; stRender(); }])); };
  /* altura ajustável arrastando a borda de cima (recolhido: arrastar para cima abre) */
  const dr = el.querySelector(".stdrag"); dr.onpointerdown = e => { e.preventDefault(); dr.setPointerCapture(e.pointerId); dr.classList.add("on"); const y0 = e.clientY, h0 = el.offsetHeight; let moved = false;
    const mv = ev => { const nh = Math.max(120, Math.min(innerHeight - 160, h0 + (y0 - ev.clientY))); if (Math.abs(ev.clientY - y0) < 3 && !moved) return; moved = true;
      if (!stSt.open && nh > 60){ stSt.open = true; el.querySelector(".stbody").hidden = false; } el.style.height = nh + "px"; stSt.h = nh; window.dispatchEvent(new Event("resize")); };
    const up = () => { dr.classList.remove("on"); dr.removeEventListener("pointermove", mv); dr.removeEventListener("pointerup", up); dr.removeEventListener("pointercancel", up); if (moved){ store.stH = stSt.h; save(); stRender(); } };
    dr.addEventListener("pointermove", mv); dr.addEventListener("pointerup", up); dr.addEventListener("pointercancel", up); };
}
function stKV(lab: string, val: string, tip?: string){ return '<div class="stkv"><div class="stl">' + escH(lab) + (tip ? ' <span class="ptip" data-tip="' + escH(tip) + '">' + ph("info") + "</span>" : "") + '</div><div class="stv">' + val + "</div></div>"; }
function stBarRow(lab: string, v: number, max?: number){ const w = max ? Math.min(50, Math.abs(v) / max * 50) : 0;
  return '<div class="stbr"><span>' + escH(lab) + '</span><div class="stbt"><i class="' + (v >= 0 ? "up" : "dn") + '" style="' + (v >= 0 ? "left:50%" : "right:50%") + ";width:" + w + '%"></i></div><b class="' + (v >= 0 ? "up" : "dn") + '">' + (v > 0 ? "+" : "") + stFmt(v) + " <small>USDT</small></b></div>"; }
function stMetrics(body, st, c){
  const pw = st.cl.length ? st.wins.length / st.cl.length * 100 : NaN;
  body.innerHTML = '<h3>' + t("Principais estatísticas") + '</h3><div class="stgrid">' +
    stKV(t("L&P total"), '<span class="' + (st.net >= 0 ? "up" : "dn") + '">' + (st.net > 0 ? "+" : "") + stFmt(st.net) + "<small> USDT</small></span> " + stPct(st.netPct)) +
    stKV(t("Drawdown máximo"), stCur(st.dd) + " " + '<small>' + stFmt(st.ddPct) + "%</small>") +
    stKV(t("Negociações lucrativas"), stFmt(pw) + "% <small>" + st.wins.length + "/" + st.cl.length + "</small>") +
    stKV(t("Fator de lucro"), st.pf === Infinity ? "∞" : stFmt(st.pf, 3)) + "</div>" +
    '<h3>' + t("Desempenho") + '</h3><div class="stleg"><label><i style="background:#089981"></i>' + t("L&P acumulado") + ' <b class="' + (st.net >= 0 ? "up" : "dn") + '">' + stFmt(st.net) + '</b></label><label class="stbh"><input type="checkbox"' + (stSt.bh ? " checked" : "") + '> <i style="background:#787b86"></i>' + t("Buy & hold") + " <b>" + stFmt(st.bh) + "</b></label></div><div class=\"stchart\"></div>" +
    '<h3>' + t("Análise de desempenho") + '</h3><div class="stgrid">' +
    stKV(t("Lucro bruto"), stCur(st.gp) + " " + stPct(st.gp / st.cap * 100)) + stKV(t("Prejuízo bruto"), stCur(st.gl) + " " + stPct(st.gl / st.cap * 100)) +
    stKV(t("Fator de lucro"), st.pf === Infinity ? "∞" : stFmt(st.pf, 3)) + stKV(t("Taxa de comissão"), stFmt(st.gp + st.gl ? st.comm / (st.gp + st.gl) * 100 : 0) + "%") + "</div>" +
    '<div class="stsub"><b>' + t("Lucros e prejuízos") + '</b><span class="stseg2"><button data-g="sig" class="' + (stSt.g !== "side" ? "on" : "") + '">' + t("Por sinais") + '</button><button data-g="side" class="' + (stSt.g === "side" ? "on" : "") + '">' + t("Por lado") + "</button></span></div>" +
    '<div class="stbars"></div>' +
    '<h3>' + t("Análise de negociações") + '</h3><div class="stgrid">' +
    stKV(t("Expectativa"), stCur(st.expect) + " " + stPct(st.expectPct), t("Resultado médio por negociação")) + stKV(t("Maior lucro"), stCur(st.maxW)) + stKV(t("Maior perda"), stCur(st.maxL)) +
    stKV(t("Lucro médio"), stFmt(st.avgW) + "%") + stKV(t("Perda média"), stFmt(st.avgL) + "%") +
    stKV(t("Negociações"), st.cl.length + " <small>" + t("{0} vencedoras · {1} perdedoras · {2} empates", st.wins.length, st.loss.length, st.even.length) + "</small>") +
    stKV(t("Sequência máxima de ganhos"), st.mw) + stKV(t("Sequência máxima de perdas"), st.ml) +
    stKV(t("Barras por negociação (média)"), stFmt(st.avgBars, 1) + " <small>" + t("ganhos {0} · perdas {1}", stFmt(st.avgBarsW, 1), stFmt(st.avgBarsL, 1)) + "</small>") +
    stKV(t("Posição aberta"), st.op.length ? '<span class="' + (st.openPnl >= 0 ? "up" : "dn") + '">' + stFmt(st.openPnl) + "</span><small> USDT</small>" : "—") + "</div>" +
    '<h3>' + t("Distribuição dos retornos") + '</h3><div class="sthist"></div>';
  const bw = body.querySelector(".stbars"), paintBars = () => { const g = stSt.g === "side" ? [[t("Comprado"), st.long], [t("Vendido"), st.short]] : Object.entries(st.bySig);
    const all = [[t("Todos os sinais"), st.net]].concat(g), mx = Math.max(1e-9, ...all.map(x => Math.abs(x[1]))); bw.innerHTML = all.map(([k, v]) => stBarRow(k, v, mx)).join(""); };
  paintBars(); body.querySelectorAll(".stseg2 button").forEach(b => b.onclick = () => { stSt.g = b.dataset.g; body.querySelectorAll(".stseg2 button").forEach(x => x.classList.toggle("on", x === b)); paintBars(); });
  body.querySelector(".stbh input").onchange = e => { stSt.bh = e.target.checked; stRender(); };
  /* curva de L&P acumulado (área verde/vermelha em relação a zero) e buy & hold */
  const ce = body.querySelector(".stchart");
  try {
    const ch = LC.createChart(ce, {autoSize:true, layout:{background:{type:"solid", color:"transparent"}, textColor:"#b2b5be", attributionLogo:false}, grid:{vertLines:{visible:false}, horzLines:{color:"rgba(255,255,255,.05)"}},
      rightPriceScale:{borderVisible:false}, timeScale:{borderVisible:false, timeVisible:true}, crosshair:{mode:0}, handleScroll:false, handleScale:false});
    const pts = []; let last = -Infinity; st.curve.forEach(p => { let tt = Math.floor(p.t / 1000); if (tt <= last) tt = last + 1; last = tt; pts.push({time:tt, value:p.v}); });
    if (pts.length){ const s0 = ch.addSeries(LC.BaselineSeries, {baseValue:{type:"price", price:0}, topLineColor:"#089981", topFillColor1:"rgba(8,153,129,.35)", topFillColor2:"rgba(8,153,129,.02)", bottomLineColor:"#f23645", bottomFillColor1:"rgba(242,54,69,.02)", bottomFillColor2:"rgba(242,54,69,.35)", lineWidth:1, priceLineVisible:false});
      s0.setData([{time:pts[0].time - 1, value:0}].concat(pts));
      if (stSt.bh && c.stBars && c.stBars.length){ const b0 = c.stBars.find(b => b.t >= st.curve[0].t - 1e12) || c.stBars[0], qty = st.cap / b0.c; const step = Math.max(1, Math.floor(c.stBars.length / 400));
        const bh = c.stBars.filter((b, i) => i % step === 0 && b.t / 1000 >= pts[0].time - 1).map(b => ({time:Math.floor(b.t / 1000), value:(b.c - b0.c) * qty}));
        const s1 = ch.addSeries(LC.LineSeries, {color:"#787b86", lineWidth:1, priceLineVisible:false, lastValueVisible:false}); s1.setData(bh); }
      ch.timeScale().fitContent(); }
    ce._chart = ch;
  } catch(e) { ce.textContent = String(e.message || e); }
  /* histograma dos retornos (% por negociação) */
  const R = st.cl.map(st.ret); if (R.length){ const lo = Math.min(...R), hi = Math.max(...R), nb = 24, w = (hi - lo) / nb || 1, B = Array(nb).fill(0); R.forEach(v => B[Math.min(nb - 1, Math.floor((v - lo) / w))]++);
    const mx = Math.max(...B); body.querySelector(".sthist").innerHTML = '<div class="sthb">' + B.map((n, i) => { const mid = lo + (i + .5) * w; return '<i class="' + (mid >= 0 ? "up" : "dn") + '" style="height:' + (n / mx * 100) + '%" title="' + stFmt(lo + i * w) + "% … " + stFmt(lo + (i + 1) * w) + "%: " + n + '"></i>'; }).join("") + '</div><div class="sthx"><span>' + stFmt(lo) + "%</span><span>0%</span><span>" + stFmt(hi) + "%</span></div>"; }
}
function stTrades(st){ let cum = 0; return st.cl.concat(st.op).map((x, i) => { const open = i >= st.cl.length; if (!open) cum += x.profit; return {n:i + 1, x, open, cum:open ? null : cum}; }); }
function stList(body, st, c){
  const dt = ms => ms == null ? "" : new Date(ms).toLocaleString(LOCALE, {day:"2-digit", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit"});
  const T = stTrades(st).reverse();
  body.innerHTML = '<h3>' + t("Lista de negociações") + '</h3><div class="sttbl"><table><thead><tr><th>' + t("Nº") + "</th><th>" + stL("Tipo", "Type") + "</th><th>" + t("Data e hora") + "</th><th>" + stL("Sinal", "Signal") + "</th><th>" + stL("Preço", "Price") + "</th><th>" + stL("Tamanho", "Size") + "</th><th>" + t("L&P líquido") + "</th><th>" + stL("Retorno", "Return") + "</th><th>" + t("L&P acumulado") + "</th><th>" + stL("Comissão", "Commission") + "</th><th>" + t("Excursão favorável") + "</th><th>" + t("Excursão adversa") + "</th></tr></thead><tbody>" +
    T.slice(0, 2000).map(({n, x, open, cum}) => { const lg = x.size > 0, q = Math.abs(x.size), val = q * x.entry_price, r = open ? NaN : st.ret(x), cls = v => v > 0 ? "up" : v < 0 ? "dn" : "";
      return '<tr class="stx"><td rowspan="2">' + n + ' <b class="' + (lg ? "lg" : "sh") + '">' + (lg ? t("Comprado") : t("Vendido")) + "</b></td><td>" + stL("Saída", "Exit") + "</td><td>" + (open ? stL("Aberta", "Open") : dt(x.exit_time)) + "</td><td>" + escH(open ? "" : (x.exit_comment || x.exit_id || "")) + "</td><td>" + (open ? "—" : stFmt(x.exit_price, c.stDec)) + "</td>" +
        '<td rowspan="2">' + stFmt(q, 4) + "<br><small>" + pineVol(val) + " USDT</small></td>" + '<td rowspan="2" class="' + cls(x.profit) + '">' + stFmt(x.profit) + "</td>" + '<td rowspan="2" class="' + cls(r) + '">' + (isFinite(r) ? stFmt(r) + "%" : "—") + "</td>" +
        '<td rowspan="2" class="' + cls(cum) + '">' + (cum == null ? "—" : stFmt(cum)) + "</td>" + '<td rowspan="2">' + stFmt(+x.commission || 0) + "</td>" + '<td rowspan="2" class="up">' + stFmt(x.max_runup) + "</td>" + '<td rowspan="2" class="dn">' + stFmt(x.max_drawdown) + "</td></tr>" +
        '<tr class="ste"><td>' + stL("Entrada", "Entry") + "</td><td>" + dt(x.entry_time) + "</td><td>" + escH(x.entry_comment || x.entry_id || "") + "</td><td>" + stFmt(x.entry_price, c.stDec) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
    (T.length > 2000 ? '<p class="pnote">' + t("Mostrando as 2000 negociações mais recentes (o CSV traz todas).") + "</p>" : "");
}
function stCsv(st, title){
  const rows = [["Nº", "Tipo", "Sinal entrada", "Data entrada", "Preço entrada", "Sinal saída", "Data saída", "Preço saída", "Tamanho", "L&P líquido", "Retorno %", "L&P acumulado", "Comissão", "Excursão favorável", "Excursão adversa"]];
  stTrades(st).forEach(({n, x, open, cum}) => rows.push([n, x.size > 0 ? "Long" : "Short", x.entry_comment || x.entry_id || "", new Date(x.entry_time).toISOString(), x.entry_price, open ? "" : (x.exit_comment || x.exit_id || ""), open ? "" : new Date(x.exit_time).toISOString(), open ? "" : x.exit_price, x.size, x.profit, open ? "" : st.ret(x).toFixed(4), cum == null ? "" : cum, x.commission || 0, x.max_runup, x.max_drawdown]));
  const csv = rows.map(r => r.map(v => /[;"\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(";")).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], {type:"text/csv"})); a.download = (title || "estrategia").replace(/[^\w.-]+/g, "_") + "-negociacoes.csv"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
/* troca de gráfico selecionado / indicador oculto ou removido: o painel acompanha */
document.addEventListener("pointerup", () => { const c = stSt.sel; if ((c && (c.dead || (c.ind && c.ind.hidden))) || ($("stPanel") && !$("stPanel").hidden) !== stCtxs().length > 0) stRefresh(); }, true);
