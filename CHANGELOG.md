# Changelog

O que muda em cada versão do TradingMiu (Windows, macOS, Linux, Android e web), da mais nova para a mais antiga.
What changes in each TradingMiu version (Windows, macOS, Linux, Android and web), newest first.

## 1.0.5 — 2026
**Português**
- Replay de barras: volte no tempo e veja o gráfico vela a vela.
- Negociar: tela mais simples, livro e preço em tempo real, COIN-M na Binance, Bybit e OKX e correção nas ordens da OKX.
- Preços e alertas: correção após quedas de conexão.
- Alertas, desenhos e listas: correção na sincronização.
- Celular: voltar leva à lista de ativos.
- Agentes de IA via MCP (computador): agora comandam o app, sem enviar ordens.
- Visual: nova cor de destaque.
- Correções menores de bugs.

**English**
- Bar replay: go back in time and watch the chart move candle by candle.
- Trade: simpler screen, real-time order book and price, COIN-M on Binance, Bybit and OKX, and a fix to OKX orders.
- Prices and alerts: fix after connection drops.
- Alerts, drawings and lists: fix to syncing.
- Phone: going back takes you to the asset list.
- AI agents via MCP (desktop): they now control the app, without sending orders.
- Look: new accent color.
- Minor bug fixes.

## 1.0.4 — 2026
**Português**
- Captura de tela: correção no comportamento desta funcionalidade.
- Janelas: correção no comportamento das janelas ao reabrir o app.
- Visual: ajustes de padrões visuais no app.
- Correções menores de bugs.

**English**
- Screenshot: fix to how this feature behaves.
- Windows: fix to how windows behave when the app is reopened.
- Look: adjustments to the app's visual standards.
- Minor bug fixes.

## 1.0.3 — 2026
**Português**
- Estratégias: correções na saída parcial e na margem padrão, além de ajustes nas sessões e no fuso horário.
- Indicadores: correção no funcionamento de alguns indicadores.
- Editor Pine: correções em funções que não se comportavam corretamente no compilador.

**English**
- Strategies: fixes to partial exits and the default margin, plus adjustments to sessions and time zones.
- Indicators: fixes to how some indicators work.
- Pine editor: fixes to functions that did not behave correctly in the compiler.

## 1.0.2 — 2026
**Português**
- Linux (.deb e AppImage): a janela volta a ser movida pela barra de título, e o duplo clique nela maximiza e restaura. Quem usa o .deb precisa baixar e instalar esta versão.
- Windows: o instalador ainda não tem certificado digital, por isso o Windows pode mostrar um aviso. Clique em "Mais informações" e depois em "Executar assim mesmo".

**English**
- Linux (.deb and AppImage): the window can be moved by the title bar again, and double-clicking it maximizes and restores. If you use the .deb, download and install this version.
- Windows: the installer has no digital certificate yet, so Windows may show a warning. Click "More info", then "Run anyway".

## 1.0.1 — 2026
**Português**
- Windows e Linux (AppImage): a partir desta versão, o app só instala atualizações com a assinatura digital do TradingMiu. Se o arquivo for trocado no servidor, ele é recusado.
- Clicar de novo no botão que abriu uma janela (Configurações, busca rápida, busca de ativos) só a fecha. Antes, ela abria outra vez.
- Versão web: a barra de abas saiu, e escolher outro layout troca o atual no lugar.
- Versão web: o menu do perfil destaca o download do app para o sistema da pessoa.
- As novidades da 1.0.0 chegam junto para quem atualiza de uma versão anterior.
- Windows: o instalador ainda não tem certificado digital, por isso o Windows pode mostrar um aviso. Clique em "Mais informações" e depois em "Executar assim mesmo".

**English**
- Windows and Linux (AppImage): from this version on, the app only installs updates that carry TradingMiu's digital signature. If the file is swapped on the server, it is refused.
- Clicking again on the button that opened a window (Settings, quick search, symbol search) now just closes it. Before, it opened again.
- Web version: the tab bar is gone, and choosing another layout replaces the current one in place.
- Web version: the profile menu highlights the app download for the person's system.
- If you are updating from an earlier version, everything new in 1.0.0 comes with it.
- Windows: the installer has no digital certificate yet, so Windows may show a warning. Click "More info", then "Run anyway".

## 1.0.0 — 2026
Primeira versão pública. / First public release.

**Português**
- Até 16 gráficos na tela, em abas e janelas, com ativo, tempo gráfico, indicadores e desenhos sincronizáveis entre eles.
- Mais de 150 indicadores incluídos, padrões gráficos com alvo e invalidação, e perfis de volume.
- Pine Script® v6 no próprio app com o Pineapple Compiler: editor, console, histórico de versões e testador de estratégia.
- Ferramentas de desenho no estilo do TradingView®: linhas, canais, Fibonacci, pitchforks, formas, pincéis, posições, régua e ímã.
- Alertas de preço, de desenho e de script, com aviso no app, Telegram, push e webhook; com conta, rodam na nuvem com o app fechado.
- 18 sons de alerta, 10 deles próprios do TradingMiu.
- Negociação em mais de 100 corretoras de cripto (CCXT) e robôs DCA, com as chaves cifradas só no aparelho.
- Ordens com identificador próprio: sem resposta da corretora, o app confere antes e nunca envia de novo sozinho. O TP/SL de uma ordem limite continua valendo depois de fechar e abrir o app.
- Conta opcional com sincronização de listas, layouts, desenhos, indicadores e alertas; login com e-mail, Google, GitHub e Telegram.
- Comunidade: ideias, scripts publicados, perfis, seguidores e mensagens.
- Agentes de IA (MCP) no computador e na nuvem: cotações, velas, indicadores com nota técnica e alertas — sem enviar ordens.
- Um painel por vez ao lado do gráfico e busca rápida (Ctrl+K) de ativos, indicadores, ferramentas e configurações.
- 27 idiomas, modo transmissão, Android Auto e versão web.
- App de computador em Rust para Windows, macOS e Linux (AppImage e .deb): instalador de cerca de 5 MB no Windows, com atualização pelo próprio app.

**English**
- Up to 16 charts on screen, in tabs and windows, with symbol, timeframe, indicators and drawings that can be synced between them.
- More than 150 built-in indicators, chart patterns with target and invalidation, and volume profiles.
- Pine Script® v6 inside the app with the Pineapple Compiler: editor, console, version history and strategy tester.
- TradingView®-style drawing tools: lines, channels, Fibonacci, pitchforks, shapes, brushes, positions, ruler and magnet.
- Price, drawing and script alerts with in-app, Telegram, push and webhook notifications; with an account they run in the cloud with the app closed.
- 18 alert sounds, 10 of them made for TradingMiu.
- Trading on more than 100 crypto exchanges (CCXT) and DCA bots, with keys encrypted only on the device.
- Orders carry their own identifier: if the exchange does not answer, the app checks first and never resends on its own. The TP/SL of a limit order survives closing and reopening the app.
- Optional account that syncs lists, layouts, drawings, indicators and alerts; sign in with e-mail, Google, GitHub and Telegram.
- Community: ideas, published scripts, profiles, followers and messages.
- AI agents (MCP) on the computer and in the cloud: quotes, candles, indicators with a technical rating, and alerts — never orders.
- One panel at a time beside the chart, and quick search (Ctrl+K) for symbols, indicators, tools and settings.
- 27 languages, streamer mode, Android Auto and a web version.
- Desktop app in Rust for Windows, macOS and Linux (AppImage and .deb): an installer of about 5 MB on Windows, with updates from the app itself.
