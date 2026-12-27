<p align="center">
  <img src="build/logo-readme.png" width="230" alt="TradingMiu">
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.pt-BR.md">Português</a> · <b>Español</b> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pl.md">Polski</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ru.md">Русский</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.th.md">ไทย</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.sv.md">Svenska</a> · <a href="README.uk.md">Українська</a> · <a href="README.fil.md">Filipino</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.ur.md">اردو</a> · <a href="README.fa.md">فارسی</a></p>

<p align="center">
  Varios gráficos a la vez, indicadores, Pine Script®, alertas y operaciones en exchanges,<br>
  en una sola app para <b>Windows, Android, macOS, Linux, iPhone/iPad y el navegador</b>.
</p>

<p align="center">
  <a href="https://github.com/steify/tradingmiu/releases/latest"><b>Descargar la última versión</b></a> ·
  <a href="https://tradingmiu.steify.com">Abrir en el navegador</a> ·
  <a href="CHANGELOG.md">Novedades</a> ·
  <a href="https://github.com/steify/tradingmiu/issues/new">Reportar un problema</a>
</p>

![Cuadrícula con cuatro gráficos, indicadores y lista de seguimiento](docs/img/es/charts.png)

## Destacados

- **Hasta 16 gráficos en pantalla**, cada uno con su símbolo, temporalidad, indicadores y dibujos, en pestañas y ventanas que vuelven como las dejaste.
- **Más de 150 indicadores incluidos**, con los clásicos de TradingView®, patrones gráficos y perfiles de volumen.
- **Pine Script® v6 dentro de la app**, con editor, consola, historial de versiones y probador de estrategias, sobre el Pineapple Compiler.
- **Alertas** de precio, de dibujos y de scripts, con aviso en la app, Telegram, push en el móvil y webhooks. Con cuenta, siguen funcionando en la nube con la app cerrada.
- **Opera desde la app** en más de 100 exchanges de cripto (vía CCXT), además de **bots DCA**. Tus claves quedan cifradas solo en tu dispositivo.
- **Sincronización** de listas, diseños, dibujos, indicadores y alertas entre tus dispositivos. La cuenta es opcional: sin ella, todo queda en el dispositivo.
- **27 idiomas**, entre ellos español, inglés, portugués, alemán, francés, japonés, chino, árabe y hebreo (de derecha a izquierda). Funciona con ratón, teclado y pantalla táctil.
- **Modo transmisión** para videos y en vivo: oculta tu nombre, foto, correo, cuentas, saldos y valores de las posiciones.
- **Agentes de IA (MCP)**: asistentes como Claude consultan cotizaciones, velas, gráficos y alertas de TradingMiu y crean alertas. Nunca envían órdenes ni ven las claves de los exchanges.

## Gráficos y listas

- Cuadrículas de 1 a 16 gráficos, arrastrar para intercambiarlos y sincronizar símbolo, temporalidad, retícula y dibujos entre ellos.
- Lista de seguimiento con secciones, banderas, apodos, y precio y variación en tiempo real.
- Herramientas de dibujo al estilo de TradingView®: líneas, canales, regresión, Fibonacci, pitchforks, formas, pinceles, flechas, textos, posiciones largas/cortas, regla e imán.
- Temporalidades personalizadas (de segundos a meses), escalas logarítmica y porcentual, zonas horarias y capturas del gráfico.
- **Búsqueda rápida (Ctrl+K)**: símbolos, indicadores, herramientas de dibujo, ajustes y paneles en un solo lugar.

## Indicadores, patrones y perfiles de volumen

![Ventana de indicadores, métricas y estrategias](docs/img/es/indicators.png)

**Más de 150 indicadores vienen incluidos en la app**, con los clásicos de TradingView®. La ventana de indicadores los separa en **Indicadores, Estrategias, Perfiles y Patrones**, con favoritos y búsqueda. Cada indicador tiene las pestañas Entradas y Estilo, y puedes guardar la configuración como predeterminada.

![Patrones gráficos detectados en BTC 4h](docs/img/es/patterns.png)

La categoría **Patrones** incluye cuñas, banderas, banderines, hombro-cabeza-hombro, triángulos y rectángulos, techos y suelos dobles/triples y taza con asa, con el objetivo y la invalidación dibujados en el gráfico.

## Pine Script® y el probador de estrategias

![Editor Pine con una estrategia y el probador de estrategias](docs/img/es/pine.png)

- Editor con los colores de sintaxis de TradingView®, atajos, ir a la línea e historial de versiones con comparación lado a lado.
- El **Pineapple Compiler** ejecuta Pine Script® v6 en tu propio dispositivo: `request.security`, dibujos (`line`, `label`, `box`, `polyline`, `table`), `log.*` y estrategias.
- Probador de estrategias con estadísticas, curva de capital, lista de operaciones y exportación a CSV.
- Una comunidad de scripts e ideas: publica, sigue autores, marca favoritos y úsalos en tu gráfico.

## Alertas

![Creación de una alerta con aviso en la app, Telegram y webhook](docs/img/es/alerts.png)

- Alertas de precio, de un dibujo (línea, canal…) o del `alert()` / `alertcondition()` de un script.
- Aviso en la app, sonido, Telegram (@TradingMiuBot), push en Android y webhooks con plantilla de mensaje.
- En la nube, con cuenta: siguen funcionando con la app cerrada. Puedes pausarlas por horario y día de la semana.
- Registro de alertas disparadas, con exportación del historial completo en CSV.
- 18 sonidos de alerta, 10 de ellos propios de TradingMiu.

## Operaciones y bots

![Cuentas de exchange](docs/img/es/accounts.png)

- Conecta Binance, Bybit, OKX, Bitget, BingX, Hyperliquid y más de 100 exchanges, con cuentas reales o de prueba.
- Órdenes a mercado, límite y condicionales, take profit y stop loss, con posiciones y órdenes abiertas dibujadas en el gráfico.
- **Bots DCA** al estilo de 3Commas: órdenes de promedio, take profit, stop loss y reinicio.
- Las claves de API quedan **cifradas solo en tu dispositivo**. El servidor de TradingMiu nunca las recibe. Crea siempre claves **sin permiso de retiro**.
- Para pasar tus cuentas a otro dispositivo tuyo, uno muestra un código y el otro lo escribe. Las claves viajan cifradas de extremo a extremo.

## Agentes de IA (MCP)

![Configuración de agentes de IA con el token del MCP en la nube](docs/img/es/mcp.png)

- Conecta Claude (Desktop o Code) y otros clientes MCP en **Configuración › General › Agentes de IA (MCP)**.
- **En el ordenador** (Windows, macOS y Linux): un servidor MCP local en 127.0.0.1 da acceso a cotizaciones, velas, gráficos abiertos, indicadores, dibujos, scripts Pine y alertas. Los agentes también pueden dibujar en el gráfico, organizar listas y recibir la imagen del gráfico, sin posiciones ni órdenes del exchange.
- **En la nube**: un token personal da acceso a las listas, al plan y a las alertas en la nube de la cuenta, además de cotizaciones, velas, indicadores con calificación técnica y el análisis técnico de una lista completa, incluso con la app cerrada. Se puede revocar en cualquier momento.
- Ninguna herramienta envía órdenes ni puede leer las claves de los exchanges.

## Android

<p align="center"><img src="docs/img/es/android.png" width="520" alt="TradingMiu en Android: lista y gráfico"></p>

- Diseño propio para teléfonos, y el diseño de computadora en tablets y Samsung DeX.
- Notificaciones push de alertas y de actualizaciones de la app.
- **Android Auto:** tu lista de cotizaciones en la pantalla del auto.

## Fuentes de datos

| Mercado | Fuentes |
|---|---|
| Cripto | Binance (spot, futuros y Binance.US), Bybit, OKX, Bitget, BingX, Hyperliquid, Coinbase, KuCoin, Gate, MEXC, HTX, Kraken, Bitfinex, Gemini, Crypto.com, Deribit, Upbit, Mercado Bitcoin, Foxbit, PancakeSwap, Uniswap |
| Acciones, índices, divisas, ETF, tasas | Yahoo Finance |
| Dominancia y capitalización (BTC.D, TOTAL…) | CoinGecko |
| Mercados de predicción | Polymarket, Kalshi |
| Brasil | Banco Central de Brasil (SELIC, CDI, IPCA) |
| Sentimiento | Índice de Miedo y Codicia (Alternative.me) |
| Calendario | Calendario económico de EE. UU. (CPI, PCE, Fed, nóminas…) |

## Planes

| | Free | Pro | Trader |
|---|---|---|---|
| Precio | gratis | US$ 7,99/mes | US$ 17,99/mes |
| Alertas de precio activas | 50 | 100 | sin límite* |
| Alertas de script activas | 5 | 20 | sin límite* |
| Telegram, push y webhook | ✓ | ✓ | ✓ |
| Exchanges | saldo y posiciones | enviar órdenes | enviar órdenes |
| Bots DCA | — | 1 | 10 (+10 por US$ 10/mes) |

**Prueba Trader gratis por 60 días**, sin tarjeta y sin registrar un medio de pago. El plan anual cuesta 10 meses por 12.

<sub>* Uso justo: hasta 1.000 alertas de precio y 100 de script.</sub>

## Instalar

| Plataforma | Cómo |
|---|---|
| Windows 10/11 | `TradingMiu-Setup-x.y.z.exe` en la [página de versiones](https://github.com/steify/tradingmiu/releases/latest). Se actualiza solo. |
| Android 8+ | `TradingMiu-x.y.z-android.apk` en la misma página. Avisa por push cuando hay una versión nueva. |
| macOS | `.dmg` en la página de versiones (universal, todavía sin firma de Apple). |
| Linux (64 bits) | `TradingMiu-x.y.z-linux.AppImage` (se actualiza desde la app) o `.deb`, en la página de versiones. Ubuntu 24.04+, Debian 13+, Fedora. |
| iPhone/iPad | `.ipa` en la página de versiones (todavía sin firma, solo instalación manual). |
| Navegador | [tradingmiu.steify.com](https://tradingmiu.steify.com). Algunas funciones, como operar, solo existen en las apps instaladas. |

## Contribuir

¿Encontraste un problema o tienes una idea? Usa **Reportar** dentro de la app (Problema, Sugerencia o Mensaje) o abre un [issue](https://github.com/steify/tradingmiu/issues/new). Cómo compilar y probar el código: [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md) (en portugués).

## Créditos

- [TradingView Lightweight Charts™](https://github.com/tradingview/lightweight-charts) (Apache-2.0). Gráficos de TradingView.
- [CCXT](https://github.com/ccxt/ccxt) (MIT), conexión con los exchanges.
- [Phosphor Icons](https://phosphoricons.com) (MIT).
- Geometría de las herramientas de dibujo basada en OpenCharts (MIT).
- Compilador Pine: **Pineapple Compiler**, de Steify.

TradingMiu no está afiliado a TradingView, Inc. TradingView® y Pine Script® son marcas registradas de TradingView, Inc. Lightweight Charts™ es una marca de TradingView, Inc. Nada en la app es una recomendación de inversión. Operar con apalancamiento puede causar pérdidas mayores que el capital.

## Licencia

[GNU AGPL-3.0](LICENSE). El Pineapple Compiler (carpeta `compiler/`) también se ofrece con licencia comercial de Steify.

---

<p align="center">Hecho por <a href="https://github.com/fabianomiu">Miu</a> y <a href="https://steify.com">Steify</a>.</p>
