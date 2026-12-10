"""Aylık rutinin yerel yardımcıları (zamanlanmış görev bu betiği kullanır).

Kullanım:
  python3 scripts/rutin.py durum
      Beklenen ayı (bir önceki takvim ayı), depoda olup olmadığını ve çekilecek domain listesini JSON olarak yazar.
  python3 scripts/rutin.py isle items1.json [items2.json ...]
      Çekilen dataset dosyalarını doğrular, depoya işler, dashboard verisini üretir ve sonucu özetler.
      Çıkış kodu: 0 = işlendi, 2 = beklenen ay henüz yayımlanmamış (depoya dokunulmaz),
                  3 = eksik / hatalı veri (depo eski haline döndürülür).
  İsteğe bağlı: --ay YYYY-MM (beklenen ayı elle vermek için)
"""
import sys, os, json, datetime, subprocess, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sw_lib import HISTORY, RAW_DIR, load_json, load_domains

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SNAP_DIR = os.path.join(ROOT, "data", "snap")
OWN = "ozdilekteyim.com"


def expected_month(today=None):
    t = today or datetime.date.today()
    y, m = (t.year, t.month - 1) if t.month > 1 else (t.year - 1, 12)
    return "%04d-%02d" % (y, m)


def domains():
    return [r["domain"].strip().lower() for r in load_domains() if r["domain"].strip()]


def durum(ay):
    hist = load_json(HISTORY) or {"meta": {}}
    doms = domains()
    print(json.dumps({
        "bugun": datetime.date.today().isoformat(),
        "beklenenAy": ay,
        "depodaVar": os.path.exists(os.path.join(RAW_DIR, ay + ".json")),
        "depoSonAy": hist["meta"].get("latestMonth"),
        "depoGuncelleme": hist["meta"].get("updatedAt"),
        "domainSayisi": len(doms),
        "domainler": doms,
    }, ensure_ascii=False))


def geri_al():
    subprocess.run(["git", "checkout", "--", "data"], cwd=ROOT)
    subprocess.run(["git", "clean", "-fdq", "data/raw", "data/snap"], cwd=ROOT)


def isle(ay, paths):
    merged = {}
    for p in paths:
        data = load_json(p)
        items = data["items"] if isinstance(data, dict) else data
        for it in items:
            d = (it.get("domain") or "").strip().lower()
            if d:
                merged.setdefault(d, {}).update({k: v for k, v in it.items() if v is not None})
    doms = domains()
    dolu = {d: it for d, it in merged.items() if it.get("engagementMonth") and it.get("monthlyVisitsHistory")}
    aylar = collections.Counter(it["engagementMonth"][:7] for it in dolu.values())
    print("girdi: %d domain, verisi olan %d, ay dağılımı %s" % (len(merged), len(dolu), dict(aylar)))
    if not aylar:
        print("SONUC: HATA - girdide işlenecek veri yok.")
        return 3
    cogunluk = aylar.most_common(1)[0][0]
    if cogunluk < ay:
        print("SONUC: BEKLE - Similarweb henüz %s ayını yayımlamamış (kaynaktaki son ay %s). Depoya dokunulmadı." % (ay, cogunluk))
        return 2
    if cogunluk > ay:
        print("SONUC: HATA - kaynaktaki ay (%s) beklenen aydan (%s) ileride; aradaki ay atlanmış olabilir. Depoya dokunulmadı." % (cogunluk, ay))
        return 3
    if aylar[ay] < len(doms) * 0.8:
        print("SONUC: HATA - beklenenden az sonuç: %d / %d. Depoya dokunulmadı." % (aylar[ay], len(doms)))
        return 3
    onceki = load_json(HISTORY) or {"domains": {}}
    for step in (["ingest.py"] + list(paths), ["build_data.py"]):
        r = subprocess.run([sys.executable, os.path.join(HERE, step[0])] + step[1:])
        if r.returncode != 0:
            geri_al()
            print("SONUC: HATA - %s başarısız oldu; depo eski haline döndürüldü." % step[0])
            return 3
    hist = load_json(HISTORY)
    raw = load_json(os.path.join(RAW_DIR, ay + ".json"))
    sorun = []
    if hist["meta"].get("latestMonth") != ay:
        sorun.append("depo son ayı %s" % hist["meta"].get("latestMonth"))
    if not raw or raw.get("month") != ay:
        sorun.append("data/raw/%s.json yok" % ay)
    if not os.path.exists(os.path.join(SNAP_DIR, ay + ".js")):
        sorun.append("data/snap/%s.js yok" % ay)
    if not os.path.exists(os.path.join(ROOT, "data", "dashboard.js")):
        sorun.append("data/dashboard.js yok")
    own = (hist["domains"].get(OWN, {}).get("m", {}).get(ay) or {}).get("v")
    if not own:
        sorun.append("%s için %s ziyareti yok" % (OWN, ay))
    if sorun:
        geri_al()
        print("SONUC: HATA - doğrulama geçmedi (%s); depo eski haline döndürüldü." % "; ".join(sorun))
        return 3
    snap = raw["domains"]
    eksik = [d for d in doms if d not in snap]
    y, m = int(ay[:4]), int(ay[5:])
    pm = "%04d-%02d" % ((y, m - 1) if m > 1 else (y - 1, 12))
    prev = (hist["domains"].get(OWN, {}).get("m", {}).get(pm) or {}).get("v")
    degisen = 0
    for d, rec in hist["domains"].items():
        old = (onceki["domains"].get(d) or {}).get("m", {})
        for ym, x in rec["m"].items():
            if ym != ay and ym in old and old[ym].get("s") == "sw" and old[ym].get("v") != x.get("v"):
                degisen += 1
    print("ozet: ay %s, verisi olan site %d / %d" % (ay, len(snap), len(doms)))
    print("ozet: verisi gelmeyen siteler (%d): %s" % (len(eksik), ", ".join(eksik) or "-"))
    print("ozet: %s ziyaret %s%s" % (OWN, format(int(own), ","), "" if not prev else " (önceki ay %s, değişim %+.1f%%)" % (format(int(prev), ","), (own / prev - 1) * 100)))
    print("ozet: önceki aylarda revize edilen değer sayısı %d" % degisen)
    print("SONUC: TAMAM - %s ayı depoya işlendi, dashboard verisi üretildi." % ay)
    return 0


if __name__ == "__main__":
    a = sys.argv[1:]
    ay = expected_month()
    if "--ay" in a:
        i = a.index("--ay")
        ay = a[i + 1]
        del a[i:i + 2]
    if not a or a[0] not in ("durum", "isle") or (a[0] == "isle" and len(a) < 2):
        sys.exit(__doc__)
    if a[0] == "durum":
        durum(ay)
    else:
        sys.exit(isle(ay, a[1:]))
