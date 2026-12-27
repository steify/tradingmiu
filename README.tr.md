<p align="center">
  <img src="build/logo-readme.png" width="230" alt="TradingMiu">
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pl.md">Polski</a> · <b>Türkçe</b> · <a href="README.ru.md">Русский</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.th.md">ไทย</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.sv.md">Svenska</a> · <a href="README.uk.md">Українська</a> · <a href="README.fil.md">Filipino</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.ur.md">اردو</a> · <a href="README.fa.md">فارسی</a></p>

<p align="center">
  Aynı anda birçok grafik, göstergeler, Pine Script®, alarmlar ve borsalarda işlem,<br>
  <b>Windows, Android, macOS, Linux, iPhone/iPad ve tarayıcı</b> için tek bir uygulamada.
</p>

<p align="center">
  <a href="https://github.com/steify/tradingmiu/releases/latest"><b>Son sürümü indir</b></a> ·
  <a href="https://tradingmiu.steify.com">Tarayıcıda aç</a> ·
  <a href="CHANGELOG.md">Yenilikler</a> ·
  <a href="https://github.com/steify/tradingmiu/issues/new">Sorun bildir</a>
</p>

![Dört grafik, göstergeler ve izleme listesi içeren ızgara](docs/img/tr/charts.png)

## Öne çıkanlar

- **Ekranda 16 grafiğe kadar**, her biri kendi sembolü, zaman dilimi, göstergeleri ve çizimleriyle; sekmeler ve pencereler bıraktığınız gibi geri gelir.
- **150'den fazla yerleşik gösterge**, TradingView® klasikleri, grafik formasyonları ve hacim profilleri dahil.
- **Uygulamanın içinde Pine Script® v6**: editör, konsol, sürüm geçmişi ve strateji test aracı, Pineapple Compiler ile.
- Fiyat, çizim ve script **alarmları**; uygulama içi bildirim, Telegram, mobil push ve webhook ile. Hesapla, uygulama kapalıyken de bulutta çalışmaya devam eder.
- **Uygulamadan işlem yapın**: 100'den fazla kripto borsasında (CCXT ile), ayrıca **DCA botları**. Anahtarlarınız yalnızca cihazınızda şifreli kalır.
- Listelerin, düzenlerin, çizimlerin, göstergelerin ve alarmların cihazlarınız arasında **senkronizasyonu**. Hesap isteğe bağlıdır: hesap olmadan her şey cihazda kalır.
- Türkçe, İngilizce, Portekizce, İspanyolca, Almanca, Fransızca, Japonca, Çince, Arapça ve İbranice (sağdan sola) dahil **27 dil**. Fare, klavye ve dokunmatik ekranla çalışır.
- Video ve canlı yayın için **yayın modu**: adınızı, fotoğrafınızı, e-postanızı, hesaplarınızı, bakiyelerinizi ve pozisyon değerlerinizi gizler.
- **Yapay zekâ ajanları (MCP)**: Claude gibi asistanlar TradingMiu'daki fiyatları, mumları, grafikleri ve alarmları okur ve alarm oluşturur. Asla emir göndermez ve borsa anahtarlarını görmez.

## Grafikler ve listeler

- 1'den 16'ya kadar grafik ızgaraları, yer değiştirmek için sürükleyin; sembol, zaman dilimi, artı imleci ve çizimleri aralarında senkronize edin.
- Bölümler, bayraklar, takma adlar ve gerçek zamanlı fiyat ve değişim içeren izleme listesi.
- TradingView® tarzı çizim araçları: çizgiler, kanallar, regresyon, Fibonacci, dirgenler, şekiller, fırçalar, oklar, metin, long/short pozisyonlar, cetvel ve mıknatıs.
- Özel zaman dilimleri (saniyeden aya), logaritmik ve yüzde ölçekler, saat dilimleri, grafik görüntüleri.
- **Hızlı arama (Ctrl+K)**: semboller, göstergeler, çizim araçları, ayarlar ve paneller tek yerde.

## Göstergeler, formasyonlar ve hacim profilleri

![Göstergeler, metrikler ve stratejiler penceresi](docs/img/tr/indicators.png)

**Uygulamada 150'den fazla gösterge hazır gelir**, TradingView® klasikleri dahil. Gösterge penceresi bunları **Göstergeler, Stratejiler, Profiller ve Formasyonlar** olarak ayırır; favoriler ve arama vardır. Her göstergenin Girdiler ve Stil sekmeleri vardır ve ayarları varsayılan olarak kaydedebilirsiniz.

![BTC 4s üzerinde tespit edilen grafik formasyonları](docs/img/tr/patterns.png)

**Formasyonlar** kategorisinde takozlar, bayraklar, flamalar, omuz-baş-omuz, üçgenler ve dikdörtgenler, ikili/üçlü tepe ve dipler ile fincan-kulp bulunur; hedef ve geçersizlik seviyesi grafikte çizilir.

## Pine Script® ve strateji test aracı

![Bir strateji ve strateji test aracı ile Pine editörü](docs/img/tr/pine.png)

- TradingView® tarzı sözdizimi renkleri, kısayollar, satıra git ve yan yana karşılaştırmalı sürüm geçmişi olan editör.
- **Pineapple Compiler** Pine Script® v6'yı kendi cihazınızda çalıştırır: `request.security`, çizimler (`line`, `label`, `box`, `polyline`, `table`), `log.*` ve stratejiler.
- İstatistikler, sermaye eğrisi, işlem listesi ve CSV dışa aktarma ile strateji test aracı.
- Script ve fikir topluluğu: yayınlayın, yazarları takip edin, favorilere ekleyin ve grafiğinizde kullanın.

## Alarmlar

![Uygulama içi bildirim, Telegram ve webhook ile alarm oluşturma](docs/img/tr/alerts.png)

- Fiyat, çizim (çizgi, kanal…) veya bir scriptin `alert()` / `alertcondition()` çağrısı için alarmlar.
- Uygulama içi bildirim, ses, Telegram (@TradingMiuBot), Android push ve mesaj şablonlu webhook.
- Bulutta, hesapla: uygulama kapalıyken de çalışmaya devam eder. Saate ve haftanın gününe göre duraklatabilirsiniz.
- Tetiklenen alarmların kaydı ve tüm geçmişin CSV olarak dışa aktarımı.
- 18 alarm sesi; 10 tanesi TradingMiu için hazırlandı.

## İşlem ve botlar

![Borsa hesapları](docs/img/tr/accounts.png)

- Binance, Bybit, OKX, Bitget, BingX, Hyperliquid ve 100'den fazla borsayı gerçek veya test hesabıyla bağlayın.
- Piyasa, limit ve koşullu emirler, kâr al ve zarar durdur; pozisyonlar ve açık emirler grafikte çizilir.
- 3Commas modelinde **DCA botları**: ortalama emirleri, kâr al, zarar durdur ve yeniden başlatma.
- API anahtarları **yalnızca cihazınızda şifreli** kalır. TradingMiu sunucusu bunları asla almaz. Anahtarları her zaman **para çekme izni olmadan** oluşturun.
- Hesaplarınızı başka bir cihazınıza taşımak için bir cihaz kod gösterir, diğeri onu girer. Anahtarlar uçtan uca şifreli aktarılır.

## Yapay zekâ ajanları (MCP)

![Bulut MCP belirteciyle yapay zekâ ajanı ayarları](docs/img/tr/mcp.png)

- Claude'u (Desktop veya Code) ve diğer MCP istemcilerini **Ayarlar › Genel › Yapay zekâ ajanları (MCP)** bölümünden bağlayın.
- **Bilgisayarda** (Windows, macOS ve Linux): 127.0.0.1 üzerindeki yerel MCP sunucusu fiyatlara, mumlara, açık grafiklere, göstergelere, çizimlere, Pine betiklerine ve alarmlara erişim sağlar. Ajanlar ayrıca grafiğe çizim yapabilir, listeleri düzenleyebilir ve borsa pozisyonları ile emirleri olmadan grafiğin görüntüsünü alabilir.
- **Bulutta**: kişisel bir token, uygulama kapalıyken bile hesabın izleme listelerine, planına ve bulut alarmlarına, ayrıca fiyatlara, mumlara, teknik puanlı indikatörlere ve bütün bir listenin teknik taramasına erişim sağlar. İstediğiniz zaman iptal edebilirsiniz.
- Hiçbir araç emir göndermez ve hiçbiri borsa anahtarlarını okuyamaz.

## Android

<p align="center"><img src="docs/img/tr/android.png" width="520" alt="Android'de TradingMiu: liste ve grafik"></p>

- Telefon için özel bir düzen, tabletlerde ve Samsung DeX'te masaüstü düzeni.
- Alarmlar ve uygulama güncellemeleri için push bildirimleri.
- **Android Auto:** fiyat listeniz araç ekranında.

## Veri kaynakları

| Piyasa | Kaynaklar |
|---|---|
| Kripto | Binance (spot, vadeli ve Binance.US), Bybit, OKX, Bitget, BingX, Hyperliquid, Coinbase, KuCoin, Gate, MEXC, HTX, Kraken, Bitfinex, Gemini, Crypto.com, Deribit, Upbit, Mercado Bitcoin, Foxbit, PancakeSwap, Uniswap |
| Hisseler, endeksler, döviz, ETF'ler, faizler | Yahoo Finance |
| Dominans ve piyasa değeri (BTC.D, TOTAL…) | CoinGecko |
| Tahmin piyasaları | Polymarket, Kalshi |
| Brezilya | Brezilya Merkez Bankası (SELIC, CDI, IPCA) |
| Duyarlılık | Korku ve Açgözlülük Endeksi (Alternative.me) |
| Takvim | ABD ekonomik takvimi (CPI, PCE, Fed, istihdam…) |

## Planlar

| | Free | Pro | Trader |
|---|---|---|---|
| Fiyat | ücretsiz | 7,99 US$/ay | 17,99 US$/ay |
| Aktif fiyat alarmları | 50 | 100 | sınırsız* |
| Aktif script alarmları | 5 | 20 | sınırsız* |
| Telegram, push ve webhook | ✓ | ✓ | ✓ |
| Borsalar | bakiye ve pozisyonlar | emir gönderme | emir gönderme |
| DCA botları | — | 1 | 10 (+10, aylık 10 US$) |

**Trader'ı 60 gün ücretsiz deneyin**, kart veya ödeme yöntemi gerekmez. Yıllık plan 12 ay için 10 ay ücretindedir.

<sub>* Adil kullanım: 1.000 fiyat alarmı ve 100 script alarmına kadar.</sub>

## Kurulum

| Platform | Nasıl |
|---|---|
| Windows 10/11 | [Sürümler sayfasında](https://github.com/steify/tradingmiu/releases/latest) `TradingMiu-Setup-x.y.z.exe`. Kendini günceller. |
| Android 8+ | Aynı sayfada `TradingMiu-x.y.z-android.apk`. Yeni sürüm çıktığında push gönderir. |
| macOS | Sürümler sayfasında `.dmg` (evrensel, henüz Apple tarafından imzalanmadı). |
| Linux (64 bit) | Sürümler sayfasında `TradingMiu-x.y.z-linux.AppImage` (uygulamadan güncellenir) veya `.deb`. Ubuntu 24.04+, Debian 13+, Fedora. |
| iPhone/iPad | Sürümler sayfasında `.ipa` (henüz imzasız, yalnızca elle kurulum). |
| Tarayıcı | [tradingmiu.steify.com](https://tradingmiu.steify.com). İşlem yapma gibi bazı özellikler yalnızca kurulu uygulamalarda vardır. |

## Katkıda bulunma

Bir sorun mu buldunuz ya da bir fikriniz mi var? Uygulamada **Bildir**'i kullanın (Sorun, Öneri veya Mesaj) ya da bir [issue](https://github.com/steify/tradingmiu/issues/new) açın. Kodu derleme ve test etme: [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md) (Portekizce).

## Teşekkürler

- [TradingView Lightweight Charts™](https://github.com/tradingview/lightweight-charts) (Apache-2.0). Grafikler TradingView'dan.
- [CCXT](https://github.com/ccxt/ccxt) (MIT), borsa bağlantısı.
- [Phosphor Icons](https://phosphoricons.com) (MIT).
- Çizim araçlarının geometrisi OpenCharts'a (MIT) dayanır.
- Pine derleyicisi: **Pineapple Compiler**, Steify tarafından.

TradingMiu, TradingView, Inc. ile bağlantılı değildir. TradingView® ve Pine Script®, TradingView, Inc.'in tescilli markalarıdır. Lightweight Charts™, TradingView, Inc.'in markasıdır. Uygulamadaki hiçbir şey yatırım tavsiyesi değildir. Kaldıraçlı işlem, sermayeden fazla kayba yol açabilir.

## Lisans

[GNU AGPL-3.0](LICENSE). Pineapple Compiler (`compiler/` klasörü) Steify tarafından ticari lisansla da sunulur.

---

<p align="center"><a href="https://github.com/fabianomiu">Miu</a> ve <a href="https://steify.com">Steify</a> tarafından yapıldı.</p>
