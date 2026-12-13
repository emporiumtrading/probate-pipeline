#!/usr/bin/env python3
"""The only way the system sends an email (owner decision 2026-12-01, after phone numbers reached attorneys).

  python3 scripts/send_email.py --to <address> --to-name "<name>" --subject "<subject>" --body-file <file.txt> \
      --about <lead_id or market_id> --role "<recipient role>" --by <worker> --compliance "PASS: <why>" [--first] [--check]

Refuses to send (exit 1, nothing sent) when:
  - the subject or body holds any phone number, the business phone, or an unfilled placeholder such as [Phone] or
    [Name] (owner decisions 2026-11-27 and 2026-12-01: email only, never a phone number);
  - the email is about a family's lead (the id is in pipeline/deal-tracker.csv) and scripts/send_gate.py says HOLD;
    business emails to vendors (attorneys, title companies, inspectors, buyers) skip the family send gate
    (owner decision 2026-12-01: not outreach; needs only PASS compliance and no phone number), unless the
    recipient's address is in the lead's own records (tracker row, contacts, heirs, research, drafts, thread):
    then it is outreach and the gate applies (owner decision 2026-12-13);
  - compliance doesn't start with PASS, or RESEND_API_KEY is missing.
On success it sends plain text from the business email (reply-to the replies inbox), logs one row in
pipeline/outbound-log.csv with the Resend id, and prints it. The runner then saves the exact copy Resend holds in
network/sent/ or leads/<id>/sent/ (scripts/sent_mail.py): don't write copies yourself. --check runs every check
and sends nothing.
"""
import argparse
import csv
import datetime
import json
import os
import re
import sys
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))

# Any North American phone number, with or without +1, brackets, dots, dashes or spaces.
PHONE = re.compile(r"(?<!\d)(?:\+?1[\s.\-]*)?\(?\d{3}\)?[\s.\-]*\d{3}[\s.\-]*\d{4}(?!\d)")
PLACEHOLDER = re.compile(r"\[(?:your )?(?:phone|name|company|email|address)[^\]]*\]", re.I)


def business():
    cfg = open(os.path.join(ROOT, "config.yaml")).read()
    blk = cfg.split("\nbusiness:", 1)[1].split("\n\n", 1)[0] if "\nbusiness:" in cfg else ""
    g = lambda k: (re.search(rf'^  {k}:\s*"?([^"#\n]*)', blk, re.M) or [None, ""])[1].strip()
    return {"legal_name": g("legal_name") or "Emporium Investments", "email": g("email"), "phone": g("phone")}


def problems(subject, body, about, first, compliance, role, to=""):
    why = []
    b = business()
    text = subject + "\n" + body
    for m in PHONE.finditer(text):
        why.append(f"phone number in the message: {m.group(0).strip()} (email only, never a phone number)")
    ph = re.sub(r"\D", "", b["phone"])[-10:]
    if len(ph) == 10 and ph in re.sub(r"\D", "", text):
        why.append("the business phone number is in the message")
    for m in PLACEHOLDER.finditer(text):
        why.append(f"unfilled placeholder or phone in the message: {m.group(0)}")
    if re.search(r"(?im)^\s*(phone|tel|cell|mobile|call)\s*[:.]", text):
        why.append("a phone line ('Phone:', 'Tel:' ...) is in the message")
    if not (compliance or "").strip().upper().startswith("PASS"):
        why.append("compliance must start with PASS")
    # Business emails to vendors (attorneys, title companies, inspectors, buyers) are not family outreach
    # (owner decision 2026-12-01): they need no attorney_approved and no family send gate.
    role_lower = (role or "").lower()
    is_business_email = any(kw in role_lower for kw in (
        "professional", "attorney candidate", "title company", "inspector", "buyer", "vendor"
    ))
    trk = {r["lead_id"]: r for r in csv.DictReader(open(os.path.join(ROOT, "pipeline", "deal-tracker.csv")))}
    # The vendor label is the sender's own word, so it counts only for an address that isn't in the lead's own
    # records: a family member, personal representative or the estate's own attorney there is outreach (Hard limits).
    if about in trk and is_business_email and to:
        known = " ".join(trk[about].values()).lower()
        for fn in ("contacts.md", "heirs.md", "research.md", "outreach-drafts.md", "thread.csv"):
            fp = os.path.join(ROOT, "leads", about, fn)
            if os.path.exists(fp):
                known += " " + open(fp, errors="ignore").read().lower()
        if to.strip().lower() in known:
            is_business_email = False
            why_note = f"{to} is in {about}'s own records (family, personal representative or estate attorney), so the family send gate applies"
            print("note: " + why_note)
    if about in trk and not is_business_email:
        import send_gate
        why += [f"send gate: {w}" for w in send_gate.gate(about, first)]
    return why


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for a in ("--to", "--subject", "--body-file", "--about", "--role", "--by", "--compliance"):
        p.add_argument(a, required=True)
    p.add_argument("--to-name", default="")
    p.add_argument("--item", default="", help="what it is, for the outbound log (default: the subject)")
    p.add_argument("--first", action="store_true")
    p.add_argument("--check", action="store_true", help="run every check, send nothing")
    a = p.parse_args()
    body = open(a.body_file).read().strip() + "\n"
    why = problems(a.subject, body, a.about, a.first, a.compliance, a.role, a.to)
    if why:
        print("NOT SENT\n- " + "\n- ".join(why))
        sys.exit(1)
    if a.check:
        print("OK to send (check only, nothing sent)")
        return
    key = os.environ.get("RESEND_API_KEY")
    if not key:
        print("NOT SENT\n- no RESEND_API_KEY on this job")
        sys.exit(1)
    b = business()
    sd = os.path.join(ROOT, "pipeline", "sending-domain.txt")
    dom = open(sd).read().strip() if os.path.exists(sd) else b["email"].split("@")[-1]
    rp = os.path.join(ROOT, "pipeline", "reply-address.txt")
    reply = open(rp).read().strip() if os.path.exists(rp) else f"reply@replies.{dom}"
    payload = {"from": f"{b['legal_name']} <{b['email'].split('@')[0]}@{dom}>", "to": [a.to], "reply_to": reply, "subject": a.subject, "text": body}
    req = urllib.request.Request("https://api.resend.com/emails", method="POST", data=json.dumps(payload).encode(),
                                 headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json",
                                          "User-Agent": "probate-pipeline-runner"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            rid = json.load(r)["id"]
    except urllib.error.HTTPError as e:
        print(f"NOT SENT\n- Resend refused: {e.code} {e.read()[:300]!r}")
        sys.exit(1)
    out = os.path.join(ROOT, "pipeline", "outbound-log.csv")
    with open(out, "a", newline="") as f:
        csv.writer(f).writerow([datetime.date.today().isoformat(), a.about, a.item or a.subject, "email", a.role, a.by,
                                a.compliance, "sent", f"resend id {rid}"])
    print(f"SENT resend id {rid}")


if __name__ == "__main__":
    main()
