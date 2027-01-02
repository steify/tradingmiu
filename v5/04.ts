/* ======================================================================
   Indicadores (calculados no próprio app)
   ====================================================================== */
function emaArr(v?, n?){ const o = Array(v.length).fill(NaN); const a = 2 / (n + 1); let p = NaN, cnt = 0, sum = 0;
  for (let i = 0; i < v.length; i++){ const x = v[i]; if (!isFinite(x)) continue;
    if (isNaN(p)){ sum += x; cnt++; if (cnt === n){ p = sum / n; o[i] = p; } } else { p = x * a + p * (1 - a); o[i] = p; } } return o; }
function smaArr(v?, n?){ const o = Array(v.length).fill(NaN); let s = 0, q = [];
  for (let i = 0; i < v.length; i++){ const x = v[i]; if (!isFinite(x)) continue; q.push(x); s += x; if (q.length > n) s -= q.shift(); if (q.length === n) o[i] = s / n; } return o; }
function rmaArr(v?, n?){ const o = Array(v.length).fill(NaN); let p = NaN, cnt = 0, sum = 0;
  for (let i = 0; i < v.length; i++){ const x = v[i]; if (!isFinite(x)) continue;
    if (isNaN(p)){ sum += x; cnt++; if (cnt === n){ p = sum / n; o[i] = p; } } else { p = (p * (n - 1) + x) / n; o[i] = p; } } return o; }
function stdevArr(v?, n?){ const o = Array(v.length).fill(NaN);
  for (let i = n - 1; i < v.length; i++){ let s = 0; for (let j = i - n + 1; j <= i; j++) s += v[j]; const m = s / n; let q = 0; for (let j = i - n + 1; j <= i; j++) q += (v[j] - m) ** 2; o[i] = Math.sqrt(q / n); } return o; }
function rsiArr(c?, n?){ const up = [NaN], dn = [NaN]; for (let i = 1; i < c.length; i++){ const d = c[i] - c[i - 1]; up.push(Math.max(d, 0)); dn.push(Math.max(-d, 0)); }
  const ru = rmaArr(up, n), rd = rmaArr(dn, n); return ru.map((u?, i?) => isNaN(u) ? NaN : rd[i] === 0 ? 100 : u === 0 ? 0 : 100 - 100 / (1 + u / rd[i])); }
function stochArr(v?, n?){ const o = Array(v.length).fill(NaN);
  for (let i = 0; i < v.length; i++){ if (i < n - 1) continue; let lo = Infinity, hi = -Infinity, bad = false;
    for (let j = i - n + 1; j <= i; j++){ if (isNaN(v[j])){ bad = true; break; } lo = Math.min(lo, v[j]); hi = Math.max(hi, v[j]); }
    if (!bad) o[i] = hi === lo ? 0 : (v[i] - lo) / (hi - lo) * 100; } return o; }
const alpha = (hex?, a?) => { const h = hex.replace("#", ""); const n = parseInt(h.length === 3 ? h.split("").map((x?) => x + x).join("") : h.slice(0, 6), 16); return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")"; };

/* esquema de configuração: [chave, rótulo, tipo, padrão, grupo] */
const TF_OPTS = ["1","3","5","15","30","45","60","120","240","360","720","D","W","M"];
const IND_TYPES: any = {
  ema:{name:"MME", schema:[["len","Período","int",21],["color","Cor","color","#f7a21b"]]},
  sma:{name:"MMS", schema:[["len","Período","int",50],["color","Cor","color","#2962ff"]]},
  bb:{name:"Bollinger", schema:[["len","Período","int",20],["mult","Desvios","float",2],["color","Cor das bandas","color","#9c27b0"]]},
  vwap:{name:"VWAP", schema:[["color","Cor","color","#00bcd4"]]},
  rsi:{name:"IFR (RSI)", pane:true, schema:[["len","Período","int",14],["color","Cor","color","#7e57c2"]]},
  macd:{name:"MACD", pane:true, schema:[["fast","Rápida","int",12],["slow","Lenta","int",26],["sig","Sinal","int",9]]},
  stochrsi:{name:"Estocástico RSI", pane:true, schema:[["len","IFR","int",14],["stoch","Estocástico","int",14],["k","K","int",3],["d","D","int",3]]},
  atr:{name:"ATR", pane:true, schema:[["len","Período","int",14],["color","Cor","color","#f23645"]]},
  emamtf:{name:"EMAs MTF (Miu)", custom:true, schema:[
    ["b1","Mostrar EMA 1","bool",true,"EMA Length"],["len1","EMA 1","int",9,"EMA Length"],["color1","Cor EMA 1","color","#2196f3","EMA Length"],
    ["b2","Mostrar EMA 2","bool",true,"EMA Length"],["len2","EMA 2","int",20,"EMA Length"],["color2","Cor EMA 2","color","#ffeb3b","EMA Length"],
    ["b3","Mostrar EMA 3","bool",false,"EMA Length"],["len3","EMA 3","int",50,"EMA Length"],["color3","Cor EMA 3","color","#4caf50","EMA Length"],
    ["b4","Mostrar EMA 4","bool",true,"EMA Length"],["len4","EMA 4","int",200,"EMA Length"],["color4","Cor EMA 4","color","#f23645","EMA Length"],
    ["dynb","Dynamic EMAs","bool",false,"Dynamic EMAs"],
    ["tf1","Timeframe 1","tf","60","Dynamic EMAs"],["tf2","Timeframe 2","tf","240","Dynamic EMAs"],["tf3","Timeframe 3","tf","720","Dynamic EMAs"],
    ["tf4","Timeframe 4","tf","D","Dynamic EMAs"],["tf5","Timeframe 5","tf","W","Dynamic EMAs"],["tf6","Timeframe 6","tf","M","Dynamic EMAs"],
    ["mtfStyle","MTF line style","sel","Steps","Dynamic EMAs",[["Smooth","Smooth"],["Steps","Steps"]]],
    ["labelbool","Labels","bool",false,"Outputs"],["LegPre","Labels on price scale","bool",false,"Outputs"],["showPriceLine","Price line","bool",false,"Outputs"],
    ["linewidth","Linewidth","int",2,"Outputs"],["labeloffset","Label offset","int",0,"Outputs"],
    ["lblsize","Label size","sel","normal","Outputs",[["tiny","tiny"],["small","small"],["normal","normal"],["large","large"]]],
    ["alertCross","Alerta quando o preço cruzar uma EMA","bool",false,"Alertas"]]},
  rsibands:{name:"RSI Bands + RSI Levels (Miu)", custom:true, schema:[
    ["length","RSI Length","int",14,"Settings"],["rsitop","Overbought","float",70,"Settings"],["rsibot","Oversold","float",30,"Settings"],
    ["rsilvls","RSI Levels","bool",false,"RSI"],["cloudsonly","Background Only","bool",false,"RSI"],["mid","RSI 50","bool",false,"RSI"],["midcolor","Cor RSI 50","color","#4caf50","RSI"],["variavel","Multiplier","float",2,"RSI"],
    ["LegPre","Labels on price scale","bool",false,"Outputs"],["showPriceLine","Price line","bool",false,"Outputs"],["linewdt","Linewidth","int",1,"Outputs"],["off","Label offset","int",0,"Outputs"],
    ["lblsize","Label size","sel","normal","Outputs",[["tiny","tiny"],["small","small"],["normal","normal"],["large","large"]]],
    ["fillOn","Fundo das bandas (fill)","bool",true,"Outputs"],["fillOp","Opacidade do fundo (%)","int",5,"Outputs"],
    ["show_mtf","Show MTF","bool",true,"Multi Timeframe"],
    ["show_tf1","Mostrar TF 1","bool",true,"Multi Timeframe"],["tf1","Timeframe 1","tf","5","Multi Timeframe"],["color_tf1","Cor TF 1","color","#00bcd4","Multi Timeframe"],
    ["show_tf2","Mostrar TF 2","bool",true,"Multi Timeframe"],["tf2","Timeframe 2","tf","15","Multi Timeframe"],["color_tf2","Cor TF 2","color","#ff9800","Multi Timeframe"],
    ["show_tf3","Mostrar TF 3","bool",true,"Multi Timeframe"],["tf3","Timeframe 3","tf","60","Multi Timeframe"],["color_tf3","Cor TF 3","color","#f23645","Multi Timeframe"],
    ["show_tf4","Mostrar TF 4","bool",true,"Multi Timeframe"],["tf4","Timeframe 4","tf","240","Multi Timeframe"],["color_tf4","Cor TF 4","color","#e040fb","Multi Timeframe"],
    ["show_tf5","Mostrar TF 5","bool",true,"Multi Timeframe"],["tf5","Timeframe 5","tf","720","Multi Timeframe"],["color_tf5","Cor TF 5","color","#ffeb3b","Multi Timeframe"],
    ["show_tf6","Mostrar TF 6","bool",true,"Multi Timeframe"],["tf6","Timeframe 6","tf","D","Multi Timeframe"],["color_tf6","Cor TF 6","color","#2196f3","Multi Timeframe"],
    ["show_tf7","Mostrar TF 7","bool",true,"Multi Timeframe"],["tf7","Timeframe 7","tf","W","Multi Timeframe"],["color_tf7","Cor TF 7","color","#311b92","Multi Timeframe"],
    ["color_not","Outros timeframes","color","#787b86","Multi Timeframe"],
    ["icon_ob","Overbought Icon","text","🚀","Icons"],["icon_os","Oversold Icon","text","💔","Icons"],
    ["calculateDivergence","Detectar Divergências","bool",true,"Divergence Settings"],["showDivLabels","Mostrar Labels","bool",true,"Divergence Settings"],["showDivLines","Mostrar Linhas","bool",true,"Divergence Settings"],
    ["lookbackRight","Pivot Lookback Right","int",5,"Divergence Settings"],["lookbackLeft","Pivot Lookback Left","int",5,"Divergence Settings"],
    ["rangeUpper","Max Lookback Range","int",60,"Divergence Settings"],["rangeLower","Min Lookback Range","int",5,"Divergence Settings"],
    ["bearColor","Cor Divergência Bearish","color","#f23645","Divergence Settings"],["bullColor","Cor Divergência Bullish","color","#4caf50","Divergence Settings"],["divText","Cor do Texto","color","#ffffff","Divergence Settings"],
    ["alertBands","Alerta quando o preço cruzar OB/OS (tempo gráfico atual)","bool",false,"Alertas"],["alertDiv","Alerta de divergência detectada","bool",false,"Alertas"]]}
};
function defaultParams(type?){ const p: any = {}; IND_TYPES[type].schema.forEach(([k, , , d]) => p[k] = d); return p; }
/* para um indicador novo: os valores de fábrica com o "Salvar como padrão" do usuário por cima (store.indDef) */
function userDefParams(type?){ const u = store.indDef && store.indDef[type]; return Object.assign(defaultParams(type), u ? JSON.parse(JSON.stringify(u)) : {}); }
function fixInd(ind?){ const T = IND_TYPES[ind.type]; if (!T) return ind;
  /* scripts revisados (nov/2026): rótulos style_label_left + "Price line" no lugar das adaptações antigas (só para indicadores já salvos) */
  const q = ind.params;
  if (q && !("showPriceLine" in q) && (ind.type === "rsibands" || ind.type === "emamtf") && Object.keys(q).length){
    if (ind.type === "rsibands"){ if (q.trackMode === "full") q.showPriceLine = true; delete q.trackMode; delete q.labPx; if (q.color_tf6 === "#2962ff") q.color_tf6 = "#2196f3"; }
    if (ind.type === "emamtf"){ q.dynb = true; if (q.trackp) q.showPriceLine = true; if (q.pricescale) q.LegPre = true; delete q.trackp; delete q.pricescale; q.labelbool = false; if (q.color1 === "#2962ff") q.color1 = "#2196f3"; }
  }
  const p = defaultParams(ind.type); if (ind.color && !(ind.params || {}).color) p.color = ind.color; /* completa os padrões NO MESMO objeto: trocar ind.params por um novo fazia a janela de configurações (que guarda o objeto)
     perder tudo o que mudava depois da 1ª prévia ao vivo — só a 1ª mudança ficava */
  const q0 = ind.params || (ind.params = {}); Object.keys(p).forEach((k?) => { if (!(k in q0)) q0[k] = p[k]; }); if (ind.hidden === undefined) ind.hidden = false;
  /* offsets dos labels em 0 (nov/2026), uma vez para os indicadores já salvos */
  if ((ind.type === "rsibands" || ind.type === "emamtf") && !ind.params._off0){ ind.params._off0 = 1; if (ind.type === "rsibands") ind.params.off = 0; else ind.params.labeloffset = 0; }
  if (ind.type === "rsibands" && !ind.params._f5){ ind.params._f5 = 1; if (+ind.params.fillOp === 10) ind.params.fillOp = 5; }
  return ind; }
function indTitle(ind?){ const T = IND_TYPES[ind.type], p = ind.params; if (T.custom) return T.name; const ks = T.schema.filter((s?) => s[2] === "int" || s[2] === "float").map((s?) => p[s[0]]); return T.name + (ks.length ? " " + ks.join(" ") : ""); }
function calcInd(ind?, bars?){
  const c = bars.map((b?) => b.close), p = ind.params;
  switch (ind.type){
    case "ema": return [{name:"MME " + p.len, v:emaArr(c, p.len), color:p.color}];
    case "sma": return [{name:"MMS " + p.len, v:smaArr(c, p.len), color:p.color}];
    case "bb": { const m = smaArr(c, p.len), sd = stdevArr(c, p.len);
      return [{name:"Base", v:m, color:"#ff9800"}, {name:"Sup", v:m.map((x?, i?) => x + p.mult * sd[i]), color:p.color}, {name:"Inf", v:m.map((x?, i?) => x - p.mult * sd[i]), color:p.color}]; }
    case "vwap": { const o = []; let day = null, pv = 0, vv = 0;
      bars.forEach((b?) => { const d = Math.floor((b.time - TZ) / 86400); if (d !== day){ day = d; pv = 0; vv = 0; } const tp = (b.high + b.low + b.close) / 3; pv += tp * b.volume; vv += b.volume; o.push(vv ? pv / vv : NaN); });
      return [{name:"VWAP", v:o, color:p.color}]; }
    case "rsi": return [{name:"IFR " + p.len, v:rsiArr(c, p.len), color:p.color, levels:[70, 30]}];
    case "macd": { const f = emaArr(c, p.fast), s = emaArr(c, p.slow), m = f.map((x?, i?) => x - s[i]), sg = emaArr(m, p.sig);
      return [{name:"Hist", v:m.map((x?, i?) => x - sg[i]), hist:true}, {name:"MACD", v:m, color:"#2962ff"}, {name:"Sinal", v:sg, color:"#ff6d00"}]; }
    case "stochrsi": { const r = rsiArr(c, p.len), st = stochArr(r, p.stoch), k = smaArr(st, p.k), d = smaArr(k, p.d);
      return [{name:"K", v:k, color:"#2962ff", levels:[80, 20]}, {name:"D", v:d, color:"#ff6d00"}]; }
    case "atr": { const tr = bars.map((b?, i?) => i === 0 ? b.high - b.low : Math.max(b.high - b.low, Math.abs(b.high - bars[i - 1].close), Math.abs(b.low - bars[i - 1].close)));
      return [{name:"ATR " + p.len, v:rmaArr(tr, p.len), color:p.color}]; }
  }
  return [];
}

/* ----------------------------------------------------------------------
   Dados de outros tempos gráficos (equivalente ao request.security)
   ---------------------------------------------------------------------- */
/* velas ao vivo de outro tempo gráfico ou ativo (TfData e symData): o = {src:{src, s}, plan, base, bars, seen}.
   App suspenso ou conexão caída: a vela nova chegava e era emendada logo depois da última conhecida, sem as do meio — o
   request.security de 1h ficava sem as velas das horas paradas e as EMAs saíam erradas até reabrir o app (jan/2027). */
async function feedHeal(o?){
  if (o.healing) return false;
  o.healing = true; o.healAt = Date.now();
  try {
    const {src, s} = o.src, nat = o.plan.nat, st = ivSec(nat) * 1000, lastT = o.base.length ? o.base[o.base.length - 1].t : 0;
    let fresh = await loadBarsRaw(src, s, nat);
    for (let k = 0; k < 6 && fresh.length && fresh[0].t > lastT + st; k++){   // buraco maior que uma página
      const older = await loadBarsRaw(src, s, nat, fresh[0].t - 1), add = older.filter((x?) => x.t < fresh[0].t);
      if (!add.length) break; fresh = add.concat(fresh);
    }
    if (!fresh.length) return false;
    const end = fresh[fresh.length - 1].t;
    o.base = o.base.filter((x?) => x.t < fresh[0].t).concat(fresh, o.base.filter((x?) => x.t > end));
    o.bars = aggregate(o.base, o.plan).map((x?) => ({t:x.t, o:x.o, h:x.h, l:x.l, c:x.c, v:x.v || 0}));
    return true;
  } catch(e){ console.warn("velas de outro tempo", e); return false; }
  finally { o.healing = false; }
}
/* vela nativa ao vivo → base e vela agregada. done: avisa quando as velas mudaram; forced: o buraco já foi conferido (mercado fechado) */
function feedNat(o?, b?, done?, forced?){
  const now = Date.now(), quiet = now - (o.seen || now) > 30000, B = o.base, last = B[B.length - 1]; o.seen = now;
  if (!forced && last && o.plan.nat !== "M" && b.t > last.t + ivSec(o.plan.nat) * 1500){
    if (!o.healing && now - (o.healAt || 0) > 5000) feedHeal(o).then((ok?) => { if (ok) feedNat(o, b, done, true); });
    return;
  }
  if (last && b.t === last.t) B[B.length - 1] = {...b}; else if (!last || b.t > last.t) B.push({...b}); else return;
  const bt = bucketOf(b.t, o.plan), A = o.bars, la = A[A.length - 1];
  let agg = null;
  for (let i = B.length - 1; i >= 0 && bucketOf(B[i].t, o.plan) === bt; i--){ const x = B[i];
    agg = agg ? {t:bt, o:x.o, h:Math.max(agg.h, x.h), l:Math.min(agg.l, x.l), c:agg.c, v:agg.v + (x.v || 0)} : {t:bt, o:x.o, h:x.h, l:x.l, c:x.c, v:x.v || 0}; }
  if (la && la.t === bt) A[A.length - 1] = agg; else if (!la || bt > la.t) A.push(agg);
  if (done) done();
  /* ficou sem receber nada: a última vela conhecida pode ter fechado com outro valor */
  if (!forced && quiet && !o.healing && now - (o.healAt || 0) > 60000) feedHeal(o).then((ok?) => { if (ok && done) done(); });
}
class TfData { [k: string]: any;
  constructor(pane?, tf?){ this.pane = pane; this.tf = tf; this.bars = []; this.ready = this.load(); }
  async load(){
    const src = this.pane.src, plan = planIv(src.src, this.tf);
    if (!plan) throw new Error("tf " + this.tf + " indisponível");
    let base = await loadBars(src.src, src.s, plan.nat); const pg0 = base.length;
    /* histórico longo (como o TradingView): os indicadores com request.security usam médias que precisam de muitas velas */
    for (let k = 0; k < 6 && aggregate(base, plan).length < 1500 && base.length >= 300; k++){
      const older = await loadBars(src.src, src.s, plan.nat, base[0].t - 1); const fresh = older.filter((b?) => b.t < base[0].t); if (!fresh.length) break; base = fresh.concat(base);
    }
    /* 0.53.2: tempo MENOR que o do gráfico (request.security_lower_tf: Volume Delta, CVD, Auto key levels, perfis HD)
       cobre todo o histórico do gráfico, como no TradingView (até 100 mil velas) — antes parava em ~5 dias e o perfil da semana
       anterior saía com metade das velas. Páginas em lotes de 4 em paralelo. */
    const c0 = this.pane.raw && this.pane.raw.length ? this.pane.raw[0].t : 0, natMs = ivSec(plan.nat) * 1000;
    if (c0 && natMs && ivSec(this.tf) < ivSec(this.pane.slot.interval) && base.length >= 300){
      const pg = Math.min(pg0, 1000);
      for (let r = 0; r < 25 && base[0].t > c0 && base.length < 100000; r++){
        const ends = [0, 1, 2, 3].map((j?) => base[0].t - 1 - j * pg * natMs).filter((e?) => e > c0 - pg * natMs);
        const got = await Promise.all(ends.map((e?) => loadBars(src.src, src.s, plan.nat, e).catch(() => [])));
        const seen = new Set(base.map((b?) => b.t)), add = [];
        /* só usa a página seguinte do lote se a anterior veio cheia (senão ficaria um buraco no meio) */
        for (let q = 0; q < got.length; q++){ const g = got[q]; for (const b of g) if (b.t < base[0].t && !seen.has(b.t)){ seen.add(b.t); add.push(b); } if (g.length < pg * 0.98) break; }
        if (!add.length) break;
        add.sort((a?, b?) => a.t - b.t); base = add.concat(base);
      }
    }
    this.bars = aggregate(base, plan).map((b?) => ({t:b.t, o:b.o, h:b.h, l:b.l, c:b.c, v:b.v || 0}));   // com volume: request.security(..., volume) em outro tempo gráfico dava 0
    this.base = base; this.used = this.seen = Date.now(); this.src = src; this.plan = plan;
    /* ao vivo pelas velas da corretora (como o gráfico): antes só o tick() dos indicadores embutidos atualizava; o Pine lia estas velas
       e, num gráfico aberto há horas, o request.security de 1h/5m ficava parado no valor da abertura (RSI Bands, 19/11) */
    if (typeof Hub === "object" && Hub && Hub.sub) this.unsub = Hub.sub(src.src, src.s, plan.nat, (b?) => this.onNat(b));
  }
  onNat(b?){
    if (Date.now() - this.used > 600000){ this.stop(); return; }   /* ninguém usa há 10 min: solta a assinatura */
    feedNat(this, b);
  }
  stop(){ this.stopped = true; if (this.unsub){ try { this.unsub(); } catch(e) {} this.unsub = null; } }
  tick(price?){   // atualiza a barra corrente com o preço ao vivo
    this.used = Date.now();
    if (!this.bars.length) return;
    const t = tfBucket(this.tf, Date.now()), last = this.bars[this.bars.length - 1];
    if (t === last.t){ last.c = price; last.h = Math.max(last.h, price); last.l = Math.min(last.l, price); }
    else if (t > tfNext(this.tf, last.t) && this.plan && (this.healing || Date.now() - (this.healAt || 0) > 60000)) feedHeal(this);   // pulou velas: busca as que faltam antes de abrir a atual
    else if (t > last.t) this.bars.push({t, o:price, h:price, l:price, c:price, v:0});
  }
  closes(){ return this.bars.map((b?) => b.c); }
}
const TFD = new Map();   // compartilhado entre gráficos do mesmo ativo: evita baixar o mesmo histórico várias vezes
function tfDataOf(pane?, tf?){ return pane.rp ? rpTf(pane, tf) : tfDataLive(pane, tf); }
function tfDataLive(pane?, tf?){
  pane.tfd = pane.tfd || {}; const own = pane.tfd[tf]; if (own && !own.stopped){ own.used = Date.now(); return own; }
  const k = pane.src.src + "|" + pane.src.s + "|" + tf, hit = TFD.get(k);
  let td = hit && Date.now() - hit.t < 120000 && !hit.td.stopped ? hit.td : null;
  if (td) td.used = Date.now();
  if (!td){ td = new TfData(pane, tf); TFD.set(k, {t:Date.now(), td}); td.ready.catch(() => TFD.delete(k)); }
  return (pane.tfd[tf] = td);
}
/* alinha uma série de outro tempo gráfico às barras do gráfico (lookahead_off: o valor do TF superior
   só muda quando a barra dele fecha; na última barra usa o valor em formação) */
function alignTf(pane?, td?, vals?){
  const out = Array(pane.raw.length).fill(NaN), tb = td.bars, chart = pane.raw;
  if (!tb.length) return out;
  const htf = ivSec(td.tf) >= ivSec(pane.slot.interval);
  let j = -1;
  for (let i = 0; i < chart.length; i++){
    const cClose = i + 1 < chart.length ? chart[i + 1].t : tfNext(pane.slot.interval, chart[i].t);
    if (htf){
      while (j + 1 < tb.length && tfNext(td.tf, tb[j + 1].t) <= cClose) j++;
      out[i] = j >= 0 ? vals[j] : NaN;
    } else {   // TF menor: último valor fechado dentro da barra do gráfico
      while (j + 1 < tb.length && tb[j + 1].t < cClose) j++;
      out[i] = j >= 0 ? vals[j] : NaN;
    }
  }
  const lastIdx = tb.length - 1;
  if (out.length) out[out.length - 1] = vals[lastIdx];
  return out;
}
const TF_LABEL = (k?) => ivLabel(k);
/* formatTf do script: 5 → 5m, 60 → 1h, D → 1D, W → 1W, M → 1M */
const pineTf = (k?) => /^\d+$/.test(k) ? (+k % 60 === 0 ? +k / 60 + "h" : k + "m") : /^[DWM]$/.test(k) ? "1" + k : k;
const LBL_PX = {tiny:9, small:11, normal:12, large:16};   // tamanhos de label do Pine (aproximados)

/* ----------------------------------------------------------------------
   Camada de desenho dos indicadores (preenchimentos e linhas de divergência)
   ---------------------------------------------------------------------- */
class IndLayer { [k: string]: any;
  constructor(pane?){ this.pane = pane; this.fills = []; this.segs = []; this.tags = []; this._req = null; const self = this;
    this._view = {zOrder:() => "bottom", renderer:() => ({draw:() => {}, drawBackground:(t?) => self.draw(t)})};
    this._top = {zOrder:() => "top", renderer:() => ({draw:(t?) => self.drawTop(t)})}; }
  attached(p?){ this._req = p.requestUpdate; }
  detached(){ this._req = null; }
  update(){ if (this._req) this._req(); }
  updateAllViews(){}
  paneViews(){ return [this._view, this._top]; }
  drawTop(target?){
    if (typeof indHidden !== "undefined" && indHidden) return;
    const pn = this.pane, ts = pn.chart.timeScale(), ser = pn.series;
    target.useMediaCoordinateSpace(({context:ctx}) => {
      /* label.new(..., style=label.style_label_up/down, size=size.small): caixa com ponta apontando para o preço */
      ctx.font = "11px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "center";
      this.tags.forEach((t?) => {
        const x = ts.logicalToCoordinate(t.i), y = ser.priceToCoordinate(t.price); if (x == null || y == null) return;
        const w = Math.ceil(ctx.measureText(t.text).width) + 12, h = 18, tip = 6, top = t.up ? y + tip : y - tip - h, r = 3;
        ctx.fillStyle = t.color; ctx.beginPath();
        ctx.moveTo(x - w / 2 + r, top); ctx.arcTo(x + w / 2, top, x + w / 2, top + h, r); ctx.arcTo(x + w / 2, top + h, x - w / 2, top + h, r);
        ctx.arcTo(x - w / 2, top + h, x - w / 2, top, r); ctx.arcTo(x - w / 2, top, x + w / 2, top, r); ctx.closePath(); ctx.fill();
        ctx.beginPath(); if (t.up){ ctx.moveTo(x - 5, top); ctx.lineTo(x, y); ctx.lineTo(x + 5, top); } else { ctx.moveTo(x - 5, top + h); ctx.lineTo(x, y); ctx.lineTo(x + 5, top + h); } ctx.closePath(); ctx.fill();
        ctx.fillStyle = t.text2; ctx.fillText(t.text, x, top + h / 2 + 0.5);
      });
      ctx.textAlign = "left";
      const W = pn.body.clientWidth - pn.chart.priceScale(pn.sc).width();
      ctx.font = "11px -apple-system,Segoe UI,Roboto,sans-serif"; ctx.textBaseline = "middle";
      /* como no script: label.new(bar_index + offset, preço, style = label.style_label_left) — o texto cresce para a direita
         a partir do ponto, então nunca volta sobre a última vela. Com "Price line", line.new(bar_index, ..., extend.right) pontilhada
         e o fundo do label na cor do gráfico, escondendo a linha atrás do texto. */
      const n = pn.bars.length - 1, bs = ts.options().barSpacing, bgc = lookOf(pn.i).bg;
      (pn.custom || []).forEach((c?) => (c.dead ? [] : c.labels || []).forEach((l?) => {
        const y = ser.priceToCoordinate(l.price); if (y == null) return;
        if (l.line){ const xl = ts.logicalToCoordinate(n); if (xl != null && xl < W){
          ctx.save(); ctx.strokeStyle = l.line.color; ctx.lineWidth = l.line.width; ctx.setLineDash([l.line.width, l.line.width * 2]);
          const yy = Math.round(y) + (l.line.width % 2 ? .5 : 0); ctx.beginPath(); ctx.moveTo(Math.max(0, xl), yy); ctx.lineTo(W, yy); ctx.stroke(); ctx.restore(); } }
        if (!l.text) return;
        const xa = ts.logicalToCoordinate(n + (l.off || 0)); if (xa == null) return;
        const fs = LBL_PX[l.size] || 12; ctx.font = fs + "px -apple-system,Segoe UI,Roboto,sans-serif";
        const w = ctx.measureText(l.text).width, tip = Math.round(fs * .5), pad = Math.round(fs * .45), h = fs + 8;
        if (xa > W + 2) return;
        if (l.bg){ ctx.fillStyle = bgc; ctx.beginPath(); ctx.moveTo(xa, y); ctx.lineTo(xa + tip, y - h / 2); ctx.lineTo(xa + tip + w + pad * 2, y - h / 2);
          ctx.lineTo(xa + tip + w + pad * 2, y + h / 2); ctx.lineTo(xa + tip, y + h / 2); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = l.color; ctx.fillText(l.text, xa + tip + pad, y);
      }));
    });
  }
  draw(target?){
    if (typeof indHidden !== "undefined" && indHidden) return;
    const pn = this.pane, ts = pn.chart.timeScale(), ser = pn.series, r = ts.getVisibleLogicalRange(); if (!r) return;
    const from = Math.max(0, Math.floor(r.from) - 1), to = Math.min(pn.bars.length - 1, Math.ceil(r.to) + 1);
    target.useMediaCoordinateSpace(({context:ctx}) => {
      this.fills.forEach((f?) => {
        ctx.fillStyle = f.color; ctx.beginPath(); let started = false; const back = [];
        for (let i = from; i <= to; i++){
          const a = f.up[i], b = f.dn[i]; if (!isFinite(a) || !isFinite(b)){ if (started){ back.reverse().forEach((p?) => ctx.lineTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.beginPath(); started = false; back.length = 0; } continue; }
          const x = ts.logicalToCoordinate(i), y1 = ser.priceToCoordinate(a), y2 = ser.priceToCoordinate(b); if (x == null || y1 == null || y2 == null) continue;
          if (!started){ ctx.moveTo(x, y1); started = true; } else ctx.lineTo(x, y1);
          back.push([x, y2]);
        }
        if (started){ back.reverse().forEach((p?) => ctx.lineTo(p[0], p[1])); ctx.closePath(); ctx.fill(); }
      });
      this.segs.forEach((s?) => {
        const x1 = ts.logicalToCoordinate(s.i1), x2 = ts.logicalToCoordinate(s.i2), y1 = ser.priceToCoordinate(s.p1), y2 = ser.priceToCoordinate(s.p2);
        if (x1 == null || x2 == null || y1 == null || y2 == null) return;
        let ex2 = x2, ey2 = y2; if (s.ext === "right" || s.ext === "both"){ const W = pn.body.clientWidth; if (x2 !== x1){ ey2 = y1 + (y2 - y1) * (W - x1) / (x2 - x1); ex2 = W; } }
        ctx.strokeStyle = s.color; ctx.lineWidth = s.w || 2; ctx.setLineDash(s.dash || [2, 3]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(ex2, ey2); ctx.stroke(); ctx.setLineDash([]);
      });
    });
  }
}

/* ----------------------------------------------------------------------
   EMAs MTF — conversão do Pine Script
   ---------------------------------------------------------------------- */
const CUSTOM: any = {};
CUSTOM.emamtf = {
  async build(pane?, ind?, ctx?){
    const p = ind.params, cur = pane.slot.interval, main = ivSec(cur);
    /* "Dynamic EMAs": os 2 próximos timeframes maiores que o do gráfico, na sequência informada (mesmo switch do script) */
    const tfs = [p.tf1, p.tf2, p.tf3, p.tf4, p.tf5, p.tf6], secs = tfs.map(ivSec);
    let A = null, B = null;
    if (p.dynb){
      if (main < secs[0]) [A, B] = [tfs[0], tfs[1]];
      else if (main < secs[1]) [A, B] = [tfs[1], tfs[2]];
      else if (main < secs[2]) [A, B] = [tfs[2], tfs[3]];
      else if (main < secs[3]) [A, B] = [tfs[3], tfs[4]];
      else if (main < secs[4]) [A, B] = [tfs[4], tfs[5]];
      else if (main < secs[5]) [A, B] = [tfs[5], null];
    }
    const steps = p.mtfStyle !== "Smooth", lw = +p.linewidth || 2, dd = () => pane.dec || 2;
    const ems = [[p.b1, +p.len1, p.color1], [p.b2, +p.len2, p.color2], [p.b3, +p.len3, p.color3], [p.b4, +p.len4, p.color4]];
    /* transparências do script: linhas 0 / 40 / 80; labels 0 / 30 / 50 */
    const groups = [{tf:null, a:1, la:1}, {tf:A, a:0.6, la:0.7}, {tf:B, a:0.2, la:0.5}].filter((g?, k?) => k === 0 || g.tf);
    const tdOf: any = {}; groups.forEach((g?) => { if (g.tf) tdOf[g.tf] = tfDataOf(pane, g.tf); });
    await Promise.all(Object.values(tdOf).map((td?: any) => td.ready.catch(() => {})));
    if (ctx.dead) return;
    const lines = [];
    groups.forEach((g?) => ems.forEach(([on, len, col]) => {
      if (!on) return;
      const s = pane.chart.addSeries(LC.LineSeries, Object.assign({color:alpha(col, g.a), lineWidth:lw, priceLineVisible:false,
        lastValueVisible:!!p.LegPre, crosshairMarkerVisible:false}, pane.ovOpts()), 0);
      s.applyOptions({priceFormat:{type:"custom", minMove:1 / 10 ** dd(), formatter:(v?) => fmt(v, dd())}});
      lines.push({series:s, len, col, g, td:g.tf ? tdOf[g.tf] : null, name:"EMA " + len + (g.tf ? " (" + pineTf(g.tf) + ")" : "")});
    }));
    ctx.series.push(...lines.map((l?) => l.series));
    /* linha do timeframe maior sem repintura (polyline do script): cada vela fechada do TF maior fica com o valor fechado;
       Steps = degrau ao longo da vela do TF maior; Smooth = liga os fechamentos. O trecho da vela em formação acompanha o valor ao vivo. */
    const mtfVals = (l?) => {
      const tb = l.td.bars, raw = pane.raw, out = Array(raw.length).fill(NaN); if (!tb.length) return out;
      const e = emaArr(tb.map((b?) => b.c), l.len), jOf = Array(raw.length).fill(-1);
      let j = 0;
      for (let i = 0; i < raw.length; i++){ while (j + 1 < tb.length && tb[j + 1].t <= raw[i].t) j++; jOf[i] = tb[j].t <= raw[i].t && raw[i].t < tfNext(l.td.tf, tb[j].t) ? j : -1; }
      if (steps){ for (let i = 0; i < raw.length; i++) if (jOf[i] >= 0) out[i] = e[jOf[i]]; return out; }
      const pts = [];   // [índice da última vela do gráfico dentro da vela do TF maior, valor]
      for (let i = 0; i < raw.length; i++){ const jj = jOf[i]; if (jj < 0) continue; if (i === raw.length - 1 || jOf[i + 1] !== jj) pts.push([i, e[jj]]); }
      for (let k = 1; k < pts.length; k++){ const [i0, v0] = pts[k - 1], [i1, v1] = pts[k]; for (let i = i0; i <= i1; i++) out[i] = v0 + (v1 - v0) * (i - i0) / Math.max(1, i1 - i0); }
      if (pts.length === 1) out[pts[0][0]] = pts[0][1];
      return out;
    };
    const calc = () => lines.forEach((l?) => { l.vals = l.td ? mtfVals(l) : emaArr(pane.raw.map((b?) => b.c), l.len); });
    const put = (l?) => l.series.setData(pane.bars.map((b?, i?) => isFinite(l.vals[i]) ? {time:b.time, value:l.vals[i]} : {time:b.time}));
    /* drawLevel do script: label à esquerda em bar_index + Label offset; "Price line" pontilhada da vela atual até a escala */
    const labels = () => {
      const n = pane.raw.length - 1; ctx.labels = [];
      lines.forEach((l?) => { const v = l.vals[n]; if (!isFinite(v)) return;
        ctx.labels.push({price:v, color:alpha(l.col, l.g.la), text:p.labelbool ? v.toFixed(dd()) + " | EMA " + l.len + " (" + pineTf(l.g.tf || cur) + ")" : null,
          off:+p.labeloffset || 0, size:p.lblsize, bg:!!p.showPriceLine, line:p.showPriceLine ? {color:alpha(l.col, .8), width:1} : null}); });
      ctx.layer.update();
    };
    calc(); lines.forEach(put); labels();
    ctx.legend = (i?) => lines.map((l?) => ({name:l.name, v:l.vals[i], color:alpha(l.col, l.g.a)}));
    const fired: any = {}; let lastFull = 0, lastLen = pane.raw.length;
    const sym = () => symInfo(pane.slot.symbol).name;
    ctx.update = () => {
      const n = pane.raw.length - 1, lb = pane.bars[n], close = pane.raw[n].c;
      Object.values(tdOf).forEach((td?: any) => td.tick(close));
      calc();
      /* o trecho em formação do TF maior muda em várias velas de uma vez: redesenha tudo a cada 1 s (ou em vela nova) */
      const full = pane.raw.length !== lastLen || Date.now() - lastFull > 1000;
      lines.forEach((l?) => { if (full && l.td) put(l); else { const v = l.vals[n]; if (isFinite(v)) l.series.update({time:lb.time, value:v}); } });
      if (pane.raw.length !== lastLen){ lastLen = pane.raw.length; lines.filter((l?) => !l.td).forEach(put); }
      if (full){ lastFull = Date.now(); labels(); }
      if (p.alertCross && n > 0) lines.forEach((l?) => {
        const e0 = l.vals[n - 1], e1 = l.vals[n], c0 = pane.raw[n - 1].c, key = l.name + "|" + pane.raw[n].t;
        if (isFinite(e0) && isFinite(e1) && Math.sign(c0 - e0) !== Math.sign(close - e1) && !fired[key]){
          fired[key] = 1; notifyInd(pane, sym() + " | " + l.name + " | " + fmt(e1, dd()));
        }
      });
    };
  }
};

/* ----------------------------------------------------------------------
   RSI Bands + RSI Levels — conversão do Pine Script
   ---------------------------------------------------------------------- */
function rsiBandArr(closes?, aucSrc?, len?, lvl?){   // rsi_to_plot: preço em que o IFR atingiria o nível
  const ep = 2 * len - 1, up = [NaN], dn = [NaN];
  for (let i = 1; i < aucSrc.length; i++){ up.push(Math.max(aucSrc[i] - aucSrc[i - 1], 0)); dn.push(Math.max(aucSrc[i - 1] - aucSrc[i], 0)); }
  const auc = emaArr(up, ep), adc = emaArr(dn, ep);
  return {auc, adc, at:(i?, close?) => { const x = (len - 1) * (adc[i] * lvl / (100 - lvl) - auc[i]); return x >= 0 ? close + x : close + x * (100 - lvl) / lvl; }};
}
function bandSeries(pane?, len?, lvl?){
  const c = pane.raw.map((b?) => b.c), r = rsiBandArr(c, c, len, lvl);
  return c.map((x?, i?) => r.at(i, x));
}
CUSTOM.rsibands = {
  async build(pane?, ind?, ctx?){
    const p = ind.params, len = +p.length, cur = pane.slot.interval;
    const tfList = [1,2,3,4,5,6,7].map((k?) => ({tf:p["tf" + k], show:p["show_tf" + k], color:p["color_tf" + k]}));
    const colorOf = (tf?) => { const f = tfList.find((x?) => x.tf === tf); return f ? f.color : p.color_not; };
    const curColor = colorOf(cur), lw = +p.linewdt || 1;
    const mk = (col?, w?, vis?, opts?) => { const s = pane.chart.addSeries(LC.LineSeries, Object.assign({color:col, lineWidth:w, priceLineVisible:false, lastValueVisible:!!p.LegPre, crosshairMarkerVisible:false, visible:vis}, pane.ovOpts(), opts || {}), 0);
      const dd = pane.dec || 2; s.applyOptions({priceFormat:{type:"custom", minMove:1 / 10 ** dd, formatter:(v?) => fmt(v, dd)}}); ctx.series.push(s); return s; };
    const sTop = mk(curColor, lw, true), sBot = mk(curColor, lw, true);
    const lvlCols = ["#EEEE00","#EABB35","#FF6700","#FE0301","#7F0100"];
    const showLv = p.rsilvls && !p.cloudsonly;
    const obS = lvlCols.map((col?, k?) => mk(alpha(col, 0.5), k < 2 ? lw : lw + 1, showLv)), osS = lvlCols.map((col?, k?) => mk(alpha(col, 0.5), k < 2 ? lw : lw + 1, showLv));
    const midS = mk(p.midcolor, lw, !!p.mid);
    let markers = null, mtfLines = [], tdMap: any = {};
    const mtf = p.show_mtf ? tfList.filter((x?) => x.show && x.tf !== cur) : [];
    mtf.forEach((x?) => { tdMap[x.tf] = tfDataOf(pane, x.tf); });
    /* no TradingView o fill usa transparência 95 sobre fundo cinza-azulado; no fundo preto 5% quase some,
       por isso a opacidade é ajustável (padrão 5%, como no script) */
    const fop = p.fillOn === false ? 0 : Math.max(0, Math.min(100, +p.fillOp || 0)) / 100;
    const fillTopCol = alpha(curColor, fop);
    const st: any = {};
    const compute = () => {
      st.top = bandSeries(pane, len, +p.rsitop); st.bot = bandSeries(pane, len, +p.rsibot);
      st.ob = p.rsilvls ? [1,2,3,4,5].map((k?) => bandSeries(pane, len, +p.rsitop + p.variavel * k)) : []; st.os = p.rsilvls ? [1,2,3,4,5].map((k?) => bandSeries(pane, len, +p.rsibot - p.variavel * k)) : [];
      st.mid = p.mid ? bandSeries(pane, len, 50) : null;
    };
    const setAll = () => {
      compute();
      const put = (s?, v?) => s.setData(pane.bars.map((b?, i?) => isFinite(v[i]) ? {time:b.time, value:v[i]} : {time:b.time}));
      put(sTop, st.top); put(sBot, st.bot);
      if (p.rsilvls){ st.ob.forEach((v?, k?) => put(obS[k], v)); st.os.forEach((v?, k?) => put(osS[k], v)); }
      if (st.mid) put(midS, st.mid);
      ctx.layer.fills = fop ? [{up:st.top, dn:st.bot, color:fillTopCol}] : [];
      if (p.rsilvls && fop){ ctx.layer.fills.push({up:st.ob[4], dn:st.top, color:alpha("#f23645", fop)}, {up:st.bot, dn:st.os[4], color:alpha("#4caf50", fop)}); }
      divergences();
    };
    /* linhas de nível no último valor (trackprice + rótulo, como no script) */
    const lvlLines = [];
    const drawLevelLines = () => {
      lvlLines.forEach(([s, l]) => s.removePriceLine(l)); lvlLines.length = 0;
      const n = pane.raw.length - 1, close = pane.raw[n].c;
      ctx.labels = [];
      const dd = pane.dec || 2;
      /* drawLevel do script: label à esquerda em bar_index + off; "Price line" = linha pontilhada da vela atual até a escala */
      const add = (s?, price?, col?, title?, mtfAxis?) => { if (!isFinite(price)) return;
        if (p.LegPre && mtfAxis) lvlLines.push([s, s.createPriceLine({price, color:col, lineWidth:1, lineStyle:LC.LineStyle.Dotted, lineVisible:false, axisLabelVisible:true})]);
        ctx.labels.push({price, color:col, text:title + "|" + price.toFixed(dd), off:+p.off || 0, size:p.lblsize, bg:!!p.showPriceLine,
          line:p.showPriceLine ? {color:alpha(col, .8), width:+p.linewdt || 1} : null}); };
      add(sTop, st.top[n], curColor, p.icon_ob + pineTf(cur)); add(sBot, st.bot[n], curColor, p.icon_os + pineTf(cur));
      ctx.layer.update();
      mtfLines = mtf.map((x?) => {
        const td = tdMap[x.tf]; if (!td.bars.length) return null;
        const cl = td.closes(), i = cl.length - 1;
        const top = rsiBandArr(cl, cl, len, +p.rsitop).at(i, close), bot = rsiBandArr(cl, cl, len, +p.rsibot).at(i, close);
        add(sTop, top, x.color, p.icon_ob + pineTf(x.tf), true); add(sBot, bot, x.color, p.icon_os + pineTf(x.tf), true);
        return {tf:x.tf, top, bot, color:x.color};
      }).filter(Boolean);
    };
    /* divergências (pivôs do IFR) */
    const divergences = () => {
      ctx.layer.segs = []; ctx.layer.tags = [];
      if (p.calculateDivergence){
        const c = pane.raw.map((b?) => b.c), lo = pane.raw.map((b?) => b.l), hi = pane.raw.map((b?) => b.h), rsi = rsiArr(c, len), L = +p.lookbackLeft, R = +p.lookbackRight;
        const isPiv = (i?, low?) => { if (i - L < 0 || i + R >= rsi.length || !isFinite(rsi[i])) return false;
          /* como ta.pivothigh/pivotlow do Pine: empate à esquerda vale; à direita não (ex.: 18:00 e 18:15 com o mesmo IFR → pivô às 18:15) */
          for (let j = i - L; j <= i + R; j++){ if (j === i || !isFinite(rsi[j])) continue; const d = rsi[j] - rsi[i]; if (low ? (d < 0 || (j > i && d === 0)) : (d > 0 || (j > i && d === 0))) return false; } return true; };
        let prevL = null, prevH = null;
        for (let k = R; k < rsi.length; k++){   // k = barra de confirmação; pivô em k - R
          const i = k - R;
          if (isPiv(i, true)){
            if (prevL){ const bars = (k - 1) - prevL.k; if (bars >= +p.rangeLower && bars <= +p.rangeUpper && rsi[i] > rsi[prevL.i] && lo[i] < lo[prevL.i]){
              if (p.showDivLines) ctx.layer.segs.push({i1:prevL.i, p1:c[prevL.i], i2:i, p2:c[i], color:alpha(p.bullColor, 0.5)});
              if (p.showDivLabels) ctx.layer.tags.push({i, price:c[i], text:"Bull", up:true, color:alpha(p.bullColor, 0.5), text2:alpha(p.divText || "#ffffff", 0.5)});
              st.lastDiv = {type:"Bull", k}; } }
            prevL = {i, k};
          }
          if (isPiv(i, false)){
            if (prevH){ const bars = (k - 1) - prevH.k; if (bars >= +p.rangeLower && bars <= +p.rangeUpper && rsi[i] < rsi[prevH.i] && hi[i] > hi[prevH.i]){
              if (p.showDivLines) ctx.layer.segs.push({i1:prevH.i, p1:c[prevH.i], i2:i, p2:c[i], color:alpha(p.bearColor, 0.5)});
              if (p.showDivLabels) ctx.layer.tags.push({i, price:c[i], text:"Bear", up:false, color:alpha(p.bearColor, 0.5), text2:alpha(p.divText || "#ffffff", 0.5)});
              st.lastDiv = {type:"Bear", k}; } }
            prevH = {i, k};
          }
        }
      }
      ctx.layer.update();
    };
    setAll();
    /* labels do tempo gráfico atual na hora; os de cada TF maior entram assim que os dados dele chegam */
    drawLevelLines();
    mtf.forEach((x?) => tdMap[x.tf].ready.then(() => { if (!ctx.dead) drawLevelLines(); }, () => {}));
    await Promise.all(mtf.map((x?) => tdMap[x.tf].ready.catch(() => {})));
    if (ctx.dead) return;
    drawLevelLines();
    ctx.legend = (i?) => [{name:"OB", v:st.top[i], color:curColor}, {name:"OS", v:st.bot[i], color:curColor}];
    let lastBars = pane.raw.length, lastLines = 0, fired: any = {}, divSeen = st.lastDiv ? st.lastDiv.k : -1;
    ctx.update = () => {
      const close = pane.raw[pane.raw.length - 1].c;
      Object.values(tdMap).forEach((td?: any) => td.tick(close));
      const n = pane.raw.length - 1, lb = pane.bars[n];
      if (pane.raw.length !== lastBars){ lastBars = pane.raw.length; setAll(); }
      else {
        compute();
        const up = (s?, v?) => { if (isFinite(v[n])) s.update({time:lb.time, value:v[n]}); };
        up(sTop, st.top); up(sBot, st.bot); if (p.rsilvls){ st.ob.forEach((v?, k?) => up(obS[k], v)); st.os.forEach((v?, k?) => up(osS[k], v)); } if (st.mid) up(midS, st.mid);
        if (ctx.layer.fills[0]){ ctx.layer.fills[0].up = st.top; ctx.layer.fills[0].dn = st.bot; } ctx.layer.update();
      }
      if (pane.rp || Date.now() - lastLines > 2000){ lastLines = Date.now(); drawLevelLines(); }
      if (n > 0 && p.alertBands){
        const c0 = pane.raw[n - 1].c, c1 = close, key = pane.raw[n].t;
        [["OB", st.top], ["OS", st.bot]].forEach(([nm, v]) => {
          if (isFinite(v[n - 1]) && isFinite(v[n]) && Math.sign(c0 - v[n - 1]) !== Math.sign(c1 - v[n]) && !fired[nm + key]){
            fired[nm + key] = 1; notifyInd(pane, symInfo(pane.slot.symbol).name + " | RSI " + nm + " (" + TF_LABEL(cur) + ") | " + fmt(v[n], pane.dec || 2));
          }
        });
      }
      if (p.alertDiv && st.lastDiv && st.lastDiv.k > divSeen){ divSeen = st.lastDiv.k; notifyInd(pane, symInfo(pane.slot.symbol).name + " | " + t("Divergência") + " " + st.lastDiv.type + " (" + TF_LABEL(cur) + ")"); }
    };
  }
};

/* contagem regressiva do fechamento da vela, logo abaixo do rótulo do último preço */
class Countdown { [k: string]: any;
  constructor(pane?){ this.pane = pane; this._req = null; const self = this;
    /* desenhada na própria escala: faixa da largura toda da escala, logo abaixo do rótulo do último preço, texto centralizado */
    this._axis = {zOrder:() => "top", renderer:() => ({draw:(t?) => self.drawAxis(t)})}; }
  priceAxisPaneViews(){ return [this._axis]; }
  /* linha horizontal da mira desenhada pelo app, exatamente na altura do cursor/dedo
     (a da biblioteca, posicionada por setCrosshairPosition, usa outra escala e "grudava" nas linhas dos indicadores) */
  paneViews(){ const self = this; return this._hz || (this._hz = [{zOrder:() => "top", renderer:() => ({draw:(t?) => { self.drawSym(t); self.drawHz(t); }})}]); }
  /* "Legenda do símbolo": etiqueta com o nome do ativo encostada na escala, na altura do último preço (como no TradingView) */
  drawSym(target?){
    const lk = lookOf(this.pane.i), b = this.last(); if (!lk.symLabel || !b) return;
    const y = this.pane.series.priceToCoordinate(b.close); if (y == null) return;
    const name = String(this.pane.slot.symbol || "").split(":").pop();
    target.useMediaCoordinateSpace(({context:ctx, mediaSize}) => {
      const o = this.pane.chart.options().layout, fs = +o.fontSize || 12, fam = o.fontFamily || "-apple-system,Segoe UI,Roboto,sans-serif";
      ctx.font = "600 " + fs + "px " + fam; const w = Math.ceil(ctx.measureText(name).width) + 12, lh = Math.round(fs * (1 + 5 / 12)) + 2;
      ctx.fillStyle = this.color(); ctx.fillRect(mediaSize.width - w, Math.round(y - lh / 2), w, lh);
      ctx.fillStyle = "#fff"; ctx.textBaseline = "middle"; ctx.textAlign = "center"; ctx.fillText(name, mediaSize.width - w / 2, Math.round(y - lh / 2) + lh / 2 + .5);
    });
  }
  drawHz(target?){
    const cy = this.pane._crossY; if (cy == null) return; const lk = lookOf(this.pane.i);
    target.useBitmapCoordinateSpace(({context:ctx, bitmapSize, verticalPixelRatio:vr, horizontalPixelRatio:hr}) => {
      const y = Math.round(cy * vr) + 0.5, d = {dotted:[1, 2], solid:[], dashed:[4, 4]}[lk.crossStyle] || [4, 4];
      ctx.save(); ctx.strokeStyle = lk.crossColor || "#9598a1"; ctx.lineWidth = Math.max(1, Math.floor(hr)) * Math.max(1, Math.min(4, +lk.crossWidth || 1)); ctx.setLineDash(d.map((v?) => v * hr));
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(bitmapSize.width, y); ctx.stroke(); ctx.restore();
    });
  }
  /* rótulo do último preço e contagem desenhados na própria escala, como no TradingView:
     preço numa faixa da largura toda da escala (texto alinhado com as marcas) e, logo abaixo, a contagem centralizada */
  drawAxis(target?){
    const lk = lookOf(this.pane.i), b = this.last(); if (!b || !this.pane.raw.length) return;
    const y = lk.lastLabel ? this.pane.series.priceToCoordinate(b.close) : null;
    target.useMediaCoordinateSpace(({context:ctx, mediaSize}) => {
      if (y != null) this.drawLast(ctx, mediaSize, lk, b, y);
      /* rótulo da mira: faixa da largura toda da escala (como no TradingView) */
      const cy = this.pane._crossY; if (cy == null) return;
      const o = this.pane.chart.options().layout, fs = +o.fontSize || 12, fam = o.fontFamily || "-apple-system,Segoe UI,Roboto,sans-serif";
      const lh = Math.round(fs * (1 + 5 / 12)) + 2, top = Math.round(cy - lh / 2), p = this.pane.series.coordinateToPrice(cy); if (p == null) return;
      ctx.fillStyle = "#2a2e39"; ctx.fillRect(0, top, mediaSize.width, lh);
      ctx.fillStyle = "#fff"; ctx.font = fs + "px " + fam; ctx.textBaseline = "middle"; ctx.textAlign = "left";
      ctx.fillText(this.pane.series.priceFormatter().format(p), 1 + 3 + fs / 12 * 3, top + lh / 2 + .5);
    });
  }
  drawLast(ctx?, mediaSize?, lk?, b?, y?){
    {
      const o = this.pane.chart.options().layout, fs = +o.fontSize || 12, fam = o.fontFamily || "-apple-system,Segoe UI,Roboto,sans-serif";
      const tk = 3, tx = 1 + tk + fs / 12 * tk;   // mesma posição do texto das marcas da escala
      const lh = Math.round(fs * (1 + 5 / 12)) + 2, top = Math.round(y - lh / 2), W = mediaSize.width;
      /* preço e contagem num retângulo só (sem a emenda/linha entre os dois); contagem logo abaixo do preço,
         em fonte mais leve: preço em negrito, tempo normal */
      const cdOn = lk.countdown && !this.pane.rp, h = cdOn ? fs : 0;   /* no replay não há contagem para o fechamento */
      ctx.fillStyle = this.color(); ctx.fillRect(0, top, W, lh + h);
      ctx.fillStyle = "#fff"; ctx.font = "600 " + fs + "px " + fam; ctx.textBaseline = "middle"; ctx.textAlign = "left";
      ctx.fillText(this.pane.series.priceFormatter().format(b.close), tx, top + lh / 2 + .5);
      if (cdOn){
        ctx.fillStyle = "rgba(255,255,255,.82)"; ctx.font = "400 " + (fs - 1) + "px " + fam; ctx.textAlign = "center";
        ctx.fillText(this.text(), W / 2, top + lh + h / 2 - 1.5);
      }
    }
  }
  attached(p?){ this._req = p.requestUpdate; }
  detached(){ this._req = null; }
  update(){ if (this._req) this._req(); }
  updateAllViews(){}
  /* Heikin Ashi com "preços reais na escala": o rótulo do último preço usa a vela real */
  last(){ const pn = this.pane, b = pn.bars; if (!b || !b.length) return null; const x = b[b.length - 1];
    if (pn.slot.style === "ha" && lookOf(pn.i).haReal && pn.raw && pn.raw.length){ const r = pn.raw[pn.raw.length - 1]; return Object.assign({}, x, {open:r.o, high:r.h, low:r.l, close:r.c}); } return x; }
  visible(){ const lk = lookOf(this.pane.i); return !!(lk.countdown && !this.pane.rp && lk.lastLabel && this.last() && this.pane.raw.length); }
  y(){ const b = this.last(); const y = b ? this.pane.series.priceToCoordinate(b.close) : null; return y == null ? -100 : y + 17; }
  color(){ const b = this.last(), lk = lookOf(this.pane.i); return b && b.close >= b.open ? lk.up : lk.down; }
  text(){
    const r = this.pane.raw; if (!r || !r.length) return "";
    const left = Math.max(0, Math.floor((tfNext(this.pane.slot.interval, r[r.length - 1].t) - Date.now()) / 1000)), z = (n?) => String(n).padStart(2, "0");
    const d = Math.floor(left / 86400), h = Math.floor(left % 86400 / 3600), m = Math.floor(left % 3600 / 60), sec = left % 60;
    return d ? d + "d " + h + "h" : h ? h + ":" + z(m) + ":" + z(sec) : z(m) + ":" + z(sec);
  }
}
