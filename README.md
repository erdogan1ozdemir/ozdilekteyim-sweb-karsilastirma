# Özdilekteyim - Rakip Trafik Karşılaştırması

Özdilekteyim ve takip edilen ~190 sitenin Similarweb metriklerini (ziyaret, sıralama, trafik kaynakları, etkileşim, AI trafiği, kitle, keyword, benzer siteler) aylık olarak izleyen statik dashboard.

## Yapı

| Yol | İçerik |
|---|---|
| `index.html`, `app.js`, `tabs.js`, `core.js`, `components.js`, `utils.js`, `styles.css`, `extra.css` | Dashboard (React UMD, build adımı yok) |
| `data/domains.csv` | Takip edilen siteler ve segmentleri (kategori, pazaryeri, iş modeli, hedef rakip, yakın trafik, hedef grup). **Site eklemek / çıkarmak için bu dosya düzenlenir.** |
| `data/history.json` | Aylık ziyaret + sıralama serisi (kalıcı depo). Takip dosyasındaki geçmiş + her ay eklenen Similarweb değerleri |
| `data/raw/YYYY-MM.json` | O ayın anlık görünümü: etkileşim, kanal payları, AI, kitle, keyword, benzer siteler |
| `data/seed/excel-history.json` | "Rakip Analizi.xlsx" dosyasından normalize edilen geçmiş (tek seferlik tohum) |
| `data/dashboard.js` | Dashboard'un okuduğu derlenmiş veri (`window.DATA`); betikle üretilir, elle düzenlenmez |
| `data/snap/YYYY-AA.js` | Ay başına kanal, etkileşim, AI, kitle ve keyword görünümü (`window.SNAPS`); dashboard'daki ay seçici seçilen ayın dosyasını yükler. Betikle üretilir |
| `scripts/` | `rutin.py` (aylık rutinin durum kontrolü + doğrulamalı işleme), `fetch_apify.py` (token ile çekim), `ingest.py` (depoya işleme), `build_data.py` (derleme), `update.py` (çekim + işleme + derleme), `seed_excel.py` (tek seferlik) |
| `.github/workflows/monthly.yml` | Elle tetiklenen yedek güncelleme yolu (zamanlama yerel görevde) |

## Aylık güncelleme

Similarweb bir önceki ayın verisini en geç ayın 10'unda yayımlar (bazı aylarda daha erken). Rutin bu yüzden her ayın 4, 7, 10 ve 13'ünde çalışır ve yeni ay yayımlandığı ilk çalışmada veriyi işler; sonraki çalışmalar "depo güncel" diyerek çıkar.

1. Zamanlanmış görev (`ozdilekteyim-sweb-aylik-guncelleme`, masaüstü uygulamasının Scheduled bölümü) `scripts/rutin.py durum` ile beklenen ayın depoda olup olmadığına bakar.
2. Depoda yoksa 3 sitelik küçük bir örnek çekimle Similarweb'in yeni ayı yayımlayıp yayımlamadığını kontrol eder; yayımlanmadıysa hiçbir şeyi değiştirmeden çıkar.
3. Yayımlandıysa `data/domains.csv` içindeki tüm siteler için veriyi çeker (`memo23/similarweb-scraper`, site başına yaklaşık 0.005 USD) ve `scripts/rutin.py isle` ile işler: son 3 ayın ziyaret ve sıralama değerleri `data/history.json` içinde güncellenir, yeni ayın görünümü `data/raw/` altına eklenir, `data/dashboard.js` ve `data/snap/` yeniden üretilir. Betik sonucu doğrular; doğrulama geçmezse depoyu eski haline döndürür.
4. Değişiklik commit edilip `main` dalına gönderilir; Vercel yeni commit ile otomatik yayına alır.

Kanal, etkileşim, AI, kitle ve keyword metrikleri geçmişe dönük alınamadığı için bu sekmelerdeki ay listesi her güncellemede bir ay uzar. Similarweb yalnızca son 3 ayı döndürdüğü için işin her ay çalışması gerekir; 3 aydan uzun bir kesintide aradaki aylar depoda eksik kalır.

Zamanlanmış görev, uygulama açık ve bilgisayar uyanıkken çalışır; kaçan çalışma uygulama açıldığında telafi edilir. Elle çalıştırmak için görev sayfasındaki "Run now" kullanılır.

### Yedek yol: GitHub Actions (elle)

`.github/workflows/monthly.yml` zamanlanmış değildir, yalnızca elle tetiklenir (**Actions > Aylık veri güncellemesi > Run workflow**). Çalışması için repo ayarlarında `APIFY_TOKEN` secret'ı ve **Settings > Actions > General > Workflow permissions** altında "Read and write permissions" gerekir.

### Yerelde betikle çalıştırma

```bash
APIFY_TOKEN=... python3 scripts/update.py
python3 -m http.server 4319
```

## Veri notları

- Ziyaret: masaüstü + mobil web toplam ziyaret (Similarweb tahmini). Sıralama: sitenin en çok trafik aldığı ülkedeki Similarweb sırası.
- Kas 2025 ve Ağu 2026 aylık değerleri ile May-Tem 2025, Ağu-Eki 2025, May-Tem 2026 3 aylık değerleri takip dosyasından gelir. May-Tem 2026 kolonunda aylık seviyede girilmiş satırlar 3 ile çarpılarak tahmin edilmiştir (`est`), belirsiz satırlar `amb` olarak işaretlidir; ayrıntı `scripts/seed_excel.py` içindedir.
- 3 aylık pencereler: Şub-Nis, May-Tem, Ağu-Eki, Kas-Oca. Pencere tamamlanmadığında "son 3 ay" ayrıca gösterilir.
