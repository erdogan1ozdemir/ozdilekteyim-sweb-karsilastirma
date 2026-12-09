"""Apify üzerinden Similarweb verisini çeker (aylık rutin).

Gerekli ortam değişkeni: APIFY_TOKEN
Kullanım: python3 scripts/fetch_apify.py [cikti.json]
Domain listesi data/domains.csv dosyasından okunur; listeye satır eklemek yeterlidir.
"""
import sys, os, json, time, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sw_lib import ACTOR, RAW_DIR, load_domains

API = "https://api.apify.com/v2"


def call(method, url, token, body=None, timeout=120):
    req = urllib.request.Request(url, method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def main(out):
    token = os.environ.get("APIFY_TOKEN")
    if not token:
        sys.exit("APIFY_TOKEN tanımlı değil.")
    domains = [r["domain"].strip() for r in load_domains() if r["domain"].strip()]
    run = call("POST", "%s/acts/%s/runs" % (API, ACTOR), token,
               {"domains": domains, "includeInDepth": True, "includeSimilarSites": True})["data"]
    print("run başladı:", run["id"], "-", len(domains), "domain")
    t0 = time.time()
    while run["status"] in ("READY", "RUNNING"):
        if time.time() - t0 > 1800:
            sys.exit("Zaman aşımı: run 30 dakikada tamamlanmadı.")
        time.sleep(15)
        run = call("GET", "%s/actor-runs/%s" % (API, run["id"]), token)["data"]
    if run["status"] != "SUCCEEDED":
        sys.exit("Run başarısız: " + run["status"])
    items, offset = [], 0
    while True:
        page = call("GET", "%s/datasets/%s/items?clean=true&format=json&limit=50&offset=%d" % (API, run["defaultDatasetId"], offset), token, timeout=300)
        items += page
        if len(page) < 50:
            break
        offset += 50
    if len(items) < len(domains) * 0.8:
        sys.exit("Beklenenden az sonuç: %d / %d. Depo güncellenmedi." % (len(items), len(domains)))
    with open(out, "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False)
    print("indirildi: %d domain -> %s" % (len(items), out))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAW_DIR, "_latest_full.json"))
