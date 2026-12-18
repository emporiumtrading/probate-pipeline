#!/usr/bin/env python3
"""Send controls shared by scripts/send_letter.py, scripts/send_email.py and scripts/send_gate.py (owner request
2026-12-18). They only ever stop a send; nothing here can let one through that another check refused.

1. Emergency stop. Nothing is mailed or emailed while either holds:
   - the owner's Stop sending switch on the dashboard is on. The runner passes it in SEND_FREEZE (its reason) from
     the owner's saved settings, which no worker or Hermes can write;
   - pipeline/send-freeze.csv has a row dated after the owner's last Resume (the runner passes SEND_RESUME_AT).
     Any worker or Hermes may add a row, for example on a complaint, a cease-and-desist letter or a legal question,
     with `python3 scripts/send_controls.py freeze --by <worker> --reason "..."`. Only the owner's Resume on the
     dashboard lifts it. Rows are never deleted.
2. Per-recipient limits: one person or firm often appears on many leads (one probate attorney handles many estates).
   Outreach to the same recipient across all leads: at most 1 in 7 days and 4 in 30 days. Buyers: at most 2 in 7 days.
   Business email to the company's own vendors (quote requests, title, inspectors) is not counted.
   Every send is recorded in pipeline/recipient-log.csv.
3. Fresh compliance: a Compliance Officer PASS older than 30 days no longer counts. The letter goes back for review.

  python3 scripts/send_controls.py status                    # is sending frozen, and why
  python3 scripts/send_controls.py freeze --by compliance-officer --reason "Cease-and-desist from estate attorney, fl-..."
  python3 scripts/send_controls.py recipient --name "Jane Roe, Esq." --line1 "1 Main St" [--email x@y.com] [--kind family]
"""
import argparse
import csv
import datetime
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FREEZE = os.path.join(ROOT, "pipeline", "send-freeze.csv")
RLOG = os.path.join(ROOT, "pipeline", "recipient-log.csv")
FREEZE_COLS = ["date_utc", "by", "reason"]
RLOG_COLS = ["date", "kind", "channel", "recipient_key", "recipient", "lead_or_market", "item"]
LIMITS = {"family": [(7, 1), (30, 4)], "buyer": [(7, 2)]}   # (days, most sends) per recipient
PASS_MAX_DAYS = 30
BANNED = re.compile(r"(?<![\d-])\d{9,19}(?![\d-])|\b(routing|iban|swift|account\s*(no|number|#)|password|api[\s_-]?key|secret|token)\b", re.I)


def _now():
    return datetime.datetime.now(datetime.timezone.utc)


def _when(s):
    try:
        d = datetime.datetime.fromisoformat(str(s).strip().replace("Z", "+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=datetime.timezone.utc)
    except ValueError:
        return None


def freeze_reason(outreach=True):
    """Why sending is stopped right now, or '' when it isn't. The owner's switch stops everything; a worker's freeze
    stops outreach (families, estates, buyers) but not business email to the company's own vendors (outreach=False),
    so the attorney or title company dealing with the problem can still be reached."""
    owner = (os.environ.get("SEND_FREEZE") or "").strip()
    if owner:
        return f"the owner's Stop sending switch is on ({owner})"
    if not outreach:
        return ""
    resume = _when(os.environ.get("SEND_RESUME_AT", "")) if os.environ.get("SEND_RESUME_AT") else None
    if os.path.exists(FREEZE):
        active = [r for r in csv.DictReader(open(FREEZE)) if _when(r.get("date_utc", "")) and (not resume or _when(r["date_utc"]) > resume)]
        if active:
            r = active[-1]
            return f"sending was stopped by {r.get('by') or 'a worker'} on {r['date_utc'][:10]} ({r.get('reason', '')}); only the owner's Resume on the dashboard lifts it"
    return ""


def worker_freeze_reason():
    """Only the stops workers set (pipeline/send-freeze.csv) since the owner's last Resume, for the dashboard."""
    saved = os.environ.pop("SEND_FREEZE", None)
    try:
        return freeze_reason()
    finally:
        if saved is not None:
            os.environ["SEND_FREEZE"] = saved


def freeze(by, reason):
    reason = " ".join(str(reason or "").split())[:300]
    if not reason:
        raise SystemExit("REFUSED: give a --reason")
    if BANNED.search(reason):
        raise SystemExit("REFUSED: the reason looks like bank details or a secret")
    new = not os.path.exists(FREEZE)
    with open(FREEZE, "a", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FREEZE_COLS)
        if new:
            w.writeheader()
        w.writerow({"date_utc": _now().isoformat(timespec="seconds"), "by": by, "reason": reason})
    print(f"sending stopped: {reason}. Only the owner's Resume on the dashboard lifts it.")


def recipient_key(name="", line1="", email=""):
    """One key per person or firm: the email address, else the name (without titles) plus street number and name."""
    if email and "@" in email:
        return "email:" + email.strip().lower()
    n = re.sub(r"\([^)]*\)", " ", (name or "").lower()).split(",")[0]   # "Jane Roe, Esq. (Reg. 123)" -> "jane roe"
    n = re.sub(r"\b(esq|esquire|jr|sr|ii|iii|pa|p\.a|pllc|llc|llp|pc|p\.c|attorney|atty|the|law|office|offices|of|firm|group|mr|mrs|ms|dr)\b\.?", " ", n)
    n = " ".join(re.sub(r"[^a-z ]", " ", n).split())
    street = " ".join(re.sub(r"[^a-z0-9 ]", " ", (line1 or "").lower()).split()[:3])
    return f"addr:{n}|{street}" if (n or street) else ""


def recent(key, days):
    if not key or not os.path.exists(RLOG):
        return 0
    since = (datetime.date.today() - datetime.timedelta(days=days - 1)).isoformat()
    return sum(1 for r in csv.DictReader(open(RLOG)) if r.get("recipient_key") == key and (r.get("date") or "") >= since)


def recipient_problems(kind, key):
    why = []
    for days, most in LIMITS.get(kind, []):
        n = recent(key, days)
        if n >= most:
            why.append(f"this recipient already got {n} of our {kind} messages in the last {days} days (limit {most}); "
                       + ("wait, or cover their estates in one letter" if kind == "family" else "wait before sending them another"))
    return why


def log_send(kind, channel, key, recipient, about, item):
    new = not os.path.exists(RLOG)
    with open(RLOG, "a", newline="") as f:
        w = csv.DictWriter(f, fieldnames=RLOG_COLS)
        if new:
            w.writeheader()
        w.writerow({"date": datetime.date.today().isoformat(), "kind": kind, "channel": channel, "recipient_key": key,
                    "recipient": (recipient or "")[:120], "lead_or_market": about, "item": (item or "")[:120]})


def latest_pass_age(text):
    """Days since the newest dated Compliance Officer review heading, or None when no dated review exists."""
    dates = re.findall(r"(?m)^#+\s*(\d{4}-\d{2}-\d{2})\b[^\n]*\breview\b", text)
    if not dates:
        return None
    return (datetime.date.today() - datetime.date.fromisoformat(max(dates))).days


def main():
    p = argparse.ArgumentParser(description="Send controls")
    sp = p.add_subparsers(dest="cmd", required=True)
    sp.add_parser("status")
    x = sp.add_parser("freeze"); x.add_argument("--by", required=True); x.add_argument("--reason", required=True)
    x = sp.add_parser("recipient"); x.add_argument("--name", default=""); x.add_argument("--line1", default="")
    x.add_argument("--email", default=""); x.add_argument("--kind", default="family")
    a = p.parse_args()
    if a.cmd == "status":
        r = freeze_reason()
        print(f"FROZEN: {r}" if r else "sending allowed")
        sys.exit(1 if r else 0)
    if a.cmd == "freeze":
        freeze(a.by, a.reason)
        return
    k = recipient_key(a.name, a.line1, a.email)
    w = recipient_problems(a.kind, k)
    print(f"{k}: " + ("; ".join(w) if w else "within limits"))
    sys.exit(1 if w else 0)


if __name__ == "__main__":
    main()
