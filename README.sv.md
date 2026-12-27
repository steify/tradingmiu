<p align="center">
  <img src="build/logo-readme.png" width="230" alt="TradingMiu">
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pl.md">Polski</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ru.md">Русский</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.th.md">ไทย</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.nl.md">Nederlands</a> · <b>Svenska</b> · <a href="README.uk.md">Українська</a> · <a href="README.fil.md">Filipino</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.ur.md">اردو</a> · <a href="README.fa.md">فارسی</a></p>

<p align="center">
  Många diagram samtidigt, indikatorer, Pine Script®, larm och handel på börser,<br>
  i en app för <b>Windows, Android, macOS, Linux, iPhone/iPad och webbläsaren</b>.
</p>

<p align="center">
  <a href="https://github.com/steify/tradingmiu/releases/latest"><b>Ladda ner senaste versionen</b></a> ·
  <a href="https://tradingmiu.steify.com">Öppna i webbläsaren</a> ·
  <a href="CHANGELOG.md">Nyheter</a> ·
  <a href="https://github.com/steify/tradingmiu/issues/new">Rapportera ett problem</a>
</p>

![Rutnät med fyra diagram, indikatorer och en bevakningslista](docs/img/sv/charts.png)

## Höjdpunkter

- **Upp till 16 diagram på skärmen**, vart och ett med egen symbol, tidsram, indikatorer och ritningar, i flikar och fönster som kommer tillbaka som du lämnade dem.
- **Fler än 150 inbyggda indikatorer**, bland annat TradingView®-klassikerna, diagrammönster och volymprofiler.
- **Pine Script® v6 i appen**, med editor, konsol, versionshistorik och strategitestare, på Pineapple Compiler.
- **Larm** på pris, ritningar och skript, med aviseringar i appen, Telegram, mobil push och webhooks. Med ett konto fortsätter de i molnet medan appen är stängd.
- **Handla från appen** på fler än 100 kryptobörser (via CCXT), plus **DCA-bottar**. Dina nycklar stannar krypterade och bara på din enhet.
- **Synkronisering** av bevakningslistor, layouter, ritningar, indikatorer och larm mellan dina enheter. Ett konto är valfritt: utan konto stannar allt på enheten.
- **27 språk**, bland annat svenska, engelska, portugisiska, spanska, tyska, franska, japanska, kinesiska, arabiska, hebreiska, urdu och persiska (höger till vänster). Fungerar med mus, tangentbord och pekskärm.
- **Streamingläge** för videor och livesändningar: döljer ditt namn, foto, e-post, konton, saldon och positionsvärden.
- **AI-agenter (MCP)**: assistenter som Claude kan läsa kurser, ljus, diagram och larm från TradingMiu och skapa larm. De skickar aldrig order och ser aldrig börsnycklar.

## Diagram och bevakningslistor

- Rutnät med 1 till 16 diagram, dra för att byta plats, och synka symbol, tidsram, hårkors och ritningar mellan dem.
- Bevakningslista med sektioner, flaggor, smeknamn samt pris och förändring i realtid.
- Ritverktyg i TradingView®-stil: linjer, kanaler, regression, Fibonacci, pitchforks, former, penslar, pilar, text, long/short-positioner, linjal och magnet.
- Anpassade tidsramar (från sekunder till månader), logaritmisk och procentuell skala, tidszoner, diagrambilder.
- **Snabbsökning (Ctrl+K)**: symboler, indikatorer, ritverktyg, inställningar och paneler på ett ställe.

## Indikatorer, mönster och volymprofiler

![Fönster med indikatorer, mått och strategier](docs/img/sv/indicators.png)

**Fler än 150 indikatorer är inbyggda i appen**, bland annat TradingView®-klassikerna. Indikatorfönstret delar in dem i **Indikatorer, Strategier, Profiler och Mönster**, med favoriter och sökning. Varje indikator har flikarna Indata och Stil, och du kan spara inställningar som standard.

![Diagrammönster upptäckta på BTC 4h](docs/img/sv/patterns.png)

Kategorin **Mönster** har kilar, flaggor, vimplar, huvud och axlar, trianglar och rektanglar, dubbla/tredubbla toppar och bottnar samt kopp och handtag, med mål och ogiltighet ritade på diagrammet.

## Pine Script® och strategitestaren

![Pine-editor med en strategi och strategitestaren](docs/img/sv/pine.png)

- Editor med syntaxfärger i TradingView®-stil, kortkommandon, gå till rad och versionshistorik med jämförelse sida vid sida.
- **Pineapple Compiler** kör Pine Script® v6 på din egen enhet: `request.security`, ritningar (`line`, `label`, `box`, `polyline`, `table`), `log.*` och strategier.
- Strategitestare med statistik, kapitalkurva, lista över affärer och CSV-export.
- En community för skript och idéer: publicera, följ författare, favoritmarkera och använd dem på ditt diagram.

## Larm

![Skapa ett larm med avisering i appen, Telegram och webhook](docs/img/sv/alerts.png)

- Larm på pris, på en ritning (linje, kanal…) eller på ett skripts `alert()` / `alertcondition()`.
- Avisering i appen, ljud, Telegram (@TradingMiuBot), Android-push och webhooks med meddelandemall.
- I molnet, med ett konto: de fortsätter medan appen är stängd. Du kan pausa dem efter tid och veckodag.
- Logg över utlösta larm, med export av hela historiken till CSV.
- 18 larmljud, varav 10 skapade för TradingMiu.

## Handel och bottar

![Börskonton](docs/img/sv/accounts.png)

- Anslut Binance, Bybit, OKX, Bitget, BingX, Hyperliquid och fler än 100 andra börser, med riktiga konton eller testkonton.
- Market-, limit- och villkorade order, take profit och stop loss, med positioner och öppna order ritade på diagrammet.
- **DCA-bottar** efter modell av 3Commas: säkerhetsorder, take profit, stop loss och omstart.
- API-nycklar stannar **krypterade och bara på din enhet**. TradingMius server tar aldrig emot dem. Skapa alltid nycklar **utan uttagsbehörighet**.
- För att flytta dina konton till en annan av dina enheter visar den ena enheten en kod och den andra skriver in den. Nycklarna färdas krypterade hela vägen.

## AI-agenter (MCP)

![Inställningar för AI-agenter med molnets MCP-token](docs/img/sv/mcp.png)

- Anslut Claude (Desktop eller Code) och andra MCP-klienter under **Inställningar › Allmänt › AI-agenter (MCP)**.
- **På datorn** (Windows, macOS och Linux): en lokal MCP-server på 127.0.0.1 ger åtkomst till kurser, ljus, öppna diagram, indikatorer, ritningar, Pine-skript och larm. Agenter kan också rita i diagrammet, ordna listor och få en bild av diagrammet, utan positioner eller order från börsen.
- **I molnet**: en personlig token ger åtkomst till kontots bevakningslistor, abonnemang och molnlarm, plus kurser, ljus, indikatorer med tekniskt betyg och en teknisk genomsökning av en hel lista — även när appen är stängd. Du kan återkalla den när som helst.
- Inget verktyg skickar order, och inget kan läsa börsnycklar.

## Android

<p align="center"><img src="docs/img/sv/android.png" width="520" alt="TradingMiu på Android: bevakningslista och diagram"></p>

- En egen telefonlayout, och datorlayouten på surfplattor och Samsung DeX.
- Push-aviseringar för larm och appuppdateringar.
- **Android Auto:** din kurslista på bilens skärm.

## Datakällor

| Marknad | Källor |
|---|---|
| Krypto | Binance (spot, terminer och Binance.US), Bybit, OKX, Bitget, BingX, Hyperliquid, Coinbase, KuCoin, Gate, MEXC, HTX, Kraken, Bitfinex, Gemini, Crypto.com, Deribit, Upbit, Mercado Bitcoin, Foxbit, PancakeSwap, Uniswap |
| Aktier, index, valuta, ETF:er, räntor | Yahoo Finance |
| Dominans och börsvärde (BTC.D, TOTAL…) | CoinGecko |
| Prognosmarknader | Polymarket, Kalshi |
| Brasilien | Brasiliens centralbank (SELIC, CDI, IPCA) |
| Sentiment | Fear & Greed Index (Alternative.me) |
| Kalender | USA:s ekonomiska kalender (KPI, PCE, Fed, sysselsättning…) |

## Abonnemang

| | Free | Pro | Trader |
|---|---|---|---|
| Pris | gratis | US$ 7,99/månad | US$ 17,99/månad |
| Aktiva prislarm | 50 | 100 | obegränsat* |
| Aktiva skriptlarm | 5 | 20 | obegränsat* |
| Telegram, push och webhook | ✓ | ✓ | ✓ |
| Börser | saldo och positioner | skicka order | skicka order |
| DCA-bottar | — | 1 | 10 (+10 för US$ 10/månad) |

**Prova Trader gratis i 60 dagar**, utan kort och utan betalningsmetod. Årsabonnemanget kostar 10 månader för 12.

<sub>* Skälig användning: upp till 1 000 prislarm och 100 skriptlarm.</sub>

## Installera

| Plattform | Hur |
|---|---|
| Windows 10/11 | `TradingMiu-Setup-x.y.z.exe` på [releasesidan](https://github.com/steify/tradingmiu/releases/latest). Uppdaterar sig själv. |
| Android 8+ | `TradingMiu-x.y.z-android.apk` på samma sida. Skickar en push när det finns en ny version. |
| macOS | `.dmg` på releasesidan (universell, ännu inte signerad av Apple). |
| Linux (64-bitars) | `TradingMiu-x.y.z-linux.AppImage` (uppdateras från appen) eller `.deb` på versionssidan. Ubuntu 24.04+, Debian 13+, Fedora. |
| iPhone/iPad | `.ipa` på releasesidan (ännu inte signerad, endast manuell installation). |
| Webbläsare | [tradingmiu.steify.com](https://tradingmiu.steify.com). Vissa funktioner, som handel, finns bara i de installerade apparna. |

## Bidra

Hittat ett problem eller har en idé? Använd **Rapportera** i appen (Problem, Förslag eller Meddelande) eller öppna en [issue](https://github.com/steify/tradingmiu/issues/new). Så bygger och testar du koden: [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md) (på portugisiska).

## Tack till

- [TradingView Lightweight Charts™](https://github.com/tradingview/lightweight-charts) (Apache-2.0). Diagram av TradingView.
- [CCXT](https://github.com/ccxt/ccxt) (MIT), anslutning till börser.
- [Phosphor Icons](https://phosphoricons.com) (MIT).
- Ritverktygens geometri bygger på OpenCharts (MIT).
- Pine-kompilator: **Pineapple Compiler**, av Steify.

TradingMiu är inte knutet till TradingView, Inc. TradingView® och Pine Script® är registrerade varumärken som tillhör TradingView, Inc. Lightweight Charts™ är ett varumärke som tillhör TradingView, Inc. Inget i appen är investeringsrådgivning. Handel med hävstång kan förlora mer än ditt kapital.

## Licens

[GNU AGPL-3.0](LICENSE). Pineapple Compiler (mappen `compiler/`) finns även med kommersiell licens från Steify.

---

<p align="center">Gjord av <a href="https://github.com/fabianomiu">Miu</a> och <a href="https://steify.com">Steify</a>.</p>
