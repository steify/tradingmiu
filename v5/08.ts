function goRealTime(ch?){ if (!ch) return; const ts = ch.timeScale(); try { ts.scrollToRealTime(); } catch(e) {}
  [600, 1200].forEach((ms?) => setTimeout(() => { try { const ro = +ts.options().rightOffset || 0; if (Math.abs(ts.scrollPosition() - ro) > 0.5) ts.scrollToPosition(ro, false); } catch(e) {} }, ms)); }
/* ======================================================================
   Painel de gráfico
   ====================================================================== */
const panes = [];
let syncing = false;
const FUTURE = 400;
const DEF_BAR_SPACING = 6;   // padrão do TradingView   // pontos vazios à frente: permitem mira e data no futuro
function fmtVol(v?){
  const a = Math.abs(v), u: any[] = a >= 1e9 ? [1e9, "B"] : a >= 1e6 ? [1e6, "M"] : a >= 1e3 ? [1e3, "K"] : [1, ""];
  return fmt(v / u[0], u[0] === 1 ? 0 : 2) + u[1];
}
/* histórico já carregado fica guardado ao trocar de aba/layout: ao voltar (ou noutro gráfico/janela com o mesmo ativo e
   intervalo) o gráfico aparece na hora e só busca as velas recentes para emendar. Entre janelas do app a cópia vem
   de outra janela que tenha o mesmo gráfico aberto (BroadcastChannel). */
const LIVE = new Map(), LIVE_TTL = 30 * 60000;
function liveKey(src?, s?, nat?){ return src + "|" + s + "|" + nat; }
function livePut(k?, base?){ if (!base || base.length < 50) return; LIVE.delete(k); LIVE.set(k, {t:Date.now(), base:base.map((b?) => ({...b}))}); while (LIVE.size > 60) LIVE.delete(LIVE.keys().next().value); }
function liveFind(k?){
  const own = (typeof panes !== "undefined" ? panes : []).find((p?) => p && !p.dead && p.src && p.plan && p.base.length && liveKey(p.src.src, p.src.s, p.plan.nat) === k);
  if (own) return own.base.map((b?) => ({...b}));
  const h = LIVE.get(k); if (h && Date.now() - h.t < LIVE_TTL) return h.base.map((b?) => ({...b}));
  return null;
}
const liveBC = (() => { try { return new BroadcastChannel("tm-bars"); } catch(e) { return null; } })();
const liveWait = new Map();
if (liveBC) liveBC.onmessage = (e?) => {
  const m = e.data || {};
  if (m.q){ const b = liveFind(m.q); if (b) liveBC.postMessage({a:m.q, id:m.id, base:b}); }
  else if (m.a){ const w = liveWait.get(m.id); if (w){ liveWait.delete(m.id); w(m.base); } }
  else if (m.k === "fix") liveFix(m.key, null);
};
/* velas corrigidas num gráfico: os outros com o mesmo ativo/tempo (nesta e nas outras janelas) conferem também */
function liveFix(key?, except?){ panes.forEach((pn?) => { if (pn && pn !== except && !pn.dead && pn.src && pn.plan && liveKey(pn.src.src, pn.src.s, pn.plan.nat) === key) setTimeout(() => pn.resync(), 300); }); }
function liveAsk(k?, ms?){
  const mine = liveFind(k); if (mine || !liveBC) return Promise.resolve(mine);
  const id = Math.random().toString(36).slice(2);
  return new Promise((res?) => { liveWait.set(id, res); liveBC.postMessage({q:k, id}); setTimeout(() => { if (liveWait.delete(id)) res(null); }, ms); });
}
/* altura padrão (relativa ao gráfico principal) dos painéis novos = a do último painel que o usuário ajustou; fica na conta */
function paneDefPsf(set?){ if (set > 0){ if (store.paneDefPsf !== set){ store.paneDefPsf = set; save(); } return set; } return store.paneDefPsf > 0 ? store.paneDefPsf : 0.35; }
class Pane { [k: string]: any;
  constructor(i?, cell?){
    this.i = i; this.cell = cell; this.slot = P.slots[i];
    this.body = cell.querySelector(".chart"); this.legend = cell.querySelector(".legend");
    this.base = []; this.raw = []; this.bars = []; this.times = []; this.scale = [];
    this.indSeries = []; this.lines = []; this.unsub = null; this.temp = null; this.loadingMore = false; this.noMore = false;
    this.look = lookOf(i);
    this.rp = RP.get(this.slot) || null;   /* replay de barras (08r): continua ao trocar de tempo gráfico, estilo ou ativo */
    this.build(); this.bindMouse(); rpBar(this); this.load();
  }
  build(){
    const lk = this.look, sc = lk.scaleLeft ? "left" : "right";
    this.cell.style.setProperty("--cbg", lk.bg);
    /* fundo claro (modelo "Claro"): textos da legenda escuros */
    { const [r, g, b] = hexRgb(colParse(lk.bg)[0]); this.cell.classList.toggle("lightbg", (r * 299 + g * 587 + b * 114) / 1000 > 150); }
    const grad = lk.bg2 ? {type:LC.ColorType.VerticalGradient, topColor:lk.bg, bottomColor:lk.bg2} : {type:"solid", color:lk.bg};
    const cs = {dashed:LC.LineStyle.Dashed, solid:LC.LineStyle.Solid, dotted:LC.LineStyle.Dotted}[lk.crossStyle] ?? LC.LineStyle.Dashed;
    const mode = {normal:LC.PriceScaleMode.Normal, log:LC.PriceScaleMode.Logarithmic, pct:LC.PriceScaleMode.Percentage, idx:LC.PriceScaleMode.IndexedTo100}[lk.mode] ?? LC.PriceScaleMode.Normal;
    const scOpts = {visible:true, borderColor:lk.scaleLine || "#1f222b", mode, invertScale:!!lk.invert, scaleMargins:{top:lk.marginTop / 100, bottom:lk.marginBottom / 100}, tickMarkDensity:2};   // marcas da escala um pouco mais densas, como no TradingView
    this.chart = LC.createChart(this.body, {
      autoSize:true,
      layout:{background:grad, textColor:lk.textColor, fontSize:+lk.fontSize || 12, attributionLogo:this.i === bottomLeft(),
              panes:{separatorColor:"#1f222b", separatorHoverColor:"rgba(41,98,255,.3)"}},
      grid:{vertLines:{color:lk.gridV ? alpha(lk.gridColorV || lk.gridColor, .55) : "transparent"}, horzLines:{color:lk.gridH ? alpha(lk.gridColorH || lk.gridColor, .55) : "transparent"}},
      crosshair:{mode:LC.CrosshairMode.Normal,   // o ímã vale só para os desenhos (no modo ímã do gráfico a mira grudava nas linhas dos indicadores)
                 
                 vertLine:{color:lk.crossColor, style:cs, width:Math.max(1, Math.min(4, +lk.crossWidth || 1)), labelBackgroundColor:"#2a2e39"}, horzLine:{visible:false, labelVisible:false, color:lk.crossColor, style:cs, width:Math.max(1, Math.min(4, +lk.crossWidth || 1)), labelBackgroundColor:"#2a2e39"}},
      rightPriceScale:sc === "right" ? scOpts : {visible:false}, leftPriceScale:sc === "left" ? scOpts : {visible:false},
      timeScale:{borderColor:lk.scaleLine || "#1f222b", timeVisible:isIntraday(this.slot.interval), secondsVisible:/S$/.test(this.slot.interval), rightOffset:+lk.rightOffset || 10,
                  barSpacing:(this.slot.view && +this.slot.view.bs) || DEF_BAR_SPACING,
                  /* escala de tempo mais preenchida (como no TradingView): o LWC só põe uma marca a cada 5·(fonte+4)/8·N px; com N = 4,4
                     cabem os horários "21:00" a cada ~44 px, e uniformDistribution deixa os passos regulares (1/3/6/12 h…) */
                  tickMarkMaxCharacterLength:/S$/.test(this.slot.interval) ? 7.5 : 4.4, uniformDistribution:true},
      handleScroll:{mouseWheel:false, pressedMouseMove:true, horzTouchDrag:true, vertTouchDrag:!!window.VERT_TOUCH},
      handleScale:{mouseWheel:false, pinch:true, axisPressedMouseMove:true, axisDoubleClickReset:true},
      localization:{locale:LOCALE, timeFormatter:(t?) => fmtTime(t, this.slot.interval)}
    });
    this.sc = sc;
    const st = this.slot.style, up = lk.up, dn = lk.down, C = this.chart;
    const common = {priceScaleId:sc, lastValueVisible:false, priceLineVisible:!!lk.lastLine};   // o rótulo do último preço é desenhado pelo Countdown (largura toda da escala)
    const wick = lk.wickVisible, bord = lk.borderVisible;
    /* 0.51.1 (Bloco B): cor, espessura e fonte do preço da linha/área/linha base; colunas, máxima-mínima e barras como no TradingView */
    const lc = lk.lineColor || "#2962ff", lw = Math.max(1, Math.min(4, +lk.lineWidth || 2));
    if (st === "line") this.series = C.addSeries(LC.LineSeries, {...common, color:lc, lineWidth:lw});
    else if (st === "linemk") this.series = C.addSeries(LC.LineSeries, {...common, color:lc, lineWidth:lw, pointMarkersVisible:true, pointMarkersRadius:2});
    else if (st === "step") this.series = C.addSeries(LC.LineSeries, {...common, color:lc, lineWidth:lw, lineType:LC.LineType.WithSteps});
    else if (st === "area") this.series = C.addSeries(LC.AreaSeries, {...common, lineColor:lc, lineWidth:lw, topColor:lk.areaTop || "rgba(41,98,255,.28)", bottomColor:lk.areaBottom || "rgba(41,98,255,0)"});
    else if (st === "baseline") this.series = C.addSeries(LC.BaselineSeries, {...common, lineWidth:lw, topLineColor:lk.blTopLine || up, bottomLineColor:lk.blBotLine || dn,
      topFillColor1:lk.blTF1 || alpha(up, .28), topFillColor2:lk.blTF2 || alpha(up, .05), bottomFillColor1:lk.blBF1 || alpha(dn, .05), bottomFillColor2:lk.blBF2 || alpha(dn, .28)});
    else if (st === "columns") this.series = C.addSeries(LC.HistogramSeries, {...common, color:lk.colUp || alpha(up, .5)});
    else if (st === "hilo") this.series = C.addSeries(LC.BarSeries, {...common, upColor:lk.hiloColor || "#2962ff", downColor:lk.hiloColor || "#2962ff", openVisible:false, thinBars:false});
    else if (st === "bar") this.series = C.addSeries(LC.BarSeries, {...common, upColor:up, downColor:dn, openVisible:!lk.hlcBars, thinBars:lk.thinBars !== false});
    else this.series = C.addSeries(LC.CandlestickSeries, st === "hollow"
      ? {...common, upColor:"rgba(0,0,0,0)", downColor:dn, borderVisible:true, borderUpColor:lk.borderUp || up, borderDownColor:lk.borderDown || dn, wickVisible:wick, wickUpColor:lk.wickUp, wickDownColor:lk.wickDown}
      : {...common, upColor:up, downColor:dn, borderVisible:bord, borderUpColor:lk.borderUp, borderDownColor:lk.borderDown, wickVisible:wick, wickUpColor:lk.wickUp, wickDownColor:lk.wickDown});
    if (lk.volume){
      this.vol = this.chart.addSeries(LC.HistogramSeries, {priceScaleId:"vol", priceFormat:{type:"volume"}, lastValueVisible:!!lk.volAxis, priceLineVisible:false});
      this.chart.priceScale("vol").applyOptions({scaleMargins:{top:0.82, bottom:0}});
      if (lk.volMaShow) this.volMa = this.chart.addSeries(LC.LineSeries, {priceScaleId:"vol", color:lk.volMaColor || "#ff9800", lineWidth:lk.volMaW || 1, lineStyle:({dashed:2, dotted:1})[lk.volMaDash] || 0, lastValueVisible:!!lk.volAxis, priceLineVisible:false, crosshairMarkerVisible:false});
    }
    /* série invisível só com horários futuros */
    this.future = this.chart.addSeries(LC.LineSeries, {priceScaleId:sc, visible:false, lastValueVisible:false, priceLineVisible:false, crosshairMarkerVisible:false, autoscaleInfoProvider:() => null});
    if (lk.watermark){
      const inf = symInfo(this.slot.symbol);
      this.wm = LC.createTextWatermark(this.chart.panes()[0], {horzAlign:"center", vertAlign:"center",
        lines:[{text:inf.name + ", " + ivLabel(this.slot.interval), color:"rgba(255,255,255,0.08)", fontSize:this.wmSize(), fontStyle:"700"}]});
      this.ro = new ResizeObserver(() => { if (this.wm) this.wm.applyOptions({lines:[{text:inf.name + ", " + ivLabel(this.slot.interval), color:"rgba(255,255,255,0.08)", fontSize:this.wmSize(), fontStyle:"700"}]}); });
      this.ro.observe(this.body);
    }
    this.layer = new DrawLayer(this);
    this.series.attachPrimitive(this.layer);
    this.dax = new DrawAxis(this); this.series.attachPrimitive(this.dax);
    this.navBar();
    if (this.slot.vlock != null){ this._vlock = this.slot.vlock; this.vlk = new VLockLine(this); this.series.attachPrimitive(this.vlk); }
    /* divisões de sessão (Eventos): linha vertical no início de cada dia nos tempos gráficos intradiários */
    if (lk.sessBreaks && isIntraday(this.slot.interval)){ this.sess = new SessBreaks(this); this.series.attachPrimitive(this.sess); }
    if (lk.trExec){ this.execMk = new ExecMarks(this); this.series.attachPrimitive(this.execMk); if (window.tmTrade && window.tmTrade.poll) setTimeout(() => { try { window.tmTrade.poll(); } catch(e) {} }, 500); }
    this.indLayer = new IndLayer(this);
    this.series.attachPrimitive(this.indLayer);
    this.cd = new Countdown(this);
    this.series.attachPrimitive(this.cd);
    this.cdTimer = setInterval(() => this.cd.update(), 1000);
    this.chart.subscribeCrosshairMove((p?) => this.onCross(p));
    this.body.addEventListener("pointermove", (e?) => { const r = this.body.getBoundingClientRect(); this._lastXY = {x:e.clientX - r.left, y:e.clientY - r.top, at:Date.now()}; if (this.pLegs && this.pLegs.length) this.paneHover(e.clientY - r.top); });
    this.body.addEventListener("pointerleave", () => this.paneHover(null));
    this.body.addEventListener("pointerup", () => setTimeout(() => { if (this.capturePsf()) save(); }, 50));
    /* botão "+" na borda da escala de preço, seguindo a mira (como no TradingView): alerta ou linha horizontal no preço */
    this.plus = document.createElement("button"); this.plus.className = "pplus"; this.plus.innerHTML = ph("plus"); this.plus.title = t("Criar alerta"); this.plus.setAttribute("aria-label", this.plus.title);
    this.plus.addEventListener("pointerdown", (e?) => e.stopPropagation());
    /* com o cursor sobre o "+", subir/descer continua movendo a mira (e o botão) para escolher o preço exato */
    /* só com mouse: no toque (Android) o "+" não move a mira — a linha fica onde estava e o toque só abre as opções */
    this.plus.addEventListener("pointermove", (e?) => { if (e.pointerType !== "mouse") return;
      const rb = this.body.getBoundingClientRect(), y = e.clientY - rb.top, pr = this.series.coordinateToPrice(y); if (pr == null) return;
      this._forceY = y;
      /* a linha vertical acompanha a posição horizontal do cursor (vela sob o botão) */
      const lg = this.chart.timeScale().coordinateToLogical(e.clientX - rb.left), tm = lg != null ? this.logicalToTime(Math.round(lg)) : null;
      const at = tm != null ? tm : this._crossT;
      if (at != null){ try { this.chart.setCrosshairPosition(pr, at, this.series); } catch(er) {} }
      this._crossY = null; this.updPlus(y);
    });
    this.plus.addEventListener("pointerleave", (e?) => { if (e.pointerType !== "mouse") return;
      const to = e.relatedTarget; if (to && this.body.contains(to) && to.tagName === "CANVAS" && !this.overAxis(e)) return;   // voltou para o gráfico: a mira segue normal
      this._forceY = null; try { this.chart.clearCrosshairPosition(); } catch(er) {} this.updPlus(null);
    });
    this.plus.addEventListener("click", (e?) => {
      e.stopPropagation(); const price = +this.plus.dataset.price, d = this.dec || 2; if (!isFinite(price)) return;
      select(this.i); const r = this.plus.getBoundingClientRect();
      menu(r.left - 230, r.top, [
        ...(this.rp ? [] : [[t("Adicionar alerta em {0}", fmt(price, d)), () => quickAlert(this.slot.symbol, +price.toFixed(d)), {html:ph("alarm") + " " + t("Adicionar alerta em {0}", fmt(price, d))}]]),
        [t("Desenhar linha horizontal em {0}", fmt(price, d)), () => this.commit({id:uid(), type:"hline", p1:{t:0, p:price}, color:"#2962ff"})]]);
    });
    this.body.appendChild(this.plus);
    this.chart.timeScale().subscribeVisibleTimeRangeChange((r?) => this.onRange(r));
    /* » rolar para a barra mais recente: aparece quando a vela atual saiu da tela (como no TradingView) */
    this.toNow = document.createElement("button"); this.toNow.className = "ptonow"; this.toNow.title = t("Rolar para a barra mais recente") + " (Alt+Shift+→)";
    this.toNow.innerHTML = ph("caret-double-right"); this.toNow.setAttribute("aria-label", this.toNow.title);
    this.toNow.addEventListener("pointerdown", (e?) => e.stopPropagation());
    /* rolar até o mais recente: a animação pode ser interrompida por uma vela nova (setData) e parar antes da ponta — confere no fim */
    this.toNow.addEventListener("click", (e?) => { e.stopPropagation(); goRealTime(this.chart); });
    this.body.appendChild(this.toNow);
    this.chart.timeScale().subscribeVisibleLogicalRangeChange((r?) => { if (r && r.from < 20) this.loadMore(); this.saveView(); this.updToNow(r); this.keepRatio(); this.refLinesSoon(); });
  }
  /* opções para séries de indicadores sobrepostas ao preço */
  /* escala das séries de indicador no gráfico principal; "Fixar na escala" do indicador: esquerda, direita ou sem escala (própria, invisível) */
  ovOpts(ind?){ const lk = lookOf(this.i), sc = ind && ind.scale;
    if (sc === "none") return {priceScaleId:""};
    if (sc && sc !== this.sc){ try { this.chart.applyOptions({[sc === "left" ? "leftPriceScale" : "rightPriceScale"]:{visible:true, borderColor:lk.scaleLine || "#1f222b"}}); } catch(e) {} return {priceScaleId:sc}; }
    return lk.priceOnly ? {priceScaleId:this.sc, autoscaleInfoProvider:() => null} : {priceScaleId:this.sc}; }
  wmSize(){ const w = this.body.clientWidth || 400, h = this.body.clientHeight || 300; return Math.round(Math.max(16, Math.min(96, w / 9, h / 3.2))); }
  async load(){
    const src = chartSource(this.slot.symbol);
    this.src = src;
    if (!src){ const f = feedOf(this.slot.symbol);
      this.msg(f && f.src === "cg" ? t("{0}: a CoinGecko fornece só o valor atual (aparece na lista), sem histórico para gráfico.", symInfo(this.slot.symbol).name)
        : t("Sem dados públicos para {0}.<br>Fontes do app: Binance, Bybit, OKX, Bitget, BingX e referências da Hyperliquid; este ativo continua disponível no TradingView.", this.slot.symbol)); return; }
    this.plan = planIv(src.src, this.slot.interval);
    if (!this.plan){ this.msg(t("O intervalo {0} não está disponível para {1}", ivLabel(this.slot.interval), symInfo(this.slot.symbol).name) + (/S$/.test(this.slot.interval) ? t(" (segundos só existem no spot da Binance).") : ".")); return; }
    const lk = liveKey(src.src, src.s, this.plan.nat), kept = await liveAsk(lk, 220);
    if (this.dead) return;
    if (kept && kept.length){
      /* mostra o que já estava carregado e só emenda as velas novas */
      this.base = kept; if (this.rp){ await rpFill(this); if (this.dead) return; } this.raw = rpCut(this, aggregate(this.base, this.plan)); this.dec = lookOf(this.i).precision !== "auto" ? +lookOf(this.i).precision : decOfBars(kept);
      const dd = this.dec; this.series.applyOptions({priceFormat:{type:"custom", minMove:1 / 10 ** dd, formatter:(p?) => fmt(p, dd)}});
      this.msg(null); this.setAll(); this.restoreView();
      this.unsub = Hub.sub(src.src, src.s, this.plan.nat, (b?) => this.onBase(b));
      fillHead(this.i);
      this.resync();
      return;
    }
    this.msg(t("Carregando…"));
    try {
      let base = await loadBars(src.src, src.s, this.plan.nat);
      if (this.dead) return;
      if (!base.length) throw new Error("sem dados");
      /* intervalos agregados precisam de mais barras de base */
      for (let k = 0; k < 3 && aggregate(base, this.plan).length < 300 && base.length >= 450; k++){
        const older = await loadBars(src.src, src.s, this.plan.nat, base[0].t - 1);
        if (this.dead) return;
        const fresh = older.filter((b?) => b.t < base[0].t); if (!fresh.length) break;
        base = fresh.concat(base);
      }
      this.base = base; if (this.rp){ await rpFill(this); if (this.dead) return; } this.raw = rpCut(this, aggregate(this.base, this.plan)); this.dec = lookOf(this.i).precision !== "auto" ? +lookOf(this.i).precision : decOfBars(base);
      const dd = this.dec; this.series.applyOptions({priceFormat:{type:"custom", minMove:1 / 10 ** dd, formatter:(p?) => fmt(p, dd)}});
      this.msg(null); this.setAll(); this.restoreView();
      this.unsub = Hub.sub(src.src, src.s, this.plan.nat, (b?) => this.onBase(b));
      fillHead(this.i);
      if (base.some((b?) => b.alt)){ paintAltSrc(this.i); setTimeout(() => this.upgradeAlt(), Math.max(5000, BN_BLOCK - Date.now() + 3000 + Math.random() * 20000)); }
    } catch(e){
      if (!this.dead) this.msg(t("Não foi possível carregar {0} ({1}).", this.slot.symbol, e.message));
    }
  }
  /* recarrega as barras recentes direto da corretora (sem cache) e emenda com o histórico já carregado */
  async resync(){
    if (this._rs || this.dead || !this.src || !this.base.length) return;
    this._rs = true;
    try {
      const {src, s} = this.src, nat = this.plan.nat, st = ivSec(nat) * 1000, lastT = this.base[this.base.length - 1].t;
      let fresh = await loadBarsRaw(src, s, nat);
      for (let k = 0; k < 6 && fresh.length && fresh[0].t > lastT + st; k++){   // buraco maior que uma página
        const older = await loadBarsRaw(src, s, nat, fresh[0].t - 1), add = older.filter((x?) => x.t < fresh[0].t);
        if (!add.length) break; fresh = add.concat(fresh);
      }
      if (this.dead || !fresh.length) return;
      /* sem buraco (o caso comum ao voltar ao app): só emenda as velas novas pelo mesmo caminho do tempo real — os indicadores
         continuam montados (antes tudo era refeito e os mais pesados, como o RSI Bands, recarregavam a cada Alt+Tab) */
      if (fresh[0].t <= lastT){ this.reconcile(fresh); fresh.filter((b?) => b.t >= lastT).forEach((b?) => this.onBase(b)); setTimeout(() => this.upgradeAlt(), 0); return; }
      const ts = this.chart.timeScale(), pos = ts.scrollPosition();
      this.base = this.base.filter((x?) => x.t < fresh[0].t).concat(fresh);
      this.raw = rpCut(this, aggregate(this.base, this.plan));
      this.tfd = {}; [...TFD.keys()].forEach((k?) => { if (k.startsWith(src + "|" + s + "|")) TFD.delete(k); });   // MTF dos indicadores também
      [...barCache.keys()].forEach((k?) => { if (k.startsWith(src + "|" + s + "|")) barCache.delete(k); });
      this.setAll();
      if (pos >= -2) ts.scrollToPosition(pos, false);
    } catch(e) { console.warn("resync", e); }
    finally { this._rs = false; }
  }
  /* confere as velas já fechadas com as oficiais da corretora (mesma fonte do TradingView). As velas montadas ao vivo pelo
     WebSocket podem ficar diferentes (mensagem final perdida numa reconexão, app suspenso…) e, com o app aberto por dias, ficavam
     erradas para sempre — e os indicadores (ATR, ADX, ADR…) herdavam a diferença. Corrige só as que mudaram e recalcula. */
  reconcile(fresh?){
    const base = this.base, last = base.length - 1; if (last < 1 || !fresh.length) return 0;
    const at = new Map(); for (let k = last - 1; k >= 0 && base[k].t >= fresh[0].t; k--) at.set(base[k].t, k);   // a vela em formação fica com o tempo real
    const eq = (a?, b?) => Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * 1e-9;
    let n = 0; fresh.forEach((b?) => { const k = at.get(b.t); if (k == null) return; const x = base[k];
      if (!eq(x.o, b.o) || !eq(x.h, b.h) || !eq(x.l, b.l) || !eq(x.c, b.c) || (b.v != null && x.v != null && !eq(x.v, b.v))){ base[k] = b; n++; } });
    if (!n) return 0;
    console.info("[dados] " + this.slot.symbol + ": " + n + " vela(s) corrigida(s) com o histórico oficial");
    this._rev = (this._rev || 0) + 1; this.raw = rpCut(this, aggregate(base, this.plan));
    const ts = this.chart.timeScale(), pos = ts.scrollPosition(); this.setAll(); if (pos >= -2) ts.scrollToPosition(pos, false);
    const lk = liveKey(this.src.src, this.src.s, this.plan.nat); liveFix(lk, this); try { liveBC && liveBC.postMessage({k:"fix", key:lk}); } catch(e) {}
    return n;
  }
  /* histórico que veio da Bybit enquanto a Binance limitava as consultas (velas marcadas alt): com a Binance liberada, busca as
     mesmas velas na fonte oficial e substitui — senão ATR/ADX/ADR etc. ficavam com pequenas diferenças em relação ao TradingView */
  async upgradeAlt(){
    if (this._up || this.dead || !this.src || bnLimited() || !this.base.some((b?) => b.alt)) return;
    this._up = true;
    try {
      const {src, s} = this.src, nat = this.plan.nat, first = this.base.find((b?) => b.alt).t; let end = null, got = [];
      for (let k = 0; k < 30; k++){ const pg = await loadBarsRaw(src, s, nat, end || undefined); if (this.dead || !pg.length || pg.some((b?) => b.alt)) break;
        got = pg.filter((b?) => !got.length || b.t < got[0].t).concat(got); if (pg[0].t <= first) break; end = pg[0].t - 1; }
      if (this.dead || !got.length) return;
      const m = new Map(got.map((b?) => [b.t, b])), last = this.base.length - 1; let n = 0;
      this.base = this.base.map((b?, k?) => { const o = m.get(b.t); if (!o || k === last) return b; if (b.alt || b.h !== o.h || b.l !== o.l || b.c !== o.c || b.o !== o.o) n++; return o; });
      [...barCache.keys()].forEach((k?) => { if (k.startsWith(src + "|" + s + "|")) barCache.delete(k); });
      if (!n) return;
      console.info("[dados] " + this.slot.symbol + ": " + n + " vela(s) da Bybit trocadas pelas da Binance"); paintAltSrc(this.i);
      this._rev = (this._rev || 0) + 1; this.raw = rpCut(this, aggregate(this.base, this.plan)); this.tfd = {}; [...TFD.keys()].forEach((k?) => { if (k.startsWith(src + "|" + s + "|")) TFD.delete(k); });
      const ts = this.chart.timeScale(), pos = ts.scrollPosition(); this.setAll(); if (pos >= -2) ts.scrollToPosition(pos, false);
    } catch(e) { console.warn("upgradeAlt", e); }
    finally { this._up = false; }
  }
  async loadMore(){
    if (this.loadingMore || this.noMore || !this.base.length || !this.src) return;
    this.loadingMore = true;
    try {
      const older = await loadBars(this.src.src, this.src.s, this.plan.nat, this.base[0].t - 1);
      if (this.dead) return;
      const fresh = older.filter((b?) => b.t < this.base[0].t);
      if (!fresh.length) this.noMore = true;
      else { this.base = fresh.concat(this.base); this.raw = rpCut(this, aggregate(this.base, this.plan)); this.setAll(); }
    } catch(e) { this.noMore = true; }
    this.loadingMore = false;
  }
  /* zoom e posição: guardados por gráfico para sobreviver à troca de tempo gráfico/ativo e ao reabrir o app */
  restoreView(){
    const ts = this.chart.timeScale(), v = this.slot.view, last = this.raw.length - 1;
    let done = false;
    if (v && v.t != null && !this.rp){
      let a = -1; for (let k = last; k >= 0; k--) if (this.raw[k].t <= v.t){ a = k; break; }
      const d = v.d != null ? +v.d : 0;   // v.t = horário exato da borda direita
      if (a >= 0 && a < last){ ts.scrollToPosition(a + (v.ms ? (v.t - this.raw[a].t) / (ivSec(this.slot.interval) * 1000) : d) - last, false); done = true; }
    }
    /* encostado na vela atual: sempre abre com o espaço padrão à direita (rightOffset). Uma posição salva menor que ele
       (ex.: gravada enquanto a página do Android ainda estava sem largura) deixava a vela colada na escala de preço */
    if (!done){ const ro = +ts.options().rightOffset || 0; if (v && isFinite(v.pos) && v.pos > ro + 0.5) ts.scrollToPosition(v.pos, false); else goRealTime(this.chart); }
    setTimeout(() => { this.viewReady = true; }, 50);
  }
  saveView(){
    if (!this.viewReady || this.dead || this.rp || !this.raw.length || !this.body.clientWidth) return;   // página oculta (Android): não grava
    clearTimeout(this._svT);
    this._svT = setTimeout(() => {
      if (this.dead || this.rp) return;
      const ts = this.chart.timeScale(), bs = ts.options().barSpacing, pos = ts.scrollPosition(), last = this.raw.length - 1;
      const v: any = {bs:+bs.toFixed(3)};
      if (pos >= 0){ if (pos > (+ts.options().rightOffset || 0) + 0.5) v.pos = +pos.toFixed(2); }   // na vela atual: não guarda posição (abre no padrão)
      else { const r = last + pos, a = Math.max(0, Math.floor(r)); v.t = Math.round(this.raw[a].t + (r - a) * ivSec(this.slot.interval) * 1000); v.ms = 1; }
      this.slot.view = v; save();
    }, 400);
  }
  msg(html?){
    let m = this.body.querySelector(".msg");
    if (!html){ if (m) m.remove(); return; }
    if (!m){ m = document.createElement("div"); m.className = "msg"; this.body.appendChild(m); }
    m.innerHTML = html;
  }
  transform(){
    let bars = this.raw.map((b?) => ({time:toT(b.t), open:b.o, high:b.h, low:b.l, close:b.c, volume:b.v}));
    if (this.slot.style === "ha"){
      const out = []; bars.forEach((b?, i?) => {
        const c = (b.open + b.high + b.low + b.close) / 4, o = i ? (out[i - 1].open + out[i - 1].close) / 2 : (b.open + b.close) / 2;
        out.push({time:b.time, open:o, close:c, high:Math.max(b.high, o, c), low:Math.min(b.low, o, c), volume:b.volume});
      }); bars = out;
    }
    this.bars = bars; this.times = bars.map((b?) => b.time);
  }
  futureTimes(){
    const last = this.raw[this.raw.length - 1].t, out = [];
    if (this.slot.interval === "M"){
      const d = new Date(last);
      for (let k = 1; k <= FUTURE / 4; k++) out.push(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, 1));
    } else { const st = ivSec(this.slot.interval) * 1000; for (let k = 1; k <= FUTURE; k++) out.push(last + k * st); }
    return out.map(toT);
  }
  setFuture(){
    const f = this.futureTimes();
    this.future.setData(f.map((time?) => ({time})));
    this.scale = this.times.concat(f);
  }
  seriesPoint(b?, i?){
    const st = this.slot.style, lk = lookOf(this.i);
    const src = (x?) => { if (!x) return NaN; switch (lk.lineSrc){ case "open": return x.open; case "high": return x.high; case "low": return x.low; case "hl2": return (x.high + x.low) / 2;
      case "hlc3": return (x.high + x.low + x.close) / 3; case "ohlc4": return (x.open + x.high + x.low + x.close) / 4; default: return x.close; } };
    if (i == null) i = this.bars.indexOf(b);
    if (st === "line" || st === "linemk" || st === "step" || st === "area" || st === "baseline") return {time:b.time, value:src(b)};
    if (st === "columns"){ const pv = this.bars[i - 1], v = src(b), upC = lk.colPrev === false ? b.close >= b.open : !pv || v >= src(pv);
      return {time:b.time, value:v, color:upC ? (lk.colUp || alpha(lk.up, .5)) : (lk.colDown || alpha(lk.down, .5))}; }
    if (st === "hilo") return {time:b.time, open:b.high, high:b.high, low:b.low, close:b.low};
    /* colorir pelo fechamento anterior (barras, velas e Heikin Ashi): a cor segue o fechamento contra o fechamento anterior */
    if (lk.prevColor && (st === "bar" || st === "candle" || st === "ha" || !st)){ const pv = this.bars[i - 1], upC = !pv || b.close >= pv.close;
      if (st === "bar") return {time:b.time, open:b.open, high:b.high, low:b.low, close:b.close, color:upC ? lk.up : lk.down};
      return {time:b.time, open:b.open, high:b.high, low:b.low, close:b.close, color:upC ? lk.up : lk.down, borderColor:upC ? lk.borderUp : lk.borderDown, wickColor:upC ? lk.wickUp : lk.wickDown}; }
    return {time:b.time, open:b.open, high:b.high, low:b.low, close:b.close};
  }
  /* volume embutido: cor pela vela (padrão) ou pelo fechamento anterior, como a opção do Vol do TradingView */
  volPoint(b?, i?){ const lk = this.look; let up = b.close >= b.open;
    if (lk.volPrev){ const k = i != null ? i : this.bars.indexOf(b), pv = k > 0 ? this.bars[k - 1] : null; up = pv ? b.close >= pv.close : up; }
    const vc = up ? lk.volUp : lk.volDn;
    return {time:b.time, value:b.volume, color:vc && vc.c ? withOp(vc.c, vc.op ?? 1) : alpha(up ? lk.up : lk.down, .5)}; }
  volMaData(){ const n = Math.max(1, +this.look.volMaLen || 20), out = []; let sum = 0;
    this.bars.forEach((b?, i?) => { sum += b.volume || 0; if (i >= n) sum -= this.bars[i - n].volume || 0; if (i >= n - 1) out.push({time:b.time, value:sum / n}); }); return out; }
  setAll(){
    this.refLinesSoon();
    this.transform();
    this.series.setData(this.bars.map((b?, i?) => this.seriesPoint(b, i)));
    if (this.vol) this.vol.setData(this.bars.map((b?, i?) => this.volPoint(b, i)));
    if (this.volMa) this.volMa.setData(this.volMaData());
    if (this.slot.style === "baseline"){ const cl = this.bars.slice(-150).map((b?) => b.close); this.series.applyOptions({baseValue:{type:"price", price:(Math.max(...cl) + Math.min(...cl)) / 2}}); }
    this.setFuture();
    this.buildInds();
    this.syncLines();
    this.updLegend();
    if (this.rp) rpTime(this);
  }
  buildInds(){
    this.capturePsf();
    this.indSeries.forEach((x?) => x.series.forEach((s?) => this.chart.removeSeries(s)));
    this.indSeries = [];
    /* Pine: o mesmo indicador (mesmo código) continua montado e só roda de novo — o desenho anterior fica até o novo ficar pronto
       (antes, qualquer mudança de entrada, volta ao app ou complemento do histórico desmontava e recarregava do zero) */
    /* também ao ocultar/mostrar (fica montado, só some da tela) e quando a lista de indicadores é copiada para os outros gráficos
       (objetos novos com o mesmo código: casa pelo código e pela ordem) */
    const keep = new Map(), sigOf = (ind?, k?) => ind.type + "#" + k + "#" + ((ind.params && ind.params.src) || "");
    const pineK = (list?) => { const m = new Map(); let k = 0; (list || []).forEach((ind?) => { if (ind && ind.type === "pine") m.set(ind, sigOf(ind, k++)); }); return m; };
    (this.custom || []).forEach((c?) => { if (!this._rpHard && !c.dead && c.rerun && c.ind && c.ind.type === "pine" && c.srcKey === (c.ind.params && c.ind.params.src) && !c.err) keep.set(c.ind, c); });
    const bySig = new Map(), oldK = pineK(this._pineList); keep.forEach((c?, ind?) => { const sg = oldK.get(ind); if (sg) bySig.set(sg, ind); });
    const newK = pineK(this.slot.inds); this._pineList = (this.slot.inds || []).slice();
    newK.forEach((sg?, ind?) => { if (keep.has(ind)) return; const o = bySig.get(sg); if (o && keep.has(o) && !(this.slot.inds || []).includes(o)){ const c = keep.get(o); keep.delete(o); c.ind = ind; keep.set(ind, c); } });
    (this.custom || []).forEach((c?) => { if (keep.get(c.ind) === c) return; c.dead = true; c.series.forEach((s?) => { try { this.chart.removeSeries(s); } catch(e) {} }); if (c.cleanup) c.cleanup(); });
    this.custom = []; this.indLayer.fills = []; this.indLayer.segs = []; this.indLayer.tags = []; this.indLayer.update();
    /* painéis que continuam ocupados por um Pine mantido: os nativos abrem painéis novos depois deles (orderPanes põe na ordem) */
    let paneIdx = keep.size ? Math.max(1, this.chart.panes().length) : 1;
    (this.slot.inds || []).forEach((ind?) => {
      fixInd(ind);
      const T = IND_TYPES[ind.type]; if (!T || (ind.type === "pine" && window.TM_NO_PINE)) return;
      /* oculto pelo olho: os de painel separado continuam montados (o painel fica, só sem os dados); os do gráfico principal saem */
      const kc = T.custom ? keep.get(ind) : null;
      if (ind.hidden && !kc && !((ind.paneMode ? ind.paneMode === "new" : T.pane) || (ind.type === "pine" && ind.params && ind.params._ov === false))) return;
      if (T.custom){
        if (kc){ keep.delete(ind); this.custom.push(kc); kc.refresh ? kc.refresh() : kc.rerun(); return; }
        const ctx = {ind, series:[], layer:this.indLayer, dead:false, update:null, legend:null, cleanup:null};
        this.custom.push(ctx);
        CUSTOM[ind.type].build(this, ind, ctx).then(() => { if (!ctx.dead) this.updLegend(); }).catch((e?) => console.warn("indicador", ind.type, e));
        return;
      }
      const onPane = ind.paneMode ? ind.paneMode === "new" : !!T.pane;   /* "Mover para" (menu do indicador) troca painel próprio × gráfico principal */
      const outs = calcInd(ind, this.bars), pi = onPane ? paneIdx++ : 0, ss = [];
      outs.forEach((o?) => {
        const s = o.hist
          ? this.chart.addSeries(LC.HistogramSeries, {priceLineVisible:false, lastValueVisible:false}, pi)
          : this.chart.addSeries(LC.LineSeries, Object.assign({color:o.color, lineWidth:1, priceLineVisible:false, lastValueVisible:onPane || !!lookOf(this.i).indLabels, crosshairMarkerVisible:false, title:lookOf(this.i).indNames ? indTitle(ind) : ""}, onPane ? {} : this.ovOpts(ind)), pi);
        const dd = (ind.type === "rsi" || ind.type === "stochrsi") ? 2 : (this.dec || 2);
        s.applyOptions({priceFormat:{type:"custom", minMove:1 / 10 ** dd, formatter:(v?) => fmt(v, dd)}});
        s.setData(this.indData(o));
        if (o.levels) o.levels.forEach((lv?) => s.createPriceLine({price:lv, color:"#555b66", lineStyle:LC.LineStyle.Dashed, lineWidth:1, axisLabelVisible:false}));
        ss.push(s);
      });
      this.indSeries.push({ind, outs, series:ss});
    });
    /* sobrou (indicador removido): desmonta */
    keep.forEach((c?) => { c.dead = true; c.series.forEach((s?) => { try { this.chart.removeSeries(s); } catch(e) {} }); if (c.cleanup) c.cleanup(); });
    this.orderPanes(); this.layoutPanes();
    this.buildLegendRows(); applyIndVis(this);
  }
  indData(o?){
    return this.bars.map((b?, i?) => { const v = o.v[i]; if (!isFinite(v)) return {time:b.time};
      return o.hist ? {time:b.time, value:v, color:v >= 0 ? "rgba(38,166,154,.6)" : "rgba(239,83,80,.6)"} : {time:b.time, value:v}; });
  }
  /* barra nativa ao vivo → atualiza a base e recalcula a barra agregada atual */
  onBase(b?){
    const base = this.base; if (!base.length) return;
    const lb = base[base.length - 1];
    /* buraco no histórico (app suspenso/fechado, conexão caiu): busca de novo as barras que faltam */
    if (this.plan.nat !== "M" && b.t > lb.t + ivSec(this.plan.nat) * 1000 * 1.5){ this.resync(); return; }
    if (b.t === lb.t) base[base.length - 1] = b;
    else if (b.t > lb.t){ base.push(b);
      /* vela anterior fechou: alguns segundos depois confere as últimas com o histórico oficial (reconcile) */
      clearTimeout(this._vt); this._vt = setTimeout(() => { if (!this.dead && !document.hidden) this.resync(); }, 4000 + Math.random() * 6000); }
    else return;
    if (this.rp) return;   /* replay: a vela ao vivo fica guardada, sem aparecer */
    let agg = b;
    if (this.plan.factor > 1){
      const t = bucketOf(b.t, this.plan); agg = null;
      for (let k = base.length - 1; k >= 0 && bucketOf(base[k].t, this.plan) === t; k--){
        const x = base[k];
        agg = agg ? {t, o:x.o, h:Math.max(agg.h, x.h), l:Math.min(agg.l, x.l), c:agg.c, v:agg.v + x.v} : {t, o:x.o, h:x.h, l:x.l, c:x.c, v:x.v};
      }
    }
    this.onBar(agg);
  }
  onBar(b?){
    const raw = this.raw; if (!raw.length) return;
    const last = raw[raw.length - 1];
    let newBar = false;
    if (b.t === last.t) raw[raw.length - 1] = b;
    else if (b.t > last.t){ raw.push(b); newBar = true; }
    else return;
    /* a série de horários futuros já ocupa a posição da nova barra, então o gráfico não "anda" sozinho:
       guarda a distância até a última vela e reaplica depois (só se o usuário estiver vendo o tempo real) */
    const ts = this.chart.timeScale(), keep = newBar ? ts.scrollPosition() : null;
    if (this.slot.style === "ha" || newBar){ this.transform(); }
    else { this.bars[this.bars.length - 1] = {time:toT(b.t), open:b.o, high:b.h, low:b.l, close:b.c, volume:b.v}; }
    const lb = this.bars[this.bars.length - 1];
    this.series.update(this.seriesPoint(lb, this.bars.length - 1));
    if (this.vol) this.vol.update(this.volPoint(lb, this.bars.length - 1));
    if (this.volMa){ const d = this.volMaData(); if (d.length) this.volMa.update(d[d.length - 1]); }
    if (newBar){ this.setFuture(); if (keep != null && keep > -2) ts.scrollToPosition(keep, false); }
    this.indSeries.forEach((x?) => {
      const outs = calcInd(x.ind, this.bars); x.outs = outs;
      outs.forEach((o?, k?) => { const v = o.v[o.v.length - 1]; if (isFinite(v)) x.series[k].update(o.hist ? {time:lb.time, value:v, color:v >= 0 ? "rgba(38,166,154,.6)" : "rgba(239,83,80,.6)"} : {time:lb.time, value:v}); });
    });
    const now = Date.now();
    if (newBar || now - (this._cu || 0) > 500){ this._cu = now; (this.custom || []).forEach((c?) => { if (!c.dead && c.update){ try { c.update(); } catch(e) { console.warn(e); } } }); }
    if (this.hoverIdx == null) this.updLegend();
  }
  /* conversões tempo ⇄ posição (aceita pontos fora da faixa de dados) */
  step(){ return ivSec(this.slot.interval); }
  timeToLogical(t?){
    const T = this.times; if (!T || !T.length) return null;
    const n = T.length;
    if (t <= T[0]) return (t - T[0]) / this.step();
    if (t >= T[n - 1]) return n - 1 + (t - T[n - 1]) / this.step();
    let lo = 0, hi = n - 1; while (hi - lo > 1){ const m = (lo + hi) >> 1; T[m] <= t ? lo = m : hi = m; }
    return lo + (t - T[lo]) / (T[hi] - T[lo]);
  }
  logicalToTime(l?){
    const T = this.times, n = T.length; if (!n) return null;
    if (l <= 0) return T[0] + l * this.step();
    if (l >= n - 1) return T[n - 1] + (l - (n - 1)) * this.step();
    const i = Math.floor(l); return T[i] + (l - i) * (T[i + 1] - T[i]);
  }
  pt(p?){
    const l = this.timeToLogical(p.t); if (l == null) return null;
    const ts = this.chart.timeScale(), f = Math.floor(l), x0 = ts.logicalToCoordinate(f), x1 = l === f || x0 == null ? null : ts.logicalToCoordinate(f + 1);
    const x = x0 == null ? null : x1 == null ? x0 : x0 + (x1 - x0) * (l - f), y = this.series.priceToCoordinate(p.p);   // índice fracionário: interpola (o LWC só converte inteiros)
    return x == null || y == null ? null : {x, y};
  }
  /* snap: grudar no candle (ímã). Padrão: com uma ferramenta de desenho escolhida; true também vale ao arrastar as pontas de um
     desenho e na régua. Ctrl inverte o ímã enquanto estiver apertado */
  fromXY(x?, y?, snap?){
    const l = this.chart.timeScale().coordinateToLogical(x), p = this.series.coordinateToPrice(y);
    if (l == null || p == null) return null;
    let t = this.logicalToTime(l);
    let pp = p;
    this.snapMk = null;
    /* ímã como no TradingView: fraco = gruda só perto de abertura/máxima/mínima/fechamento; forte = sempre no valor mais próximo
       do candle; "Encaixe nos indicadores" soma os valores das linhas dos indicadores do painel principal naquele candle */
    const wantSnap = snap === true || (snap !== false && tool !== "cursor" && tool !== "zoomin" && !(TD[tool] && TD[tool].free));
    if (wantSnap && magnetOn()){ const i = Math.round(l), b = this.bars[i];
      if (b){ let best = null, bd = 1e9; const strong = store.magnetMode === "strong";
        const tryV = (v?, ser?) => { if (v == null || !isFinite(v)) return; const yy = (ser || this.series).priceToCoordinate(v); if (yy == null) return; const d = Math.abs(yy - y);
          if (d < bd){ bd = d; best = ser && ser !== this.series ? this.series.coordinateToPrice(yy) : v; } };
        [b.open, b.high, b.low, b.close].forEach((v?) => tryV(v));
        if (store.magnetInd){ try { const P0 = this.chart.panes()[0], L = P0 && P0.getSeries ? P0.getSeries() : [];
          L.forEach((se?) => { if (se === this.series || typeof se.dataByIndex !== "function") return; const o = se.options ? se.options() : {}; if (o.visible === false || (o.priceScaleId || "right") !== (this.series.options().priceScaleId || "right") || (se.seriesType && se.seriesType() === "Histogram")) return;
            const dp = se.dataByIndex(i); if (!dp || dp.time !== b.time) return; tryV(dp.value != null ? dp.value : dp.close, se); }); } catch(e) {} }
        const xb = this.chart.timeScale().logicalToCoordinate(i);
        if (best != null && (strong || (bd <= 28 && (xb == null || Math.abs(xb - x) <= Math.max(14, this.chart.timeScale().options().barSpacing))))){ t = b.time; pp = best; this.snapMk = {t, p:pp}; } } }
    return {t, p:pp};
  }
  mainPaneHeight(){ const p = this.chart.panes()[0]; return p ? p.getHeight() : this.body.clientHeight; }
  syncLines(){
    this.lines.forEach((l?) => this.series.removePriceLine(l)); this.lines = [];
    if (!drawHidden) drawsOf(this.slot.symbol).filter((d?) => d.type === "hline").forEach((d?) => {
      const w = Math.round(+d.width || 1), st = d.dash === "dashed" ? LC.LineStyle.Dashed : d.dash === "dotted" ? LC.LineStyle.Dotted : LC.LineStyle.Solid;
      this.lines.push(this.series.createPriceLine({price:d.p1.p, color:d.color || "#2962ff", lineWidth:selDraw && selDraw.id === d.id ? w + 1 : w, lineStyle:st, axisLabelVisible:d.axis !== false}));
    });
    /* 0.51.0 (aba Alertas): liga/desliga, cor e "só alertas ativos" (os pausados ficam mais apagados) */
    const lkA = lookOf(this.i);
    if (!posHidden && !this.rp && lkA.alertLines !== false) store.alerts.filter((a?) => a.symbol === this.slot.symbol && (a.active || lkA.alertOnly === false) && isFinite(a.price)).forEach((a?) => {
      const c = lkA.alertColor || "#ff9800";
      this.lines.push(this.series.createPriceLine({price:a.price, color:a.active ? c : alpha(c, .4), lineWidth:selAlert === a ? 2 : 1, lineStyle:LC.LineStyle.Dashed, axisLabelVisible:false, title:""}));
    });
    /* 0.45.0: posição, liquidação, TP/SL e ordens abertas da corretora conectada */
    if (window.tmTrade && !posHidden && !this.rp) window.tmTrade.lines(this.slot.symbol, lookOf(this.i)).forEach((l?) => this.lines.push(this.series.createPriceLine({price:l.price, color:l.color, lineWidth:l.width || 1, lineStyle:l.style || 0, axisLabelVisible:true, title:(typeof streamOn === "function" && streamOn()) ? "" : (l.title || "")})));
  }
  /* linha de alerta sob o ponto (para tocar, arrastar e abrir as opções) */
  hitAlert(x?, y?){
    if (posHidden || this.rp) return null; const tol = this._touch ? 16 : 6;
    for (const a of store.alerts){ if (a.symbol !== this.slot.symbol || !a.active) continue; const yy = this.series.priceToCoordinate(a.price); if (yy != null && Math.abs(yy - y) < tol) return a; }
    return null;
  }
  hit(x?, y?){
    if (drawHidden || store.drawLock) return null;
    const list = drawsOf(this.slot.symbol), W = this.body.clientWidth, K = this._touch ? 2.4 : 1;   // no toque a área de acerto é maior
    for (let k = list.length - 1; k >= 0; k--){
      const d = list[k];
      if (posHidden && (d.type === "long" || d.type === "short")) continue;
      if (TD[d.type]){ const part = hitTD(this, d, x, y, K, W); if (part) return {d, part}; continue; }
      const a = this.pt(d.p1), b = d.p2 ? this.pt(d.p2) : null;
      if (d.type === "hline"){ const yy = this.series.priceToCoordinate(d.p1.p); if (yy != null && Math.abs(yy - y) < 6 * K) return {d, part:"all"}; continue; }
      if (!a) continue;
      if (d.type === "vline"){ if (Math.abs(a.x - x) < 6 * K) return {d, part:"all"}; continue; }
      if (!b) continue;
      if (Math.hypot(a.x - x, a.y - y) < 7 * K) return {d, part:"p1"};
      if (Math.hypot(b.x - x, b.y - y) < 7 * K) return {d, part:"p2"};
      if (d.type === "trend" && distSeg(x, y, a.x, a.y, b.x, b.y) < 6 * K) return {d, part:"all"};
      if (d.type === "ray"){ let ex = b.x, ey = b.y; if (b.x !== a.x){ const kk = (b.y - a.y) / (b.x - a.x); ex = b.x > a.x ? W : 0; ey = a.y + kk * (ex - a.x); } if (distSeg(x, y, a.x, a.y, ex, ey) < 6 * K) return {d, part:"all"}; }
      if (d.type === "rect" || d.type === "fib"){
        const x1 = Math.min(a.x, b.x), x2 = d.type === "fib" ? W : Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
        if (x >= x1 - 4 * K && x <= x2 + 4 * K && y >= y1 - 4 * K && y <= y2 + 4 * K) return {d, part:"all"};
      }
    }
    return null;
  }
  bindMouse(){
    /* o elemento do gráfico é reaproveitado quando o gráfico é remontado: os ouvintes são removidos no destroy() */
    this._ac = new AbortController(); const signal = this._ac.signal;
    const on = (type?, fn?, opt?) => this.body.addEventListener(type, fn, typeof opt === "object" ? {...opt, signal} : {capture:!!opt, signal});
    const el = this.body;
    const pos = (e?) => { const r = el.getBoundingClientRect(); return {x:e.clientX - r.left, y:e.clientY - r.top}; };
    const lockChart = (on?) => this.chart.applyOptions({handleScroll:{mouseWheel:false, pressedMouseMove:!on, horzTouchDrag:!on, vertTouchDrag:!on && !!window.VERT_TOUCH}, handleScale:{mouseWheel:false, pinch:!on, axisPressedMouseMove:!on, axisDoubleClickReset:!on}});
    this.lockChart = lockChart;
    /* roda do mouse como no TradingView:
       roda = zoom ancorado à direita · Ctrl+roda = zoom no ponto do cursor · Shift+roda = avança/retrocede
       roda sobre a escala de preço = estica/encolhe a escala */
    on("wheel", (e?) => {
      if (!this.bars.length) return;
      e.preventDefault();
      const {x, y} = pos(e), ts = this.chart.timeScale(), W = el.clientWidth, psw = this.chart.priceScale(this.sc).width();
      const onScale = this.sc === "right" ? x > W - psw : x < psw;
      const dy = e.deltaY || 0, dx = e.deltaX || 0;
      if (onScale && !e.shiftKey){
        const ps = this.chart.priceScale(this.sc), r = ps.getVisibleRange(); if (!r) return;
        const f = dy > 0 ? 1.08 : 1 / 1.08, c = (r.from + r.to) / 2;
        ps.setAutoScale(false); ps.setVisibleRange({from:c - (c - r.from) * f, to:c + (r.to - c) * f});
        return;
      }
      if (e.shiftKey || Math.abs(dx) > Math.abs(dy)){
        /* Shift + roda vertical: como já era. Roda lateral do mouse (deltaX nativo): sentido invertido — inclinar para a direita leva para as velas mais novas */
        const d = e.shiftKey ? (Math.abs(dx) > Math.abs(dy) ? dx : dy) : -dx, bs = ts.options().barSpacing;
        ts.scrollToPosition(ts.scrollPosition() - d / bs * 0.6, false);
        return;
      }
      const bs = ts.options().barSpacing, nb = Math.max(0.5, Math.min(60, bs * (dy > 0 ? 1 / 1.12 : 1.12)));
      if (e.ctrlKey){   // mantém fixo o ponto sob o cursor
        const px = (this.sc === "left" ? x - psw : x), Wp = ts.width(), ro = ts.scrollPosition();
        ts.applyOptions({barSpacing:nb});
        ts.scrollToPosition(ro - (Wp - px) / bs + (Wp - px) / nb, false);
      } else ts.applyOptions({barSpacing:nb});
    }, {passive:false});
    /* linha horizontal da mira só no gráfico onde está o mouse */
    on("mouseenter", () => { this.hover = true; });   // linha horizontal e rótulo da mira são desenhados pelo Countdown (na altura exata do cursor)   // o rótulo da mira na escala é desenhado pelo Countdown (largura toda)
    on("mousemove", (e?) => { if (e.target.closest(".pplus")) return; this._forceY = null; if (this.overAxis(e)) this.updPlus(null); });   // cursor na escala de preço: sem "+"
    on("mouseleave", () => {
      if (this.demoCur){ this.demoCur = null; this.layer.update(); }
      this.hover = false; this._forceY = null; this.updPlus(null);
      this.hoverIdx = null; this.updLegend();
      if (P.sync.crosshair) panes.forEach((o?) => { if (o && o !== this && !o.hover){ o.chart.clearCrosshairPosition(); o.hoverIdx = null; o.updLegend(); } });
    });
    on("pointerdown", (e?) => {
      if (e.button !== 0) return;
      if (e.target.closest && e.target.closest(".objbar,.pplus,.ptonow")) return;   // botões sobre o gráfico
      this._touch = e.pointerType === "touch"; this._touchUI = this._touch;
      select(this.i);
      const {x, y} = pos(e);
      if (y > this.mainPaneHeight()) return;
      /* régua: Shift + clique começa, o próximo clique termina; mais um clique apaga */
      if (this.meas && this.meas.done && !e.shiftKey){ this.meas = null; this.layer.update(); }
      else if ((e.shiftKey && tool === "cursor") || (this.meas && !this.meas.done)){
        e.stopPropagation(); e.preventDefault();
        const p = this.fromXY(x, y, true); if (!p) return;
        if (!this.meas || this.meas.done){ this.meas = {p1:p, p2:{...p}, done:false}; lockChart(true); }
        else { this.meas.p2 = p; this.meas.done = true; lockChart(false); }
        this.layer.update(); return;
      }
      /* Zoom (agrupado com a régua, como no TradingView): arrastar marca o trecho de tempo; ao soltar o gráfico mostra só ele.
         "Desfazer zoom" volta ao enquadramento anterior */
      if (tool === "zoomin"){
        e.stopPropagation(); e.preventDefault(); lockChart(true);
        this.zoomSel = {x0:x, x1:x}; this.layer.update();
        const mv = (ev?) => { this.zoomSel.x1 = pos(ev).x; this.layer.update(); };
        const upZ = () => { window.removeEventListener("pointermove", mv, true); window.removeEventListener("pointerup", upZ, true); window.removeEventListener("pointercancel", upZ, true);
          lockChart(false); const z = this.zoomSel; this.zoomSel = null; this.layer.update();
          if (z && Math.abs(z.x1 - z.x0) > 6) zoomTo(this, Math.min(z.x0, z.x1), Math.max(z.x0, z.x1));
          if (!toolLock) setTool("cursor"); };
        window.addEventListener("pointermove", mv, true); window.addEventListener("pointerup", upZ, true); window.addEventListener("pointercancel", upZ, true);
        return;
      }
      if (tool !== "cursor"){
        e.stopPropagation(); e.preventDefault();
        const def = TD[tool];
        if (def && def.free){ startFree(this, e, pos); return; }
        const p = this.fromXY(x, y); if (!p) return;
        if (def && (def.multi || def.pts)) addPtsPoint(this, p, e.pointerType === "touch"); else this.addPoint(p);
        return;
      }
      /* borracha: clicar ou arrastar por cima apaga; demonstração: arrastar deixa um rastro que some */
      if (cursorMode === "c_eraser" || cursorMode === "c_demo"){
        const er = cursorMode === "c_eraser";
        if (er && !this.hit(x, y)) return;   // sem desenho embaixo: o gráfico continua arrastável
        e.stopPropagation(); e.preventDefault(); lockChart(true); this._erTold = false;
        if (er) eraseAt(this, x, y); else demoPush(this, x, y);
        const mv = (ev?) => { const q = pos(ev); if (er) eraseAt(this, q.x, q.y); else demoPush(this, q.x, q.y); };
        const upE = () => { window.removeEventListener("pointermove", mv, true); window.removeEventListener("pointerup", upE, true); window.removeEventListener("pointercancel", upE, true); lockChart(false); };
        window.addEventListener("pointermove", mv, true); window.addEventListener("pointerup", upE, true); window.addEventListener("pointercancel", upE, true);
        return;
      }
      /* desenhos e linhas de alerta:
         mouse = clicar e arrastar move (pontas ajustam), dois cliques = configurações, botão direito = opções;
         toque = um toque seleciona (pontas para ajustar + barra com excluir), dois toques = configurações,
                 segurar e arrastar = mover, segurar parado = bandeja de opções */
      const h = this.hit(x, y), al = h ? null : this.hitAlert(x, y);
      if (!h && !al){ if (selDraw || selAlert){ selDraw = null; selAlert = null; refreshDrawings(this.slot.symbol); objBar(null); } return; }
      e.stopPropagation(); e.preventDefault();
      const touch = e.pointerType === "touch", obj = h ? h.d : al, sym = this.slot.symbol;
      if (h){ selDraw = h.d; selAlert = null; } else { selAlert = al; selDraw = null; }
      lockChart(true); el.classList.add("grabbing"); this._objTouch = true;
      const start = this.fromXY(x, y), o1 = h && h.d.p1 ? {...h.d.p1} : null, o2 = h && h.d.p2 ? {...h.d.p2} : null, o3 = h && h.d.p3 ? {...h.d.p3} : null, oPrice = al ? al.price : 0;
      const oPts = h && h.d.pts ? h.d.pts.map((q?) => ({...q})) : null, before = h ? snap(sym) : null; let pushed = false;
      const sx = e.clientX, sy = e.clientY;
      let moved = !touch, longDone = false;
      const longT = touch ? setTimeout(() => { if (moved) return; longDone = true; tick(); objMenu(this, obj); }, 520) : 0;
      const move = (ev?) => {
        if (longDone) return;
        if (!moved){ if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return; moved = true; clearTimeout(longT); }
        if (h && h.d.locked) return;
        /* ponta do desenho (p1/p2/p3, ponto de caminho, alça própria) gruda com o ímã; mover o desenho inteiro não */
        const q = pos(ev), anchor = !!h && h.part !== "all" && !(oPts && !/^q\d+$/.test(h.part)), p = this.fromXY(q.x, q.y, anchor); if (!p || !start) return;
        if (h && !pushed){ pushed = true; histPush(sym, before); }
        if (al){ al.price = +p.p.toFixed(this.dec || 2); this.syncLines(); return; }
        const tdef = TD[h.d.type];
        if (tdef && tdef.drag && h.part !== "all") tdef.drag(this, h.d, h.part, p, {start, o1, o2, o3});
        else if (oPts){ const k = /^q\d+$/.test(h.part) ? +h.part.slice(1) : -1;
          if (k >= 0) h.d.pts[k] = p; else { const dt = p.t - start.t, dp = p.p - start.p; h.d.pts = oPts.map((o?) => ({t:o.t + dt, p:o.p + dp})); } }
        else if (h.part === "p1") h.d.p1 = p;
        else if (h.part === "p2") h.d.p2 = p;
        else if (h.part === "p3") h.d.p3 = p;
        else { const dt = p.t - start.t, dp = p.p - start.p; h.d.p1 = {t:o1.t + dt, p:o1.p + dp}; if (o2) h.d.p2 = {t:o2.t + dt, p:o2.p + dp}; if (o3) h.d.p3 = {t:o3.t + dt, p:o3.p + dp}; }
        if (tdef){ dragTD(h.d, h.part); if (tdef.norm) tdef.norm(this, h.d); }
        if (h.d.type === "hline") this.syncLines();
        refreshDrawings(sym);
      };
      const up = () => {
        window.removeEventListener("pointermove", move, true); window.removeEventListener("pointerup", up, true); window.removeEventListener("pointercancel", up, true);
        clearTimeout(longT); lockChart(false); el.classList.remove("grabbing"); this._objTouch = false; this.snapMk = null; this.layer.update();
        if (al && al.price !== oPrice){ save(); renderAlerts(); }
        if (touch && !moved && !longDone){
          const now = Date.now();
          if (this._lastTap && this._lastTap.obj === obj && now - this._lastTap.t < 380){ this._lastTap = null; objCfg(this, obj); }
          else { this._lastTap = {obj, t:now}; objBar(this, obj); }
        } else if (touch && moved) objBar(this, obj);
        else if (!touch) objBar(this, obj);
        save(); refreshDrawings(sym);
      };
      window.addEventListener("pointermove", move, true); window.addEventListener("pointerup", up, true); window.addEventListener("pointercancel", up, true);
      refreshDrawings(sym);
    }, true);
    /* dois cliques num desenho ou alerta = configurações */
    on("dblclick", (e?) => {
      if (tool !== "cursor" || Date.now() - (this._committedAt || 0) < 500) return;   // o duplo clique que terminou um caminho não abre as configurações
      const {x, y} = pos(e), h = this.hit(x, y), al = h ? null : this.hitAlert(x, y);
      if (h || al){ e.stopPropagation(); e.preventDefault(); objCfg(this, h ? h.d : al); }
    }, true);
    on("pointermove", (e?) => {
      const {x, y} = pos(e);
      if (this.meas && !this.meas.done){ const p = this.fromXY(x, y, true); if (p){ this.meas.p2 = p; this.layer.update(); } return; }
      if (cursorMode === "c_demo" && tool === "cursor"){ this.demoCur = {x, y}; this.layer.update(); }
      /* com uma ferramenta de desenho e o ímã valendo, mostra onde o ponto vai grudar */
      if (!this.temp && tool !== "cursor" && tool !== "zoomin"){ const had = !!this.snapMk; this.fromXY(x, y); if (had || this.snapMk) this.layer.update(); }
      if (this.temp){ if (this.temp.pts && TD[this.temp.type] && TD[this.temp.type].free) return;
        const p = this.fromXY(x, y); if (p){ if (this.temp.pts) this.temp.pts[this.temp.pts.length - 1] = p; else this.temp[this.temp.p3 ? "p3" : "p2"] = p; const tdf = TD[this.temp.type]; if (tdf && tdf.norm && tdf.normLive) tdf.norm(this, this.temp); this.layer.update(); } return; }
      if (tool === "cursor"){ const h = this.hit(x, y); el.classList.toggle("hovering", !!h); const hid = h && h.d ? h.d.id : null; if (hid !== this._hovId){ this._hovId = hid; this.layer.update(); } }   // passar o mouse mostra as informações (estatísticas, long/short) como se estivesse selecionado
    });
    on("pointerleave", () => { if (this._hovId || this.snapMk){ this._hovId = null; this.snapMk = null; this.layer.update(); } });
    on("contextmenu", (e?) => {
      e.preventDefault(); select(this.i);
      if (this.temp){ if (this.temp.pts && TD[this.temp.type] && TD[this.temp.type].multi && !TD[this.temp.type].free && finishPts(this)) return;   // caminho, polilinha, Ghost feed: o botão direito conclui (último ponto)
        this.temp = null; lockChart(false); this.layer.update(); return; }
      const {x, y} = pos(e);
      const psw = this.chart.priceScale(this.sc).width(), W = el.clientWidth;
      if (this.sc === "right" ? x > W - psw : x < psw){ openScaleCtx(e.clientX, e.clientY, this); return; }
      const price = this.series.coordinateToPrice(y), h = this.hit(x, y), al = h ? null : this.hitAlert(x, y);
      if (al){ menu(e.clientX, e.clientY, alertItems(this, al)); return; }
      { const lg = this.chart.timeScale().coordinateToLogical(x), k = lg == null ? -1 : Math.round(lg); this._ctxTime = k >= 0 && k < this.bars.length ? this.bars[k].time : null; }
      openCtx(e.clientX, e.clientY, this, price, h && h.d);
    });
  }
  /* um clique/toque da ferramenta ativa: 1 ponto cria na hora; 2 ou 3 pontos usam o desenho temporário */
  addPoint(p?){
    const def = TD[tool], n = def ? def.n : (tool === "hline" || tool === "vline" ? 1 : 2);
    const col = def ? def.color : tool === "hline" ? "#2962ff" : tool === "vline" ? "#2962ff" : tool === "rect" ? "#9c27b0" : tool === "fib" ? "#787b86" : "#2962ff";
    if (!this.temp){
      if (n === 1){ const d = def && def.create ? def.create(this, p) : {id:uid(), type:tool, p1:p}; d.color = d.color || col; this.commit(d); return; }
      this.temp = styleDefaults({id:"tmp", type:tool, p1:p, p2:{...p}, color:col}); this.lockChart(true); this.layer.update(); return;
    }
    if (n === 3 && !this.temp.p3){ this.temp.p2 = p; this.temp.p3 = {...p}; this.layer.update(); return; }
    this.temp[n === 3 ? "p3" : "p2"] = p;
    const d = {...this.temp, id:uid()}; this.temp = null; this.lockChart(false); if (def && def.norm) def.norm(this, d); this.commit(d);
  }
  commit(d?){
    this._committedAt = Date.now(); histPush(this.slot.symbol);
    const al = TD[d.type] && TD[d.type].asType ? TD[d.type] : null; if (al) d.type = al.asType;   // atalhos (Schiff, interno…) criam o "Pitchfork" com o estilo escolhido
    styleDefaults(d); if (al) d.variant = al.variant; else if (TD[d.type] && TD[d.type].variant) d.variant = TD[d.type].variant;
    drawsOf(this.slot.symbol).push(d); selDraw = d; save();
    refreshDrawings(this.slot.symbol);
    /* "Continue desenhando" mantém a ferramenta; pincel e marca-texto continuam ativos sempre (como no TradingView) */
    const keep = toolLock || (TD[d.type] && TD[d.type].free);
    if (!keep) setTool("cursor");
    if (keep){ selDraw = null; refreshDrawings(this.slot.symbol); } else objBar(this, d);   // barra de atalhos já aparece ao concluir o desenho
    if (TD[d.type] && TD[d.type].after) TD[d.type].after(this, d);
  }
  barIndexAt(t?){ const T = this.times; if (!T || !T.length || t < T[0]) return -1; let lo = 0, hi = T.length - 1; while (lo < hi){ const m = (lo + hi + 1) >> 1; T[m] <= t ? lo = m : hi = m - 1; } return lo; }
  /* maior horário da escala (barras + futuro) que não passa de t */
  alignTime(t?){ const S = this.scale; if (!S.length || t < S[0]) return null; let lo = 0, hi = S.length - 1; if (t >= S[hi]) return S[hi]; while (lo < hi){ const m = (lo + hi + 1) >> 1; S[m] <= t ? lo = m : hi = m - 1; } return S[lo]; }
  /* "+" colado na escala, com a mesma altura e cor do rótulo da mira; o rótulo (largura toda da escala) é desenhado pelo Countdown */
  updToNow(r?){
    const b = this.toNow; if (!b) return; r = r || this.chart.timeScale().getVisibleLogicalRange();
    const last = (this.bars ? this.bars.length : 0) - 1, on = !!r && last > 0 && r.to < last - 0.5;
    b.classList.toggle("on", on);
    if (on){ const psw = this.chart.priceScale(this.sc).width(), tsH = this.chart.timeScale().height(); b.style.right = (this.sc === "right" ? psw + 8 : 8) + "px"; b.style.bottom = (tsH + 8) + "px"; }
  }
  overAxis(e?){ const r = this.body.getBoundingClientRect(), x = e.clientX - r.left, psw = this.chart.priceScale(this.sc).width();
    return this.sc === "right" ? x >= r.width - psw : x <= psw; }
  /* "Fixar razão preço por barra": preço por barra = faixa de preço visível × espaço da barra ÷ altura */
  priceRatio(){
    try { const r = this.chart.priceScale(this.sc).getVisibleRange(), h = this.mainPaneHeight(), bs = this.chart.timeScale().options().barSpacing;
      return r && h ? (r.to - r.from) * bs / h : null; } catch(e){ return null; }
  }
  keepRatio(){
    const lk = lookOf(this.i); if (!lk.lockRatio || !lk.ratio || this._kr) return;
    try { const ps = this.chart.priceScale(this.sc), r = ps.getVisibleRange(), h = this.mainPaneHeight(), bs = this.chart.timeScale().options().barSpacing; if (!r || !h) return;
      const span = lk.ratio * h / bs, c = (r.from + r.to) / 2; this._kr = true; ps.setVisibleRange({from:c - span / 2, to:c + span / 2}); this._kr = false; } catch(e){ this._kr = false; }
  }
  updPlus(y?){
    const b = this.plus; if (!b) return;
    if (y != null && this._forceY != null) y = this._forceY;   // mira movida pelo app (dedo / cursor sobre o "+"): vale a altura informada
    const ny = y == null || !this.src || y > this.mainPaneHeight() - 4 || lookOf(this.i).plusBtn === false ? null : y;
    if (ny == null && b.matches(":hover")) return;   // cursor sobre o "+": mira e rótulo continuam (o próprio botão move a mira)
    if (ny !== this._crossY){ this._crossY = ny; if (this.cd && this.cd._req) this.cd._req(); }
    if (ny == null){ b.classList.remove("on"); return; }
    const psw = this.chart.priceScale(this.sc).width(), W = this.body.clientWidth, fs = +this.chart.options().layout.fontSize || 12, lh = Math.round(fs * (1 + 5 / 12)) + 2;
    const bw = lh - 3; b.style.width = bw + "px"; b.style.height = lh + "px";
    b.style.top = Math.round(ny - lh / 2) + "px"; b.style.left = (this.sc === "right" ? W - psw - bw - 2 : psw + 1) + "px";
    b.dataset.price = this.series.coordinateToPrice(ny); b.classList.add("on");
  }
  onCross(p?){
    let t = null;
    if (p && p.point){ t = p.time != null ? p.time : (p.logical != null ? this.logicalToTime(p.logical) : null); if (t != null && !syncing) this._crossT = t; }
    if (!syncing && this.hover) this.updPlus(p && p.point ? p.point.y : null);
    if (syncing || !this.hover) return;      // eventos de mira programática (ou de atualização ao vivo) não são retransmitidos
    this.hoverIdx = t != null ? this.barIndexAt(t) : null;
    this.updLegend();
    if (!P.sync.crosshair) return;
    syncing = true;
    panes.forEach((o?) => {
      if (!o || o === this || o.hover || !o.bars.length) return;
      const at = t != null ? o.alignTime(t) : null;
      if (at == null){ o.chart.clearCrosshairPosition(); o.hoverIdx = null; o.updLegend(); return; }
      const idx = o.barIndexAt(at), b = o.bars[Math.max(0, idx)];
      o.chart.setCrosshairPosition(b.close, at, o.series);
      o.hoverIdx = idx; o.updLegend();
    });
    syncing = false;
  }
  onRange(r?){
    if (syncing || !P.sync.time || !r || P.selected !== this.i) return;
    syncing = true;
    /* o intervalo por horário termina na última vela: quando este gráfico mostra o espaço vazio à direita (vela atual), os outros
       precisam dele também — senão ficam com as velas coladas na escala de preço */
    let pad = 0; try { const lr = this.chart.timeScale().getVisibleLogicalRange(); if (lr) pad = lr.to - (this.bars.length - 1); } catch(e) {}
    panes.forEach((o?) => { if (o && o !== this && o.bars.length){ try { const ts = o.chart.timeScale(); ts.setVisibleRange(r);
      if (pad > 0.5){ const tl = ts.getVisibleLogicalRange(), k = ivSec(this.slot.interval) / ivSec(o.slot.interval); if (tl) ts.setVisibleLogicalRange({from:tl.from, to:o.bars.length - 1 + pad * k}); } } catch(e) {} } });
    syncing = false;
  }
  /* legenda dos indicadores dentro do gráfico: nome + valores + botões (ocultar, configurar, código, remover, mais).
     Indicadores em painel separado têm a linha de status no próprio painel, com os botões do painel à direita
     (mover para cima/baixo, remover, recolher, maximizar), como no TradingView. */
  buildLegendRows(){
    const L = this.legend, lk = lookOf(this.i), inds = this.slot.inds || [];
    L.innerHTML = ""; this.legRows = []; this._legN = lk.legendInd ? inds.length : 0;
    (this.pLegs || []).forEach((x?) => { x.el.remove(); x.ctl.remove(); }); this.pLegs = [];
    if (!lk.legendInd || !inds.length) return;
    const col = !!this.slot.legCol, PI = new Map<any, any>(inds.map((ind?) => [ind, this.indPane(ind)])), main = inds.filter((ind?) => !(PI.get(ind) > 0));
    inds.forEach((ind?) => { const pi = PI.get(ind);
      if (pi > 0) this.paneLeg(pi).appendChild(this.legRow(ind));
      else if (!col) L.appendChild(this.legRow(ind)); });
    if (main.length){
      const tog = document.createElement("button"); tog.className = "ltog";
      tog.innerHTML = (col ? ph("caret-down") : ph("caret-up")) + (col ? "<span>" + main.length + "</span>" : ""); tog.title = col ? "Mostrar indicadores" : "Recolher indicadores"; tog.setAttribute("aria-label", tog.title);
      tog.addEventListener("click", (e?) => { e.stopPropagation(); this.slot.legCol = !col; save(); this.buildLegendRows(); this.updLegend(); });
      L.appendChild(tog);
    }
    this.placePaneLegs();
  }
  legRow(ind?){
    const row = document.createElement("div"); row.className = "ind" + (ind.hidden ? " off" : "");
    const lk0 = lookOf(this.i), T0 = IND_TYPES[ind.type];
    const nm = document.createElement("span"); nm.className = "nm2"; nm.textContent = lk0.legendInputs || !T0 || T0.custom ? indTitle(ind) : t(T0.name);
    /* Pine: "Entradas na linha de status" (Estilo do indicador; senão a opção do gráfico) mostra os valores das entradas no título */
    if (ind.type === "pine" && ind.params){ const st = ind.params.style, on = st && st.statusInputs != null ? !!st.statusInputs : !!lk0.legendInputs; if (on && ind.params._inTxt) nm.textContent = indTitle(ind) + " " + ind.params._inTxt; }
    const vals = document.createElement("span"); vals.className = "vals";
    const ib = document.createElement("span"); ib.className = "ib";
    const hasSrc = ind.type === "pine" && !window.TM_NO_PINE && typeof fxShowSource === "function";
    [["hide", ind.hidden ? "Mostrar" : "Ocultar", ph(ind.hidden ? "eye-slash" : "eye")],
     ["cfg", "Configurações", ph("gear")]].concat(hasSrc ? [["src", "Código-fonte", ph("brackets-curly")]] : [], [
     ["del", "Remover", ph("trash")],
     ["more", "Mais", ph("dots-three")]]).forEach(([a, tt, svg]) => {
      const b = document.createElement("button"); b.dataset.a = a; b.title = t(tt); b.setAttribute("aria-label", b.title); b.innerHTML = svg; ib.appendChild(b);
    });
    ib.addEventListener("click", (e?) => {
      const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); select(this.i);
      if (b.dataset.a === "hide"){ ind.hidden = !ind.hidden; applyInds(true); }
      else if (b.dataset.a === "cfg") openIndCfg(ind, true);
      else if (b.dataset.a === "src") fxShowSource(ind);
      else if (b.dataset.a === "del"){ const l = P.slots[this.i].inds, x = l.indexOf(ind); if (x >= 0) l.splice(x, 1); applyInds(true); }
      else if (b.dataset.a === "more"){ const r = b.getBoundingClientRect(); this.indMenu(ind, r.left, r.bottom + 4); }
    });
    row.addEventListener("contextmenu", (e?) => { e.preventDefault(); e.stopPropagation(); select(this.i); this.indMenu(ind, e.clientX, e.clientY); });
    nm.addEventListener("dblclick", (e?) => { e.stopPropagation(); select(this.i); openIndCfg(ind, true); });
    /* marcas como no TradingView: relógio quando o script tem alerta ativo; "{ }" quando o código está aberto no editor Pine */
    const mk = document.createElement("span"); mk.className = "lmk"; row.append(nm, mk, ib, vals); legMarks(mk, ind);
    this.legRows.push({ind, vals, mk});
    return row;
  }
  /* painel (do gráfico) em que o indicador está desenhado: 0 = principal */
  indPane(ind?){
    let s = null; const bi = (this.indSeries || []).find((x?) => x.ind === ind); if (bi) s = bi.series[0];
    else { const c = (this.custom || []).find((c?) => c.ind === ind && !c.dead); if (c) s = c.hostSer || (c.series || [])[0]; }
    if (!s || !s.getPane) return 0; try { return s.getPane().paneIndex(); } catch(e) { return 0; }
  }
  indsInPane(pi?){ return (this.slot.inds || []).filter((ind?) => this.indPane(ind) === pi); }
  paneLeg(pi?){
    let x = (this.pLegs || []).find((p?) => p.pi === pi); if (x) return x.box;
    const el = document.createElement("div"); el.className = "pleg";
    const box = document.createElement("div"); box.className = "legend"; el.appendChild(box);
    const ctl = document.createElement("div"); ctl.className = "pctl"; const n = this.chart.panes().length, inds = this.indsInPane(pi), colp = inds.some((ind?) => ind.pcol), mx = this._maxPi === pi;
    [pi > 1 ? ["up", "Mover o painel para cima", ph("arrow-up")] : null,
     pi < n - 1 ? ["down", "Mover o painel para baixo", ph("arrow-down")] : null,
     ["del", "Remover o painel", ph("trash")],
     ["col", colp ? "Expandir o painel" : "Recolher o painel", ph("arrows-in-line-vertical")],
     ["max", mx ? "Restaurar o painel" : "Maximizar o painel", ph(mx ? "corners-in" : "frame-corners")]].filter(Boolean).forEach(([a, tt, svg]) => {
      const b = document.createElement("button"); b.dataset.a = a; b.title = t(tt); b.setAttribute("aria-label", b.title); b.innerHTML = svg; if ((a === "col" && colp) || (a === "max" && mx)) b.classList.add("on"); ctl.appendChild(b); });
    ctl.addEventListener("click", (e?) => { const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); select(this.i); this.paneAct(pi, b.dataset.a); });
    ctl.addEventListener("pointerdown", (e?) => e.stopPropagation());
    this.body.append(el, ctl);
    this.pLegs.push({pi, el, box, ctl}); return box;
  }
  paneAct(pi?, a?){
    const L = this.slot.inds, here = this.indsInPane(pi);
    if (a === "up" || a === "down"){ const other = this.indsInPane(pi + (a === "up" ? -1 : 1)); if (!here.length || !other.length) return;
      const ia = L.indexOf(here[0]), ib = L.indexOf(other[0]); L[ia] = other[0]; L[ib] = here[0];
      if (this._maxPi === pi) this._maxPi = pi + (a === "up" ? -1 : 1); else if (this._maxPi === pi + (a === "up" ? -1 : 1)) this._maxPi = pi;
      save(); this.orderPanes(); this.layoutPanes(); this.buildLegendRows(); this.updLegend(); return; }
    if (a === "del"){ here.forEach((ind?) => { const k = L.indexOf(ind); if (k >= 0) L.splice(k, 1); }); this._maxPi = null; applyInds(true); return; }
    if (a === "col"){ const on = !here.some((ind?) => ind.pcol); here.forEach((ind?) => { if (on) ind.pcol = true; else delete ind.pcol; }); if (on && this._maxPi === pi) this._maxPi = null; save(); }
    if (a === "max"){ this._maxPi = this._maxPi === pi ? null : pi; if (this._maxPi === pi) here.forEach((ind?) => delete ind.pcol); }
    this.layoutPanes(); this.buildLegendRows(); this.updLegend();
  }
  /* ordem dos painéis = ordem dos indicadores na lista (os de Pine ganham painel depois de rodar) */
  orderPanes(){
    let want = 1;
    (this.slot.inds || []).forEach((ind?) => { const pi = this.indPane(ind); if (pi > 0){ if (pi !== want){ try { this.chart.panes()[pi].moveTo(want); } catch(e) {} } want++; } });
    (this.custom || []).forEach((c?) => { if (!c.dead && c.pi > 0){ const pi = this.indPane(c.ind); if (pi > 0) c.pi = pi; } });
  }
  /* alturas: principal 1, painéis 0,35; recolhido = só a linha de status; maximizado ocupa o gráfico */
  layoutPanes(){
    const P = this.chart.panes(); if (!P.length) return; if (this._maxPi != null && !(this._maxPi > 0 && this._maxPi < P.length)) this._maxPi = null;
    const mx = this._maxPi, H = this.body.clientHeight || 600, sum = 1 + 0.35 * (P.length - 1);
    P.forEach((p?, k?) => { let f;
      if (mx != null) f = k === mx ? 1 : 0.0001;
      else if (k === 0) f = 1;
      else { const L = this.indsInPane(k);
        /* painel novo nasce com a altura do último painel ajustado pelo usuário (fica gravada nele) */
        if (L.length && !L.some((ind?) => ind.psf > 0)){ L[0].psf = paneDefPsf(); }
        f = L.some((ind?) => ind.pcol) ? Math.max(0.005, 26 / H * sum) : (L.map((ind?) => ind.psf).find((v?) => v > 0) || 0.35); }
      try { p.setStretchFactor(f); } catch(e) {} });
    this._paneSig = null; requestAnimationFrame(() => this.placePaneLegs());
  }
  /* altura de cada painel (ajustada arrastando o divisor) fica no indicador: some e volta igual ao ocultar/mostrar e ao reabrir */
  capturePsf(){
    if (this._maxPi != null || !this.chart) return; const P = this.chart.panes(); if (P.length < 2) return; let f0 = 1, ch = false;
    try { f0 = P[0].getStretchFactor() || 1; } catch(e) { return; }
    (this.slot.inds || []).forEach((ind?) => { if (ind.pcol) return; const pi = this.indPane(ind); if (!(pi > 0) || !P[pi]) return;
      let f; try { f = +(P[pi].getStretchFactor() / f0).toFixed(4); } catch(e) { return; } if (f > 0 && Math.abs((ind.psf || 0.35) - f) > 0.002){ ind.psf = f; ch = true; paneDefPsf(f); } });
    return ch;
  }
  placePaneLegs(){
    if (!this.pLegs || !this.pLegs.length) return; const P = this.chart.panes(), br = this.body.getBoundingClientRect();
    let psw = 0; try { psw = this.chart.priceScale(this.sc).width(); } catch(e) {}
    this.pLegs.forEach((x?) => { const p = P[x.pi], el = p && p.getHTMLElement && p.getHTMLElement();
      if (!el){ x.el.style.display = x.ctl.style.display = "none"; return; }
      const r = el.getBoundingClientRect(), top = Math.round(r.top - br.top) + 3, hid = r.height < 4;
      x.el.style.display = hid ? "none" : ""; x.ctl.style.display = hid ? "none" : "";
      if (x.el.style.top !== top + "px"){ x.el.style.top = top + "px"; x.ctl.style.top = top + "px"; }
      x.ctl.style.right = psw + 6 + "px"; x.y0 = r.top - br.top; x.y1 = r.bottom - br.top; });
  }
  /* botões do painel aparecem com o cursor sobre ele */
  paneHover(y?){ (this.pLegs || []).forEach((x?) => x.ctl.classList.toggle("hov", y != null && y >= x.y0 && y < x.y1)); }
  /* menu ⋯ do indicador: "Adicionar alerta para …" (como no TradingView), configurações, ocultar, remover */
  indMenu(ind?, x?, y?){
    const canAl = typeof IND_ALERT_TYPES !== "undefined" && IND_ALERT_TYPES.includes(ind.type), sl = P.slots[this.i];
    const al = ind.params && ind.params.alertId ? store.alerts.find((a?) => String(a.id) === String(ind.params.alertId)) : null;
    const items = [];
    /* como no TradingView: cada vez cria um alerta novo com as configurações atuais do indicador (vários por indicador) */
    if (canAl) items.push([t("Adicionar alerta para {0}…", indTitle(ind)), () => openAlertDlg({ind, sl})], "-");
    /* 0.52.0: itens do "Mais" como no TradingView — favoritos, ordem visual, mover para, fixar na escala, copiar */
    const sub = (lab?, list?) => [lab + " ›", () => menu(x + 12, y + 12, list)];
    const L = sl.inds, mv = (to?) => { const k = L.indexOf(ind); if (k < 0) return; L.splice(k, 1); to === "front" ? L.push(ind) : L.unshift(ind); applyInds(true); };
    let fxId = null; try { const it = fxItems().find((it?: any) => it && it.on && it.on(ind)); fxId = it && it.id; } catch(e) {}
    if (fxId){ const F = typeof fxFav === "function" ? fxFav() : null, fav = F && F.includes(fxId);
      if (F) items.push([fav ? t("Tirar dos favoritos") : t("Adicionar aos favoritos"), () => { const k = F.indexOf(fxId); if (k >= 0) F.splice(k, 1); else F.push(fxId); save(); }]); }
    items.push(sub(t("Ordem visual"), [[t("Trazer para a frente"), () => mv("front")], [t("Enviar para trás"), () => mv("back")]]));
    const pi = this.indPane(ind), n = this.chart.panes().length;
    const toPane = (mode?) => { ind.paneMode = mode; applyInds(true); };
    items.push(sub(t("Mover para"), (pi > 0 ? [[t("Painel principal"), () => toPane("main")]] : [[t("Novo painel abaixo"), () => toPane("new")]])
      .concat(pi > 1 ? [[t("Painel acima"), () => this.paneAct(pi, "up")]] : [], pi > 0 && pi < n - 1 ? [[t("Painel abaixo"), () => this.paneAct(pi, "down")]] : [])));
    if (pi === 0){ const sc0 = ind.scale || this.sc, lab = sc0 === "none" ? t("sem escala") : sc0 === "left" ? t("esquerda") : t("direita");
      const pin = (v?) => { ind.scale = v === this.sc ? undefined : v; applyInds(true); };
      items.push(sub(t("Fixar na escala (agora: {0})", lab), [[t("Escala da direita"), () => pin("right"), {on:sc0 === "right"}], [t("Escala da esquerda"), () => pin("left"), {on:sc0 === "left"}], [t("Sem escala (tela cheia)"), () => pin("none"), {on:sc0 === "none"}]])); }
    items.push("-", [t("Copiar"), () => { (window as any).__indClip = JSON.parse(JSON.stringify(ind)); delete (window as any).__indClip.params?.alertId; toast(t("Indicador copiado"), t("Use \"Colar\" no menu do botão direito de outro gráfico.")); }],
      [t(ind.hidden ? "Mostrar" : "Ocultar"), () => { ind.hidden = !ind.hidden; applyInds(true); }],
      [t("Remover"), () => { const k = L.indexOf(ind); if (k >= 0) L.splice(k, 1); applyInds(true); }], "-",
      [t("Configurações…"), () => openIndCfg(ind, true)]);
    menu(x, y, items);
  }
  /* cabeçalho sobre o gráfico: termina antes da escala de preço; se não couber numa linha, esconde corretora e tempo gráfico
     e, se ainda faltar espaço, quebra para a linha de baixo. Os indicadores começam logo abaixo dele. */
  fitHead(){
    const h = this.cell.querySelector(".cell-head"); if (this.dead || !h || !this.chart || !this.bars.length || getComputedStyle(h).display === "none") return;
    let psw = this._psw; try { psw = this.chart.priceScale(this.sc).width(); } catch(e) {}
    if (psw !== this._psw){ this._psw = psw; this.cell.style.setProperty("--psw", psw + "px"); }
    const w = this.body.clientWidth;
    if (w !== this._hw){ this._hw = w; this.cell.classList.remove("cmp"); if (h.offsetHeight > 30) this.cell.classList.add("cmp"); }
    const top = h.offsetHeight + 2 + "px"; if (this.legend.style.top !== top) this.legend.style.top = top;
  }
  updLegend(){
    const head = this.cell.querySelector(".ohlc"), lk = lookOf(this.i);
    if (!this.bars.length){ if (head) head.innerHTML = ""; return; }
    const i = this.hoverIdx != null && this.hoverIdx >= 0 ? Math.min(this.hoverIdx, this.bars.length - 1) : this.bars.length - 1;
    const b = this.bars[i]; if (!b) return;
    const prev = this.bars[i - 1], ch = prev ? b.close - prev.close : 0, pc = prev ? ch / prev.close * 100 : 0;
    const cls = ch >= 0 ? "up" : "down", d = this.dec || 2;
    /* OHLC no cabeçalho do gráfico */
    if (head && lk.legend){
      const v = (lb?, val?, x?) => '<span class="g' + (x ? " x" : "") + '"><span class="lb">' + lb + '</span><span class="' + cls + '">' + val + "</span></span>";
      head.innerHTML = v("Abr", fmt(b.open, d), 1) + v("Máx.", fmt(b.high, d), 1) + v("Mín.", fmt(b.low, d), 1) + v("Fch", fmt(b.close, d)) +
        (lk.legendChg ? '<span class="g ' + cls + '">' + (ch >= 0 ? "+" : "") + fmt(ch, d) + " (" + (ch >= 0 ? "+" : "") + fmt(pc, 2) + "%)</span>" : "") +
        (this.vol && lk.legendVol ? '<span class="g x gvol"><span class="lb">Vol</span><span class="' + cls + '">' + fmtVol(b.volume) + "</span></span>" : "") +
        (lk.legendDay ? (() => { const pdc = this.prevDayClose(); if (pdc == null) return ""; const last = this.bars[this.bars.length - 1].close, dc = last - pdc, dp = dc / pdc * 100, k = dc >= 0 ? "up" : "down";
          return '<span class="g x"><span class="lb">' + escH(t("1D")) + '</span><span class="' + k + '">' + (dc >= 0 ? "+" : "") + fmt(dc, d) + " (" + (dc >= 0 ? "+" : "") + fmt(dp, 2) + "%)</span></span>"; })() : "");
    } else if (head) head.innerHTML = "";
    { const c = this.body.closest(".cell"); if (c) c.classList.toggle("nosym", lk.legendSym === false); }
    this.fitHead();
    if (!this.legRows || this._legN !== (lk.legendInd ? (this.slot.inds || []).length : 0)) this.buildLegendRows();
    this.placePaneLegs();
    (this.legRows || []).forEach((r?) => {
      if (!lk.legendVals || r.ind.hidden){ r.vals.innerHTML = ""; return; }
      let items = [];
      const bi = this.indSeries.find((x?) => x.ind === r.ind);
      if (bi) items = bi.outs.filter((o?) => !o.hist).map((o?) => ({name:IND_TYPES[r.ind.type].custom ? o.name : "", v:o.v[i], color:o.color || "#999", dd:IND_TYPES[r.ind.type].pane ? 2 : d}));
      const ci = (this.custom || []).find((c?) => c.ind === r.ind && !c.dead);
      if (ci && ci.legend) items = ci.legend(i).map((o?) => ({name:o.name, v:o.v, color:o.color, dd:o.dd != null ? o.dd : d, msg:o.msg, f:o.f}));
      r.vals.innerHTML = items.filter((o?) => isFinite(o.v) || o.msg).map((o?) => '<span style="color:' + o.color + '">' + (o.msg ? escH(o.name) : (o.name && lk.legendLabels ? escH(o.name) + " " : "") + (o.f ? o.f(o.v) : fmt(o.v, o.dd))) + "</span>").join("");
    });
  }
  /* linha vertical travada por tempo (menu do botão direito), como no TradingView */
  setVLock(tm?){ this._vlock = tm; this.slot.vlock = tm; save(); if (!this.vlk){ this.vlk = new VLockLine(this); this.series.attachPrimitive(this.vlk); } this.vlk.update(); }
  /* Tudo: carrega o histórico até o começo (no máximo 60 páginas) e mostra tudo */
  async showAll(){
    for (let k = 0; k < 60 && !this.noMore && !this.dead; k++){ while (this.loadingMore) await new Promise((r?) => setTimeout(r, 100)); const n0 = this.raw.length; await this.loadMore(); if (this.raw.length === n0) break; }
    if (this.dead) return; syncing = true; try { this.chart.timeScale().fitContent(); } catch(e) {} syncing = false;
  }
  /* período visível (1D, 5D, 1M…) mantendo o tempo gráfico */
  async showRange(sec?, toMs?){
    if (!this.raw.length) return;
    const fromMs = Date.now() - sec * 1000;
    for (let k = 0; k < 40 && this.raw[0].t > fromMs && !this.noMore && !this.dead; k++){
      while (this.loadingMore) await new Promise((r?) => setTimeout(r, 100));
      await this.loadMore();
    }
    if (this.dead) return;
    const last = this.times[this.times.length - 1];
    syncing = true;
    try { this.chart.timeScale().setVisibleRange({from:toT(fromMs), to:toMs ? toT(toMs) : last + this.step() * 3}); } catch(e) {}
    syncing = false;
  }
  /* linhas/legendas de referência na escala (como no TradingView): fechamento do dia anterior e máxima/mínima do trecho visível */
  /* botões de navegação (como no TradingView): afastar, aproximar, rolar para trás/frente e restaurar */
  navBar(){
    const old = this.body.querySelector(".navb"); if (old) old.remove();
    const nb = document.createElement("div"); nb.className = "navb";
    [["out", "Afastar", "magnifying-glass-minus"], ["in", "Aproximar", "magnifying-glass-plus"], ["l", "Rolar para a esquerda", "caret-left"], ["r", "Rolar para a direita", "caret-right"], ["reset", "Restaurar o gráfico", "arrow-counter-clockwise"]]
      .forEach(([a, tt, ic]) => { const b = document.createElement("button"); b.dataset.a = a; b.title = t(tt); b.setAttribute("aria-label", b.title); b.innerHTML = ph(ic); nb.appendChild(b); });
    nb.addEventListener("pointerdown", (e?) => e.stopPropagation());
    nb.addEventListener("click", (e?) => { const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); select(this.i); this.navAct(b.dataset.a); });
    this.body.appendChild(nb);
  }
  navAct(a?){
    const ts = this.chart.timeScale(), bs = ts.options().barSpacing || DEF_BAR_SPACING, r = ts.getVisibleLogicalRange();
    if (a === "in" || a === "out"){ if (!r) return; const k = a === "in" ? 1 / 1.25 : 1.25, w = (r.to - r.from) * k; ts.setVisibleLogicalRange({from:r.to - w, to:r.to}); }
    else if (a === "l" || a === "r"){ if (!r) return; const st = Math.max(1, Math.round((r.to - r.from) / 10)) * (a === "l" ? -1 : 1); ts.setVisibleLogicalRange({from:r.from + st, to:r.to + st}); }
    else { ts.applyOptions({barSpacing:DEF_BAR_SPACING}); goRealTime(this.chart); try { this.chart.priceScale(this.sc).applyOptions({autoScale:true}); } catch(e) {} }
    void bs;
  }
  /* fechamento do dia anterior: última vela antes da 00:00 (UTC, sessão das criptos) do dia da última vela; no diário ou maior, a vela anterior */
  prevDayClose(){ const b = this.bars; if (!b || b.length < 2) return null;
    if (ivSec(this.slot.interval) >= 86400) return b[b.length - 2].close;
    const last = b[b.length - 1], day = Math.floor((last.time - TZ) / 86400) * 86400 + TZ;
    for (let k = b.length - 1; k >= 0; k--) if (b[k].time < day) return b[k].close; return null; }
  refLinesSoon(){ clearTimeout(this._rlT); this._rlT = setTimeout(() => this.refLines(), 120); }
  refLines(){
    if (this.dead || !this.series) return;
    /* Linha Base: nível da base em % da faixa de preço visível (50% = meio), como no TradingView */
    if (this.slot.style === "baseline"){ const r = this.chart.timeScale().getVisibleLogicalRange(), B = this.bars; if (r && B && B.length){ let hi = -Infinity, lo = Infinity;
      for (let k = Math.max(0, Math.floor(r.from)); k <= Math.min(B.length - 1, Math.ceil(r.to)); k++){ if (B[k].high > hi) hi = B[k].high; if (B[k].low < lo) lo = B[k].low; }
      if (isFinite(hi) && isFinite(lo)){ const lv0 = +lookOf(this.i).blLevel, lv = Math.max(0, Math.min(100, isFinite(lv0) ? lv0 : 50)), price = lo + (hi - lo) * lv / 100;
        if (this._blBase == null || Math.abs(price - this._blBase) > (hi - lo) * .005){ this._blBase = price; try { this.series.applyOptions({baseValue:{type:"price", price}}); } catch(e) {} } } } }
    (this._ref || []).forEach((l?) => { try { this.series.removePriceLine(l); } catch(e) {} }); this._ref = [];
    const lk = lookOf(this.i), b = this.bars; if (!b || !b.length) return;
    const mk = (price?, color?, label?, line?, title?) => { if (!(label || line) || !isFinite(price)) return;
      this._ref.push(this.series.createPriceLine({price, color, lineWidth:1, lineStyle:LC.LineStyle.Dotted, lineVisible:!!line, axisLabelVisible:!!label, title:title || ""})); };
    if (lk.prevLabel || lk.prevLine){ const pc = this.prevDayClose(); if (pc != null) mk(pc, "#9598a1", lk.prevLabel, lk.prevLine, t("Fech. anterior")); }
    if (lk.hiloLabel || lk.hiloLine){
      const r = this.chart.timeScale().getVisibleLogicalRange(); if (r){
        let hi = -Infinity, lo = Infinity; for (let k = Math.max(0, Math.floor(r.from)); k <= Math.min(b.length - 1, Math.ceil(r.to)); k++){ if (b[k].high > hi) hi = b[k].high; if (b[k].low < lo) lo = b[k].low; }
        mk(hi, lk.up, lk.hiloLabel, lk.hiloLine, t("Máx")); mk(lo, lk.down, lk.hiloLabel, lk.hiloLine, t("Mín"));
      }
    }
  }
  destroy(){ if (this.src && this.plan && this.base.length) livePut(liveKey(this.src.src, this.src.s, this.plan.nat), this.base); clearInterval(this.cdTimer); this.dead = true; rpOff(this); if (this._ac) this._ac.abort(); (this.custom || []).forEach((c?) => { c.dead = true; if (c.cleanup) try { c.cleanup(); } catch(e) {} }); if (this.unsub) this.unsub(); if (this.ro) this.ro.disconnect(); try { if (this.wm) this.wm.detach(); this.wm = null; } catch(e) {} try { this.chart.remove(); } catch(e) {} }
}


