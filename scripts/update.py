"""Aylık güncelleme: Apify'dan çek -> depoya işle -> dashboard verisini üret.

Kullanım: APIFY_TOKEN=... python3 scripts/update.py
"""
import os, sys, subprocess
here = os.path.dirname(os.path.abspath(__file__))
tmp = os.path.join(here, "..", "data", "raw", "_latest_full.json")
for step in (["fetch_apify.py", tmp], ["ingest.py", tmp], ["build_data.py"]):
    subprocess.run([sys.executable, os.path.join(here, step[0])] + step[1:], check=True)
if os.path.exists(tmp):
    os.remove(tmp)
