/* ======================================================================
   Multi Alerts RSI — conversão do Pine Script + tabela + alertas
   Também: dados de OUTROS ativos em qualquer tempo gráfico (request.security com outro símbolo)
   e a tabela (table.new) usada pelo Pine Script (teste).
   ====================================================================== */

/* ---------- dados de outro ativo num tempo gráfico (compartilhado entre gráficos) ---------- */
const SYMD = new Map();
function symData(sym?, tf?){
  const k = sym + "|" + tf; let d = SYMD.get(k);
  if (d && !d.err) { d.refs++; return d; }
  d = {sym, tf, bars:[], base:[], dec:2, cbs:new Set(), refs:1, err:null, unsub:null};
  SYMD.set(k, d);
  d.ready = (async () => {
    const f = chartSource(sym); if (!f) throw new Error(t("sem dados para {0}", sym));
    const plan = planIv(f.src, tf); if (!plan) throw new Error(t("{0} sem o tempo gráfico {1}", sym, ivLabel(tf)));
    d.base = await loadBars(f.src, f.s, plan.nat); d.bars = aggregate(d.base, plan); d.dec = decOfBars(d.base);
    d.unsub = Hub.sub(f.src, f.s, plan.nat, (b?) => {
      const B = d.base, last = B[B.length - 1];
      if (last && b.t === last.t) B[B.length - 1] = {...b}; else if (!last || b.t > last.t) B.push({...b}); else return;
      const bt = bucketOf(b.t, plan), A = d.bars, la = A[A.length - 1];
      let agg = null; for (let i = B.length - 1; i >= 0 && bucketOf(B[i].t, plan) === bt; i--){ const x = B[i];
        agg = agg ? {t:bt, o:x.o, h:Math.max(agg.h, x.h), l:Math.min(agg.l, x.l), c:agg.c, v:agg.v + x.v} : {t:bt, o:x.o, h:x.h, l:x.l, c:x.c, v:x.v}; }
      if (!agg) return;
      if (la && la.t === bt) A[A.length - 1] = agg; else A.push(agg);
      d.cbs.forEach((cb?) => cb());
    });
  })().catch((e?) => { d.err = e; throw e; });
  return d;
}
function symRelease(d?){ if (!d || --d.refs > 0) return; setTimeout(() => { if (d.refs > 0) return; if (d.unsub) d.unsub(); SYMD.delete(d.sym + "|" + d.tf); }, 60000); }

/* ---------- tabela (table.new do Pine) desenhada sobre o gráfico ---------- */
function drawTable(pane?, own?, spec?){
  let el = pane.body.querySelector('.ptbl[data-own="' + own + '"]');
  if (!spec){ if (el) el.remove(); return; }
  if (!el){ el = document.createElement("table"); el.className = "ptbl"; el.dataset.own = own; pane.body.appendChild(el); }
  const pos = String(spec.position || "bottom_right"), psw = pane.chart.priceScale(pane.sc).width(), tsh = pane.chart.timeScale().height();
  el.style.top = el.style.bottom = el.style.left = el.style.right = ""; el.style.transform = "";
  if (/^top/.test(pos)) el.style.top = "34px"; else if (/^bottom/.test(pos)) el.style.bottom = (tsh + 6) + "px"; else { el.style.top = "50%"; el.style.transform = "translateY(-50%)"; }
  if (/_right$/.test(pos)) el.style.right = (pane.sc === "right" ? psw + 6 : 6) + "px";
  else if (/_left$/.test(pos)) el.style.left = (pane.sc === "left" ? psw + 6 : 6) + "px";
  else { el.style.left = "50%"; el.style.transform = (el.style.transform ? el.style.transform + " " : "") + "translateX(-50%)"; }
  const col = (c?) => (typeof pcol === "function" ? pcol(c) : c) || "transparent";
  el.innerHTML = (spec.cells || []).map((row?) => "<tr>" + (row || []).map((c?) => c ? '<td' + (c.tooltip ? ' data-tip="' + escH(c.tooltip) + '"' : "") + ' style="background:' + col(c.bgcolor) + ";color:" + col(c.text_color || "#d1d4dc") + '">' + escH(c.text == null ? "" : String(c.text)).replace(/\n/g, "<br>") + "</td>" : "<td></td>").join("") + "</tr>").join("");
}

/* ---------- Multi Alerts RSI ---------- */
const MR_POS = ["top_left","top_center","top_right","middle_left","middle_center","middle_right","bottom_left","bottom_center","bottom_right"].map((x?) => [x, x]);
IND_TYPES.multirsi = {name:"Multi Alerts RSI (Miu)", custom:true, schema:[
  ["src","Source","sel","close","Settings",[["close","close"],["open","open"],["high","high"],["low","low"],["hl2","hl2"],["hlc3","hlc3"],["ohlc4","ohlc4"]]],
  ["rsiLen","RSI Length","int",14,"Settings"],
  ...[["BINANCE:BTCUSDT.P"],["BINANCE:ETHUSDT.P"],["BINANCE:SOLUSDT.P"],["BINANCE:AVAXUSDT.P"],["BINANCE:LINKUSDT.P"],["BINANCE:RENDERUSDT.P"],["BINANCE:LDOUSDT.P"],["BINANCE:AAVEUSDT.P"],["BINANCE:SUIUSDT.P"],["BINANCE:TIAUSDT.P"]]
    .flatMap(([s], i?) => [["m" + (i + 1), t("Mostrar ativo {0}", i + 1), "bool", true, "Symbol"], ["s" + (i + 1), t("Ativo {0}", i + 1), "text", s, "Symbol"]]),
  ...[["15"],["60"],["240"],["720"]].flatMap(([tf], i?) => [["tp" + (i + 1), t("Mostrar TF {0}", i + 1), "bool", true, "Timeframe"], ["tf" + (i + 1), "Timeframe " + (i + 1), "tf", tf, "Timeframe"]]),
  ["rsitopbool","Overbought (ativo)","bool",true,"RSI"],["rsitop","Overbought","float",70,"RSI"],
  ["rsibotbool","Oversold (ativo)","bool",true,"RSI"],["rsibot","Oversold","float",30,"RSI"],
  ["resetLevel","Buffer for Alert Reset (RSI Return Margin)","float",5,"RSI Alert Reset Buffer"],
  ["resetbool","Alert only when RSI returns into defined range","bool",false,"Alert Conditions"],
  ["alertbool","Only trigger alert at bar close","bool",false,"Alert Conditions"],
  /* ligados pelo comando "Adicionar alerta para …" (o alerta fica na lista de Alertas) */
  ["alertsOn","","hidden",false,"Alert Conditions"],["cloud","","hidden",false,"Alert Conditions"],["alertId","","hidden",null,"Alert Conditions"],
  ["showTable","Show Table","bool",true,"Table"],["tablePosition","Table Position","sel","bottom_right","Table",MR_POS]]};
const srcVal = (b?, s?) => s === "open" ? b.o : s === "high" ? b.h : s === "low" ? b.l : s === "hl2" ? (b.h + b.l) / 2 : s === "hlc3" ? (b.h + b.l + b.c) / 3 : s === "ohlc4" ? (b.o + b.h + b.l + b.c) / 4 : b.c;
/* formatTf do script: 15 → 15m, 60 → 1h, 720 → 12h; D/W/M ficam como estão */
const mrTf = (tf?) => /^\d+$/.test(tf) ? (+tf % 60 === 0 ? +tf / 60 + "h" : tf + "m") : tf;
/* symboltxt do script: tira a corretora, ".P" e "USDT" */
const mrName = (s?) => s.slice(s.indexOf(":") + 1).replace(".P", "").replace("USDT", "");
CUSTOM.multirsi = {
  async build(pane?, ind?, ctx?){
    const p = ind.params, own = "mr" + Math.random().toString(36).slice(2, 7);
    const syms = [], tfs = [];
    for (let i = 1; i <= 10; i++) syms.push({i, on:!!p["m" + i], sym:String(p["s" + i] || "").trim()});
    for (let j = 1; j <= 4; j++) tfs.push({j, on:!!p["tp" + j], tf:String(p["tf" + j] || "60"), lab:mrTf(String(p["tf" + j] || "60"))});
    const top = +p.rsitop, bot = +p.rsibot, buf = +p.resetLevel, len = +p.rsiLen || 14;
    /* chave = ativo × tempo gráfico (40 combinações, como os arrays do script) */
    const K = []; syms.forEach((s?) => tfs.forEach((f?) => K.push({s, f, d:s.sym ? symData(s.sym, f.tf) : null, prev:NaN, cur:NaN, rst:0, ret:0, vis:0, firedBar:-1})));
    ctx.legend = () => [{name:t("carregando {0} séries…", K.filter((k?) => k.d).length), v:NaN, color:"#868993", msg:true}];
    await Promise.allSettled(K.filter((k?) => k.d).map((k?) => k.d.ready)); if (ctx.dead){ K.forEach((k?) => symRelease(k.d)); return; }
    const barsOf = (d?) => d && rpBars(pane, d.sym, d.tf, d.bars);   /* no replay, só até a vela atual */
    const rsiNow = (k?) => { const b = barsOf(k.d); if (!b || b.length < len + 2) return NaN; const r = rsiArr(b.map((x?) => srcVal(x, p.src)), len); return r[r.length - 1]; };
    const errs = K.filter((k?) => k.d && k.d.err).map((k?) => k.s.sym + " " + k.f.lab);
    /* estado visual da tabela (updateVisualRsiState) a partir do estado confirmado na última vela fechada */
    const visOf = (st?, r?) => { if (!isFinite(r)) return st;
      if (r > top) return 1; if (r < bot) return -1;
      if (r <= top && r > top - buf) return st === 1 ? 2 : st === 2 ? 2 : 0;
      if (r >= bot && r < bot + buf) return st === -1 ? -2 : st === -2 ? -2 : 0;
      return 0; };
    const price = (k?) => { const b = k.s && SYMD.get(k.s.sym + "|" + tfs[0].tf); const d = b && b.bars.length ? b : k.d; const B = barsOf(d), x = B && B[B.length - 1]; return x ? srcVal(x, p.src).toFixed(d.dec) : "—"; };   // como o str.tostring do Pine (ponto decimal)
    const table = () => {
      if (!p.showTable){ drawTable(pane, own, null); return; }
      const act = tfs.filter((f?) => f.on); if (!act.length){ drawTable(pane, own, null); return; }
      const W = "#FFFFFFCC", G80 = "#787B8633", G90 = "#787B861A";
      const cells = [[{text:"Symbol", bgcolor:"#787B86", text_color:"#FFFFFF"}, ...act.map((f?) => ({text:f.lab, bgcolor:"#787B86", text_color:"#FFFFFF"}))]];
      syms.filter((s?) => s.on && s.sym).forEach((s?) => cells.push([{text:mrName(s.sym), bgcolor:G80, text_color:W},
        ...act.map((f?) => { const k = K.find((x?) => x.s === s && x.f === f), r = k.cur, v = visOf(k.vis, r);
          return {text:isFinite(r) ? r.toFixed(1) : "—", bgcolor:v === 1 ? "#F2364533" : v === 2 ? "#FF980033" : v === -1 ? "#4CAF5033" : v === -2 ? "#FFEB3B33" : G90, text_color:W}; })]));
      drawTable(pane, own, {position:p.tablePosition, cells});
    };
    /* alarm() do script: cruzamento na vela do gráfico (valor atual × valor no fechamento da vela anterior do gráfico) */
    const bar = () => pane.raw.length - 1;
    const fireK = (k?, lvl?) => { if (!p.alertsOn) return;
      notifyInd(pane, mrName(k.s.sym) + " | RSI " + Math.round(lvl) + " | " + k.f.lab + " | " + price(k), "Multi Alerts RSI (Miu)", p.cloud && typeof Cloud !== "undefined" && Cloud.linked, p); };
    const evalK = (k?, atClose?, bi?) => {   // bi = índice da vela do gráfico avaliada (no fechamento, a que acabou de fechar)
      if (bi == null) bi = bar();
      if (!k.s.on || !k.f.on || !isFinite(k.cur) || !isFinite(k.prev)) return false;
      const st = p.resetbool ? k.ret : k.rst;
      const upX = k.cur > top && k.prev <= top, dnX = k.cur < bot && k.prev >= bot, upU = k.cur < top && k.prev >= top, dnO = k.cur > bot && k.prev <= bot;
      const hit = !p.resetbool ? (upX && p.rsitopbool ? top : dnX && p.rsibotbool ? bot : null) : (upU && p.rsitopbool ? top : dnO && p.rsibotbool ? bot : null);
      if (hit == null || st !== 0) return false;
      if ((!p.alertbool || atClose) && k.firedBar !== bi){ k.firedBar = bi; fireK(k, hit); }
      return true;
    };
    /* fechamento da vela do gráfico: confirma estados (como o "commit" do Pine no fim da vela) */
    const commit = (closed?) => {
      K.forEach((k?) => {
        const r = k.cur; if (!isFinite(r)) return;
        if (!p.resetbool){ if (r < top - buf && r > bot + buf) k.rst = 0; } else { if (r > top + buf || r < bot - buf) k.ret = 0; }
        if (evalK(k, true, closed)){ if (p.resetbool) k.ret = 1; else k.rst = 1; }
        k.vis = visOf(k.vis, r); k.prev = r;
      });
    };
    let n0 = pane.raw.length;
    const tick = () => { if (ctx.dead) return;
      K.forEach((k?) => { k.cur = rsiNow(k); });
      if (pane.raw.length !== n0){ const closed = n0 - 1; n0 = pane.raw.length; commit(closed); }
      else K.forEach((k?) => { if (!p.alertbool) evalK(k, false); });
      table();
    };
    K.forEach((k?) => { k.cur = rsiNow(k); k.prev = k.cur; k.vis = visOf(0, k.cur); });   // histórico: começa no último valor conhecido
    table();
    const iv = setInterval(tick, 1000);
    ctx.update = tick;
    ctx.legend = () => errs.length ? [{name:errs.slice(0, 3).join(", ") + (errs.length > 3 ? " +" + (errs.length - 3) : ""), v:NaN, color:"#f23645", msg:true}]
      : [{name:p.alertsOn ? t("alertas ligados") : t("alertas desligados"), v:NaN, color:p.alertsOn ? "#089981" : "#868993", msg:true}]
        .concat(p.cloud ? [{name:t(typeof Cloud !== "undefined" && Cloud.on() ? (Cloud.problems[ind.params.alertId || ind.cid] ? "nuvem: " + Cloud.problems[ind.params.alertId || ind.cid] : "na nuvem") : "nuvem: entre na conta"), v:NaN, color:"#2962ff", msg:true}] : []);
    ctx.cleanup = () => { clearInterval(iv); drawTable(pane, own, null); K.forEach((k?) => symRelease(k.d)); };
    ctx.mr = {K, commit, tick};   // para os testes
    pane.updLegend();
  }
};
