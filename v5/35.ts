/* ======================================================================
   0.55.0 — MCP (Model Context Protocol): agentes de IA (Claude, etc.) usam o TradingMiu
   - Windows/Mac: servidor local em 127.0.0.1 (desktop-rs/src-tauri/src/mcp.rs), desligado por padrão, com token.
     O processo principal repassa cada chamada para cá (tmMcp.call).
   - Nuvem: /api/mcp com token pessoal (alertas e listas da conta) — criado aqui nas Configurações.
   Regra: nada de ordens e nenhum acesso às chaves das corretoras.
   Desenhos, listas e imagem do gráfico. O catálogo de comandos do app (layouts, indicadores, Pine…) fica em 35b.ts.
   ====================================================================== */
const MCP_POINTS: any = {type:"array", minItems:1, maxItems:50, items:{type:"object", required:["price"], properties:{time:{description:"Milissegundos (como em get_candles) ou data ISO; padrão: última vela", type:["number", "string"]}, price:{type:"number"}}}};
const MCP_STYLE: any = {text:{type:"string", maxLength:500}, color:{type:"string", description:"#rrggbb"}, width:{type:"number", minimum:1, maximum:4}, dash:{type:"string", enum:["solid", "dashed", "dotted"]}, fill_opacity:{type:"number", minimum:0, maximum:1}};
const MCP_ITEMS: any = {type:"array", items:{type:"string"}, maxItems:500, description:"Ativos no formato CORRETORA:ATIVO"};
const MCP_TOOLS: any[] = [
  {name:"get_quote", description:"Último preço e variação do dia de um ou mais ativos (formato CORRETORA:ATIVO, ex.: BINANCE:BTCUSDT, BYBIT:ETHUSDT.P).",
    inputSchema:{type:"object", required:["symbols"], properties:{symbols:{type:"array", items:{type:"string"}, maxItems:50}}}, annotations:{readOnlyHint:true}},
  {name:"get_candles", description:"Velas (OHLCV) de um ativo. Tempos: 1S…45S (segundos), 1…45 (minutos), 60, 120, 240… (minutos), D, W, M. Cada vela: [tempo em ms, abertura, máxima, mínima, fechamento, volume].",
    inputSchema:{type:"object", required:["symbol"], properties:{symbol:{type:"string"}, interval:{type:"string", default:"60"}, limit:{type:"integer", minimum:1, maximum:2000, default:200}}}, annotations:{readOnlyHint:true}},
  {name:"list_watchlists", description:"Listas de ativos do app (e qual está aberta). Quando a lista tem seções (###Nome), 'items' traz a ordem completa com elas.", inputSchema:{type:"object", properties:{}}, annotations:{readOnlyHint:true}},
  {name:"get_chart_state", description:"Gráficos abertos na tela: ativo, tempo gráfico e indicadores de cada um, e qual está selecionado.", inputSchema:{type:"object", properties:{}}, annotations:{readOnlyHint:true}},
  {name:"open_chart", description:"Troca o ativo e/ou o tempo gráfico de um gráfico da tela (o selecionado, se 'pane' não vier).",
    inputSchema:{type:"object", properties:{symbol:{type:"string"}, interval:{type:"string"}, pane:{type:"integer", minimum:0, description:"Número do gráfico (get_chart_state)"}}}},
  {name:"list_indicators", description:"Procura indicadores que podem ser adicionados (do app, padrões em Pine, meus scripts e comunidade).",
    inputSchema:{type:"object", properties:{query:{type:"string"}, limit:{type:"integer", minimum:1, maximum:200, default:50}}}, annotations:{readOnlyHint:true}},
  {name:"add_indicator", description:"Adiciona um indicador ao gráfico (id ou nome de list_indicators).",
    inputSchema:{type:"object", properties:{id:{type:"string"}, name:{type:"string"}, pane:{type:"integer", minimum:0}}}},
  {name:"remove_indicator", description:"Remove um indicador do gráfico pela posição dada em get_chart_state.",
    inputSchema:{type:"object", required:["index"], properties:{index:{type:"integer", minimum:0}, pane:{type:"integer", minimum:0}}}},
  {name:"run_pine", description:"Roda um script Pine Script v6 (Pineapple Compiler) nas velas de um ativo e devolve os últimos valores de cada plot e os logs. Não altera o gráfico.",
    inputSchema:{type:"object", required:["source"], properties:{source:{type:"string"}, symbol:{type:"string"}, interval:{type:"string"}, bars:{type:"integer", minimum:50, maximum:5000, default:500}, tail:{type:"integer", minimum:1, maximum:500, default:20}}}, annotations:{readOnlyHint:true}},
  {name:"list_alerts", description:"Alertas do app (preço e indicadores), ativos ou não, com último disparo.", inputSchema:{type:"object", properties:{}}, annotations:{readOnlyHint:true}},
  {name:"create_price_alert", description:"Cria um alerta de preço no app (vai para a nuvem se a conta estiver conectada).",
    inputSchema:{type:"object", required:["symbol", "price"], properties:{symbol:{type:"string"}, price:{type:"number"}, condition:{type:"string", enum:["cross", "up", "down"], default:"cross"}, note:{type:"string"}, once:{type:"boolean", default:true}}}},
  {name:"delete_alert", description:"Exclui um alerta pelo id dado em list_alerts.", inputSchema:{type:"object", required:["id"], properties:{id:{type:"string"}}}, annotations:{destructiveHint:true}},
  {name:"get_drawings", description:"Desenhos (linhas, retângulos, Fibonacci…) feitos num ativo: id, tipo e pontos (tempo em ms, preço).",
    inputSchema:{type:"object", properties:{symbol:{type:"string", description:"Padrão: ativo do gráfico selecionado"}}}, annotations:{readOnlyHint:true}},
  {name:"add_drawings", description:"Cria desenhos no gráfico de um ativo (uma chamada = um passo do Desfazer). Pontos por tipo: hline, 1 (só o preço vale); hray, vline, cross, text, arrowup, arrowdown, 1; trend, ray, xline, infoline, arrow, rect, ellipse, fib, 2; triangle, channel, fibext, 3; long e short, 3 (entrada, alvo, stop, só como marcação: não envia ordem); path, 2 a 50. Para zonas de suporte/resistência, use rect.",
    inputSchema:{type:"object", required:["drawings"], properties:{symbol:{type:"string", description:"Padrão: ativo do gráfico selecionado"}, drawings:{type:"array", minItems:1, maxItems:50, items:{type:"object", required:["type", "points"], properties:{type:{type:"string", enum:["hline", "hray", "vline", "cross", "trend", "ray", "xline", "infoline", "arrow", "rect", "ellipse", "triangle", "channel", "fib", "fibext", "text", "arrowup", "arrowdown", "long", "short", "path"]},
      points:MCP_POINTS, ...MCP_STYLE}}}}}},
  {name:"update_drawing", description:"Altera um desenho pelo id de get_drawings: pontos, texto, cor, espessura, traço, preenchimento ou bloqueio. Só muda o que vier. Desenho bloqueado precisa de locked:false antes.",
    inputSchema:{type:"object", required:["id"], properties:{id:{type:"string"}, symbol:{type:"string"}, points:MCP_POINTS, ...MCP_STYLE, locked:{type:"boolean"}}}},
  {name:"delete_drawings", description:"Apaga desenhos pelos ids de get_drawings (dá para desfazer no app). Os bloqueados não são apagados.",
    inputSchema:{type:"object", required:["ids"], properties:{ids:{type:"array", items:{type:"string"}, minItems:1, maxItems:200}, symbol:{type:"string"}}}, annotations:{destructiveHint:true}},
  {name:"create_watchlist", description:"Cria uma lista de ativos.", inputSchema:{type:"object", required:["name"], properties:{name:{type:"string", maxLength:60}, items:MCP_ITEMS, open:{type:"boolean", default:false, description:"Mostrar a lista no app"}}}},
  {name:"update_watchlist", description:"Altera uma lista: adiciona e remove ativos, renomeia, abre no app ou muda a ordem. 'order' é a lista completa na ordem nova, com seções no formato \"###Nome\"; precisa ter os mesmos ativos (para tirar algum, use remove).",
    inputSchema:{type:"object", required:["name"], properties:{name:{type:"string"}, add:MCP_ITEMS, section:{type:"string", description:"Seção onde pôr os adicionados (criada se não existir)"}, remove:{type:"array", items:{type:"string"}, maxItems:500}, order:MCP_ITEMS, new_name:{type:"string", maxLength:60}, open:{type:"boolean"}}}},
  {name:"get_chart_image", description:"Imagem do gráfico como está na tela: velas, indicadores e desenhos. Posições, ordens e execuções da corretora não aparecem.",
    inputSchema:{type:"object", properties:{pane:{type:"integer", minimum:0}, width:{type:"integer", minimum:400, maximum:2000, default:1280}}}, annotations:{readOnlyHint:true}}
];
const mcpPane = (i?: any) => { const k = i == null ? P.selected : +i; if (!(k >= 0 && k < visibleCount())) throw new Error("Gráfico " + i + " não existe (veja get_chart_state)"); return k; };
const mcpSym = (s?: any) => { const v = String(s || "").trim().toUpperCase(); if (!/^[A-Z0-9_]+:[A-Z0-9._\-/!]+$/.test(v)) throw new Error("Símbolo inválido: use CORRETORA:ATIVO (ex.: BINANCE:BTCUSDT)"); return v; };
const mcpIv = (v?: any) => { if (v == null || v === "") return null; let s = String(v).trim().toUpperCase();
  const m = /^(\d+)\s*(H|MIN|M)$/.exec(s); if (m) s = m[2] === "H" ? String(+m[1] * 60) : m[1];   /* aceita 1h, 4h, 15m */
  if (s === "1D") s = "D"; if (s === "1W") s = "W";
  if (!/^(\d+S?|\d*[DWM])$/.test(s)) throw new Error("Tempo gráfico inválido: " + v); return s; };
async function mcpBars(sym: string, tf: string){ const d = symData(sym, tf); try { await d.ready; if (d.err) throw new Error(String(d.err)); return {bars:d.bars.slice(), dec:d.dec}; } finally { symRelease(d); } }
/* ---------- desenhos e listas: só tipos simples, valores conferidos antes de entrar no gráfico ---------- */
const MCP_NPTS: Record<string, number> = {hline:1, hray:1, vline:1, cross:1, text:1, arrowup:1, arrowdown:1, trend:2, ray:2, xline:2, infoline:2, arrow:2, rect:2, ellipse:2, fib:2, triangle:3, channel:3, fibext:3, long:3, short:3, path:0};
/* o desenho guarda o horário em segundos no fuso do gráfico; o MCP usa milissegundos UTC, como nas velas */
const mcpT = (v: any): number => { const ms = typeof v === "string" && !/^\d+$/.test(v.trim()) ? Date.parse(v) : +v; if (!isFinite(ms) || ms < 1e11 || ms > 1e13) throw new Error("horário inválido: use milissegundos ou data ISO"); return toT(ms); };
const mcpUnT = (x: number): number => { let ms = x * 1000; for (let k = 0; k < 2; k++) ms += (x - toT(ms)) * 1000; return Math.round(ms); };
function mcpDrawPts(d: any, sym: string, pts: any): void {
  const n = MCP_NPTS[d.type]; if (n == null) throw new Error("os pontos deste tipo só podem ser mudados no app");
  if (!Array.isArray(pts) || (n ? pts.length !== n : pts.length < 2 || pts.length > 50)) throw new Error(d.type + " precisa de " + (n || "2 a 50") + " ponto(s)");
  const pn = panes.find((p: any) => p && p.slot.symbol === sym && p.bars.length), now = pn ? pn.bars[pn.bars.length - 1].time : toT(Date.now());
  const Q = pts.map((q: any) => { const p = +(q && q.price); if (!q || q.price == null || !isFinite(p)) throw new Error("preço inválido"); return {t:q.time == null ? now : mcpT(q.time), p}; });
  if (n > 1 && !["long", "short"].includes(d.type) && Q[0].t === Q[1].t && Q[0].p === Q[1].p) throw new Error("os pontos são iguais");
  if (d.type === "long" || d.type === "short"){ const k = d.type === "long" ? 1 : -1; if (!((Q[1].p - Q[0].p) * k > 0 && (Q[0].p - Q[2].p) * k > 0)) throw new Error("alvo e stop do lado errado da entrada");
    let t2 = Math.max(Q[1].t, Q[2].t); if (t2 <= Q[0].t) t2 = Q[0].t + (pn ? pn.step() : 3600) * 20; Q[1].t = Q[2].t = t2; }
  if (n) Q.forEach((q: any, k: number) => d["p" + (k + 1)] = q); else d.pts = Q; }
function mcpDrawStyle(d: any, a: any): void {
  if (a.text != null){ if (d.type !== "text" && (TD[d.type] || {} as any).noTextBox) throw new Error(d.type + " não tem texto"); d.text = String(a.text).slice(0, 500); }
  if (a.color != null){ if (!/^#[0-9a-f]{6}$/i.test(a.color)) throw new Error("cor inválida: use #rrggbb"); d.color = a.color.toLowerCase(); }
  if (a.width != null) d.width = Math.max(1, Math.min(4, +a.width || 1));
  if (a.dash != null){ if (!["solid", "dashed", "dotted"].includes(a.dash)) throw new Error("dash: solid, dashed ou dotted"); d.dash = a.dash; }
  if (a.fill_opacity != null){ d.fillOp = Math.max(0, Math.min(1, +a.fill_opacity || 0)); d.fillOn = d.fillOp > 0; } }
function mcpDrawNew(sym: string, a: any): any { const type = String(a.type || ""); if (!Object.prototype.hasOwnProperty.call(MCP_NPTS, type)) throw new Error("tipo não suportado: " + type);
  if (type === "text" && !String(a.text || "").trim()) throw new Error("informe text");
  const d: any = {id:uid(), type}; mcpDrawPts(d, sym, a.points); const def: any = TD[type] || {}; styleDefaults(d); d.color = d.color || def.color || (type === "rect" ? "#9c27b0" : type === "fib" ? "#787b86" : "#2962ff"); mcpDrawStyle(d, a); return d; }
function mcpDrawOut(d: any): any { const pt = (p: any) => ({time:mcpUnT(p.t), price:p.p}), ps: any[] = []; for (let k = 1; k <= 9; k++) if (d["p" + k] && d["p" + k].t != null) ps.push(pt(d["p" + k])); (d.pts || []).forEach((p: any) => { if (p && p.t != null) ps.push(pt(p)); });
  return {id:String(d.id), type:d.type, points:ps, text:d.text || undefined, color:d.color, locked:!!d.locked}; }
function mcpDrawFind(a: any): [string, any] { const s = a.symbol ? mcpSym(a.symbol) : cur().symbol, d = (store.drawings[drawKey(s)] || []).find((x: any) => String(x.id) === String(a.id)); if (!d) throw new Error("Desenho não encontrado em " + s + " (veja get_drawings)"); return [s, d]; }
const mcpListName = (v: any): string => { const n = String(v || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 60); if (!n || /^flag:/i.test(n) || ["__proto__", "constructor", "prototype"].includes(n)) throw new Error("Nome de lista inválido"); return n; };
function mcpItems(v: any, secs: boolean): string[] { const out: string[] = []; if (v == null) return out; if (!Array.isArray(v) || v.length > 500) throw new Error("Envie até 500 ativos");
  v.forEach((x: any) => { if (secs && String(x).startsWith("###")){ out.push("###" + String(x).slice(3).replace(/[,\n\r#]/g, " ").trim().slice(0, 40)); return; } const s = mcpSym(x); if (!feedOf(s)) throw new Error("Ativo sem fonte de dados no app: " + s); if (!out.includes(s)) out.push(s); }); return out; }
const mcpTools: Record<string, (a: any) => any> = {
  async get_quote(a){ const out: any[] = [];
    for (const s0 of (a.symbols || []).slice(0, 50)){ const s = mcpSym(s0); let q = quotes[s];
      if (!q || q.c == null){ try { const b = (await mcpBars(s, "D")).bars, l = b[b.length - 1]; q = l ? {c:l.c, o:l.o} : null; } catch(e){ out.push({symbol:s, error:String((e as any).message || e)}); continue; } }
      out.push(q ? {symbol:s, price:q.c, changePct:q.o ? +((q.c / q.o - 1) * 100).toFixed(2) : null} : {symbol:s, error:"sem dados"}); }
    return {quotes:out}; },
  async get_candles(a){ const s = mcpSym(a.symbol), tf = mcpIv(a.interval) || "60", n = Math.min(2000, Math.max(1, +a.limit || 200));
    const r = await mcpBars(s, tf); return {symbol:s, interval:tf, candles:r.bars.slice(-n).map((b: any) => [b.t, b.o, b.h, b.l, b.c, b.v || 0])}; },
  list_watchlists(){ return {active:store.activeList, lists:Object.keys(store.lists).map((n) => ({name:n, symbols:store.lists[n].filter((s: string) => !s.startsWith("###")), items:store.lists[n].some((s: string) => s.startsWith("###")) ? store.lists[n].slice() : undefined}))}; },
  get_chart_state(){ const out: any[] = [];
    for (let i = 0; i < visibleCount(); i++){ const sl = P.slots[i]; out.push({pane:i, symbol:sl.symbol, interval:sl.interval, selected:i === P.selected,
      indicators:(sl.inds || []).map((x: any, k: number) => ({index:k, name:(typeof indTitle === "function" ? indTitle(x) : x.type), hidden:!!x.hidden}))}); }
    return {panes:out}; },
  open_chart(a){ const i = mcpPane(a.pane); if (!a.symbol && !a.interval) throw new Error("Informe symbol e/ou interval");
    if (a.symbol) setSymbol(i, mcpSym(a.symbol));
    if (a.interval){ P.selected = i; markSelected(); setIntervalSel(mcpIv(a.interval)); }
    return {ok:true, pane:i, symbol:P.slots[i].symbol, interval:P.slots[i].interval}; },
  list_indicators(a){ const q = String(a.query || "").toLowerCase(), n = Math.min(200, Math.max(1, +a.limit || 50));
    return {indicators:fxItems().filter((x: any) => !q || x.name.toLowerCase().includes(q) || (x.keys || []).some((k: string) => String(k).toLowerCase().includes(q)))
      .slice(0, n).map((x: any) => ({id:x.id, name:x.name, group:x.grp, kind:x.cat}))}; },
  async add_indicator(a){ const i = mcpPane(a.pane), L = fxItems();
    const it = L.find((x: any) => a.id && x.id === a.id) || L.find((x: any) => a.name && x.name.toLowerCase() === String(a.name).toLowerCase());
    if (!it) throw new Error("Indicador não encontrado (use list_indicators)");
    P.selected = i; markSelected();
    if (it.async){ await it.async(); return {ok:true, pane:i, name:it.name}; }
    const n0 = cur().inds.length; it.add(); const ni = cur().inds[n0];
    if (ni && ni.type === "pine" && /confirm\s*=\s*true/.test(ni.params.src || "")){ cur().inds.splice(n0, 1); throw new Error("Este script pede confirmação de pontos no gráfico; adicione pelo app."); }
    applyInds(); buildFx(); return {ok:true, pane:i, name:it.name, index:n0}; },
  remove_indicator(a){ const i = mcpPane(a.pane), L = P.slots[i].inds || [], k = +a.index;
    if (!(k >= 0 && k < L.length)) throw new Error("Indicador " + a.index + " não existe nesse gráfico");
    const [x] = L.splice(k, 1); P.selected = i; markSelected(); applyInds(); buildFx(); return {ok:true, removed:typeof indTitle === "function" ? indTitle(x) : x.type}; },
  async run_pine(a){ if (typeof NO_PINE !== "undefined" && NO_PINE) throw new Error("Pine indisponível nesta versão");
    const pane = panes[P.selected]; if (!pane) throw new Error("Abra um gráfico primeiro");
    const sym = a.symbol ? mcpSym(a.symbol) : pane.slot.symbol, iv = mcpIv(a.interval) || pane.slot.interval, used: any[] = [];
    const fake: any = Object.create(pane); fake.slot = {symbol:sym, interval:iv};   /* não mexe no gráfico: o provedor busca as velas do ativo/tempo pedidos */
    if (sym !== pane.slot.symbol || iv !== pane.slot.interval){ const d = symData(sym, iv); used.push(d); await d.ready; fake.raw = d.bars; fake.dec = d.dec; }
    try {
      const o: any = await pineExec({src:String(a.source || ""), inputs:{}, sym, tf:appToPine(iv), n:Math.min(5000, Math.max(50, +a.bars || 500)), prov:pineProvider(fake, used)});
      const r = o.r || {}, tail = Math.min(500, Math.max(1, +a.tail || 20)), plots: any = {};
      Object.entries(r.plots || {}).forEach(([k, pl]: any) => { if (k.startsWith("__")) return; const op = pl.options || {};
        plots[op.title || k] = (pl.data || []).slice(-tail).map((x: any) => [x.time, typeof x.value === "number" && !isFinite(x.value) ? null : x.value]); });
      return {symbol:sym, interval:iv, plots, logs:(o.logs || []).slice(-50).map((l: any) => typeof l === "string" ? l : (l.message || JSON.stringify(l)))};
    } finally { used.forEach(symRelease); } },
  list_alerts(){ return {alerts:store.alerts.map((x: any) => ({id:String(x.id), kind:x.kind, symbol:x.symbol, condition:x.cond, price:x.price, name:x.name || x.title || null,
    note:x.note || undefined, active:!!x.active, cloud:!!x.cloud, lastFired:x.lastFired ? new Date(x.lastFired).toISOString() : null}))}; },
  create_price_alert(a){ const s = mcpSym(a.symbol), price = +a.price; if (!isFinite(price) || price <= 0) throw new Error("Preço inválido");
    const x: any = quickAlert(s, price); if (!x) throw new Error("Limite do plano para alertas de preço (o teste grátis de 60 dias libera mais)");
    x.cond = ["cross", "up", "down"].includes(a.condition) ? a.condition : "cross"; if (a.note) x.note = String(a.note).slice(0, 200); if (a.once != null) x.once = !!a.once;
    save(); renderAlerts(); if (typeof Cloud !== "undefined") Cloud.soon(); return {ok:true, id:String(x.id), symbol:s, condition:x.cond, price}; },
  delete_alert(a){ const x = store.alerts.find((y: any) => String(y.id) === String(a.id)); if (!x) throw new Error("Alerta não encontrado");
    const f = x.kind === "ind" && typeof findIndOfAlert === "function" && findIndOfAlert(x); if (f){ f.ind.params.alertId = null; f.ind.params.alertsOn = false; }
    removeAlert(x); if (typeof Cloud !== "undefined") Cloud.soon(); return {ok:true, id:String(a.id)}; },
  get_drawings(a){ const s = a.symbol ? mcpSym(a.symbol) : cur().symbol; return {symbol:s, drawings:(store.drawings[drawKey(s)] || []).map(mcpDrawOut)}; },
  add_drawings(a){ const s = a.symbol ? mcpSym(a.symbol) : cur().symbol, L = Array.isArray(a.drawings) ? a.drawings : [];
    if (!L.length || L.length > 50) throw new Error("Envie de 1 a 50 desenhos");
    const N = L.map((x: any, k: number) => { try { return mcpDrawNew(s, x || {}); } catch(e){ throw new Error("Desenho " + (k + 1) + ": " + (e as any).message); } });   /* todos conferidos antes de gravar qualquer um */
    histPush(s); drawsOf(s).push(...N); save(); refreshDrawings(s); return {ok:true, symbol:s, drawings:N.map(mcpDrawOut)}; },
  update_drawing(a){ const [s, d] = mcpDrawFind(a); if (d.locked && a.locked !== false) throw new Error("Desenho bloqueado: envie locked:false para alterar");
    const n = JSON.parse(JSON.stringify(d, (k, v) => k[0] === "_" ? undefined : v)); if (a.points) mcpDrawPts(n, s, a.points); mcpDrawStyle(n, a); if (a.locked != null) n.locked = !!a.locked;
    histPush(s); Object.assign(d, n); save(); refreshDrawings(s); return {ok:true, symbol:s, drawing:mcpDrawOut(d)}; },
  delete_drawings(a){ const s = a.symbol ? mcpSym(a.symbol) : cur().symbol, L = drawsOf(s), ids = new Set((a.ids || []).map(String)), hit = L.filter((d: any) => ids.has(String(d.id))), del = hit.filter((d: any) => !d.locked);
    if (!hit.length) throw new Error("Nenhum desenho com esses ids em " + s + " (veja get_drawings)");
    if (del.length){ histPush(s); del.forEach((d: any) => { L.splice(L.indexOf(d), 1); if (selDraw === d){ selDraw = null; objBar(null); } }); save(); refreshDrawings(s); }
    return {ok:true, symbol:s, deleted:del.map((d: any) => String(d.id)), locked:hit.filter((d: any) => d.locked).map((d: any) => String(d.id))}; },
  create_watchlist(a){ const n = mcpListName(a.name); if (Object.prototype.hasOwnProperty.call(store.lists, n)) throw new Error("Já existe uma lista com esse nome"); store.lists[n] = mcpItems(a.items, true);
    if (a.open) useList(n); else save(); return {ok:true, name:n, items:store.lists[n]}; },
  update_watchlist(a){ let n = String(a.name || ""); if (!Object.prototype.hasOwnProperty.call(store.lists, n)) throw new Error("Lista não encontrada (veja list_watchlists)");
    const sec = (x: string) => x.startsWith("###"); let L: string[] = store.lists[n].slice(); const add = mcpItems(a.add, false), rem = new Set((a.remove || []).map(mcpSym)), nn = a.new_name != null ? mcpListName(a.new_name) : n;
    if (nn !== n && Object.prototype.hasOwnProperty.call(store.lists, nn)) throw new Error("Já existe uma lista com esse nome");
    L = L.filter((x) => !rem.has(x)); const novos = add.filter((x) => !L.includes(x));
    if (novos.length && a.section){ const h = "###" + String(a.section).replace(/[,\n\r#]/g, " ").trim().slice(0, 40); let k = L.indexOf(h); if (k < 0){ L.push(h); k = L.length - 1; } k++; while (k < L.length && !sec(L[k])) k++; L.splice(k, 0, ...novos); } else L.push(...novos);
    if (a.order){ const O = mcpItems(a.order, true), key = (x: string[]) => x.filter((y) => !sec(y)).sort().join(); if (key(O) !== key(L)) throw new Error("'order' precisa ter exatamente os mesmos ativos da lista"); L = O; }
    if (L.length > 1000) throw new Error("Lista grande demais (máximo de 1000 itens)");
    if (nn !== n){ const o: any = {}; Object.keys(store.lists).forEach((k) => o[k === n ? nn : k] = store.lists[k]); store.lists = o; if (store.closedSecs[n]){ store.closedSecs[nn] = store.closedSecs[n]; delete store.closedSecs[n]; } if (store.activeList === n) store.activeList = nn; n = nn; }
    store.lists[n] = L; if (a.open) store.activeList = n; useList(store.activeList); return {ok:true, name:n, items:L, open:store.activeList === n}; },
  async get_chart_image(a){ const i = mcpPane(a.pane), pn: any = panes[i]; if (!pn || !pn.bars.length) throw new Error("O gráfico ainda não carregou");
    /* a imagem vai para o serviço de IA: sai sem posições, ordens e execuções da corretora */
    const w: any = window, T = w.tmTrade; let c: any = null;
    try { if (T){ w.tmTrade = Object.assign(Object.create(T), {lines:() => [], fills:() => []}); pn.syncLines(); if (pn.execMk) pn.execMk.update(); } c = chartShot(pn); }
    finally { if (T){ w.tmTrade = T; pn.syncLines(); if (pn.execMk) pn.execMk.update(); } }
    if (!c) throw new Error("Não foi possível capturar o gráfico");
    const W = Math.min(c.width, Math.max(400, Math.min(2000, Math.round(+a.width) || 1280))), o = document.createElement("canvas"); o.width = W; o.height = Math.round(c.height * W / c.width);
    const g = o.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, o.width, o.height);
    return {_image:o.toDataURL("image/png").split(",")[1], info:{pane:i, symbol:P.slots[i].symbol, interval:P.slots[i].interval, width:o.width, height:o.height}}; }
};
(window as any).tmMcp = {
  list: () => MCP_TOOLS,
  async call(name: string, args: any){
    const f = mcpTools[name]; if (!f) return {isError:true, content:[{type:"text", text:"Ferramenta desconhecida: " + name}]};
    try { const r = await f(args || {}); if (r && r._image) return {content:[{type:"image", data:r._image, mimeType:"image/png"}, {type:"text", text:JSON.stringify(r.info)}], structuredContent:r.info};
      return {content:[{type:"text", text:JSON.stringify(r)}], structuredContent:r}; }
    catch(e){ return {isError:true, content:[{type:"text", text:String((e as any) && (e as any).message || e)}]}; }
  }
};
/* ---------- configuração (este aparelho) ---------- */
const MCP_DEF_PORT = 37017;
function mcpCfg(): any { let c: any = null; try { c = JSON.parse(localStorage.getItem("tm-mcp") || "null"); } catch(e) {} return Object.assign({on:false, port:MCP_DEF_PORT, token:""}, c || {}); }
function mcpNewToken(){ const b = new Uint8Array(24); crypto.getRandomValues(b); return "tml_" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""); }
function mcpApply(c?: any){ const w: any = window; c = c || mcpCfg(); if (!IS_APP || !w.mgApi || !w.mgApi.mcpSet) return Promise.resolve(null);
  if (c.on && !c.token){ c.token = mcpNewToken(); try { localStorage.setItem("tm-mcp", JSON.stringify(c)); } catch(e) {} }
  return w.mgApi.mcpSet({on:!!c.on, port:+c.port || MCP_DEF_PORT, token:c.token}); }
setTimeout(() => { if (mcpCfg().on) mcpApply().catch(() => {}); }, 1500);

/* Configurações › Geral › Agentes de IA */
function mcpCfgBox(pn: HTMLElement): void {
  const w: any = window, local = IS_APP && w.mgApi && w.mgApi.mcpSet, box = document.createElement("div");
  box.id = "mcpBox";
  const code = (id: string, lab: string, rows: number) => ui.field(lab, ui.area({ id, attrs: { rows, readonly: "readonly", class: "code sens" } }));
  box.innerHTML = ui.sec(t("Agentes de IA (MCP)")) + '<div class="note">' +
    escH(t("Permite que assistentes como o Claude vejam seus gráficos, criem desenhos e alertas e organizem suas listas no TradingMiu. Eles não enviam ordens e não têm acesso às chaves das corretoras.")) + (local ? " " + escH(t("No computador, eles também podem comandar o app: layouts, indicadores, scripts, alertas e listas, inclusive excluir.")) : "") + "</div>" +
    (local ? ui.toggle(t("Ligar o servidor MCP neste computador"), { id: "mcpOn" }) +
      '<div id="mcpLoc" style="display:none">' + ui.field(t("Porta"), ui.input({ id: "mcpPort", type: "number", attrs: { min: 1024, max: 65535 } }), { row: true }) + '<div class="note" id="mcpStat"></div>' +
      code("mcpCmd", t("Comando para o Claude Code"), 3) + code("mcpJson", t("Claude Desktop (claude_desktop_config.json)"), 5) +
      '<div class="u-row">' + ui.btn(t("Copiar comando"), { id: "mcpCopy", icon: "copy" }) + ui.btn(t("Copiar JSON"), { id: "mcpCopyJ", icon: "copy" }) + ui.btn(t("Trocar token"), { id: "mcpRegen", kind: "quiet" }) + "</div></div>" : "") +
    '<div class="u-f" style="margin-top:14px"><span class="u-lab">' + escH(t("MCP na nuvem (alertas e listas da conta)")) + '</span><p id="mcpCloudSt"></p><div class="u-row">' + ui.btn(t("Criar token"), { id: "mcpCloudNew" }) + '<span id="mcpDelW" style="display:none">' + ui.btn(t("Revogar"), { id: "mcpCloudDel", kind: "bad" }) + "</span></div></div>" +
    '<div id="mcpOutW" style="display:none">' + code("mcpCloudOut", t("Comando para o Claude Code"), 3) + "</div>";
  const after = pn.querySelector("#streamOn"), anchor = after && after.closest("label").parentElement;
  if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling); else pn.appendChild(box);
  const $b = (id: string) => box.querySelector("#" + id) as any;
  if (local){
    const paint = () => { const c = mcpCfg(), url = "http://127.0.0.1:" + c.port + "/mcp", tok = streamOn() ? "••••••••" : c.token;
      $b("mcpOn").checked = !!c.on; $b("mcpLoc").style.display = c.on ? "" : "none"; $b("mcpPort").value = c.port;
      $b("mcpCmd").value = 'claude mcp add --transport http tradingmiu ' + url + ' --header "Authorization: Bearer ' + tok + '"';
      $b("mcpJson").value = JSON.stringify({mcpServers:{tradingmiu:{command:"npx", args:["-y", "mcp-remote", url, "--header", "Authorization:${TM_AUTH}"], env:{TM_AUTH:"Bearer " + tok}}}}, null, 2); };
    const go = (c: any) => { try { localStorage.setItem("tm-mcp", JSON.stringify(c)); } catch(e) {} paint();
      mcpApply(c).then((r: any) => { $b("mcpStat").textContent = !c.on ? "" : r && r.ok ? t("Ativo em 127.0.0.1:{0} (só este computador).", r.port) : t("Não foi possível abrir a porta: {0}", (r && r.error) || "?"); }); };
    $b("mcpOn").onchange = () => { const c = mcpCfg(); c.on = $b("mcpOn").checked; if (c.on && !c.token) c.token = mcpNewToken(); go(c); };
    $b("mcpPort").onchange = () => { const c = mcpCfg(), p = Math.round(+$b("mcpPort").value); if (p >= 1024 && p <= 65535){ c.port = p; go(c); } else paint(); };
    $b("mcpRegen").onclick = () => { const c = mcpCfg(); c.token = mcpNewToken(); go(c); toast(t("Agentes de IA (MCP)"), t("Token trocado: atualize a configuração do seu agente.")); };
    const cp = (id: string) => () => { const c = mcpCfg(), s = $b(id).value.split("••••••••").join(c.token); copyTxt(s); };
    $b("mcpCopy").onclick = cp("mcpCmd"); $b("mcpCopyJ").onclick = cp("mcpJson");
    paint(); if (mcpCfg().on) go(mcpCfg());
  }
  const st = $b("mcpCloudSt"), au = w.tmAuth;
  const info = () => { if (!au || !au.user){ st.textContent = t("Entre na conta para usar o MCP na nuvem."); $b("mcpCloudNew").disabled = true; return; }
    au.authed("/mcp/token").then((r: any) => { const d = r && r.data; const on = !!(d && d.active);
      st.textContent = on ? t("Token ativo desde {0}. Endereço: {1}", new Date(d.createdAt).toLocaleDateString(LOCALE), d.url) : t("Nenhum token criado.");
      $b("mcpDelW").style.display = on ? "" : "none"; $b("mcpCloudNew").textContent = on ? t("Trocar token") : t("Criar token"); }).catch(() => {}); };
  $b("mcpCloudNew").onclick = () => au.authed("/mcp/token", {method:"POST"}).then((r: any) => { const d = r && r.data; if (!d || !d.token) return toast(t("Agentes de IA (MCP)"), t("Não foi possível criar o token."));
    const o = $b("mcpCloudOut"); $b("mcpOutW").style.display = ""; o.value = 'claude mcp add --transport http tradingmiu-nuvem ' + d.url + ' --header "Authorization: Bearer ' + d.token + '"';
    copyTxt(o.value); toast(t("Agentes de IA (MCP)"), t("Token criado e comando copiado. Guarde-o: ele não aparece de novo.")); info(); });
  $b("mcpCloudDel").onclick = () => au.authed("/mcp/token", {method:"DELETE"}).then(() => { $b("mcpOutW").style.display = "none"; info(); });
  info();
}
