"""Apify (Similarweb) çıktısını depoya işler.

Kullanım: python3 scripts/ingest.py items1.json [items2.json ...]
- Girdi: actor dataset item listesi (düz liste ya da {"items": [...]}); birden çok dosya domain bazında birleştirilir.
- data/raw/<YYYY-MM>.json : o ayın sıkıştırılmış anlık görüntüsü (etkileşim, kanal, AI, kitle, keyword, benzer siteler)
- data/history.json       : aylık ziyaret + sıralama serisi. Excel tohumu (data/seed) üzerine yazılır;
                            Similarweb'in döndürdüğü son 3 ay her çalıştırmada güncellenir (revizyonlar dahil).
"""
import sys, os, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sw_lib import HISTORY, RAW_DIR, SEED, load_json, save_json

CH = {"direct": "trafficDirect", "organic": "trafficSearchOrganic", "paid": "trafficSearchPaid", "referral": "trafficReferrals",
      "socialOrg": "trafficSocialOrganic", "socialPaid": "trafficSocialPaid", "mail": "trafficMail", "display": "trafficDisplayAds",
      "affiliate": "trafficAffiliate", "ai": "trafficGenAi"}
AI = {"chatgpt": "aiTrafficShareChatgpt", "gemini": "aiTrafficShareGemini", "perplexity": "aiTrafficSharePerplexity",
      "claude": "aiTrafficShareClaude", "copilot": "aiTrafficShareCopilot"}


def r4(x):
    return None if x is None else round(float(x), 4)


def hist(lst, key):
    return {h["date"][:7]: h[key] for h in (lst or []) if h.get(key) is not None}


def compact(it):
    tc = [{"c": c.get("countryCode"), "s": r4(c.get("share"))} for c in (it.get("topCountries") or [])]
    g = it.get("audienceGender") or {}
    out = {
        "month": it.get("engagementMonth"),
        "visits": hist(it.get("monthlyVisitsHistory"), "visits"),
        "rank": hist(it.get("countryRankHistory"), "rank"),
        "grank": hist(it.get("globalRankHistory"), "rank"),
        "crank": hist(it.get("categoryRankHistory"), "rank"),
        "rankCc": it.get("countryRankCountryCode") or (tc[0]["c"] if tc else None),
        "cat": it.get("category"),
        "bounce": r4(it.get("bounceRate")), "ppv": r4(it.get("pagesPerVisit")),
        "dur": None if it.get("avgVisitDurationSec") is None else round(it["avgVisitDurationSec"]),
        "ch": {k: r4(it.get(f)) for k, f in CH.items() if it.get(f) is not None},
        "aiVisits": None if it.get("aiTrafficTotalVisits") is None else round(it["aiTrafficTotalVisits"]),
        "aiMix": {k: round(float(it[f]), 1) for k, f in AI.items() if it.get(f) is not None},
        "geo": tc,
        "gender": {"m": r4(g.get("male")), "f": r4(g.get("female"))} if g.get("male") is not None else None,
        "age": [{"a": "%s-%s" % (a.get("minAge"), a.get("maxAge")) if a.get("maxAge") else "%s+" % a.get("minAge"), "s": r4(a.get("share"))}
                for a in (it.get("audienceAgeDistribution") or [])],
        "kw": [{"k": k.get("keyword"), "vol": k.get("volume"), "val": k.get("estimatedValue"), "cpc": k.get("cpc")} for k in (it.get("topKeywords") or [])],
        "ref": [{"d": x["domain"], "s": r4(x.get("visitsShare"))} for x in (it.get("topReferralSites") or []) if x.get("domain")],
        "soc": [{"n": x.get("name"), "s": r4(x.get("visitsShare"))} for x in (it.get("socialNetworks") or [])],
        "sim": [{"d": x.get("domain"), "aff": r4(x.get("affinity")), "v": x.get("monthlyVisits"), "r": x.get("topCountryRank")}
                for x in sorted(it.get("similarSites") or [], key=lambda x: -(x.get("affinity") or 0))[:12]],
        "comp": [{"d": x.get("domain"), "aff": r4(x.get("affinity"))} for x in (it.get("competitors") or [])[:10]],
        "ga": bool(it.get("isDataFromGa")),
    }
    return out


def main(paths):
    merged = {}
    for p in paths:
        data = load_json(p)
        items = data["items"] if isinstance(data, dict) else data
        for it in items:
            d = (it.get("domain") or "").strip().lower()
            if d:
                merged.setdefault(d, {}).update({k: v for k, v in it.items() if v is not None})
    if not merged:
        sys.exit("Girdi boş: işlenecek domain yok.")
    snaps = {d: compact(it) for d, it in merged.items() if it.get("engagementMonth") and it.get("monthlyVisitsHistory")}
    months = {}
    for s in snaps.values():
        months[s["month"]] = months.get(s["month"], 0) + 1
    month = max(months, key=months.get)
    snaps = {d: s for d, s in snaps.items() if s["month"] == month}
    save_json(os.path.join(RAW_DIR, month + ".json"), {"month": month, "fetchedAt": datetime.date.today().isoformat(), "domains": snaps})

    hist_ = load_json(HISTORY)
    if hist_ is None:  # ilk kurulum: Excel tohumu
        seed = load_json(SEED, {})
        hist_ = {"meta": {}, "domains": {}}
        for d, s in seed.items():
            hist_["domains"][d] = {
                "m": {ym: {"v": x["v"], "r": x.get("r"), "s": "excel"} for ym, x in s.get("m", {}).items()},
                "q": {ym: dict(x, s="excel") for ym, x in s.get("q", {}).items()},
            }
    for d, s in snaps.items():
        rec = hist_["domains"].setdefault(d, {"m": {}, "q": {}})
        for ym, v in s["visits"].items():
            rec["m"][ym] = {"v": v, "r": s["rank"].get(ym), "gr": s["grank"].get(ym), "cr": s["crank"].get(ym), "s": "sw"}
    all_m = sorted({ym for r in hist_["domains"].values() for ym, x in r["m"].items() if x.get("s") == "sw"})
    hist_["meta"] = {"latestMonth": all_m[-1], "updatedAt": datetime.date.today().isoformat(), "source": "Similarweb (Apify)"}
    save_json(HISTORY, hist_)
    print("ingest: %s ayı, %d domain; depo son ay %s" % (month, len(snaps), all_m[-1]))


if __name__ == "__main__":
    main(sys.argv[1:])
