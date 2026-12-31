/* ======================================================================
   0.52.0:
   - Comparar ativo (+ ao lado do ativo): outro ativo sobre o gráfico, com a escala em % (como no TradingView)
   - Modelos de indicadores: salvar e aplicar um conjunto de indicadores
   - Busca rápida (Ctrl+K): procurar comandos, configurações, indicadores e layouts pelo nome
   - Rodapé: botões %, log e auto da escala de preço
   ====================================================================== */

/* ---------- comparar ativo ---------- */
const CMP_COLORS = ["#ff9800", "#e91e63", "#00bcd4", "#8bc34a", "#ab47bc", "#ffeb3b"];
const cmpSrc = (col?, nm?) => '//@version=6\nindicator("' + String(nm || "Comparar").replace(/"/g, "") + '", overlay = true)\nsym = input.symbol("BINANCE:ETHUSDT", "Ativo")\n' +
  'c = request.security(sym, timeframe.period, close)\nplot(c, "Preço", ' + col + ', 2)\n';
function addCompare(sym?){
  if (!sym) return; const i = P.selected, sl = P.slots[i]; sl.inds = sl.inds || [];
  const n = sl.inds.filter((x?) => x.params && x.params.sid === "cmp").length, col = CMP_COLORS[n % CMP_COLORS.length];
  sl.inds.push({type:"pine", params:{src:cmpSrc(col, symInfo(sym).name), inputs:{in_0:sym}, _title:t("Comparar") + " " + symInfo(sym).name, sid:"cmp"}, hidden:false});
  /* como no TradingView: ao comparar, a escala passa para percentual (cada ativo a partir do primeiro valor visível) */
  if ((lookOf(i).mode || "normal") === "normal") setLook(i, {mode:"pct"}); else applyInds(true);
}
(() => { const b = $("cmpBtn"); if (!b) return;
  if (typeof NO_PINE !== "undefined" && NO_PINE){ b.style.display = "none"; return; }
  b.addEventListener("click", () => openSearch("", {pick:(sym?) => addCompare(sym)})); })();

/* ---------- modelos de indicadores ---------- */
const indSets = () => Array.isArray(store.indSets) ? store.indSets : (store.indSets = []);
function openIndSets(x?, y?){
  const L = indSets(), here = (cur().inds || []).length;
  const items: any[] = [[t("Salvar modelo de indicadores…"), async () => {
    if (!here){ toast(t("Modelos de indicadores"), t("Adicione indicadores ao gráfico antes de salvar um modelo.")); return; }
    const nm = await ask(t("Nome do modelo de indicadores"), ""); if (!nm) return;
    const j = L.findIndex((s?) => s.name === nm), it = {name:nm, inds:JSON.parse(JSON.stringify(cur().inds.map((x?) => { const c = JSON.parse(JSON.stringify(x)); if (c.params) delete c.params.alertId; return c; })))};
    if (j >= 0) L[j] = it; else L.push(it); save(); toast(t("Modelos de indicadores"), t("Modelo salvo: {0}", nm)); },
    {html:ph("plus") + " " + escH(t("Salvar modelo de indicadores…")), disabled:!here}]];
  if (L.length){ items.push("-", {h:t("Meus modelos")});
    L.slice().sort((a?, b?) => a.name.localeCompare(b.name, LOCALE)).forEach((s?) => items.push([s.name, () => { cur().inds = JSON.parse(JSON.stringify(s.inds)); applyInds(); },
      {html:escH(s.name) + ' <span class="key">' + s.inds.length + "</span>"}]));
    items.push("-", [t("Excluir modelo…"), () => menu(x, y, L.map((s?) => [t("Excluir {0}", s.name), () => { const k = L.indexOf(s); if (k >= 0){ L.splice(k, 1); save(); } }]))]); }
  menu(x, y, items);
}
(() => { const b = $("tplBtn"); if (!b) return; b.addEventListener("click", (e?) => { const r = b.getBoundingClientRect(); openIndSets(r.left, r.bottom + 4); }); })();

/* ---------- busca rápida ---------- */
const qsNorm = (s?) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
function qsCommands(){
  const C: any[] = [], add = (grp?, label?, fn?, icon?) => C.push({grp, label, fn, icon});
  add(t("Ações"), t("Buscar ativo"), () => openSearch(""), "magnifying-glass");
  add(t("Ações"), t("Comparar ou adicionar ativo"), () => $("cmpBtn").click(), "plus-circle");
  add(t("Ações"), t("Criar alerta"), () => $("alertBtn").click(), "alarm");
  add(t("Ações"), t("Replay de barras"), () => rpToggle(), "rewind");
  add(t("Ações"), t("Modelos de indicadores"), () => $("tplBtn").click(), "layout");
  add(t("Ações"), t("Captura do gráfico"), () => $("camBtn").click(), "camera");
  add(t("Ações"), t("Janela em tela cheia"), () => $("bFull").click(), "corners-out");
  add(t("Ações"), t("Resetar gráfico"), () => askResetView(panes[P.selected]), "arrow-counter-clockwise");
  add(t("Ações"), t("Desfazer"), () => histGo(-1)); add(t("Ações"), t("Refazer"), () => histGo(1));
  CFG_TABS.forEach(([id, lab, , ic]: any) => add(t("Configurações do gráfico"), t(lab), () => openCfg(P.selected, id), ic));
  add(t("Configurações"), t("Configurações do app"), () => openAppCfg(), "sliders");
  /* etapa 4 do Design System: as seções das configurações, o menu da conta e as ferramentas de desenho também se acham aqui */
  ([["perfil", "Perfil", "user"], ["plano", "Plano", "rocket-launch"], ["geral", "Geral", "gear"], ["alertas", "Alertas e sons", "alarm"]] as string[][]).forEach(([id, lab, ic]) => add(t("Configurações"), t(lab), () => openAppCfg(id), ic));
  add(t("Conta"), t("Atalhos do teclado"), () => openShortcuts(), "keyboard");
  add(t("Conta"), t("Modo transmissão"), () => streamSet(!streamOn()), "eye-slash");
  add(t("Conta"), t("Idioma"), () => openAppCfg("geral"), "globe-simple");
  add(t("Conta"), t("Novidades do app"), () => openNews(), "bell-simple");
  add(t("Conta"), t("Reportar problema"), () => openReport(), "bug");
  add(t("Conta"), t("Sobre"), () => openAboutSide(), "info");
  add(t("Ações"), t("Período personalizado"), () => openCustomRange(), "calendar");
  add(t("Ações"), t("Todos os desenhos salvos…"), () => drawManager(), "pencil-simple");
  TOOL_GROUPS.forEach((g?: any) => g[2].forEach((id?: string) => { if (id[0] !== "§" && TOOL_NAMES[id] && !C.some((c?) => c.tool === id)){ add(t("Desenhos"), t(TOOL_NAMES[id]), () => setTool(id)); C[C.length - 1].tool = id; } }));
  STYLES.filter(Boolean).forEach(([id, lab]: any) => add(t("Tipo de gráfico"), t(lab), () => { const idx = targets("style"); idx.forEach((i?) => P.slots[i].style = id); remount(idx); }));
  (typeof IV_BASE !== "undefined" ? IV_BASE : []).forEach((v?) => add(t("Tempo gráfico"), ivLabel(v), () => setIntervalSel(v)));
  document.querySelectorAll("#siderail button").forEach((b?: any) => { const lab = b.getAttribute("aria-label") || b.title; if (lab) add(t("Painéis"), lab, () => b.click()); });
  Object.keys(store.profiles || {}).sort((a?, b?) => a.localeCompare(b, LOCALE)).forEach((n?) => add(t("Layouts"), n, () => switchProfile(n), "squares-four"));
  try { fxItems().forEach((it?: any) => { if (it && it.add && it.name) add(t("Indicadores"), it.name, () => { select(P.selected); it.add(); applyInds(); }, "function"); }); } catch(e) {}
  return C;
}
function openQuickSearch(){
  let m = $("qsModal"); if (m) m.remove();
  m = document.createElement("div"); m.id = "qsModal"; m.className = "modal open";
  m.innerHTML = '<div class="dlg qs"><div class="qs-in">' + ph("magnifying-glass") + '<input id="qsInp" autocomplete="off" placeholder="' + escH(t("Buscar ativos, indicadores, configurações e ferramentas")) + '"></div><div class="qs-list"></div></div>';
  document.body.appendChild(m);
  const inp: any = m.querySelector("#qsInp"), list = m.querySelector(".qs-list"), CMDS = qsCommands(); let sel = 0, shown: any[] = [];
  const close = () => m.remove();
  const paint = () => { const q = qsNorm(inp.value).split(/\s+/).filter(Boolean);
    /* primeiro as funções cujo nome começa com o que foi digitado; os ativos vêm logo depois, e antes quando o nome é igual (BTC, ETH…) */
    const full = qsNorm(inp.value).trim(), rank = (c?) => { const l = qsNorm(c.label); return l === full ? 0 : l.startsWith(full) ? 1 : q.every((w?) => l.includes(w)) ? 2 : 3; };
    const F = CMDS.filter((c?) => { const h = qsNorm(c.grp + " " + c.label); return q.every((w?) => h.includes(w)); });
    if (full) F.sort((x?, y?) => rank(x) - rank(y));
    const S = symBest(inp.value.trim(), 6).map((sym?) => ({sym, grp:t("Ativos"), label:symInfo(sym).name, fn:() => setSymbol(P.selected, sym)})), exact = S.length && qsNorm(S[0].label) === full;
    const nF = F.filter((c?) => rank(c) < 2).length; shown = (exact ? [...S, ...F] : [...F.slice(0, nF), ...S, ...F.slice(nF)]).slice(0, 60);
    if (sel >= shown.length) sel = Math.max(0, shown.length - 1);
    list.innerHTML = shown.length ? shown.map((c?, k?) => '<button class="qs-it' + (k === sel ? " on" : "") + '" data-k="' + k + '">' + (c.sym ? '<i class="qs-ic sy"></i>' : c.icon ? ph(c.icon) : c.tool ? '<i class="qs-ic tl">' + iconOf(c.tool) + "</i>" : '<i class="qs-ic"></i>') + '<span class="qs-l">' + escH(c.label) + (c.sym ? "<small>" + escH(c.sym) + "</small>" : "") + '</span><span class="qs-g">' + escH(c.grp) + "</span></button>").join("")
      : '<div class="note" style="padding:12px">' + escH(t("Nada encontrado.")) + "</div>";
    list.querySelectorAll(".qs-ic.sy").forEach((x?: any) => { x.appendChild(iconEl(shown[+x.closest(".qs-it").dataset.k].sym, 18)); });
    const on = list.querySelector(".on"); if (on) on.scrollIntoView({block:"nearest"}); };
  const run = (k?) => { const c = shown[k]; if (!c) return; close(); setTimeout(() => c.fn(), 0); };
  inp.addEventListener("input", () => { sel = 0; paint(); });
  inp.addEventListener("keydown", (e?) => { e.stopPropagation(); if (e.key === "ArrowDown"){ sel = Math.min(shown.length - 1, sel + 1); paint(); e.preventDefault(); }
    else if (e.key === "ArrowUp"){ sel = Math.max(0, sel - 1); paint(); e.preventDefault(); } else if (e.key === "Enter"){ run(sel); e.preventDefault(); } else if (e.key === "Escape") close(); });
  list.addEventListener("click", (e?) => { const b = e.target.closest(".qs-it"); if (b) run(+b.dataset.k); });
  m.addEventListener("mousedown", (e?) => { if (e.target === m) close(); });
  paint(); loadUniverse().then(() => { if (m.isConnected) paint(); }); inp.focus(); setTimeout(() => inp.focus(), 0);
}
(() => { const b = $("qsBtn"); if (b) b.addEventListener("click", openQuickSearch); })();   /* Ctrl+K: 23t.ts */

/* ---------- rodapé: %, log e auto (escala de preço do gráfico ativo) ---------- */
(() => { const box = $("scaleBtns"); if (!box) return;
  const mk = (k?, lab?, tip?) => { const b = document.createElement("button"); b.className = "ghost scb"; b.dataset.k = k; b.textContent = lab; b.title = t(tip); b.setAttribute("aria-label", b.title); box.appendChild(b); return b; };
  mk("pct", "%", "Escala percentual"); mk("log", "log", "Escala logarítmica"); mk("auto", "auto", "Ajuste automático da escala");
  box.addEventListener("click", (e?) => { const b = e.target.closest(".scb"); if (!b) return; const i = P.selected, pn = panes[i], md = lookOf(i).mode || "normal";
    if (b.dataset.k === "auto"){ if (!pn || !pn.chart) return; const ps = pn.chart.priceScale(pn.sc), on = ps.options().autoScale; ps.applyOptions({autoScale:!on}); paintScaleBtns(); return; }
    setLook(i, {mode:md === b.dataset.k ? "normal" : b.dataset.k}); setTimeout(paintScaleBtns, 50); });
  setInterval(paintScaleBtns, 700); })();
function paintScaleBtns(){ const box = $("scaleBtns"); if (!box || typeof P === "undefined" || !P.slots[P.selected]) return; const i = P.selected, md = lookOf(i).mode || "normal", pn = panes[i];
  let au = true; try { au = !!(pn && pn.chart && pn.chart.priceScale(pn.sc).options().autoScale); } catch(e) {}
  box.querySelectorAll(".scb").forEach((b?: any) => b.classList.toggle("on", b.dataset.k === "auto" ? au : b.dataset.k === md)); }

/* ---------- layouts: salvar (Ctrl+S) e baixar os dados do gráfico (CSV), como no TradingView ---------- */
function saveLayoutNow(){ try { saveNow(); } catch(e) { save(); } toast(t("Layout salvo"), (typeof lay === "function" && typeof curTab !== "undefined" ? lay(curTab) : "") || ""); }
function downloadChartCsv(){
  const pn = panes[P.selected]; if (!pn || !pn.bars || !pn.bars.length){ toast(t("Baixar dados do gráfico"), t("O gráfico ainda não tem dados.")); return; }
  const z = (n?) => String(n).padStart(2, "0"), d = pn.dec || 8;
  const when = (tm?) => { const x = new Date((tm - TZ) * 1000); return x.getUTCFullYear() + "-" + z(x.getUTCMonth() + 1) + "-" + z(x.getUTCDate()) + "T" + z(x.getUTCHours()) + ":" + z(x.getUTCMinutes()) + ":" + z(x.getUTCSeconds()) + "Z"; };
  /* valores dos indicadores nativos (alinhados às velas) */
  const cols: any[] = []; (pn.indSeries || []).forEach((bi?: any) => { const O = (bi.outs || []).filter((o?: any) => o && Array.isArray(o.v)); O.forEach((o?: any) => cols.push([(indTitle(bi.ind) + (O.length > 1 && o.name ? " " + o.name : "")).replace(/[;,"\n]/g, " "), o.v])); });
  const head = ["time", "open", "high", "low", "close", "volume"].concat(cols.map((c?) => c[0]));
  const rows = pn.bars.map((b?, i?) => [when(b.time), b.open, b.high, b.low, b.close, b.volume ?? ""].concat(cols.map((c?) => isFinite(c[1][i]) ? +c[1][i].toFixed(d) : "")).join(","));
  const csv = head.join(",") + "\n" + rows.join("\n") + "\n", nm = String(pn.slot.symbol).replace(/[^A-Za-z0-9._-]+/g, "_") + "_" + pn.slot.interval + ".csv";
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], {type:"text/csv"})); a.download = nm; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
(() => { const sv = $("pSave"), cv = $("pCsv");
  if (sv) sv.addEventListener("click", () => { closePops(); saveLayoutNow(); });
  if (cv) cv.addEventListener("click", () => { closePops(); downloadChartCsv(); });
  /* Ctrl+S já salva o layout (atalhos em 23t.ts) */
 })();

/* ---------- árvore de objetos e janela de dados (trilho da direita), como no TradingView ---------- */
let objTab = "tree", objT: any = 0;
function objPaneRender(){
  const pn = $("objPane"); if (!pn || !pn.classList.contains("on")) return;
  if (!pn.querySelector(".op-tabs")){ pn.innerHTML = '<div class="op-tabs">' + ui.seg([["tree", t("Árvore de objetos")], ["data", t("Janela de dados")]], objTab, {key:"t"}) + '</div><div class="op-body"></div>';
    pn.querySelector(".op-tabs").addEventListener("click", (e?) => { const b = e.target.closest("button"); if (b){ objTab = b.dataset.t; objPaneRender(); } }); }
  ui.segSet(pn.querySelector(".op-tabs"), pn.querySelector('.op-tabs [data-t="' + objTab + '"]'));
  const body = pn.querySelector(".op-body"), i = P.selected, sl = P.slots[i], pane = panes[i]; if (!sl || !pane) return;
  if (objTab === "tree"){
    const inds = sl.inds || [], D = drawsOf(sl.symbol), st = (STYLES.find((x?) => x && x[0] === (sl.style || "candle")) || [, ""])[1];
    const row = (cls?, name?, btns?) => '<div class="op-row ' + (cls || "") + '"><span class="op-n">' + name + "</span>" + (btns || "") + "</div>";
    const btn = (a?, k?, ic?, tt?) => ui.icon(ic, t(tt), {sm:true, data:{a, k}});
    let h = '<div class="op-h">' + escH(t("Gráfico principal")) + "</div>" + row("", escH(symInfo(sl.symbol).name + " · " + ivLabel(sl.interval) + " · " + t(st)), "");
    const byPane: any = {}; inds.forEach((ind?, k?) => { const pi = pane.indPane(ind); (byPane[pi] = byPane[pi] || []).push([ind, k]); });
    Object.keys(byPane).sort((a?, b?) => +a - +b).forEach((pi?) => { if (+pi > 0) h += '<div class="op-h">' + escH(t("Painel {0}", pi)) + "</div>";
      byPane[pi].forEach(([ind, k]) => { h += row(ind.hidden ? "off" : "", escH(indTitle(ind)), btn("ihide", k, ind.hidden ? "eye-slash" : "eye", ind.hidden ? "Mostrar" : "Ocultar") + btn("icfg", k, "gear", "Configurações") + btn("idel", k, "trash", "Remover")); }); });
    h += '<div class="op-h">' + escH(t("Desenhos")) + " (" + D.length + ")</div>";
    if (!D.length) h += '<div class="note" style="padding:4px 6px">' + escH(t("Nenhum desenho neste ativo.")) + "</div>";
    D.forEach((d?, k?) => { h += row(selDraw === d ? "on" : "", escH(t((typeof TOOL_NAMES !== "undefined" && TOOL_NAMES[d.type]) || d.type)) + (d.text ? ' <span class="note">' + escH(String(d.text).slice(0, 24)) + "</span>" : ""), btn("dsel", k, "cursor-click", "Selecionar") + btn("ddel", k, "trash", "Remover")); });
    body.innerHTML = h;
    body.onclick = (e?) => { const b = e.target.closest("button[data-a]"); if (!b) return; const k = +b.dataset.k, a = b.dataset.a, ind = inds[k];
      if (a === "ihide" && ind){ ind.hidden = !ind.hidden; applyInds(true); }
      else if (a === "icfg" && ind) openIndCfg(ind, true);
      else if (a === "idel" && ind){ inds.splice(k, 1); applyInds(true); }
      else if (a === "dsel"){ const d = D[k]; if (d){ selDraw = d; objBar(pane, d); panes.forEach((p?) => { if (p && p.layer) p.layer.update(); }); } }
      else if (a === "ddel"){ histPush(sl.symbol); D.splice(k, 1); if (selDraw && !D.includes(selDraw)){ selDraw = null; objBar(null); } save(); refreshDrawings(sl.symbol); }
      setTimeout(objPaneRender, 300); };
  } else {
    const B = pane.bars; if (!B || !B.length){ body.innerHTML = ""; return; }
    const k = pane.hoverIdx != null && pane.hoverIdx >= 0 ? Math.min(pane.hoverIdx, B.length - 1) : B.length - 1, b = B[k], pv = B[k - 1], d = pane.dec || 2;
    const kv = (a?, v?, col?) => '<div class="op-kv"><span>' + escH(a) + "</span><b" + (col ? ' style="color:' + col + '"' : "") + ">" + v + "</b></div>";
    const ch = pv ? b.close - pv.close : 0, cl = ch >= 0 ? lookOf(i).up : lookOf(i).down;
    let h = '<div class="op-h">' + escH(symInfo(sl.symbol).name + " · " + ivLabel(sl.interval)) + "</div>" + kv(t("Data"), escH(fmtTime(b.time, sl.interval))) +
      kv(t("Abertura"), fmt(b.open, d)) + kv(t("Máxima"), fmt(b.high, d)) + kv(t("Mínima"), fmt(b.low, d)) + kv(t("Fechamento"), fmt(b.close, d), cl) +
      kv(t("Variação"), (ch >= 0 ? "+" : "") + fmt(ch, d) + " (" + (ch >= 0 ? "+" : "") + fmt(pv ? ch / pv.close * 100 : 0, 2) + "%)", cl) + (b.volume != null ? kv(t("Volume"), fmtVol(b.volume)) : "");
    (sl.inds || []).forEach((ind?) => { if (ind.hidden) return; let items: any[] = [];
      const bi = (pane.indSeries || []).find((x?) => x.ind === ind); if (bi) items = bi.outs.filter((o?) => !o.hist || true).map((o?) => ({name:o.name || "", v:o.v[k], color:o.color || "#999", dd:IND_TYPES[ind.type] && IND_TYPES[ind.type].pane ? 2 : d}));
      const ci = (pane.custom || []).find((c?) => c.ind === ind && !c.dead); if (ci && ci.legend) try { items = ci.legend(k).map((o?) => ({name:o.name, v:o.v, color:o.color, dd:o.dd != null ? o.dd : d, f:o.f, msg:o.msg})); } catch(e) {}
      items = items.filter((o?) => !o.msg && isFinite(o.v)); if (!items.length) return;
      h += '<div class="op-h">' + escH(indTitle(ind)) + "</div>" + items.map((o?) => kv(o.name || indTitle(ind), o.f ? o.f(o.v) : fmt(o.v, o.dd), o.color)).join(""); });
    body.innerHTML = h;
  }
}
/* atualiza enquanto o painel está aberto (a janela de dados segue a mira) */
let objTick = 0;
setInterval(() => { const pn = $("objPane"); if (!pn || !pn.classList.contains("on")) return; objTick++;
  if (objTab === "data" || !pn.querySelector(".op-tabs") || (objTick % 6 === 0 && !pn.matches(":hover"))) objPaneRender(); }, 200);
/* abrir o painel pelo menu do gráfico (Árvore de objetos) */
function openObjTree(){ store.sideTab = "objPane"; store.sideOpen = true; objTab = "tree"; syncSide(); save(); setTimeout(objPaneRender, 0); }
document.addEventListener("click", (e?) => { const b = e.target.closest && e.target.closest('#siderail [data-tab="objPane"], #siderail [data-tab="ecoPane"]'); if (b) setTimeout(() => { objPaneRender(); ecoPaneRender(); }, 0); });

/* ---------- calendário econômico (trilho da direita) ---------- */
function ecoPaneRender(){
  const pn = $("ecoPane"); if (!pn || !pn.classList.contains("on")) return;
  if (!IS_APP){ pn.innerHTML = ui.empty("calendar", t("Calendário econômico"), t("Disponível no app para Windows e Android.")); return; }
  if (store.ecoOn === false){ pn.innerHTML = ui.empty("calendar", t("Calendário econômico"), t("Os eventos econômicos estão desligados."), ui.btn(t("Ligar"), {id:"ecoOnBtn", kind:"main"}));
    pn.querySelector("#ecoOnBtn").addEventListener("click", () => { store.ecoOn = true; save(); try { ECO.refresh(); } catch(e) {} setTimeout(ecoPaneRender, 2500); }); return; }
  const E = (ECO.events() || []).slice().sort((a?, b?) => a.t - b.t), now = Date.now(), nxt = E.find((e?) => e.t >= now - 60000);
  const day = (ms?) => new Date(ms).toLocaleDateString(LOCALE, {weekday:"long", day:"2-digit", month:"long"}), hm = (ms?) => new Date(ms).toLocaleTimeString(LOCALE, {hour:"2-digit", minute:"2-digit"});
  let h = '<div class="op-body"><div class="op-h">' + escH(t("Calendário econômico — EUA (alta importância)")) + "</div>", last = "";
  if (!E.length) h += '<div class="note">' + escH(t("Carregando eventos…")) + "</div>";
  E.forEach((e?) => { const dd = day(e.t); if (dd !== last){ h += '<div class="eco-day">' + escH(dd) + "</div>"; last = dd; }
    h += '<div class="eco-it' + (e.t < now - 60000 ? " past" : "") + (e === nxt ? " next" : "") + '"><span class="tm">' + hm(e.t) + '</span><span class="ti">' + escH(e.title) + (e.period ? ' <span class="note">' + escH(e.period) + "</span>" : "") + "</span>" +
      '<span class="vv">' + escH(t("Atual")) + " " + escH(ecoVal(e, e.actual)) + " · " + escH(t("Previsão")) + " " + escH(ecoVal(e, e.forecast)) + " · " + escH(t("Anterior")) + " " + escH(ecoVal(e, e.previous)) + "</span></div>"; });
  pn.innerHTML = h + "</div>";
  const n = pn.querySelector(".eco-it.next"); if (n) n.scrollIntoView({block:"center"});
}
setInterval(() => { const pn = $("ecoPane"); if (pn && pn.classList.contains("on") && !pn.matches(":hover")) ecoPaneRender(); }, 60000);
