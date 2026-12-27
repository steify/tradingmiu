/* ======================================================================
   0.54.1: planos Free, Pro e Trader, com teste grátis de 60 dias (sem cartão, uma vez por conta).
   - Free: 50 alertas de preço, 5 de script, corretoras só com saldo e posições (sem enviar ordens novas), sem robôs.
   - Pro: 100 de preço, 20 de script, ordens, 1 robô. Trader: alertas sem limite (uso justo), ordens, 10 robôs + lotes de 10.
   - O servidor é quem diz o plano (GET /plan). Sem conta, vale o Free.
   - Fechar posição e cancelar ordem continuam liberados no Free (reduzem risco).
   ====================================================================== */
type PlanId = "free" | "pro" | "trader";
interface PlanInfo { plan: PlanId; source: string; limits: { priceAlerts: number; scriptAlerts: number; orders: boolean; bots: number }; unlimited?: boolean; trialAvailable: boolean; trialEndsAt: string | null; paidUntil?: string | null }
const PLAN_FREE: PlanInfo = { plan: "free", source: "free", limits: { priceAlerts: 50, scriptAlerts: 5, orders: false, bots: 0 }, trialAvailable: true, trialEndsAt: null };
const PLAN_PRICES = { pro: { usd: 7.99, brl: 39.9 }, trader: { usd: 17.99, brl: 89.9 }, botLot: { usd: 10, brl: 50 } };
const PLAN_LS = "tm-plan";
let PLAN: PlanInfo = PLAN_FREE;
/* testes automáticos: começam no Trader, salvo os que testam os limites */
const PLAN_TEST = (window as any).__tmTestPlan as PlanInfo | undefined;
if (PLAN_TEST) PLAN = PLAN_TEST;
(function(){ try { const c = JSON.parse(localStorage.getItem(PLAN_LS) || "null"); if (c && c.uid && window.tmAuth && tmAuth.user && c.uid === tmAuth.user.id && c.p) PLAN = c.p; } catch (_) {} })();

function planBots(): any[] { const f = (window as any).botsAll; return typeof f === "function" ? f() : []; }
function planLogged(): boolean { return !!(window.tmAuth && tmAuth.user); }
async function planLoad(): Promise<PlanInfo> {
  if (PLAN_TEST) return PLAN;
  if (!planLogged()){ PLAN = PLAN_FREE; return PLAN; }
  try { const r = await tmAuth.authed("/plan", { cache: "no-store" }); if (r && r.ok && r.data && r.data.limits){ PLAN = r.data; try { localStorage.setItem(PLAN_LS, JSON.stringify({ uid: tmAuth.user.id, p: PLAN })); } catch (_) {} } } catch (_) {}
  return PLAN;
}
setTimeout(planLoad, 2500); setInterval(planLoad, 30 * 60e3);

/* ---------- Assinatura pela Stripe ----------
   Os botões só aparecem quando o servidor tem a Stripe configurada (GET /plan/billing).
   Na versão da Google Play e no iPhone/iPad não aparecem: as lojas exigem o sistema de compra delas. */
let BILL: { enabled: boolean } = { enabled: false };
let billInterval: "month" | "year" = "month";
function billStoreBlocked(): boolean {
  if ((window as any).IS_IOS) return true;
  try { const a = (window as any).TmAndroid; return !!(a && a.store && a.store() === "play"); } catch (_) { return false; }
}
async function billLoad(): Promise<void> {
  if (PLAN_TEST && !(window as any).__tmTestBill) return;
  if ((window as any).__tmTestBill){ BILL = (window as any).__tmTestBill; return; }
  try { const r = await fetch(((window.tmAuth && tmAuth.api) || "/api") + "/plan/billing", { cache: "no-store" }); if (r.ok){ const j = await r.json(); BILL = { enabled: !!(j && j.enabled) }; } } catch (_) {}
}
function billOn(): boolean { return BILL.enabled && !billStoreBlocked(); }
function billCur(): "brl" | "usd" { return typeof LANG === "undefined" || LANG === "pt" ? "brl" : "usd"; }
function billOpen(url: string): void {
  const a = (window as any).TmAndroid, m = (window as any).mgApi;
  if (a && a.openUrl) a.openUrl(url); else if (m && m.openExternal) m.openExternal(url); else window.open(url, "_blank", "noopener");
}
/** depois de abrir a Stripe, confere o plano a cada 10 s por 15 min (o webhook atualiza o servidor) */
let billPoll: any = 0;
function billWatch(after?: () => void): void {
  clearInterval(billPoll); const t0 = Date.now(), was = PLAN.plan + "|" + (PLAN.paidUntil || "");
  billPoll = setInterval(async () => {
    if (Date.now() - t0 > 15 * 60e3){ clearInterval(billPoll); return; }
    await planLoad();
    if (PLAN.plan + "|" + (PLAN.paidUntil || "") !== was){ clearInterval(billPoll); if (typeof Cloud !== "undefined") Cloud.soon(); if (after) after(); }
  }, 10000);
}
async function billCheckout(plan: "pro" | "trader", after?: () => void, lots = 0): Promise<void> {
  if (!planLogged()){ toast(t("Assinatura"), t("Entre na sua conta para assinar.")); if (window.tmAuth) tmAuth.login(); return; }
  toast(t("Assinatura"), t("Abrindo a página de pagamento…"));
  try {
    const r = await tmAuth.authed("/plan/checkout", { method: "POST", body: { plan, interval: billInterval, currency: billCur(), botLots: lots } });
    if (!r || !r.ok || !r.data || !r.data.url) throw new Error((r && r.data && r.data.message) || t("Não foi possível abrir o pagamento."));
    billOpen(r.data.url); toast(t("Assinatura"), t("Depois de pagar, volte ao app: o plano é atualizado sozinho.")); billWatch(after);
  } catch (e) { toast(t("Assinatura"), String((e as any) && (e as any).message || e)); }
}
async function billPortal(after?: () => void): Promise<void> {
  try {
    const r = await tmAuth.authed("/plan/portal", { method: "POST" });
    if (!r || !r.ok || !r.data || !r.data.url) throw new Error((r && r.data && r.data.message) || t("Não foi possível abrir o pagamento."));
    billOpen(r.data.url); billWatch(after);
  } catch (e) { toast(t("Assinatura"), String((e as any) && (e as any).message || e)); }
}
/** botões de assinar (só com a Stripe ligada e fora das lojas) */
function billBox(): string {
  if (!billOn() || PLAN.source === "admin") return "";
  const paid = PLAN.source === "paid";
  const until = PLAN.paidUntil ? new Date(PLAN.paidUntil).toLocaleDateString(typeof LOCALE !== "undefined" ? LOCALE : undefined) : "";
  const yr = (k: "pro" | "trader") => { const br = billCur() === "brl", v = PLAN_PRICES[k][br ? "brl" : "usd"] * 10; return br ? "R$ " + v.toFixed(2).replace(".", ",") : "US$ " + v.toFixed(2); };
  const btn = (k: "pro" | "trader") => ui.btn(t("Assinar {0}", planName(k)) + " · " + (billInterval === "year" ? t("{0}/ano", yr(k)) : planPrice(k) + "/" + t("mês")), { kind: k === "trader" ? "main" : "plain", data: { bill: k } });
  return '<div class="pl-bill">' +
    (paid ? '<p class="note">' + escH(until ? t("Assinatura ativa até {0}", until) : t("assinatura")) + '</p>' + ui.btn(t("Gerenciar assinatura"), { id: "plPortal", icon: "credit-card" })
      : ui.seg([["month", t("Mensal")], ["year", t("Anual")]], billInterval, { key: "iv" }) +
        '<div class="pl-buy">' + btn("pro") + btn("trader") + "</div>") +
    '<p class="note">' + ph("lock-simple") + " " + escH(t("Pagamento seguro pela Stripe. Cancele quando quiser.")) + "</p></div>";
}
function billWire(root: HTMLElement, redraw: () => void): void {
  root.querySelectorAll("[data-iv]").forEach((b: any) => b.onclick = () => { billInterval = b.dataset.iv; redraw(); });
  root.querySelectorAll("[data-bill]").forEach((b: any) => b.onclick = () => billCheckout(b.dataset.bill, redraw));
  const p = root.querySelector("#plPortal") as HTMLElement | null; if (p) p.onclick = () => billPortal(redraw);
}
setTimeout(billLoad, 3000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) planLoad(); });

function planName(p: string): string { return p === "trader" ? "Trader" : p === "pro" ? "Pro" : "Free"; }
function planPrice(k: "pro" | "trader" | "botLot"): string {
  const br = typeof LANG === "undefined" || LANG === "pt", v = PLAN_PRICES[k];
  return br ? "R$ " + v.brl.toFixed(2).replace(".", ",") : "US$ " + v.usd.toFixed(2);
}
function planDaysLeft(): number { return PLAN.trialEndsAt ? Math.max(0, Math.ceil((+new Date(PLAN.trialEndsAt) - Date.now()) / 864e5)) : 0; }
function planOn(a: any): boolean { return typeof alOn === "function" ? alOn(a) : !!a.active; }
function planCounts(): { price: number; script: number } {
  const L = (store.alerts || []).filter(planOn);
  return { price: L.filter((a: any) => a.kind !== "ind").length, script: L.filter((a: any) => a.kind === "ind").length };
}

/** antes de criar ou religar um alerta. kind: "price" (preço e desenhos) ou "script" (indicadores) */
function planAllowAlert(kind: "price" | "script"): boolean {
  const c = planCounts(), lim = PLAN.limits;
  if (kind === "price" ? c.price < lim.priceAlerts : c.script < lim.scriptAlerts) return true;
  const n = kind === "price" ? lim.priceAlerts : lim.scriptAlerts;
  planUpsell(kind === "price" ? t("Seu plano permite {0} alertas de preço ligados.", n) : t("Seu plano permite {0} alertas de script ligados.", n), PLAN.plan === "free" ? "pro" : "trader");
  return false;
}
function planAllowOrders(): boolean {
  if (PLAN.limits.orders) return true;
  planUpsell(t("No plano Free, as corretoras mostram saldo e posições. Enviar ordens faz parte do Pro e do Trader."), "pro"); return false;
}
function planAllowBotStart(id: string): boolean {
  const on = planBots().filter((b: any) => b.on && b.id !== id).length, lim = PLAN.limits.bots;
  if (on < lim) return true;
  planUpsell(lim ? t("Seu plano permite {0} robô(s) ligado(s) ao mesmo tempo.", lim) : t("Robôs fazem parte dos planos Pro (1 robô) e Trader (10 robôs)."), lim >= 10 ? "lots" : lim ? "trader" : "pro"); return false;
}
/** o bot já ligado pode começar outra operação? Vale para os primeiros da lista, até o limite do plano */
function planBotRuns(id: string): boolean { return planBots().filter((b: any) => b.on).slice(0, PLAN.limits.bots).some((b: any) => b.id === id); }
/** o servidor desligou alertas acima do limite: reflete aqui e avisa uma vez */
function planLimited(cids: string[]): void {
  if (!cids || !cids.length) return; const S = new Set(cids.map(String)); let n = 0;
  (store.alerts || []).forEach((a: any) => { if (S.has(String(a.id)) && a.active){ a.active = false; a.stopReason = t("Limite do plano"); n++; } });
  if (n){ save(); if (typeof renderAlerts === "function") renderAlerts(); toast(t("Limite do plano"), t("{0} alerta(s) ficaram pausados por passar do limite do plano {1}.", n, planName(PLAN.plan))); }
}

async function planStartTrial(after?: () => void): Promise<void> {
  if (!planLogged()){ toast(t("Teste grátis"), t("Entre ou crie uma conta para ativar o teste grátis.")); if (window.tmAuth) tmAuth.login(); return; }
  try {
    const r = await tmAuth.authed("/plan/trial", { method: "POST" });
    if (!r || !r.ok) throw new Error((r && r.data && r.data.message) || t("Não foi possível ativar agora."));
    PLAN = r.data; try { localStorage.setItem(PLAN_LS, JSON.stringify({ uid: tmAuth.user.id, p: PLAN })); } catch (_) {}
    toast(t("Teste grátis ativo"), t("Tudo do plano Trader liberado por {0} dias, sem cartão.", planDaysLeft()));
    if (typeof Cloud !== "undefined") Cloud.soon();
    if (after) after();
  } catch (e) { toast(t("Teste grátis"), String((e as any) && (e as any).message || e)); }
}

function planCards(): string {
  const row = (ok: boolean, txt: string) => "<li" + (ok ? "" : ' class="no"') + ">" + ph(ok ? "check" : "x") + "<span>" + escH(txt) + "</span></li>";
  const card = (id: PlanId, price: string, items: string) => '<div class="pl-card' + (PLAN.plan === id ? " cur" : "") + '"><h4>' + planName(id) + (PLAN.plan === id ? ' <em>' + escH(t("atual")) + "</em>" : "") + "</h4>" +
    '<div class="pl-price">' + price + "</div><ul>" + items + "</ul></div>";
  return '<div class="pl-cards">' +
    card("free", escH(t("Grátis")), row(true, t("{0} alertas de preço", 50)) + row(true, t("{0} alertas de script", 5)) + row(true, t("Telegram, push e webhook")) + row(true, t("Corretoras: saldo e posições")) + row(false, t("Enviar ordens")) + row(false, t("Robôs DCA"))) +
    card("pro", escH(planPrice("pro")) + "<small>/" + escH(t("mês")) + "</small>", row(true, t("{0} alertas de preço", 100)) + row(true, t("{0} alertas de script", 20)) + row(true, t("Telegram, push e webhook")) + row(true, t("Enviar ordens nas corretoras")) + row(true, t("1 robô DCA"))) +
    card("trader", escH(planPrice("trader")) + "<small>/" + escH(t("mês")) + "</small>", row(true, t("Alertas sem limite")) + row(true, t("Telegram, push e webhook")) + row(true, t("Enviar ordens nas corretoras")) + row(true, t("10 robôs DCA")) + row(true, t("+10 robôs por {0}/mês", planPrice("botLot")))) +
    '</div><p class="note">' + escH(t("Plano anual: pague 10 meses e use 12.")) + "</p>";
}
function planTrialBox(): string {
  if (PLAN.source === "trial") return '<p class="pl-trial on">' + ph("rocket-launch") + escH(t("Teste grátis ativo: faltam {0} dias.", planDaysLeft())) + "</p>";
  if (PLAN.source === "admin" || PLAN.source === "paid") return "";
  if (planLogged() && !PLAN.trialAvailable) return '<p class="note">' + escH(billOn() ? t("O teste grátis já foi usado nesta conta.") : t("O teste grátis já foi usado nesta conta. A assinatura pelo app chega em breve.")) + "</p>";
  return '<div class="pl-trial">' + ui.btn(t("Testar grátis por 60 dias"), { id: "plTrial", kind: "main", icon: "rocket-launch" }) + "<span>" + escH(t("Tudo do plano Trader, sem cartão e sem cadastrar forma de pagamento. Ao terminar, a conta volta ao Free sozinha.")) + "</span></div>";
}
/** aviso de recurso de plano pago, com o teste grátis em destaque */
function planUpsell(why: string, need: "pro" | "trader" | "lots"): void {
  const { body, close } = railModal("planDlg", need === "lots" ? t("Mais robôs") : t("Recurso do plano {0}", planName(need)), "min(760px, 96vw)");
  body.innerHTML = '<p class="pl-why">' + escH(why) + "</p>" +
    (need === "lots" ? (billOn() && PLAN.source === "paid" ? '<div class="pl-bill">' + ui.btn(t("Gerenciar assinatura"), { id: "plPortal", kind: "main", icon: "credit-card" }) + "</div>"
      : '<p class="note">' + escH(t("No Trader, cada lote de mais 10 robôs custa {0} por mês. A contratação pelo app chega em breve.", planPrice("botLot"))) + "</p>") : planTrialBox() + planCards() + billBox());
  const b = $("plTrial"); if (b) (b as HTMLElement).onclick = () => planStartTrial(close);
  billWire(body, () => planUpsell(why, need));
}
/** Configurações › Plano */
function planRender(pn: HTMLElement): void {
  const draw = () => {
    const c = planCounts(), L = PLAN.limits, lim = (n: number) => (n >= 1000 ? "∞" : String(n));
    const src = PLAN.source === "trial" ? t("teste grátis") : PLAN.source === "admin" ? t("administrador") : PLAN.source === "paid" ? t("assinatura") : "";
    pn.innerHTML = '<div class="pl-now"><div><span class="note">' + escH(t("Seu plano")) + "</span><b>" + planName(PLAN.plan) + (src ? " <em>" + escH(src) + "</em>" : "") + "</b></div>" +
      '<div class="pl-use"><span>' + escH(t("Alertas de preço")) + "<b>" + c.price + " / " + lim(L.priceAlerts) + "</b></span><span>" + escH(t("Alertas de script")) + "<b>" + c.script + " / " + lim(L.scriptAlerts) + "</b></span>" +
      "<span>" + escH(t("Robôs")) + "<b>" + planBots().filter((b: any) => b.on).length + " / " + L.bots + "</b></span><span>" + escH(t("Ordens")) + "<b>" + escH(L.orders ? t("liberadas") : t("só saldo e posições")) + "</b></span></div></div>" +
      (planLogged() ? "" : '<p class="note">' + escH(t("Sem conta, vale o plano Free neste aparelho. Entre para ativar o teste grátis.")) + "</p>") +
      planTrialBox() + planCards() + billBox();
    const b = $("plTrial"); if (b) (b as HTMLElement).onclick = () => planStartTrial(draw);
    billWire(pn, draw);
  };
  draw(); Promise.all([planLoad(), billLoad()]).then(() => { if (pn.isConnected) draw(); });
}
