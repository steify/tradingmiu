/* ======================================================================
   TradingMiu para celular: lista de observação como tela inicial; toque abre o gráfico
   ====================================================================== */
(function(){
  if (!LC) return;
  window.TM_MOBILE = true;
  const svg = d => '<svg viewBox="0 0 24 24">' + d + "</svg>";
  if (typeof TOOL_NAMES === "object") TOOL_NAMES.measure = "Régua";   /* sem "(Shift + clique)" no toque */
  /* um gráfico por vez */
  if (P.layout !== "1"){ P.layout = "1"; P.selected = 0; render(); }
  if (store.mCols == null){ store.mCols = 1; store.cols.pct = true; store.cols.chg = false; store.cols.ex = false; }
  applyCols();
  try { if (localStorage.getItem("tm-keepon") === "1" && window.TmAndroid && TmAndroid.setKeepScreenOn) TmAndroid.setKeepScreenOn(true); } catch(e) {}
  /* configurações do app no celular: botão ⋯ da lista */
  { const r = document.createElement("div"); r.className = "row"; const b = document.createElement("button"); b.textContent = t("Configurações do app…");
    b.onclick = () => { closePops(); openCfg(P.selected, "app"); }; r.appendChild(b); $("colPop").appendChild(r); }
  /* barra de navegação inferior */
  const nav = document.createElement("nav"); nav.id = "mNav";
  nav.innerHTML = '<button data-s="list">' + ph("list") + "<span>" + t("Lista") + "</span></button>" +
    '<button data-s="chart">' + ph("chart-line-up") + "<span>" + t("Gráfico") + "</span></button>" +
    '<button data-s="alerts">' + ph("alarm") + "<span>" + t("Alertas") + "</span></button>" +
    '<button data-s="trade">' + ph("arrows-down-up") + "<span>" + t("Negociar") + "</span></button>" +
    '<button data-s="me">' + ph("user") + "<span>" + t("Perfil") + "</span></button>";
  $("app").appendChild(nav);
  /* 0.45.0: painel de trade como tela própria (ao lado de Alertas), com o gráfico em miniatura opcional */
  { const tp = $("tradePane"); if (tp){ tp.classList.add("tabpane"); const sb = document.querySelector("#aside .side-body"); if (sb) sb.insertBefore(tp, sb.querySelector(".foot")); } }
  function show(s){
    store.mScreen = s; save();
    document.body.classList.toggle("m-list", s !== "chart"); document.body.classList.toggle("m-chart", s === "chart");
    if (s === "chart"){ document.body.classList.remove("m-draw"); setTimeout(() => panes.forEach(p => p && p.chart && p.chart.timeScale().applyOptions({})), 50); }
    else { store.sideTab = s === "alerts" ? "alPane" : s === "trade" ? "tradePane" : s === "me" ? "mePane" : s === "pine" ? "pinePane" : "wlPane"; store.sideOpen = true; syncSide(); if (s === "pine" && typeof pinePanelRefresh === "function") setTimeout(pinePanelRefresh, 0); }
    nav.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.s === s));
    if (window.tmTrade){ if (s === "trade"){ tmTrade.render(); tmTrade.poll(); } tmTrade.mini(); }
  }
  nav.addEventListener("click", e => { const b = e.target.closest("button"); if (b) show(b.dataset.s); });
  /* tocar num ativo abre o gráfico dele */
  $("wl").addEventListener("click", e => { if (e.target.closest("li.row")) show("chart"); });
  /* ===== barra inferior do gráfico (como no app do TradingView): ativo · tempo gráfico · ferramentas =====
     tocar no ativo = buscar; arrastar para cima/baixo = próximo/anterior da lista
     tocar no tempo gráfico = escolher; arrastar para cima/baixo = próximo/anterior tempo gráfico */
  const step = d => { const l = currentList().filter(s => !s.startsWith("###")); if (!l.length) return; const i = l.indexOf(cur().symbol); setSymbol(P.selected, l[(i + d + l.length) % l.length]); };
  /* tempos gráficos: lista dos mais comuns + personalizados; a roda mostra só os favoritos */
  /* grupos, favoritos e personalizados vêm do núcleo (os mesmos do Windows) */
  const sec = ivSecM;
  const favs = () => { const f = ivFavs(); return f.length ? f : ["60"]; };
  const nearIv = (v, d) => { const f = favs(), s = sec(v); if (d > 0) return f.find(k => sec(k) > s) || null; const r = f.filter(k => sec(k) < s); return r.length ? r[r.length - 1] : null; };
  const stepIv = d => { const k = nearIv(cur().interval, d); if (k) setIntervalSel(k); };
  ["fxPop", "stylePop"].forEach(id => document.body.appendChild($(id)));   // folhas de baixo, fora do cabeçalho (oculto)
  const bar = document.createElement("div"); bar.id = "mBar";
  bar.innerHTML = '<div class="wheel" id="mSym"><div class="col"></div></div><div class="wheel" id="mIv"><div class="col"></div></div><span class="sp"></span>' +
    '<button id="mDraw" title="' + t("Desenhar") + '" aria-label="' + t("Desenhar") + '">' + svg('<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>') + "</button>" +   /* ícones originais */
    '<button id="mFx" title="' + t("Indicadores") + '" aria-label="' + t("Indicadores") + '">' + svg('<path d="M3 17c3 0 3-10 6-10s3 10 6 10 3-6 6-6"/><path d="M3 12h3"/>') + "</button>" +
    '<button id="mMore" title="' + t("Mais") + '" aria-label="' + t("Mais") + '">' + ph("dots-three") + "</button>";
  $("center").appendChild(bar);
  const ivPop = document.createElement("div"); ivPop.className = "pop"; ivPop.id = "mIvPop"; document.body.appendChild(ivPop);
  /* rodas (como no app do TradingView): mostram o anterior e o próximo apagados; arrastar gira, tocar abre a escolha */
  const symList = () => currentList().filter(s => !s.startsWith("###"));
  const near = (arr, v, d) => { if (!arr.length) return null; const i = arr.indexOf(v); return i < 0 ? null : arr[(i + d + arr.length) % arr.length]; };
  const shortName = s => { const k = s.indexOf(":"); return k < 0 ? s : s.slice(k + 1); };
  function fillWheel(id, prev, curEl, next){
    const col = $(id).querySelector(".col"); col.innerHTML = ""; col.style.transform = ""; col.classList.remove("drum"); $(id).style.width = "";
    [prev, curEl, next].forEach((x, k) => { const d = document.createElement("div"); d.className = "it" + (k === 1 ? " on" : ""); if (x instanceof Node) d.appendChild(x); else d.textContent = x || ""; col.appendChild(d); });
  }
  function syncBar(){
    const s = cur(); if (!s) return; const l = symList();
    /* nome como na lista de observação (com P/S de perpétuo ou spot, sem a corretora) */
    const symEl = x => { if (!x) return ""; const sp = document.createElement("span"); sp.className = "nm"; sp.appendChild(symLabel(x, {icon:false, ex:false})); return sp; };
    const nb = d => l.length > 1 ? near(l, s.symbol, d) : null;
    fillWheel("mSym", symEl(nb(-1)), symEl(s.symbol), symEl(nb(1)));
    fillWheel("mIv", nearIv(s.interval, -1) ? ivLabel(nearIv(s.interval, -1)) : "", ivLabel(s.interval), nearIv(s.interval, 1) ? ivLabel(nearIv(s.interval, 1)) : "");
  }
  const _st = syncTop; syncTop = function(){ _st.apply(this, arguments); syncBar(); };
  syncBar();
  const isOpen = id => { const e = $(id); return !!(e && e.classList.contains("open") && !e.classList.contains("closing")); };
  $("mFx").addEventListener("click", () => { const was = isOpen("fxPop"); closeSheets(); if (!was) togglePop("fxPop"); });
  $("mDraw").addEventListener("click", () => { document.body.classList.toggle("m-draw"); $("mDraw").classList.toggle("on", document.body.classList.contains("m-draw")); });
  /* ⋯ abre uma folha igual à dos indicadores */
  const morePop = document.createElement("div"); morePop.className = "pop"; morePop.id = "mMorePop"; document.body.appendChild(morePop);
  function openMore(){
    morePop.innerHTML = '<div class="mlist"></div>';
    [[t("Tipo de gráfico"), () => togglePop("stylePop")],
     [t("Criar alerta"), () => openAlertDlg({symbol:cur().symbol, price:quotes[cur().symbol] ? quotes[cur().symbol].c : undefined})],
     [t(panes[P.selected] && panes[P.selected].rp ? "Sair do replay" : "Replay de barras"), () => rpToggle()],
     [t("Configurações do gráfico…"), () => openCfg(P.selected)],
     [t("Resetar gráfico"), () => askResetView(panes[P.selected])],
     [t("Configurações do app…"), () => openCfg(P.selected, "app")]].forEach(([lab, fn]) => {
      const b = document.createElement("button"); b.textContent = lab; b.onclick = () => { closeSheets(); fn(); }; morePop.firstChild.appendChild(b); });
    morePop.classList.add("open");
  }
  const moreOwns = () => ["mMorePop", "stylePop", "cfgModal", "alModal", "indModal", "ntModal", "cfmModal"].some(isOpen);
  $("mMore").addEventListener("click", () => { const was = moreOwns(); closeSheets(); if (!was) openMore(); });
  const STAR = ph("star");
  /* folha de tempos gráficos (como no app do TradingView): fileiras roláveis por categoria, favoritos no topo */
  function buildIvPop(){
    const groups = ivGroupsFull(); groups.unshift(["Favoritos", favs()]);
    ivPop.innerHTML = '<h3 class="mivt">' + t("Tempo gráfico") + "</h3>";
    groups.forEach(([n, l]) => { if (!l.length) return; if (n !== "Favoritos") l.sort((a, b) => sec(a) - sec(b));
      const h = document.createElement("h5"); h.textContent = t(n); ivPop.appendChild(h);
      const g = document.createElement("div"); g.className = "mivr"; ivPop.appendChild(g);
      l.forEach(k => {
        const it = document.createElement("div"); it.className = "mit" + (k === cur().interval ? " active" : "") + (store.ivFav.includes(k) ? " fav" : "");
        const b = document.createElement("button"); b.className = "k"; b.textContent = ivLabel(k); b.onclick = () => { closePops(); setIntervalSel(k); };
        const st = document.createElement("button"); st.className = "st"; st.innerHTML = STAR; st.title = t("Favoritos na roda");
        st.onclick = e => { e.stopPropagation(); const i = store.ivFav.indexOf(k); if (i >= 0) store.ivFav.splice(i, 1); else store.ivFav.push(k); save(); const y = ivPop.scrollTop; buildIvPop(); ivPop.scrollTop = y; syncBar(); };
        it.append(b, st);
        if (store.ivCustom.includes(k) && n !== "Favoritos"){ const x = document.createElement("button"); x.className = "rm"; x.textContent = "×"; x.title = t("Remover");
          x.onclick = e => { e.stopPropagation(); store.ivCustom.splice(store.ivCustom.indexOf(k), 1); const i = store.ivFav.indexOf(k); if (i >= 0) store.ivFav.splice(i, 1); save(); buildIvPop(); syncBar(); }; it.appendChild(x); }
        g.appendChild(it);
      });
      setTimeout(() => { const a = g.querySelector(".mit.active"); if (a) g.scrollLeft = a.offsetLeft - 16; });
    });
    const o = document.createElement("button"); o.className = "mivo"; o.textContent = t("Adicionar intervalo personalizado"); o.onclick = () => { closePops(); openIv(""); }; ivPop.appendChild(o);
  }
  function openIvPop(){ const was = isOpen("mIvPop"); closeSheets(); if (!was){ buildIvPop(); ivPop.classList.add("open"); } }
  /* ===== rodas com rolagem livre (como no app do TradingView) =====
     arrastar o ativo ou o tempo gráfico abre uma lista no meio da tela que gira com inércia;
     ao parar, o item do centro é aplicado. Tocar sem arrastar abre a busca / a folha de tempos. */
  const ivLong = k => { let m, n, u;
    if (k === "D") return t("1 dia"); if (k === "W") return t("1 semana"); if (k === "M") return t("1 mês");
    if ((m = k.match(/^(\d+)S$/))){ n = +m[1]; u = LANG !== "pt" ? ["second","seconds"] : ["segundo","segundos"]; }
    else if ((m = k.match(/^(\d+)D$/))){ n = +m[1]; u = LANG !== "pt" ? ["day","days"] : ["dia","dias"]; }
    else if ((m = k.match(/^(\d+)W$/))){ n = +m[1]; u = LANG !== "pt" ? ["week","weeks"] : ["semana","semanas"]; }
    else { const x = +k; if (x % 60 === 0){ n = x / 60; u = LANG !== "pt" ? ["hour","hours"] : ["hora","horas"]; } else { n = x; u = LANG !== "pt" ? ["minute","minutes"] : ["minuto","minutos"]; } }
    return n + " " + u[n === 1 ? 0 : 1]; };
  const ov = document.createElement("div"); ov.id = "mWheel"; ov.innerHTML = '<div class="col"></div>'; document.body.appendChild(ov);
  const RH = 38;
  let W = null;   // estado da roda aberta
  function wheelOpen(kind){
    const items = kind === "sym" ? symList() : favs(), curV = kind === "sym" ? cur().symbol : cur().interval;
    if (!items.length) return null;
    let idx = items.indexOf(curV);
    if (idx < 0){ if (kind === "iv"){ const s = sec(curV); idx = items.filter(k => sec(k) < s).length - 0.5; } else idx = 0; }
    const col = ov.firstChild; col.innerHTML = "";
    items.forEach(v => { const d = document.createElement("div"); d.className = "it";
      if (kind === "sym") d.appendChild(symLabel(v, {size:20, ex:false, kind:false})); else d.textContent = ivLong(v);
      col.appendChild(d); });
    const r = $("gridWrap").getBoundingClientRect();
    ov.style.top = (r.top + r.height / 2) + "px"; ov.classList.add("open");
    return {kind, items, pos:Math.max(0, idx), v:0, last:null, raf:0};
  }
  function wheelPaint(){
    const col = ov.firstChild, c = Math.round(Math.max(0, Math.min(W.items.length - 1, W.pos)));
    col.style.transform = "translateY(" + (-W.pos * RH - RH / 2) + "px)";
    [...col.children].forEach((d, i) => { const dist = Math.abs(i - W.pos); d.style.opacity = Math.max(0, 1 - dist * 0.28); d.classList.toggle("on", i === c); });
    if (W.shown !== c){ if (W.shown != null) tick(); W.shown = c; }   // vibra a cada item que passa pelo centro
    drumPaint();
  }
  /* o próprio botão da barra gira como um tambor enquanto a lista anda */
  function drumPaint(){
    const el = $(W.kind === "sym" ? "mSym" : "mIv"), col = el.querySelector(".col");
    if (!W.cells){
      el.style.width = el.offsetWidth + "px"; col.innerHTML = ""; col.style.transform = ""; col.classList.add("drum");
      W.cells = W.items.map(v => { const d = document.createElement("div"); d.className = "it";
        if (W.kind === "sym"){ const sp = document.createElement("span"); sp.className = "nm"; sp.appendChild(symLabel(v, {icon:false, ex:false})); d.appendChild(sp); } else d.textContent = ivLabel(v);
        col.appendChild(d); return d; });
    }
    W.cells.forEach((d, i) => { const off = i - W.pos;
      if (Math.abs(off) > 2.2){ d.style.display = "none"; return; }
      const a = off * 38, y = Math.sin(a * Math.PI / 180) * 30;
      d.style.display = ""; d.style.transform = "translateY(" + y.toFixed(1) + "px) rotateX(" + (-a).toFixed(1) + "deg)";
      d.style.opacity = Math.max(0, Math.cos(a * Math.PI / 180)).toFixed(2); d.classList.toggle("on", Math.abs(off) < .5); });
  }
  function wheelFinish(){
    const c = Math.round(Math.max(0, Math.min(W.items.length - 1, W.pos))), v = W.items[c], kind = W.kind;
    const settle = () => { W.pos += (c - W.pos) * 0.35; wheelPaint();
      if (Math.abs(c - W.pos) > 0.01){ W.raf = requestAnimationFrame(settle); return; }
      W.pos = c; wheelPaint(); W = null;
      setTimeout(() => { ov.classList.remove("open"); if (kind === "sym"){ if (v !== cur().symbol) setSymbol(P.selected, v); else syncBar(); } else { if (v !== cur().interval) setIntervalSel(v); else syncBar(); } }, 120); };
    settle();
  }
  const wheel = (el, kind, onTap) => {
    let g = null;
    el.addEventListener("touchstart", e => { if (W && W.raf){ cancelAnimationFrame(W.raf); W = null; ov.classList.remove("open"); }
      g = {y:e.touches[0].clientY, y0:e.touches[0].clientY, t:performance.now(), moved:false}; }, {passive:true});
    el.addEventListener("touchmove", e => { if (!g) return; e.preventDefault();
      const y = e.touches[0].clientY, now = performance.now();
      if (!g.moved){ if (Math.abs(y - g.y0) < 6) return; g.moved = true; W = wheelOpen(kind); if (!W){ g = null; return; } }
      if (!W) return;
      const dp = -(y - g.y) / RH; W.pos = Math.max(-0.45, Math.min(W.items.length - 0.55, W.pos + dp));
      const dt = Math.max(1, now - g.t); W.v = W.v * 0.6 + (dp / dt) * 0.4;   // itens por ms
      g.y = y; g.t = now; wheelPaint(); }, {passive:false});
    const end = e => {
      if (!g) return; const moved = g.moved; g = null;
      if (!moved){ if (e.type === "touchend"){ e.preventDefault(); onTap(); } return; }
      if (!W) return;
      /* inércia: continua girando e desacelera até parar */
      let v = W.v * 16, lt = performance.now();
      const fling = () => { const now = performance.now(), f = (now - lt) / 16; lt = now;
        W.pos += v * f; v *= Math.pow(0.93, f);
        if (W.pos < 0 || W.pos > W.items.length - 1){ W.pos = Math.max(0, Math.min(W.items.length - 1, W.pos)); v = 0; }
        wheelPaint();
        if (Math.abs(v) > 0.02) W.raf = requestAnimationFrame(fling); else wheelFinish(); };
      fling(); };
    el.addEventListener("touchend", end); el.addEventListener("touchcancel", end);
    el.addEventListener("click", () => { if (!("ontouchstart" in window)) onTap(); });
  };
  /* um menu por vez: tocar no ativo fecha os outros; tocar em tempo gráfico, indicadores, desenho ou "mais" fecha a busca de
     ativos */
  wheel($("mSym"), "sym", () => { closeSheets(true); openSearch(""); });
  ["mIv", "mFx", "mMore", "mDraw"].forEach(id => $(id).addEventListener("pointerdown", () => { const m = $("srchModal"); if (m.classList.contains("open")){ m.classList.remove("open"); try { document.activeElement && document.activeElement.blur(); } catch(e) {} } }, true));
  wheel($("mIv"), "iv", openIvPop);
  /* cabeçalho flutuante no gráfico: ativo, preço e variação (como no TradingView) */
  const head = document.createElement("div"); head.id = "mHead"; head.innerHTML = '<div class="s"></div><div class="v"></div>'; $("gridWrap").appendChild(head);
  head.querySelector(".s").addEventListener("click", () => openSearch(""));
  setInterval(() => {
    const pn = panes[P.selected], s = cur(); if (!pn || !s || store.mScreen !== "chart") return;
    const sEl = head.querySelector(".s"); if (sEl.dataset.sym !== s.symbol){ sEl.dataset.sym = s.symbol; sEl.innerHTML = ""; sEl.appendChild(symLabel(s.symbol, {size:22, ex:false, kind:false})); sEl.querySelector(".n") && (sEl.querySelector(".n").textContent = shortName(s.symbol)); }
    const b = pn.bars, n = b.length; if (!n) { head.querySelector(".v").textContent = ""; return; }
    const hi = pn.hoverIdx != null && pn.hoverIdx >= 0 ? Math.min(pn.hoverIdx, n - 1) : null, i = hi != null ? hi : n - 1;
    /* sem a mira: preço e variação do dia (como na lista); com a mira: variação da vela apontada */
    const q = quotes[s.symbol], day = hi == null && q && q.c != null && q.o != null && isFinite(q.o);
    const x = b[i], c = day ? q.c : x.close, p = day ? q.o : i > 0 ? b[i - 1].close : c, ch = c - p, d = pn.dec || 2, cls = ch >= 0 ? "up" : "down";
    const chg = (ch >= 0 ? "+" : "") + fmt(ch, d) + " (" + (ch >= 0 ? "+" : "") + fmt(p ? ch / p * 100 : 0, 2) + "%)";
    const v = (l, val) => '<span class="lb">' + t(l) + '</span><span class="' + cls + '">' + val + "</span> ";
    head.querySelector(".v").innerHTML = hi != null   // com a mira: OHLC da vela apontada (como no TradingView)
      ? "<div>" + v("Abr", fmt(x.open, d)) + v("Máx.", fmt(x.high, d)) + v("Mín.", fmt(x.low, d)) + "</div><div>" + v("Fch", fmt(c, d)) + '<span class="' + cls + '">' + chg + "</span></div>"
      : '<span class="' + cls + '">' + fmt(c, d) + "&nbsp;&nbsp;" + chg + "</span>";
    const hh = head.offsetHeight + "px"; if (document.documentElement.style.getPropertyValue("--headH") !== hh) document.documentElement.style.setProperty("--headH", hh);
  }, 150);
  /* segurar o dedo no gráfico = mira (sem menu); a mira mostra a linha horizontal e o OHLC */
  document.addEventListener("contextmenu", e => { if (e.target.closest(".chart")){ e.preventDefault(); e.stopPropagation(); return; }
    /* toque longo fora dos campos de texto: sem menu de seleção/cópia */
    if (!e.target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) e.preventDefault(); }, true);
  /* ===== mira só ao segurar o dedo (toque simples não faz nada); outro toque fecha a mira =====
     com a mira: OHLC da vela no topo, valores dos indicadores na legenda e o botão "+" na escala */
  const xMode = () => LC.CrosshairMode.Normal;   // o ímã é só para os desenhos: a mira fica exatamente no dedo
  function xOff(pn){
    if (!pn || !pn.chart) return; const was = pn.xActive; pn.xActive = false;
    pn.chart.applyOptions(Object.assign({crosshair:{mode:LC.CrosshairMode.Hidden}}, was && pn._xScroll ? {handleScroll:pn._xScroll, handleScale:pn._xScale} : {})); try { pn.chart.clearCrosshairPosition(); } catch(e) {}
    pn.hoverIdx = null; pn._forceY = null; if (pn.plus) pn.plus.classList.remove("on"); pn.updPlus && pn.updPlus(null); pn.cell.classList.remove("xon"); pn.updLegend();
  }
  /* com a mira aberta o gráfico não rola nem dá zoom: arrastar o dedo só move a mira (como no TradingView) */
  function xMove(pn, cx, cy){
    const r = pn.body.getBoundingClientRect(), x = Math.max(0, Math.min(cx - r.left, pn.chart.timeScale().width() - 1)), y = Math.max(1, Math.min(cy - r.top, pn.mainPaneHeight() - 2));
    const ts = pn.chart.timeScale(), lg = ts.coordinateToLogical(x), tm = lg != null ? pn.logicalToTime(Math.round(lg)) : null, price = pn.series.coordinateToPrice(y);
    pn._forceY = y;   // a linha horizontal fica exatamente no dedo (a da biblioteca é desenhada pelo app)
    if (tm != null && price != null){ try { pn.chart.setCrosshairPosition(price, tm, pn.series); } catch(e) {} }
    pn.onCross({point:{x, y}, time:tm});
  }
  function xOn(pn, cx, cy){
    const r = pn.body.getBoundingClientRect(), y = cy - r.top; if (y > pn.mainPaneHeight()) return;
    pn.xActive = true; pn.cell.classList.add("xon");
    const o = pn.chart.options(); pn._xScroll = JSON.parse(JSON.stringify(o.handleScroll)); pn._xScale = JSON.parse(JSON.stringify(o.handleScale));
    pn.chart.applyOptions({handleScroll:false, handleScale:false, crosshair:{mode:xMode(pn), horzLine:{visible:false, labelVisible:false}}});
    xMove(pn, cx, cy); tick();
  }
  const _onCross = Pane.prototype.onCross;
  Pane.prototype.onCross = function(p){
    if (!this.xActive){ if (this.hoverIdx != null){ this.hoverIdx = null; this.updLegend(); } if (this.plus) this.plus.classList.remove("on"); return; }
    this.hover = true; return _onCross.call(this, p);
  };
  const _mount = mount; mount = function(i){ _mount(i); xOff(panes[i]); };
  panes.forEach(pn => xOff(pn));
  let lp = null;
  document.addEventListener("touchstart", e => {
    const body = e.target.closest(".chart"); clearTimeout(lp && lp.t); lp = null;
    if (!body || e.touches.length > 1 || e.target.closest(".pplus,.objbar,.legend .ind,.legend .ltog")) return;
    const cell = body.closest(".cell"), pn = cell && panes[+cell.dataset.i]; if (!pn || !pn.chart) return;
    const x0 = e.touches[0].clientX, y0 = e.touches[0].clientY;
    /* mira aberta: arrastar move a mira; um toque sem arrastar fecha */
    if (pn.xActive){ lp = {pn, x0, y0, xa:true, moved:false}; return; }
    lp = {pn, x0, y0, t:setTimeout(() => { if (lp && !pn._objTouch && !document.body.classList.contains("m-draw")) xOn(pn, lp.x0, lp.y0); }, 380)};
  }, {capture:true, passive:true});
  document.addEventListener("touchmove", e => {
    if (!lp || lp.done || !lp.pn) return; const t0 = e.touches[0];
    if (lp.pn.xActive){
      if (lp.xa && !lp.moved && Math.hypot(t0.clientX - lp.x0, t0.clientY - lp.y0) < 6) return;
      lp.moved = true; e.preventDefault(); xMove(lp.pn, t0.clientX, t0.clientY); return;
    }
    if (Math.hypot(t0.clientX - lp.x0, t0.clientY - lp.y0) > 8){ clearTimeout(lp.t); lp = null; }
  }, {capture:true, passive:false});
  document.addEventListener("touchend", () => {
    if (lp && lp.t) clearTimeout(lp.t);
    if (lp && lp.xa && !lp.moved) xOff(lp.pn);
    if (lp && lp.xa) lp = null;
  }, {capture:true, passive:true});
  /* tocar no nome de um indicador: bandeja com exibir/ocultar, configurar e remover */
  document.addEventListener("click", e => {
    if (!e.isTrusted) return;   // cliques disparados pelo próprio menu (botões ocultos da linha)
    const row = e.target.closest(".legend .ind"); if (!row || e.target.closest(".ltog")) return;
    e.stopPropagation(); const ib = a => row.querySelector('.ib [data-a="' + a + '"]');
    const off = row.classList.contains("off"), nm = (row.querySelector(".nm2") || {}).textContent || t("Indicador");
    menu(0, 0, [{h:nm}, [off ? t("Mostrar") : t("Ocultar"), () => ib("hide") && ib("hide").click()], [t("Configurações…"), () => ib("cfg") && ib("cfg").click()], "-", [t("Remover"), () => ib("del") && ib("del").click()]]);
  }, true);
  /* ===== folhas de baixo: abrem acima da barra, deslizam para cima e fecham arrastando para baixo ===== */
  /* fechar descendo (para trás da barra) antes de sumir */
  function slideOut(el, done){
    if (!el || el.classList.contains("closing")) return;
    el.classList.add("closing");
    setTimeout(() => { el.classList.remove("closing"); done(); }, 170);
  }
  closePops = function(){ document.querySelectorAll(".pop.open").forEach(p => slideOut(p, () => p.classList.remove("open"))); };
  /* instant = já saiu da tela (arrastada para baixo): fecha sem repetir a animação */
  function closeSheets(instant){
    let any = false;
    document.querySelectorAll(".pop.open:not(.closing)").forEach(p => { if (instant === true) p.classList.remove("open"); else slideOut(p, () => p.classList.remove("open")); any = true; });
    /* a janela do alerta fica aberta enquanto se usa o gráfico e as barras (só fecha por Cancelar/Criar ou arrastando para baixo) */
    document.querySelectorAll(".modal.open:not(.top):not(#alModal)").forEach(m => { const d = m.querySelector(".dlg"); if (instant === true) m.classList.remove("open"); else slideOut(d, () => m.classList.remove("open")); any = true; });
    if ($("ctx").classList.contains("open")){ closeCtx(); any = true; }
    return any;
  }
  window.closeSheets = closeSheets;
  /* teclado aberto: o teclado cobre os menus de baixo (barra de navegação e barra do gráfico somem enquanto digita) */
  const kbMax = {};
  function kbCheck(){
    const a = document.activeElement, typing = !!(a && a.matches && a.matches("input:not([type=checkbox]):not([type=range]):not([type=color]):not([type=radio]),textarea,[contenteditable=true]"));
    const k = innerWidth; if (!typing || !kbMax[k]) kbMax[k] = Math.max(kbMax[k] || 0, innerHeight);
    const on = typing && innerHeight < kbMax[k] - 120;
    if (on !== document.body.classList.contains("m-kb")){ document.body.classList.toggle("m-kb", on); sheetBottom(); }
  }
  window.addEventListener("resize", kbCheck); if (window.visualViewport) visualViewport.addEventListener("resize", kbCheck);
  document.addEventListener("focusin", () => setTimeout(kbCheck, 60)); document.addEventListener("focusout", () => setTimeout(kbCheck, 60));
  function sheetBottom(){
    if (document.body.classList.contains("m-kb")){ document.documentElement.style.setProperty("--sheetB", "0px"); return; }
    const nb = $("mNav").getBoundingClientRect().height, bb = store.mScreen === "chart" ? $("mBar").getBoundingClientRect().height : 0;
    document.documentElement.style.setProperty("--sheetB", (nb + bb) + "px");
  }
  sheetBottom(); window.addEventListener("resize", sheetBottom);
  const _show = show; show = function(s){ _show(s); sheetBottom(); };
  /* puxador e arrasto para baixo */
  const sheetOf = el => el.closest(".pop") || el.closest("#ctx") || el.closest(".modal:not(.top) .dlg");
  let drag = null;
  document.addEventListener("touchstart", e => {
    const sh = sheetOf(e.target); if (!sh) return;
    /* arrastar para baixo fecha só pelo puxador ou pelo título da janela. Antes valia qualquer ponto
       com a janela "no topo" — mas quem rola é a lista de dentro, então descer o dedo para rever o começo fechava o menu. */
    const y0 = e.touches[0].clientY, top = sh.getBoundingClientRect().top;
    const onHead = !!e.target.closest(".grab, .rd-head, .sheet-head") || (e.target.matches && e.target.matches(".dlg > h3, .pop > h3, .dlg > h3 *, .pop > h3 *")) || y0 - top < 44;
    if (!onHead || e.target.closest("input, textarea, select, button, a, [contenteditable=true]")) return;
    drag = {sh, y:y0, dy:0};
  }, {passive:true, capture:true});
  document.addEventListener("touchmove", e => {
    if (!drag) return; drag.dy = Math.max(0, e.touches[0].clientY - drag.y);
    if (drag.dy > 6){ drag.sh.style.transition = "none"; drag.sh.style.transform = "translateY(" + drag.dy + "px)"; }
  }, {passive:true, capture:true});
  document.addEventListener("touchend", () => {
    if (!drag) return; const {sh, dy} = drag; drag = null;
    sh.style.transition = "transform .18s ease-out";
    if (dy > 110){ sh.style.transform = "translateY(100%)"; setTimeout(() => { if (sh.closest("#alModal")) $("alModal").classList.remove("open"); closeSheets(true); sh.style.transform = ""; sh.style.transition = ""; }, 180); }
    else sh.style.transform = "";
  }, true);
  /* botões da barra ficam destacados enquanto o que eles abriram estiver aberto (como o lápis) */
  const syncOn = () => {
    const open = id => { const e = $(id); return !!(e && e.classList.contains("open")); };
    $("mFx").classList.toggle("on", open("fxPop"));
    $("mIv").classList.toggle("on", open("mIvPop"));
    $("mMore").classList.toggle("on", ["mMorePop", "stylePop", "cfgModal", "alModal", "indModal", "ntModal", "cfmModal"].some(open));
  };
  new MutationObserver(syncOn).observe(document.body, {subtree:true, attributes:true, attributeFilter:["class"]});
  /* tocar fora da janela (no fundo escuro) fecha */
  document.addEventListener("click", e => { if (e.target.classList && e.target.classList.contains("modal") && !e.target.classList.contains("top")) closeSheets(); });
  /* cada folha ganha o puxador no topo */
  new MutationObserver(() => document.querySelectorAll(".pop.open,#ctx.open,.modal.open:not(.top) .dlg").forEach(sh => {
    if (!sh.querySelector(":scope > .grab")){ const g = document.createElement("div"); g.className = "grab"; sh.prepend(g); }
  })).observe(document.body, {subtree:true, attributes:true, attributeFilter:["class"], childList:true});
  /* menus fecham ao tocar fora */
  document.addEventListener("pointerdown", e => {
    if ($("ctx").classList.contains("open") && !e.target.closest("#ctx,#mBar")) closeCtx();
    if (!e.target.closest(".pop,.anchor,#mBar")) closePops();
  }, true);
  /* escala de preço: arrastar para cima/baixo estica ou encolhe; toque duplo volta ao automático */
  let sc = null, lastTap = 0;
  document.addEventListener("pointerdown", e => {
    if (e.pointerType !== "touch") return;
    const body = e.target.closest(".chart"); if (!body) return;
    const cell = body.closest(".cell"), pn = cell && panes[+cell.dataset.i]; if (!pn || !pn.chart) return;
    const r = body.getBoundingClientRect(), x = e.clientX - r.left, psw = pn.chart.priceScale(pn.sc).width();
    const onScale = pn.sc === "right" ? x > r.width - psw : x < psw; if (!onScale) return;
    e.stopPropagation(); e.preventDefault();
    const ps = pn.chart.priceScale(pn.sc);
    if (Date.now() - lastTap < 320){ ps.setAutoScale(true); lastTap = 0; return; } lastTap = Date.now();
    const vr = ps.getVisibleRange(); if (!vr) return;
    sc = {pn, ps, y0:e.clientY, x0:e.clientX, from:vr.from, to:vr.to, moved:false}; pn.lockChart && pn.lockChart(true);
    /* tocar e segurar (sem arrastar): opções da escala, como no app do TradingView */
    const me = sc; me.lp = setTimeout(() => { if (sc !== me || me.moved) return; endSc(); lastTap = 0; openScaleCtx(me.x0, me.y0, me.pn); }, 520);
  }, true);
  document.addEventListener("pointermove", e => {
    if (!sc) return; e.preventDefault();
    if (!sc.moved && Math.abs(e.clientY - sc.y0) < 8 && Math.abs(e.clientX - sc.x0) < 8) return;
    sc.moved = true; clearTimeout(sc.lp);
    const f = Math.exp((e.clientY - sc.y0) / 160), c = (sc.from + sc.to) / 2, h = (sc.to - sc.from) / 2 * f;
    sc.ps.setAutoScale(false); sc.ps.setVisibleRange({from:c - h, to:c + h});
  }, {capture:true, passive:false});
  const endSc = () => { if (sc){ clearTimeout(sc.lp); sc.pn.lockChart && sc.pn.lockChart(false); sc = null; } };
  document.addEventListener("pointerup", endSc, true); document.addEventListener("pointercancel", endSc, true);
  /* botão/gesto "voltar" do Android; no iOS, deslizar a partir da borda esquerda; na web, o voltar do navegador */
  window.tmBack = () => {
    if (ui.back()) return true;
    const m = document.querySelector(".modal.open"); if (m){ m.classList.remove("open"); return true; }
    if (document.querySelector(".pop.open")){ closePops(); return true; }
    if ($("ctx").classList.contains("open")){ closeCtx(); return true; }
    if (document.querySelector(".pop.open")){ closePops(); return true; }
    if (window.tmCom && tmCom.isMobileOpen && tmCom.isMobileOpen()){ if (!comBackGo()) comCloseMobile(); return true; }   // Comunidade em tela cheia: página anterior ou fecha
    if (document.body.classList.contains("m-draw")){ document.body.classList.remove("m-draw"); $("mDraw").classList.remove("on"); setTool("cursor"); return true; }
    if (store.mScreen !== "list"){ show("list"); return true; }   // qualquer tela volta para a lista; só a lista sai do app
    return false;
  };
  /* Android Auto: a lista aberta no celular é a que aparece no carro */
  let carT = 0;
  function syncCar(){
    if (!window.TmAndroid || !TmAndroid.setCarList) return;
    clearTimeout(carT); carT = setTimeout(() => {
      const syms = currentList().filter(s => !s.startsWith("###"));
      try { TmAndroid.setCarList(JSON.stringify({name:listLabel(store.activeList), symbols:syms.map(s => { const f = feedOf(s), car = f && TM_EX.carSpec(f.src, f.s); return {sym:s, name:symInfo(s).name, feed:car ? Object.assign({car}, f) : f}; })})); } catch(e) {}
    }, 500);
  }
  const _rw = renderWatchlist; renderWatchlist = function(){ _rw.apply(this, arguments); syncCar(); }; syncCar();
  /* ===== 0.9.8 ===== */
  /* barra de gestos do Android: a navegação do app fica logo acima do traço, sem sobrar espaço */
  window.tmInsets = dp => { document.documentElement.style.setProperty("--navB", Math.round((+dp || 0) * 0.7) + "px"); setTimeout(sheetBottom, 50); };
  try { window.tmInsets(window.TmAndroid && TmAndroid.navInset ? TmAndroid.navInset() : 0); } catch(e) {}
  /* navegação: indicador que desliza entre os botões e fundo animado ao tocar */
  const pill = document.createElement("span"); pill.className = "mpill"; nav.prepend(pill);
  const movePill = () => { const b = nav.querySelector("button.on"); if (!b) { pill.style.opacity = 0; return; }
    pill.style.opacity = 1; const w = Math.min(96, b.offsetWidth - 12); pill.style.width = w + "px"; pill.style.transform = "translateX(" + (b.offsetLeft + (b.offsetWidth - w) / 2) + "px)"; };
  const ORDER = ["list", "chart", "alerts", "me"]; let noSlide = false;
  const scrOf = () => store.mScreen === "chart" ? "chart" : store.sideTab === "alPane" ? "alerts" : store.sideTab === "mePane" ? "me" : store.sideTab === "pinePane" ? "pine" : "list";
  const _show2 = show; show = function(s){
    const from = scrOf(); _show2(s); document.body.classList.toggle("m-alerts", s === "alerts" || s === "me"); movePill();
    if (from !== s){
      closeSheets(true); $("srchModal").classList.remove("open");   // busca e outros menus abertos não acompanham a troca de tela
      if (s !== "chart" && document.body.classList.contains("m-draw")){ document.body.classList.remove("m-draw"); $("mDraw").classList.remove("on"); setTool("cursor"); }
      document.querySelectorAll(".tfly,.cpop").forEach(x => x.remove());
    }
    if (from === s || noSlide) return;
    /* a tela nova entra deslizando pelo lado de onde veio o gesto (ou o botão tocado) */
    const el = s === "chart" ? $("center") : document.querySelector("aside"), dir = ORDER.indexOf(s) > ORDER.indexOf(from) ? "r" : "l";
    el.classList.remove("mIn-l", "mIn-r"); void el.offsetWidth; el.classList.add("mIn-" + dir);
    setTimeout(() => el.classList.remove("mIn-" + dir), 320);
  };
  window.addEventListener("resize", movePill);
  /* deslizar para os lados na barra de baixo, na lista ou nos alertas troca o painel.
     A tela acompanha o dedo: a atual sai e a vizinha entra junto; ao soltar, completa ou volta */
  let sw = null;
  const elOf = s => s === "chart" ? $("center") : document.querySelector("aside");
  const tabOf = s => s === "alerts" ? "alPane" : s === "me" ? "mePane" : s === "pine" ? "pinePane" : "wlPane";
  const setTab = tab => document.querySelectorAll(".tabpane").forEach(p => p.classList.toggle("on", p.id === tab));
  /* iOS: deslizar da borda esquerda = "voltar" do Android. No gráfico livre a lista entra junto com o dedo; com algo aberto por cima, fecha isso primeiro */
  const EDGE_W = 24, isEdge = x => !!window.IS_IOS && x <= EDGE_W;
  const overlay = () => !!document.querySelector(".modal.open,.pop.open,#ctx.open") || ui.isOpen() || (window.tmCom && tmCom.isMobileOpen && tmCom.isMobileOpen());
  const lockAll = on => panes.forEach(p => p && p.lockChart && p.lockChart(on));
  let eb = null;
  const edge = document.createElement("div"); edge.id = "mEdge"; document.body.appendChild(edge);
  function dragEnd(commit){
    const d = sw; sw = null; if (!d || !d.on) return;
    if (!d.to){ edge.style.transition = "opacity .3s, transform .3s"; edge.style.opacity = 0; edge.style.transform = "scaleX(.4)"; setTimeout(() => { edge.style.transition = ""; }, 320); return; }
    const W = d.W, cur = d.ea, nb = d.eb, sgn = d.dir;   // sgn: -1 = vai para a direita da ordem
    [cur, nb].forEach(e => e && (e.style.transition = "transform .22s cubic-bezier(.2,.8,.2,1)"));
    if (commit){ cur.style.transform = "translateX(" + (sgn * W) + "px)"; nb.style.transform = "translateX(0)"; }
    else { cur.style.transform = "translateX(0)"; if (nb) nb.style.transform = "translateX(" + (-sgn * W) + "px)"; }
    setTimeout(() => {
      [cur, nb].forEach(e => { if (e){ e.style.transition = ""; e.style.transform = ""; e.classList.remove("mdr"); } });
      document.body.classList.remove("m-drag");
      if (commit){ noSlide = true; show(d.to); noSlide = false; }   /* troca de tela por gesto: sem vibração */
      else setTab(store.sideTab);
    }, 230);
  }
  document.addEventListener("touchstart", e => {
    if (sw && sw.on) return;
    eb = null;
    if (e.touches.length === 1 && isEdge(e.touches[0].clientX) && !e.target.closest(".tm-sl")){
      const c = e.touches[0], b = document.body.classList;
      if (overlay() || b.contains("m-draw") || b.contains("m-full") || !/^(chart|list)$/.test(store.mScreen)){ sw = null; eb = {x:c.clientX, y:c.clientY}; return; }
      if (store.mScreen === "chart"){ sw = {x:c.clientX, y:c.clientY, t:Date.now(), on:false, dead:false, back:true}; return; }
    }
    if (e.touches.length !== 1 || !e.target.closest("#mNav,#mBar,aside")) { sw = null; return; }
    if (e.target.closest(".wheel,#trMini,.tm-sl") || document.querySelector(".modal.open,.pop.open,#ctx.open")) { sw = null; return; }
    sw = {x:e.touches[0].clientX, y:e.touches[0].clientY, t:Date.now(), on:false, dead:false};
  }, {passive:true});
  document.addEventListener("touchmove", e => {
    if (!sw || sw.dead) return; const c = e.touches[0], dx = c.clientX - sw.x, dy = c.clientY - sw.y;
    if (!sw.on){
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.5 || (sw.back && dx < 0)){ sw.dead = true; return; }
      if (sw.back) lockAll(true);   // o gráfico não rola junto com o gesto de voltar
      const from = scrOf(), i = ORDER.indexOf(from), j = i + (dx < 0 ? 1 : -1);
      Object.assign(sw, {on:true, from, to:j >= 0 && j < ORDER.length ? ORDER[j] : null, dir:dx < 0 ? -1 : 1, W:$("main").clientWidth || innerWidth, x0:c.clientX});
      if (sw.to){
        if (from !== "chart" && sw.to !== "chart"){   // entre duas telas do painel lateral (alertas ↔ perfil): movem os próprios painéis
          sw.ea = $(tabOf(from)); sw.eb = $(tabOf(sw.to)); sw.ea.classList.add("mdr"); sw.eb.classList.add("mdr", "on");
        } else { sw.ea = elOf(from); sw.eb = elOf(sw.to); document.body.classList.add("m-drag"); if (sw.to !== "chart") setTab(tabOf(sw.to)); }
      }
    }
    e.preventDefault();
    let d = c.clientX - sw.x0; if (Math.sign(d) !== sw.dir && d !== 0) d = 0;
    if (!sw.to){   // na ponta: a tela não sai do lugar; um brilho na borda indica que não há mais telas
      sw.d = 0; edge.className = sw.dir > 0 ? "l" : "r"; const k = Math.min(1, Math.abs(d) / 140);
      edge.style.opacity = k; edge.style.transform = "scaleX(" + (0.4 + k * 0.8) + ")"; return;
    }
    d = Math.max(-sw.W, Math.min(sw.W, d)); sw.d = d;
    sw.ea.style.transform = "translateX(" + d + "px)";
    sw.eb.style.transform = "translateX(" + (d - sw.dir * sw.W) + "px)";
  }, {passive:false});
  const swEnd = e => {
    if (eb){ const c = e.changedTouches[0], dx = c.clientX - eb.x, dy = Math.abs(c.clientY - eb.y); eb = null; if (e.type === "touchend" && dx > 60 && dx > dy * 1.5) tmBack(); return; }
    if (!sw) return; if (sw.back && sw.on) lockAll(false); if (!sw.on){ sw = null; return; }
    const dt = Date.now() - sw.t, d = Math.abs(sw.d || 0);
    dragEnd(!!sw.to && (d > sw.W * 0.3 || (d > 40 && d / dt > 0.45))); };
  document.addEventListener("touchend", swEnd, {passive:true}); document.addEventListener("touchcancel", swEnd, {passive:true});
  /* topo da lista numa linha só: lista ▾ à esquerda, logo no centro, busca e ⋯ à direita.
     Ao abrir, o nome "TradingMiu" aparece ao lado da coruja e desliza para dentro dela; a coruja pisca, a linha do gráfico
     se redesenha e fica só o logo, centralizado (logo novo) */
  const bw = document.createElement("span"); bw.id = "mBrand";
  bw.innerHTML = (window.tmLogo ? window.tmLogo("M", true) : "") + '<span class="nm"><span class="tx">Trading<span class="m">Miu</span></span></span>';
  const ptl = document.querySelector("#wlPane .pane-title"); ptl.appendChild(bw);
  const sb = document.createElement("button"); sb.id = "mSearch"; sb.title = t("Buscar ativo"); sb.setAttribute("aria-label", sb.title); sb.innerHTML = ph("magnifying-glass");
  $("colBtn").closest(".anchor").before(sb);
  /* a animação do nome entrando no logo repete sempre que se volta para a lista */
  let bwT = 0; const brandAnim = () => { clearTimeout(bwT); bw.classList.add("snap"); bw.classList.remove("in"); void bw.offsetWidth; bw.classList.remove("snap");
    bwT = setTimeout(() => bw.classList.add("in"), 1100); };
  const _show3 = show; show = function(s){ const from = scrOf(); _show3(s); if (s === "list" && from !== "list") brandAnim(); };
  brandAnim();
  $("mSearch").addEventListener("click", () => openSearch(""));
  const _pick = pickSearch; pickSearch = function(sym){ const add = srchAdd; _pick(sym); if (!add) show("chart"); };
  /* tela cheia e imagem do gráfico */
  const mb = $("mBar"), more = $("mMore");
  const full = document.createElement("button"); full.id = "mFull"; full.title = t("Tela cheia"); full.setAttribute("aria-label", full.title);
  const FULL_ON = ph("corners-out"), FULL_OFF = ph("corners-in");
  full.innerHTML = FULL_ON;
  const shot = document.createElement("button"); shot.id = "mShot"; shot.title = t("Imagem do gráfico"); shot.setAttribute("aria-label", shot.title);
  shot.innerHTML = ph("camera");
  mb.insertBefore(full, more.nextSibling); mb.appendChild(shot);
  function setFull(on){
    document.body.classList.toggle("m-full", on); full.innerHTML = on ? FULL_OFF : FULL_ON; full.classList.toggle("on", on);
    try { if (window.TmAndroid && TmAndroid.setFullscreen) TmAndroid.setFullscreen(on); } catch(e) {}
    setTimeout(() => { sheetBottom(); panes.forEach(p => p && p.chart && p.chart.timeScale().applyOptions({})); }, 120);
  }
  full.addEventListener("click", () => setFull(!document.body.classList.contains("m-full")));
  const shotB64 = () => { const c = chartShot(panes[P.selected]); return c ? c.toDataURL("image/png").split(",")[1] : null; };
  shot.addEventListener("click", () => {
    const was = $("ctx").classList.contains("open"); closeSheets(); if (was) return;
    const pn = panes[P.selected]; if (!pn) return; const name = shotName(pn);
    menu(0, 0, [{h:t("Imagem do gráfico")},
      [t("Salvar na galeria"), () => { const b = shotB64(); if (!b) return; let ok = false; try { ok = TmAndroid.saveImage(b, name); } catch(e) {}
        toast(t("Imagem do gráfico"), ok ? t("Salva em Imagens/TradingMiu.") : t("Não foi possível salvar; use \"Compartilhar\".")); }],
      [t("Compartilhar…"), () => { const b = shotB64(); if (b) try { TmAndroid.shareImage(b, name); } catch(e) { shotDownload(); } }]]);
  });
  const _back = window.tmBack; window.tmBack = () => { if (document.body.classList.contains("m-full") && !document.querySelector(".modal.open,.pop.open,#ctx.open")){ setFull(false); return true; } return _back(); };
  /* ===== 4ª aba: Perfil — conta (entrar / sair), configurações e versão ===== */
  const me = document.createElement("div"); me.className = "tabpane"; me.id = "mePane";
  document.querySelector("aside .side-body").appendChild(me);
  function renderMe(){
    const a = window.tmAuth;
    me.innerHTML = '<div class="pane-title"><b>' + t("Perfil") + "</b></div>" +
      '<div id="updRowM"></div>' + dlRow() +
      '<div id="acctSumM"></div>' +
      '<div class="me-list">' +
      '<button data-a="com">' + ph("users") + "<span>" + t("Comunidade") + "</span></button>" +
      '<button data-a="dm">' + ph("chat-circle") + "<span>" + t("Mensagens") + '</span><span class="badge chat-rail-badge" style="display:none"></span></button>' +
      '<button data-a="cfg">' + ph("chart-line") + "<span>" + t("Configurações do gráfico…") + "</span></button>" +
      '<button data-a="app">' + ph("sliders") + "<span>" + t("Configurações do app…") + "</span></button>" +
      '<button data-a="nt">' + ph("bell") + "<span>" + t("Notificações de alerta") + "</span></button>" +
      '<button data-a="news">' + ph("megaphone") + "<span>" + t("Novidades") + '</span><span class="badge"></span></button>' +
      '<button data-a="report">' + ph("bug") + "<span>" + t("Reportar problema") + "</span></button>" +
      '<button data-a="about">' + ph("info") + "<span>" + t("Sobre") + "</span></button>" +
      '</div><div class="me-ver">TradingMiu ' + (window.TM_VER || "") + "</div>";
    if (a && a.fillAccount) a.fillAccount(me.querySelector("#acctSumM"));
    dlFill(me);
    if (window.tmNews) tmNews.badge();
    if (window.tmCom) tmCom.unread();
    if (window.tmMobileUpd && window.tmUpd) window.tmMobileUpd(window.tmUpd.state());
  }
  me.addEventListener("click", e => {
    const b = e.target.closest("button[data-a]"); if (!b) return; const a = window.tmAuth;
    ({cfg:() => openCfg(P.selected), app:() => openCfg(P.selected, "app"), nt:() => alertPrefs(),
      com:() => window.tmCom && tmCom.openMobile("ideas"), dm:() => window.tmCom && tmCom.openMobile("dm"), news:() => window.tmNews && tmNews.open(), report:() => window.tmNews && tmNews.report(), about:() => openAppCfg("sobre")})[b.dataset.a]();
  });
  renderMe();
  /* 0.50.0: atualização não é mais forçada — fica um aviso na aba Perfil (com o ponto na barra de baixo) até instalar */
  window.tmMobileUpd = s => {
    const has = s && /^(available|downloading|ready)$/.test(s.state), nav = document.querySelector('#mNav [data-s="me"]');
    if (nav){ let d = nav.querySelector(".upd-dot"); if (!d){ d = document.createElement("i"); d.className = "upd-dot"; nav.appendChild(d); } d.style.display = has ? "" : "none"; }
    const row = document.getElementById("updRowM"); if (!row) return;
    if (!has){ row.innerHTML = ""; return; }
    row.innerHTML = '<button class="upd-row">' + ph("download-simple") + '<span><b></b><small></small></span><em></em></button>';
    row.querySelector("b").textContent = t("Atualização disponível");
    row.querySelector("small").textContent = s.state === "downloading" ? t("Baixando… {0}%", s.pct || 0) : s.state === "ready" ? t("Pronta para instalar") : "TradingMiu " + (s.next || "");
    row.querySelector("em").textContent = s.state === "ready" ? t("Instalar") : t("Atualizar");
    row.querySelector("button").onclick = () => window.mgApi.updInstall();   // a janela nativa mostra as novidades, baixa e abre o instalador
  };
  if (window.tmUpd) window.tmMobileUpd(window.tmUpd.state());
  /* 0.53.6: a Comunidade (tela cheia) não prende mais — tocar em qualquer aba da barra de baixo fecha a comunidade e vai para a aba */
  const _showC = show; show = function(s){ if (window.tmCom && tmCom.isMobileOpen && tmCom.isMobileOpen()) tmCom.closeMobile(); _showC(s); };
  /* navegador (sem app): o voltar do navegador (botão, gesto do Android ou deslizar da borda no iPhone) faz o mesmo que no app.
     Uma entrada extra no histórico segura o primeiro voltar enquanto há para onde voltar dentro do app */
  if (!window.TmAndroid){
    let armed = false;
    const arm = () => { if (!armed && store.mScreen !== "list"){ armed = true; history.pushState(null, ""); } };
    const _showH = show; show = function(s){ _showH(s); arm(); };
    window.addEventListener("popstate", () => { if (!armed) return; armed = false; if (tmBack()) arm(); else history.back(); });
  }
  /* 0.53.3: toque na notificação "Atualização disponível" → abre a aba Perfil (lá fica o botão Atualizar) */
  window.tmGo = s => { if (document.querySelector(".modal.open") && window.tmBack) tmBack(); show(s); };
  if (window.__tmGo){ const g = window.__tmGo; window.__tmGo = null; setTimeout(() => show(g), 0); }
  else show(store.mScreen === "chart" ? "chart" : store.sideTab === "alPane" ? "alerts" : store.sideTab === "mePane" ? "me" : store.sideTab === "pinePane" ? "pine" : "list");
})();
