<p align="center">
  <img src="build/logo-readme.png" width="230" alt="TradingMiu">
</p>

<p align="center"><b>English</b> · <a href="README.pt-BR.md">Português</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pl.md">Polski</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ru.md">Русский</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.th.md">ไทย</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.sv.md">Svenska</a> · <a href="README.uk.md">Українська</a> · <a href="README.fil.md">Filipino</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.ur.md">اردو</a> · <a href="README.fa.md">فارسی</a></p>

<p align="center">
  Many charts at once, indicators, Pine Script®, alerts and exchange trading,<br>
  in one app for <b>Windows, Android, macOS, Linux, iPhone/iPad and the browser</b>.
</p>

<p align="center">
  <a href="https://github.com/steify/tradingmiu/releases/latest"><b>Download the latest version</b></a> ·
  <a href="https://tradingmiu.steify.com">Open in the browser</a> ·
  <a href="CHANGELOG.md">What's new</a> ·
  <a href="https://github.com/steify/tradingmiu/issues/new">Report a problem</a>
</p>

![Grid with four charts, indicators and a watchlist](docs/img/en/charts.png)

## Highlights

- **Up to 16 charts on screen**, each with its own symbol, timeframe, indicators and drawings, in tabs and windows that come back the way you left them.
- **More than 150 built-in indicators**, including the TradingView® classics, chart patterns and volume profiles.
- **Pine Script® v6 inside the app**, with an editor, console, version history and strategy tester, running on the Pineapple Compiler.
- **Alerts** on price, drawings and scripts, with in-app notices, Telegram, mobile push and webhooks. With an account, they keep running in the cloud while the app is closed.
- **Trade from the app** on more than 100 crypto exchanges (via CCXT), plus **DCA bots**. Your keys stay encrypted on your device only.
- **Sync** of watchlists, layouts, drawings, indicators and alerts across your devices. An account is optional: without one, everything stays on the device.
- **27 languages**, including English, Portuguese, Spanish, German, French, Japanese, Chinese, Arabic and Hebrew (right to left). Works with mouse, keyboard and touch.
- **Streaming mode** for videos and live streams: hides your name, photo, email, accounts, balances and position values.
- **AI agents (MCP)**: assistants like Claude can read quotes, candles, charts and alerts from TradingMiu and create alerts. They never send orders or see exchange keys.

## Charts and watchlists

- Grids from 1 to 16 charts, drag to swap them, and sync symbol, timeframe, crosshair and drawings between them.
- Watchlist with sections, flags, nicknames, and real-time price and change.
- TradingView®-style drawing tools: lines, channels, regression, Fibonacci, pitchforks, shapes, brushes, arrows, text, long/short positions, ruler and magnet.
- Custom timeframes (from seconds to months), log and percent scales, time zones, chart snapshots.
- **Quick search (Ctrl+K)**: symbols, indicators, drawing tools, settings and panels in one place.

## Indicators, patterns and volume profiles

![Indicators, metrics and strategies window](docs/img/en/indicators.png)

**More than 150 indicators come built into the app**, including the TradingView® classics. The indicators window splits them into **Indicators, Strategies, Profiles and Patterns**, with favorites and search. Each indicator has Inputs and Style tabs, and you can save settings as the default.

![Chart patterns detected on BTC 4h](docs/img/en/patterns.png)

The **Patterns** category has wedges, flags, pennants, head and shoulders, triangles and rectangles, double/triple tops and bottoms, and cup and handle, with target and invalidation drawn on the chart.

## Pine Script® and the strategy tester

![Pine editor with a strategy and the strategy tester](docs/img/en/pine.png)

- Editor with TradingView®-style syntax colors, shortcuts, go to line, and version history with side-by-side comparison.
- The **Pineapple Compiler** runs Pine Script® v6 on your own device: `request.security`, drawings (`line`, `label`, `box`, `polyline`, `table`), `log.*` and strategies.
- Strategy tester with stats, equity curve, list of trades and CSV export.
- A community for scripts and ideas: publish, follow authors, favorite and use them on your chart.

## Alerts

![Creating an alert with in-app notice, Telegram and webhook](docs/img/en/alerts.png)

- Alerts on price, on a drawing (line, channel…) or on a script's `alert()` / `alertcondition()`.
- In-app notice, sound, Telegram (@TradingMiuBot), Android push and webhooks with a message template.
- In the cloud, with an account: they keep running while the app is closed. You can pause them by time of day and weekday.
- Fired-alert log with a CSV export of the full history.
- 18 alert sounds, 10 of them made for TradingMiu.

## Trading and bots

![Exchange accounts](docs/img/en/accounts.png)

- Connect Binance, Bybit, OKX, Bitget, BingX, Hyperliquid and more than 100 other exchanges, with real or test accounts.
- Market, limit and conditional orders, take profit and stop loss, with positions and open orders drawn on the chart.
- **DCA bots** modeled on 3Commas: safety orders, take profit, stop loss and restart.
- API keys stay **encrypted on your device only**. The TradingMiu server never receives them. Always create keys **without withdrawal permission**.
- To move your accounts to another of your devices, one device shows a code and the other types it in. The keys travel end-to-end encrypted.

## AI agents (MCP)

![AI agents settings with the cloud MCP token](docs/img/en/mcp.png)

- Connect Claude (Desktop or Code) and other MCP clients in **Settings › General › AI agents (MCP)**.
- **On the computer** (Windows, macOS and Linux): a local MCP server on 127.0.0.1 gives access to quotes, candles, open charts, indicators, drawings, Pine scripts and alerts. Agents can also draw on the chart, organize watchlists and receive an image of the chart, without exchange positions or orders. With the command catalog, they also control the app: layouts and grid, chart type and range, indicator inputs, Pine scripts, strategy tester and panels. Anything that deletes is a separate tool, so your agent can ask for confirmation.
- **In the cloud**: a personal token gives access to the account's watchlists, plan and cloud alerts, plus quotes, candles, indicators with a technical rating and a technical scan of a whole watchlist — even with the app closed. You can revoke it at any time.
- No tool sends orders, and none can read exchange keys.

## Android

<p align="center"><img src="docs/img/en/android.png" width="520" alt="TradingMiu on Android: watchlist and chart"></p>

- A phone layout of its own, and the desktop layout on tablets and Samsung DeX.
- Push notifications for alerts and app updates.
- **Android Auto:** your quote list on the car screen.

## Data sources

| Market | Sources |
|---|---|
| Crypto | Binance (spot, futures and Binance.US), Bybit, OKX, Bitget, BingX, Hyperliquid, Coinbase, KuCoin, Gate, MEXC, HTX, Kraken, Bitfinex, Gemini, Crypto.com, Deribit, Upbit, Mercado Bitcoin, Foxbit, PancakeSwap, Uniswap |
| Stocks, indices, FX, ETFs, rates | Yahoo Finance |
| Dominance and market cap (BTC.D, TOTAL…) | CoinGecko |
| Prediction markets | Polymarket, Kalshi |
| Brazil | Central Bank of Brazil (SELIC, CDI, IPCA) |
| Sentiment | Fear & Greed Index (Alternative.me) |
| Calendar | US economic calendar (CPI, PCE, Fed, payrolls…) |

## Plans

| | Free | Pro | Trader |
|---|---|---|---|
| Price | free | US$ 7.99/month | US$ 17.99/month |
| Active price alerts | 50 | 100 | unlimited* |
| Active script alerts | 5 | 20 | unlimited* |
| Telegram, push and webhook | ✓ | ✓ | ✓ |
| Exchanges | balance and positions | send orders | send orders |
| DCA bots | — | 1 | 10 (+10 for US$ 10/month) |

**Try Trader free for 60 days**, with no card and no payment method required. The annual plan costs 10 months for 12.

<sub>* Fair use: up to 1,000 price alerts and 100 script alerts.</sub>

## Install

| Platform | How |
|---|---|
| Windows 10/11 | `TradingMiu-Setup-x.y.z.exe` on the [releases page](https://github.com/steify/tradingmiu/releases/latest). Updates itself. |
| Android 8+ | `TradingMiu-x.y.z-android.apk` on the same page. Sends a push when there is a new version. |
| macOS | `.dmg` on the releases page (universal, not yet signed by Apple). |
| Linux (64-bit) | `TradingMiu-x.y.z-linux.AppImage` (updates itself) or `.deb`, on the releases page. Ubuntu 24.04+, Debian 13+, Fedora. |
| iPhone/iPad | `.ipa` on the releases page (not yet signed, manual install only). |
| Browser | [tradingmiu.steify.com](https://tradingmiu.steify.com). Some features, such as trading, exist only in the installed apps. |

## Contributing

Found a problem or have an idea? Use **Report** inside the app (Problem, Suggestion or Message) or open an [issue](https://github.com/steify/tradingmiu/issues/new). How to build and test the code: [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md) (in Portuguese).

## Credits

- [TradingView Lightweight Charts™](https://github.com/tradingview/lightweight-charts) (Apache-2.0). Charts by TradingView.
- [CCXT](https://github.com/ccxt/ccxt) (MIT), exchange connectivity.
- [Phosphor Icons](https://phosphoricons.com) (MIT).
- Drawing tool geometry based on OpenCharts (MIT).
- Pine compiler: **Pineapple Compiler**, by Steify.

TradingMiu is not affiliated with TradingView, Inc. TradingView® and Pine Script® are registered trademarks of TradingView, Inc. Lightweight Charts™ is a trademark of TradingView, Inc. Nothing in the app is investment advice. Trading with leverage can lose more than your capital.

## License

[GNU AGPL-3.0](LICENSE). The Pineapple Compiler (`compiler/` folder) is also offered under a commercial license by Steify.

---

<p align="center">Made by <a href="https://github.com/fabianomiu">Miu</a> and <a href="https://steify.com">Steify</a>.</p>
