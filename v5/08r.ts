/* ======================================================================
   Replay de barras: o gráfico volta até uma vela escolhida e anda vela a vela.
   O histórico completo (pane.base) continua ao vivo por baixo; o que o gráfico, os indicadores e os scripts enxergam
   (pane.raw) vai só até o "relógio" do replay, a hora em que a vela atual fechou. Alertas e ordens não usam o replay.
   O estado fica preso ao slot: trocar tempo gráfico, estilo ou ativo remonta o gráfico e o replay segue na mesma hora.
   ====================================================================== */
interface Replay { clock: number; speed: number; playing: boolean }
const RP = new WeakMap<any, Replay>();
const RP_SPEEDS = [0.5, 1, 2, 5, 10];   /* velas por segundo */
const RP_PAGES = 40;                    /* páginas de histórico buscadas para alcançar a hora do replay */
let rpPicking: (() => void) | null = null;

/* quantas velas (em ordem) já fecharam na hora do replay */
function rpCount(iv: string, bars: any[], clock: number): number {
  let lo = 0, hi = bars.length; while (lo < hi){ const m = (lo + hi) >> 1; if (tfNext(iv, bars[m].t) <= clock) lo = m + 1; else hi = m; } return lo; }
/* velas do próprio gráfico até a atual */
function rpCut(pane?: any, raw?: any[]): any[] { return pane.rp ? raw.slice(0, rpCount(pane.slot.interval, raw, pane.rp.clock)) : raw; }
/* velas de outro tempo ou de outro ativo até a hora do replay. Num tempo maior do mesmo ativo, a vela em formação é montada com as
   velas do gráfico que já passaram; nos outros casos ela fica de fora, porque o valor dela já traria o futuro */
function rpBars(pane?: any, sym?: string, iv?: string, bars?: any[]): any[] {
  if (!pane.rp || !bars) return bars;
  const clock = pane.rp.clock, n = rpCount(iv, bars, clock), out = bars.slice(0, n), nx = bars[n], raw = pane.raw;
  if (!nx || nx.t >= clock || sym !== pane.slot.symbol || ivSec(iv) <= ivSec(pane.slot.interval)) return out;
  let f: any = null;
  for (let k = raw.length - 1; k >= 0 && raw[k].t >= nx.t; k--){ const x = raw[k];
    f = f ? {t:nx.t, o:x.o, h:Math.max(f.h, x.h), l:Math.min(f.l, x.l), c:f.c, v:f.v + (x.v || 0)} : {t:nx.t, o:x.o, h:x.h, l:x.l, c:x.c, v:x.v || 0}; }
  if (f) out.push(f);
  return out;
}
/* os dados de outro tempo gráfico (tfDataOf) vistos do replay: mesma interface, sem o preço ao vivo e sem mexer nos dados compartilhados */
function rpTf(pane?: any, tf?: string): any {
  const td = tfDataLive(pane, tf); let key = "", cut: any[] = [];
  return {tf, ready:td.ready, tick(){ td.used = Date.now(); }, closes(){ return this.bars.map((b?: any) => b.c); },
    get bars(){ const k = (pane.rp ? pane.rp.clock : 0) + "|" + pane.raw.length + "|" + td.bars.length; if (k !== key){ key = k; cut = rpBars(pane, pane.slot.symbol, tf, td.bars); } return cut; }};
}
/* preço de agora (para criar alerta de verdade), mesmo com o gráfico no replay */
function rpLivePx(pane?: any): number { const B = pane.base; return pane.rp && B.length ? B[B.length - 1].c : pane.bars[pane.bars.length - 1].close; }

/* antes de mostrar um gráfico que já nasce no replay: busca histórico até a hora dele. Sem histórico até lá, o replay termina */
async function rpFill(pane?: any): Promise<void> {
  const rp: Replay = pane.rp, page = Math.max(1, pane.base.length), has = () => rpCut(pane, aggregate(pane.base, pane.plan)).length;
  const far = (pane.base[0].t - rp.clock) / (ivSec(pane.plan.nat) * 1000) / page;
  if (far < RP_PAGES) for (let k = 0; k < RP_PAGES && has() < 300; k++){
    let older: any[] = []; try { older = await loadBars(pane.src.src, pane.src.s, pane.plan.nat, pane.base[0].t - 1); } catch(e) {}
    if (pane.dead) return; const add = older.filter((b?: any) => b.t < pane.base[0].t); if (!add.length) break; pane.base = add.concat(pane.base);
  }
  if (has() >= 2) return;
  RP.delete(pane.slot); pane.rp = null; rpBar(pane); toast(t("Replay de barras"), t("Este gráfico não tem histórico até a data do replay."));
}

/* troca o que o gráfico mostra; os indicadores são remontados do zero, para não sobrar nada do que vem depois da vela atual */
function rpShow(pane?: any): void {
  pane.raw = rpCut(pane, aggregate(pane.base, pane.plan)); pane._rev = (pane._rev || 0) + 1; pane.hoverIdx = null; pane._full = null;
  pane._rpHard = true; try { pane.setAll(); } finally { pane._rpHard = false; }
  if (pane.eco) pane.eco.update(); if (pane.execMk) pane.execMk.update(); pane.cd.update();
  const ts = pane.chart.timeScale(); ts.scrollToPosition(+ts.options().rightOffset || 0, false); rpBar(pane);
}
/* começa (ou recomeça) com a vela i como a última à vista */
function rpStart(pane?: any, i?: number): void {
  const raw = pane.raw, b = raw[i]; if (!b) return;
  if (!pane.rp && i >= rpEnd(raw, pane)){ toast(t("Replay de barras"), t("Escolha uma vela mais antiga.")); return; }
  const was: Replay | null = pane.rp, first = !was;
  pane.rp = {clock:tfNext(pane.slot.interval, b.t), speed:was ? was.speed : 1, playing:false}; RP.set(pane.slot, pane.rp); rpOff(pane);
  /* outros tempos gráficos baixados antes de voltar tanto no histórico: baixa de novo, agora cobrindo o trecho */
  Object.keys(pane.tfd || {}).forEach((k) => { const B = pane.tfd[k].bars; if (B && B.length && B[0].t > b.t){ delete pane.tfd[k]; TFD.delete(pane.src.src + "|" + pane.src.s + "|" + k); } });
  if (first && rpMuted(pane)) toast(t("Replay de barras"), t("Os alertas de indicador que rodam só neste aparelho ficam em pausa neste gráfico durante o replay. Os alertas de preço e os da nuvem continuam."));
  rpShow(pane);
}
function rpExit(pane?: any): void {
  if (!pane || !pane.rp) return; rpOff(pane); RP.delete(pane.slot); pane.rp = null;
  if (pane.dead) return; if (!pane.base.length || !pane.plan){ rpBar(pane); return; }
  rpShow(pane); pane.resync();
}
/* este gráfico tem alerta de indicador avaliado aqui mesmo (fora da nuvem)? */
function rpMuted(pane?: any): boolean {
  return (pane.slot.inds || []).some((ind?: any) => { const p = ind.params || {}; if (p.alertCross || p.alertBands || p.alertDiv) return true; if (!p.alertsOn) return false;
    const a = store.alerts.find((x?: any) => String(x.id) === String(p.alertId)); return !!a && a.active && !(typeof Cloud !== "undefined" && Cloud.handles(a)); }); }

/* índice da última vela já fechada (a que está em formação não entra no replay) */
function rpEnd(full: any[], pane: any): number { const n = full.length - 1; return n >= 0 && tfNext(pane.slot.interval, full[n].t) > Date.now() ? n - 1 : n; }
/* mostra a próxima vela; false = não há mais */
function rpStep(pane?: any): boolean {
  const rp: Replay = pane.rp; if (!rp || pane.dead || !pane.raw.length || !pane.base.length) return false;
  const key = pane.base.length + "|" + pane.base[0].t + "|" + (pane._rev || 0); if (!pane._full || pane._full.key !== key) pane._full = {key, bars:aggregate(pane.base, pane.plan)};
  const F = pane._full.bars, last = pane.raw[pane.raw.length - 1].t; let lo = 0, hi = F.length; while (lo < hi){ const m = (lo + hi) >> 1; if (F[m].t <= last) lo = m + 1; else hi = m; }
  if (lo > rpEnd(F, pane)){ rp.playing = false; rpOff(pane); rpBar(pane); toast(t("Replay de barras"), t("O replay chegou à vela atual.")); return false; }
  rp.clock = tfNext(pane.slot.interval, F[lo].t); pane.onBar({...F[lo]}); pane.refLinesSoon(); if (pane.eco) pane.eco.update(); rpTime(pane); return true;
}
function rpOff(pane?: any): void { clearTimeout(pane._rpT); pane._rpT = 0; }
function rpRun(pane?: any): void { rpOff(pane); if (!pane.rp || !pane.rp.playing || pane.dead) return;
  pane._rpT = setTimeout(() => { if (!pane.raw.length || rpStep(pane)) rpRun(pane); }, 1000 / pane.rp.speed); }
function rpPlay(pane?: any): void { pane.rp.playing = !pane.rp.playing; rpBar(pane); }

/* ---------- faixa de controles embaixo do gráfico ---------- */
function rpTime(pane?: any): void { const el = pane.cell.querySelector(".rp-t"), b = pane.bars[pane.bars.length - 1]; if (!el) return;
  const s = b ? fmtTime(b.time, pane.slot.interval) : "", d = Object.assign({}, DEFAULT_LOOK, P.look).tsDow ? s.indexOf(" ") + 1 : 0;   /* o dia da semana some na faixa estreita (celular) */
  el.innerHTML = "<span>" + escH(s.slice(0, d)) + "</span>" + escH(s.slice(d)); }
function rpBar(pane?: any): void {
  let el: HTMLElement | null = pane.cell.querySelector(".rpbar"); const rp: Replay | null = pane.rp; rpBtnSync();
  if (!rp){ if (el) el.remove(); return; }
  if (!el){ el = document.createElement("div"); el.className = "rpbar"; el.setAttribute("role", "toolbar"); el.setAttribute("aria-label", t("Replay de barras"));
    el.addEventListener("pointerdown", () => { const p = panes[+pane.cell.dataset.i]; if (p) select(p.i); }); pane.cell.appendChild(el); }
  el.innerHTML = '<span class="rp-n">' + ph("rewind") + "<span>Replay</span></span>" + ui.icon("cursor-click", t("Escolher outra vela"), {data:{a:"pick"}}) +
    ui.icon(rp.playing ? "pause" : "play", t(rp.playing ? "Pausar" : "Reproduzir"), {data:{a:"play"}}) + ui.icon("skip-forward", t("Avançar uma vela"), {data:{a:"step"}}) +
    ui.btn(fmt(rp.speed, rp.speed % 1 ? 1 : 0) + "×", {kind:"quiet", title:t("Velas por segundo"), data:{a:"speed"}}) + '<span class="rp-t"></span>' + ui.icon("x", t("Sair do replay"), {data:{a:"exit"}});
  el.onclick = (e) => { const b = (e.target as Element).closest<HTMLElement>("[data-a]"), a = b && b.dataset.a; if (!a || !pane.rp) return;
    if (a === "exit") rpExit(pane); else if (!pane.raw.length) return;
    else if (a === "pick") rpPick(pane); else if (a === "play") rpPlay(pane); else if (a === "step"){ if (pane.rp.playing) rpPlay(pane); rpStep(pane); }
    else ui.menu(b, RP_SPEEDS.map((s) => ({label:fmt(s, s % 1 ? 1 : 0) + "×", key:s === pane.rp.speed ? "✓" : undefined, fn:() => { if (pane.rp){ pane.rp.speed = s; rpBar(pane); } }}))); };
  rpTime(pane); rpRun(pane);
}

/* escolher a vela: um clique (ou toque) no gráfico. Arrastar continua rolando, para achar velas mais antigas */
function rpPick(pane?: any): void {
  if (rpPicking) rpPicking(); if (!pane || pane.dead || !pane.raw.length) return;
  if (pane.rp && pane.rp.playing) rpPlay(pane);
  closePops(); setTool("cursor");
  const bar = document.createElement("div"); bar.className = "pick-bar"; bar.innerHTML = ph("cursor-click") + "<span>" + escH(t("Escolha a vela onde o replay começa")) + "</span>" + ui.btn(t("Cancelar"), {sm:true});
  let at: {x: number; y: number} | null = null;
  const own = (e: Event) => !!(e.target as Element).closest(".pick-bar,.legend,button");
  const down = (e: PointerEvent) => { at = own(e) || !e.isPrimary ? null : {x:e.clientX, y:e.clientY}; };
  const pick = (e: Event, cx: number, cy: number) => { if (own(e) || !at) return; const drag = Math.hypot(cx - at.x, cy - at.y) > 8; at = null; if (drag) return; if (e.type === "click"){ e.preventDefault(); e.stopPropagation(); }   /* o gráfico precisa ver o fim do toque */
    if (pane.dead){ end(); return; }
    const lg = pane.chart.timeScale().coordinateToLogical(cx - pane.body.getBoundingClientRect().left); if (lg == null) return;
    const i = Math.max(1, Math.min(pane.raw.length - 1, Math.round(+lg))); end(); rpStart(pane, i); };
  const click = (e: MouseEvent) => pick(e, e.clientX, e.clientY);
  /* no toque o gráfico engole o clique: vale o fim do toque */
  const touch = (e: TouchEvent) => { const c = e.changedTouches[0]; if (c && !e.touches.length) pick(e, c.clientX, c.clientY); };
  const esc = (e: KeyboardEvent) => { if (e.key === "Escape"){ e.stopPropagation(); end(); } };
  const end = () => { rpPicking = null; pane.body.removeEventListener("pointerdown", down, true); pane.body.removeEventListener("click", click, true); pane.body.removeEventListener("touchend", touch, true); removeEventListener("keydown", esc, true); bar.remove(); pane.cell.classList.remove("picking"); rpBtnSync(); };
  (bar.querySelector("button") as HTMLElement).onclick = end;
  pane.cell.appendChild(bar); pane.cell.classList.add("picking"); pane.body.addEventListener("pointerdown", down, true); pane.body.addEventListener("click", click, true); pane.body.addEventListener("touchend", touch, true); addEventListener("keydown", esc, true);
  rpPicking = end; rpBtnSync();
}

/* botão da barra de cima, busca rápida e menu do celular: começa a escolha, desiste dela ou sai do replay */
function rpToggle(): void { const pane = panes[P.selected]; if (rpPicking) rpPicking(); else if (pane && pane.rp) rpExit(pane); else rpPick(pane); }
function rpBtnSync(): void { const b = document.getElementById("rpBtn"), p = typeof P === "object" && P ? panes[P.selected] : null; if (b) b.classList.toggle("on", !!rpPicking || !!(p && p.rp)); }
{ const b = ui.node(ui.btn("Replay", {kind:"quiet", icon:"rewind", id:"rpBtn", title:t("Replay de barras")}), () => rpToggle()); $("alertBtn").after(b); }
/* o botão acompanha o gráfico escolhido */
// @ts-expect-error -- troca de propósito a função global de outra parte (o app é um script só)
syncTop = ((f) => function(){ f(); rpBtnSync(); })(syncTop);
// @ts-expect-error -- troca de propósito a função global de outra parte (o app é um script só)
select = ((f) => function(i?: any){ f(i); rpBtnSync(); })(select);
