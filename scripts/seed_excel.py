"""Tek seferlik: 'Rakip Analizi.xlsx' içindeki geçmiş veriyi normalize eder.

Çıktı: data/seed/excel-history.json (dönem bazlı ziyaret + sıralama) ve data/domains.csv (domain listesi + segmentler).
Kullanım: python3 scripts/seed_excel.py "/yol/Rakip Analizi.xlsx"   (openpyxl gerekir)

Normalizasyon kuralları:
- "336.7M", "662.6K", "1.150B", "930 bin" metinleri sayıya çevrilir.
- Sayı olarak girilmiş ve 1000'den küçük ondalıklı değerler (693.708) binlik ayraçlı kabul edilir (693.708 -> 693708).
- 2025 üç aylık kolonları toplam ziyarettir.
- "Mayıs-Haziran-Temmuz 2026" kolonu karışıktır: değer, Ağu-Eyl 2026 aylık ortalamasının 1.5 katından küçükse
  aylık seviye kabul edilir ve 3 ile çarpılarak toplam tahmin edilir (est=1); 1.5-2.3 arası belirsiz (amb=1) olarak işaretlenir.
"""
import sys, re, csv, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import openpyxl
from sw_lib import DATA, SEED, DOMAINS_CSV, save_json

SHEET = "Genel Site Ziyaretçileri"
# kolon indeksleri: (sıralama, ziyaret)
Q_COLS = {"2025-05": (1, 2), "2025-08": (3, 4), "2026-05": (7, 8)}      # 3 aylık pencereler (başlangıç ayı)
M_COLS = {"2025-11": (5, 6), "2026-08": (9, 10), "2026-09": (11, 12)}  # aylık

HEDEF = ["boyner.com.tr", "carrefoursa.com", "migros.com.tr", "lcw.com", "n11.com", "ciceksepeti.com",
         "englishhome.com", "madamecoco.com", "beymen.com", "hepsiburada.com", "karaca.com"]
GRUP = {
    "Çok markalı moda & yaşam": ["boyner.com.tr", "beymen.com", "trendyol.com", "hepsiburada.com", "lcw.com", "flo.com.tr"],
    "Spor & outdoor": ["decathlon.com.tr", "intersport.com.tr", "sportive.com.tr", "barcin.com", "korayspor.com", "yalispor.com.tr"],
    "Ev & yaşam / mobilya / yapı market": ["koctas.com.tr", "tekzen.com.tr", "evidea.com", "vivense.com", "bauhaus.com.tr", "evkur.com.tr", "bernardo.com.tr"],
    "Elektronik & küçük ev aletleri": ["teknosa.com", "mediamarkt.com.tr", "vatanbilgisayar.com", "incehesap.com"],
    "Kitap, oyuncak, kırtasiye": ["dr.com.tr", "idefix.com", "nezih.com.tr", "toyzzshop.com", "armaganoyuncak.com.tr", "bkmkitap.com"],
    "Bebek & çocuk": ["e-bebek.com", "joker.com.tr", "civilim.com", "babymall.com.tr"],
    "Evcil hayvan": ["petlebi.com", "petburada.com"],
    "Kozmetik & kişisel bakım": ["watsons.com.tr", "gratis.com", "cosmetica.com.tr"],
    "Online market & hızlı teslimat": ["migros.com.tr", "carrefoursa.com", "getir.com", "yemeksepeti.com"],
}
# Excel'de kategori etiketi olmayan ya da Hedef sayfasından yeni eklenen domainler için atamalar
EK_KATEGORI = {
    "temu.com": ("Genel", "EVET", "Teknoloji"), "obilet.com": ("Bilet", "", "Teknoloji"), "enuygun.com": ("Bilet", "", "Teknoloji"),
    "yemeksepeti.com": ("Market", "", "Teknoloji"), "shopier.com": ("Genel", "EVET", "Teknoloji"),
    "trendyol-milla.com": ("Tekstil", "", "Teknoloji"), "letgo.com": ("Karşılaştırma", "", "Teknoloji"),
    "carrefoursa.com": ("Market", "", "Omni-Channel"), "dolap.com": ("Tekstil", "EVET", "Teknoloji"),
    "getir.com": ("Market", "", "Teknoloji"), "trendyolgo.com": ("Market", "", "Teknoloji"),
    "armaganoyuncak.com.tr": ("Oyuncak", "", "Omni-Channel"), "bkmkitap.com": ("Kırtasiye", "", "Teknoloji"),
    "barcin.com": ("Spor Giyim", "", "Omni-Channel"), "bauhaus.com.tr": ("Ev Yaşam", "", "Omni-Channel"),
    "bernardo.com.tr": ("Ev Yaşam", "", "Omni-Channel"), "cosmetica.com.tr": ("Kozmetik", "", "Omni-Channel"),
    "decathlon.com.tr": ("Spor Giyim", "", "Omni-Channel"), "evkur.com.tr": ("Ev Yaşam", "", "Omni-Channel"),
    "intersport.com.tr": ("Spor Giyim", "", "Omni-Channel"), "joker.com.tr": ("Çocuk Giyim", "", "Omni-Channel"),
    "korayspor.com": ("Spor Giyim", "", "Omni-Channel"), "nezih.com.tr": ("Kırtasiye", "", "Omni-Channel"),
    "petburada.com": ("Evcil Hayvan", "", "Teknoloji"), "petlebi.com": ("Evcil Hayvan", "", "Teknoloji"),
    "tekzen.com.tr": ("Ev Yaşam", "", "Omni-Channel"), "vatanbilgisayar.com": ("Teknoloji", "", "Omni-Channel"),
    "incehesap.com": ("Teknoloji", "", "Teknoloji"),
}
KAT_DUZELT = {"Kozmatik": "Kozmetik"}


def pv(v):
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v) * 1000 if (v < 1000 and v != int(v)) else float(v)
    s = str(v).strip().replace("\n", "").replace(",", ".")
    m = re.match(r"^([\d.]+)\s*(B|M|K|bin|mn)?$", s, re.I)
    if not m:
        return None
    n = float(m.group(1))
    return n * {"b": 1e9, "m": 1e6, "k": 1e3, "bin": 1e3, "mn": 1e6, "": 1}[(m.group(2) or "").lower()]


def pr(v):
    try:
        return int(float(v))
    except (TypeError, ValueError):
        return None


def main(xlsx):
    wb = openpyxl.load_workbook(xlsx, data_only=True)
    ws = wb[SHEET]
    yakin = {str(r[0]).strip().lower() for r in wb["Bize Yakın Trafikler"].iter_rows(min_row=2, values_only=True) if r[0]}
    grup_of = {d: g for g, ds in GRUP.items() for d in ds if d not in ("migros.com.tr", "carrefoursa.com") or g.startswith("Online")}
    seed, rows = {}, []
    for r in ws.iter_rows(min_row=2, values_only=True):
        if not r[0]:
            continue
        d = str(r[0]).strip().lower()
        if d in seed:  # yinelenen satır: ilk satır esas alınır
            continue
        m, q = {}, {}
        for ym, (ri, vi) in M_COLS.items():
            v = pv(r[vi])
            if v:
                m[ym] = {"v": round(v), "r": pr(r[ri])}
        for ym, (ri, vi) in Q_COLS.items():
            v = pv(r[vi])
            if v:
                q[ym] = {"v": round(v), "r": pr(r[ri])}
        if "2026-05" in q and "2026-08" in m and "2026-09" in m:
            ratio = q["2026-05"]["v"] / ((m["2026-08"]["v"] + m["2026-09"]["v"]) / 2)
            if ratio < 1.5:
                q["2026-05"]["v"] *= 3
                q["2026-05"]["est"] = 1
            elif ratio < 2.3:
                q["2026-05"]["amb"] = 1
        seed[d] = {"m": m, "q": q}
        kat = KAT_DUZELT.get(r[14], r[14]) or ""
        pz = "EVET" if r[15] else ""
        model = r[16] or ""
        note = ""
        if not kat and d in EK_KATEGORI:
            kat, pz2, model2 = EK_KATEGORI[d]
            pz, model, note = pz or pz2, model or model2, "kategori ataması sonradan eklendi"
        rows.append([d, kat, pz, model, "EVET" if d in HEDEF else "", "EVET" if d in yakin else "", grup_of.get(d, ""), note])
    for d, (kat, pz, model) in EK_KATEGORI.items():
        if d not in seed:
            rows.append([d, kat, pz, model, "EVET" if d in HEDEF else "", "", grup_of.get(d, ""), "Hedef sayfasından eklendi"])
    save_json(SEED, seed, compact=False)
    with open(DOMAINS_CSV, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["domain", "kategori", "pazaryeri", "model", "hedef_rakip", "yakin_trafik", "hedef_grup", "not"])
        w.writerows(rows)
    print("seed: %d domain, domains.csv: %d satır" % (len(seed), len(rows)))


if __name__ == "__main__":
    main(sys.argv[1])
