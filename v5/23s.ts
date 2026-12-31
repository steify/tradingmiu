/* ======================================================================
   Editor Pine como editor de código:
   - atalhos de IDE: Alt+↑/↓ move a linha, Shift+Alt+↑/↓ copia a linha, Ctrl+/ comenta, Ctrl+Shift+K apaga a linha,
     Ctrl+D seleciona a próxima ocorrência, Ctrl+L seleciona a linha, Ctrl+] / Ctrl+[ e Tab / Shift+Tab mudam o recuo,
     Ctrl+G vai para a linha, F1 / Ctrl+Shift+P abre a paleta de comandos, Ctrl+O abre script; tudo com desfazer (Ctrl+Z);
   - menu do nome do script (como o TradingView): salvar, fazer uma cópia, renomear, histórico de versões, criar novo,
     usados recentemente e "Abrir script…";
   - histórico de versões: cada salvamento guarda uma versão (até 50 por script), com comparação lado a lado e restauração;
   - erro de sintaxe apontado no console com a linha (clicável) e marcado na numeração das linhas, conferido enquanto digita;
   - console recolhível e com altura ajustável; botão para empurrar os painéis ou sobrepor o gráfico.
   ====================================================================== */
(function(){
  const ta = $("pnCode"); if (!ta) return;
  const doc = () => ta.value;
  /* troca um trecho mantendo o desfazer do navegador (execCommand) */
  function edit(a?, b?, text?, selA?, selB?){
    ta.focus(); ta.setSelectionRange(a, b);
    let ok = false; try { ok = document.execCommand("insertText", false, text); } catch(e) {}
    if (!ok){ ta.setRangeText(text, a, b, "end"); ta.dispatchEvent(new Event("input")); }
    if (selA != null) ta.setSelectionRange(selA, selB == null ? selA : selB);
  }
  window.pnEdit = edit;
  /* linhas cobertas pela seleção: [início da primeira, fim da última (sem o \n)] */
  function lineSpan(){ const v = doc(), a = ta.selectionStart; let b = ta.selectionEnd; if (b > a && v[b - 1] === "\n") b--;
    const s = v.lastIndexOf("\n", a - 1) + 1; let e = v.indexOf("\n", b); if (e < 0) e = v.length; return [s, e]; }
  function moveLines(dir?){ const v = doc(), [s, e] = lineSpan(), a = ta.selectionStart, b = ta.selectionEnd, block = v.slice(s, e);
    if (dir < 0){ if (s === 0) return; const ps = v.lastIndexOf("\n", s - 2) + 1, prev = v.slice(ps, s - 1);
      edit(ps, e, block + "\n" + prev, a - (s - ps), b - (s - ps)); }
    else { if (e >= v.length) return; let ne = v.indexOf("\n", e + 1); if (ne < 0) ne = v.length; const next = v.slice(e + 1, ne), d = next.length + 1;
      edit(s, ne, next + "\n" + block, a + d, b + d); } }
  function copyLines(dir?){ const v = doc(), [s, e] = lineSpan(), a = ta.selectionStart, b = ta.selectionEnd, block = v.slice(s, e);
    if (dir < 0) edit(s, s, block + "\n", a, b); else { const d = block.length + 1; edit(e, e, "\n" + block, a + d, b + d); } }
  function deleteLines(){ const v = doc(), [s, e] = lineSpan(); const end = e < v.length ? e + 1 : e, start = e >= v.length && s > 0 ? s - 1 : s; edit(start, end, "", start); }
  function toggleComment(){ const v = doc(), [s, e] = lineSpan(), L = v.slice(s, e).split("\n"), a = ta.selectionStart, b = ta.selectionEnd;
    const all = L.filter((l?) => l.trim()).every((l?) => /^\s*\/\//.test(l));
    const ind = Math.min(...L.filter((l?) => l.trim()).map((l?) => l.match(/^\s*/)[0].length).concat([Infinity])); const k = isFinite(ind) ? ind : 0;
    const out = L.map((l?) => !l.trim() ? l : all ? l.replace(/^(\s*)\/\/ ?/, "$1") : l.slice(0, k) + "// " + l.slice(k)).join("\n");
    const d = out.length - (e - s); edit(s, e, out, a === b ? Math.max(s, a + (all ? -Math.min(3, a - s) : 3)) : s, a === b ? Math.max(s, b + (all ? -Math.min(3, b - s) : 3)) : s + out.length); }
  function indent(dir?){ const v = doc(), [s, e] = lineSpan(), L = v.slice(s, e).split("\n");
    const out = L.map((l?) => dir > 0 ? "    " + l : l.replace(/^( {1,4}|\t)/, "")).join("\n"); edit(s, e, out, s, s + out.length); }
  function selectNext(){ const v = doc(); let a = ta.selectionStart, b = ta.selectionEnd;
    if (a === b){ const m = /[\w.]*$/.exec(v.slice(0, a))[0], n = /^[\w]*/.exec(v.slice(a))[0]; ta.setSelectionRange(a - m.length, a + n.length); return; }
    const w = v.slice(a, b); let i = v.indexOf(w, b); if (i < 0) i = v.indexOf(w); if (i >= 0){ ta.setSelectionRange(i, i + w.length); scrollToSel(); } }
  function selectLine(){ const [s, e] = lineSpan(); ta.setSelectionRange(s, Math.min(doc().length, e + 1)); }
  function scrollToSel(){ const line = doc().slice(0, ta.selectionStart).split("\n").length - 1, lh = parseFloat(getComputedStyle(ta).lineHeight) || 18;
    const y = line * lh; if (y < ta.scrollTop || y > ta.scrollTop + ta.clientHeight - lh * 2) ta.scrollTop = Math.max(0, y - ta.clientHeight / 3); }
  function gotoLine(n?, col?){ const L = doc().split("\n"); n = Math.max(1, Math.min(L.length, n | 0)); let p = 0; for (let i = 0; i < n - 1; i++) p += L[i].length + 1;
    p += Math.max(0, Math.min(L[n - 1].length, (col || 1) - 1)); ta.focus(); ta.setSelectionRange(p, p); scrollToSel(); }
  window.pnGotoLine = gotoLine;
  const askLine = () => ask(t("Ir para a linha"), "").then((v?: any) => { const n = parseInt(v, 10); if (n) gotoLine(n); });
  /* fecha automaticamente ( [ { " ' quando não há texto selecionado depois */
  const PAIRS = {"(":")", "[":"]", "{":"}", '"':'"', "'":"'"};

  /* ---------- paleta de comandos ---------- */
  const CMDS = () => [
    [t("Abrir script"), "Ctrl + O", () => openScript()],
    [t("Adicionar linha acima (copiar)"), "Shift + Alt + ↑", () => copyLines(-1)],
    [t("Copiar linha para baixo"), "Shift + Alt + ↓", () => copyLines(1)],
    [t("Mover linha para cima"), "Alt + ↑", () => moveLines(-1)],
    [t("Mover linha para baixo"), "Alt + ↓", () => moveLines(1)],
    [t("Alternar comentário da linha"), "Ctrl + /", toggleComment],
    [t("Apagar linha"), "Ctrl + Shift + K", deleteLines],
    [t("Selecionar a próxima ocorrência"), "Ctrl + D", selectNext],
    [t("Selecionar a linha"), "Ctrl + L", selectLine],
    [t("Aumentar recuo"), "Ctrl + ]", () => indent(1)],
    [t("Diminuir recuo"), "Ctrl + [", () => indent(-1)],
    [t("Ir para a linha…"), "Ctrl + G", askLine],
    [t("Salvar script"), "Ctrl + S", () => pnSave(false)],
    [t("Fazer uma cópia…"), "", () => pnSave(true)],
    [t("Histórico de versões…"), "", () => pnHistory()],
    [t("Atualizar no gráfico"), "Ctrl + Enter", () => pnAddToChart()],
    [t("Alternar console"), "Ctrl + '", () => pnConsoleToggle()],
    [t("Empurrar os painéis ou sobrepor o gráfico"), "", () => pnPushToggle()],
    [t("Aumentar a fonte do editor"), "Ctrl + =", () => pnFont(1)],
    [t("Diminuir a fonte do editor"), "Ctrl + -", () => pnFont(-1)],
  ];
  function palette(){
    document.querySelectorAll(".pnpal").forEach((x?) => x.remove());
    const box = document.createElement("div"); box.className = "pnpal"; box.innerHTML = '<input type="text" value=">" spellcheck="false"><div class="lst"></div>';
    const ed = ta.closest(".pn-ed") || ta, r = ed.getBoundingClientRect(); box.style.left = (r.left + 16) + "px"; box.style.top = (r.top + 6) + "px"; box.style.width = Math.max(320, r.width - 32) + "px";
    document.body.appendChild(box); const q = box.querySelector("input"), lst = box.querySelector(".lst"); let k = 0, L = [];
    const selA = ta.selectionStart, selB = ta.selectionEnd;
    const draw = () => { const f = q.value.replace(/^>\s*/, "").toLowerCase(); L = CMDS().filter((c?) => !f || c[0].toLowerCase().includes(f)); k = Math.min(k, Math.max(0, L.length - 1));
      lst.innerHTML = L.map((c?, i?) => '<button class="' + (i === k ? "on" : "") + '" data-i="' + i + '"><span>' + escH(c[0]) + "</span><small>" + escH(c[1]) + "</small></button>").join("") || '<div class="muted">' + t("Nada encontrado") + "</div>"; };
    const run = (i?) => { const c = L[i]; box.remove(); if (!c) return; ta.focus(); ta.setSelectionRange(selA, selB); c[2](); };
    draw(); q.focus(); q.setSelectionRange(1, 1);
    q.addEventListener("input", () => { k = 0; draw(); });
    q.addEventListener("keydown", (e?) => { if (e.key === "ArrowDown"){ e.preventDefault(); k = Math.min(L.length - 1, k + 1); draw(); lst.querySelector(".on")?.scrollIntoView({block:"nearest"}); }
      else if (e.key === "ArrowUp"){ e.preventDefault(); k = Math.max(0, k - 1); draw(); lst.querySelector(".on")?.scrollIntoView({block:"nearest"}); }
      else if (e.key === "Enter"){ e.preventDefault(); run(k); } else if (e.key === "Escape"){ e.preventDefault(); box.remove(); ta.focus(); } });
    lst.addEventListener("click", (e?) => { const b = e.target.closest("button"); if (b) run(+b.dataset.i); });
    setTimeout(() => document.addEventListener("pointerdown", function cl(e?: any){ if (!box.contains(e.target)){ box.remove(); document.removeEventListener("pointerdown", cl, true); } }, true), 0);
  }
  window.pnPalette = palette;

  /* ---------- teclas ---------- */
  ta.addEventListener("keydown", (e?) => {
    const c = e.ctrlKey || e.metaKey, k = e.key;
    let done = true;
    if (e.altKey && !c && (k === "ArrowUp" || k === "ArrowDown")) (e.shiftKey ? copyLines : moveLines)(k === "ArrowUp" ? -1 : 1);
    else if (c && !e.shiftKey && (k === "/" || e.code === "Slash" || e.code === "NumpadDivide")) toggleComment();
    else if (c && e.shiftKey && k.toLowerCase() === "k") deleteLines();
    else if (c && !e.shiftKey && k.toLowerCase() === "d") selectNext();
    else if (c && !e.shiftKey && k.toLowerCase() === "l") selectLine();
    else if (c && k === "]") indent(1);
    else if (c && k === "[") indent(-1);
    else if (c && !e.shiftKey && k.toLowerCase() === "g") askLine();
    else if (c && !e.shiftKey && k.toLowerCase() === "o") openScript();
    else if (k === "F1" || (c && e.shiftKey && k.toLowerCase() === "p")) palette();
    else if (c && (k === "'" || e.code === "Quote")) pnConsoleToggle();
    else if (c && (k === "=" || k === "+")) pnFont(1);
    else if (c && k === "-") pnFont(-1);
    else if (k === "Tab" && (e.shiftKey || ta.selectionStart !== ta.selectionEnd && doc().slice(ta.selectionStart, ta.selectionEnd).includes("\n"))) indent(e.shiftKey ? -1 : 1);
    else if (!c && !e.altKey && PAIRS[k] && ta.selectionStart === ta.selectionEnd){
      const v = doc(), a = ta.selectionStart, nx = v[a] || "", pv = v[a - 1] || "";
      if ((k === '"' || k === "'") && (nx === k)) ta.setSelectionRange(a + 1, a + 1);
      else if ((k === '"' || k === "'") && /\w/.test(pv)) done = false;
      else if (/[\w]/.test(nx)) done = false;
      else edit(a, a, k + PAIRS[k], a + 1);
    }
    else if (!c && (k === ")" || k === "]" || k === "}") && doc()[ta.selectionStart] === k && ta.selectionStart === ta.selectionEnd) ta.setSelectionRange(ta.selectionStart + 1, ta.selectionStart + 1);
    else if (k === "Backspace" && !c && ta.selectionStart === ta.selectionEnd){ const v = doc(), a = ta.selectionStart; if (PAIRS[v[a - 1]] && PAIRS[v[a - 1]] === v[a]) edit(a - 1, a + 1, "", a - 1); else done = false; }
    else done = false;
    if (done){ e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  /* ---------- fonte do editor ---------- */
  function pnFont(d?){ store.pnFont = Math.max(10, Math.min(22, (store.pnFont || 13) + d)); save(); applyFont(); }
  function applyFont(){ const f = (store.pnFont || 13) + "px", lh = Math.round((store.pnFont || 13) * 1.45) + "px";
    [ta, $("pnHl"), $("pnGut")].forEach((el?) => { if (el){ el.style.fontSize = f; el.style.lineHeight = lh; } }); }
  applyFont();

  /* ---------- empurrar ou sobrepor (botão no cabeçalho, como no TradingView) ---------- */
  function pnPushToggle(){ store.pinePush = !store.pinePush; if (typeof syncSide === "function") syncSide(); save(); paintPush(); }
  function paintPush(){ const b = $("pnPush"); if (b){ b.classList.toggle("on", !!store.pinePush); b.title = t("Manter aberto junto com os outros painéis"); b.setAttribute("aria-label", b.title); b.setAttribute("aria-pressed", String(!!store.pinePush)); } }
  { const head = document.querySelector("#pinePane .pn-head"), more = $("pnMore");
    if (head && more && !$("pnPush")){ const b = ui.node(ui.icon("sidebar-simple", t("Manter aberto junto com os outros painéis"), {id:"pnPush", sm:true})); b.onclick = pnPushToggle; head.insertBefore(b, more); paintPush(); } }

  /* ---------- console: recolher e ajustar a altura ---------- */
  function pnConsoleToggle(){ store.pnConMin = !store.pnConMin; save(); paintConsole(); }
  window.pnConsoleToggle = pnConsoleToggle;
  function paintConsole(){ const bot: any = document.querySelector("#pinePane .pn-bot"); if (!bot) return; bot.classList.toggle("min", !!store.pnConMin);
    bot.style.flex = store.pnConMin ? "0 0 32px" : (store.pnConH ? "0 0 " + store.pnConH + "px" : "");
    const b = $("pnConMin"); if (b){ b.innerHTML = ph(store.pnConMin ? "caret-up" : "caret-down"); b.title = store.pnConMin ? t("Expandir o console") : t("Recolher o console"); } }
  { const bot: any = document.querySelector("#pinePane .pn-bot"), tabs = bot && bot.querySelector(".pn-tabs");
    if (bot && tabs && !$("pnConMin")){ const sp = document.createElement("span"); sp.style.flex = "1"; const b = ui.node(ui.icon("caret-down", t("Recolher o console"), {id:"pnConMin", sm:true})); b.onclick = pnConsoleToggle;
      tabs.append(sp, b); const dr = document.createElement("div"); dr.className = "pn-condrag"; dr.title = t("Arraste para ajustar a altura"); bot.prepend(dr);
      dr.addEventListener("pointerdown", (e?) => { e.preventDefault(); dr.setPointerCapture(e.pointerId); const y0 = e.clientY, h0 = bot.offsetHeight, pane = $("pinePane");
        const mv = (ev?) => { const nh = Math.max(32, Math.min(pane.clientHeight - 160, h0 + (y0 - ev.clientY))); store.pnConMin = nh < 50; store.pnConH = store.pnConMin ? store.pnConH : nh; bot.style.flex = "0 0 " + nh + "px"; bot.classList.toggle("min", store.pnConMin); };
        const up = () => { dr.removeEventListener("pointermove", mv); dr.removeEventListener("pointerup", up); save(); paintConsole(); };
        dr.addEventListener("pointermove", mv); dr.addEventListener("pointerup", up); }); }
    tabs && tabs.querySelectorAll("button[data-t]").forEach((b?) => b.addEventListener("click", () => { if (store.pnConMin){ store.pnConMin = false; save(); paintConsole(); } }));
    paintConsole(); }

  /* ---------- erro de sintaxe enquanto digita: console + linha marcada ---------- */
  let synErr = null, synT = 0;
  function synOf(src?){ let synErr = null;
    if (src.trim() && typeof Pineapple !== "undefined" && Pineapple.compile){ try { Pineapple.compile(src, {libResolver:typeof pineLibSrc === "function" ? pineLibSrc : undefined}); }
      catch(e){ const m = /^(\d+):(\d+):\s*(.*)$/s.exec(String(e.message || e)); if (m && !/não cobre|not cover|unsupported/i.test(m[3])) synErr = {line:+m[1], col:+m[2], msg:m[3]}; else if (e.line) synErr = {line:e.line, col:e.col || 1, msg:String(e.message || e)}; } }
    return synErr; }
  window.pnSynOf = synOf;
  function checkSyntax(){ synErr = synOf(doc());
    markGutter(); if (typeof pinePanelRefresh === "function" && store.pineOpen) pinePanelRefresh(); }
  window.pnSynErr = () => synErr; window.pnMarkGutter = markGutter;
  function markGutter(){ const g = $("pnGut"); if (!g) return; const n = doc().split("\n").length;
    g.innerHTML = Array.from({length:n}, (_?, i?) => synErr && synErr.line === i + 1 ? '<span class="err" title="' + escH(synErr.msg) + '">' + (i + 1) + "</span>" : String(i + 1)).join("\n"); g.scrollTop = ta.scrollTop; }
  ta.addEventListener("input", () => { clearTimeout(synT); synT = setTimeout(checkSyntax, 700); });
  setTimeout(checkSyntax, 1500);
  /* clique no erro do console: vai para a linha */
  $("pnOut") && $("pnOut").addEventListener("click", (e?) => { const a = e.target.closest("[data-line]"); if (a) gotoLine(+a.dataset.line, +a.dataset.col || 1); });

  /* ---------- menu do nome do script ---------- */
  function recent(){ const ids = (store.pnRecent || []).filter((id?) => pnScripts().some((s?) => s.id === id)); return ids.map((id?) => pnScripts().find((s?) => s.id === id)); }
  window.pnTouchRecent = (id?) => { if (!id) return; store.pnRecent = [id].concat((store.pnRecent || []).filter((x?) => x !== id)).slice(0, 6); };
  function openScript(){ pnPicker($("pnName"), (it?) => { if (pnDirty() && pnCur && pnCur.kind === "mine" && !confirm(t("Descartar as alterações não salvas?"))) return; pnLoad(it); }); }
  window.pnOpenScript = openScript;
  const NEW = {
    ind:'//@version=6\nindicator("Meu indicador", overlay=true)\nplot(ta.ema(close, 21), "MME 21", color.orange)\n',
    strat:'//@version=6\nstrategy("Minha estratégia", overlay=true)\nfast = ta.ema(close, 9)\nslow = ta.ema(close, 21)\nif ta.crossover(fast, slow)\n    strategy.entry("Compra", strategy.long)\nif ta.crossunder(fast, slow)\n    strategy.close("Compra")\n',
    lib:'//@version=6\n// @description Minha biblioteca\nlibrary("MinhaBiblioteca")\n\n// @function Soma dois números\nexport soma(float a, float b) =>\n    a + b\n'};
  const newScript = (k?) => pnLoad({kind:"new", name:t("Sem título"), src:NEW[k]});
  window.pnNameMenu = function(anchor?){
    const r = anchor.getBoundingClientRect(), mine = pnCur && pnCur.kind === "mine", R = recent();
    menu(r.left, r.bottom + 4, [
      ["", () => pnSave(false), {html:ph("cloud-arrow-up") + " " + escH(t("Salvar script")) + "<small class='kb'>Ctrl + S</small>", disabled:!pnDirty() && mine}],
      ["", () => pnSave(true), {html:ph("copy") + " " + escH(t("Fazer uma cópia…"))}],
      ["", () => { if (!mine) return pnSave(true); ask(t("Nome do script"), pnCur.name).then((n?) => { if (!n) return; const s = pnScripts().find((x?) => x.id === pnCur.id); if (s){ s.name = n; pnCur.name = n; save(); pnHead(); } }); }, {html:ph("pencil-simple") + " " + escH(t("Renomear…")), disabled:!mine}],
      ["", () => pnHistory(), {html:ph("clock-counter-clockwise") + " " + escH(t("Histórico de versões…")), disabled:!mine}],
      "-",
      ["", () => newScript("ind"), {html:ph("plus") + " " + escH(t("Criar novo indicador"))}],
      ["", () => newScript("strat"), {html:ph("plus") + " " + escH(t("Criar nova estratégia"))}],
      ["", () => newScript("lib"), {html:ph("plus") + " " + escH(t("Criar nova biblioteca"))}],
      ...(R.length ? ["-", {h:t("Usado recente")}].concat(R.map((s?) => ["", () => { if (pnDirty() && mine && !confirm(t("Descartar as alterações não salvas?"))) return; pnLoad({id:s.id, name:s.name, src:s.src, kind:"mine"}); }, {html:escH(s.name) + (pnCur && pnCur.id === s.id ? " " + ph("check") : "")}])) : []),
      "-",
      ["", openScript, {html:ph("folder-open") + " " + escH(t("Abrir script…")) + "<small class='kb'>Ctrl + O</small>"}]]);
  };

  /* ---------- histórico de versões ---------- */
  window.pnSnapshot = (s?) => { if (!s) return; s.versions = Array.isArray(s.versions) ? s.versions : [];
    const last = s.versions[s.versions.length - 1]; if (last && last.src === s.src) return; s.versions.push({n:(last ? last.n : 0) + 1, t:Date.now(), src:s.src}); if (s.versions.length > 50) s.versions = s.versions.slice(-50); };
  /* 0.53.9: histórico de versões como o do TradingView — lista por data com busca e Todos/Nomeado,
     comparação da versão escolhida com a anterior (lado a lado ou unificada), cores do código, rolagem nos dois
     sentidos (as duas colunas juntas), régua de alterações à direita e tela cheia */
  function pnDiff(A?, B?){
    let p = 0; while (p < A.length && p < B.length && A[p] === B[p]) p++;
    let e = 0; while (e < A.length - p && e < B.length - p && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
    const a = A.slice(p, A.length - e), b = B.slice(p, B.length - e), n = a.length, m = b.length, out = [];
    for (let i = 0; i < p; i++) out.push({t:"=", a:i, b:i});
    if (n * m <= 6e6){
      const W = m + 1, L = new Uint16Array((n + 1) * W);
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W + j] = a[i] === b[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
      let i = 0, j = 0;
      while (i < n || j < m){
        if (i < n && j < m && a[i] === b[j]){ out.push({t:"=", a:p + i, b:p + j}); i++; j++; }
        else if (j < m && (i >= n || L[i * W + j + 1] >= L[(i + 1) * W + j])){ out.push({t:"+", b:p + j}); j++; }
        else { out.push({t:"-", a:p + i}); i++; }
      }
    } else { for (let i = 0; i < n; i++) out.push({t:"-", a:p + i}); for (let j = 0; j < m; j++) out.push({t:"+", b:p + j}); }
    for (let i = 0; i < e; i++) out.push({t:"=", a:A.length - e + i, b:B.length - e + i});
    return out;
  }
  function pnHistory(){
    const s = pnCur && pnCur.kind === "mine" && pnScripts().find((x?) => x.id === pnCur.id); if (!s) return;
    if (!s.versions || !s.versions.length){ pnSnapshot(s); save(); }
    const V = s.versions.slice().reverse(); let sel = V[0], mode = store.pnHistMode === "u" ? "u" : "s", tab = "all", q = "";
    const m = document.createElement("div"); m.className = "modal open"; m.id = "pnHistModal";
    m.innerHTML = '<div class="dlg pnhist noglass"><div class="hh"><h3>' + escH(t("Histórico de versões")) + '<small>' + escH(s.name) + '</small></h3><span style="flex:1"></span>' +
      ui.icon("corners-out", t("Tela cheia"), {cls:"fs"}) + ui.icon("x", t("Fechar"), {cls:"x"}) + "</div>" +
      '<div class="hb"><div class="hl">' + ui.input({type:"search", icon:"magnifying-glass", ph:t("Pesquisar versões"), cls:"hs", attrs:{"aria-label":t("Pesquisar versões")}}) +
      ui.seg([["all", t("Todos")], ["named", t("Nomeado")]], "all", {key:"t", cls:"hseg"}) + '<div class="hlist"></div></div>' +
      '<div class="hd"><div class="htb">' + ui.icon("columns", t("Lado a lado"), {data:{m:"s"}}) + ui.icon("rows", t("Unificado"), {data:{m:"u"}}) + '<span style="flex:1"></span>' + ui.btn(t("Nomear versão"), {icon:"tag", cls:"nm", sm:true}) + "</div>" +
      '<div class="hbox"><div class="hcols"></div><div class="hruler"></div></div></div></div>' +
      '<div class="btns">' + ui.btn(t("Cancelar"), {kind:"quiet", cls:"cancel"}) + ui.btn(t("Restaurar esta versão"), {kind:"main", cls:"rest"}) + "</div></div>";
    document.body.appendChild(m);
    const dlg: any = m.querySelector(".pnhist"), close = () => m.remove();
    const dt = (v?) => new Date(v.t).toLocaleString(LOCALE, {day:"numeric", month:"short", hour:"2-digit", minute:"2-digit"});
    const hm = (v?) => new Date(v.t).toLocaleTimeString(LOCALE, {hour:"2-digit", minute:"2-digit"});
    const day = (v?) => { const d = new Date(v.t), y = d.getFullYear() !== new Date().getFullYear(); return d.toLocaleDateString(LOCALE, y ? {day:"numeric", month:"short", year:"numeric"} : {day:"numeric", month:"short"}).toUpperCase(); };
    m.querySelector(".x").onclick = close; m.querySelector(".cancel").onclick = close; m.addEventListener("mousedown", (e?) => { if (e.target === m) close(); });
    m.addEventListener("keydown", (e?) => { if (e.key === "Escape") close(); });
    m.querySelector(".fs").onclick = () => { dlg.classList.toggle("full"); m.querySelector(".fs").innerHTML = ph(dlg.classList.contains("full") ? "corners-in" : "corners-out"); };
    const list = m.querySelector(".hlist"), cols = m.querySelector(".hcols"), ruler = m.querySelector(".hruler");
    m.querySelector(".hs input").addEventListener("input", (e?) => { q = e.target.value.trim().toLowerCase(); drawList(); });
    m.querySelectorAll(".hseg button").forEach((b?) => b.onclick = () => { tab = b.dataset.t; ui.segSet(m.querySelector(".hseg"), b); drawList(); });
    m.querySelectorAll(".htb [data-m]").forEach((b?) => b.onclick = () => { mode = store.pnHistMode = b.dataset.m; save(); drawDiff(); });
    m.querySelector(".nm").onclick = () => { const nm = prompt(t("Nome da versão {0}", sel.n), sel.name || ""); if (nm === null) return; sel.name = nm.trim() || undefined; save(); drawList(); drawDiff(); };
    const drawList = () => {
      const shown = V.filter((v?) => (tab === "all" || v.name) && (!q || (v.n + " " + dt(v) + " " + (v.name || "")).toLowerCase().includes(q)));
      let html = "", last = "";
      for (const v of shown){ const d = day(v); if (d !== last){ html += '<div class="hday">' + escH(d) + "</div>"; last = d; }
        html += '<button class="' + (v === sel ? "on" : "") + '" data-n="' + v.n + '"><span>' + v.n + " · " + escH(hm(v)) + (v.name ? '<em>' + escH(v.name) + "</em>" : "") + "</span>" + (v === V[0] ? '<i title="' + escH(t("Versão atual")) + '">' + ph("check-circle") + "</i>" : "") + "</button>"; }
      list.innerHTML = html || '<p class="note" style="padding:12px">' + escH(tab === "named" ? t("Nenhuma versão nomeada. Escolha uma versão e use “Nomear versão”.") : t("Nenhuma versão encontrada.")) + "</p>";
      list.querySelectorAll("button").forEach((b?) => b.onclick = () => { sel = V.find((v?) => v.n === +b.dataset.n); drawList(); drawDiff(); }); };
    const row = (n?, mark?, code?, cls?) => '<div class="r ' + cls + '"><i>' + (n == null ? "" : n) + "</i><b>" + mark + "</b><span class=\"cd\">" + code + "</span></div>";
    const drawDiff = () => {
      m.querySelectorAll(".htb [data-m]").forEach((b?) => b.classList.toggle("on", b.dataset.m === mode));
      const prev = V[V.indexOf(sel) + 1], A = prev ? prev.src.split("\n") : [], B = sel.src.split("\n");
      const hlv = (src?, L?) => { pnUserFnCtx = pnUserFns(src); pnVerCtx = src || ""; try { return L.map((l?) => pnHlHtml(l).replace(/\n$/, "")); } finally { pnUserFnCtx = null; pnVerCtx = null; } };
      const hlA = hlv(prev ? prev.src : "", A), hlB = hlv(sel.src, B);
      const D = pnDiff(A, B), name = (v?) => v.n + " · " + dt(v) + (v.name ? " — " + v.name : "");
      if (mode === "s"){
        /* lado a lado: remoções e inclusões do mesmo trecho ficam na mesma altura */
        const L = [], R = []; let k = 0;
        while (k < D.length){ const d = D[k];
          if (d.t === "="){ L.push(row(d.a + 1, "", hlA[d.a], "")); R.push(row(d.b + 1, "", hlB[d.b], "")); k++; continue; }
          const del = [], add = []; while (k < D.length && D[k].t !== "="){ (D[k].t === "-" ? del : add).push(D[k]); k++; }
          for (let i = 0; i < Math.max(del.length, add.length); i++){
            L.push(del[i] ? row(del[i].a + 1, "−", hlA[del[i].a], "del") : row(null, "", "", "pad"));
            R.push(add[i] ? row(add[i].b + 1, "+", hlB[add[i].b], "add") : row(null, "", "", "pad")); } }
        cols.className = "hcols two";
        cols.innerHTML = '<div class="hcol"><div class="hh2">' + escH(prev ? name(prev) : t("(sem versão anterior)")) + '</div><div class="pane">' + L.join("") + '</div></div><div class="hcol"><div class="hh2">' + escH(name(sel)) + '</div><div class="pane">' + R.join("") + "</div></div>";
      } else {
        const U = D.map((d?) => d.t === "=" ? row(d.b + 1, "", hlB[d.b], "") : d.t === "-" ? row(d.a + 1, "−", hlA[d.a], "del") : row(d.b + 1, "+", hlB[d.b], "add"));
        cols.className = "hcols one";
        cols.innerHTML = '<div class="hcol"><div class="hh2">' + escH((prev ? name(prev) + "  →  " : "") + name(sel)) + '</div><div class="pane">' + U.join("") + "</div></div>";
      }
      /* as colunas rolam juntas, na vertical e na horizontal */
      const panes = [...cols.querySelectorAll(".pane")]; let lock = false;
      panes.forEach((p?) => p.addEventListener("scroll", () => { if (lock) return; lock = true; panes.forEach((o?) => { if (o !== p){ o.scrollTop = p.scrollTop; o.scrollLeft = p.scrollLeft; } }); lock = false; drawView(); }));
      /* régua: onde estão as alterações (clique para ir até lá) */
      const rows = panes[panes.length - 1].children, tot = rows.length || 1, marks = [];
      const rowsL = panes[0].children;
      for (let i = 0; i < tot; i++){ const c = (rowsL[i] && rowsL[i].className) + " " + (rows[i] && rows[i].className);
        if (/del|add/.test(c)) marks.push('<span class="' + (/del/.test(c) && /add/.test(c) ? "chg" : /del/.test(c) ? "del" : "add") + '" style="top:' + (100 * i / tot).toFixed(3) + "%;height:max(2px," + (100 / tot).toFixed(3) + '%)"></span>'); }
      ruler.innerHTML = marks.join("") + '<span class="view"></span>';
      ruler.onmousedown = (e?) => { const r = ruler.getBoundingClientRect(), p0 = panes[0]; p0.scrollTop = (e.clientY - r.top) / r.height * p0.scrollHeight - p0.clientHeight / 2; };
      const drawView = () => { const p0 = panes[0], v: any = ruler.querySelector(".view"); if (!v || !p0.scrollHeight) return; v.style.top = (100 * p0.scrollTop / p0.scrollHeight) + "%"; v.style.height = (100 * p0.clientHeight / p0.scrollHeight) + "%"; };
      drawView();
      /* começa na primeira alteração */
      const first: any = cols.querySelector(".r.del, .r.add"); if (first){ const y = first.getBoundingClientRect().top - panes[0].getBoundingClientRect().top; if (y > panes[0].clientHeight * .6) panes[0].scrollTop = y - panes[0].clientHeight / 3; }
      const rb: any = m.querySelector(".rest"); rb.disabled = sel.src === doc(); };
    m.querySelector(".rest").onclick = () => { edit(0, doc().length, sel.src, 0); close(); toast(t("Pine Script"), t("Versão {0} restaurada no editor; salve para mantê-la.", sel.n)); };
    drawList(); drawDiff();
  }
  window.pnHistory = pnHistory;
})();
