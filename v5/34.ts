/* ======================================================================
   0.54.2: modo transmissão — para gravar vídeo ou fazer live sem mostrar dados pessoais.
   Esconde (desfoca) nome, foto e e-mail da conta, contas de corretora, saldos, tamanho/margem/PnL das posições e ordens,
   valores dos robôs, endereços de webhook e o painel de administração. Fica salvo só neste aparelho.
   Liga e desliga em Configurações › Geral, pelo atalho Ctrl+Alt+P ou pelo ícone na barra de baixo.
   ====================================================================== */
const STREAM_LS = "tm-stream";
function streamOn(): boolean { try { return localStorage.getItem(STREAM_LS) === "1"; } catch (_) { return false; } }
function streamApply(): void {
  const on = streamOn(); document.body.classList.toggle("streamsafe", on);
  let b = $("streamBadge");
  if (on && !b){ const bar = $("bottombar"); if (bar){ b = document.createElement("button"); b.id = "streamBadge"; b.className = "ghost";
    b.title = t("Modo transmissão ligado: dados pessoais escondidos. Clique para desligar (Ctrl+Alt+P)."); b.innerHTML = ph("eye-slash") + "<span>" + escH(t("Transmissão")) + "</span>";
    b.onclick = () => streamSet(false); bar.insertBefore(b, bar.querySelector(".spacer") ? bar.querySelector(".spacer").nextSibling : null); } }
  if (!on && b) b.remove();
}
function streamSet(on: boolean): void {
  try { localStorage.setItem(STREAM_LS, on ? "1" : "0"); } catch (_) {}
  streamApply(); if (typeof trLinesSync === "function") trLinesSync(); const c = $("streamOn") as HTMLInputElement | null; if (c) c.checked = on;
  toast(t("Modo transmissão"), on ? t("Ligado: nome, foto, e-mail, contas, saldos e valores das posições ficam escondidos.") : t("Desligado."));
}
/* Configurações › Geral */
function streamCfgBox(pn: HTMLElement): void {
  const box = document.createElement("div");
  box.innerHTML = ui.sec(t("Privacidade")) + ui.toggle(t("Modo transmissão (gravação de vídeo e lives)"), { id: "streamOn", help: t("Esconde nome, foto e e-mail da conta, contas de corretora, saldos, tamanho, margem e resultado das posições e ordens, valores dos robôs e endereços de webhook. Vale só neste aparelho. Atalho: Ctrl+Alt+P.") });
  const lang = pn.querySelector("#langSel"), anchor = lang && lang.closest(".u-f");
  if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling); else pn.appendChild(box);
  const c = box.querySelector("#streamOn") as HTMLInputElement; c.checked = streamOn(); c.onchange = () => streamSet(c.checked);
}
document.addEventListener("keydown", (e) => { if (e.ctrlKey && e.altKey && !e.shiftKey && (e.key === "p" || e.key === "P")){ e.preventDefault(); streamSet(!streamOn()); } });
if (document.body) streamApply(); else document.addEventListener("DOMContentLoaded", streamApply);
