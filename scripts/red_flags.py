#!/usr/bin/env python3
"""Spot unusual deal situations in the lead files (owner request 2026-12-18; the table is references/edge-cases.md).

  python3 scripts/red_flags.py            # list flags (new ones marked NEW), raise nothing
  python3 scripts/red_flags.py --raise    # also put a handoff on the board for each new flag (blocker where the
                                          # safe default is to hold the deal) and record it in pipeline/red-flags.csv
  python3 scripts/red_flags.py --lead <lead_id> [--raise]

It reads each lead's own research files and its thread (replies), not the letters we wrote. Lines that only say a
thing was checked or ruled out ("no reverse mortgage", "check for a life estate", questions) are skipped. A flag is
a prompt to check, not a finding: the owning worker confirms or clears it by answering the handoff. Each flag is
raised once per lead (pipeline/red-flags.csv); it comes back only if new evidence appears in a file it wasn't in.
Leads that are Dead or Paid are skipped.
"""
import csv
import datetime
import glob
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOG = os.path.join(ROOT, "pipeline", "red-flags.csv")
LOG_COLS = ["date", "lead_id", "flag", "evidence", "handoff"]
FILES = ("research.md", "title.md", "legal.md", "heirs.md", "underwriting.md", "plan.md", "contacts.md", "counsel-lookup.md", "thread.csv")
DETECTOR = "quality-auditor"

# flag: (pattern, handoff kind, owner, what to check)
FLAGS = {
    "insolvent-estate": (r"\binsolven(t|cy)\b|creditor claims? (exceed|greater|more than)|claims exceed (the )?(value|equity)",
                         "blocker", "legal-advisor", "Possible insolvent estate: confirm who can sell, creditor priority and whether the court must approve the price."),
    "estate-litigation": (r"\bwill contest\b|\bcaveat(or| (was )?filed| to (the will|probate|admission))\b|\bcontested (will|estate|probate)\b|objection to (probate|the will)|petition to remove|\blis pendens\b",
                          "blocker", "legal-advisor", "Possible will contest or estate lawsuit: confirm; until then only one neutral note through the attorney."),
    "heir-bankruptcy": (r"\bbankruptcy\b|\bchapter (7|13)\b|bankruptcy trustee",
                        "blocker", "legal-advisor", "An heir may be in bankruptcy: confirm whether the trustee must agree to a sale."),
    "deceased-heir": (r"\bpredeceased\b|deceased heir|heir (has )?died|heir .{0,40}\bdeceased\b",
                      "request", "heir-tracer", "An heir appears to have died: find who now speaks for that heir before counting signatures."),
    "life-estate": (r"\blife estate\b|\bremainder(man|men| interest)\b",
                    "question", "researcher", "Life estate on title? Confirm who holds title now (remainder owners may own it with no probate)."),
    "outside-probate": (r"right of survivorship|\bJTWROS\b|tenan(cy|ts) by the entirety|transfer[- ]on[- ]death|\bTOD deed\b|beneficiary deed",
                        "blocker", "researcher", "The house may pass outside probate (survivorship, entirety, TOD or beneficiary deed): re-research the deed; the estate may not own it."),
    "manufactured-home": (r"manufactured home|mobile home|\bMH title\b|lot rent|park model",
                          "question", "deal-analyst", "Manufactured or mobile home: is the land included and the title retired to real property? Otherwise walk away."),
    "condemnation": (r"\bcondemn(ed|ation)\b|demolition order|order to demolish|unsafe structure|vacate order",
                     "request", "deal-analyst", "Condemnation, demolition or vacate order: re-price with its deadline, fines and repairs."),
    "hoarding-biohazard": (r"\bhoard(er|ing)?\b|biohazard|unattended death|\bsquatter",
                           "request", "field-inspections", "Hoarding, biohazard or squatter: add specialist cleanout cost and time; keep letters gentle."),
    "already-listed": (r"\b(is|was|currently) listed (for sale|with)\b|\bMLS ?#|active listing|listing agent (is|:)",
                       "blocker", "acquisitions", "The house may be listed with an agent: contact only through the listing agent, or walk away."),
    "under-contract-elsewhere": (r"under contract with|pending sale|accepted an? (other )?offer|another buyer",
                                 "blocker", "communications", "May already be under contract with another buyer: stop letters; at most one backup-offer note through the attorney."),
    "no-assignment": (r"non-?assignable|no assignment|assignment (is )?prohibited|may not (be )?assign",
                      "question", "contract-desk", "The contract may not be assignable: double close only with funding and the attorney's OK, else walk away."),
    "reverse-mortgage": (r"reverse mortgage (recorded|from|with|held|lender|on (the )?(house|property|title))|\bHECM\b|due and payable",
                         "request", "transaction-coordinator", "Reverse mortgage: get the lender's payoff and deadline (often 6 months after death) into title.md."),
    "guardian-needed": (r"\bminor (child|heir|beneficiar)|\bguardian(ship)?\b|\bconservator(ship)?\b|incapacitated|unknown heirs|whereabouts unknown",
                        "question", "legal-advisor", "A minor, incapacitated or missing heir: a guardian or the court must approve; add the time and cost."),
}
# A line that only says something was checked, ruled out, or is a question to ask.
NEUTRAL = re.compile(r"\b(no|not|none|n/a|without|never|unlikely|check|checked|confirm|verify|whether|if|any|ask|question|look up|search for|rule out|ruled out|still open|open for|refer)\b|\?", re.I)


def leads():
    p = os.path.join(ROOT, "pipeline", "deal-tracker.csv")
    return list(csv.DictReader(open(p))) if os.path.exists(p) else []


def evidence(lead_id):
    """{flag: 'file: excerpt'} for the first line in the lead's files that shows each flag."""
    found = {}
    d = os.path.join(ROOT, "leads", lead_id)
    for name in FILES:
        f = os.path.join(d, name)
        if not os.path.exists(f):
            continue
        for line in open(f, errors="replace"):
            for flag, (pat, *_rest) in FLAGS.items():
                if flag in found:
                    continue
                m = re.search(pat, line, re.I)
                if not m:
                    continue
                before = line[max(0, m.start() - 60):m.start()]
                if NEUTRAL.search(before) or line.strip().endswith("?"):
                    continue
                found[flag] = f"{name}: {' '.join(line.strip().split())[:160]}"
    return found


def street_key(addr):
    a = (addr or "").split(",")[0].lower()
    a = re.sub(r"\b(street|st)\b\.?", "st", a)
    a = re.sub(r"\b(avenue|ave)\b\.?", "ave", a)
    a = re.sub(r"\b(road|rd)\b\.?", "rd", a)
    a = re.sub(r"\b(drive|dr)\b\.?", "dr", a)
    a = re.sub(r"\b(lane|ln)\b\.?", "ln", a)
    a = re.sub(r"\b(court|ct)\b\.?", "ct", a)
    return " ".join(re.sub(r"[^a-z0-9 ]", " ", a).split())


def duplicates(rows):
    by = {}
    for r in rows:
        k = (street_key(r.get("address")), (r.get("state") or "").upper())
        if k[0] and re.match(r"\d", k[0]):
            by.setdefault(k, []).append(r["lead_id"])
    return {lid: ids for ids in by.values() if len(ids) > 1 for lid in ids}


def load_log():
    return list(csv.DictReader(open(LOG))) if os.path.exists(LOG) else []


def raise_handoff(lead_id, flag, ev):
    _, kind, owner, ask = FLAGS[flag] if flag in FLAGS else (None, "request", "researcher", "")
    if flag == "duplicate":
        kind, owner, ask = "request", "researcher", ev
        ev = ""
    text = f"[red flag: {flag}] {ask}" + (f" Evidence: {ev}" if ev else "")
    r = subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "handoffs.py"), "add", "--from", DETECTOR, "--to", owner,
                        "--lead", lead_id, "--kind", kind, "--ask", text[:590]], capture_output=True, text=True)
    out = (r.stdout + r.stderr).strip()
    m = re.search(r"\b(H-\d+)\b", out)
    return m.group(1) if m else out[:80]


def main():
    raise_ = "--raise" in sys.argv
    only = sys.argv[sys.argv.index("--lead") + 1] if "--lead" in sys.argv else None
    rows = [r for r in leads() if r.get("stage") not in ("Dead", "Paid") and (not only or r["lead_id"] == only)]
    seen = {(x["lead_id"], x["flag"], x["evidence"].split(":")[0]) for x in load_log()}
    dup = duplicates(leads())
    new_log, total, new = [], 0, 0
    for r in rows:
        lid = r["lead_id"]
        flags = evidence(lid)
        if lid in dup:
            flags["duplicate"] = "The same property is also on " + ", ".join(x for x in dup[lid] if x != lid) + ": keep one lead, merge the other's files, never contact the family twice."
        for flag, ev in sorted(flags.items()):
            total += 1
            key = (lid, flag, ev.split(":")[0])
            is_new = key not in seen
            print(f"{'NEW ' if is_new else '    '}{lid}  {flag}  {ev}")
            if is_new and raise_:
                h = raise_handoff(lid, flag, ev)
                new_log.append({"date": datetime.date.today().isoformat(), "lead_id": lid, "flag": flag, "evidence": ev[:200], "handoff": h})
                new += 1
    if new_log:
        exists = os.path.exists(LOG)
        with open(LOG, "a", newline="") as f:
            w = csv.DictWriter(f, fieldnames=LOG_COLS)
            if not exists:
                w.writeheader()
            w.writerows(new_log)
    print(f"red flags: {total} on {len(rows)} active leads" + (f"; {new} new raised as handoffs" if raise_ else " (list only; --raise to hand them off)"))


if __name__ == "__main__":
    main()
