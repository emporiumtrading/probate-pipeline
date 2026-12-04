#!/usr/bin/env python3
"""Match Cook County estate cases to the decedent's property (owner decision 2026-12-04: load the Trellis data and
let the system work it).

  python3 scripts/cook_parcel_match.py pipeline/candidates/il-cook-<date>-trellis.tsv

Reads a cases file (case, filed, decedent "Last, First Middle", case_kind, source_url) and looks up each decedent in
Cook County's open property data (datacatalog.cookcountyil.gov, dataset 3723-97qp, Socrata; free, no login): parcels
whose owner name or mailing name holds the decedent's first and last name, in the latest two tax years. Writes
<same name>-parcels.tsv next to it, one row per possible parcel, with a match grade:
  exact   - owner name is the decedent's first [middle] last name (or the same with TR/TRUST/EST)
  likely  - first and last name both appear, with other names (a co-owner, spouse, trust)
The Researcher confirms each before it becomes a lead (date of death, that the owner is the same person, the home's
value and who can sign). No AI; never contacts anyone.
"""
import csv
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

API = "https://datacatalog.cookcountyil.gov/resource/3723-97qp.json"
FIELDS = "pin,year,prop_address_full,prop_address_city_name,prop_address_zipcode_1,owner_address_name,mail_address_name"


def q(where):
    url = API + "?" + urllib.parse.urlencode({"$select": FIELDS, "$where": where, "$limit": "40", "$order": "year DESC"})
    req = urllib.request.Request(url, headers={"User-Agent": "probate-pipeline (public records research)"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.load(r)


def parts(decedent):
    last, _, rest = decedent.partition(",")
    last = re.sub(r"[^A-Z \-']", "", last.upper()).strip()
    words = [w for w in re.sub(r"[^A-Z \-']", " ", rest.upper()).split() if w not in ("SR", "JR", "II", "III")]
    return last, (words[0] if words else ""), (words[1][0] if len(words) > 1 else "")


def grade(name, first, mid, last):
    n = re.sub(r"[^A-Z ]", " ", (name or "").upper())
    n = re.sub(r"\b(TR|TRST|TRUST|TRUSTEE|EST|ESTATE|DECD|THE)\b", " ", n)
    n = re.sub(r"\s+", " ", n).strip()
    if n in (f"{first} {last}", f"{first} {mid} {last}") or (mid and re.fullmatch(rf"{first} {mid}\w* {last}", n)):
        return "exact"
    if re.search(rf"\b{first}\b", n) and re.search(rf"\b{re.escape(last.split()[-1])}\b", n):
        return "likely"
    return ""


def main(path):
    rows = list(csv.DictReader(open(path), delimiter="\t"))
    out = path.replace(".tsv", "-parcels.tsv")
    found = []
    for r in rows:
        last, first, mid = parts(r["decedent"])
        if not (last and first):
            continue
        lw = last.replace("'", "''").split()[-1]
        where = (f"year >= '2025' AND (upper(owner_address_name) like '%{first}%{lw}%' OR upper(mail_address_name) like '%{first}%{lw}%')")
        try:
            hits = q(where)
        except Exception as e:  # noqa: BLE001
            print(f"  {r['case']}: lookup failed ({e})")
            continue
        seen = set()
        for h in hits:
            g = grade(h.get("owner_address_name"), first, mid, last) or grade(h.get("mail_address_name"), first, mid, last)
            if not g or h["pin"] in seen:
                continue
            seen.add(h["pin"])
            found.append({"case": r["case"], "decedent": r["decedent"], "case_kind": r.get("case_kind", ""), "match": g, "pin": h["pin"],
                          "tax_year": h.get("year", ""), "address": h.get("prop_address_full", ""), "city": h.get("prop_address_city_name", ""),
                          "zip": h.get("prop_address_zipcode_1", ""), "owner_name": h.get("owner_address_name", ""),
                          "mail_name": h.get("mail_address_name", ""), "source_url": r.get("source_url", "")})
        time.sleep(0.5)
    found.sort(key=lambda x: (x["match"] != "exact", x["case"]))
    cols = ["case", "decedent", "case_kind", "match", "pin", "tax_year", "address", "city", "zip", "owner_name", "mail_name", "source_url"]
    with open(out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols, delimiter="\t")
        w.writeheader()
        w.writerows(found)
    cases = {x["case"] for x in found}
    print(f"cook_parcel_match: {len(rows)} cases, {len(cases)} with a possible parcel "
          f"({sum(1 for x in found if x['match'] == 'exact')} exact owner-name matches), written to {os.path.relpath(out)}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
