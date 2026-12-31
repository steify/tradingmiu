/* ======================================================================
   Comandos do app para os agentes de IA (MCP local, 35.ts). Em vez de uma ferramenta por botão, o agente recebe um catálogo:
   list_commands mostra o que existe e o que cada comando pede; run_command executa. O que apaga algo sem Desfazer (D no catálogo)
   só roda por run_destructive_command, para o programa do agente poder pedir a confirmação da pessoa só nesses casos.
   Regra: nenhum comando envia ordem, abre o painel de negociação ou os bots, lê chaves ou publica na comunidade.
   Comando novo no app: acrescente uma linha aqui.
   ====================================================================== */
interface McpCmd { t: string; p?: Record<string, any>; req?: string[]; D?: boolean; off?: () => string; run: (a: any) => any }
const C_PANE = {type:"integer", minimum:0, description:"Número do gráfico (get_chart_state); padrão: o selecionado"};
const C_IND = {type:"integer", minimum:0, description:"Posição do indicador em get_chart_state"};
const C_NAME = {type:"string", minLength:1, maxLength:60};
const cOwn = (o: any, k: any) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const cPick = (a: any): number => { const i = mcpPane(a.pane); if (P.selected !== i) select(i); return i; };
const cPane = (i: number): any => { const p: any = panes[i]; if (!p || !p.chart || !p.bars.length) throw new Error("O gráfico ainda não carregou"); return p; };
const cLayout = (n: any): string => { if (!cOwn(store.profiles, n)) throw new Error("Layout não encontrado: " + n + " (veja layout.list)"); return n; };
const cNewLayout = (v: any): string => { const n = String(v).replace(/[\u0000-\u001f\u2063|]/g, " ").trim(); if (!n || ["__proto__", "constructor", "prototype"].includes(n)) throw new Error("Nome de layout inválido");
  if (cOwn(store.profiles, n)) throw new Error("Já existe um layout com esse nome"); return n; };
const cInd = (a: any): [number, any] => { const i = mcpPane(a.pane), x = (P.slots[i].inds || [])[a.index]; if (!x) throw new Error("Indicador " + a.index + " não existe nesse gráfico (veja get_chart_state)"); return [i, x]; };
const cScript = (id: any): any => { const s = pnScripts().find((x: any) => x.id === id); if (!s) throw new Error("Script não encontrado (veja pine.list)"); return s; };
const cAlert = (id: any): any => { const a = store.alerts.find((x: any) => String(x.id) === String(id)); if (!a) throw new Error("Alerta não encontrado (veja list_alerts)"); return a; };
const cNum = (v: any) => typeof v === "number" && isFinite(v) ? +v.toPrecision(10) : null;
const cIso = (ms: any) => ms == null || !isFinite(ms) ? null : new Date(ms).toISOString();
const cWait = async (ok: () => any, ms: number) => { const t0 = Date.now(); while (!ok() && Date.now() - t0 < ms) await new Promise((r) => setTimeout(r, 150)); return ok(); };
/* contexto de um indicador Pine já desenhado no gráfico (resultado, erro, legenda) */
const cCtx = (i: number, ind: any): any => ((panes[i] || {} as any).custom || []).find((c: any) => c.ind === ind && !c.dead);
const cNoPine = () => typeof NO_PINE !== "undefined" && NO_PINE ? "Pine indisponível nesta versão" : "";
/* o replay de barras vem em outra parte do app; sem ela, os comandos aparecem como indisponíveis */
const cRp: any = window;
const cNoReplay = () => typeof cRp.rpStart === "function" ? "" : "Replay de barras indisponível nesta versão";
const cReplay = (a: any): any => { const p = cPane(cPick(a)); if (!p.rp) throw new Error("Este gráfico não está em replay (use replay.start)"); return p; };
const cReplayOut = (p: any) => ({pane:p.i, replay:!!p.rp, playing:!!(p.rp && p.rp.playing), speed:p.rp ? p.rp.speed : undefined, bar:p.raw.length ? cIso(p.raw[p.raw.length - 1].t) : null});

/* entradas de um indicador, no mesmo formato para os do app e os de Pine. Os alertas ligados por dentro do indicador ficam de fora */
async function cInputs(ind: any): Promise<any[]> {
  if (ind.type === "pine"){ const vals = ind.params.inputs || {};
    return (await pineInputsMeta(ind.params.src)).map((m: any) => ({id:m.id, name:m.title || m.name || m.id, group:m.group || undefined, type:m.type, value:cOwn(vals, m.id) ? vals[m.id] : m.defval, options:m.options && m.options.length ? m.options : undefined})); }
  return ((IND_TYPES[ind.type] || {schema:[]}).schema as any[]).filter((s) => s[2] !== "hidden" && !/^alert/.test(s[0])).map(([k, label, type, def, grp, opts]: any) =>
    ({id:k, name:label, group:grp || undefined, type, value:cOwn(ind.params, k) ? ind.params[k] : def, options:type === "tf" ? TF_OPTS : opts ? opts.map((o: any) => o[0]) : undefined})); }
function cInputVal(m: any, v: any): any {
  const bad = () => new Error("Valor inválido para " + m.name + " (" + m.type + (m.options ? ": " + m.options.join(", ") : "") + ")");
  if (m.options && m.type !== "source" && !m.options.includes(v)) throw bad();
  if (m.type === "int" || m.type === "float"){ if (typeof v !== "number" || !isFinite(v) || (m.type === "int" && !Number.isInteger(v))) throw bad(); }
  else if (m.type === "bool"){ if (typeof v !== "boolean") throw bad(); }
  else if (m.type === "color"){ if (!/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v)) throw bad(); }
  else if (typeof v !== "string" && typeof v !== "number") throw bad();
  return v; }
/* grava um script do usuário sem mexer no que está aberto no editor; os gráficos que o usam passam para o código novo */
async function cSaveScript(a: any): Promise<any> {
  const src = String(a.source); if (!src.trim()) throw new Error("O código está vazio");
  const err = window.pnSynOf && pnSynOf(src); if (err) throw new Error("O código tem um erro e não foi salvo: " + "linha " + err.line + ": " + err.msg);
  const s: any = a.id != null ? cScript(a.id) : {id:"ps" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name:""}, was = s.src || null, open = pnCur && pnCur.kind === "mine" && pnCur.id === s.id ? $("pnCode") : null, clean = open && open.value === was;
  s.name = a.name ? String(a.name).trim() : s.name || pnTitleOf(src) || t("Meu script"); s.src = src; s.updated = Math.max(Date.now(), (+s.updated || 0) + 1); if (a.id == null) pnScripts().unshift(s);
  if (window.pnSnapshot) pnSnapshot(s); if (window.pnTouchRecent) pnTouchRecent(s.id); pnWrite(); pnTell(s, was);
  if (clean){ pnCur.src = open.value = src; pnCur.name = s.name; pnGutter(); }
  const r = await pnSyncCharts(s, was); pnHead(); return {id:s.id, name:s.name, charts_updated:r.n}; }

/* ---------- catálogo ---------- */
const MCP_CMDS: Record<string, McpCmd> = {
  /* layouts e grade */
  "layout.list":{t:"Layouts salvos, abas abertas e o layout na tela", run:() => ({current:profileName, tabs:TABS.map(lay), layouts:Object.keys(store.profiles).map((n) => { const p = store.profiles[n], L = LAYOUTS[p.layout] || LAYOUTS["1"];
    return {name:n, grid:p.layout, symbols:(p.slots || []).slice(0, L.cells.length).map((s: any) => s.symbol)}; })})},
  "layout.open":{t:"Abrir um layout salvo", p:{name:C_NAME}, req:["name"], run:(a) => { openTab(cLayout(a.name)); return {current:profileName}; }},
  "layout.create":{t:"Criar um layout novo e abri-lo (copy_of: começar como cópia de outro)", p:{name:C_NAME, copy_of:C_NAME}, req:["name"], run:(a) => { const n = cNewLayout(a.name); addLayout(n, a.copy_of ? cLayout(a.copy_of) : undefined); return {current:profileName}; }},
  "layout.rename":{t:"Renomear um layout", p:{name:C_NAME, new_name:C_NAME}, req:["name", "new_name"], run:(a) => { cLayout(a.name); const n = cNewLayout(a.new_name); moveLayout(a.name, n); return {name:n}; }},
  "layout.close_tab":{t:"Fechar a aba de um layout (o layout continua salvo)", p:{name:C_NAME}, req:["name"], run:(a) => { const k = TABS.find((x: any) => lay(x) === a.name); if (!k) throw new Error("Esse layout não está em nenhuma aba"); if (TABS.length < 2) throw new Error("É a única aba aberta"); closeTab(k); return {current:profileName}; }},
  "layout.delete":{t:"Excluir um layout salvo", D:true, p:{name:C_NAME}, req:["name"], run:(a) => { cLayout(a.name); if (Object.keys(store.profiles).length < 2) throw new Error("É preciso manter pelo menos um layout"); dropLayout(a.name); return {deleted:a.name, current:profileName}; }},
  "grid.set":{t:"Mudar a divisão da tela: quantos gráficos e como ficam (o número é a quantidade de gráficos; v = colunas, h = linhas, L/T = um maior)", p:{grid:{type:"string", enum:Object.keys(LAYOUTS)}}, req:["grid"], run:(a) => { P.layout = a.grid; render(); buildLayouts(); return {grid:P.layout, charts:visibleCount()}; }},
  "grid.sync":{t:"Ligar ou desligar o que os gráficos da tela compartilham", p:{symbol:{type:"boolean"}, interval:{type:"boolean"}, crosshair:{type:"boolean"}, time:{type:"boolean"}, studies:{type:"boolean", description:"Indicadores"}, style:{type:"boolean"}}, run:(a) => { Object.assign(P.sync, a); save(); syncTop(); return {sync:P.sync}; }},
  "grid.swap":{t:"Trocar dois gráficos de lugar", p:{a:{...C_PANE, description:"Um gráfico"}, b:{...C_PANE, description:"O outro"}}, req:["a", "b"], run:(a) => { swap(mcpPane(a.a), mcpPane(a.b)); }},
  "grid.maximize":{t:"Ampliar um gráfico para a tela toda, ou voltar à grade", p:{pane:C_PANE, on:{type:"boolean", default:true}}, run:(a) => { const i = mcpPane(a.pane), on = a.on !== false; if ((maxIdx === i) !== on && (on || maxIdx != null)) toggleMax(on ? i : maxIdx); return {maximized:maxIdx}; }},
  /* gráfico */
  "chart.select":{t:"Selecionar um gráfico da tela", p:{pane:C_PANE}, req:["pane"], run:(a) => ({pane:cPick(a)})},
  "chart.set_style":{t:"Tipo de gráfico", p:{pane:C_PANE, style:{type:"string", enum:STYLES.filter(Boolean).map((s: any) => s[0])}}, req:["style"], run:(a) => { cPick(a); const idx = targets("style"); idx.forEach((i: number) => P.slots[i].style = a.style); remount(idx); }},
  "chart.set_scale":{t:"Escala de preço: normal, percentual, logarítmica ou base 100 (idx), invertida ou com ajuste automático", p:{pane:C_PANE, mode:{type:"string", enum:["normal", "pct", "log", "idx"]}, invert:{type:"boolean"}, auto:{type:"boolean"}}, run:(a) => { const i = cPick(a), v: any = {};
    if (a.mode != null) v.mode = a.mode; if (a.invert != null) v.invert = a.invert; if (Object.keys(v).length) setLook(i, v);
    if (a.auto != null){ const p: any = panes[i]; if (p && p.chart) p.chart.priceScale(p.sc).applyOptions({autoScale:a.auto}); setTimeout(paintScaleBtns, 50); } }},
  "chart.get_settings":{t:"Configurações visuais do gráfico (cores, grade, legenda, margens…)", p:{pane:C_PANE}, run:(a) => ({settings:lookOf(mcpPane(a.pane))})},
  "chart.set_settings":{t:"Mudar configurações visuais do gráfico (chaves de chart.get_settings; só muda o que vier)", p:{pane:C_PANE, settings:{type:"object"}}, req:["settings"], run:(a) => { const i = cPick(a), v: any = {};
    Object.keys(a.settings).forEach((k) => { const d = (DEFAULT_LOOK as any)[k], x = a.settings[k]; if (!cOwn(DEFAULT_LOOK, k) || k === "legendCollapsed") throw new Error("Configuração desconhecida: " + k);
      if (typeof x !== typeof d && !(k === "precision" && typeof x === "number") || typeof x === "number" && !isFinite(x)) throw new Error(k + " precisa ser " + typeof d);
      if (typeof x === "string" && x && (/^#/.test(String(d)) || /color|colour|^bg|^bl[TB]|^col(Up|Down)$/i.test(k)) && !/^(#[0-9a-f]{6}([0-9a-f]{2})?|rgba?\([\d\s.,]+\))$/i.test(x)) throw new Error(k + ": use #rrggbb ou rgba(...)"); v[k] = x; });
    setLook(i, v); return {changed:Object.keys(v)}; }},
  "chart.set_range":{t:"Período visível: últimos N dias (days), entre datas (from, to) ou todo o histórico (all)", p:{pane:C_PANE, days:{type:"number", exclusiveMinimum:0}, from:{type:"string", description:"Data ISO"}, to:{type:"string", description:"Data ISO; padrão: agora"}, all:{type:"boolean"}}, run:async (a) => {
    const f = a.from != null ? Date.parse(a.from) : a.days ? Date.now() - a.days * 864e5 : NaN, to = a.to != null ? Date.parse(a.to) : null; if (!a.all && (!isFinite(f) || (to != null && !(to > f)))) throw new Error("Informe days, from/to (datas ISO, from antes de to) ou all");
    const i = cPick(a), idx = (P.sync.time || P.sync.interval) ? allIdx() : [i]; cPane(i); await Promise.all(idx.map((k: number) => { const p: any = panes[k]; return !p ? null : a.all ? p.showAll() : p.showRange((Date.now() - f) / 1000, to != null ? Math.min(to, Date.now()) : undefined); })); }},
  "chart.scroll":{t:"Rolar o gráfico em velas (negativo = para o passado)", p:{pane:C_PANE, bars:{type:"integer"}}, req:["bars"], run:(a) => { const ts = cPane(cPick(a)).chart.timeScale(); ts.scrollToPosition(ts.scrollPosition() + a.bars, false); }},
  "chart.zoom":{t:"Aproximar ou afastar", p:{pane:C_PANE, direction:{type:"string", enum:["in", "out"]}}, req:["direction"], run:(a) => { cPane(cPick(a)).navAct(a.direction); }},
  /* sem a animação de goRealTime, que desfaria um comando enviado logo depois */
  "chart.go_to_latest":{t:"Ir para a vela mais recente", p:{pane:C_PANE}, run:(a) => { const ts = cPane(cPick(a)).chart.timeScale(); ts.scrollToPosition(+ts.options().rightOffset || 0, false); }},
  "chart.reset_view":{t:"Voltar o zoom, a posição e a escala ao padrão", p:{pane:C_PANE}, run:(a) => { resetView(cPane(cPick(a))); }},
  "chart.compare":{t:"Comparar com outro ativo no mesmo gráfico (a escala passa para %)", off:cNoPine, p:{pane:C_PANE, symbol:{type:"string"}}, req:["symbol"], run:(a) => { const s = mcpSym(a.symbol); if (!feedOf(s)) throw new Error("Ativo sem fonte de dados no app: " + s); cPick(a); addCompare(s); }},
  /* indicadores */
  "indicator.get":{t:"Entradas e valores atuais de um indicador do gráfico", p:{pane:C_PANE, index:C_IND}, req:["index"], run:async (a) => { const [i, ind] = cInd(a), pn: any = panes[i], c = cCtx(i, ind), k = pn && pn.bars.length ? pn.bars.length - 1 : -1; let vals: any[] = [];
    const bi = pn && (pn.indSeries || []).find((x: any) => x.ind === ind); if (bi) vals = bi.outs.map((o: any) => ({name:o.name || indTitle(ind), value:cNum(o.v && o.v[k])}));
    else if (c && c.legend && !c.err) try { vals = c.legend(k).filter((o: any) => !o.msg).map((o: any) => ({name:o.name, value:cNum(o.v)})); } catch(e) {}
    return {name:indTitle(ind), hidden:!!ind.hidden, error:c && c.err || undefined, values:vals, inputs:await cInputs(ind), strategy_properties:ind.type === "pine" && stCallRange(ind.params.src) ? Object.assign(stPropsOf(ind.params.src), ind.params.props || {}) : undefined}; }},
  "indicator.set":{t:"Mudar entradas (pelo id ou nome dado em indicator.get), propriedades da estratégia ou mostrar/ocultar um indicador", p:{pane:C_PANE, index:C_IND, inputs:{type:"object"}, strategy_properties:{type:"object"}, hidden:{type:"boolean"}}, req:["index"], run:async (a) => { const [i, ind] = cInd(a), M = await cInputs(ind), v: any = {}, pr: any = {};
    Object.keys(a.inputs || {}).forEach((k) => { const same = M.filter((m) => m.name === k), m = M.find((x) => x.id === k) || (same.length === 1 ? same[0] : null); if (!m) throw new Error((same.length ? "Há mais de uma entrada com o nome " + k + ": use o id" : "Entrada desconhecida: " + k) + " (veja indicator.get)"); v[m.id] = cInputVal(m, a.inputs[k]); });
    if (a.strategy_properties){ if (ind.type !== "pine" || !stCallRange(ind.params.src)) throw new Error("Este indicador não é uma estratégia");
      Object.keys(a.strategy_properties).forEach((k) => { const d = ST_PROPS.find((x) => x[0] === k), x = a.strategy_properties[k]; if (!d || (d[1] === "num" ? typeof x !== "number" || !isFinite(x) : !/^strategy\.(fixed|cash|percent_of_equity|commission\.(percent|cash_per_contract|cash_per_order))$/.test(x))) throw new Error("Propriedade inválida: " + k); pr[k] = x; }); }
    if (!(P.slots[i].inds || []).includes(ind)) throw new Error("O gráfico mudou; tente de novo");
    if (ind.type === "pine"){ ind.params.inputs = Object.assign({}, ind.params.inputs, v); if (Object.keys(pr).length) ind.params.props = Object.assign({}, ind.params.props, pr); delete ind.params._inTxt; } else Object.assign(ind.params, v);
    if (a.hidden != null) ind.hidden = a.hidden; applyInds(false, i); return {changed:Object.keys(v).concat(Object.keys(pr))}; }},
  "indicator.templates":{t:"Modelos de indicadores salvos", run:() => ({templates:indSets().map((s: any) => ({name:s.name, indicators:s.inds.length}))})},
  "indicator.apply_template":{t:"Aplicar um modelo de indicadores ao gráfico (troca os indicadores que estão nele)", p:{pane:C_PANE, name:C_NAME}, req:["name"], run:(a) => { const s = indSets().find((x: any) => x.name === a.name); if (!s) throw new Error("Modelo não encontrado (veja indicator.templates)"); const i = cPick(a); P.slots[i].inds = JSON.parse(JSON.stringify(s.inds)); applyInds(false, i); }},
  "indicator.save_template":{t:"Salvar os indicadores do gráfico como modelo novo", p:{pane:C_PANE, name:C_NAME}, req:["name"], run:(a) => { const L = P.slots[mcpPane(a.pane)].inds || []; if (!L.length) throw new Error("O gráfico não tem indicadores"); if (indSets().some((x: any) => x.name === a.name)) throw new Error("Já existe um modelo com esse nome");
    indSets().push({name:a.name, inds:JSON.parse(JSON.stringify(L)).map((c: any) => { if (c.params) delete c.params.alertId; return c; })}); save(); }},
  "indicator.clear":{t:"Remover todos os indicadores do gráfico", D:true, p:{pane:C_PANE}, run:(a) => { const i = cPick(a), n = (P.slots[i].inds || []).length; P.slots[i].inds = []; save(); remount([i]); return {removed:n}; }},
  /* Pine e estratégias */
  "pine.list":{t:"Meus scripts Pine", off:cNoPine, run:() => ({scripts:pnScripts().map((s: any) => ({id:s.id, name:s.name, kind:fxCat(s.name, s.src) === "strat" ? "strategy" : "indicator", updated:cIso(+s.updated || null)}))})},
  "pine.get":{t:"Código de um script meu", off:cNoPine, p:{id:{type:"string"}}, req:["id"], run:(a) => { const s = cScript(a.id); return {id:s.id, name:s.name, source:s.src}; }},
  "pine.save":{t:"Salvar um script Pine v6: novo, ou o de um id (atualiza todos os gráficos que o usam; a versão anterior fica no histórico). Para pôr no gráfico, use add_indicator com id \"mine:<id>\"", off:cNoPine, p:{id:{type:"string"}, name:{type:"string", maxLength:80}, source:{type:"string", maxLength:500000}}, req:["source"], run:cSaveScript},
  "pine.open_editor":{t:"Abrir um script meu no editor", off:cNoPine, p:{id:{type:"string"}}, req:["id"], run:(a) => { const s = cScript(a.id), ta = $("pnCode"); if (pnDirty() && ta && ta.value.trim()) throw new Error("O editor tem um código que a pessoa ainda não salvou"); pnLoad({id:s.id, name:s.name, src:s.src, kind:"mine"}); store.pineOpen = true; syncSide(); save(); setTimeout(pinePanelRefresh, 0); }},
  "pine.delete":{t:"Excluir um script meu", D:true, off:cNoPine, p:{id:{type:"string"}}, req:["id"], run:(a) => { const s = cScript(a.id); pnDelete(s.id); if (pnCur && pnCur.id === s.id){ pnCur = {kind:"new", name:s.name, src:$("pnCode").value}; store.pineCur = null; } pnHead(); buildFx(); return {deleted:s.name}; }},
  "strategy.report":{t:"Resultado do testador de uma estratégia do gráfico: estatísticas e últimas negociações", off:cNoPine, p:{pane:C_PANE, index:C_IND, trades:{type:"integer", minimum:0, maximum:500, default:20}}, req:["index"], run:async (a) => { const [i, ind] = cInd(a); if (ind.type !== "pine" || !stCallRange(ind.params.src)) throw new Error("Este indicador não é uma estratégia"); if (ind.hidden) throw new Error("A estratégia está oculta: mostre-a com indicator.set");
    const c = await cWait(() => { const x = cCtx(i, ind); return x && (x.err || x.strat) ? x : null; }, 45000); if (!c) throw new Error("A estratégia ainda está rodando; tente de novo"); if (c.err) throw new Error("Erro no script: " + c.err);
    const s: any = stStats(c.strat, c.stBars), n = a.trades == null ? 20 : a.trades, T = stTrades(s), B = c.stBars || [];
    return {name:indTitle(ind), symbol:P.slots[i].symbol, interval:P.slots[i].interval, from:B.length ? cIso(B[0].t) : null, to:B.length ? cIso(B[B.length - 1].t) : null,
      stats:{initial_capital:s.cap, net_profit:cNum(s.net), net_profit_pct:cNum(s.netPct), max_drawdown:cNum(s.dd), max_drawdown_pct:cNum(s.ddPct), trades:s.cl.length, wins:s.wins.length, losses:s.loss.length, win_rate_pct:s.cl.length ? cNum(s.wins.length / s.cl.length * 100) : null,
        profit_factor:cNum(s.pf), expectancy:cNum(s.expect), commission:cNum(s.comm), buy_hold_pct:cNum(s.bhPct), long_profit:cNum(s.long), short_profit:cNum(s.short), open_profit:cNum(s.openPnl)},
      trades:n ? T.slice(-n).map(({n: k, x, open}: any) => ({n:k, side:x.size > 0 ? "long" : "short", size:cNum(Math.abs(x.size)), entry:cIso(x.entry_time), entry_price:cNum(x.entry_price), exit:open ? null : cIso(x.exit_time), exit_price:open ? null : cNum(x.exit_price), profit:cNum(x.profit)})) : []}; }},
  /* desenhos */
  "drawing.undo":{t:"Desfazer a última mudança nos desenhos do ativo do gráfico", p:{pane:C_PANE}, run:(a) => { cPick(a); if (!histGo(-1)) throw new Error("Não há o que desfazer"); }},
  "drawing.redo":{t:"Refazer", p:{pane:C_PANE}, run:(a) => { cPick(a); if (!histGo(1)) throw new Error("Não há o que refazer"); }},
  "drawing.select_tool":{t:"Escolher uma ferramenta de desenho para a pessoa usar (cursor solta a ferramenta)", p:{tool:{type:"string", enum:["cursor"].concat(Object.keys(TOOL_NAMES).filter((k) => TD[k]))}}, req:["tool"], run:(a) => { setTool(a.tool); }},
  "drawing.visibility":{t:"Mostrar ou esconder desenhos e indicadores nos gráficos", p:{drawings:{type:"boolean"}, indicators:{type:"boolean"}}, run:(a) => { setHide({draw:a.drawings == null ? null : !a.drawings, ind:a.indicators == null ? null : !a.indicators}); return {drawings:!drawHidden, indicators:!indHidden}; }},
  "drawing.magnet":{t:"Ímã dos desenhos", p:{mode:{type:"string", enum:["off", "weak", "strong"]}}, req:["mode"], run:(a) => { store.magnet = a.mode !== "off"; if (store.magnet) store.magnetMode = a.mode; save(); const b = $("tMag"); if (b) b.classList.toggle("active", store.magnet); }},
  /* alertas */
  "alert.create_from_indicator":{t:"Criar alerta com as chamadas de alert() de um script do gráfico", p:{pane:C_PANE, index:C_IND, name:{type:"string", maxLength:80}}, req:["index"], run:(a) => { const [i, ind] = cInd(a); if (!IND_ALERT_TYPES.includes(ind.type)) throw new Error("Só scripts Pine aceitam este alerta; para preço, use create_price_alert");
    if (ind.type === "pine" && !/\balert(condition)?\s*\(/.test(ind.params.src || "")) throw new Error("Este script não tem alert() nem alertcondition()");
    if (typeof planAllowAlert === "function" && !planAllowAlert("script")) throw new Error("Limite do plano para alertas de script"); const D: any = alDef(), sl = P.slots[i];
    const x: any = {id:uid(), created:Date.now(), armedAt:Date.now(), kind:"ind", symbol:sl.symbol, interval:sl.interval, title:indTitle(ind), ind:indSnap(ind), name:a.name || indAlertName(indTitle(ind)), expires:null, app:D.app !== false, telegram:D.telegram !== false, noSym:true, noSymV:1,
      sound:D.sound || store.notify.soundName || "bell", soundOn:D.soundOn !== false, repeat:D.repeat || 1, cloud:typeof Cloud !== "undefined" && Cloud.on(), hook:null, active:true};
    store.alerts.unshift(x); ind.params.alertId = String(x.id); indAlertsSync(); alDone(x); return {id:String(x.id), name:alertName(x), cloud:x.cloud}; }},
  "alert.edit":{t:"Mudar um alerta de preço (ou o nome de qualquer alerta)", p:{id:{type:"string"}, price:{type:"number", exclusiveMinimum:0}, condition:{type:"string", enum:["cross", "up", "down"]}, note:{type:"string", maxLength:200}, once:{type:"boolean"}, name:{type:"string", maxLength:80}}, req:["id"], run:(a) => { const x = cAlert(a.id);
    if (x.kind === "ind" && ["price", "condition", "note", "once"].some((k) => a[k] != null)) throw new Error("Em alerta de indicador só dá para mudar o nome");
    if (a.price != null){ x.price = a.price; x.armedAt = Date.now(); } if (a.condition) x.cond = a.condition; if (a.note != null) x.note = a.note; if (a.once != null) x.once = a.once; if (a.name != null) x.name = a.name; alDone(x); }},
  "alert.set_active":{t:"Pausar ou reativar um alerta", p:{id:{type:"string"}, active:{type:"boolean"}}, req:["id", "active"], run:(a) => { const x = cAlert(a.id); if (a.active) alRestart(x); else { x.active = false; x.stopReason = "manual"; alDone(x); } if (!!x.active !== a.active) throw new Error("Limite do plano para alertas ativos"); }},
  "alert.pause_all":{t:"Pausar todos os alertas", run:() => { alPauseAll(); return {paused:store.alerts.length}; }},
  /* da nuvem, só o que é de um alerta conhecido: o registro da conta também pode ter avisos de operações na corretora */
  "alert.log":{t:"Últimos disparos de alertas", p:{limit:{type:"integer", minimum:1, maximum:200, default:30}}, run:(a) => ({fired:alLogAll().filter((l: any) => !l.cloud || l.aid).sort((x: any, y: any) => (+y.t || 0) - (+x.t || 0)).slice(0, a.limit || 30).map((l: any) => ({time:cIso(+l.t || null), text:String(l.text || "").slice(0, 300)}))})},
  "alert.delete_inactive":{t:"Excluir os alertas inativos", D:true, run:() => { const off = store.alerts.filter((x: any) => !alOn(x)); if (off.length) alDeleteInactiveGo(off); return {deleted:off.length}; }},
  /* listas */
  "watchlist.open":{t:"Mostrar uma lista de ativos", p:{name:C_NAME}, req:["name"], run:(a) => { if (!cOwn(store.lists, a.name)) throw new Error("Lista não encontrada (veja list_watchlists)"); useList(a.name); }},
  "watchlist.flag":{t:"Pôr ou tirar a etiqueta colorida de um ativo que está em alguma lista", p:{symbol:{type:"string"}, color:{type:"string", enum:FLAG_ORDER.concat("none")}}, req:["symbol", "color"], run:(a) => { const s = mcpSym(a.symbol); if (!Object.values(store.lists).some((l: any) => l.includes(s))) throw new Error("O ativo não está em nenhuma lista"); if (a.color === "none") delete store.flags[s]; else store.flags[s] = a.color; save(); renderWatchlist(); }},
  "watchlist.delete":{t:"Excluir uma lista de ativos", D:true, p:{name:C_NAME}, req:["name"], run:(a) => { if (!cOwn(store.lists, a.name)) throw new Error("Lista não encontrada (veja list_watchlists)"); if (Object.keys(store.lists).length < 2) throw new Error("É preciso manter pelo menos uma lista"); dropList(a.name); renderListSel(); renderWatchlist(); return {deleted:a.name}; }},
  /* replay */
  "replay.start":{t:"Começar o replay de barras numa data (ou mudar a data do replay)", off:cNoReplay, p:{pane:C_PANE, date:{type:"string", description:"Data ISO da última vela visível"}}, req:["date"], run:async (a) => { const ms = Date.parse(a.date); if (!isFinite(ms) || ms >= Date.now()) throw new Error("Data inválida ou no futuro"); const p = cPane(cPick(a));
    if (p.rp) cRp.rpExit(p); if (p.raw[0].t > ms) await p.showRange((Date.now() - ms) / 1000 + ivSec(p.slot.interval) * 300);
    let k = -1; for (let j = 0; j < p.raw.length && p.raw[j].t <= ms; j++) k = j; if (k < 1) throw new Error("Este gráfico não tem histórico até essa data"); cRp.rpStart(p, k); if (!p.rp) throw new Error("Escolha uma data mais antiga"); return cReplayOut(p); }},
  "replay.step":{t:"Avançar velas no replay", off:cNoReplay, p:{pane:C_PANE, bars:{type:"integer", minimum:1, maximum:500, default:1}}, run:(a) => { const p = cReplay(a); if (p.rp.playing) cRp.rpPlay(p); let n = 0; while (n < (a.bars || 1) && cRp.rpStep(p)) n++; return Object.assign({advanced:n}, cReplayOut(p)); }},
  "replay.play":{t:"Reproduzir ou pausar o replay e mudar a velocidade (velas por segundo)", off:cNoReplay, p:{pane:C_PANE, on:{type:"boolean", default:true}, speed:{type:"number", enum:[0.5, 1, 2, 5, 10]}}, run:(a) => { const p = cReplay(a); if (a.speed) p.rp.speed = a.speed; if (p.rp.playing !== (a.on !== false)) cRp.rpPlay(p); else cRp.rpBar(p); return cReplayOut(p); }},
  "replay.exit":{t:"Sair do replay", off:cNoReplay, p:{pane:C_PANE}, run:(a) => { cRp.rpExit(cReplay(a)); }},
  /* telas do app */
  "app.open_panel":{t:"Abrir um painel lateral", p:{panel:{type:"string", enum:["watchlist", "alerts", "pine", "objects", "calendar"]}}, req:["panel"], run:(a) => { const b: any = document.querySelector('#siderail [data-tab="' + ({watchlist:"wlPane", alerts:"alPane", pine:"pinePane", objects:"objPane", calendar:"ecoPane"} as any)[a.panel] + '"]'); if (!b) throw new Error("Painel indisponível nesta versão"); if (!b.classList.contains("on")) b.click(); }},
  "app.close_panels":{t:"Fechar a lista, o painel lateral e o editor Pine para dar espaço aos gráficos", run:() => { store.sideOpen = false; store.pineOpen = false; syncSide(); save(); }},
  "app.open_window":{t:"Abrir uma janela do app para a pessoa usar", p:{window:{type:"string", enum:["symbol_search", "quick_search", "indicators", "layouts", "chart_settings", "app_settings", "alert_sounds", "shortcuts", "saved_drawings", "whats_new"]}}, req:["window"], run:(a) => { cClose(); ({symbol_search:() => openSearch(""), quick_search:openQuickSearch, indicators:() => $("fxBtn").click(), layouts:openLayoutPicker, chart_settings:() => openCfg(P.selected), app_settings:() => openAppCfg("geral"), alert_sounds:() => openAppCfg("alertas"), shortcuts:openShortcuts, saved_drawings:drawManager, whats_new:openNews} as any)[a.window](); }},
  "app.close_windows":{t:"Fechar as janelas e os menus abertos", run:() => { cClose(); }},
  "app.set_timezone":{t:"Fuso horário dos gráficos (a janela do app recarrega)", p:{timezone:{type:"string", enum:["local", "UTC"].concat(TZ_CITIES.map((z) => z[0]))}}, req:["timezone"], run:(a) => { setTimeZone(a.timezone); return {reloading:true}; }},
  "app.streaming_mode_on":{t:"Ligar o modo transmissão, que esconde os dados pessoais (só a pessoa pode desligar)", run:() => { if (!streamOn()) streamSet(true); }},
  "calendar.events":{t:"Calendário econômico dos EUA", run:() => ({events:(ECO.events() || []).slice().sort((x: any, y: any) => x.t - y.t).map((e: any) => ({time:cIso(e.t), title:e.title, period:e.period || undefined, actual:ecoVal(e, e.actual), forecast:ecoVal(e, e.forecast), previous:ecoVal(e, e.previous)}))})}
};
function cClose(): void { closePops(); closeCtx(); document.querySelectorAll(".modal.open").forEach((m) => m.classList.remove("open")); }

/* ---------- ferramentas ---------- */
/* confere os parâmetros antes de tocar no app; parâmetro desconhecido é erro, para o agente corrigir a chamada */
function cCheck(id: string, c: McpCmd, a: any): any {
  const p = c.p || {}, out: any = {}; if (a == null) a = {}; if (typeof a !== "object" || Array.isArray(a)) throw new Error("'params' precisa ser um objeto");
  const no = (k: string, m: string) => new Error(id + ": " + k + " " + m);
  (c.req || []).forEach((k) => { if (a[k] == null) throw no(k, "é obrigatório"); });
  Object.keys(a).forEach((k) => { if (!cOwn(p, k)) throw no(k, "não existe; aceitos: " + (Object.keys(p).join(", ") || "nenhum")); const v = a[k], s = p[k]; if (v == null) return;
    const ty = Array.isArray(v) ? "array" : typeof v; if (s.type === "integer" ? !Number.isInteger(v) : s.type === "number" ? ty !== "number" || !isFinite(v) : ty !== s.type) throw no(k, "precisa ser " + s.type);
    if (s.enum && !s.enum.includes(v)) throw no(k, "precisa ser um destes: " + s.enum.slice(0, 40).join(", "));
    if (s.minimum != null && v < s.minimum || s.maximum != null && v > s.maximum || s.exclusiveMinimum != null && v <= s.exclusiveMinimum) throw no(k, "está fora do limite");
    if (s.minLength != null && v.trim().length < s.minLength || s.maxLength != null && v.length > s.maxLength) throw no(k, "tem tamanho inválido"); out[k] = v; });
  return out; }
async function cRun(a: any, D: boolean): Promise<any> {
  const id = String(a.command || ""), c = cOwn(MCP_CMDS, id) ? MCP_CMDS[id] : null; if (!c) throw new Error("Comando desconhecido: " + id + " (veja list_commands)");
  if (!!c.D !== D) throw new Error(id + (c.D ? " apaga dados: use run_destructive_command" : " não apaga dados: use run_command"));
  const off = c.off && c.off(); if (off) throw new Error(off);
  const r = await c.run(cCheck(id, c, a.params)); return Object.assign({ok:true}, r || {}); }
const C_RUN = {type:"object", required:["command"], properties:{command:{type:"string", description:"Id dado por list_commands"}, params:{type:"object", description:"Parâmetros do comando"}}};
MCP_TOOLS.push(
  {name:"list_commands", description:"Catálogo do que dá para comandar no app aberto: layouts, grade, tipo e escala do gráfico, período, entradas dos indicadores, scripts Pine, testador de estratégia, alertas, listas, replay e telas. Sem filtro, traz só o id e o título; com group ou query, traz também os parâmetros.",
    inputSchema:{type:"object", properties:{group:{type:"string", enum:[...new Set(Object.keys(MCP_CMDS).map((k) => k.split(".")[0]))]}, query:{type:"string", description:"Palavras do id ou do título"}}}, annotations:{readOnlyHint:true}},
  {name:"run_command", description:"Executa um comando de list_commands no app aberto. Confira antes os parâmetros em list_commands (group ou query).", inputSchema:C_RUN, annotations:{destructiveHint:false}},
  {name:"run_destructive_command", description:"Executa um comando de list_commands marcado com destructive: apaga layout, lista, script, alertas ou indicadores, sem Desfazer. Use só quando a pessoa pediu para apagar.", inputSchema:C_RUN, annotations:{destructiveHint:true}},
  {name:"search_symbols", description:"Procura ativos pelo código ou nome (ex.: btc, petrobras) e devolve no formato CORRETORA:ATIVO usado pelas outras ferramentas.", inputSchema:{type:"object", required:["query"], properties:{query:{type:"string"}, limit:{type:"integer", minimum:1, maximum:50, default:15}}}, annotations:{readOnlyHint:true}}
);
Object.assign(mcpTools, {
  list_commands(a: any){ const q = qsNorm(a.query).split(/\s+/).filter(Boolean), full = !!(a.group || q.length);
    return {commands:Object.keys(MCP_CMDS).filter((id) => (!a.group || id.startsWith(a.group + ".")) && q.every((w: string) => qsNorm(id + " " + MCP_CMDS[id].t).includes(w))).map((id) => { const c = MCP_CMDS[id], off = c.off && c.off();
      return {id, title:c.t, destructive:c.D || undefined, unavailable:off || undefined, params:full ? {type:"object", required:c.req, properties:c.p || {}} : undefined}; })}; },
  run_command:(a: any) => cRun(a, false),
  run_destructive_command:(a: any) => cRun(a, true),
  async search_symbols(a: any){ const raw = String(a.query || "").trim(), q = raw.toUpperCase().replace(/\s+/g, ""), n = Math.min(50, Math.max(1, +a.limit || 15)); if (!q) throw new Error("Informe query");
    await Promise.race([loadUniverse(), new Promise((r) => setTimeout(r, 8000))]);
    if (IS_APP && q.length > 1 && !q.includes(":")){ yahooSearch(raw); await cWait(() => yhHits.q === q, 3000); }
    const inList = new Set<string>(currentList()), all = new Set<string>((universe || []).concat(...Object.values(store.lists)).filter((s: string) => !s.startsWith("###")));
    return {symbols:[...all].map((s) => [symScore(s, q, raw, inList), s] as [number | undefined, string]).filter((x) => x[0] !== undefined).sort((x, y) => x[0] - y[0] || x[1].length - y[1].length).slice(0, n).map(([, s]) => ({symbol:s, name:fullName(s) || symInfo(s).name}))}; }
});
