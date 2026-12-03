#!/usr/bin/env python3
"""Coverage of every US county (owner request 2026-12-03: include all cities and counties, in every state).

Probate is filed by county, so a county that works covers every city, village and town in it.
pipeline/geo/us-counties.csv lists all 3,144 counties (Census 2024 estimates, with deaths per year: a stand-in for
probate volume); pipeline/geo/us-places.csv maps every city, village, town and census place to its county or
counties (Park Forest, IL -> Cook and Will).

  python3 scripts/coverage_map.py summary          # counties live / tested / queued / not started, per state
  python3 scripts/coverage_map.py where "Park Forest" IL   # which counties cover a city, and their status
  python3 scripts/coverage_map.py refill           # keep expansion_queue topped up from the full county list
  python3 scripts/coverage_map.py write            # pipeline/geo/county-coverage.csv for the dashboard

refill (the runner calls it every run, no AI): when expansion_queue holds fewer than 4 x expansion_per_run counties
still to test, it appends the next ones, in this order: every county of the states in
`expansion_priority_states` (largest by deaths first), then counties in states whose statewide court portal works
or is reachable (pipeline/source-candidates.csv; one portal opens the whole state), then every other county,
largest by deaths first, with licence states (legal/state-rules.csv) last. A county already live, queued or tested
in coverage.csv is never added twice.
"""
import csv
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = os.path.join(ROOT, "config.yaml")
GEO = os.path.join(ROOT, "pipeline", "geo")


def slug(state, county):
    c = re.sub(r"\s+(County|Parish|Borough|City and Borough|Census Area|Municipality|Planning Region)$", "", county)
    c = re.sub(r"[^a-z0-9]+", "-", c.lower().replace("st.", "st").replace("'", "")).strip("-")
    return f"{state.lower()}-{c}"


def base(county):
    return re.sub(r"\s+(County|Parish|Borough|City and Borough|Census Area|Municipality|Planning Region)$", "", county)


def counties():
    return list(csv.DictReader(open(os.path.join(GEO, "us-counties.csv"))))


def config():
    txt = open(CFG).read()
    live = set(re.findall(r"^  - id: ([a-z]{2}-[a-z0-9-]+)", txt.split("\nexpansion_queue")[0], re.M))
    q = []
    for m in re.finditer(r"^  - \{county: ([^,]+), state: ([A-Z]{2})(.*)\}$", txt, re.M):
        q.append({"county": m.group(1).strip(), "state": m.group(2), "rest": m.group(3)})
    pri = re.search(r"^expansion_priority_states:\s*\[([^\]]*)\]", txt, re.M)
    per = re.search(r"^expansion_per_run:\s*(\d+)", txt, re.M)
    return txt, live, q, [s.strip() for s in (pri.group(1).split(",") if pri else []) if s.strip()], int(per.group(1)) if per else 6


def tested():
    p = os.path.join(ROOT, "pipeline", "coverage.csv")
    out = {}
    for r in (csv.DictReader(open(p)) if os.path.exists(p) else []):
        if r.get("record_type") in ("probate_docket", "legal_notices"):
            st = r.get("primary_status") or "untested"
            if st != "untested" or r["market_id"] not in out:
                out[r["market_id"]] = st
    return out


def portals():
    p = os.path.join(ROOT, "pipeline", "source-candidates.csv")
    ok = {}
    for r in (csv.DictReader(open(p)) if os.path.exists(p) else []):
        if r.get("scope") == "statewide" and r.get("record_type") == "probate_docket" and r.get("probe_status") in ("works", "reachable"):
            ok[r["state"]] = r["name"]
    return ok


def licence_states():
    p = os.path.join(ROOT, "legal", "state-rules.csv")
    return {r["state"] for r in (csv.DictReader(open(p)) if os.path.exists(p) else []) if (r.get("wholesale_license") or "") == "yes"}


def status_rows():
    _, live, q, _, _ = config()
    t, por = tested(), portals()
    qs = {slug(x["state"], x["county"] + " County") for x in q} | {slug(x["state"], x["county"]) for x in q}
    blocked_q = {slug(x["state"], x["county"]) for x in q if "blocked" in x["rest"]}
    rows = []
    for c in counties():
        s = slug(c["state"], c["county"])
        if s in live:
            st = "live"
        elif t.get(s) in ("works",):
            st = "source works"
        elif t.get(s) in ("blocked", "broken") or s in blocked_q:
            st = "blocked"
        elif s in qs:
            st = "queued"
        elif s in t:
            st = "being tested"
        else:
            st = "not started"
        rows.append({**c, "market_id": s, "status": st, "statewide_portal": por.get(c["state"], "")})
    return rows


def summary():
    rows = status_rows()
    tot = {}
    for r in rows:
        tot.setdefault(r["state"], {}).setdefault(r["status"], 0)
        tot[r["state"]][r["status"]] += 1
    allst = {}
    for r in rows:
        allst[r["status"]] = allst.get(r["status"], 0) + 1
    print(f"{len(rows)} counties: " + ", ".join(f"{v} {k}" for k, v in sorted(allst.items(), key=lambda x: -x[1])))
    for st in sorted(tot):
        print(f"  {st}: " + ", ".join(f"{v} {k}" for k, v in sorted(tot[st].items())))


def where(place, state):
    rows = {r["fips"]: r for r in status_rows()}
    hits = [p for p in csv.DictReader(open(os.path.join(GEO, "us-places.csv")))
            if p["state"] == state.upper() and re.sub(r"\s+(city|village|town|CDP|borough|township)$", "", p["place"], flags=re.I).lower() == place.lower()]
    if not hits:
        print(f"no place named {place} in {state}")
        return
    for p in hits:
        r = rows.get(p["fips"], {})
        print(f"{p['place']} ({p['type']}) is in {p['county']}: {r.get('status', 'unknown')} (market id {r.get('market_id', '?')})")


def refill():
    txt, live, q, pri, per = config()
    t, por, lic = tested(), portals(), licence_states()
    have = {slug(x["state"], x["county"]) for x in q} | live | set(t)
    todo = [x for x in q if "blocked" not in x["rest"]]
    want = 4 * per - len(todo)
    if want <= 0:
        print(f"coverage refill: queue has {len(todo)} counties to test; nothing added")
        return
    cs = [c for c in counties() if slug(c["state"], c["county"]) not in have and base(c["county"]) and
          slug(c["state"], c["county"] + " County") not in have]
    rank = lambda c: (0 if c["state"] in pri else 1 if c["state"] in por else 2 if c["state"] not in lic else 3, -int(c["deaths_2024"] or 0))
    add = sorted(cs, key=rank)[:want]
    if not add:
        print("coverage refill: every county is queued, tested or live")
        return
    lines = "".join(f"  - {{county: {base(c['county'])}, state: {c['state']}, added: coverage-refill}}\n" for c in add)
    m = re.search(r"^expansion_queue:.*\n((?:  .*\n|\s*\n)*)", txt, re.M)
    end = m.end(1) if m else len(txt)
    open(CFG, "w").write(txt[:end] + lines + txt[end:])
    print(f"coverage refill: added {len(add)} counties ({', '.join(base(c['county']) + ' ' + c['state'] for c in add[:6])}{'...' if len(add) > 6 else ''})")


def write():
    rows = status_rows()
    with open(os.path.join(GEO, "county-coverage.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["state", "county", "fips", "population_2024", "deaths_2024", "market_id", "status", "statewide_portal"])
        w.writeheader()
        w.writerows(rows)
    print(f"coverage: wrote {len(rows)} counties to pipeline/geo/county-coverage.csv")


if __name__ == "__main__":
    a = sys.argv[1:]
    if not a or a[0] == "summary":
        summary()
    elif a[0] == "where" and len(a) == 3:
        where(a[1], a[2])
    elif a[0] == "refill":
        refill()
    elif a[0] == "write":
        write()
    else:
        sys.exit(__doc__)
