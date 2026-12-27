#!/usr/bin/env python3
"""Refresh server/data/free-fed-campgrounds.json from Campsite Atlas (CC0).

Source: https://campsiteatlas.com/data/campgrounds
Rows come from the Recreation.gov RIDB export and the Forest Service
recreation directory. Only rows marked confirmed_free are kept.
"""
import csv
import io
import json
import pathlib
import urllib.request

URL = "https://campsiteatlas.com/data/campgrounds.csv"
OUT = pathlib.Path(__file__).resolve().parent.parent / "server" / "data" / "free-fed-campgrounds.json"
AGENCIES = {"FS", "BLM", "NPS", "USACE", "BOR", "FWS", "NAVY"}
FIELDS = [
    "facility_id", "name", "state", "agency", "rec_area", "lat", "lon",
    "reservable", "booking", "total_sites", "electric", "water", "sewer",
    "pets", "campfires", "max_rv_length_ft", "confirmed_free", "book_url", "nps_url",
]


def main():
    req = urllib.request.Request(URL, headers={"User-Agent": "Freecamp/1.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        text = resp.read().decode("utf-8-sig")
    rows = []
    for row in csv.DictReader(io.StringIO(text)):
        if row.get("confirmed_free", "").strip().lower() != "true":
            continue
        if row.get("agency", "").strip() not in AGENCIES:
            continue
        if not row.get("lat") or not row.get("lon"):
            continue
        rows.append({key: row.get(key, "") for key in FIELDS})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(rows, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {len(rows)} free federal campgrounds to {OUT}")


if __name__ == "__main__":
    main()
