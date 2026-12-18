#!/usr/bin/env python3
"""Last check before anything is mailed or emailed to a family (owner request 2026-11-27).

Letters and emails are sent by the Communications worker calling Lob or Resend directly, so this script is the
mechanical gate it must run immediately before each send. It prints PASS or HOLD with every reason and exits 0 only
on PASS. It never sends anything itself and never loosens a rule; the Compliance Officer's own review still applies.

  python3 scripts/send_gate.py <lead_id> [--first]      # --first: this is the first contact with the family

Checks: the lead exists and isn't stopped or dead; its market is live, outreach_allowed and attorney_approved; the
lead type is switched on; the state's rules are researched (legal/state-rules.csv) and, where a licence is needed or
unknown, the market is licensed or partnered; the 90-day wait (and 12 months for tax-delinquent leads) has passed;
tax-delinquent leads have known tax-sale rules; the recipient's address isn't on the stop list; the Compliance
Officer logged a PASS for this lead within the last 30 days (scripts/send_controls.py).

Owner override (owner decision 2026-12-13): when the owner approved one send for this lead with the Approve button
on the dashboard (web/approvals.js; the runner hands the approvals over in OWNER_APPROVALS_FILE, read from the
database, which no worker or Hermes can write), the other reasons are lifted for one send within 7 days of the
approval. Never lifted: the family asked us to stop, a Dead or Paid lead, the stop list, a licence state that isn't
licensed or partnered.
"""
import csv
import datetime
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import state_rules  # noqa: E402
import owner_review  # noqa: E402


def months_after(d, m):
    y, mo = divmod(d.month - 1 + m, 12)
    return datetime.date(d.year + y, mo + 1, min(d.day, 28))


HARD = re.compile(r"asked us to stop|^lead is |licence may be needed|on the stop list|no lead .* in the tracker")


VERDICT = re.compile(r"(?im)^(?:#+[^\n]*\breview\b[^\n]*?[,:\-]\s*(PASS|HOLD)\s*$|\s*(?:verdict|result)\s*:\s*(PASS|HOLD)\b|\s*(?:[-*]\s*)?(PASS|HOLD)\b)")


def compliance_verdict(text):
    """The latest Compliance Officer verdict in a compliance log: 'PASS', 'HOLD' or ''. Only a review heading ending in
    its verdict, a 'Verdict: X' line or a line starting with the verdict counts, so 'Fix before PASS: ...' is not a
    PASS (found 2026-12-13: that wording made 11 held letters look passed)."""
    last = ""
    for m in VERDICT.finditer(text):
        last = (m.group(1) or m.group(2) or m.group(3)).upper()
    return last


def override_for(lead_id):
    """The owner's unused approval of one send for this lead (within 7 days), or None."""
    f = os.environ.get("OWNER_APPROVALS_FILE", "")
    try:
        rows = __import__("json").load(open(f)) if f else []
    except (OSError, ValueError):
        return None
    now = datetime.datetime.now(datetime.timezone.utc)
    sent = []
    op = os.path.join(ROOT, "pipeline", "outbound-log.csv")
    if os.path.exists(op):
        sent = [o.get("date", "")[:10] for o in csv.DictReader(open(op)) if o.get("lead_id") == lead_id and (o.get("status") or "").lower() == "sent"]
    for a in rows:
        if a.get("lead_id") != lead_id:
            continue
        at = datetime.datetime.fromisoformat(a["approved_at"].replace("Z", "+00:00"))
        if now - at > datetime.timedelta(days=7):
            continue
        if any(d >= at.date().isoformat() for d in sent):   # one send: used once anything went out to this lead since
            continue
        return a
    return None


def gate(lead_id, first):
    why = _gate(lead_id, first)
    if why and not any(HARD.search(w) for w in why):
        ov = override_for(lead_id)
        if ov:
            return []
    return why


def _gate(lead_id, first):
    cfg = open(os.path.join(ROOT, "config.yaml")).read()
    trk = {r["lead_id"]: r for r in csv.DictReader(open(os.path.join(ROOT, "pipeline", "deal-tracker.csv")))}
    r = trk.get(lead_id)
    if not r:
        return [f"no lead {lead_id} in the tracker"]
    why = []
    st, county, ltype = r["state"].upper(), r["county"], (r.get("lead_type") or "probate").strip()
    if (r.get("dnc_or_stop") or "").strip().lower() not in ("", "no", "false", "0"):
        why.append("the family asked us to stop (dnc_or_stop)")
    if r.get("stage") in ("Dead", "Paid"):
        why.append(f"lead is {r['stage']}")
    # market
    mk = None
    for blk in cfg.split("\nexpansion_queue")[0].split("\n  - id: ")[1:]:
        mid, _, body = blk.partition("\n")
        mid, body = mid.strip(), "\n" + body
        if re.search(rf"\n?    state: {st}\b", body) and re.search(rf"    county: {re.escape(county)}\b", body):
            mk = (mid, body)
    if not mk:
        why.append(f"{county}, {st} is not a live market")
    else:
        mid, body = mk
        if not re.search(r"    outreach_allowed: true", body):
            why.append(f"{mid}: outreach_allowed is not true")
        if not re.search(r"    attorney_approved: \d{4}-", body):
            # Owner review (owner decision 2026-12-01): the owner's approval of this exact letter stands in for the
            # market attorney's approval of the templates, from owner_review.starts_on.
            if owner_review.active(mid, cfg):
                if not owner_review.owner_approved(lead_id):
                    why.append(f"{mid}: owner review: waiting for the owner to approve this letter (dashboard → Your queues)")
            else:
                on, day = owner_review.settings(cfg)
                why.append(f"{mid}: no attorney_approved date" + (f" (owner review starts {day})" if on and day else ""))
    # lead type
    lt = re.search(r"\nlead_types:[^\n]*\n((?:  [^\n]*\n)+)", cfg)
    on = {k for k, v in re.findall(r"^  (\w+):\s*(true|false)", lt.group(1) if lt else "", re.M) if v == "true"}
    if ltype not in on:
        why.append(f"lead type {ltype} is switched off")
    # state rules
    rule = {x["state"]: x for x in state_rules.load()}.get(st, {})
    if rule.get("rules_status", "not_started") == "not_started":
        why.append(f"{st} rules not researched yet (legal/state-rules.csv)")
    if rule.get("wholesale_license", "unknown") in ("yes", "threshold", "unknown") and mk and not re.search(r"licensed_or_partnered: true", mk[1]):
        why.append(f"{st}: a licence may be needed to wholesale ({rule.get('wholesale_license', 'unknown')}) and this market isn't licensed_or_partnered")
    if ltype == "tax_delinquent_inherited" and rule.get("tax_sale_type", "unknown") == "unknown":
        why.append(f"{st}: tax-sale rules unknown, so tax-delinquent letters wait")
    # waits after death (first contact only)
    if first:
        wait = int((re.search(r"min_days_after_death:\s*(\d+)", cfg) or [None, "90"])[1])
        m = re.search(r"\d{4}-\d{2}-\d{2}", r.get("date_of_death") or "")
        f = re.search(r"\d{4}-\d{2}-\d{2}", r.get("filing_date") or "")
        today = datetime.date.today()
        base = m or f
        if not base:
            why.append("no date of death or filing date")
        elif today < datetime.date.fromisoformat(base.group(0)) + datetime.timedelta(days=wait):
            why.append(f"{wait}-day wait after death not over")
        if ltype == "tax_delinquent_inherited":
            months = int((re.search(r"tax_delinquent_min_months_after_death:\s*(\d+)", cfg) or [None, "12"])[1])
            if not m:
                why.append("tax-delinquent lead with no known date of death")
            elif today < months_after(datetime.date.fromisoformat(m.group(0)), months):
                why.append(f"{months}-month wait after death not over")
    # stop list (by address)
    addr = (r.get("address") or "").split(",")[0].strip().lower()
    sp = os.path.join(ROOT, "pipeline", "stop-list.csv")
    for s in (csv.DictReader(open(sp)) if os.path.exists(sp) else []):
        if addr and addr in (s.get("address_or_email") or "").lower():
            why.append("property address is on the stop list")
    # compliance PASS on file
    cl = os.path.join(ROOT, "leads", lead_id, "compliance-log.md")
    v = compliance_verdict(open(cl).read()) if os.path.exists(cl) else ""
    if v != "PASS":
        why.append("no Compliance Officer PASS in leads/<id>/compliance-log.md" + (" (latest review: HOLD)" if v == "HOLD" else ""))
    else:
        import send_controls
        age = send_controls.latest_pass_age(open(cl).read())
        if age is not None and age > send_controls.PASS_MAX_DAYS:
            why.append(f"the Compliance Officer's PASS is {age} days old (over {send_controls.PASS_MAX_DAYS}); the letter needs a fresh review")
    return why


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    if not a:
        sys.exit(__doc__)
    w = gate(a[0], "--first" in sys.argv)
    ov = override_for(a[0]) if not w and _gate(a[0], "--first" in sys.argv) else None
    tag = f" (owner override {ov['id']}: one send approved on the dashboard)" if ov else (" (owner-approved letter, owner review)" if owner_review.owner_approved(a[0]) else "")
    print(("PASS" + tag) if not w else "HOLD\n- " + "\n- ".join(w))
    sys.exit(0 if not w else 1)
