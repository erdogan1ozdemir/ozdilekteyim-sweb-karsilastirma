"""Ortak yardımcılar: yollar, dönem hesapları, JSON okuma/yazma. Yalnızca standart kütüphane."""
import json, os, csv

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
HISTORY = os.path.join(DATA, "history.json")
DOMAINS_CSV = os.path.join(DATA, "domains.csv")
RAW_DIR = os.path.join(DATA, "raw")
SEED = os.path.join(DATA, "seed", "excel-history.json")
OWN = "ozdilekteyim.com"
ACTOR = "memo23~similarweb-scraper"

TR_M = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"]


def ym_add(ym, n):
    y, m = map(int, ym.split("-"))
    t = y * 12 + (m - 1) + n
    return "%04d-%02d" % (t // 12, t % 12 + 1)


def ym_label(ym):
    y, m = ym.split("-")
    return "%s %s" % (TR_M[int(m) - 1], y)


def q_label(start):
    end = ym_add(start, 2)
    return "%s-%s %s" % (TR_M[int(start[5:]) - 1], TR_M[int(end[5:]) - 1], end[:4])


def load_json(path, default=None):
    if not os.path.exists(path):
        return default
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save_json(path, obj, compact=True):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        if compact:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
        else:
            json.dump(obj, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")


def load_domains():
    with open(DOMAINS_CSV, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))
