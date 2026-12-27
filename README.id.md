<p align="center">
  <img src="build/logo-readme.png" width="230" alt="TradingMiu">
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pl.md">Polski</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ru.md">Русский</a> · <b>Bahasa Indonesia</b> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.th.md">ไทย</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.sv.md">Svenska</a> · <a href="README.uk.md">Українська</a> · <a href="README.fil.md">Filipino</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.ur.md">اردو</a> · <a href="README.fa.md">فارسی</a></p>

<p align="center">
  Banyak grafik sekaligus, indikator, Pine Script®, peringatan, dan trading di bursa,<br>
  dalam satu aplikasi untuk <b>Windows, Android, macOS, Linux, iPhone/iPad, dan browser</b>.
</p>

<p align="center">
  <a href="https://github.com/steify/tradingmiu/releases/latest"><b>Unduh versi terbaru</b></a> ·
  <a href="https://tradingmiu.steify.com">Buka di browser</a> ·
  <a href="CHANGELOG.md">Yang baru</a> ·
  <a href="https://github.com/steify/tradingmiu/issues/new">Laporkan masalah</a>
</p>

![Kisi dengan empat grafik, indikator, dan daftar pantauan](docs/img/id/charts.png)

## Sorotan

- **Hingga 16 grafik di layar**, masing-masing dengan simbol, timeframe, indikator, dan gambarnya sendiri, dalam tab dan jendela yang kembali seperti saat Anda tinggalkan.
- **Lebih dari 150 indikator bawaan**, termasuk indikator klasik TradingView®, pola grafik, dan profil volume.
- **Pine Script® v6 di dalam aplikasi**, dengan editor, konsol, riwayat versi, dan penguji strategi, berjalan di Pineapple Compiler.
- **Peringatan** harga, gambar, dan skrip, dengan pemberitahuan di aplikasi, Telegram, push ke ponsel, dan webhook. Dengan akun, tetap berjalan di cloud saat aplikasi ditutup.
- **Trading dari aplikasi** di lebih dari 100 bursa kripto (melalui CCXT), plus **bot DCA**. Kunci Anda tetap terenkripsi hanya di perangkat Anda.
- **Sinkronisasi** daftar, tata letak, gambar, indikator, dan peringatan di semua perangkat Anda. Akun bersifat opsional: tanpa akun, semuanya tetap di perangkat.
- **27 bahasa**, termasuk Indonesia, Inggris, Portugis, Spanyol, Jerman, Prancis, Jepang, Mandarin, Arab, dan Ibrani (kanan ke kiri). Bisa dipakai dengan mouse, keyboard, dan layar sentuh.
- **Mode siaran** untuk video dan siaran langsung: menyembunyikan nama, foto, email, akun, saldo, dan nilai posisi Anda.
- **Agen AI (MCP)**: asisten seperti Claude membaca harga, lilin, grafik, dan peringatan TradingMiu serta membuat peringatan. Mereka tidak pernah mengirim order dan tidak melihat kunci exchange.

## Grafik dan daftar

- Kisi 1 hingga 16 grafik, seret untuk menukar, dan sinkronkan simbol, timeframe, crosshair, serta gambar di antaranya.
- Daftar pantauan dengan bagian, bendera, nama panggilan, serta harga dan perubahan real-time.
- Alat gambar ala TradingView®: garis, kanal, regresi, Fibonacci, pitchfork, bentuk, kuas, panah, teks, posisi long/short, penggaris, dan magnet.
- Timeframe kustom (dari detik hingga bulan), skala logaritmik dan persentase, zona waktu, tangkapan grafik.
- **Pencarian cepat (Ctrl+K)**: simbol, indikator, alat gambar, pengaturan, dan panel di satu tempat.

## Indikator, pola, dan profil volume

![Jendela indikator, metrik, dan strategi](docs/img/id/indicators.png)

**Lebih dari 150 indikator sudah tersedia di aplikasi**, termasuk indikator klasik TradingView®. Jendela indikator membaginya menjadi **Indikator, Strategi, Profil, dan Pola**, dengan favorit dan pencarian. Setiap indikator punya tab Input dan Gaya, dan pengaturannya bisa disimpan sebagai default.

![Pola grafik yang terdeteksi pada BTC 4j](docs/img/id/patterns.png)

Kategori **Pola** berisi wedge, flag, pennant, head and shoulders, segitiga dan persegi panjang, double/triple top dan bottom, serta cup and handle, dengan target dan level pembatalan digambar di grafik.

## Pine Script® dan penguji strategi

![Editor Pine dengan sebuah strategi dan penguji strategi](docs/img/id/pine.png)

- Editor dengan warna sintaks ala TradingView®, pintasan, lompat ke baris, dan riwayat versi dengan perbandingan berdampingan.
- **Pineapple Compiler** menjalankan Pine Script® v6 di perangkat Anda sendiri: `request.security`, gambar (`line`, `label`, `box`, `polyline`, `table`), `log.*`, dan strategi.
- Penguji strategi dengan statistik, kurva ekuitas, daftar transaksi, dan ekspor CSV.
- Komunitas skrip dan ide: terbitkan, ikuti penulis, jadikan favorit, dan gunakan di grafik Anda.

## Peringatan

![Membuat peringatan dengan pemberitahuan di aplikasi, Telegram, dan webhook](docs/img/id/alerts.png)

- Peringatan pada harga, pada gambar (garis, kanal…), atau pada `alert()` / `alertcondition()` sebuah skrip.
- Pemberitahuan di aplikasi, suara, Telegram (@TradingMiuBot), push Android, dan webhook dengan templat pesan.
- Di cloud, dengan akun: tetap berjalan saat aplikasi ditutup. Anda bisa menjedanya berdasarkan jam dan hari.
- Log peringatan yang terpicu, dengan ekspor seluruh riwayat ke CSV.
- 18 suara peringatan, 10 di antaranya dibuat khusus untuk TradingMiu.

## Trading dan bot

![Akun bursa](docs/img/id/accounts.png)

- Hubungkan Binance, Bybit, OKX, Bitget, BingX, Hyperliquid, dan lebih dari 100 bursa lain, dengan akun asli atau akun uji.
- Order market, limit, dan bersyarat, take profit dan stop loss, dengan posisi dan order terbuka digambar di grafik.
- **Bot DCA** model 3Commas: order rata-rata, take profit, stop loss, dan mulai ulang.
- Kunci API tetap **terenkripsi hanya di perangkat Anda**. Server TradingMiu tidak pernah menerimanya. Selalu buat kunci **tanpa izin penarikan**.
- Untuk memindahkan akun ke perangkat Anda yang lain, satu perangkat menampilkan kode dan yang lain mengetiknya. Kunci dikirim dengan enkripsi end-to-end.

## Agen AI (MCP)

![Pengaturan agen AI dengan token MCP cloud](docs/img/id/mcp.png)

- Hubungkan Claude (Desktop atau Code) dan klien MCP lain di **Pengaturan › Umum › Agen AI (MCP)**.
- **Di komputer** (Windows, macOS dan Linux): server MCP lokal di 127.0.0.1 memberi akses ke harga, lilin, grafik yang terbuka, indikator, gambar, skrip Pine, dan peringatan. Agen juga dapat menggambar di grafik, mengatur daftar, dan menerima gambar grafik, tanpa posisi atau order dari bursa.
- **Di cloud**: token pribadi memberi akses ke daftar pantauan, paket, dan alert cloud akun, serta harga, candle, indikator dengan rating teknikal, dan pemindaian teknikal satu daftar penuh — bahkan saat aplikasi tertutup. Anda bisa mencabutnya kapan saja.
- Tidak ada alat yang mengirim order, dan tidak ada yang bisa membaca kunci exchange.

## Android

<p align="center"><img src="docs/img/id/android.png" width="520" alt="TradingMiu di Android: daftar dan grafik"></p>

- Tata letak khusus ponsel, dan tata letak desktop di tablet dan Samsung DeX.
- Notifikasi push untuk peringatan dan pembaruan aplikasi.
- **Android Auto:** daftar harga Anda di layar mobil.

## Sumber data

| Pasar | Sumber |
|---|---|
| Kripto | Binance (spot, futures, dan Binance.US), Bybit, OKX, Bitget, BingX, Hyperliquid, Coinbase, KuCoin, Gate, MEXC, HTX, Kraken, Bitfinex, Gemini, Crypto.com, Deribit, Upbit, Mercado Bitcoin, Foxbit, PancakeSwap, Uniswap |
| Saham, indeks, valas, ETF, suku bunga | Yahoo Finance |
| Dominasi dan kapitalisasi pasar (BTC.D, TOTAL…) | CoinGecko |
| Pasar prediksi | Polymarket, Kalshi |
| Brasil | Bank Sentral Brasil (SELIC, CDI, IPCA) |
| Sentimen | Indeks Fear & Greed (Alternative.me) |
| Kalender | Kalender ekonomi AS (CPI, PCE, Fed, data tenaga kerja…) |

## Paket

| | Free | Pro | Trader |
|---|---|---|---|
| Harga | gratis | US$ 7,99/bulan | US$ 17,99/bulan |
| Peringatan harga aktif | 50 | 100 | tanpa batas* |
| Peringatan skrip aktif | 5 | 20 | tanpa batas* |
| Telegram, push, dan webhook | ✓ | ✓ | ✓ |
| Bursa | saldo dan posisi | kirim order | kirim order |
| Bot DCA | — | 1 | 10 (+10 seharga US$ 10/bulan) |

**Coba Trader gratis selama 60 hari**, tanpa kartu dan tanpa metode pembayaran. Paket tahunan seharga 10 bulan untuk 12 bulan.

<sub>* Penggunaan wajar: hingga 1.000 peringatan harga dan 100 peringatan skrip.</sub>

## Instalasi

| Platform | Cara |
|---|---|
| Windows 10/11 | `TradingMiu-Setup-x.y.z.exe` di [halaman rilis](https://github.com/steify/tradingmiu/releases/latest). Memperbarui sendiri. |
| Android 8+ | `TradingMiu-x.y.z-android.apk` di halaman yang sama. Mengirim push saat ada versi baru. |
| macOS | `.dmg` di halaman rilis (universal, belum ditandatangani Apple). |
| Linux (64-bit) | `TradingMiu-x.y.z-linux.AppImage` (diperbarui dari aplikasi) atau `.deb`, di halaman rilis. Ubuntu 24.04+, Debian 13+, Fedora. |
| iPhone/iPad | `.ipa` di halaman rilis (belum ditandatangani, hanya instalasi manual). |
| Browser | [tradingmiu.steify.com](https://tradingmiu.steify.com). Beberapa fitur, seperti trading, hanya ada di aplikasi yang terpasang. |

## Berkontribusi

Menemukan masalah atau punya ide? Gunakan **Laporkan** di dalam aplikasi (Masalah, Saran, atau Pesan) atau buka [issue](https://github.com/steify/tradingmiu/issues/new). Cara membangun dan menguji kode: [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md) (dalam bahasa Portugis).

## Kredit

- [TradingView Lightweight Charts™](https://github.com/tradingview/lightweight-charts) (Apache-2.0). Grafik oleh TradingView.
- [CCXT](https://github.com/ccxt/ccxt) (MIT), konektivitas bursa.
- [Phosphor Icons](https://phosphoricons.com) (MIT).
- Geometri alat gambar berbasis OpenCharts (MIT).
- Kompiler Pine: **Pineapple Compiler**, oleh Steify.

TradingMiu tidak berafiliasi dengan TradingView, Inc. TradingView® dan Pine Script® adalah merek dagang terdaftar milik TradingView, Inc. Lightweight Charts™ adalah merek dagang TradingView, Inc. Tidak ada isi aplikasi yang merupakan saran investasi. Trading dengan leverage dapat menimbulkan kerugian melebihi modal.

## Lisensi

[GNU AGPL-3.0](LICENSE). Pineapple Compiler (folder `compiler/`) juga tersedia dengan lisensi komersial dari Steify.

---

<p align="center">Dibuat oleh <a href="https://github.com/fabianomiu">Miu</a> dan <a href="https://steify.com">Steify</a>.</p>
