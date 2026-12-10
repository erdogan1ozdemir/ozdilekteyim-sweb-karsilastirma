# ozdilekteyim-sweb-karsilastirma - gidişat kaydı

**Proje:** Özdilekteyim rakip trafik karşılaştırma dashboard'u (Similarweb verisi).
**Ne için açıldı:** Özdilekteyim ekibi "Rakip Analizi.xlsx" dosyasında elle takip ettiği Similarweb metriklerini (ziyaret + sıralama, ~180 site) aylık güncellenen bir dashboard'da görmek istedi.
**Hedef:** Aylık otomatik veri çekimi (Apify) + geçmiş deposu + çok sekmeli, filtreli dashboard; Vercel'de yayın.
**Repo:** https://github.com/erdogan1ozdemir/ozdilekteyim-sweb-karsilastirma
**Durum:** Dashboard yayında (Vercel, `main`e push ile otomatik). Aylık veri güncellemesi zamanlanmış görevle çalışıyor (`ozdilekteyim-sweb-aylik-guncelleme`, ayın 4, 7, 10, 13'ü).

## 2026-12-09

**Talep:** 4-5 domainde test koşusu yapıp Excel ile karşılaştır; tutuyorsa tüm domainler + ek alanlar (kanal, etkileşim, AI, kitle, keyword, benzer siteler; "kendi verisiyle kalibrasyon" hariç) için veri çek, aylık + 3 aylık görünümlü, dinamik filtreli çok sekmeli dashboard kur; Excel'deki geçmişi kullan; sonra aylık rutine bağla. Depolama + dashboard için bu repo kullanılacak, ardından Vercel.

**Yapılanlar:**
- Test: `memo23/similarweb-scraper` actor'ı ile ozdilekteyim.com, trendyol.com, karaca.com, boyner.com.tr, oysho.com çekildi; Eyl 2026 ziyaret ve sıralama değerleri Excel ile birebir tuttu. (oysho.com sıralaması İspanya ülke sırası; kullanıcı talebiyle Excel'deki alan adları aynen korundu.)
- Tam çekim: 194 domain (Excel'deki 177 tekil + Hedef sayfasından 17 yeni). 186'sında veri var; 8'inde Similarweb verisi yok (camper.com.tr, kumtel.com.tr, vakkoroma.com, deichmann.com.tr, eniyisinde.tr, pasabahce.com.tr, sarar.com.tr, calvinklein.com.tr - Excel'de de "-").
- Veri hattı (`scripts/`): `seed_excel.py` (Excel -> `data/seed/excel-history.json` + `data/domains.csv`), `fetch_apify.py` (APIFY_TOKEN ile çekim), `ingest.py` (-> `data/history.json` + `data/raw/YYYY-MM.json`), `build_data.py` (-> `data/dashboard.js`), `update.py` (hepsi). Idempotent çalıştığı ve bir sonraki ay senaryosu (kaydırılmış veriyle) kopya üzerinde doğrulandı.
- Dashboard: sezonsallık dashboard kabuğu baz alındı (React UMD, JSX/Babel yok). 9 sekme: Genel Bakış, Trafik & Sıralama, Karşılaştırma, Trafik Kaynakları, Etkileşim, AI Trafiği, Kitle, Keyword & Benzer Siteler, Yöntem (Yöntem sekmesi sonradan kaldırıldı, bkz. aşağı). Global filtreler: Grup (hedef rakipler / bize yakın trafikler / kategori rakip grupları), Kategori, İş modeli, Pazaryeri, trafik büyüklüğü; Aylık / 3 Aylık + dönem seçimi. Site detay modalı, CSV indirme, paylaşılabilir bağlantı, açık/koyu tema, mobil uyum.
- Aylık rutin: `.github/workflows/monthly.yml` (her ayın 12'si + elle tetikleme) veriyi çekip commit eder; Vercel commit ile yeniden yayınlar.
- Tarayıcıda doğrulandı: 9 sekme, 3 aylık görünüm, filtre, modal, koyu tema, 375 px mobil (yatay taşma yok), konsol hatasız.

**Varsayımlar / dikkat:**
- Excel'de "Mayıs-Haziran-Temmuz 2026" kolonu karışık: ~45 satır aylık seviyede girilmiş. Kural: değer / ort(Ağu, Eyl 2026) < 1.5 ise aylık kabul edilip x3 (tahmin, "~"); 1.5-2.3 arası belirsiz ("*", 13 satır); üstü 3 aylık toplam.
- 3 aylık pencereler May-Tem / Ağu-Eki / Kas-Oca / Şub-Nis. Ağu-Eki 2026 = Excel Ağu + Similarweb Eyl, Eki. Pencere tamamlanmadıysa "son 3 ay" ayrıca gösterilir.
- Kanal / etkileşim / AI / kitle / keyword metrikleri yalnızca Kas 2026 görünümü; bu metriklerin MoM'u ikinci aylık çekimden itibaren mümkün.
- Excel'de kategorisi olmayan 11 domain ile yeni eklenen 17 domainin kategori / iş modeli etiketleri tarafımdan atandı (`seed_excel.py` içinde `EK_KATEGORI`); ekipçe gözden geçirilmeli.
- Referral kaynak alan adları Similarweb'de büyük oranda kilitli geliyor; "top referral" listesi sınırlı.
- Similarweb yalnızca son 3 ayı döndürür; aylık iş 3 aydan uzun aksarsa aradaki aylar eksik kalır.

**Talep (devam):** Tablolardaki değerler sütun başlığının altında ortalansın (tüm tablolar).
- `extra.css`: tüm tablolarda başlık + hücre ortalandı; yalnızca ilk etiket sütunu (site / keyword / metrik) solda. Trafik tablosunda "#" ortada, "Site" solda.
- `index.html`: CSS/JS dosyalarına `?v=` sürüm eki eklendi (tarayıcı önbelleği eski stili gösteriyordu); dosya değişince sürüm artırılmalı.
- Sekme değişince açık kalan hover balonu kapatılıyor.

**Talep (devam):** Kitle sekmesindeki "İncelenen site" seçimi aranabilir olsun; benzer tüm seçim alanlarına da uygulansın.
- `core.js`: `SearchSelect` bileşeni eklendi (yazarak süzme, ok tuşları + Enter, Esc / dışarı tıklama ile kapanma, Türkçe karakter duyarsız arama, seçenek yanında son ay ziyareti).
- Kitle ve Keyword & Benzer Siteler sekmelerindeki site seçimi, üst filtrelerdeki Pazaryeri, trafik büyüklüğü ve Dönem seçimleri bu bileşene geçti; sayfada yerel `<select>` kalmadı. Grup ve İş modeli çoklu seçimlerinde arama açıldı (Kategori ve Karşılaştırma site seçimi zaten aranabilirdi).
- Not: `index.html` bir ara betik hatasıyla boşaldı, git'ten geri alındı; sürüm eki `?v=5`.

**Talep (devam):** Yöntem sekmesi kaldırılsın; site detay penceresine Özdilekteyim ile karşılaştırma butonu eklensin.
- Yöntem sekmesi ve `YontemTab` kodu kaldırıldı (8 sekme kaldı). Veri varsayımları artık yalnızca bu günlükte ve README'de; Trafik tablosundaki "~" / "*" dipnotu duruyor.
- Site detay penceresi: "Özdilekteyim ile karşılaştır" butonu. Pencere içinde iki sitenin ziyaret grafiği (Mutlak / Endeks), metrik tablosu (site / Özdilekteyim / Fark: ziyarette kat, oranlarda yüzde puan, sıralamada sıra farkı) ve kanal dağılımı çubukları gösteriliyor. "Karşılaştırma sekmesinde aç" butonu iki siteyi Karşılaştırma sekmesine taşıyor. Özdilekteyim'in kendi detayında buton görünmez.

**Talep (devam):** Kanal / etkileşim / AI / kitle / keyword sekmelerindeki "Kas 2026 görünümü" notu yerine ay seçici olsun; ileriki aylarda seçim yapılabilsin.
- Neden tek ay: bu metrikler kaynakta yalnızca son ayın görünümü olarak geliyor, Excel geçmişinde de yok. İlk çekim Kas 2026 olduğu için şu an tek ay var; her aylık güncellemede bir ay eklenecek.
- `build_data.py`: aylık görünümler `dashboard.js` içinden çıkarıldı, ay başına `data/snap/YYYY-AA.js` (`window.SNAPS`) olarak yazılıyor. `dashboard.js` 455 KB -> 76 KB; her ay ~380 KB ayrı dosya, yalnızca seçilen ay (ve değişim için bir önceki ay) yükleniyor.
- `core.js`: `loadSnap` / `applySnap`. `app.js`: bu beş sekmede Dönem satırının yerinde aranabilir "Ay" seçici; seçim paylaşım bağlantısında taşınıyor (`snap`), listede olmayan ay gelirse son aya düşülüyor.
- Seçilen ayla birlikte bu sekmelerdeki ziyaret sütunu da o ayın ziyaretini gösteriyor.
- Önceki ayın görünümü varsa Trafik Kaynakları, Etkileşim ve AI Trafiği KPI kartlarında "önceki aya göre" değişim rozeti çıkıyor (pay ve oranlarda puan, AI ziyaretinde yüzde).
- Deneme: Kas verisinden türetilen geçici bir Eki 2026 dosyasıyla iki ay arası geçiş, rozetler ve paylaşım bağlantısı denendi; deneme dosyası silindi, veri yeniden üretildi.

**Talep (devam):** Takvim tarzı dönem seçici (sekme satırının sağına), dinamik grafikler, tablolarda site araması + açılır kapanır ısı haritası, kanal dağılımında tüm siteler (kaydırma, Özdilekteyim sabit), Mutlak / Endeks açıklaması, kompakt üst bar, Trafik tablosunda ayrı sıralama sütunu; ardından GitHub ve Vercel.
- Dönem seçici: `core.js` `PeriodPicker`. Yıl şeridi + 12 aylık ızgara; verisi olmayan aylar soluk ve tıklanamaz, son dönem noktayla işaretli. 3 Aylık modda yıl başına 4 pencere (Şub-Nis, May-Tem, Ağu-Eki, Kas-Oca) + "Son 3 ay". Aylık / 3 Aylık geçişi ve Değişim / YoY notu açılır pencerenin içinde. Sekme satırının sağ ucuna taşındı; aylık görünüm sekmelerinde aynı bileşen "Ay" olarak çalışıyor. Filtre satırındaki eski Dönem / Ay alanları kaldırıldı, filtre rozetleri filtre panelinin sağına alındı.
- Üst bar dikeyde daraltıldı (67 px -> 50 px). Sekme satırı ve filtre panelinin yapışkan konumları sabit piksel yerine ölçülen yükseklikten (`--topbar-h`, `--tabs-h`, ResizeObserver) hesaplanıyor.
- Tablo araçları: `useTools` / `Tools` / `makeHeat`. Kanal, Etkileşim, AI, Kitle ve Keyword tablolarında site araması + "Isı haritası" düğmesi; Genel Bakış ve Trafik tablolarında ısı haritası düğmesi (Trafik'te arama zaten vardı).
- Isı haritası kuralı: her sütun kendi içinde, üst filtrelerle seçili site kümesindeki sıraya (yüzdelik) göre renklenir; filtre değişince renkler yeniden hesaplanır, tablo içi arama renkleri değiştirmez. Yüzdelik ölçek seçildi çünkü trendyol büyüklüğündeki siteler doğrusal ölçekte diğer tüm hücreleri soluk bırakıyordu. Değişim sütunları yeşil / kırmızı, sıralama sütununda küçük değer koyu. Renk aileleri `--hm-*` değişkenleri (koyu tema karşılıklarıyla).
- Tıklanır göstergeler: `Legend` (`off` / `onToggle`), `LineT`, `useOff`. Etkileşim haritasında grup (Özdilekteyim / Hedef rakip / Diğer siteler), çizgi grafiklerde seri, kanal dağılımında kanal gizlenip geri eklenebiliyor; eksenler ve çubuklar kalan veriye göre yeniden ölçekleniyor. "Tümünü göster" bağlantısı var.
- Kanal dağılımı: ilk 24 site yerine verisi olan tüm siteler (186); liste 520 px yükseklikte kendi içinde kayıyor, Özdilekteyim satırı üstte sabit.
- Mutlak / Endeks düğmelerine hover açıklaması (Karşılaştırma sekmesi ve site detay penceresi).
- Trafik & Sıralama: seçili dönemin Similarweb ülke sıralaması ayrı, sıralanabilir "Sıralama" sütunu (altında önceki döneme göre değişim); ilk tıklamada küçükten büyüğe sıralar, CSV'ye de eklendi. Eski onay kutusunun adı "Dönem sıralamaları" oldu.
- 194 / 186 farkı: 194 takip listesindeki site sayısı, 186 Kas 2026 görünümünde Similarweb verisi olan site sayısı. Verisi olmayan 8 site: camper.com.tr, kumtel.com.tr, vakkoroma.com, deichmann.com.tr, eniyisinde.tr, pasabahce.com.tr, sarar.com.tr, calvinklein.com.tr. Aylık görünüm tablolarının altına bu siteleri adıyla sayan not eklendi; filtre panelindeki "194 / 194 site" ifadesine hover açıklaması kondu.
- Deneme: masaüstü 1440 px, koyu tema ve 375 px mobilde (yatay taşma yok) tek tek denendi, konsol hatası yok. Sürüm eki `?v=9`.
- Vercel: `vercel deploy --prod --yes` ile yayına alındı (kullanıcı isteği). Adres: https://ozdilekteyim-sweb-karsilastirma.vercel.app (noindex başlığı açık; scripts, README, günlük, `data/raw`, `data/history.json` yayına çıkmıyor). Proje GitHub reposuna bağlı: `main` dalına her push (aylık veri commit'i dahil) otomatik yayına çıkar, ayrıca deploy komutu gerekmez.
- Açık kalan: repo secret `APIFY_TOKEN` ve Actions yazma izni kullanıcı tarafından eklenecek (aylık iş bunlar olmadan çalışmaz).

**Talep (devam):** Genel inceleme (eksik, hata, dinamik bileşen, sekmeler arası geçiş, yeni içgörü) + Kitle, Etkileşim vb. sekmelerde "Karşılaştır" düğmesi: incelenen sitenin sağına ikinci sitenin metrikleri gelsin.
- Bulunan ve düzeltilenler:
  - Paylaşım bağlantısı Karşılaştırma sekmesindeki site seçimini ve "İncelenen site"yi taşımıyordu. `sel`, `focus`, `vs` artık durumda ve hash'te (`app.js` `DEF`).
  - Hash'ten gelen durum doğrulanmadan uygulanıyordu; `norm()` eklendi (geçersiz dönem, sekme, site, ay elenir).
  - Etkileşim sıra KPI'ları, site filtre dışında kaldığında "0 / N" gösteriyordu; sıra artık sayarak hesaplanıyor, veri yoksa "-".
  - Kitle sekmesinin site seçicisi yalnızca kitle verisi olan siteleri listeliyordu, Keşif ile ortak `focus` listede bulunmayabiliyordu; tek `siteOpts()` (görünümü olan tüm siteler) + boş durum kartları.
  - Keyword tablosunda aynı ifade iki kez geldiğinde React anahtarı çakışıyordu (ör. "özdilek"); anahtar satır sırasına bağlandı.
  - Büyüklük filtresi her zaman son ayın ziyaretine bakıyor; hover açıklaması eklendi.
- Yan yana karşılaştırma (Trafik Kaynakları, Etkileşim, AI Trafiği, Kitle, Keyword & Benzer Siteler): `tabs.js` `SiteBar` + `KpiSet` + `pairOf`. "İncelenen site" seçimi + "Karşılaştır" düğmesi; ikinci site seçilince KPI'lar iki panelde yan yana, altında "Fark" şeridi (oranlarda puan, ziyarette kat, sıralamada sıra farkı). "⇄" iki sitenin yerini değiştirir. Seçim beş sekme arasında korunur ve paylaşım bağlantısında taşınır. Varsayılan ikinci site: incelenen Özdilekteyim ise ziyareti en yakın hedef rakip, değilse Özdilekteyim.
  - Kaynak: kanal dağılımında iki site üstte sabit ve renk noktalı; tabloda iki satır vurgulu. KPI kartına tıklanınca tablo o kanala göre sıralanır ve tabloya kayılır.
  - Etkileşim: haritada eksenler seçilebilir (sayfa / ziyaret, süre, Bounce Rate, organik, direct, ücretli, AI payı), kesikli medyan çizgileri, iki site adıyla işaretli (filtre dışında kalsa da çizilir).
  - AI: iki site için asistan dağılımı halkası; sıra listesine iki site eklenir.
  - Kitle: cinsiyet, yaş ve ülke grafiklerinde iki site birlikte.
  - Keşif: keyword, benzer site, rakip ve sosyal ağ kartları ikişer; iki listede de geçen benzer siteler "Ortak".
- Yeni bileşenler: "Kitle yakınlığı en yüksek rakipler" kartı (snapshot `comp` verisi daha önce kullanılmıyordu); keyword tablosunda "Aynı ifadede görünen siteler" sütunu (tıklanınca o site incelenir); "Örnek eşleşmeler" tıklanabilir.
- Sekmeler arası geçişler: site detay penceresinde "Bu siteyi sekmede incele" düğmeleri (5 sekme); Genel Bakış KPI kartları ilgili sekmeye gider, değişim grafiğindeki çubuk site detayını açar, "Karşılaştırma sekmesinde aç" hedef rakipleri taşır; Trafik tablosunda işaret kutuları + "Seçilenleri karşılaştır (n)" (en fazla 9 site + Özdilekteyim); Karşılaştırma tablosunda site adı detayı açar.
- Yeni içgörüler: Genel Bakış (set içi sıra, önceki dönem sırası, bir üst / alt siteyle fark; hedef rakipler içinde değişim sırası), Trafik (artış gösteren site sayısı, adet olarak en yüksek artış / gerileme), Kaynak (set medyanına göre en çok ayrışan kanallar, iki site arası en belirgin kanal farkı), AI (AI ziyaretlerinin ilk 5 sitede toplanma payı), Kitle (set medyanına göre en belirgin yaş grubu farkı, iki site farkı), Keşif (siteyi rakip olarak gösteren takip sitesi sayısı, ortak benzer siteler).
- Deneme: masaüstü 1440 px, koyu tema, 375 px mobil (8 sekmede yatay taşma yok), paylaşım bağlantısı yeniden açıldığında karşılaştırma korunuyor, konsol hatası yok. Sürüm eki `?v=10`.
- Açık kalan: repo secret `APIFY_TOKEN` ve Actions yazma izni (değişmedi).

## 2026-12-10

**Talep:** Dashboard varsayılan olarak açık temada açılsın.

- `app.js`: tema başlangıcı artık sistem tercihine (`prefers-color-scheme`) bakmıyor; varsayılan açık tema. Yalnızca kullanıcının tema düğmesiyle yaptığı seçim saklanıyor (yeni anahtar `themePick`). Eski `theme` anahtarı otomatik yazıldığı için dikkate alınmıyor; daha önce koyu açılan tarayıcılar da açık temayla açılır.
- `index.html`: sürüm `?v=11`.
- Test: sistem koyu + eski kayıt `dark` iken sayfa açık temada açıldı; düğmeyle koyuya geçince seçim yenilemede korundu; konsol temiz.
- Push edildi, Vercel otomatik yayına aldı.

**Talep (devam):** Aylık güncelleme rutin bir işe dönüştürülsün; Scheduled bölümünde ayın 1-2'sinde ya da Similarweb verisi ne zaman güncelleniyorsa o zaman tetiklensin.

- Takvim: Similarweb Methodology FAQ'ya göre aylık veri en geç bir sonraki ayın 10'unda yayımlanıyor, bazı aylarda daha erken. Ayın 1-2'sinde yeni ay henüz yok; bu yüzden görev ayın 4, 7, 10 ve 13'ünde 10:00'da çalışıyor ve yeni ay yayımlandığı ilk çalışmada işliyor.
- Zamanlanmış görev: `ozdilekteyim-sweb-aylik-guncelleme` (masaüstü uygulaması, Scheduled; dosya `~/.claude/scheduled-tasks/ozdilekteyim-sweb-aylik-guncelleme/SKILL.md`). Akış: durum kontrolü -> depoda yoksa 3 sitelik örnek çekimle yeni ay yayımlanmış mı -> tam çekim (Apify bağlayıcısı, yaklaşık 1 USD) -> `rutin.py isle` -> günlük + commit + push -> canlı kontrol. Depo güncelse ya da yeni ay yayımlanmadıysa hiçbir şeyi değiştirmeden çıkıyor.
- Yeni betik `scripts/rutin.py`: `durum` (beklenen ay, depoda var mı, domain listesi) ve `isle` (ay kontrolü, en az %80 sonuç şartı, ingest + build, doğrulama; hata durumunda `git checkout -- data` ile geri alma; çıkış 0 / 2 / 3). Deponun kopyasında dört senaryo denendi: aynı ay, henüz yayımlanmamış ay (çıkış 2), az sonuç (çıkış 3), kaydırılmış veriyle yeni ay (çıkış 0).
- `.github/workflows/monthly.yml`: `schedule` kaldırıldı, yalnızca elle tetiklenen yedek yol olarak kaldı (token olmadan her ay hata vermesin, token eklenirse çift çekim olmasın). README yeni rutine göre güncellendi.
- Not: görev Bypass permissions modunda kaydedildi (oturum o moddaydı). Uygulama açık ve bilgisayar uyanıkken çalışır; kaçan çalışma uygulama açılınca telafi edilir. `APIFY_TOKEN` secret'ı artık yalnızca Actions yedek yolu kullanılacaksa gerekli.
