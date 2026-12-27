<p align="center">
  <img src="build/logo-readme.png" width="230" alt="TradingMiu">
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pl.md">Polski</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ru.md">Русский</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.th.md">ไทย</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a> · <b>繁體中文</b> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.sv.md">Svenska</a> · <a href="README.uk.md">Українська</a> · <a href="README.fil.md">Filipino</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.ur.md">اردو</a> · <a href="README.fa.md">فارسی</a></p>

<p align="center">
  同時查看多個圖表、指標、Pine Script®、快訊以及在交易所交易，<br>
  一個應用程式即可涵蓋 <b>Windows、Android、macOS、Linux、iPhone/iPad 和瀏覽器</b>。
</p>

<p align="center">
  <a href="https://github.com/steify/tradingmiu/releases/latest"><b>下載最新版本</b></a> ·
  <a href="https://tradingmiu.steify.com">在瀏覽器中開啟</a> ·
  <a href="CHANGELOG.md">更新內容</a> ·
  <a href="https://github.com/steify/tradingmiu/issues/new">回報問題</a>
</p>

![包含四個圖表、指標和自選清單的格狀版面](docs/img/zh-TW/charts.png)

## 重點功能

- **畫面上最多 16 個圖表**，每個圖表都有自己的商品、週期、指標和繪圖，分頁和視窗會依你離開時的樣子還原。
- **內建 150 多個指標**，包括 TradingView® 經典指標、圖表型態和成交量分佈。
- **應用程式內建 Pine Script® v6**，具備編輯器、主控台、版本記錄和策略測試器，執行於 Pineapple Compiler。
- 價格、繪圖和腳本**快訊**，支援應用程式內通知、Telegram、手機推播和 Webhook。登入帳號後，即使關閉應用程式也會在雲端持續運作。
- **在應用程式內交易**，支援 100 多家加密貨幣交易所（透過 CCXT），並提供 **DCA 機器人**。你的金鑰只以加密形式儲存在你的裝置上。
- 在你的裝置之間**同步**自選清單、版面、繪圖、指標和快訊。帳號為選用：沒有帳號時，一切都保留在裝置上。
- **27 種語言**，包括中文、英文、葡萄牙文、西班牙文、德文、法文、日文、阿拉伯文和希伯來文（由右至左）。支援滑鼠、鍵盤和觸控。
- 用於影片和直播的**直播模式**：隱藏你的姓名、頭像、電子郵件、帳戶、餘額和部位金額。
- **AI 代理（MCP）**：Claude 等助理可讀取 TradingMiu 的報價、K 線、圖表和警示，並建立警示。它們從不下單，也看不到交易所金鑰。

## 圖表和清單

- 1 到 16 個圖表的格狀版面，拖曳即可互換位置，並在圖表之間同步商品、週期、十字游標和繪圖。
- 自選清單支援分組、旗標、暱稱，以及即時價格和漲跌幅。
- TradingView® 風格的繪圖工具：線條、通道、迴歸、費波那契、叉線、形狀、畫筆、箭頭、文字、多/空部位、量尺和磁鐵。
- 自訂週期（從秒到月）、對數和百分比座標、時區、圖表快照。
- **快速搜尋（Ctrl+K）**：在同一處尋找商品、指標、繪圖工具、設定和面板。

## 指標、型態和成交量分佈

![指標、度量和策略視窗](docs/img/zh-TW/indicators.png)

**應用程式內建 150 多個指標**，包括 TradingView® 經典指標。指標視窗將其分為**指標、策略、分佈和型態**，支援收藏和搜尋。每個指標都有輸入和樣式分頁，並可將設定儲存為預設值。

![在 BTC 4 小時圖上偵測到的圖表型態](docs/img/zh-TW/patterns.png)

**型態**類別包含楔形、旗形、三角旗、頭肩型、三角形和矩形、雙重/三重頂底以及杯柄型態，目標價和失效位會畫在圖表上。

## Pine Script® 和策略測試器

![開啟策略和策略測試器的 Pine 編輯器](docs/img/zh-TW/pine.png)

- 編輯器具備 TradingView® 風格的語法配色、快捷鍵、跳至指定行，以及並排比較的版本記錄。
- **Pineapple Compiler** 在你自己的裝置上執行 Pine Script® v6：`request.security`、繪圖（`line`、`label`、`box`、`polyline`、`table`）、`log.*` 和策略。
- 策略測試器提供統計數據、資金曲線、交易清單和 CSV 匯出。
- 腳本和觀點社群：發佈、追蹤作者、收藏，並在你的圖表上使用。

## 快訊

![建立含應用程式內通知、Telegram 和 Webhook 的快訊](docs/img/zh-TW/alerts.png)

- 依價格、繪圖（線條、通道…）或腳本的 `alert()` / `alertcondition()` 觸發的快訊。
- 應用程式內通知、音效、Telegram（@TradingMiuBot）、Android 推播和含訊息範本的 Webhook。
- 在雲端（需帳號）：關閉應用程式後仍會運作。可依時段和星期暫停。
- 已觸發警報的紀錄，可將完整歷史匯出為 CSV。
- 18 種警報音效，其中 10 種為 TradingMiu 原創。

## 交易和機器人

![交易所帳戶](docs/img/zh-TW/accounts.png)

- 連結 Binance、Bybit、OKX、Bitget、BingX、Hyperliquid 等 100 多家交易所，支援真實帳戶或測試帳戶。
- 市價、限價和條件單，停利和停損，部位和掛單會顯示在圖表上。
- 參照 3Commas 的 **DCA 機器人**：攤平單、停利、停損和重新啟動。
- API 金鑰**只以加密形式儲存在你的裝置上**。TradingMiu 伺服器永遠不會收到它們。請務必建立**沒有提領權限**的金鑰。
- 若要把帳戶轉移到你的另一台裝置，一台裝置顯示代碼，另一台輸入代碼。金鑰以端對端加密方式傳輸。

## AI 代理（MCP）

![含雲端 MCP 權杖的 AI 代理設定](docs/img/zh-TW/mcp.png)

- 在 **設定 › 一般 › AI 代理（MCP）** 中連結 Claude（Desktop 或 Code）及其他 MCP 用戶端。
- **在電腦上**（Windows、macOS 和 Linux）：127.0.0.1 上的本機 MCP 伺服器可存取報價、K 線、開啟的圖表、指標、繪圖、Pine 腳本和警示。代理也可以在圖表上繪圖、整理清單並取得圖表影像（不含交易所的部位和訂單）。
- **雲端**：個人權杖可存取帳號的觀察清單、方案與雲端警示，以及報價、K 線、含技術評級的指標與整份清單的技術掃描，即使 App 已關閉。可隨時撤銷。
- 沒有任何工具會下單，也沒有任何工具能讀取交易所金鑰。

## Android

<p align="center"><img src="docs/img/zh-TW/android.png" width="520" alt="Android 上的 TradingMiu：清單和圖表"></p>

- 手機專用版面，平板和 Samsung DeX 上使用桌面版面。
- 快訊和應用程式更新的推播通知。
- **Android Auto：**在車載螢幕上查看你的報價清單。

## 資料來源

| 市場 | 來源 |
|---|---|
| 加密貨幣 | Binance（現貨、期貨和 Binance.US）、Bybit、OKX、Bitget、BingX、Hyperliquid、Coinbase、KuCoin、Gate、MEXC、HTX、Kraken、Bitfinex、Gemini、Crypto.com、Deribit、Upbit、Mercado Bitcoin、Foxbit、PancakeSwap、Uniswap |
| 股票、指數、外匯、ETF、利率 | Yahoo Finance |
| 市佔率和總市值（BTC.D、TOTAL…） | CoinGecko |
| 預測市場 | Polymarket, Kalshi |
| 巴西 | 巴西中央銀行（SELIC、CDI、IPCA） |
| 市場情緒 | 恐懼與貪婪指數（Alternative.me） |
| 行事曆 | 美國經濟行事曆（CPI、PCE、聯準會、就業數據…） |

## 方案

| | Free | Pro | Trader |
|---|---|---|---|
| 價格 | 免費 | US$ 7.99/月 | US$ 17.99/月 |
| 啟用中的價格快訊 | 50 | 100 | 無限制* |
| 啟用中的腳本快訊 | 5 | 20 | 無限制* |
| Telegram、推播和 Webhook | ✓ | ✓ | ✓ |
| 交易所 | 餘額和部位 | 下單 | 下單 |
| DCA 機器人 | — | 1 | 10（每增加 10 個 US$ 10/月） |

**免費試用 Trader 60 天**，不需信用卡或任何付款方式。年繳方案只需 10 個月的價格即可使用 12 個月。

<sub>* 合理使用：最多 1,000 個價格快訊和 100 個腳本快訊。</sub>

## 安裝

| 平台 | 方式 |
|---|---|
| Windows 10/11 | [發佈頁面](https://github.com/steify/tradingmiu/releases/latest)中的 `TradingMiu-Setup-x.y.z.exe`。會自動更新。 |
| Android 8+ | 同一頁面中的 `TradingMiu-x.y.z-android.apk`。有新版本時會推播通知。 |
| macOS | 發佈頁面中的 `.dmg`（通用版本，尚未取得 Apple 簽署）。 |
| Linux（64 位元） | 發行頁面中的 `TradingMiu-x.y.z-linux.AppImage`（可在應用程式內更新）或 `.deb`。Ubuntu 24.04+、Debian 13+、Fedora。 |
| iPhone/iPad | 發佈頁面中的 `.ipa`（尚未簽署，僅支援手動安裝）。 |
| 瀏覽器 | [tradingmiu.steify.com](https://tradingmiu.steify.com)。部分功能（例如交易）僅在已安裝的應用程式中提供。 |

## 參與貢獻

發現問題或有想法？在應用程式內使用**回報**（問題、建議或訊息），或提交 [issue](https://github.com/steify/tradingmiu/issues/new)。如何建置和測試程式碼：[docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md)（葡萄牙文）。

## 致謝

- [TradingView Lightweight Charts™](https://github.com/tradingview/lightweight-charts) (Apache-2.0). 圖表由 TradingView 提供。
- [CCXT](https://github.com/ccxt/ccxt) (MIT), 連接交易所。
- [Phosphor Icons](https://phosphoricons.com) (MIT).
- 繪圖工具的幾何計算以 OpenCharts（MIT）為基礎。
- Pine 編譯器：Steify 出品的 **Pineapple Compiler**。

TradingMiu 與 TradingView, Inc. 並無關聯。TradingView® 和 Pine Script® 是 TradingView, Inc. 的註冊商標。Lightweight Charts™ 是 TradingView, Inc. 的商標。應用程式中的任何內容均不構成投資建議。槓桿交易可能造成超過本金的損失。

## 授權

[GNU AGPL-3.0](LICENSE)。Pineapple Compiler（`compiler/` 資料夾）也可向 Steify 取得商業授權。

---

<p align="center">由 <a href="https://github.com/fabianomiu">Miu</a> 和 <a href="https://steify.com">Steify</a> 製作。</p>
