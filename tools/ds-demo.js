{
const $ = (i) => document.getElementById(i), put = (i, ...h) => { $(i).innerHTML = h.map((x) => "<div>" + x + "</div>").join(""); };
const r = (...h) => '<div class="r">' + h.join("") + "</div>", h3 = (s) => "<h3>" + s + "</h3>";
const criar = (p) => ui.field("Ativo", ui.input({ id: p + "a", value: "BINANCE:BTCUSDT", icon: "magnifying-glass" }))
  + ui.field("Avisar quando o preço", ui.select([["up", "Subir até"], ["dn", "Cair até"], ["x", "Cruzar"]], { id: p + "c", value: "up" }))
  + ui.field("Preço", ui.input({ id: p + "p", value: "100000", unit: "USDT", attrs: { inputmode: "decimal" } }), { help: "Avisa uma vez e desliga." })
  + ui.toggle("Avisar no celular", { on: true }) + ui.toggle("Avisar no Telegram", { help: "Precisa ligar o Telegram à sua conta." });
const item = (a, b, tg, on) => '<div class="it"><div><b>' + a + "</b><small>" + b + "</small></div>" + ui.tag(tg[0], tg[1]) + ui.icon("dots-three", "Mais opções de " + a, { sm: true, data: { more: a } }) + "</div>";
const lista = () => item("BTCUSDT acima de 100.000", "Binance, uma vez", ["Ativo", "ok"]) + item("ETHUSDT abaixo de 3.000", "Bybit, uma vez", ["Ativo", "ok"]) + item("RSI de SOLUSDT acima de 70", "1 hora, uma vez por vela", ["Pausado", ""]);
const corpo = (id) => id === "on" ? lista() : id === "hist" ? '<div class="it"><div><b>BTCUSDT acima de 98.000</b><small>Disparou hoje às 14:02</small></div>' + ui.tag("Enviado", "ok") + "</div>" : ui.empty("clock-counter-clockwise", "Nada na lixeira", "Alertas apagados ficam aqui por 30 dias.", ui.btn("Voltar aos ativos", { data: { go: "on" } }));
let aba = "on";
const painel = () => ui.head("Alertas", ui.btn("Criar alerta", { kind: "main", sm: true, icon: "plus", data: { win: "criar" } })) + ui.tabs([["on", "Ativos"], ["hist", "Histórico"], ["del", "Lixeira"]], aba) + '<div style="min-height:230px;display:flex;flex-direction:column">' + corpo(aba) + "</div>";
$("x-telas").innerHTML = '<div class="scr" id="pn"></div><div class="scr">' + ui.head("Criar alerta") + '<div class="pad">' + criar("t") + '</div><div class="foot">' + ui.btn("Cancelar", { kind: "quiet" }) + ui.btn("Criar alerta", { kind: "main" }) + "</div></div>";
$("pn").innerHTML = painel();
put("x-bot",
  h3("Tipos") + r(ui.btn("Criar alerta", { kind: "main" }), ui.btn("Editar"), ui.btn("Cancelar", { kind: "quiet" }), ui.btn("Apagar", { kind: "bad" })) + "<code>kind: main, plain, quiet, bad</code>",
  h3("Só para enviar ordem") + r(ui.btn("Abrir Long", { kind: "buy" }), ui.btn("Abrir Short", { kind: "sell" })) + "<code>kind: buy, sell</code>",
  h3("Com ícone e só ícone") + r(ui.btn("Baixar CSV", { icon: "download-simple" }), ui.icon("bell", "Alertas"), ui.icon("gear", "Configurações", { kind: "plain" })) + "<code>ui.btn(texto, { icon }) e ui.icon(ícone, nome)</code>",
  h3("Estados") + r(ui.btn("Escolhido", { on: true }), ui.btn("Desligado", { off: true }), ui.btn("Salvando", { kind: "main", busy: true })) + "<code>on, off, busy</code>",
  h3("Compacto, para barras e listas") + r(ui.btn("1 h", { sm: true, on: true }), ui.btn("4 h", { sm: true, on: false }), ui.btn("1 D", { sm: true, on: false }), ui.icon("pencil-simple", "Editar", { sm: true })) + "<code>sm: true</code>");
put("x-cam",
  ui.field("Nome da lista", ui.input({ ph: "Ex.: Favoritas" }), { help: "Aparece no topo do painel." }) + ui.field("Quantidade", ui.input({ value: "0,5", unit: "BTC" })) + h3("Nome dentro, para formulários apertados") + ui.input({ lead: "Preço", value: "50000", end: ui.btn("Último", { kind: "quiet", sm: true }) }),
  ui.field("Preço", ui.input({ value: "abc", err: true }), { err: "Digite só números, como 98500." }) + ui.field("Buscar", ui.input({ ph: "Ativo ou corretora", icon: "magnifying-glass", type: "search" })),
  ui.field("Corretora", ui.select([["b", "Binance"], ["y", "Bybit"], ["o", "OKX"]], { value: "y" })) + ui.field("Observação", ui.area({ ph: "Só você vê", attrs: { rows: 3 } })),
  h3("Lista própria e opções recolhidas") + ui.field("Som do alerta", ui.pick("Sino de mão")) + ui.more("Mais opções", ui.field("Validade", ui.select([["n", "Nunca expira"], ["d", "Fim do dia"]], { value: "n" }))),
  h3("Nome ao lado, para configurações") + ui.field("Idioma", ui.select([["pt", "Português"], ["en", "English"]], { value: "pt" }), { row: true }) + ui.field("Casas decimais", ui.input({ value: "2" }), { row: true }) + ui.field("Fuso horário", ui.input({ value: "São Paulo", off: true }), { row: true, help: "Definido pelo computador." }));
put("x-chk",
  h3("Caixa de marcar") + ui.check("Uma vez por vela", { on: true }) + ui.check("Tocar som", { help: "Só com o app aberto." }) + ui.check("Não disponível neste ativo", { off: true }),
  h3("Chave") + ui.toggle("Mostrar volume", { on: true }) + ui.toggle("Tela sempre ligada", { help: "Gasta mais bateria." }) + ui.toggle("Bloqueado pelo plano", { off: true }));
const tabA = () => h3("Linha") + '<div data-tabs="a">' + ui.tabs([["g", "Geral"], ["c", "Cores"], ["v", "Visibilidade"]], sel.a) + "</div>", tabB = () => h3("Bloco") + '<div data-tabs="b">' + ui.tabs([["m", "Mercado"], ["l", "Limite"], ["s", "Stop"]], sel.b, { box: true }) + "</div>", sel = { a: "g", b: "l" };
put("x-tab", tabA(), tabB(), h3("Escolha curta, fora das abas") + '<div id="sg">' + ui.seg([["l", "Limite"], ["m", "Mercado"], ["c", "Condicional"]], "l") + "</div>", h3("Caminhos com explicação") + ui.choice("download-simple", "Receber contas neste aparelho", "Este aparelho mostra um código para digitar no outro.") + ui.choice("upload-simple", "Enviar contas deste aparelho", "2 contas de corretora neste aparelho."));
$("sg").onclick = (e) => { const b = e.target.closest(".u-tab"); if (b) ui.segSet($("sg"), b); };
$("x-win").innerHTML = ui.btn("Abrir menu", { icon: "dots-three", data: { more: "exemplo" } }) + ui.btn("Abrir janela", { data: { win: "criar" } }) + ui.btn("Pedir confirmação", { kind: "bad", data: { win: "apagar" } });
put("x-av",
  ui.note("Seus alertas funcionam com o app fechado.") + ui.note("Telegram ligado.", "ok") + ui.note("Sua conexão caiu. Os preços podem estar atrasados.", "warn") + ui.note("Não foi possível salvar. Tente de novo.", "bad") + r(ui.tag("Ativo", "ok"), ui.tag("Pausado"), ui.tag("Atrasado", "warn"), ui.tag("Falhou", "bad"), ui.tag("Novo", "main")),
  '<div class="scr">' + ui.empty("robot", "Você ainda não tem bots", "Um bot repete a mesma ordem por você, dentro dos limites que definir.", ui.btn("Criar o primeiro bot", { kind: "main", icon: "plus" })) + "</div>");
const cor = (v, n, s) => '<div class="sw"><i style="background:var(' + v + ')"></i><span>' + n + "<small>" + s + "</small></span></div>";
put("x-base",
  cor("--u-accent", "Principal", "botão principal, escolhido") + cor("--u-ok", "Certo", "ativo, enviado") + cor("--u-warn", "Atenção", "atraso, pausa forçada") + cor("--u-bad", "Erro", "apagar, falhou"),
  cor("--u-field", "Campo", "onde se digita") + cor("--u-surface", "Superfície", "painel, janela, menu") + cor("--u-raise", "Realce", "botão comum, item sob o mouse") + cor("--u-line", "Linha", "bordas e divisões"),
  '<p style="font-size:22px;margin:0">Destaque, 22</p><p style="font-size:17px;margin:0">Título, 17</p><p style="font-size:14px;margin:0">Texto, 14</p><p style="font-size:12px;margin:0 0 14px;color:var(--u-mute)">Apoio, 12</p><small style="color:var(--u-mute)">Altura 36 e 28. No toque, 44 e 36. Cantos 6 nas peças e 12 nas superfícies. Espaços 4, 8, 12, 16 e 24.</small>');
document.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return; const D = b.dataset;
  if (D.tab){ const g = b.closest("[data-tabs]"); if (g){ sel[g.dataset.tabs] = D.tab; g.parentElement.innerHTML = g.dataset.tabs === "a" ? tabA() : tabB(); } else if (b.closest("#pn")){ aba = D.tab; $("pn").innerHTML = painel(); } }
  else if (D.go){ aba = D.go; $("pn").innerHTML = painel(); }
  else if (D.more) ui.menu(b, [{ label: "Editar", icon: "pencil-simple", key: "E" }, { label: "Duplicar", icon: "copy" }, { label: "Pausar", icon: "pause" }, null, { label: "Apagar", icon: "trash", bad: true, fn: apagar }]);
  else if (D.win === "criar") ui.win({ title: "Criar alerta", body: criar("w"), foot: ui.btn("Cancelar", { kind: "quiet", data: { close: 1 } }) + ui.btn("Criar alerta", { kind: "main", data: { close: 1 } }) });
  else if (D.win === "apagar") apagar();
});
function apagar(){ ui.win({ title: "Apagar este alerta?", body: ui.note("Ele vai para a lixeira e pode ser recuperado por 30 dias."), foot: ui.btn("Cancelar", { data: { close: 1 } }) + ui.btn("Apagar", { kind: "bad", data: { close: 1 } }) }); }
}
