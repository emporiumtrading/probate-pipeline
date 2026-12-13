#!/usr/bin/env python3
"""Mail what is ready, with no AI (owner decision 2026-12-13): the runner runs this at the start of every run, so the AI
budget can never hold up a letter that is finished and approved.

  python3 scripts/mail_ready.py [--check]      # --check: say what would be mailed, mail nothing

Family letters: the first letter (Letter 1 in leads/<id>/outreach-drafts.md) of each lead at "Outreach drafted" with no
touches yet, when all of these hold:
  - scripts/send_gate.py passes (market, owner review or attorney approval, waits, stop list, licence, and the latest
    Compliance Officer review is PASS);
  - the review says the letter goes to counsel of record (letters to family members or heirs stay with Communications);
  - the recipient's mailing address is known: the "For scripts/send_letter.py:" line in leads/<id>/contacts.md, or the
    address block under the letter's date (name, firm, street, "City, ST ZIP").
Buyer introductions: when templates/buyer-intro-letter.compliance.md's latest verdict is PASS, the intro letter to
buyers in pipeline/buyers/research-queue.csv order that are still "found", not introduced, not stopped and not an
institution, up to the daily ceiling.
Every letter goes through scripts/send_letter.py, which runs all its checks again; anything it refuses is listed and
left for the workers. Each family letter also gets a row in leads/<id>/thread.csv.
"""
import csv
import datetime
import os
import re
import shlex
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import send_gate  # noqa: E402
from send_gate import compliance_verdict  # noqa: E402

CHECK = "--check" in sys.argv
CITY_LINE = re.compile(r"^(.+?),\s*([A-Za-z]{2})\s+(\d{5}(?:-\d{4})?)\s*$")
DATE_LINE = re.compile(r"^\s*(\d{4}-\d{2}-(?:\d{2}|_+)|[A-Z][a-z]+ \d{1,2}, \d{4})\s*$")
TMP = os.path.join(ROOT, "..", "mail-ready")


def letter1(lead):
    f = os.path.join(ROOT, "leads", lead, "outreach-drafts.md")
    if not os.path.exists(f):
        return ""
    m = re.search(r"(?ms)^## Letter 1\b[^\n]*\n(.*?)(?=^## |\Z)", open(f).read())
    return re.sub(r"\*\*", "", m.group(1)).strip() + "\n" if m else ""


def recipient(lead, body, row):
    """(options for send_letter.py, recipient name) or (None, reason)."""
    lines = body.split("\n")
    block = []
    for i, l in enumerate(lines):
        if DATE_LINE.match(l):
            j = i + 1
            while j < len(lines) and not lines[j].strip():
                j += 1
            while j < len(lines) and lines[j].strip():
                block.append(lines[j].strip())
                j += 1
            break
    name = block[0] if block and not block[0].lower().startswith("re:") else re.sub(r"\s*\(#?\d+\)\s*$", "", (row.get("estate_attorney") or "").strip())
    if name.lower().startswith("re:"):
        name = ""
    cf = os.path.join(ROOT, "leads", lead, "contacts.md")
    if os.path.exists(cf):
        opts = [l.split(":", 1)[1].strip() for l in open(cf) if l.startswith("For scripts/send_letter.py:")]
        if opts and name:
            return shlex.split(opts[-1]), name
    addr = [b for b in block if not b.lower().startswith("re:")]
    if len(addr) >= 3 and CITY_LINE.match(addr[-1]):
        city, st, z = CITY_LINE.match(addr[-1]).groups()
        o = ["--to-line1", addr[-2], "--to-city", city.strip(), "--to-state", st.upper(), "--to-zip", z]
        if len(addr) >= 4:
            o += ["--to-company", addr[1]]
        return o, addr[0]
    return None, "no recipient mailing address in contacts.md or under the letter's date"


def thread(lead, who, item, note):
    f = os.path.join(ROOT, "leads", lead, "thread.csv")
    new = not os.path.exists(f)
    with open(f, "a", newline="") as fh:
        w = csv.writer(fh)
        if new:
            w.writerow(["at", "dir", "channel", "who", "worker", "stage", "text", "note"])
        w.writerow([datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "out", "mail", who, "communications",
                    "Outreach sent", item, note])


def send(args):
    r = subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "send_letter.py")] + args + (["--check"] if CHECK else []),
                       cwd=ROOT, capture_output=True, text=True)
    return r.returncode == 0, (r.stdout + r.stderr).strip().replace("\n", " ")


def main():
    os.makedirs(TMP, exist_ok=True)
    mailed, held = [], []
    trk = list(csv.DictReader(open(os.path.join(ROOT, "pipeline", "deal-tracker.csv"))))
    for row in trk:
        lead = row["lead_id"]
        if row.get("stage") != "Outreach drafted" or int(float(row.get("touch_count") or 0)) > 0:
            continue
        if send_gate.gate(lead, True):
            continue   # the gate holds it: nothing to do here (the daily report lists gate reasons)
        cl = os.path.join(ROOT, "leads", lead, "compliance-log.md")
        log = open(cl).read() if os.path.exists(cl) else ""
        heads = [l for l in log.splitlines() if l.startswith("#") and re.search(r"\breview\b", l)]
        if not heads or "counsel" not in heads[-1].lower():
            held.append(f"{lead}: not to counsel of record (left for Communications)")
            continue
        body = letter1(lead)
        if not body:
            held.append(f"{lead}: no Letter 1 in outreach-drafts.md")
            continue
        opts, who = recipient(lead, body, row)
        if opts is None:
            held.append(f"{lead}: {who}")
            continue
        bf = os.path.join(TMP, f"{lead}.txt")
        open(bf, "w").write(body)
        note = re.sub(r"^#+\s*", "", heads[-1])[:150]
        ok, out = send(["--lead", lead, "--body-file", bf, "--item", "Letter 1 to counsel", "--to-name", who, *opts,
                        "--role", "estate attorney (counsel of record)", "--by", "communications",
                        "--compliance", f"PASS: {note}; gate PASS", "--first"])
        if ok:
            mailed.append(f"{lead} ({who}): {out}")
            if not CHECK:
                thread(lead, who, "Letter 1 to counsel", out)
        else:
            held.append(f"{lead}: {out}")
    # buyer introductions
    tpl = os.path.join(ROOT, "templates", "buyer-intro-letter.md")
    comp = os.path.join(ROOT, "templates", "buyer-intro-letter.compliance.md")
    bmailed = 0
    if os.path.exists(comp) and compliance_verdict(open(comp).read()) == "PASS":
        from match_buyers import NOT_BUYER
        note = next((l.strip() for l in reversed(open(comp).read().splitlines()) if "PASS" in l), "PASS")[:150]
        buyers = {b["buyer_id"]: b for b in csv.DictReader(open(os.path.join(ROOT, "pipeline", "buyers", "buyers.csv")))}
        queue = [q["buyer_id"] for q in csv.DictReader(open(os.path.join(ROOT, "pipeline", "buyers", "research-queue.csv")))]
        tries = 0
        for bid in queue:
            b = buyers.get(bid)
            if not b or b.get("status") not in ("", "found") or (b.get("intro_status") or "").strip() or \
                    (b.get("stop") or "").lower() == "yes" or NOT_BUYER.search(b.get("name", "")) or not (b.get("mailing_address") or "").strip():
                continue
            tries += 1
            if tries > 70:
                break
            ok, out = send(["--buyer", bid, "--body-file", tpl, "--item", "Buyer intro 1", "--by", "buyer-list",
                            "--compliance", note if note.upper().startswith("PASS") else "PASS: " + note])
            if ok:
                bmailed += 1
            elif "already mailed today" in out:
                break
            else:
                held.append(f"buyer {bid}: {out}")
    verb = "would mail" if CHECK else "mailed"
    print(f"mail_ready: {verb} {len(mailed)} family letter(s) and {bmailed} buyer introduction(s); {len(held)} held")
    for m in mailed:
        print("  " + m[:220])
    for h in held[:25]:
        print("  held " + h[:220])


if __name__ == "__main__":
    main()
