<p align="center">
  <img src="build/logo-readme.png" width="230" alt="TradingMiu">
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pl.md">Polski</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ru.md">Русский</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.th.md">ไทย</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.sv.md">Svenska</a> · <a href="README.uk.md">Українська</a> · <b>Filipino</b> · <a href="README.hi.md">हिन्दी</a> · <a href="README.ur.md">اردو</a> · <a href="README.fa.md">فارسی</a></p>

<p align="center">
  Maraming chart nang sabay-sabay, mga indicator, Pine Script®, mga alerto at trading sa mga exchange,<br>
  sa iisang app para sa <b>Windows, Android, macOS, Linux, iPhone/iPad at browser</b>.
</p>

<p align="center">
  <a href="https://github.com/steify/tradingmiu/releases/latest"><b>I-download ang pinakabagong bersyon</b></a> ·
  <a href="https://tradingmiu.steify.com">Buksan sa browser</a> ·
  <a href="CHANGELOG.md">Ano ang bago</a> ·
  <a href="https://github.com/steify/tradingmiu/issues/new">Mag-ulat ng problema</a>
</p>

![Grid na may apat na chart, mga indicator at isang watchlist](docs/img/fil/charts.png)

## Mga tampok

- **Hanggang 16 na chart sa screen**, bawat isa may sariling simbolo, timeframe, mga indicator at drawing, sa mga tab at window na bumabalik gaya ng iniwan mo.
- **Mahigit 150 built-in na indicator**, kasama ang mga klasiko ng TradingView®, mga chart pattern at volume profile.
- **Pine Script® v6 sa loob ng app**, may editor, console, history ng bersyon at strategy tester, gamit ang Pineapple Compiler.
- **Mga alerto** sa presyo, drawing at script, na may abiso sa app, Telegram, mobile push at webhook. Kapag may account, patuloy silang tumatakbo sa cloud kahit sarado ang app.
- **Mag-trade mula sa app** sa mahigit 100 crypto exchange (sa pamamagitan ng CCXT), pati **mga DCA bot**. Naka-encrypt at nasa device mo lang ang iyong mga key.
- **Pag-sync** ng mga watchlist, layout, drawing, indicator at alerto sa iyong mga device. Opsyonal ang account: kung wala, nananatili ang lahat sa device.
- **27 wika**, kasama ang Filipino, Ingles, Portuges, Espanyol, Aleman, Pranses, Hapon, Tsino, Arabe, Hebreo, Urdu at Persiyano (kanan pakaliwa). Gumagana sa mouse, keyboard at touch.
- **Streaming mode** para sa mga video at live stream: itinatago ang iyong pangalan, larawan, email, mga account, balanse at halaga ng posisyon.
- **Mga AI agent (MCP)**: kayang basahin ng mga assistant tulad ni Claude ang mga presyo, candle, chart at alerto ng TradingMiu at gumawa ng mga alerto. Hindi sila kailanman nagpapadala ng order o nakakakita ng mga exchange key.

## Mga chart at watchlist

- Mga grid na may 1 hanggang 16 na chart, i-drag para magpalit ng puwesto, at i-sync ang simbolo, timeframe, crosshair at mga drawing.
- Watchlist na may mga seksyon, flag, palayaw, at real-time na presyo at pagbabago.
- Mga drawing tool na istilong TradingView®: linya, channel, regression, Fibonacci, pitchfork, hugis, brush, arrow, teksto, long/short na posisyon, ruler at magnet.
- Custom na timeframe (mula segundo hanggang buwan), log at percent scale, time zone, snapshot ng chart.
- **Mabilis na paghahanap (Ctrl+K)**: mga simbolo, indicator, drawing tool, setting at panel sa iisang lugar.

## Mga indicator, pattern at volume profile

![Window ng mga indicator, metric at strategy](docs/img/fil/indicators.png)

**Mahigit 150 indicator ang kasama sa app**, kasama ang mga klasiko ng TradingView®. Hinahati sila ng window ng indicator sa **Indicators, Strategies, Profiles at Patterns**, may mga paborito at paghahanap. Bawat indicator ay may tab na Inputs at Style, at maaari mong i-save ang mga setting bilang default.

![Mga chart pattern na natukoy sa BTC 4h](docs/img/fil/patterns.png)

Ang kategoryang **Patterns** ay may mga wedge, flag, pennant, head and shoulders, triangle at rectangle, double/triple top at bottom, at cup and handle, na may target at invalidation na iginuguhit sa chart.

## Pine Script® at ang strategy tester

![Pine editor na may strategy at ang strategy tester](docs/img/fil/pine.png)

- Editor na may kulay ng syntax na istilong TradingView®, mga shortcut, go to line, at history ng bersyon na may paghahambing nang magkatabi.
- Pinapatakbo ng **Pineapple Compiler** ang Pine Script® v6 sa sarili mong device: `request.security`, mga drawing (`line`, `label`, `box`, `polyline`, `table`), `log.*` at mga strategy.
- Strategy tester na may stats, equity curve, listahan ng mga trade at CSV export.
- Komunidad para sa mga script at ideya: mag-publish, mag-follow ng mga author, gawing paborito at gamitin sa iyong chart.

## Mga alerto

![Paggawa ng alerto na may abiso sa app, Telegram at webhook](docs/img/fil/alerts.png)

- Mga alerto sa presyo, sa isang drawing (linya, channel…) o sa `alert()` / `alertcondition()` ng script.
- Abiso sa app, tunog, Telegram (@TradingMiuBot), Android push at webhook na may template ng mensahe.
- Sa cloud, kapag may account: patuloy silang tumatakbo kahit sarado ang app. Maaari mo silang i-pause ayon sa oras at araw ng linggo.
- Talaan ng mga nag-trigger na alerto, na may CSV export ng buong kasaysayan.
- 18 tunog ng alerto, 10 sa mga ito ay ginawa para sa TradingMiu.

## Trading at mga bot

![Mga exchange account](docs/img/fil/accounts.png)

- Ikonekta ang Binance, Bybit, OKX, Bitget, BingX, Hyperliquid at mahigit 100 pang exchange, gamit ang tunay o test na account.
- Market, limit at conditional na order, take profit at stop loss, na may mga posisyon at bukas na order na iginuguhit sa chart.
- **Mga DCA bot** na hango sa 3Commas: safety order, take profit, stop loss at restart.
- Ang mga API key ay **naka-encrypt at nasa device mo lang**. Hindi kailanman natatanggap ng server ng TradingMiu ang mga ito. Laging gumawa ng mga key **nang walang pahintulot sa withdrawal**.
- Para ilipat ang iyong mga account sa isa pang device mo, nagpapakita ng code ang isang device at tina-type ito sa isa pa. Naka-encrypt end-to-end ang paglipat ng mga key.

## Mga AI agent (MCP)

![Mga setting ng AI agent na may token ng cloud MCP](docs/img/fil/mcp.png)

- Ikonekta si Claude (Desktop o Code) at iba pang MCP client sa **Settings › General › Mga AI agent (MCP)**.
- **Sa computer** (Windows, macOS at Linux): isang lokal na MCP server sa 127.0.0.1 ang nagbibigay ng access sa mga presyo, candle, bukas na chart, indicator, drawing, Pine script at alerto. Maaari ring gumuhit ang mga agent sa chart, mag-ayos ng mga listahan, at makatanggap ng larawan ng chart, nang walang mga posisyon o order sa exchange.
- **Sa cloud**: isang personal na token ang nagbibigay ng access sa mga watchlist, plan at cloud alert ng account, pati mga presyo, candle, indicator na may technical rating at technical scan ng buong watchlist — kahit sarado ang app. Maaari mo itong bawiin anumang oras.
- Walang tool na nagpapadala ng order, at walang makakabasa ng mga exchange key.

## Android

<p align="center"><img src="docs/img/fil/android.png" width="520" alt="TradingMiu sa Android: watchlist at chart"></p>

- Sariling layout para sa telepono, at desktop layout sa mga tablet at Samsung DeX.
- Push notification para sa mga alerto at update ng app.
- **Android Auto:** ang iyong listahan ng presyo sa screen ng sasakyan.

## Mga pinagmumulan ng data

| Merkado | Pinagmulan |
|---|---|
| Crypto | Binance (spot, futures at Binance.US), Bybit, OKX, Bitget, BingX, Hyperliquid, Coinbase, KuCoin, Gate, MEXC, HTX, Kraken, Bitfinex, Gemini, Crypto.com, Deribit, Upbit, Mercado Bitcoin, Foxbit, PancakeSwap, Uniswap |
| Stocks, index, FX, ETF, rate | Yahoo Finance |
| Dominance at market cap (BTC.D, TOTAL…) | CoinGecko |
| Prediction market | Polymarket, Kalshi |
| Brazil | Central Bank of Brazil (SELIC, CDI, IPCA) |
| Sentiment | Fear & Greed Index (Alternative.me) |
| Kalendaryo | Economic calendar ng US (CPI, PCE, Fed, payrolls…) |

## Mga plan

| | Free | Pro | Trader |
|---|---|---|---|
| Presyo | libre | US$ 7.99/buwan | US$ 17.99/buwan |
| Aktibong price alert | 50 | 100 | walang limitasyon* |
| Aktibong script alert | 5 | 20 | walang limitasyon* |
| Telegram, push at webhook | ✓ | ✓ | ✓ |
| Mga exchange | balanse at posisyon | magpadala ng order | magpadala ng order |
| Mga DCA bot | — | 1 | 10 (+10 sa US$ 10/buwan) |

**Subukan ang Trader nang libre sa loob ng 60 araw**, walang card at walang paraan ng pagbabayad. Ang taunang plan ay nagkakahalaga ng 10 buwan para sa 12.

<sub>* Makatarungang paggamit: hanggang 1,000 price alert at 100 script alert.</sub>

## Pag-install

| Platform | Paano |
|---|---|
| Windows 10/11 | `TradingMiu-Setup-x.y.z.exe` sa [pahina ng mga release](https://github.com/steify/tradingmiu/releases/latest). Kusang nag-a-update. |
| Android 8+ | `TradingMiu-x.y.z-android.apk` sa parehong pahina. Nagpapadala ng push kapag may bagong bersyon. |
| macOS | `.dmg` sa pahina ng mga release (universal, hindi pa pirmado ng Apple). |
| Linux (64-bit) | `TradingMiu-x.y.z-linux.AppImage` (nag-a-update mula sa app) o `.deb`, sa pahina ng mga release. Ubuntu 24.04+, Debian 13+, Fedora. |
| iPhone/iPad | `.ipa` sa pahina ng mga release (hindi pa pirmado, manual na pag-install lang). |
| Browser | [tradingmiu.steify.com](https://tradingmiu.steify.com). Ang ilang feature, gaya ng trading, ay nasa mga naka-install na app lang. |

## Pag-ambag

May nakitang problema o may ideya? Gamitin ang **Mag-ulat** sa loob ng app (Problema, Mungkahi o Mensahe) o magbukas ng [issue](https://github.com/steify/tradingmiu/issues/new). Paano i-build at i-test ang code: [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md) (sa Portuges).

## Mga kredito

- [TradingView Lightweight Charts™](https://github.com/tradingview/lightweight-charts) (Apache-2.0). Mga chart ng TradingView.
- [CCXT](https://github.com/ccxt/ccxt) (MIT), koneksyon sa mga exchange.
- [Phosphor Icons](https://phosphoricons.com) (MIT).
- Ang geometry ng mga drawing tool ay batay sa OpenCharts (MIT).
- Pine compiler: **Pineapple Compiler**, ng Steify.

Ang TradingMiu ay hindi kaanib ng TradingView, Inc. Ang TradingView® at Pine Script® ay mga rehistradong trademark ng TradingView, Inc. Ang Lightweight Charts™ ay trademark ng TradingView, Inc. Walang anuman sa app ang payo sa pamumuhunan. Ang trading na may leverage ay maaaring magpatalo ng higit sa iyong kapital.

## Lisensya

[GNU AGPL-3.0](LICENSE). Ang Pineapple Compiler (folder na `compiler/`) ay may komersyal na lisensya rin mula sa Steify.

---

<p align="center">Ginawa nina <a href="https://github.com/fabianomiu">Miu</a> at <a href="https://steify.com">Steify</a>.</p>
