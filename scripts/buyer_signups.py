#!/usr/bin/env python3
"""Add buyers-list sign-ups from the public website to pipeline/buyers/buyers.csv (owner decision 2026-12-01).

The website's /buyers form is saved in the private database; the runner writes each sign-up as
pipeline/buyers/signups/<date>-<id>.json (runner/contacts.mjs). For each one, per market chosen:
  - if the company (or email) is already a buyer in that market (e.g. found in deed records), that row is updated;
  - otherwise a new row `web-<id>-<market>` is added.
The buy box they gave is recorded, status becomes `confirmed` (they told us their buy box), warmth `warm`,
intro_status `signed up <date>`. They agreed on the form not to go around us; the Buyer List worker still vets them
(entity check, cash purchases, research file) before `vetted`, and asks for the buyer letter of intent.
Sign-ups that chose no live market are kept with market_id `other` for when a market opens there.
No AI; never sends anything (the Reply Desk sends the welcome email). Safe to run again.
"""
import csv
import datetime
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from entity_check import norm  # noqa: E402

BUY = os.path.join(ROOT, "pipeline", "buyers", "buyers.csv")


def markets():
    txt = open(os.path.join(ROOT, "config.yaml")).read().split("\nexpansion_queue")[0]
    out = {}
    for b in txt.split("\n  - id: ")[1:]:
        g = lambda k: (re.search(rf"^    {k}: ([^\n#]+)", b, re.M) or [None, ""])[1].strip()
        out[b.split("\n")[0].strip()] = {"city": g("city"), "county": g("county"), "state": g("state").upper()}
    return out


def main():
    rows = list(csv.DictReader(open(BUY)))
    cols = list(rows[0].keys())
    mk = markets()
    added = updated = 0
    for fp in sorted(glob.glob(os.path.join(ROOT, "pipeline", "buyers", "signups", "*.json"))):
        s = json.load(open(fp))
        email = (s.get("email") or "").strip().lower()
        who = s.get("company") or s.get("name") or ""
        chosen = [m for m in s.get("markets") or [] if m in mk] or ["other"]
        for m in chosen:
            row = next((r for r in rows if r.get("market_id") == m and (
                (email and (r.get("public_email") or "").lower() == email) or (s.get("company") and norm(r.get("name")) == norm(s["company"])))), None)
            if row is None:
                row = {c: "" for c in cols}
                row.update(buyer_id=f"web-{s['id']}-{m}", market_id=m, name=who, entity_type="company" if s.get("company") else "person",
                           source_url="website buyers-list sign-up", source_date=s.get("date", ""), status="found")
                rows.append(row)
                added += 1
            elif f"sign-up {s['id']}" in (row.get("notes") or ""):
                continue          # already applied
            else:
                updated += 1
            area = mk.get(m, {})
            row["contact_name"] = row.get("contact_name") or s.get("name", "")
            row["public_email"] = email
            row["areas"] = ", ".join(x for x in [row.get("areas") or area.get("city", ""), s.get("areas", "")] if x)
            for k, v in (("price_min", "price_min"), ("price_max", "price_max"), ("rehab_level", "rehab"), ("strategy", "strategy"),
                         ("closes_in_days", "close_days")):
                if s.get(v):
                    row[k] = s[v]
            if s.get("bought_12m") and not row.get("purchases_12m"):
                row["purchases_12m"] = s["bought_12m"]
            if s.get("pof") == "yes" and not row.get("proof_of_funds"):
                row["proof_of_funds"] = "offered on sign-up (not yet received)"
            if s.get("strategy") == "wholesale":
                row["end_buyer"] = "wholesaler"
            row["buy_box_notes"] = "; ".join(x for x in [row.get("buy_box_notes"), f"funding: {s['funding']}" if s.get("funding") else "",
                                                          (s.get("message") or "")[:300] if s.get("message") != "(no message)" else ""] if x)
            if row.get("status") in ("", "found", "contacted"):
                row["status"] = "confirmed"
            row["warmth"] = row.get("warmth") if row.get("warmth") == "hot" else "warm"
            row["intro_status"] = f"signed up {s.get('date', '')}"
            row["last_contact"] = s.get("date", "")
            row["sentiment"] = row.get("sentiment") or "interested"
            row["notes"] = "; ".join(x for x in [row.get("notes"), f"website sign-up {s['id']} {s.get('date', '')}: agreed not to contact sellers/estates or share details; email consent given"] if x)
    with open(BUY, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)
    print(f"buyer sign-ups: {added} added, {updated} existing buyers updated")


if __name__ == "__main__":
    main()
