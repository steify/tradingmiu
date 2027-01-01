/* ======================================================================
   Configurações do gráfico (janela grande, com abas; pode aplicar a todos)
   ====================================================================== */
/* 0.51.0: mesmas abas, ordem e nomes das configurações do TradingView (Símbolo, Linha de status, Escalas e linhas, Tela,
   Alertas, Eventos). Tipos: bool, color, sel, num, boolc (caixa + cor), multi (várias caixas numa linha), side (lado da escala);
   chaves com "$" são do app (store), não do gráfico: aplicadas no Ok. */
/* aba Símbolo: as opções mudam com o tipo de gráfico, como no TradingView (0.51.1, Bloco B) */
const CFG_SRC = [["open","Abertura"],["high","Máxima"],["low","Mínima"],["close","Fechamento"],["hl2","(Máx + Mín)/2"],["hlc3","(Máx + Mín + Fch)/3"],["ohlc4","(Abr + Máx + Mín + Fch)/4"]];
function cfgSymFields(st?){
  const candle = (ttl?, prev?, real?) => [["h", ttl]].concat(real ? [["haReal","Preços reais na escala (em vez do preço Heikin Ashi)","bool"]] : [], prev ? [["prevColor","Colorir barras pelo fechamento anterior","bool"]] : [],
    [["up","Corpo de alta","color"],["down","Corpo de baixa","color"],["borderVisible","Bordas","bool"],["borderUp","Borda de alta","color"],["borderDown","Borda de baixa","color"],
     ["wickVisible","Pavios","bool"],["wickUp","Pavio de alta","color"],["wickDown","Pavio de baixa","color"]]);
  const line = (ttl?) => [["h", ttl],["lineSrc","Fonte do preço","sel",CFG_SRC],["lineColor","Linha","color"],["lineWidth","Espessura da linha","sel",[["1","1"],["2","2"],["3","3"],["4","4"]]]];
  const F = st === "bar" ? [["h","Barras"],["prevColor","Colorir barras pelo fechamento anterior","bool"],["hlcBars","Barras HLC (sem a abertura)","bool"],["up","Cor de alta","color"],["down","Cor de baixa","color"],["thinBars","Barras finas","bool"]]
    : st === "hollow" ? candle("Velas vazadas", false)
    : st === "ha" ? candle("Heikin Ashi", true, true)
    : st === "line" ? line("Linha") : st === "linemk" ? line("Linha com marcadores") : st === "step" ? line("Step line")
    : st === "area" ? line("Área").concat([["areaTop","Preenchimento (topo)","color"],["areaBottom","Preenchimento (base)","color"]])
    : st === "baseline" ? [["h","Linha Base"],["lineSrc","Fonte do preço","sel",CFG_SRC],["blTopLine","Linha superior","color"],["blBotLine","Linha inferior","color"],
        ["blTF1","Preenchimento superior (perto da linha)","color"],["blTF2","Preenchimento superior (perto da base)","color"],["blBF1","Preenchimento inferior (perto da base)","color"],["blBF2","Preenchimento inferior (perto da linha)","color"],
        ["lineWidth","Espessura da linha","sel",[["1","1"],["2","2"],["3","3"],["4","4"]]],["blLevel","Nível da base (%)","num"]]
    : st === "columns" ? [["h","Colunas"],["lineSrc","Fonte do preço","sel",CFG_SRC],["colPrev","Colorir barras pelo fechamento anterior","bool"],["colUp","Cor de alta","color"],["colDown","Cor de baixa","color"]]
    : st === "hilo" ? [["h","Máxima-Mínima"],["hiloColor","Corpo","color"]]
    : candle("Velas", true);
  return F.concat([["h","Modificação de dados"],["precision","Precisão","sel",[["auto","Padrão"],["0","Inteiro"],["1","1 casa decimal"],["2","2 casas decimais"],["3","3 casas decimais"],["4","4 casas decimais"],["5","5 casas decimais"],["6","6 casas decimais"],["7","7 casas decimais"],["8","8 casas decimais"]]],
    ["$tz","Fuso horário","tz"],["volume","Volume","bool"]]);
}
const CFG_TABS = [
  ["symbol","Símbolo",[
    ["h","Velas"],["up","Corpo de alta","color"],["down","Corpo de baixa","color"],
    ["borderVisible","Bordas","bool"],["borderUp","Borda de alta","color"],["borderDown","Borda de baixa","color"],
    ["wickVisible","Pavios","bool"],["wickUp","Pavio de alta","color"],["wickDown","Pavio de baixa","color"],
    ["h","Modificação de dados"],["precision","Precisão","sel",[["auto","Padrão"],["0","Inteiro"],["1","1 casa decimal"],["2","2 casas decimais"],["3","3 casas decimais"],["4","4 casas decimais"],["5","5 casas decimais"],["6","6 casas decimais"],["7","7 casas decimais"],["8","8 casas decimais"]]],
    ["$tz","Fuso horário","tz"],
    ["volume","Volume","bool"]], "chart-bar"],
  ["status","Linha de status",[
    ["h","Instrumento"],["legendLogo","Logo","bool"],["legendSym","Título","bool"],["legendTitle","","sel",[["name","Nome"],["ticker","Símbolo"],["both","Símbolo e nome"]]],
    ["legend","Valores do gráfico","bool"],["legendChg","Variação de valores de barra","bool"],["legendVol","Volume","bool"],["legendDay","Variação do último dia","bool"],
    ["h","Indicadores"],["legendInd","Títulos","bool"],["legendInputs","Entradas","bool"],["legendVals","Valores dos indicadores","bool"],["legendLabels","Rótulos dos valores","bool"],
    ["legendBg","Fundo","boolc","legendBgColor"]], "text-align-left"],
  ["scales","Escalas e linhas",[
    ["h","Escala de preço"],["mode","Tipo de escala","sel",[["normal","Regular"],["pct","Percentual"],["idx","Indexada em 100"],["log","Logarítmica"]]],
    ["scaleLeft","Posição das escalas","side"],["invert","Inverter escala","bool"],["priceOnly","Ajuste automático só pelo preço (ignora os indicadores)","bool"],
    ["h","Rótulos e linhas de preço"],["plusBtn","Botão \"+\"","bool"],["countdown","Contagem regressiva do fechamento da vela","bool"],
    ["~sym","Símbolo","multi",[["symLabel","Nome"],["lastLabel","Valor"],["lastLine","Linha"]]],
    ["~ind","Indicadores","multi",[["indNames","Nome"],["indLabels","Valor"]]],
    ["~prev","Fechamento do dia anterior","multi",[["prevLabel","Valor"],["prevLine","Linha"]]],
    ["~hilo","Máxima e mínima","multi",[["hiloLabel","Valor"],["hiloLine","Linha"]]],
    ["h","Escala de tempo"],["tsDow","Dia da semana nos rótulos","bool"],
    ["dateFmt","Formato da data","sel",[["dd/MM/yy","29/09/97"],["dd/MM/yyyy","29/09/1997"],["dd-MM-yy","29-09-97"],["dd-MM-yyyy","29-09-1997"],["dd MMM 'yy","29 set '97"],["dd MMM","29 set"],["MMM 'yy","set '97"],["MMM yyyy","set 1997"],["MMM dd","set 29"],["MMM dd, yyyy","set 29, 1997"],["yyyy-MM-dd","1997-09-29"],["yy-MM-dd","97-09-29"],["yyyy/MM/dd","1997/09/29"],["yy/MM/dd","97/09/29"],["MM/dd/yy","09/29/97"],["MM/dd/yyyy","09/29/1997"]]],
    ["timeFmt","Formato das horas","sel",[["24","24 horas"],["12","12 horas"]]]], "arrows-vertical"],
  ["look","Tela",[
    ["h","Estilo básico do gráfico"],["bg","Fundo","bgPreset"],["bg2","Gradiente até (vazio = cor sólida)","colorOpt"],
    ["gridV","Linhas de grade verticais","boolc","gridColorV"],["gridH","Linhas de grade horizontais","boolc","gridColorH"],
    ["crossColor","Linhas da mira","color"],["crossStyle","Estilo da mira","sel",[["dashed","Tracejada"],["dotted","Pontilhada"],["solid","Contínua"]]],["crossWidth","Espessura da mira","sel",[["1","1"],["2","2"],["3","3"],["4","4"]]],
    ["watermark","Marca d'água com o ativo e o tempo gráfico","bool"],
    ["h","Escalas"],["textColor","Texto","color"],["fontSize","Tamanho do texto","sel",[["8","8"],["10","10"],["11","11"],["12","12"],["13","13"],["14","14"],["16","16"],["18","18"],["20","20"]]],["scaleLine","Linhas","color"],
    ["h","Botões"],["navBtns","Navegação","sel",[["hover","Visível ao passar o mouse"],["always","Sempre visível"],["never","Sempre invisível"]]],
    ["paneBtns","Painel","sel",[["hover","Visível ao passar o mouse"],["always","Sempre visível"],["never","Sempre invisível"]]],
    ["h","Margens"],["marginTop","Superior (%)","num"],["marginBottom","Inferior (%)","num"],["rightOffset","Direita (barras)","num"]], "paint-brush"],
  ["trading","Negociação",[
    ["h","Aparência (conta conectada)"],["trShow","Posições e ordens","bool"],["trPnl","Valor de lucro/prejuízo","bool"],
    ["trPnlPos","Posições","sel",[["money","Dinheiro"],["ticks","Ticks"],["pct","%"]]],["trPnlBr","TP/SL","sel",[["money","Dinheiro"],["ticks","Ticks"],["pct","%"]]],
    ["trExec","Marcas de execução","bool"],["trExecLbl","Rótulos de execução","bool"]], "briefcase"],
  ["alerts","Alertas",[
    ["h","Linhas no gráfico"],["alertLines","Linhas dos alertas","boolc","alertColor"],["alertOnly","Só alertas ativos","bool"],
    ["h","Notificações"],["$sndVol","Volume dos alertas","svol"],["$alAutoHide","Esconder os avisos automaticamente","sbool",false]], "alarm"],
  ["events","Eventos",[
    ["h","Eventos"],["$ecoOn","Eventos econômicos (EUA)","sbool",true],["$ecoFuture","Só eventos futuros","sbool",false],
    ["sessBreaks","Divisões de sessão","boolc","sessColor"],["sessStyle","Estilo das divisões","sel",[["dashed","Tracejada"],["dotted","Pontilhada"],["solid","Contínua"]]]], "calendar"]
];
/* cores guardadas como "#rrggbb" ou "rgba(r,g,b,a)" → [hex, opacidade] para a paleta */
function colParse(c?){ const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)$/i.exec(String(c || "").trim());
  return m ? [toHex(+m[1], +m[2], +m[3]), m[4] == null ? 1 : +m[4]] : [String(c || "#000000"), 1]; }
/* modelos prontos da aba Aparência (fundo e as cores que acompanham: grade, textos, mira) */
const CFG_THEMES = [
  ["Escuro", {bg:"#151924", bg2:"", gridColor:"#2a2e39", textColor:"#b2b5be", crossColor:"#9598a1"}],
  ["Preto", {bg:"#000000", bg2:"", gridColor:"#1c1f26", textColor:"#b2b5be", crossColor:"#9598a1"}],
  ["Grafite", {bg:"#1e222d", bg2:"", gridColor:"#2f3341", textColor:"#b2b5be", crossColor:"#9598a1"}],
  ["Claro", {bg:"#ffffff", bg2:"", gridColor:"#e0e3eb", textColor:"#131722", crossColor:"#787b86"}]];
const cfgTpls = () => (store.cfgTpls && typeof store.cfgTpls === "object") ? store.cfgTpls : (store.cfgTpls = {});
/* Configurações do gráfico: tudo o que é visível tem prévia na hora (Cancelar desfaz), cores com a paleta dos outros menus,
   modelos de fundo (inclui o claro) e "Modelo" para salvar/aplicar todas as abas.
   As configurações do app ficam em painel próprio (openAppCfg). */
function openCfg(i?, tab?){
  if (tab === "app") return openAppCfg();
  select(i);
  const TABS: any[] = CFG_TABS.map((tb?: any) => tb[0] === "symbol" ? [tb[0], tb[1], cfgSymFields(P.slots[i].style), tb[3]] : tb);
  const dlg = $("cfgDlg"), m = $("cfgModal"); dlg.innerHTML = ""; dlg.style.width = "min(760px, 96vw)"; dlg.classList.add("cfg2");
  const KEYS = [...new Set(TABS.flatMap(([, , f]: any) => f.flatMap((x?) => x[0] === "h" || x[0][0] === "$" ? [] : x[2] === "multi" ? x[3].map((o?) => o[0]) : x[2] === "boolc" ? [x[0], x[3]] : [x[0]])))];
  const lk0 = lookOf(i), v: any = {}; KEYS.forEach((k?) => v[k] = lk0[k]);
  if (!v.gridColorV) v.gridColorV = lk0.gridColor; if (!v.gridColorH) v.gridColorH = lk0.gridColor;
  /* cores que seguem as de alta/baixa enquanto não forem escolhidas (Linha Base, Colunas) */
  Object.entries({blTopLine:[lk0.up, 1], blBotLine:[lk0.down, 1], blTF1:[lk0.up, .28], blTF2:[lk0.up, .05], blBF1:[lk0.down, .05], blBF2:[lk0.down, .28], colUp:[lk0.up, .5], colDown:[lk0.down, .5]})
      .forEach(([k, [c, a]]: any) => { if (k in v && !v[k]) v[k] = a === 1 ? c : alpha(c, a); });
  /* opções do app (não do gráfico): valem no Ok */
  const sv: any = {$tz:store.tz || "local", $sndVol:store.sndVol ?? 0.5, $alAutoHide:!!store.alAutoHide, $ecoOn:store.ecoOn !== false, $ecoFuture:!!store.ecoFuture}, sv0 = Object.assign({}, sv);
  /* foto do estado atual para o Cancelar */
  const snap = {all:JSON.parse(JSON.stringify(P.look || {})), slots:P.slots.map((s?) => JSON.parse(JSON.stringify(s.look || {})))};
  const restore = () => { P.look = JSON.parse(JSON.stringify(snap.all)); P.slots.forEach((s?, k?) => s.look = JSON.parse(JSON.stringify(snap.slots[k] || {}))); };
  let allOn = true, tm = 0, cur = tab && tab !== "app" ? tab : "symbol";
  const apply = () => { restore(); if (allOn){ P.look = Object.assign({}, P.look, v); P.slots.forEach((s?) => KEYS.forEach((k?) => { delete s.look[k]; })); } else Object.assign(P.slots[i].look, v); };
  const preview = () => { clearTimeout(tm); tm = setTimeout(() => { apply(); allOn ? render() : remount([i]); }, 90); };
  const h = document.createElement("h3"); h.textContent = t("Configurações do gráfico — {0}", symInfo(P.slots[i].symbol).name); dlg.appendChild(h);
  const tabs = document.createElement("div"); tabs.className = "ctabs"; dlg.appendChild(tabs);
  const body = document.createElement("div"); body.className = "cbody"; dlg.appendChild(body);
  const field = (lab?, el?) => { const f = document.createElement("div"); f.className = "f"; const sp = document.createElement("span"); sp.textContent = lab; f.append(sp, el); return f; };
  const chk = (lab: string, on: boolean, fn: (v: boolean) => void): HTMLElement => { const l = ui.node(ui.check(lab, {on})); l.querySelector("input").onchange = (e?) => fn(e.target.checked); return l; };
  const pickSel = (opts: [string, string][], val: any, fn: (v: string) => void): HTMLElement => { const w = ui.node(ui.select(opts, {value:String(val)})); w.querySelector("select").onchange = (e?) => fn(e.target.value); return w; };
  const colorBtn = (k?) => CK.color(() => colParse(v[k] || DEFAULT_LOOK[k] || "#000000"), (c?, op?) => { v[k] = withOp(c, op == null ? 1 : op); preview(); }, true);
  const build = () => {
    body.innerHTML = "";
    TABS.forEach(([id, , fields]: any) => {
      const pane: any = document.createElement("div"); pane.className = "ctab"; pane.dataset.t = id; pane.style.display = id === cur ? "" : "none"; body.appendChild(pane);
      if (id === "look"){   /* modelos de fundo, como os temas do TradingView */
        const row = document.createElement("div"); row.className = "cthemes";
        CFG_THEMES.forEach(([nm, th]: any) => { const b = document.createElement("button"); b.type = "button"; b.className = "cth" + (String(v.bg).toLowerCase() === th.bg ? " on" : "");
          b.innerHTML = '<i style="background:' + th.bg + ";border-color:" + th.gridColor + '"><s style="background:' + th.textColor + '"></s></i><span>' + escH(t(nm)) + "</span>";
          b.onclick = () => { Object.assign(v, th, {gridColorV:th.gridColor, gridColorH:th.gridColor}); build(); preview(); }; row.appendChild(b); });
        pane.append(ui.node(ui.sec(t("Modelos"))), row);
      }
      fields.forEach(([k, lab, type, opts]) => {
        if (k === "h"){ pane.appendChild(ui.node(ui.sec(t(lab)))); return; }
        if ((k === "$ecoOn" || k === "$ecoFuture") && !IS_APP) return;
        if (type === "boolc"){ const f = document.createElement("div"); f.className = "f fc"; f.append(chk(t(lab), !!v[k], (on) => { v[k] = on; preview(); }), colorBtn(opts)); pane.appendChild(f); return; }
        if (type === "multi"){ const box = document.createElement("span"); box.className = "multi";
          opts.forEach(([kk, ll]) => box.appendChild(chk(t(ll), !!v[kk], (on) => { v[kk] = on; preview(); })));
          pane.appendChild(field(t(lab), box)); return; }
        if (type === "side"){ pane.appendChild(field(t(lab), pickSel([["0", t("Direita")], ["1", t("Esquerda")]], v[k] ? "1" : "0", (x) => { v[k] = x === "1"; preview(); }))); return; }
        if (type === "sbool"){ pane.appendChild(chk(t(lab), !!sv[k], (on) => { sv[k] = on; })); return; }
        if (type === "svol"){ const el = document.createElement("input"); el.type = "range"; el.min = "0"; el.max = "100"; el.value = String(Math.round(sv[k] * 100)); el.className = "vol";
          el.oninput = () => { sv[k] = +el.value / 100; }; pane.appendChild(field(t(lab), el)); return; }
        if (type === "tz"){ const Z: [string, string][] = [["local", t("Fuso do sistema") + " (" + utcLabel(tzOffsetSec("local")) + ")"], ["UTC", t("Horário Universal (UTC)")]];
          TZ_CITIES.map(([z, n]) => ({z, n, o:tzOffsetSec(z)})).sort((a?, b?) => a.o - b.o || a.n.localeCompare(b.n)).forEach((c?) => Z.push([c.z, "(" + utcLabel(c.o) + ") " + c.n]));
          pane.appendChild(field(t(lab), pickSel(Z, sv[k], (x) => { sv[k] = x; }))); return; }
        if (type === "bool"){ pane.appendChild(chk(t(lab), !!v[k], (on) => { v[k] = on; preview(); })); return; }
        let el;
        if (type === "color" || type === "bgPreset") el = colorBtn(k);
        else if (type === "colorOpt"){ el = document.createElement("span"); el.style.cssText = "display:flex;gap:8px;align-items:center";
          let last = v[k] || "#131722"; const cw = chk("", !!v[k], (on) => { v[k] = on ? last : ""; preview(); }), cb = cw.querySelector("input");
          const cbtn = CK.color(() => colParse(v[k] || last), (c?, op?) => { last = withOp(c, op == null ? 1 : op); if (cb.checked){ v[k] = last; preview(); } }, true);
          el.append(cw, cbtn); }
        else if (type === "sel")el = pickSel(opts.map(([val, tx]) => [val, t(tx)]), v[k], (x) => { v[k] = x; preview(); });
        else { el = ui.node(ui.input({type:"number", value:v[k], attrs:{inputmode:"decimal"}})); el.querySelector("input").oninput = (e?) => { const n = parseFloat(e.target.value); if (isFinite(n)){ v[k] = n; preview(); } }; }
        /* sem rótulo: vai ao lado do item anterior (ex.: Título › Nome/Símbolo) */
        if (!lab && pane.lastElementChild){ const prev = pane.lastElementChild; prev.classList.add("withsel"); prev.appendChild(el); return; }
        pane.appendChild(field(t(lab), el));
      });
    });
  };
  TABS.forEach(([id, label, , ic]: any) => { tabs.insertAdjacentHTML("beforeend", ui.btn(t(label), {kind:"quiet", icon:ic, on:false, cls:"u-side", data:{t:id}})); });
  build();
  /* troca de aba: a aba ativa fica sempre visível na barra de abas (centralizada quando dá; a última encosta à direita) */
  const show = (t?, dir?) => {
    tabs.querySelectorAll("button").forEach((b?) => { const o = b.dataset.t === t; b.classList.toggle("on", o); b.setAttribute("aria-pressed", String(o)); });
    cur = t; body.querySelectorAll(".ctab").forEach((p?: any) => { p.style.display = p.dataset.t === t ? "" : "none";
      if (dir && p.dataset.t === t){ p.classList.remove("mIn-l", "mIn-r"); void p.offsetWidth; p.classList.add(dir > 0 ? "mIn-r" : "mIn-l"); setTimeout(() => p.classList.remove("mIn-l", "mIn-r"), 320); } });
    const a: any = tabs.querySelector("button.on");
    if (a) requestAnimationFrame(() => tabs.scrollTo({left:Math.max(0, a.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - a.offsetWidth) / 2), behavior:dir ? "smooth" : "auto"}));
  };
  tabs.addEventListener("click", (e?) => { const b = e.target.closest("button"); if (!b) return; const all = [...tabs.querySelectorAll("button")], cur = all.findIndex((x?) => x.classList.contains("on"));
    show(b.dataset.t, all.indexOf(b) - cur); });
  /* no celular: deslizar para os lados no conteúdo troca de aba */
  let sw = null;
  body.addEventListener("touchstart", (e?) => { sw = e.touches.length === 1 && !e.target.closest("input[type=range],.sl,.cpk,.colorp") ? {x:e.touches[0].clientX, y:e.touches[0].clientY, t:Date.now()} : null; }, {passive:true});
  body.addEventListener("touchend", (e?) => {
    if (!sw) return; const c = e.changedTouches[0], dx = c.clientX - sw.x, dy = c.clientY - sw.y, ok = Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6 && Date.now() - sw.t < 800; sw = null; if (!ok) return;
    const all = [...tabs.querySelectorAll("button")], i = all.findIndex((x?) => x.classList.contains("on")), j = i + (dx < 0 ? 1 : -1);
    if (j >= 0 && j < all.length) show(all[j].dataset.t, dx < 0 ? 1 : -1);
  }, {passive:true});
  show(cur);
  const foot = document.createElement("div");
  foot.innerHTML = '<hr style="border:0;border-top:1px solid var(--border);margin:12px 0 8px">' + ui.check(t("Aplicar a todos os gráficos deste layout"), {id:"cAll", on:true}) +
    '<div class="btns">' + ui.btn(t("Modelo"), {id:"cTpl", icon:"caret-down"}) + '<span style="flex:1"></span>' + ui.btn(t("Cancelar"), {id:"cCancel", kind:"quiet"}) + ui.btn(t("Ok"), {id:"cOk", kind:"main"}) + "</div>";
  dlg.appendChild(foot);
  m.classList.add("open");
  let done = false;
  const close = (keep?) => { if (done) return; done = true; clearTimeout(tm); document.querySelectorAll(".cpop").forEach((p?) => p.remove()); m.classList.remove("open");
    if (keep) apply(); else restore();
    if (keep){ store.sndVol = sv.$sndVol; store.alAutoHide = sv.$alAutoHide; store.ecoFuture = sv.$ecoFuture;
      if (sv.$ecoOn !== sv0.$ecoOn){ store.ecoOn = sv.$ecoOn; try { ECO.refresh(); } catch(e) {} }
      if (sv.$sndVol !== sv0.$sndVol && typeof sndNative === "function") try { sndNative(); } catch(e) {} }
    save(); allOn || !keep ? render() : remount([i]);
    if (keep && sv.$tz !== sv0.$tz) setTimeZone(sv.$tz); };
  $("cAll").onchange = (e?) => { allOn = e.target.checked; preview(); };
  $("cCancel").onclick = () => close(false);
  $("cOk").onclick = () => close(true);
  /* Modelo: salvar todas as abas com um nome, aplicar um salvo ou voltar aos padrões do app */
  $("cTpl").onclick = (e?) => { const r = e.currentTarget.getBoundingClientRect(), T: any = cfgTpls(), names: any[] = Object.keys(T).sort((a?, b?) => a.localeCompare(b, LOCALE));
    menu(r.left, r.top - 8, [[t("Salvar modelo…"), async () => { const nm = await ask(t("Nome do modelo"), names[0] || t("Meu modelo")); if (!nm) return; T[nm] = JSON.parse(JSON.stringify(v)); save(); }],
      [t("Padrões do app"), () => { KEYS.forEach((k?) => v[k] = DEFAULT_LOOK[k]); build(); preview(); }]]
      .concat(names.length ? (["-"] as any[]).concat(names.map((n?) => [n, () => { Object.assign(v, T[n]); build(); preview(); }])) : [])
      .concat(names.length ? ["-", [t("Excluir modelo…"), () => menu(r.left, r.top - 8, names.map((n?) => [t("Excluir {0}", n), () => { delete T[n]; save(); }]))]] : [])); };
}
/* Configurações do app em painel próprio (Perfil, Geral, Alertas e sons, Atualizações, Sobre) — abertas pelo botão "…" ao lado
   dos controles da janela (ou pelo menu no celular). Sair / excluir a conta ficam em Perfil. */
/* Configurações › Sobre. Os repositórios ainda são privados: quando abrirem, revisar os links
   (issues/estrela vão para o repositório público). */
const ABOUT_LINKS = {
  steifyGithub: "https://github.com/steify", steifySite: "https://steify.com",
  miuGithub: "https://github.com/fabianomiu", miuLinkedin: "https://www.linkedin.com/in/fabiano-cabo-59982081/",
  repo: "https://github.com/steify/tradingmiu", playStore: "",   /* preencher quando o app estiver na Play Store */ issues: "https://github.com/steify/tradingmiu/issues/new",
  pix: "0a2a59f0-8537-45da-9417-76c32e55c175",   /* chave aleatória */
  /* carteiras para doação — o endereço ETH vale para as redes EVM (mesmo formato de endereço) */
  wallets: [["BTC", "BC1QH5CJ44H3LXXQY8SHZJVUL98F8RG2KQU6ACLM7U"],
    ["BTC (Lightning)", "lnurl1dp68gurn8ghj7ampd3kx2ar0veekzar0wd5xjtnrdakj7tnhv4kxctttdehhwm30d3h82unvwqhh2mn2w4ehgcnvda3kkdeez4jvdg"],   /* LNURL-pay */ ["ETH / EVM", "0xe9A50C7A6DD42804C87F658Eff20B24a438D30a8"],
    ["SOL", "GScDxh6F1LdTrau8fEB72z4XrkYWxm8pMNSK6ErNWggp"], ["TRON", "TH5fCJ6jDV7BJWt3Pc16qs794fVtRds97q"],
    ["DePix", "VJLH6uWeJKAyDmvd2uBPiFXJWgzYbe8eCkkT9QREacSS5GchDW7tDdJRJL245ukYMre55HfVLxaAwdnW"]]};
/* ---------- doações: QR code e copiar com um clique ---------- */
/** "Pix copia e cola" (BR Code estático do Banco Central, EMV-QRCPS) a partir da chave; o banco mostra o titular real ao confirmar */
function pixPayload(key: string, name = "TRADINGMIU", city = "MOSSORO"): string {
  const f = (id: string, v: string) => id + String(v.length).padStart(2, "0") + v;
  const clean = (x: string, n: number) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().slice(0, n);
  const body = f("00", "01") + f("26", f("00", "br.gov.bcb.pix") + f("01", key)) + f("52", "0000") + f("53", "986") + f("58", "BR") +
    f("59", clean(name, 25)) + f("60", clean(city, 15)) + f("62", f("05", "***")) + "6304";
  let crc = 0xffff;
  for (let i = 0; i < body.length; i++){ crc ^= body.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff; }
  return body + crc.toString(16).toUpperCase().padStart(4, "0");
}
function qrSvg(text: string, px = 232): string {
  const m: boolean[][] = (window as any).tmQR ? (window as any).tmQR(text) : [], n = m.length, q = 4, tot = n + 2 * q;
  let d = ""; m.forEach((row, r) => row.forEach((on, c) => { if (on) d += "M" + (c + q) + " " + (r + q) + "h1v1h-1z"; }));
  return '<svg class="don-qr" viewBox="0 0 ' + tot + " " + tot + '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
}
/** chaves de doação resumidas (começo…fim); a chave inteira aparece ao clicar nela ou no QR code */
/* começo…fim da chave; <i> some no painel lateral estreito (fica 6…4), para nome, chave e botões caberem numa linha */
const donShort = (v: string): string => v.length > 18 ? escH(v.slice(0, 6)) + "<i>" + escH(v.slice(6, 8)) + "</i>…<i>" + escH(v.slice(-6, -4)) + "</i>" + escH(v.slice(-4)) : escH(v);
const donKey = (v: string): string => '<button type="button" class="ab-key" aria-expanded="false" data-addr="' + escH(v) + '" title="' + escH(t("Clique para ver a chave completa")) + '">' + donShort(v) + "</button>";
async function donCopy(v: string): Promise<void> {
  let ok = false;
  try { await navigator.clipboard.writeText(v); ok = true; } catch (_) { try { const ta = document.createElement("textarea"); ta.value = v; document.body.appendChild(ta); ta.select(); ok = document.execCommand("copy"); ta.remove(); } catch (_) {} }
  if (ok) toast(t("Copiado"), v);
}
/** janela com o QR code (para pagar pelo celular quem está no computador) e botões de copiar */
function donQR(label: string, value: string, pix = false): void {
  /* LNURL: no QR em maiúsculas (padrão das carteiras Lightning; QR menor); copiar continua como está */
  const payload = pix ? pixPayload(value) : /^lnurl/i.test(value) ? value.toUpperCase() : value;
  const { body } = railModal("donQrModal", label, "min(380px, 94vw)");
  body.innerHTML = '<div class="don-box">' + qrSvg(payload) +
    '<p class="note">' + escH(t("Aponte a câmera do celular ou o app do banco/carteira para pagar.")) + "</p>" +
    '<code class="don-code ab-click" data-addr="' + escH(value) + '" title="' + escH(t("Clique para copiar")) + '">' + escH(value) + "</code>" +
    '<p class="btns" style="justify-content:center;gap:8px;flex-wrap:wrap">' +
      ui.btn(pix ? t("Copiar chave") : t("Copiar endereço"), {kind:"main", icon:"copy", data:{c:value}}) +
      (pix ? ui.btn(t("Pix copia e cola"), {icon:"copy", data:{c:payload}}) : "") + "</p></div>";
  body.querySelectorAll("[data-c]").forEach((b?) => b.onclick = () => donCopy(b.dataset.c));
  body.querySelectorAll(".ab-click").forEach((b?) => b.onclick = () => donCopy(b.dataset.addr));
}
/* ---------- versão web: baixar o app para o sistema da pessoa (menu da conta; no celular, tela Perfil) ---------- */
const DL_LATEST = "https://github.com/steify/tradingmiu/releases/latest";
/** [plataforma na API, nome]; null = sistema sem app publicado (iPhone, iPad, Chromebook…) */
function dlPlat(): [string, string] | null {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return ["android", "Android"];
  if (/iPhone|iPad|iPod|CrOS/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return null;   /* o iPad se apresenta como Mac */
  return /Windows/i.test(ua) ? ["windows", "Windows"] : /Macintosh/i.test(ua) ? ["macos", "macOS"] : /Linux/i.test(ua) ? ["linux", "Linux"] : null;
}
function dlRow(): string {
  const p = IS_APP ? null : dlPlat(); if (!p) return "";
  return '<a class="upd-row dl-app" target="_blank" rel="noopener" href="' + DL_LATEST + '">' + ph("download-simple") + "<span><b>" + escH(t("Baixar o app para {0}", p[1])) + "</b><small>" + escH(t("Versão mais recente")) + "</small></span></a>";
}
/** o servidor só vale se já tiver esta versão ou mais nova; senão o link continua na página de versões do GitHub */
const verGte = (a: string, b: string): boolean => { const x = a.split(".").map((n) => parseInt(n, 10)), y = b.split(".").map((n) => parseInt(n, 10)); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return true; };
let dlItems: Promise<any[]> | null = null;
function dlFill(root: ParentNode): void {
  const a = root.querySelector<HTMLAnchorElement>("a.dl-app"), p = dlPlat(); if (!a || !p) return;
  if (!dlItems) dlItems = fetch(((window.tmAuth && tmAuth.api) || (location.origin === "https://tradingmiu.steify.com" ? "/api" : "https://tradingmiu.steify.com/api")) + "/app/downloads").then((r) => r.json()).then((j) => (j && j.items) || []).catch(() => { dlItems = null; return []; });
  dlItems.then((l) => { const it = l.find((x) => x.platform === p[0]); if (!it || !it.url || !verGte(String(it.version || ""), window.TM_VER || "")) return;
    a.href = it.url; a.querySelector("small")!.textContent = t("Versão {0}", it.version); });
}
/* 0.46.4: "Sobre" também abre como painel lateral pelo botão da barra direita */
function renderAbout(pn?){
      const L = ABOUT_LINKS, lnk = (u?, txt?) => '<a href="' + escH(u) + '" target="_blank" rel="noopener">' + escH(txt) + '</a>';
      /* no painel lateral estreito fica só o nome ("fabianomiu"), sem quebrar no meio; o endereço inteiro está no title */
      const lnkS = (u: string) => { const m = /^https:\/\/(?:www\.)?(.*\/)([^/]+)\/?$/.exec(u) || ["", "", u]; return '<a href="' + escH(u) + '" title="' + escH(u) + '" target="_blank" rel="noopener"><i>' + escH(m[1]) + '</i>' + escH(m[2]) + '</a>'; };
      const row = (ic?, lab?, html?) => '<div class="ab-row">' + ph(ic) + '<span class="ab-l">' + escH(lab) + '</span><span class="ab-v">' + html + '</span></div>';
      pn.innerHTML = ui.sec("TradingMiu") + '<div class="note">' + escH(t("Versão {0}", window.TM_VER || "")) + '</div>' +
        ui.sec(t("Downloads")) + '<div class="note" id="pubDl">' + escH(t("Carregando…")) + '</div><p class="btns" style="margin-top:10px">' + ui.btn(t("Página de downloads"), {id:"abDl", icon:"download-simple"}) + '</p>' +
        /* contatos */
        ui.sec(t("Contatos")) + '' +
        '<div class="ab-sub">Steify</div>' + row("github-logo", "GitHub", lnkS(L.steifyGithub)) + row("globe-simple", t("Site"), lnk(L.steifySite, L.steifySite.replace("https://", ""))) +
        '<div class="ab-sub">Miu</div>' + row("github-logo", "GitHub", lnkS(L.miuGithub)) +
          (L.miuLinkedin ? row("linkedin-logo", "LinkedIn", lnkS(L.miuLinkedin)) : "") +
        /* 0.53.7: o feedback saiu daqui — fica só no botão Reportar problema (problema, sugestão ou mensagem) */
        ui.btn(t("Reportar problema ou enviar sugestão"), {id:"abReport", icon:"bug", cls:"u-gap"}) +
        /* doação (Pix e carteiras) */
        ui.sec(t("Apoie o projeto")) + '<div class="note">' + escH(t("O TradingMiu é feito por uma equipe pequena. Se está gostando do app, considere apoiar o projeto dando uma estrela no repositório do GitHub ou até fazendo uma doação — isso ajuda a manter os serviços gratuitos para a maior parte dos usuários e os nossos servidores ativos:")) + '</div>' +
          row("star", t("Estrela no GitHub"), lnk(L.repo, t("dar uma estrela"))) +
          row("pix-logo", "Pix", "") + '<div class="ab-ws">' + (L.pix ? '<div class="ab-w"><b>' + escH(t("Chave")) + '</b>' + donKey(L.pix) + ui.icon("qr-code", "QR code", {sm:true, cls:"ab-qr", data:{qr:"Pix", pix:1, addr:L.pix}}) + ui.icon("copy", t("Copiar"), {sm:true, cls:"ab-copy", data:{addr:L.pix}}) + "</div>" : "<i>" + escH(t("em breve")) + "</i>") + "</div>" +
          row("currency-btc", t("Carteiras cripto"), "") + (L.wallets && L.wallets.length ? '<div class="ab-ws">' + L.wallets.map((w?) => '<div class="ab-w"><b>' + escH(w[0]) + '</b>' + donKey(w[1]) + ui.icon("qr-code", "QR code", {sm:true, cls:"ab-qr", data:{qr:w[0], addr:w[1]}}) + ui.icon("copy", t("Copiar"), {sm:true, cls:"ab-copy", data:{addr:w[1]}}) + "</div>").join("") + "</div>" : '<div class="ab-ws"><i>' + escH(t("em breve")) + "</i></div>") +
        '<div class="note" style="margin-top:16px">© Steify Soluções Tecnológicas</div>';
      pn.querySelectorAll(".ab-copy").forEach((b?) => b.onclick = () => donCopy(b.dataset.addr));
      pn.querySelectorAll(".ab-key").forEach((b?) => b.onclick = () => { const o = b.classList.toggle("open"); if (o) b.textContent = b.dataset.addr; else b.innerHTML = donShort(b.dataset.addr); b.setAttribute("aria-expanded", String(o)); });
      pn.querySelectorAll(".ab-qr").forEach((b?) => b.onclick = () => donQR(b.dataset.qr, b.dataset.addr, b.dataset.pix === "1"));
      const dl = pn.querySelector("#abDl"); if (dl) dl.onclick = () => window.open("https://tradingmiu.steify.com/downloads", "_blank", "noopener");
      const ar = pn.querySelector("#abReport"); if (ar) ar.onclick = () => { const m = $("appCfgModal"); if (m) m.remove(); openReport(); };
      const api = (window.tmAuth && tmAuth.api) || (location.origin === "https://tradingmiu.steify.com" ? "/api" : "https://tradingmiu.steify.com/api");
      fetch(api + "/app/downloads").then((r?) => r.json()).then((j?) => {
        const el = pn.querySelector("#pubDl");
        const items = ((j && j.items) || []).filter((it?) => it.platform !== "windows_zip");   /* o ZIP saiu: o Windows tem o instalador */
        if (!items.length){ el.textContent = t("Nenhum instalador publicado no servidor."); return; }
        el.replaceChildren(...items.map((it?) => {
          const p = document.createElement("p");
          const a = document.createElement("a");
          a.href = it.url; a.target = "_blank"; a.rel = "noopener";
          a.textContent = (it.platform === "windows" ? "Windows" : it.label || it.platform) + " - " + t("Versão {0}", it.version);
          p.appendChild(a);
          return p;
        }));
      }).catch(() => { const el = pn.querySelector("#pubDl"); if (el) el.textContent = t("Não foi possível verificar: {0}", "offline"); });
}
function openAppCfg(sec?){
  /* 0.46.5: conta promovida a admin com o app aberto — a aba Administração aparece sem reiniciar */
  if (window.tmAuth && tmAuth.refreshMe && !(openAppCfg as any).chk){ (openAppCfg as any).chk = 1; tmAuth.refreshMe().then((ch?) => { (openAppCfg as any).chk = 0; if (ch && document.getElementById("appCfgModal")) openAppCfg(sec); }); }
  let m = $("appCfgModal"); if (m) m.remove();
  m = document.createElement("div"); m.id = "appCfgModal"; m.className = "modal open";
  const dlg = document.createElement("div"); dlg.className = "dlg appcfg"; m.appendChild(dlg); document.body.appendChild(m);
  dlg.style.width = "min(780px, 96vw)";
  dlg.innerHTML = '<h3>' + escH(t("Configurações")) + '</h3><div class="ab"><nav class="anav"></nav><div class="cbody apane"></div></div>';
  const nav = dlg.querySelector(".anav"), body = dlg.querySelector(".apane");
  const close = () => { m.classList.remove("open"); setTimeout(() => m.remove(), 0); };
  m.addEventListener("mousedown", (e?) => { if (e.target === m) close(); });
  m.addEventListener("keydown", (e?) => { if (e.key === "Escape") close(); });
  const SECS = [["perfil", t("Perfil"), "user"], ["plano", t("Plano"), "rocket-launch"], ["geral", t("Geral"), "gear"], ["alertas", t("Alertas e sons"), "alarm"]]
    .concat(IS_APP && window.mgApi && window.mgApi.updGet ? [["upd", t("Atualizações"), "arrow-clockwise"]] : [])
    .concat(window.tmAuth && tmAuth.isAdmin && tmAuth.isAdmin() ? [["admin", t("Administração"), "shield-check"]] : [])
    .concat([["sobre", t("Sobre"), "info"]]);
  const show = (id?) => { nav.querySelectorAll("button").forEach((b?) => { b.classList.toggle("on", b.dataset.s === id); b.setAttribute("aria-pressed", String(b.dataset.s === id)); }); body.innerHTML = ""; const pn = document.createElement("div"); body.appendChild(pn); SEC[id](pn); };
  const SEC = {
    perfil: (pn?) => { pn.innerHTML = '<div id="acctSumD"></div>';
      if (window.tmAuth && tmAuth.fillAccount) tmAuth.fillAccount(pn.querySelector("#acctSumD"));
      if (window.tmAuth && tmAuth.user){ const d = document.createElement("div"); d.className = "adel";
        d.innerHTML = '<details class="adel-box"><summary>' + ph("warning") + "<span>" + escH(t("Zona de perigo")) + '</span></summary><div class="adel-in"><b>' + escH(t("Excluir conta")) + '</b><div class="note">' + escH(t("Apaga a conta e tudo o que está nela no servidor: layouts sincronizados, alertas na nuvem, aparelhos, Telegram e registro de disparos. Não dá para desfazer.")) + "</div>" + ui.btn(t("Excluir conta…"), {id:"acctDel", kind:"bad", icon:"trash"}) + "</div></details>";
        pn.appendChild(d); d.querySelector("#acctDel").onclick = () => tmAuth.deleteAccount && tmAuth.deleteAccount(); } },
    geral: (pn?) => {
      let saved = null; try { saved = localStorage.getItem("tm-lang"); } catch(e) {}
      pn.innerHTML = ui.sec(t("Idioma")) + ui.field(t("Idioma do app"), ui.select([["", t("Automático (idioma do aparelho)")] as [string, string]].concat(LANGS.map(([c, n]) => [c, n])), {id:"langSel", value:saved && LANGS.some((x?) => x[0] === saved) ? saved : ""}), {row:true}) +
        (IS_APP && window.mgApi.autostartGet ? ui.sec(t("Inicialização")) + ui.toggle(t("Iniciar o TradingMiu junto com o sistema"), {id:"autoStart"}) + '<div class="note">' + escH(t("Ao abrir, o app restaura todas as janelas e abas que estavam abertas.")) + "</div>" : "") +
        (IS_APP ? ui.sec(t("Eventos econômicos")) + ui.toggle(t("Mostrar no gráfico os eventos de alta importância dos EUA (CPI, PCE, juros do Fed, payroll…)"), {id:"ecoOn"}) : "") +
        (window.TmAndroid && TmAndroid.setKeepScreenOn ? ui.sec(t("Tela")) + ui.toggle(t("Manter a tela ligada com o app aberto"), {id:"keepOn"}) : "") +
        /* 0.53.7: layout de telas grandes (Samsung DeX, tablets) */
        (window.TmAndroid && TmAndroid.setLayout ? ui.sec(t("Layout do app")) + ui.field(t("Layout"), ui.select([["auto", t("Automático (tela grande no DeX e em tablets)")], ["phone", t("Celular")], ["big", t("Tela grande (como no computador)")]], {id:"layoutSel"}), {row:true}) : "") +
        (window.TmAndroid && TmAndroid.autoDiag ? ui.sec("Android Auto") + '<div id="aaBox" class="note"></div>' + ui.btn(t("Abrir configurações do Android Auto"), {id:"aaOpen"}) : "");
      { const lsel = pn.querySelector("#layoutSel"); if (lsel){ try { lsel.value = String(TmAndroid.getLayout()).split(":")[0]; } catch(e) {} lsel.onchange = () => TmAndroid.setLayout(lsel.value); } }
      const ls = pn.querySelector("#langSel");
      if (typeof streamCfgBox === "function") streamCfgBox(pn); if (typeof mcpCfgBox === "function") mcpCfgBox(pn);
      ls.onchange = () => { try { if (ls.value) localStorage.setItem("tm-lang", ls.value); else localStorage.removeItem("tm-lang"); if (allowStoreWrite()) localStorage.setItem(KEY, JSON.stringify(store)); } catch(e) {} location.reload(); };
      const as = pn.querySelector("#autoStart");
      if (as){ window.mgApi.autostartGet().then((x?) => { as.checked = !!x; }); as.onchange = () => window.mgApi.autostartSet(as.checked).then((x?) => { as.checked = !!x; }); }
      const eo = pn.querySelector("#ecoOn"); if (eo){ eo.checked = store.ecoOn !== false; eo.onchange = () => { store.ecoOn = eo.checked; save(); ECO.refresh(); }; }
      /* 0.47.1: diagnóstico e passo a passo para app instalado fora da Play Store */
      const aa = pn.querySelector("#aaBox"); if (aa){ let d: any = {}; try { d = JSON.parse(TmAndroid.autoDiag() || "{}"); } catch(e) {}
        const ok = (b?) => b ? "✅" : "❌", last = +d.lastCar ? new Date(+d.lastCar).toLocaleString() : t("nunca");
        aa.innerHTML = "<div>" + ok(d.aa) + " " + escH(d.aa ? t("App Android Auto instalado ({0})", d.aaVer || "?") : t("App Android Auto não encontrado neste celular")) + "</div>" +
          "<div>" + ok(d.svc) + " " + escH(t("Serviço do TradingMiu para o carro ativo")) + "</div>" +
          "<div>" + (+d.lastCar ? "✅" : "⚠️") + " " + escH(t("Última conexão do carro com o TradingMiu: {0}", last)) + "</div>" +
          '<ol style="padding-left:18px;margin:8px 0">' + [t("Instalado fora da Play Store, o Android Auto esconde o app até você liberar: abra o Android Auto (botão abaixo) › role até o fim › toque 10 vezes em \"Versão\" para ligar o modo de desenvolvedor."),
            t("No menu ⋮ › Configurações do desenvolvedor, marque \"Fontes desconhecidas\" (Unknown sources)."),
            t("De volta às configurações do Android Auto › Exibição › Personalizar o inicializador: deixe o TradingMiu marcado."),
            t("Desconecte e conecte o celular ao carro (ou reinicie o Android Auto). O TradingMiu aparece no menu de apps do carro com a lista de cotações, atualizada sozinha."),
            t("Depois de abrir no carro, a linha \"Última conexão do carro\" acima mostra a data — se continuar \"nunca\", o Android Auto ainda está escondendo o app.")].map((x) => "<li>" + escH(x) + "</li>").join("") + "</ol>";
        /* 0.54.4: grade de cartões coloridos (mais ativos por tela) ou lista */
        if (TmAndroid.getCarStyle){ const w = ui.node(ui.field(t("Exibição no carro"), ui.select([["grid", t("Grade de cartões coloridos")], ["list", t("Lista")]], {id:"aaStyle"}), {row:true}));
          aa.parentNode.insertBefore(w, aa); const sel = w.querySelector("#aaStyle") as HTMLSelectElement; sel.value = TmAndroid.getCarStyle() || "grid";
          sel.onchange = () => { TmAndroid.setCarStyle(sel.value); toast("Android Auto", t("Vale na próxima vez que o TradingMiu abrir no carro.")); }; }
        (pn.querySelector("#aaOpen") as HTMLElement).onclick = () => { if (!TmAndroid.openAndroidAuto()) toast("Android Auto", t("Não foi possível abrir o Android Auto.")); };
      }
      const ko = pn.querySelector("#keepOn"); if (ko){ let on = false; try { on = localStorage.getItem("tm-keepon") === "1"; } catch(e) {} ko.checked = on;
        ko.onchange = () => { try { localStorage.setItem("tm-keepon", ko.checked ? "1" : "0"); } catch(e) {} TmAndroid.setKeepScreenOn(ko.checked); }; }
    },
    alertas: (pn?) => {
      const v0 = Math.round((store.sndVol ?? 0.5) * 100), mob = !!window.TmAndroid;
      pn.innerHTML = ui.sec(t("Sons das notificações")) + '<div class="f sndvol"><span>' + escH(t("Volume")) + '</span><span id="sndVolBox"></span>' + ui.icon("play", t("Testar o som"), {id:"sndVolT"}) + "</div>" +
        (mob ? '<div class="note">' + escH(t("No celular, o som sai pelo volume de mídia.")) + '</div>' + ui.toggle(t("Sem som de notificação neste aparelho"), {id:"sndMute"}) : "") +
        ui.btn(t("Notificações de alerta (Telegram, push, webhook)…"), {id:"alCfgGo", icon:"bell"}) +
        /* pausa de alertas por horário */
        ui.sec(t("Pausa de alertas")) + '' +
        ui.toggle(t("Pausar os avisos de alerta num horário"), {id:"qOn"}) +
        '<div class="qrow"><span>' + escH(t("Das")) + "</span>" + ui.input({id:"qFrom", type:"time"}) + "<span>" + escH(t("às")) + "</span>" + ui.input({id:"qTo", type:"time"}) + "</div>" +
        '<div class="qdays" id="qDays"></div>' +
        '<div class="note" id="qNote"></div>';
      let volT = 0; const rp = rangePct(v0, 0, 100, (x?) => { store.sndVol = x / 100; save(); clearTimeout(volT); volT = setTimeout(sndNative, 400); }, "%"); rp.id = "sndVol"; pn.querySelector("#sndVolBox").replaceWith(rp);
      pn.querySelector("#sndVolT").onclick = () => playSound((alDef().sound) || "bell", 1, true);
      const mu = pn.querySelector("#sndMute"); if (mu){ mu.checked = sndMuted(); mu.onchange = () => { try { localStorage.setItem("tm-sndmute", mu.checked ? "1" : "0"); } catch(e) {} sndNative(); }; }
      pn.querySelector("#alCfgGo").onclick = () => { close(); alertPrefs(); };
      {
        const q0 = Object.assign({on:false, from:"22:00", to:"07:00", days:[0, 1, 2, 3, 4, 5, 6] }, store.quiet || {});
        const on = pn.querySelector("#qOn"), fr = pn.querySelector("#qFrom"), to = pn.querySelector("#qTo"), dz = pn.querySelector("#qDays"), nt = pn.querySelector("#qNote");
        on.checked = !!q0.on; fr.value = q0.from; to.value = q0.to;
        const DN = [t("Dom"), t("Seg"), t("Ter"), t("Qua"), t("Qui"), t("Sex"), t("Sáb")], days = new Set(q0.days);
        const put = () => { store.quiet = {on:on.checked, from:fr.value || "22:00", to:to.value || "07:00", days:[...days].sort(), tz:Intl.DateTimeFormat().resolvedOptions().timeZone}; save(); paint(); };
        const paint = () => { [fr, to].forEach((x?) => x.disabled = !on.checked); dz.querySelectorAll("button").forEach((b?) => { b.classList.toggle("on", days.has(+b.dataset.d)); b.setAttribute("aria-pressed", String(days.has(+b.dataset.d))); b.disabled = !on.checked; });
          nt.textContent = on.checked ? (quietNow() ? t("Pausado agora.") + " " : "") + t("Os disparos continuam aparecendo no registro normalmente; só os avisos (cartão, som, Telegram, push) ficam em silêncio. O webhook continua sendo enviado. Vale em todos os aparelhos da conta.") : ""; };
        [1, 2, 3, 4, 5, 6, 0].forEach((d?) => { dz.appendChild(ui.node(ui.btn(DN[d], {sm:true, on:days.has(d), data:{d}}), () => { days.has(d) ? days.delete(d) : days.add(d); if (!days.size) days.add(d); put(); })); });
        on.onchange = put; fr.onchange = put; to.onchange = put; paint();
      }
    },
    upd: (pn?) => { pn.innerHTML = ui.sec(t("Atualizações")) + '<div class="note" id="updVer"></div><div class="note" id="updStatus"></div><div class="u-row">' + ui.btn("", {id:"updInst", kind:"main"}) + ui.btn(t("Verificar agora"), {id:"updCheck"}) + "</div>"; pn.querySelector("#updInst").hidden = true;
      window.mgApi.updGet().then((s?) => { pn.querySelector("#updVer").textContent = t("Versão instalada: {0}", s.version); pn.querySelector("#updStatus").textContent = updText(s); });
      pn.querySelector("#updCheck").onclick = () => window.mgApi.updCheck();
      pn.querySelector("#updInst").onclick = () => { if (window.tmUpd) window.tmUpd.open(); };
      window.mgApi.updGet().then((s?) => { if (typeof updUi === "function") updUi(s); }); },
    admin: (pn?) => { const dlg = pn.closest(".appcfg"); if (dlg) dlg.style.width = "min(960px,98vw)"; if (window.tmAdmin) tmAdmin.render(pn); else pn.innerHTML = '<p class="note">' + escH(t("Painel indisponível.")) + "</p>"; },
    plano: (pn?) => planRender(pn),
    sobre: (pn?) => renderAbout(pn)
  };
  SECS.forEach(([id, lab, ic]) => { const b = ui.node(ui.btn(lab, {kind:"quiet", icon:ic, on:false, cls:"u-side", data:{s:id}}), () => show(id)); if (id === "upd") b.insertAdjacentHTML("beforeend", '<i class="upd-dot" style="display:' + (window.tmUpd && tmUpd.has() ? "" : "none") + '"></i>'); nav.appendChild(b); });
  show(SEC[sec] ? sec : (window.tmAuth && tmAuth.user ? "geral" : "perfil"));
}
$("cfgBtn").addEventListener("click", () => openCfg(P.selected));

