<p align="center">
  <img src="build/logo-readme.png" width="230" alt="TradingMiu">
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pl.md">Polski</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ru.md">Русский</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.th.md">ไทย</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <b>简体中文</b> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.sv.md">Svenska</a> · <a href="README.uk.md">Українська</a> · <a href="README.fil.md">Filipino</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.ur.md">اردو</a> · <a href="README.fa.md">فارسی</a></p>

<p align="center">
  同时查看多个图表、指标、Pine Script®、警报以及在交易所交易，<br>
  一个应用即可覆盖 <b>Windows、Android、macOS、Linux、iPhone/iPad 和浏览器</b>。
</p>

<p align="center">
  <a href="https://github.com/steify/tradingmiu/releases/latest"><b>下载最新版本</b></a> ·
  <a href="https://tradingmiu.steify.com">在浏览器中打开</a> ·
  <a href="CHANGELOG.md">更新内容</a> ·
  <a href="https://github.com/steify/tradingmiu/issues/new">报告问题</a>
</p>

![包含四个图表、指标和自选列表的网格](docs/img/zh-CN/charts.png)

## 亮点

- **屏幕上最多 16 个图表**，每个图表都有自己的品种、周期、指标和绘图，标签页和窗口会按你离开时的样子恢复。
- **内置 150 多个指标**，包括 TradingView® 经典指标、图表形态和成交量分布。
- **应用内置 Pine Script® v6**，带编辑器、控制台、版本历史和策略测试器，运行于 Pineapple Compiler。
- 价格、绘图和脚本**警报**，支持应用内通知、Telegram、手机推送和 Webhook。登录账户后，即使关闭应用也会在云端继续运行。
- **在应用内交易**，支持 100 多家加密货币交易所（通过 CCXT），并提供 **DCA 机器人**。你的密钥只以加密形式保存在你的设备上。
- 在你的设备之间**同步**自选列表、布局、绘图、指标和警报。账户是可选的：没有账户时，一切都保存在设备上。
- **27 种语言**，包括中文、英语、葡萄牙语、西班牙语、德语、法语、日语、阿拉伯语和希伯来语（从右到左）。支持鼠标、键盘和触控。
- 用于视频和直播的**直播模式**：隐藏你的姓名、头像、邮箱、账户、余额和持仓金额。
- **AI 智能体（MCP）**：Claude 等助手可以读取 TradingMiu 的行情、K 线、图表和警报，并创建警报。它们从不下单，也看不到交易所密钥。

## 图表和列表

- 1 到 16 个图表的网格，拖动即可互换位置，并在图表之间同步品种、周期、十字光标和绘图。
- 自选列表支持分组、旗标、昵称，以及实时价格和涨跌幅。
- TradingView® 风格的绘图工具：线条、通道、回归、斐波那契、叉子线、形状、画笔、箭头、文字、多/空头仓位、测量尺和磁铁。
- 自定义周期（从秒到月）、对数和百分比坐标、时区、图表快照。
- **快速搜索（Ctrl+K）**：在一处查找商品、指标、绘图工具、设置和面板。

## 指标、形态和成交量分布

![指标、度量和策略窗口](docs/img/zh-CN/indicators.png)

**应用内置 150 多个指标**，包括 TradingView® 经典指标。指标窗口将其分为**指标、策略、分布和形态**，支持收藏和搜索。每个指标都有输入和样式标签页，并可将设置保存为默认值。

![在 BTC 4 小时图上识别出的图表形态](docs/img/zh-CN/patterns.png)

**形态**类别包含楔形、旗形、三角旗、头肩形、三角形和矩形、双重/三重顶底以及杯柄形态，目标位和失效位会画在图表上。

## Pine Script® 和策略测试器

![带有策略和策略测试器的 Pine 编辑器](docs/img/zh-CN/pine.png)

- 编辑器具有 TradingView® 风格的语法配色、快捷键、跳转到行，以及并排对比的版本历史。
- **Pineapple Compiler** 在你自己的设备上运行 Pine Script® v6：`request.security`、绘图（`line`、`label`、`box`、`polyline`、`table`）、`log.*` 和策略。
- 策略测试器提供统计数据、资金曲线、交易列表和 CSV 导出。
- 脚本和观点社区：发布、关注作者、收藏，并在你的图表上使用。

## 警报

![创建带应用内通知、Telegram 和 Webhook 的警报](docs/img/zh-CN/alerts.png)

- 基于价格、绘图（线条、通道…）或脚本的 `alert()` / `alertcondition()` 的警报。
- 应用内通知、声音、Telegram（@TradingMiuBot）、Android 推送和带消息模板的 Webhook。
- 在云端（需账户）：关闭应用后仍会运行。可按时间段和星期几暂停。
- 已触发警报的记录，可将完整历史导出为 CSV。
- 18 种警报声音，其中 10 种为 TradingMiu 原创。

## 交易和机器人

![交易所账户](docs/img/zh-CN/accounts.png)

- 连接 Binance、Bybit、OKX、Bitget、BingX、Hyperliquid 等 100 多家交易所，支持真实账户或测试账户。
- 市价、限价和条件单，止盈和止损，持仓和挂单会显示在图表上。
- 参照 3Commas 的 **DCA 机器人**：补仓单、止盈、止损和重启。
- API 密钥**只以加密形式保存在你的设备上**。TradingMiu 服务器永远不会收到它们。请始终创建**没有提现权限**的密钥。
- 要把账户转移到你的另一台设备，一台设备显示代码，另一台输入代码。密钥以端到端加密方式传输。

## AI 智能体（MCP）

![带云端 MCP 令牌的 AI 智能体设置](docs/img/zh-CN/mcp.png)

- 在 **设置 › 通用 › AI 智能体（MCP）** 中连接 Claude（Desktop 或 Code）及其他 MCP 客户端。
- **在电脑上**（Windows、macOS 和 Linux）：127.0.0.1 上的本地 MCP 服务器可访问行情、K 线、打开的图表、指标、绘图、Pine 脚本和警报。智能体还可以在图表上绘图、整理列表并获取图表图像（不含交易所的持仓和订单）。
- **云端**：个人令牌可访问账户的自选列表、套餐和云端提醒，以及行情、K 线、带技术评级的指标和整个列表的技术扫描，即使应用已关闭。可随时撤销。
- 没有任何工具会下单，也没有任何工具能读取交易所密钥。

## Android

<p align="center"><img src="docs/img/zh-CN/android.png" width="520" alt="Android 上的 TradingMiu：列表和图表"></p>

- 手机专用布局，平板和 Samsung DeX 上使用桌面布局。
- 警报和应用更新的推送通知。
- **Android Auto：**在车载屏幕上查看你的行情列表。

## 数据来源

| 市场 | 来源 |
|---|---|
| 加密货币 | Binance（现货、期货和 Binance.US）、Bybit、OKX、Bitget、BingX、Hyperliquid、Coinbase、KuCoin、Gate、MEXC、HTX、Kraken、Bitfinex、Gemini、Crypto.com、Deribit、Upbit、Mercado Bitcoin、Foxbit、PancakeSwap、Uniswap |
| 股票、指数、外汇、ETF、利率 | Yahoo Finance |
| 市值占比和总市值（BTC.D、TOTAL…） | CoinGecko |
| 预测市场 | Polymarket, Kalshi |
| 巴西 | 巴西中央银行（SELIC、CDI、IPCA） |
| 市场情绪 | 恐惧与贪婪指数（Alternative.me） |
| 日历 | 美国经济日历（CPI、PCE、美联储、就业数据…） |

## 套餐

| | Free | Pro | Trader |
|---|---|---|---|
| 价格 | 免费 | US$ 7.99/月 | US$ 17.99/月 |
| 启用的价格警报 | 50 | 100 | 无限制* |
| 启用的脚本警报 | 5 | 20 | 无限制* |
| Telegram、推送和 Webhook | ✓ | ✓ | ✓ |
| 交易所 | 余额和持仓 | 下单 | 下单 |
| DCA 机器人 | — | 1 | 10（每增加 10 个 US$ 10/月） |

**免费试用 Trader 60 天**，无需绑定银行卡或任何支付方式。年付套餐只需 10 个月的价格即可使用 12 个月。

<sub>* 合理使用：最多 1,000 个价格警报和 100 个脚本警报。</sub>

## 安装

| 平台 | 方式 |
|---|---|
| Windows 10/11 | [发布页面](https://github.com/steify/tradingmiu/releases/latest)中的 `TradingMiu-Setup-x.y.z.exe`。会自动更新。 |
| Android 8+ | 同一页面中的 `TradingMiu-x.y.z-android.apk`。有新版本时会推送通知。 |
| macOS | 发布页面中的 `.dmg`（通用版本，尚未获得 Apple 签名）。 |
| Linux（64 位） | 发布页中的 `TradingMiu-x.y.z-linux.AppImage`（可在应用内更新）或 `.deb`。Ubuntu 24.04+、Debian 13+、Fedora。 |
| iPhone/iPad | 发布页面中的 `.ipa`（尚未签名，仅支持手动安装）。 |
| 浏览器 | [tradingmiu.steify.com](https://tradingmiu.steify.com)。部分功能（如交易）仅在已安装的应用中提供。 |

## 参与贡献

发现问题或有想法？在应用内使用**报告**（问题、建议或消息），或提交 [issue](https://github.com/steify/tradingmiu/issues/new)。如何构建和测试代码：[docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md)（葡萄牙语）。

## 致谢

- [TradingView Lightweight Charts™](https://github.com/tradingview/lightweight-charts) (Apache-2.0). 图表由 TradingView 提供。
- [CCXT](https://github.com/ccxt/ccxt) (MIT), 连接交易所。
- [Phosphor Icons](https://phosphoricons.com) (MIT).
- 绘图工具的几何计算基于 OpenCharts（MIT）。
- Pine 编译器：Steify 出品的 **Pineapple Compiler**。

TradingMiu 与 TradingView, Inc. 无关联。TradingView® 和 Pine Script® 是 TradingView, Inc. 的注册商标。Lightweight Charts™ 是 TradingView, Inc. 的商标。应用中的任何内容均不构成投资建议。杠杆交易可能导致超过本金的损失。

## 许可证

[GNU AGPL-3.0](LICENSE)。Pineapple Compiler（`compiler/` 文件夹）也可从 Steify 获得商业许可。

---

<p align="center">由 <a href="https://github.com/fabianomiu">Miu</a> 和 <a href="https://steify.com">Steify</a> 制作。</p>
