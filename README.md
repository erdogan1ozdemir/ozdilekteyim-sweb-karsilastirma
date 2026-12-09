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
| `scripts/` | `fetch_apify.py` (çekim), `ingest.py` (depoya işleme), `build_data.py` (derleme), `update.py` (üçünü sırayla çalıştırır), `seed_excel.py` (tek seferlik) |
| `.github/workflows/monthly.yml` | Aylık otomatik güncelleme (her ayın 12'si) + elle tetikleme |

## Aylık güncelleme

1. GitHub Actions her ayın 12'sinde `scripts/update.py` betiğini çalıştırır.
2. Betik `data/domains.csv` içindeki siteler için Similarweb verisini Apify üzerinden çeker (`memo23/similarweb-scraper`, site başına yaklaşık 0.005 USD).
3. Son 3 ayın ziyaret ve sıralama değerleri `data/history.json` içinde güncellenir, yeni ayın görünümü `data/raw/` altına eklenir, `data/dashboard.js` ve `data/snap/` yeniden üretilir. Kanal, etkileşim, AI, kitle ve keyword metrikleri geçmişe dönük alınamadığı için bu sekmelerdeki ay listesi her güncellemede bir ay uzar.
4. Değişiklik commit edilir; Vercel yeni commit ile otomatik yayına alır.

Similarweb yalnızca son 3 ayı döndürdüğü için işin her ay çalışması gerekir; 3 aydan uzun bir kesintide aradaki aylar depoda eksik kalır.

### Kurulum (bir kez)

- Repo ayarlarında **Settings > Secrets and variables > Actions** altına `APIFY_TOKEN` adında bir secret eklenir.
- **Settings > Actions > General > Workflow permissions**: "Read and write permissions" seçili olmalıdır.
- Elle çalıştırma: **Actions > Aylık veri güncellemesi > Run workflow**.

### Yerelde çalıştırma

```bash
APIFY_TOKEN=... python3 scripts/update.py
python3 -m http.server 4319
```

## Veri notları

- Ziyaret: masaüstü + mobil web toplam ziyaret (Similarweb tahmini). Sıralama: sitenin en çok trafik aldığı ülkedeki Similarweb sırası.
- Kas 2025 ve Ağu 2026 aylık değerleri ile May-Tem 2025, Ağu-Eki 2025, May-Tem 2026 3 aylık değerleri takip dosyasından gelir. May-Tem 2026 kolonunda aylık seviyede girilmiş satırlar 3 ile çarpılarak tahmin edilmiştir (`est`), belirsiz satırlar `amb` olarak işaretlidir; ayrıntı `scripts/seed_excel.py` içindedir.
- 3 aylık pencereler: Şub-Nis, May-Tem, Ağu-Eki, Kas-Oca. Pencere tamamlanmadığında "son 3 ay" ayrıca gösterilir.
