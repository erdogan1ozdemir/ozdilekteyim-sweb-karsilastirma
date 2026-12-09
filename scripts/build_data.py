"""data/history.json + data/raw/*.json + data/domains.csv -> data/dashboard.js (window.DATA) + data/snap/YYYY-MM.js (window.SNAPS)."""
import sys, os, json, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sw_lib import DATA, HISTORY, RAW_DIR, OWN, load_json, load_domains, ym_add, ym_label, q_label

ALIGNED = (2, 5, 8, 11)  # 3 aylık pencere başlangıç ayları: Şub-Nis, May-Tem, Ağu-Eki, Kas-Oca


def main():
    hist = load_json(HISTORY)
    latest = hist["meta"]["latestMonth"]
    snaps = {}
    for p in sorted(glob.glob(os.path.join(RAW_DIR, "20*.json"))):
        s = load_json(p)
        snaps[s["month"]] = s["domains"]
    snap_months = sorted(snaps)
    last_snap = snap_months[-1]
    roll_start = ym_add(latest, -2)
    roll_key = None if int(roll_start[5:]) in ALIGNED else "R" + roll_start

    months, qkeys, out = set(), {}, []
    for row in load_domains():
        d = row["domain"].strip().lower()
        rec = hist["domains"].get(d, {"m": {}, "q": {}})
        m = {ym: [x["v"], x.get("r"), x.get("gr"), x.get("cr"), "e" if x.get("s") == "excel" else "s"] for ym, x in rec["m"].items()}
        months |= set(m)
        q = {}
        for k, x in rec["q"].items():
            q[k] = [x["v"], x.get("r"), "est" if x.get("est") else "amb" if x.get("amb") else ""]
            qkeys[k] = "excel"
        for ym in sorted(m):  # hesaplanan hizalı pencereler
            if int(ym[5:]) in ALIGNED and ym not in q:
                trio = [m.get(ym_add(ym, i)) for i in range(3)]
                if all(trio):
                    q[ym] = [sum(t[0] for t in trio), trio[2][1], "calc"]
                    qkeys.setdefault(ym, "calc")
        if roll_key:
            trio = [m.get(ym_add(roll_start, i)) for i in range(3)]
            if all(trio):
                q[roll_key] = [sum(t[0] for t in trio), trio[2][1], "calc"]
                qkeys[roll_key] = "roll"
        out.append({
            "d": d, "cat": row["kategori"] or "Diğer", "mp": row["pazaryeri"] == "EVET", "model": row["model"],
            "hedef": row["hedef_rakip"] == "EVET", "yakin": row["yakin_trafik"] == "EVET", "grup": row["hedef_grup"],
            "m": m, "q": q,
        })
    # Aylık görünümler (kanal, etkileşim, AI, kitle, keyword...) ay başına ayrı dosyaya yazılır; dashboard seçilen ayı yükler
    tracked = {r["d"] for r in out}
    os.makedirs(os.path.join(DATA, "snap"), exist_ok=True)
    for sm in snap_months:
        pack = {}
        for d, x in snaps[sm].items():
            if d not in tracked:
                continue
            y = {k: v for k, v in x.items() if k not in ("visits", "rank", "grank", "crank", "month")}
            y["tr"] = next((g["s"] for g in x["geo"] if g["c"] == "TR"), 0)
            pack[d] = y
        with open(os.path.join(DATA, "snap", sm + ".js"), "w", encoding="utf-8") as f:
            f.write("(window.SNAPS=window.SNAPS||{})[%s]=%s;\n" % (json.dumps(sm), json.dumps(pack, ensure_ascii=False, separators=(",", ":"), sort_keys=True)))
    qs = sorted(qkeys, key=lambda k: (k.lstrip("R"), k.startswith("R")))
    meta = {
        "own": OWN, "updatedAt": hist["meta"]["updatedAt"], "latestMonth": latest, "snapMonth": last_snap, "snapMonths": snap_months,
        "months": sorted(months), "monthLabels": {ym: ym_label(ym) for ym in sorted(months)},
        "quarters": [{"k": k, "label": ("Son 3 ay: " if qkeys[k] == "roll" else "") + q_label(k.lstrip("R")), "kind": qkeys[k], "start": k.lstrip("R")} for k in qs],
    }
    with open(os.path.join(DATA, "dashboard.js"), "w", encoding="utf-8") as f:
        f.write("window.DATA=" + json.dumps({"meta": meta, "domains": out}, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print("build: %d domain, aylar %s, 3 aylık %s, görünümler %s" % (len(out), meta["months"], [x["k"] for x in meta["quarters"]], snap_months))


if __name__ == "__main__":
    main()
