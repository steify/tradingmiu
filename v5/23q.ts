/* ======================================================================
   Painel "Pine Script" na barra lateral direita (como o Pine Editor do TradingView):
   editor, meus scripts (salvos na conta), indicadores padrão, exemplos, adicionar/atualizar no gráfico,
   console (log.* e erros) e testador de estratégia.
   ====================================================================== */
const PINE_STD: any = /*@@PINESTD@@*/{};
const PINE_STD_PREV: any = /*@@PINESTDPREV@@*/{};   // hashes das versões antigas de cada indicador padrão (tools/std-prev.js)
const pnHash = (s?) => { let x = 0x811c9dc5; s = String(s || ""); for (let i = 0; i < s.length; i++){ x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; } return x.toString(16); };
/* 0.50.6: indicador padrão já no gráfico acompanha a versão nova do script — só se o código for o original
   (sem edição): igual ao que foi adicionado (_stdH) ou a uma versão antiga conhecida */
function pineStdSync(p?){ const sid = p && p.sid; if (!sid || !String(sid).startsWith("std:")) return false; const n = String(sid).slice(4), cur = PINE_STD[n];
  if (cur == null || p.src === cur) return false; const h = pnHash(p.src), ok = p._stdH ? h === p._stdH : (PINE_STD_PREV[n] || []).includes(h);
  if (!ok) return false; p.src = cur; p._stdH = pnHash(cur); return true; }
const PINE_REF: any = /*@@PINEREF@@*/{};   // funções, constantes e cores que o compilador conhece (tools/pine-ref.js)
const PINE_ALIAS: any = /*@@PINEALIAS@@*/{};   // outros nomes (português) de cada indicador padrão, só para a busca
const PINE_LIBS: any = /*@@PINELIBS@@*/{};   // bibliotecas embutidas: "TradingView/ta" → código (pine/lib)
const pnScripts = () => Array.isArray(store.pineScripts) ? store.pineScripts : (store.pineScripts = []);
const pnTitleOf = (src?) => (String(src || "").match(/(?:indicator|strategy|library)\s*\(\s*(?:title\s*=\s*)?['"]([^'"]+)/) || [])[1] || "";
let pnCur = null;   // {id, name, src, kind:"mine"|"std"|"ex"|"new"}
function pnLoad(it?){ if (it && it.kind === "mine" && window.pnTouchRecent) pnTouchRecent(it.id); setTimeout(() => { if (typeof legMarksAll === "function") legMarksAll(); }, 0); pnCur = it; store.pineCur = it.kind === "mine" ? it.id : null; store.pineDraft = it.kind === "mine" ? null : {name:it.name, src:it.src, kind:it.kind}; $("pnCode").value = it.src || ""; pnGutter(); pnHead(); pinePanelRefresh(); save(); }
function pnDirty(){ if (!pnCur) return false; if (pnCur.kind !== "mine") return true; const s = pnScripts().find((x?) => x.id === pnCur.id); return !s || s.src !== $("pnCode").value; }
function pnHead(){ const b = $("pnName"); if (!b) return; b.querySelector("span").textContent = pnCur ? pnCur.name : t("Sem título"); b.classList.toggle("dirty", pnDirty() && pnCur && pnCur.kind === "mine");
  const onChart = pnOnChart(); $("pnAdd").querySelector("span").textContent = onChart.length ? t("Atualizar no gráfico") : t("Adicionar ao gráfico"); }
/* cores do código Pine por tipo de elemento (como o editor do TradingView): comentários, textos, números, palavras-chave,
   funções, constantes (format.price, color.red…), tipos e cores #rrggbb (com um filete da própria cor embaixo) */
const PN_KW = new Set("if else for to by in while switch var varip import export method type and or not break continue return as".split(" "));
const PN_LIT = new Set("true false na".split(" "));
const PN_TY = new Set("int float bool string color line label box table array map matrix linefill polyline chart.point series simple const input".split(" "));
const PN_NS = /^(ta|math|str|color|request|strategy|input|array|map|matrix|line|label|box|table|timeframe|syminfo|barstate|chart|runtime|log|ticker|session|plot|hline|format|display|location|shape|size|position|text|font|xloc|yloc|extend|scale|order|alert|currency|dayofweek|barmerge|adjustment|earnings|dividends|splits|polyline|linefill)$/;
/* cor predefinida (color.aqua…): a v5 do Pine tem três tons próprios */
const pnColor = (n?, src?) => (/^\s*\/\/@version=[1-5]\b/m.test(String(src || "").slice(0, 4000)) && PINE_REF.col5 && PINE_REF.col5[n]) || (PINE_REF.col || {})[n];
const PN_COLRE = new RegExp("(^|[^\\w.])color\\.(" + Object.keys(PINE_REF.col || {x:1}).join("|") + ")(?!\\w)", "g");
/* a fonte do editor abre um espaço antes das cores predefinidas (tools/fonte-editor.py); o quadradinho só aparece com ela pronta */
if (document.fonts && document.fonts.load) document.fonts.load('13px "TM Editor Pine"', "color.red").then((f?) => { if (!f.length) return;
  const x = document.createElement("canvas").getContext("2d"); x.font = '100px "TM Editor Pine"'; if (x.measureText("color.red").width > x.measureText("color.rex").width + 50) document.documentElement.classList.add("edfont"); }).catch(() => {});
/* funções do próprio script (nome( … ) =>): azul mais forte, como no TradingView */
let pnUserFnSrc = "", pnUserFnSet = new Set();
const pnUserFns = (src?) => { if (src === pnUserFnSrc) return pnUserFnSet; pnUserFnSrc = src; const re = /^[ \t]*(?:export[ \t]+)?(?:method[ \t]+)?([A-Za-z_]\w*)[ \t]*\([^\n]*\)[ \t]*=>/gm, set = new Set(); let m; while ((m = re.exec(src))) set.add(m[1]); return (pnUserFnSet = set); };
let pnVerCtx = null, pnUserFnCtx = null;   // nomes do script inteiro quando as linhas são coloridas uma a uma (histórico de versões)
function pnHlHtml(src?){
  const ufn = pnUserFnCtx || pnUserFns(src), vsrc = pnVerCtx == null ? src : pnVerCtx;
  const out = [], esc = (s?) => s.replace(/[&<>]/g, (c?) => ({"&":"&amp;", "<":"&lt;", ">":"&gt;"})[c]).replace(PN_COLRE, (m?, a?, n?) => a + '<span class="cw" style="--c:' + pnColor(n, vsrc) + '">color.' + n + "</span>"), re = /(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|(#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b)|(\b\d+(?:\.\d+)?(?:[eE][-+]?\d+)?\b)|([A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*)*)(\s*(?:<[\w.<>, ]*>\s*)?\()?|([^\w"'#/\n]+|\n|.)/g;
  let m; while ((m = re.exec(src))){
    if (m[1]) out.push('<span class="c">' + esc(m[1]) + "</span>");
    else if (m[2]) out.push('<span class="s">' + esc(m[2]) + "</span>");
    else if (m[3]) out.push('<span class="x" style="box-shadow:inset 0 -2px ' + m[3].slice(0, 7) + '">' + m[3] + "</span>");
    else if (m[4]) out.push('<span class="n">' + m[4] + "</span>");
    else if (m[5]){ const w = m[5], ns = w.split(".")[0], call = !!m[6];
      const arg = !call && /^\s*=(?!=)/.test(src.slice(re.lastIndex, re.lastIndex + 8));
      const cl = PN_KW.has(w) ? "k" : w === "true" || w === "false" ? "t" : PN_LIT.has(w) ? "b" : call ? (ufn.has(w) ? "u" : PN_TY.has(w) ? "y" : "f") : ufn.has(w) && /^\s*\(/.test(src.slice(re.lastIndex, re.lastIndex + 4)) ? "u" : arg ? "a" : PN_TY.has(w) ? "y" : w.includes(".") && PN_NS.test(ns) ? "q" : /^(close|open|high|low|volume|time|time_close|bar_index|hl2|hlc3|ohlc4|hlcc4|last_bar_index|last_bar_time|timenow)$/.test(w) ? "q" : "a";
      out.push('<span class="' + cl + '">' + esc(w) + "</span>" + (m[6] ? m[6].split(/([A-Za-z_]\w*)/).map((x?, i?) => i % 2 ? '<span class="y">' + x + "</span>" : esc(x)).join("") : "")); }
    else out.push(esc(m[7]));
  }
  return out.join("") + "\n";
}
function pnHl(){ const ta = $("pnCode"), pre = $("pnHl"); if (!ta || !pre) return; pre.innerHTML = pnHlHtml(ta.value); pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; }
function pnGutter(){ pnHl(); const ta = $("pnCode"), n = ta.value.split("\n").length; $("pnGut").textContent = Array.from({length:n}, (_?, i?) => i + 1).join("\n"); $("pnGut").scrollTop = ta.scrollTop; if (window.pnMarkGutter) window.pnMarkGutter(); }
/* scripts deste editor que estão no gráfico ativo */
function pnOnChart(){ const sl = cur(); if (!sl || !pnCur) return []; return (sl.inds || []).filter((ind?) => ind.type === "pine" && ind.params && ind.params.sid && ind.params.sid === pnSid()); }
const pnSid = () => pnCur ? (pnCur.kind === "mine" ? pnCur.id : pnCur.kind + ":" + pnCur.name) : null;
function pnSave(asNew?){ const src = $("pnCode").value; if (!src.trim()) return;
  const doSave = (name?) => { const L = pnScripts(); let s = !asNew && pnCur && pnCur.kind === "mine" ? L.find((x?) => x.id === pnCur.id) : null; const was = s ? s.src : null;
    if (s){ s.src = src; s.updated = Math.max(Date.now(), (+s.updated || 0) + 1); if (name) s.name = name; }
    else { s = {id:"ps" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name:name || pnTitleOf(src) || t("Meu script"), src, updated:Date.now()}; L.unshift(s);
      /* o que estava no gráfico como padrão/exemplo passa a apontar para o script salvo */
      const old = pnSid(); allIdx().forEach((i?) => (P.slots[i].inds || []).forEach((ind?) => { if (ind.type === "pine" && ind.params.sid === old) ind.params.sid = s.id; })); }
    if (window.pnSnapshot) pnSnapshot(s); if (window.pnTouchRecent) pnTouchRecent(s.id);   /* versão guardada no histórico */
    pnCur = {id:s.id, name:s.name, src:s.src, kind:"mine"}; store.pineCur = s.id; store.pineDraft = null; pnWrite(); pnHead(); pnTell(s, was);
    pnSyncCharts(s, was).then((r?) => toast(t("Pine Script"), t("Script salvo: {0}", s.name) + (r.err ? " · " + t("O código tem um erro: os gráficos continuam com a versão anterior.") : r.n > 1 ? " · " + t("Atualizado em {0} gráficos", r.n) : ""))); };
  if (asNew || !pnCur || pnCur.kind !== "mine") ask(t("Nome do script"), pnTitleOf(src) || (pnCur && pnCur.name) || "").then((n?) => { if (n) doSave(n); });
  else doSave(); }
/* as entradas ficam guardadas pela ordem no código (in_0, in_1…): quando o código muda, cada valor do usuário segue a entrada de
   mesmo tipo, grupo e título. Entrada só renomeada fica na mesma posição; entrada que saiu do código perde o valor. */
function pnMapInputs(vals?, A?, B?){
  const key = (L?) => { const n = {}, ks = L.map((m?) => { const k = JSON.stringify([m.type, m.group || "", m.title || m.name || ""]); n[k] = (n[k] || 0) + 1; return k + n[k]; }); return ks; };
  const ka = key(A), kb = key(B), out: any = {};
  A.forEach((a?, i?) => { if (!vals || !(a.id in vals)) return; let j = kb.indexOf(ka[i]);
    if (j < 0){ j = B.findIndex((b?) => b.id === a.id); if (j < 0 || B[j].type !== a.type || ka.includes(kb[j])) return; }
    const b = B[j], v = vals[a.id]; if (b.options && b.options.length && b.type !== "source" && !b.options.includes(v)) return; out[b.id] = v; });
  return out; }
/* script próprio salvo: todos os gráficos que o usam (de todos os layouts) passam a rodar o código novo, com as configurações de
   cada um. was = código anterior (para as configurações padrão e os modelos guardados do script). Alertas já criados seguem com a
   cópia deles, como no TradingView. Devolve {n: gráficos com o script, err: erro de sintaxe — aí nada muda} */
async function pnSyncCharts(s?, was?, other?){
  if (!s || !s.src) return {n:0}; const err = window.pnSynOf && pnSynOf(s.src); if (err) return {n:0, err};
  const src = s.src, metas = new Map<string, any>(), isNew = (p?) => String(p.sid || "").startsWith("new:") && p.src === (was || src);   /* foi ao gráfico antes de o script ser salvo */
  const find = () => { const out = [], profs = new Set<any>(Object.values(store.profiles || {})); profs.add(P);
    profs.forEach((pf?) => { const vis = pf && LAYOUTS[pf.layout] ? LAYOUTS[pf.layout].cells.length : 0; ((pf && pf.slots) || []).forEach((sl?, i?) =>
      (sl.inds || []).forEach((x?) => { if (x.type === "pine" && x.params && (x.params.sid === s.id || isNew(x.params))) out.push({ind:x, sl, i, on:i < vis, here:pf === P && i < vis}); })); });
    return out; };
  /* primeiro lê as entradas de cada código que ainda está em uso; depois troca tudo de uma vez, no estado do momento
     (outra janela pode ter gravado enquanto isso) */
  for (const x of new Set<string>([src, was || src, ...find().map((f?) => f.ind.params.src)])) try { metas.set(x, await pineInputsMeta(x)); } catch(e) {}
  const now = pnScripts().find((x?) => x.id === s.id); if (!now || now.src !== src) return {n:0};   /* já saiu versão mais nova, ou foi excluído */
  const map = (vals?, from?) => { const a = metas.get(from), b = metas.get(src); return vals && Object.keys(vals).length && from !== src && a && b ? pnMapInputs(vals, a, b) : vals; };
  const all = find(), n = new Set(all.filter((f?) => f.on).map((f?) => f.sl)).size, redo = new Set<number>(); let jobs = 0;
  all.forEach(({ind, i, here}: any) => { const p = ind.params; if (p.src === src && p.sid === s.id) return; jobs++; if (here) redo.add(i);
    p.inputs = map(p.inputs || {}, p.src); p.src = src; p.sid = s.id; p._title = pnTitleOf(src) || s.name; p._stdH = null; delete p._inTxt; });
  if (!other && was && was !== src){ const d = store.pineDef; if (d && d[s.id]) d[s.id] = map(d[s.id], was);
    ((store.pineTpl && store.pineTpl[s.id]) || []).forEach((x?) => { x.v = map(x.v || {}, was); }); }
  redo.forEach((i?) => { const p = panes[i]; if (p && p.bars.length){ p.buildInds(); p.updLegend(); } fillHead(i); });
  if (jobs){ syncTop(); if (typeof stRefresh === "function") stRefresh(); setTimeout(pinePanelRefresh, 400); }
  if (jobs || !other) save();
  return {n}; }
/* Scripts entre as janelas do app. Cada janela grava o estado inteiro, então a gravação de uma podia passar por cima do script que a
   outra acabou de salvar. Por isso o script vai também por um canal direto, e ao juntar os estados fica sempre a versão mais nova
   (a exclusão guarda o horário em pineDel, para o script não voltar). */
const pnBC: BroadcastChannel | null = (() => { try { const c = new BroadcastChannel("tm-pine"); c.onmessage = (ev?) => { const d = ev.data || {};
  pnGot(d, 0); }; return c; } catch(e) { return null; } })();
function pnGot(d?, n?){
  if (window.tmAuth && tmAuth.blocked){ if (n < 120) setTimeout(() => pnGot(d, n + 1), 500); return; }   /* conta ainda sendo conferida: espera */
  if (window.tmAuth && (tmAuth.epoch || "0") !== d.epoch) return;   /* outra conta */
  const old = pnKeep(); if (pnMerge({pineScripts:d.s ? [d.s] : [], pineDel:d.del ? {[d.del]:d.at} : {}})) save(); pnSyncOther(old); }
/* grava já; com a conta sendo conferida a gravação é recusada, então tenta de novo até valer */
function pnWrite(n = 0){ save(); saveNow(); if (!allowStoreWrite() && n < 120) setTimeout(() => pnWrite(n + 1), 500); }
function pnPost(m?){ if (pnBC) try { pnBC.postMessage(JSON.parse(JSON.stringify(Object.assign({epoch:(window.tmAuth && tmAuth.epoch) || "0"}, m)))); } catch(e) {} }
const pnWas = new Map<string, any>();   /* código que cada script tinha antes da última gravação, e quando */
const pnSaved = new Map<string, number>();
function pnTell(s?, was?){ pnSaved.set(s.id, Date.now()); if (was && was !== s.src) pnWas.set(s.id, {src:was, t:Date.now()}); pnPost({s}); }
function pnDelete(id?){ const at = Date.now(); (store.pineDel || (store.pineDel = {}))[id] = at; store.pineScripts = pnScripts().filter((s?) => s.id !== id); pnWrite(); pnPost({del:id, at}); }
const pnKeep = () => ({L:pnScripts().slice(), at:new Map<string, any>(pnScripts().map((s?) => [s.id, {src:s.src, updated:s.updated}])), del:store.pineDel, def:store.pineDef, tpl:store.pineTpl});
/* junta scripts ao estado desta janela; devolve true se algo mudou */
const pnMerge = (from?) => window.tmAcct.joinPine(store, from).changed;
/* o estado acabou de ser relido porque outra janela gravou: o que esta tinha de mais novo volta para ele */
function pnRejoin(old?){ let ch = pnMerge({pineScripts:old.L, pineDel:old.del});
  /* padrões e modelos do script que esta janela acabou de salvar (as entradas mudaram de lugar junto com o código) */
  pnSaved.forEach((at?, id?) => { if (Date.now() - at > 15000) return; [["pineDef", old.def], ["pineTpl", old.tpl]].forEach(([k, o]: any) => { if (!o || !o[id]) return;
    const f = store[k] || (store[k] = {}); if (JSON.stringify(f[id]) !== JSON.stringify(o[id])){ f[id] = o[id]; ch = true; } }); });
  if (ch) save(); pnSyncOther(old); }
/* ao abrir: script que estava mais novo neste aparelho do que na cópia da conta */
setTimeout(async () => { const W = store.pineLate; if (!W) return; delete store.pineLate; for (const id of Object.keys(W)){ const s = pnScripts().find((x?) => x.id === id); if (s) await pnSyncCharts(s, W[id], true); } save(); }, 1500);
/* os gráficos desta janela (e os layouts fechados) passam para o código novo, e também o editor aberto nele, se não havia mudança */
function pnSyncOther(old?){ pnScripts().forEach((s?) => { const o = old.at.get(s.id);
  if (o && o.src !== s.src) pnWas.set(s.id, {src:o.src, t:Date.now()});
  /* a gravação atrasada de outra janela pode trazer de volta o código anterior num layout fechado */
  const w = pnWas.get(s.id), late = w && Date.now() - w.t < 15000 && w.src !== s.src && Object.values(store.profiles || {}).some((pf?: any) => ((pf && pf.slots) || []).some((sl?) =>
    (sl.inds || []).some((x?) => x.type === "pine" && x.params && x.params.sid === s.id && x.params.src === w.src)));
  if (o && o.updated === s.updated && !late) return;
  const ta = $("pnCode"); if (o && ta && pnCur && pnCur.kind === "mine" && pnCur.id === s.id && ta.value === o.src && s.src !== o.src){ pnCur.src = ta.value = s.src; pnGutter(); pnHead(); }
  pnSyncCharts(s, o ? o.src : null, true); }); }
/* adicionar ao gráfico ativo — ou atualizar o código dos que já estão nele (script próprio: salva e atualiza em todos os gráficos) */
function pnAddToChart(){ const src = $("pnCode").value; if (!src.trim()) return; if (!pnCur) pnCur = {kind:"new", name:pnTitleOf(src) || t("Sem título"), src};
  const sl = cur(), title = pnTitleOf(src) || pnCur.name, on = pnOnChart();
  if (on.length && pnCur.kind === "mine" && !(window.pnSynOf && pnSynOf(src))){ $("pnState").textContent = t("Rodando…"); pnSave(false); setTimeout(pinePanelRefresh, 400); return; }
  if (on.length) on.forEach((ind?) => { ind.params.src = src; ind.params._title = title; ind.params.inputs = ind.params.inputs || {}; ind.params._stdH = null; });
  else sl.inds.push({type:"pine", params:{src, inputs:{}, _title:title, sid:pnSid(), alertsOn:false}, hidden:false});
  applyInds(); pnHead(); $("pnState").textContent = t("Rodando…"); setTimeout(pinePanelRefresh, 400); }
/* console e testador de estratégia do(s) script(s) deste editor no gráfico ativo */
let pnTab = "log";
function pinePanelRefresh(){ const out = $("pnOut"); if (!out || !store.pineOpen) return;
  pnHead(); const pn = panes[P.selected], sid = pnSid(), C = pn ? (pn.custom || []).filter((c?) => !c.dead && c.ind && c.ind.type === "pine" && (!sid || c.ind.params.sid === sid)) : [];
  const st = $("pnState"); st.textContent = !C.length ? (pnOnChart().length ? t("Rodando…") : t("Não está no gráfico ativo")) : C[0].err ? t("Erro") : t("Rodou em {0} ms", C[0].ms || 0) + (pineWState === "off" ? "" : " · " + t("em segundo plano")) + " · Pineapple Compiler";
  const stick = out.scrollTop + out.clientHeight >= out.scrollHeight - 20;
  if (pnTab === "log"){
    /* erro de sintaxe (conferido enquanto digita): a linha é clicável e leva até o ponto do erro */
    const se = window.pnSynErr && pnSynErr(), errHtml = (msg?) => { const m = /^(\d+):(\d+):\s*([\s\S]*)$/.exec(String(msg)); return m ? '<div class="err">' + ph("x-circle") + ' <a data-line="' + m[1] + '" data-col="' + m[2] + '">' + escH(t("Linha {0}, coluna {1}", m[1], m[2])) + "</a>: " + escH(m[3]) + "</div>" : '<div class="err">' + escH(msg) + "</div>"; };
    const synH = se ? errHtml(se.line + ":" + se.col + ": " + se.msg) : "";
    if (!C.length){ out.innerHTML = synH + (se ? "" : '<div class="muted">' + t("Adicione o script ao gráfico para ver o console (log.info, log.warning, log.error) e os erros.") + "</div>"); return; }
    const c = C[0], L = (c.logs || []).slice(-200);
    out.innerHTML = synH + (c.err && !se ? errHtml(c.err) : "") + (L.length ? L.map((l?) => '<div class="' + (l.lvl === "error" ? "err" : l.lvl === "warning" ? "warning" : "") + '">' + escH(l.msg) + "</div>").join("") : (c.err ? "" : '<div class="muted">' + t("Sem mensagens. Use log.info(), log.warning() ou log.error() no script.") + "</div>"));
    if (stick) out.scrollTop = out.scrollHeight; return; }
  const keep = out.scrollTop; setTimeout(() => { if (pnTab === "st") out.scrollTop = keep; }, 0);
  const c = C.find((x?) => x.strategy); if (!c){ out.innerHTML = '<div class="muted">' + t("O testador mostra o resultado de scripts strategy() no gráfico ativo.") + "</div>"; return; }
  const s = c.strategy, tot = s.closed.length, win = s.closed.filter((x?) => x.profit > 0).length, gp = s.grossprofit || 0, gl = Math.abs(s.grossloss || 0), cur0 = s.config.currency || "USD";
  const money = (v?) => (v >= 0 ? "" : "−") + fmt(Math.abs(v || 0), 2) + " " + cur0, cls = (v?) => v > 0 ? "pos" : v < 0 ? "neg" : "";
  const rows = [[t("Lucro líquido"), money(s.netprofit), cls(s.netprofit), s.config.initial_capital ? " (" + fmt((s.netprofit || 0) / s.config.initial_capital * 100, 2) + "%)" : ""], [t("Lucro bruto"), money(gp), "pos"], [t("Prejuízo bruto"), money(-gl), "neg"],
    [t("Fator de lucro"), gl ? fmt(gp / gl, 3) : "—"], [t("Operações fechadas"), String(tot)], [t("Taxa de acerto"), tot ? fmt(win / tot * 100, 2) + "%" : "—"], [t("Drawdown máximo"), money(-(s.max_drawdown || 0)), "neg"],
    [t("Lucro em aberto"), money(s.openprofit), cls(s.openprofit)], [t("Comprar e segurar"), money(s.bh), cls(s.bh)], ["Sharpe", s.sharpe != null && isFinite(s.sharpe) ? fmt(s.sharpe, 3) : "—"]];
  out.innerHTML = "<h5>" + escH(s.config.title || "") + "</h5><table>" + rows.map((r?) => "<tr><td>" + r[0] + '</td><td class="' + (r[2] || "") + '">' + r[1] + (r[3] || "") + "</td></tr>").join("") + "</table>" +
    "<h5>" + t("Lista de operações") + "</h5><table>" + s.closed.slice(-100).reverse().map((x?, k?) => "<tr><td>" + (tot - k) + " · " + escH(String(x.entry_id || "")) + " " + (x.size >= 0 ? "Long" : "Short") + "<br><span class=muted>" + fmtTimeFull(x.entry_time) + " → " + fmtTimeFull(x.exit_time) + '</span></td><td class="' + cls(x.profit) + '">' + money(x.profit) + "</td></tr>").join("") + "</table>";
}
const fmtTimeFull = (ms?) => { if (ms == null) return "—"; try { return new Date(ms).toLocaleString(LOCALE, {day:"2-digit", month:"2-digit", year:"2-digit", hour:"2-digit", minute:"2-digit"}); } catch(e){ return String(ms); } };
/* escolher script: meus scripts, indicadores padrão e exemplos (com busca) */
function pnPicker(anchor?, onPick?){ document.querySelectorAll(".pnpick").forEach((x?) => x.remove());
  const box = document.createElement("div"); box.className = "pnpick"; box.innerHTML = '<input type="search" placeholder="' + t("Buscar") + '"><div class="lst"></div>'; document.body.appendChild(box);
  const lst = box.querySelector(".lst"), q = box.querySelector("input");
  const draw = () => { const f = q.value.trim().toLowerCase(), m = (s?) => !f || s.toLowerCase().includes(f); let h = "";
    const mine = pnScripts().filter((s?) => m(s.name)); if (mine.length) h += '<div class="fh">' + t("Meus scripts") + "</div>" + mine.map((s?) => '<button data-k="mine" data-id="' + s.id + '">' + escH(s.name) + "<small>" + fmtTimeFull(s.updated).split(" ")[0] + "</small></button>").join("");
    const std = Object.keys(PINE_STD).filter(m); if (std.length) h += '<div class="fh">' + t("Indicadores padrão") + "</div>" + std.map((n?) => '<button data-k="std" data-n="' + escH(n) + '">' + escH(n) + "</button>").join("");
    const ex = Object.keys(typeof PINE_EX !== "undefined" ? PINE_EX : {}).filter(m); if (ex.length) h += '<div class="fh">' + t("Exemplos") + "</div>" + ex.map((n?) => '<button data-k="ex" data-n="' + escH(n) + '">' + escH(n) + "</button>").join("");
    lst.innerHTML = h || '<div class="fh">' + t("Nada encontrado") + "</div>"; };
  draw(); q.addEventListener("input", draw); setTimeout(() => q.focus(), 20);
  lst.addEventListener("click", (e?) => { const b = e.target.closest("button"); if (!b) return; const k = b.dataset.k;
    if (k === "mine"){ const s = pnScripts().find((x?) => x.id === b.dataset.id); if (s) onPick({id:s.id, name:s.name, src:s.src, kind:"mine"}); }
    else onPick({name:b.dataset.n, src:k === "std" ? PINE_STD[b.dataset.n] : PINE_EX[b.dataset.n], kind:k});
    box.remove(); });
  const r = anchor.getBoundingClientRect(); box.style.left = Math.max(6, Math.min(innerWidth - 336, r.left)) + "px"; box.style.top = Math.min(innerHeight - 200, r.bottom + 4) + "px";
  setTimeout(() => document.addEventListener("pointerdown", function cl(e?: any){ if (!box.contains(e.target)){ box.remove(); document.removeEventListener("pointerdown", cl, true); } }, true), 0); }

/* ---------- ligações do painel ---------- */
(function(){
  const ta = $("pnCode"); if (!ta) return;
  /* volta ao último script aberto */
  const last = store.pineCur && pnScripts().find((x?) => x.id === store.pineCur);
  if (last) pnCur = {id:last.id, name:last.name, src:last.src, kind:"mine"}; else if (store.pineDraft) pnCur = Object.assign({}, store.pineDraft);
  ta.value = pnCur ? pnCur.src : ""; if (pnCur && pnCur.kind !== "mine" && store.pineDraft) ta.value = store.pineDraft.src;
  pnGutter(); pnHead();
  ta.addEventListener("scroll", () => { const pre = $("pnHl"); if (pre){ pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; } });
  let tm = 0; ta.addEventListener("input", () => { pnGutter(); pnHead(); clearTimeout(tm); tm = setTimeout(() => { if (pnCur && pnCur.kind !== "mine"){ store.pineDraft = {name:pnCur.name, src:ta.value, kind:pnCur.kind}; save(); } }, 800); });
  ta.addEventListener("scroll", () => { $("pnGut").scrollTop = ta.scrollTop; });
  ta.addEventListener("keydown", (e?) => {
    if (e.key === "Tab"){ e.preventDefault(); const a = ta.selectionStart, b = ta.selectionEnd; ta.setRangeText("    ", a, b, "end"); ta.dispatchEvent(new Event("input")); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s"){ e.preventDefault(); pnSave(false); }
    else if ((e.ctrlKey || e.metaKey) && e.key === "Enter"){ e.preventDefault(); pnAddToChart(); }
    else if (e.key === "Enter"){ /* mantém o recuo da linha (e aumenta depois de "=>" ou de linha que abre bloco) */
      const a = ta.selectionStart, line = ta.value.slice(ta.value.lastIndexOf("\n", a - 1) + 1, a), ind = (line.match(/^\s*/) || [""])[0] + (/(=>|\bif\b.*|\bfor\b.*|\bwhile\b.*|\belse|\bswitch\b.*)\s*$/.test(line) && !/^\s*\/\//.test(line) ? "    " : "");
      e.preventDefault(); ta.setRangeText("\n" + ind, a, ta.selectionEnd, "end"); ta.dispatchEvent(new Event("input")); } });
  /* nome do script: menu como o do TradingView (salvar, cópia, renomear, histórico, criar novo, recentes, abrir script…) */
  $("pnName").addEventListener("click", (e?) => { const b = e.currentTarget; if (reopenSame(b)){ popClosed.el = null; return; } window.pnNameMenu ? pnNameMenu(b) : pnPicker(b, (it?) => pnLoad(it)); });
  $("pnNew").addEventListener("click", () => pnLoad({kind:"new", name:t("Sem título"), src:'//@version=6\nindicator("Meu indicador", overlay=true)\nplot(ta.ema(close, 21), "MME 21", color.orange)\n'}));
  $("pnSave").addEventListener("click", () => pnSave(false));
  $("pnAdd").addEventListener("click", pnAddToChart);
  $("pnMore").addEventListener("click", (e?) => { const b = e.currentTarget; if (reopenSame(b)){ popClosed.el = null; return; } const r = b.getBoundingClientRect(), mine = pnCur && pnCur.kind === "mine";
    menu(r.right - 220, r.bottom + 4, [
      [t("Salvar como…"), () => pnSave(true)],
      [t("Renomear…"), () => { if (!mine) return pnSave(true); ask(t("Nome do script"), pnCur.name).then((n?) => { if (!n) return; const s = pnScripts().find((x?) => x.id === pnCur.id); if (s){ s.name = n; pnCur.name = n; save(); pnHead(); } }); }, {disabled:!mine}],
      [t("Publicar na comunidade…"), () => { const src = ($("pnCode") as HTMLTextAreaElement).value; if (!window.tmCom) return;
        tmCom.publish(src || (pnCur && pnCur.src) || "", pnCur && pnCur.name); }],
      [t("Remover do gráfico"), () => { const sl = cur(), sid = pnSid(); sl.inds = sl.inds.filter((ind?) => !(ind.type === "pine" && ind.params.sid === sid)); applyInds(); pnHead(); pinePanelRefresh(); }, {disabled:!pnOnChart().length}],
      "-",
      ["", () => { store.pinePush = !store.pinePush; syncSide(); save(); }, {html:'<span class="ckb">' + (store.pinePush ? ph("check") : "") + "</span>" + escH(t("Manter aberto junto com os outros painéis"))}],
      "-",
      [t("Excluir script"), () => { if (!mine) return; const id = pnCur.id; confirmBox(t("Excluir script"), t("Excluir o script \"{0}\"?", pnCur.name), t("Excluir"), () => { pnDelete(id); pnLoad({kind:"new", name:t("Sem título"), src:""}); }); }, {disabled:!mine}]]); });
  document.querySelectorAll("#pinePane .pn-tabs button").forEach((b?: any) => b.addEventListener("click", () => { pnTab = b.dataset.t; document.querySelectorAll("#pinePane .pn-tabs button").forEach((x?) => x.classList.toggle("on", x === b)); pinePanelRefresh(); setTimeout(() => { $("pnOut").scrollTop = pnTab === "log" ? 1e9 : 0; }, 5); }));
  document.querySelectorAll('#siderail [data-tab="pinePane"]').forEach((b?) => b.addEventListener("click", () => setTimeout(pinePanelRefresh, 0)));
  setInterval(() => { if (store.pineOpen) pinePanelRefresh(); }, 3000);
})();

/* ---------- lista de indicadores (ƒx): busca, meus scripts e indicadores padrão em Pine ---------- */
// @ts-expect-error -- troca de propósito a função global de outra parte (o app é um script só)
buildFx = ((f0?) => function(){ f0();
  const pop = $("fxPop"), hs = [...pop.querySelectorAll("h4")], hNat = hs.find((h?) => h.textContent === "Indicadores padrão"), hMine = hs.find((h?) => h.textContent === "Meus indicadores (Pine)");
  if (hNat) hNat.textContent = t("Indicadores do app");
  if (hMine){ hMine.textContent = t("Pine Script"); }
  const anchor = hMine || hNat; if (!anchor) return;
  const srch = document.createElement("input"); srch.type = "search"; srch.className = "fxs"; srch.placeholder = t("Buscar indicador"); anchor.parentNode.insertBefore(srch, anchor);
  const sec = (title?, items?) => { if (!items.length) return null; const h = document.createElement("h4"); h.style.marginTop = "10px"; h.textContent = title; const g = document.createElement("div"); g.className = "add-grid";
    items.forEach(([name, src, sid]) => { const b = document.createElement("button"); b.textContent = "+ " + name; b.dataset.n = name.toLowerCase();
      b.addEventListener("click", () => { cur().inds.push({type:"pine", params:{src, inputs:pineDefIn(sid), _title:pnTitleOf(src) || name, sid}, hidden:false}); applyInds(); buildFx(); }); g.appendChild(b); });
    const row = pop.querySelector(".row"); pop.insertBefore(h, row); pop.insertBefore(g, row); return g; };
  sec(t("Meus scripts (Pine)"), pnScripts().map((s?) => [s.name, s.src, s.id]));
  sec(t("Indicadores padrão (Pine)"), Object.keys(PINE_STD).map((n?) => [n, PINE_STD[n], "std:" + n]));
  srch.addEventListener("input", () => { const f = srch.value.trim().toLowerCase(); pop.querySelectorAll(".add-grid button").forEach((b?) => { b.style.display = !f || (b.dataset.n || b.textContent.toLowerCase()).includes(f) ? "" : "none"; });
    pop.querySelectorAll(".add-grid").forEach((g?) => { const vis = [...g.children].some((b?) => b.style.display !== "none"), h = g.previousElementSibling; g.style.display = vis ? "" : "none"; if (h && h.tagName === "H4") h.style.display = vis ? "" : "none"; }); });
})(buildFx);
