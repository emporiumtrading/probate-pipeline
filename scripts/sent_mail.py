#!/usr/bin/env python3
"""Keep a copy of every email the system sent (owner request 2026-12-01: transparency on emails to attorneys).

For each row in pipeline/outbound-log.csv sent by email with a Resend id ("resend id <id>" in `evidence`) and no
saved copy yet, read the sent email back from Resend (GET /emails/<id>) and save it:
  - email about a family's lead (lead_id is in the tracker): leads/<lead_id>/sent/<date>-<id8>.md
  - business email (attorneys we may hire, title companies, inspectors, buyers): network/sent/<date>-<id8>.md
and write pipeline/sent-mail.csv (date, lead_or_market, role, to_name, subject, status, file) for the dashboard.
Needs no AI; the runner calls it before the engines. Never sends anything.
"""
import csv
import json
import os
import re
import sys
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "pipeline", "outbound-log.csv")
INDEX = os.path.join(ROOT, "pipeline", "sent-mail.csv")
COLS = ["date", "lead_or_market", "role", "to", "to_name", "subject", "last_event", "file", "resend_id"]


def call(path):
    req = urllib.request.Request("https://api.resend.com" + path, headers={
        "Authorization": f"Bearer {os.environ['RESEND_API_KEY']}", "User-Agent": "probate-pipeline-runner"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def main():
    rows = list(csv.DictReader(open(OUT))) if os.path.exists(OUT) else []
    tracked = {r["lead_id"] for r in csv.DictReader(open(os.path.join(ROOT, "pipeline", "deal-tracker.csv")))}
    index = {r["resend_id"]: r for r in (csv.DictReader(open(INDEX)) if os.path.exists(INDEX) else [])}
    key = os.environ.get("RESEND_API_KEY")
    saved = refreshed = 0
    for o in rows:
        m = re.search(r"resend id ([0-9a-f-]{20,})", o.get("evidence") or "", re.I)
        if not m or (o.get("channel") or "").lower() != "email":
            continue
        rid = m.group(1)
        if rid in index and os.path.exists(os.path.join(ROOT, index[rid]["file"])) and index[rid].get("last_event") in ("delivered", "opened", "clicked", "bounced", "complained"):
            continue
        if not key:
            print("sent_mail: no RESEND_API_KEY; copies not refreshed")
            break
        try:
            e = call(f"/emails/{rid}")
        except urllib.error.HTTPError as err:
            print(f"sent_mail: Resend answered {err.code} for {rid[:8]}")
            continue
        lead = o.get("lead_id") or ""
        day = (e.get("created_at") or o.get("date") or "")[:10]
        rel = (os.path.join("leads", lead, "sent") if lead in tracked else os.path.join("network", "sent"))
        os.makedirs(os.path.join(ROOT, rel), exist_ok=True)
        fn = os.path.join(rel, f"{day}-{rid[-12:]}.md")   # the end of the id: ids sent together share their start (2026-12-01)
        body = e.get("text") or re.sub(r"<[^>]+>", " ", e.get("html") or "")
        body = re.sub(r"\n{3,}", "\n\n", body).strip()
        to = ", ".join(e.get("to") or [])
        new = not os.path.exists(os.path.join(ROOT, fn))
        open(os.path.join(ROOT, fn), "w").write(
            f"# Sent {e.get('created_at', day)}\n\n- To: {to}\n- From: {e.get('from', '')}\n- Subject: {e.get('subject', '')}\n"
            f"- Delivery: {e.get('last_event', 'unknown')}\n- About: {lead} ({o.get('recipient_role', '')}), by {o.get('produced_by', '')}\n"
            f"- Resend id: {rid}\n\n## Message as sent\n\n{body}\n")
        name = (re.match(r"\s*([^<]+?)\s*<", to) or [None, ""])[1]
        if not name:   # a bare address: name the attorney from the candidates file
            addr = re.sub(r".*<|>.*", "", to).strip().lower()
            ap = os.path.join(ROOT, "pipeline", "attorney-candidates.csv")
            name = next((f"{a['name']}, {a['firm']}".strip(", ") for a in (csv.DictReader(open(ap)) if os.path.exists(ap) else [])
                         if (a.get("email") or "").strip().lower() == addr), "")
        index[rid] = {"date": day, "lead_or_market": lead, "role": o.get("recipient_role", ""), "to": to, "to_name": name,
                      "subject": e.get("subject", ""), "last_event": e.get("last_event", ""), "file": fn, "resend_id": rid}
        saved += new
        refreshed += not new
    with open(INDEX, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLS)
        w.writeheader()
        w.writerows(sorted(index.values(), key=lambda r: r["date"], reverse=True))
    print(f"sent_mail: {saved} new copies saved, {refreshed} delivery statuses refreshed, {len(index)} emails on record")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"sent_mail: failed ({type(e).__name__}: {str(e)[:150]})")
        sys.exit(0)
