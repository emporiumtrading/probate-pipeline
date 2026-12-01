#!/usr/bin/env python3
"""Owner review: the backup to attorney approval (owner decision 2026-12-01).

A market without an attorney's approval goes into owner review on `owner_review.starts_on` (config.yaml), 7 days after
the decision. In owner review, a letter to a family may go out when the owner approved that exact letter on the
dashboard (Messages / Your queues → Approve), in place of the market attorney's approval of the templates. Everything
else still applies: the Compliance Officer's PASS, the 90-day wait after death (12 months for tax-delinquent leads),
the stop list, a working channel, and the state's licence rule: a state where wholesaling needs a licence stays closed
until the market is licensed or partnered (scripts/send_gate.py). Once an attorney approves the market, its letters go
out on their own again.

  python3 scripts/owner_review.py            # which markets are in owner review, and from when
"""
import csv
import datetime
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _cfg():
    return open(os.path.join(ROOT, "config.yaml")).read()


def settings(cfg=None):
    cfg = cfg or _cfg()
    b = re.search(r"\nowner_review:[^\n]*\n((?:  [^\n]*\n)+)", cfg)
    blk = b.group(1) if b else ""
    on = bool(re.search(r"^  enabled:\s*true", blk, re.M))
    day = (re.search(r"^  starts_on:\s*(\d{4}-\d{2}-\d{2})", blk, re.M) or [None, ""])[1]
    return on, day


def markets(cfg=None):
    """{market_id: {"state", "county", "attorney_approved"}} for live markets."""
    cfg = cfg or _cfg()
    out = {}
    for blk in cfg.split("\nexpansion_queue")[0].split("\n  - id: ")[1:]:
        mid, _, body = blk.partition("\n")
        st = re.search(r"^    state: (\w\w)", body, re.M)
        if not st:
            continue
        out[mid.strip()] = {"state": st.group(1), "county": (re.search(r"^    county: ([^\n#]+)", body, re.M) or [0, ""])[1].strip(),
                            "attorney_approved": bool(re.search(r"^    attorney_approved:\s*\d{4}-", body, re.M))}
    return out


def active(market_id, cfg=None, today=None):
    """True when letters in this market need the owner's per-letter approval instead of the attorney's."""
    on, day = settings(cfg)
    m = markets(cfg).get(market_id)
    today = today or datetime.date.today().isoformat()
    return bool(on and day and m and not m["attorney_approved"] and today >= day)


def market_of(lead, cfg=None):
    for mid, m in markets(cfg).items():
        if m["state"] == (lead.get("state") or "").upper() and m["county"].lower() == (lead.get("county") or "").strip().lower():
            return mid
    return ""


def owner_approved(lead_id):
    p = os.path.join(ROOT, "pipeline", "owner-decisions.csv")
    rows = list(csv.DictReader(open(p))) if os.path.exists(p) else []
    last = [r for r in rows if r.get("queue") == "outreach" and r.get("lead_id") == lead_id]
    return bool(last) and last[-1].get("decision") == "approved"


if __name__ == "__main__":
    on, day = settings()
    print(f"owner review: {'on' if on else 'off'}, from {day or '(no date)'}")
    for mid, m in markets().items():
        state = "attorney-approved (sends on its own)" if m["attorney_approved"] else ("owner review now" if active(mid) else f"owner review from {day}")
        print(f"  {mid}: {state}")
