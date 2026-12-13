#!/usr/bin/env python3
"""The only way a letter is mailed (owner decision 2026-12-13): prints and mails one letter through Lob, after every check.

  python3 scripts/send_letter.py --lead <lead_id> --body-file <letter.txt> --item "<what it is, e.g. Letter 1 to counsel>" \\
      --to-name "<recipient>" [--to-company "<firm>"] --to-line1 "<street>" [--to-line2 "<suite>"] \\
      --to-city "<city>" --to-state <ST> --to-zip <zip> --role "<recipient role>" --by <worker> \\
      --compliance "PASS: <why>" [--first] [--check]

Refuses to mail (exit 1, nothing sent) when:
  - scripts/send_gate.py says HOLD for the lead (market live, owner review approval or attorney_approved, the 90-day
    wait, stop list, licence states, Compliance PASS on file, ...), or the owner's one-off approval doesn't cover it;
  - the recipient's address or name is on pipeline/stop-list.csv;
  - the letter holds a phone number, the business phone, a 'Phone:' line, or anything unfinished: a [bracketed]
    placeholder, '__', 'DRAFT', 'TODO' (a date line written as 2026-11-__ is filled with today's date);
  - the same letter (--item) was already mailed for this lead, or 20 letters were already mailed today;
  - Lob's address check doesn't call the address deliverable;
  - compliance doesn't start with PASS, or LOB_API_KEY is missing.
On success it mails black-and-white first class with the address on an added cover page, from the business address
(scripts/lob_from.py), logs one row in pipeline/outbound-log.csv (channel mail, the Lob letter id and expected
delivery date), keeps the exact text in leads/<id>/sent/, and moves the lead from "Outreach drafted" to
"Outreach sent" in pipeline/deal-tracker.csv.
"""
import argparse
import base64
import csv
import datetime
import hashlib
import html
import json
import os
import re
import sys
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from send_email import PHONE, business  # noqa: E402

MAX_PER_DAY = 20
UNFINISHED = re.compile(r"\[[^\]\n]{1,200}\]|_{2,}|\bDRAFTS?\b|\bTODO\b|\bTBD\b|\bXXX+\b")
DATE_BLANK = re.compile(r"(?m)^[ \t]*\d{4}-\d{2}-_+[ \t]*$")
OUT = os.path.join(ROOT, "pipeline", "outbound-log.csv")


def lob(key, path, payload, idem=None):
    h = {"Authorization": "Basic " + base64.b64encode((key + ":").encode()).decode(), "Content-Type": "application/json",
         "User-Agent": "probate-pipeline-runner"}
    if idem:
        h["Idempotency-Key"] = idem
    req = urllib.request.Request("https://api.lob.com/v1/" + path, method="POST", data=json.dumps(payload).encode(), headers=h)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def finish(body):
    today = datetime.date.today()
    return DATE_BLANK.sub(today.strftime("%B %-d, %Y"), body).strip() + "\n"


def problems(a, body):
    why = []
    b = business()
    for m in PHONE.finditer(body):
        why.append(f"phone number in the letter: {m.group(0).strip()} (never a phone number)")
    ph = re.sub(r"\D", "", b["phone"])[-10:]
    if len(ph) == 10 and ph in re.sub(r"\D", "", body):
        why.append("the business phone number is in the letter")
    if re.search(r"(?im)^\s*(phone|tel|cell|mobile|call)\s*[:.]", body):
        why.append("a phone line ('Phone:', 'Tel:' ...) is in the letter")
    for m in UNFINISHED.finditer(body):
        why.append(f"unfinished text in the letter: {m.group(0)[:80]}")
    if len(body) > 8000:
        why.append("the letter is too long for one mailing (over 8,000 characters)")
    if not (a.compliance or "").strip().upper().startswith("PASS"):
        why.append("compliance must start with PASS")
    # the family send gate, always: every letter is outreach about a family's lead
    trk = {r["lead_id"] for r in csv.DictReader(open(os.path.join(ROOT, "pipeline", "deal-tracker.csv")))}
    if a.lead not in trk:
        why.append(f"no lead {a.lead} in pipeline/deal-tracker.csv")
    else:
        import send_gate
        why += [f"send gate: {w}" for w in send_gate.gate(a.lead, a.first)]
    # stop list: the recipient, as well as the property (the gate checks the property)
    sp = os.path.join(ROOT, "pipeline", "stop-list.csv")
    who = " ".join([a.to_name, a.to_company or "", a.to_line1]).lower()
    for s in (csv.DictReader(open(sp)) if os.path.exists(sp) else []):
        v = (s.get("address_or_email") or "").strip().lower()
        if v and (v in who or a.to_line1.lower() in v):
            why.append("the recipient is on the stop list")
    # once per letter, and a daily ceiling
    sent = [o for o in (csv.DictReader(open(OUT)) if os.path.exists(OUT) else []) if o.get("channel") == "mail" and (o.get("status") or "").lower() == "sent"]
    if any(o.get("lead_id") == a.lead and (o.get("item") or "").strip().lower() == a.item.strip().lower() for o in sent):
        why.append(f"'{a.item}' was already mailed for {a.lead}")
    if sum(1 for o in sent if o.get("date") == datetime.date.today().isoformat()) >= MAX_PER_DAY:
        why.append(f"{MAX_PER_DAY} letters already mailed today")
    if not re.fullmatch(r"[A-Za-z]{2}", a.to_state or "") or not re.fullmatch(r"\d{5}(-\d{4})?", a.to_zip or ""):
        why.append("the recipient's state must be 2 letters and the ZIP 5 digits")
    return why


def page(body):
    paras = "".join(f"<p>{html.escape(p).replace(chr(10), '<br>')}</p>" for p in re.split(r"\n\s*\n", body.strip()))
    return ("<html><head><meta charset='utf-8'><style>body{margin:0}.page{padding:0.9in 1in;font-family:Georgia,serif;"
            "font-size:11.5pt;line-height:1.45;color:#000}p{margin:0 0 0.9em}</style></head>"
            f"<body><div class='page'>{paras}</div></body></html>")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for x in ("--lead", "--body-file", "--item", "--to-name", "--to-line1", "--to-city", "--to-state", "--to-zip", "--role", "--by", "--compliance"):
        p.add_argument(x, required=True)
    p.add_argument("--to-company", default="")
    p.add_argument("--to-line2", default="")
    p.add_argument("--first", action="store_true")
    p.add_argument("--check", action="store_true", help="run every check (and Lob's address check if a key is set), mail nothing")
    a = p.parse_args()
    body = finish(open(a.body_file).read())
    why = problems(a, body)
    key = os.environ.get("LOB_API_KEY")
    if key and not why:
        try:
            v = lob(key, "us_verifications", {"primary_line": a.to_line1, "secondary_line": a.to_line2, "city": a.to_city,
                                              "state": a.to_state.upper(), "zip_code": a.to_zip})
            if v.get("deliverability") not in ("deliverable", "deliverable_unnecessary_unit"):
                why.append(f"Lob says the address is {v.get('deliverability')}: check it before mailing")
        except urllib.error.HTTPError as e:
            why.append(f"Lob address check failed: {e.code} {e.read()[:200]!r}")
    if why:
        print("NOT MAILED\n- " + "\n- ".join(why))
        sys.exit(1)
    if a.check:
        print("OK to mail (check only, nothing mailed)" + ("" if key else "; Lob's address check runs only where LOB_API_KEY is set"))
        return
    if not key:
        print("NOT MAILED\n- no LOB_API_KEY on this job")
        sys.exit(1)
    import lob_from
    to = {"name": a.to_name[:40], "address_line1": a.to_line1, "address_line2": a.to_line2 or None, "address_city": a.to_city,
          "address_state": a.to_state.upper(), "address_zip": a.to_zip, "address_country": "US"}
    if a.to_company:
        to["company"] = a.to_company[:40]
    idem = hashlib.sha256(f"{a.lead}|{a.item}|{body}".encode()).hexdigest()[:64]
    try:
        r = lob(key, "letters", {"description": f"{a.lead} {a.item}"[:255], "to": {k: v for k, v in to.items() if v}, "from": lob_from.lob_from(),
                                 "file": page(body), "color": False, "double_sided": True, "use_type": "marketing",
                                 "address_placement": "insert_blank_page", "mail_type": "usps_first_class",
                                 "metadata": {"lead": a.lead[:500]}}, idem)
    except urllib.error.HTTPError as e:
        print(f"NOT MAILED\n- Lob refused: {e.code} {e.read()[:300]!r}")
        sys.exit(1)
    today = datetime.date.today().isoformat()
    with open(OUT, "a", newline="") as f:
        csv.writer(f).writerow([today, a.lead, a.item, "mail", a.role, a.by, a.compliance, "sent",
                                f"lob letter {r.get('id')}, expected delivery {r.get('expected_delivery_date', '?')}"])
    d = os.path.join(ROOT, "leads", a.lead, "sent")
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, f"{today}-{re.sub(r'[^a-z0-9]+', '-', a.item.lower()).strip('-')[:40]}.md"), "w") as f:
        f.write(f"Mailed {today} by Lob ({r.get('id')}) to {a.to_name}, {a.to_company + ', ' if a.to_company else ''}{a.to_line1}"
                f"{', ' + a.to_line2 if a.to_line2 else ''}, {a.to_city}, {a.to_state.upper()} {a.to_zip}\n\n{body}")
    tp = os.path.join(ROOT, "pipeline", "deal-tracker.csv")
    rows = list(csv.DictReader(open(tp)))
    for row in rows:
        if row["lead_id"] == a.lead:
            if row["stage"] == "Outreach drafted":
                row["stage"] = "Outreach sent"
            row["last_touch_date"] = today
            row["touch_count"] = str(int(row.get("touch_count") or 0) + 1)
    with open(tp, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print(f"MAILED lob letter {r.get('id')}, expected delivery {r.get('expected_delivery_date', '?')}")


if __name__ == "__main__":
    main()
