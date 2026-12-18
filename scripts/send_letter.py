#!/usr/bin/env python3
"""The only way a letter is mailed (owner decisions 2026-12-13): prints and mails one letter through Lob, after every check.

Family letter (outreach about a lead):
  python3 scripts/send_letter.py --lead <lead_id> --body-file <letter.txt> --item "<e.g. Letter 1 to counsel>" \\
      --to-name "<recipient>" [--to-company "<firm>"] --to-line1 "<street>" [--to-line2 "<suite>"] \\
      --to-city "<city>" --to-state <ST> --to-zip <zip> --role "<recipient role>" --by <worker> \\
      --compliance "PASS: <why>" [--first] [--check]
Buyer introduction (business mail to a cash buyer in pipeline/buyers/buyers.csv):
  python3 scripts/send_letter.py --buyer <buyer_id> --body-file <letter.txt> --item "Buyer intro 1" --by buyer-list \\
      --compliance "PASS: <why>" [--to-name ...] [--check]
  The address is the buyer's mailing_address from buyers.csv (or --to-line1/--to-city/--to-state/--to-zip), read and
  standardised by Lob's address check. {name} in the letter is replaced with the buyer's name.

Refuses to mail (exit 1, nothing sent) when:
  - family letters: scripts/send_gate.py says HOLD for the lead (market live, owner review approval or
    attorney_approved, the 90-day wait, stop list, licence states, Compliance PASS on file, ...), or the owner's
    one-off approval doesn't cover it;
  - buyer letters: the buyer is marked stop, or the letter names a street address of one of our leads (never market a
    property before it's under contract);
  - the recipient's address or name is on pipeline/stop-list.csv;
  - the letter holds a phone number, the business phone, a 'Phone:' line, or anything unfinished: a [bracketed]
    placeholder, '__', 'DRAFT', 'TODO' (a date line written as 2026-11-__ is filled with today's date);
  - the same letter (--item) was already mailed to this lead or buyer, or today's ceiling is reached (20 family
    letters, 50 buyer letters);
  - sending is stopped (the owner's Stop sending switch, or a worker's freeze in pipeline/send-freeze.csv), or the same
    recipient already got the most letters allowed in 7 or 30 days (scripts/send_controls.py);
  - Lob's address check doesn't call the address deliverable;
  - compliance doesn't start with PASS, or LOB_API_KEY is missing.
On success it mails black-and-white first class with the address on an added cover page, from the business address
(scripts/lob_from.py), and logs one row in pipeline/outbound-log.csv (channel mail, the Lob letter id and expected
delivery date). Family letters: the exact text goes to leads/<id>/sent/ and the lead moves from "Outreach drafted"
to "Outreach sent"; the logged compliance note says "gate PASS" (QA requires it). Buyer letters: the exact text goes
to pipeline/buyers/sent/ and the buyer row gets intro_status sent, status contacted, last_contact and next_followup.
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

MAX_PER_DAY = {"family": 20, "buyer": 50}
FOLLOWUP_DAYS = 14
UNFINISHED = re.compile(r"\[[^\]\n]{1,200}\]|_{2,}|\bDRAFTS?\b|\bTODO\b|\bTBD\b|\bXXX+\b")
DATE_BLANK = re.compile(r"(?m)^[ \t]*\d{4}-\d{2}-_+[ \t]*$")
OUT = os.path.join(ROOT, "pipeline", "outbound-log.csv")
BUYERS = os.path.join(ROOT, "pipeline", "buyers", "buyers.csv")
TRACKER = os.path.join(ROOT, "pipeline", "deal-tracker.csv")


def lob(key, path, payload, idem=None):
    h = {"Authorization": "Basic " + base64.b64encode((key + ":").encode()).decode(), "Content-Type": "application/json",
         "User-Agent": "probate-pipeline-runner"}
    if idem:
        h["Idempotency-Key"] = idem
    req = urllib.request.Request("https://api.lob.com/v1/" + path, method="POST", data=json.dumps(payload).encode(), headers=h)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def finish(body, name=""):
    today = datetime.date.today()
    body = body.replace("{name}", name) if name else body
    return DATE_BLANK.sub(today.strftime("%B %-d, %Y"), body).strip() + "\n"


def buyer_row(bid):
    return next((r for r in csv.DictReader(open(BUYERS)) if r["buyer_id"] == bid), None) if os.path.exists(BUYERS) else None


def problems(a, body, kind):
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
    trk = list(csv.DictReader(open(TRACKER)))
    if kind == "family":
        if a.lead not in {r["lead_id"] for r in trk}:
            why.append(f"no lead {a.lead} in pipeline/deal-tracker.csv")
        else:
            import send_gate
            why += [f"send gate: {w}" for w in send_gate.gate(a.lead, a.first)]
        who_id = a.lead
    else:
        r = buyer_row(a.buyer)
        if not r:
            why.append(f"no buyer {a.buyer} in pipeline/buyers/buyers.csv")
        elif (r.get("stop") or "").strip().lower() in ("yes", "true", "1"):
            why.append(f"buyer {a.buyer} asked us to stop (stop: yes)")
        low = body.lower()
        for t in trk:
            street = (t.get("address") or "").split(",")[0].strip().lower()
            if len(street) > 6 and street in low:
                why.append(f"the letter names one of our properties ({street}); never market a property before it's under contract")
                break
        who_id = a.buyer
    # emergency stop and per-recipient limits (scripts/send_controls.py, owner request 2026-12-18)
    import send_controls
    fz = send_controls.freeze_reason()
    if fz:
        why.append(f"sending is stopped: {fz}")
    rkey = send_controls.recipient_key(" ".join(x for x in (a.to_name, a.to_company) if x), a.to_line1 or a.to_address)
    why += send_controls.recipient_problems(kind, rkey)
    # stop list: the recipient (the gate checks the property for family letters)
    sp = os.path.join(ROOT, "pipeline", "stop-list.csv")
    who = " ".join([a.to_name or "", a.to_company or "", a.to_line1 or "", a.to_address or ""]).lower()
    for s in (csv.DictReader(open(sp)) if os.path.exists(sp) else []):
        v = (s.get("address_or_email") or "").strip().lower()
        if v and (v in who or (a.to_line1 and a.to_line1.lower() in v)):
            why.append("the recipient is on the stop list")
    # once per letter, and a daily ceiling per kind
    sent = [o for o in (csv.DictReader(open(OUT)) if os.path.exists(OUT) else []) if o.get("channel") == "mail" and (o.get("status") or "").lower() == "sent"]
    if any(o.get("lead_id") == who_id and (o.get("item") or "").strip().lower() == a.item.strip().lower() for o in sent):
        why.append(f"'{a.item}' was already mailed to {who_id}")
    today = datetime.date.today().isoformat()
    n = sum(1 for o in sent if o.get("date") == today and ((o.get("recipient_role") or "").lower().startswith("buyer")) == (kind == "buyer"))
    if n >= MAX_PER_DAY[kind]:
        why.append(f"{MAX_PER_DAY[kind]} {kind} letters already mailed today")
    if a.to_line1 and (not re.fullmatch(r"[A-Za-z]{2}", a.to_state or "") or not re.fullmatch(r"\d{5}(-\d{4})?", a.to_zip or "")):
        why.append("the recipient's state must be 2 letters and the ZIP 5 digits")
    return why


def page(body):
    paras = "".join(f"<p>{html.escape(p).replace(chr(10), '<br>')}</p>" for p in re.split(r"\n\s*\n", body.strip()))
    return ("<html><head><meta charset='utf-8'><style>body{margin:0}.page{padding:0.9in 1in;font-family:Georgia,serif;"
            "font-size:11.5pt;line-height:1.45;color:#000}p{margin:0 0 0.9em}</style></head>"
            f"<body><div class='page'>{paras}</div></body></html>")


def write_csv(path, rows):
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--lead")
    g.add_argument("--buyer")
    for x in ("--body-file", "--item", "--by", "--compliance"):
        p.add_argument(x, required=True)
    for x in ("--to-name", "--to-company", "--to-line1", "--to-line2", "--to-city", "--to-state", "--to-zip", "--role"):
        p.add_argument(x, default="")
    p.add_argument("--first", action="store_true")
    p.add_argument("--check", action="store_true", help="run every check (and Lob's address check if a key is set), mail nothing")
    a = p.parse_args()
    kind = "family" if a.lead else "buyer"
    a.to_address = ""
    if kind == "family":
        miss = [x for x in ("to_name", "to_line1", "to_city", "to_state", "to_zip", "role") if not getattr(a, x)]
        if miss:
            sys.exit("send_letter: a family letter needs " + ", ".join("--" + m.replace("_", "-") for m in miss))
    else:
        r = buyer_row(a.buyer) or {}
        a.to_name = a.to_name or r.get("contact_name") or r.get("name", "")
        if r.get("contact_name") and not a.to_company:
            a.to_company = r.get("name", "")
        if not a.to_line1:
            a.to_address = (r.get("mailing_address") or "").strip()
        a.role = "buyer"
    body = finish(open(a.body_file).read(), (buyer_row(a.buyer) or {}).get("name", "") if kind == "buyer" else "")
    why = problems(a, body, kind)
    if kind == "buyer" and not a.to_line1 and not a.to_address:
        why.append(f"no mailing address for {a.buyer}")
    key = os.environ.get("LOB_API_KEY")
    to = None
    if key and not why:
        try:
            q = {"address": a.to_address} if a.to_address else {"primary_line": a.to_line1, "secondary_line": a.to_line2, "city": a.to_city,
                                                                  "state": a.to_state.upper(), "zip_code": a.to_zip}
            v = lob(key, "us_verifications", q)
            if v.get("deliverability") not in ("deliverable", "deliverable_unnecessary_unit"):
                why.append(f"Lob says the address is {v.get('deliverability')}: check it before mailing")
            else:
                c = v.get("components") or {}
                to = {"name": a.to_name[:40], "company": (a.to_company or "")[:40], "address_line1": v.get("primary_line"),
                      "address_line2": v.get("secondary_line") or "", "address_city": c.get("city"), "address_state": c.get("state"),
                      "address_zip": (c.get("zip_code") or "") + (("-" + c["zip_code_plus_4"]) if c.get("zip_code_plus_4") else ""),
                      "address_country": "US"}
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
    who_id = a.lead or a.buyer
    idem = hashlib.sha256(f"{who_id}|{a.item}|{body}".encode()).hexdigest()[:64]
    try:
        r = lob(key, "letters", {"description": f"{who_id} {a.item}"[:255], "to": {k: v for k, v in to.items() if v}, "from": lob_from.lob_from(),
                                 "file": page(body), "color": False, "double_sided": True, "use_type": "marketing",
                                 "address_placement": "insert_blank_page", "mail_type": "usps_first_class",
                                 "metadata": {kind: who_id[:500]}}, idem)
    except urllib.error.HTTPError as e:
        print(f"NOT MAILED\n- Lob refused: {e.code} {e.read()[:300]!r}")
        sys.exit(1)
    today = datetime.date.today()
    comp = a.compliance if kind == "buyer" or "gate PASS" in a.compliance else f"{a.compliance}; gate PASS (send_gate.py)"
    with open(OUT, "a", newline="") as f:
        csv.writer(f).writerow([today.isoformat(), who_id, a.item, "mail", a.role, a.by, comp, "sent",
                                f"lob letter {r.get('id')}, expected delivery {r.get('expected_delivery_date', '?')}"])
    import send_controls
    send_controls.log_send(kind, "mail", send_controls.recipient_key(" ".join(x for x in (a.to_name, a.to_company) if x), a.to_line1 or a.to_address),
                           a.to_name or a.to_company, who_id, a.item)
    d = os.path.join(ROOT, "leads", a.lead, "sent") if kind == "family" else os.path.join(ROOT, "pipeline", "buyers", "sent")
    os.makedirs(d, exist_ok=True)
    addr = ", ".join(x for x in (to.get("address_line1"), to.get("address_line2"), to.get("address_city"), f"{to.get('address_state')} {to.get('address_zip')}") if x)
    fn = f"{today.isoformat()}-{(a.buyer + '-') if kind == 'buyer' else ''}{re.sub(r'[^a-z0-9]+', '-', a.item.lower()).strip('-')[:40]}.md"
    with open(os.path.join(d, fn), "w") as f:
        f.write(f"Mailed {today.isoformat()} by Lob ({r.get('id')}) to {a.to_name}{', ' + a.to_company if a.to_company else ''}, {addr}\n\n{body}")
    if kind == "family":
        rows = list(csv.DictReader(open(TRACKER)))
        for row in rows:
            if row["lead_id"] == a.lead:
                if row["stage"] == "Outreach drafted":
                    row["stage"] = "Outreach sent"
                row["last_touch_date"] = today.isoformat()
                row["touch_count"] = str(int(row.get("touch_count") or 0) + 1)
        write_csv(TRACKER, rows)
    else:
        rows = list(csv.DictReader(open(BUYERS)))
        for row in rows:
            if row["buyer_id"] == a.buyer:
                if row.get("status") in ("", "found"):
                    row["status"] = "contacted"
                row["intro_status"] = "sent (mail)"
                row["last_contact"] = today.isoformat()
                row["next_followup"] = (today + datetime.timedelta(days=FOLLOWUP_DAYS)).isoformat()
        write_csv(BUYERS, rows)
    print(f"MAILED lob letter {r.get('id')}, expected delivery {r.get('expected_delivery_date', '?')}")


if __name__ == "__main__":
    main()
