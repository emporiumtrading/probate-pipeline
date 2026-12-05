#!/usr/bin/env python3
"""Match DuPage County estate cases to the decedent's property (owner request 2026-12-05; same idea as
scripts/cook_parcel_match.py).

  python3 scripts/dupage_parcel_match.py pipeline/candidates/il-collar-downstate-<date>-trellis.tsv

Reads the cases file (county, case, filed, decedent "Last, First Middle", ...), keeps the DuPage rows, and looks each
decedent up in DuPage County's public parcel layer (gis.dupageco.org, ArcGIS REST
DuPage_County_IL/ParcelsWithRealEstateCC, tax-bill name BILLNAME "LAST, FIRST M", property address and fair cash
value). Writes <same name>-dupage-parcels.tsv with a match grade (exact / likely) for the Researcher to confirm.
No AI; never contacts anyone.
"""
import csv
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

API = "https://gis.dupageco.org/arcgis/rest/services/DuPage_County_IL/ParcelsWithRealEstateCC/MapServer/0/query"
FIELDS = "PIN,BILLNAME,PROPADDRL1,PROPCITY,PROPZIP,REA017_FCV_TOTAL,REA017_PROP_CLASS"


def q(last):
    url = API + "?" + urllib.parse.urlencode({"where": f"UPPER(BILLNAME) LIKE '{last.replace(chr(39), chr(39) * 2)},%'",
                                              "outFields": FIELDS, "returnGeometry": "false", "f": "json", "resultRecordCount": "200"})
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "probate-pipeline (public records research)"}), timeout=40) as r:
        d = json.load(r)
    if d.get("error"):
        raise RuntimeError(d["error"].get("message", "error"))
    return [f["attributes"] for f in d.get("features", [])]


def parts(decedent):
    last, _, rest = decedent.partition(",")
    words = [w for w in re.sub(r"[^A-Z ]", " ", rest.upper()).split() if w not in ("SR", "JR", "II", "III")]
    return re.sub(r"[^A-Z \-']", "", last.upper()).strip(), (words[0] if words else ""), (words[1][0] if len(words) > 1 else "")


def grade(billname, first, mid):
    _, _, rest = (billname or "").upper().partition(",")
    rest = re.sub(r"\b(TR|TRST|TRUST|TRUSTEE|EST|ESTATE|DECD)\b", " ", rest)
    w = re.sub(r"[^A-Z& ]", " ", rest).split()
    if not w or w[0] != first:
        return "likely" if first and re.search(rf"\b{first}\b", rest) else ""
    if len(w) == 1 or (mid and w[1].startswith(mid)) or (not mid and "&" not in rest):
        return "exact"
    return "likely"


def main(path):
    rows = [r for r in csv.DictReader(open(path), delimiter="\t") if r.get("county") == "DuPage"]
    out, found = path.replace(".tsv", "-dupage-parcels.tsv"), []
    for r in rows:
        last, first, mid = parts(r["decedent"])
        try:
            hits = q(last)
        except Exception as e:  # noqa: BLE001
            print(f"  {r['case']}: lookup failed ({e})")
            continue
        for h in hits:
            g = grade(h.get("BILLNAME"), first, mid)
            if g:
                found.append({"case": r["case"], "decedent": r["decedent"], "match": g, "pin": h.get("PIN", ""),
                              "bill_name": " ".join((h.get("BILLNAME") or "").split()), "address": (h.get("PROPADDRL1") or "").strip(),
                              "city": " ".join((h.get("PROPCITY") or "").split()), "zip": h.get("PROPZIP", ""),
                              "fair_cash_value": h.get("REA017_FCV_TOTAL", ""), "class": h.get("REA017_PROP_CLASS", "")})
        time.sleep(0.5)
    found.sort(key=lambda x: (x["match"] != "exact", x["case"]))
    cols = ["case", "decedent", "match", "pin", "bill_name", "address", "city", "zip", "fair_cash_value", "class"]
    with open(out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, delimiter="\t")
        w.writeheader()
        w.writerows(found)
    print(f"dupage_parcel_match: {len(rows)} DuPage cases, {len({x['case'] for x in found if x['match'] == 'exact'})} with an exact "
          f"tax-bill name match, written to {os.path.relpath(out)}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
