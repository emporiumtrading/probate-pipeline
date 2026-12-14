#!/usr/bin/env python3
"""Business-registry check for company buyers, from each state's free official data (owner request 2026-12-01).

  python3 scripts/entity_check.py [--state tx|fl|oh|all] [--limit N] [--force]

Fills entity_status, entity_checked_on and registered_agent in pipeline/buyers/buyers.csv for company buyers not
checked in the last 90 days, and appends the source to notes. No AI, no scraping, nothing bypassed:
  - TX: Texas Comptroller "Active Franchise Tax Permit Holders" open data (data.texas.gov, dataset 9cir-efmm).
  - FL: Florida Division of Corporations quarterly corporate file over its public SFTP (sftp.floridados.gov, user and
    password published on dos.fl.gov; password in the job's FL_DOS_SFTP_PASSWORD env var). About 1.7 GB, so it is
    fetched at most once a week, only when Florida buyers are waiting. The record layout is checked on the first
    records; if it doesn't match, nothing is written.
  - OH: the Ohio Secretary of State blocks automated access (Cloudflare challenge). The owner downloads the free
    monthly business report in a browser (ohiosos.gov -> Businesses -> Business reports) and adds the CSV as
    pipeline/buyers/registry/ohio-<yyyy-mm>.csv; this script reads the newest one.
A company not found by its exact (normalized) name is marked "not found by exact name (<source>)" so a person or
the Buyer List worker can try other spellings.
"""
import argparse
import csv
import datetime
import glob
import io
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.parse
import urllib.request
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUY = os.path.join(ROOT, "pipeline", "buyers", "buyers.csv")
# Working marker (a date, not a document), kept with the other worker cache so the buyer-folder QA rule covers only real buyer files
STATE = os.path.join(ROOT, "workcache", "buyer-registry", "registry-state.json")
TODAY = datetime.date.today()
SUFFIX = [(r"\bL\.?\s?L\.?\s?C\.?$", "LLC"), (r"\bLIMITED LIABILITY (COMPANY|CO)$", "LLC"), (r"\bINC(ORPORATED)?\.?$", "INC"),
          (r"\bCORP(ORATION)?\.?$", "CORP"), (r"\bL\.?\s?P\.?$", "LP"), (r"\bCO(MPANY)?\.?$", "CO"), (r"\bLTD\.?$", "LTD")]


def norm(n):
    n = (n or "").upper().replace("&", " AND ").replace("'", "").replace("’", "")
    n = re.sub(r"[^A-Z0-9 .]", " ", n)
    n = re.sub(r"\s+", " ", n).strip()
    for pat, rep in SUFFIX:
        n = re.sub(pat, rep, n)
    return re.sub(r"[.\s]+", " ", n).strip()


def due(b, force):
    if (b.get("entity_type") or "") != "company" or (b.get("stop") or "").lower() == "yes":
        return False
    if force or not b.get("entity_checked_on"):
        return True
    try:
        return (TODAY - datetime.date.fromisoformat(b["entity_checked_on"][:10])).days > 90
    except ValueError:
        return True


def note(b, text):
    old = b.get("notes") or ""
    if text not in old:
        b["notes"] = (old + "; " if old else "") + text


def state_json():
    try:
        return json.load(open(STATE))
    except (OSError, ValueError):
        return {}


# ---------------- Texas ----------------
def tx(buyers, limit):
    done = 0
    for b in buyers:
        if done >= limit:
            break
        q = norm(b["name"])
        stem = re.sub(r" (LLC|INC|CORP|LP|CO|LTD)$", "", q).replace("'", "''")
        url = "https://data.texas.gov/resource/9cir-efmm.json?" + urllib.parse.urlencode(
            {"$where": f"upper(taxpayer_name) like '{stem}%'", "$limit": "50"})
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "probate-pipeline-runner"}), timeout=30) as r:
                rows = json.load(r)
        except Exception as e:  # noqa: BLE001
            print(f"entity_check TX: data.texas.gov failed ({e}); stopping")
            break
        hit = next((x for x in rows if norm(x.get("taxpayer_name")) == q), None)
        b["entity_checked_on"] = TODAY.isoformat()
        if hit:
            ok = hit.get("right_to_transact_business_code") == "A"
            ch = (hit.get("sos_charter_date") or "")[:10]
            b["entity_status"] = f"{'active' if ok else 'not in good standing'} (TX; chartered {ch or 'n/a'}; SOS file {hit.get('secretary_of_state_sos_or_coa_file_number') or 'n/a'})"
            note(b, f"entity: Texas Comptroller franchise-tax open data (data.texas.gov 9cir-efmm) {TODAY}")
        else:
            b["entity_status"] = "not found by exact name (TX franchise-tax data)"
        done += 1
    return done


# ---------------- Florida ----------------
# Florida Division of Corporations corporate file: fixed-width records (start offsets, 0-based).
FL = {"doc": (0, 12), "name": (12, 204), "status": (204, 205), "type": (205, 220), "city": (304, 332), "st": (332, 334),
      "filed": (472, 480), "agent": (544, 586)}


def fl_fields(line):
    return {k: line[a:b].strip() for k, (a, b) in FL.items()}


def fl_valid(rec):
    return (re.fullmatch(r"[A-Z0-9]{1,12}", rec["doc"] or "-") and rec["status"] in ("A", "I")
            and re.fullmatch(r"\d{8}", rec["filed"] or "-") is not None)


def fl_download(dest):
    pw = os.environ.get("FL_DOS_SFTP_PASSWORD")
    if not pw:
        return "no FL_DOS_SFTP_PASSWORD on this job"
    tried = []
    # The file name and folder change between releases, so first look for the corporate zip in the usual folders.
    found = []
    for d in ("/Public/doc/Quarterly/Cor/", "/doc/Quarterly/Cor/", "/Public/doc/quarterly/cor/", "/Public/doc/Quarterly/", "/doc/Quarterly/", "/Public/"):
        ls = subprocess.run(["curl", "-sS", "--connect-timeout", "60", "--max-time", "120", "-u", f"Public:{pw}", "--insecure",
                             f"sftp://sftp.floridados.gov{d}"], capture_output=True, text=True)
        names = [n.strip() for n in (ls.stdout or "").splitlines() if n.strip()]
        hits = [n for n in names if re.search(r"cor.*\.zip$", n, re.I)]
        found += [d + h for h in hits]
        if found:
            break
    print("entity_check FL: corporate zip candidates " + repr(found[:5]), flush=True)
    paths = found + ["/Public/doc/Quarterly/Cor/cordata.zip", "/doc/Quarterly/Cor/cordata.zip",
                     "/Public/doc/quarterly/cor/cordata.zip", "/~/doc/Quarterly/Cor/cordata.zip"]
    for p in dict.fromkeys(paths):
        r = subprocess.run(["curl", "-sS", "--fail", "--connect-timeout", "60", "--speed-limit", "200000", "--speed-time", "120", "--max-time", "1500", "-u", f"Public:{pw}", "--insecure",
                            f"sftp://sftp.floridados.gov{p}", "-o", dest], capture_output=True, text=True)
        if r.returncode == 0 and os.path.getsize(dest) > 10_000_000:
            print(f"entity_check FL: downloaded {os.path.getsize(dest) // 1_000_000} MB from {p}", flush=True)
            return ""
        if "Login denied" in (r.stderr or "") or "Authentication failure" in (r.stderr or ""):
            return "login refused: check the password on dos.fl.gov (Sunbiz data downloads) and update FL_DOS_SFTP_PASSWORD on slice c"
        tried.append(f"{p}: {(r.stderr or '').strip()[:120]}")
    ls = subprocess.run(["curl", "-sS", "--connect-timeout", "60", "--max-time", "90", "-u", f"Public:{pw}", "--insecure", "sftp://sftp.floridados.gov/"],
                        capture_output=True, text=True)
    return "download failed: " + " | ".join(tried) + f" | root listing: {(ls.stdout or ls.stderr)[:300]!r}"


def fl_lines(dest):
    """Every text line of every file in the zip. Florida compresses it with Deflate64, which Python's zipfile can't
    read (found 2026-12-01), so the unzip tool (Info-ZIP supports Deflate64), bsdtar or 7z reads it when needed."""
    try:
        with zipfile.ZipFile(dest) as z:
            for member in z.namelist():
                with z.open(member) as f:
                    yield from io.TextIOWrapper(f, encoding="latin-1", newline="")
        return
    except NotImplementedError:
        pass
    for cmd in (["unzip", "-p", dest], ["bsdtar", "-xOf", dest], ["7z", "x", "-so", dest]):
        if shutil.which(cmd[0]):
            pr = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
            yield from io.TextIOWrapper(pr.stdout, encoding="latin-1", newline="")
            pr.wait()
            return
    raise RuntimeError("the file uses Deflate64 and no unzip, bsdtar or 7z is installed on this job")


def fl(buyers, force):
    st = state_json()
    last, ok = st.get("fl_download", ""), st.get("fl_ok", False)   # a record without fl_ok came from the old code, whose read crashed
    wait = 7 if ok else 1          # weekly after a good read; next day after a failure
    if not force and last and (TODAY - datetime.date.fromisoformat(last)).days < wait:
        return f"FL: last try {last} ({'read' if ok else 'failed'}), next in {wait} day(s)"
    dest = "/tmp/fl-cordata.zip"

    def save(good, note_=""):
        st.update(fl_download=TODAY.isoformat(), fl_ok=good, fl_note=note_[:300])
        os.makedirs(os.path.dirname(STATE), exist_ok=True)
        json.dump(st, open(STATE, "w"), indent=1)

    why = fl_download(dest)
    if why:
        save(False, why)
        return "FL: " + why
    want = {}
    for b in buyers:
        want.setdefault(norm(b["name"]), []).append(b)
    found, seen, hits_all = 0, 0, []
    try:
        for raw in fl_lines(dest):
            rec = fl_fields(raw.rstrip("\r\n"))
            seen += 1
            if seen <= 50 and not fl_valid(rec):
                save(False, f"layout didn't match on record {seen}")
                return f"FL: record layout didn't match on record {seen}: {raw[:80]!r}; nothing written"
            hits = want.pop(norm(rec["name"]), None)
            if hits:
                hits_all.append((rec, hits))
    except Exception as e:  # noqa: BLE001
        save(False, str(e))
        return f"FL: couldn't read the file ({e}); nothing written"
    finally:
        if os.path.exists(dest):
            os.remove(dest)
    if seen < 100000:
        save(False, f"only {seen} records")
        return f"FL: only {seen} records read; nothing written"
    for rec, hits in hits_all:
        filed = f"{rec['filed'][4:]}-{rec['filed'][:2]}-{rec['filed'][2:4]}"
        for b in hits:
            b["entity_status"] = f"{'active' if rec['status'] == 'A' else 'inactive'} (FL; filed {filed}; doc {rec['doc']})"
            b["registered_agent"] = " ".join(rec["agent"].split())
            b["entity_checked_on"] = TODAY.isoformat()
            note(b, f"entity: FL Division of Corporations quarterly corporate file {TODAY}")
            found += 1
    for left in want.values():
        for b in left:
            b["entity_checked_on"] = TODAY.isoformat()
            b["entity_status"] = "not found by exact name (FL corporate file)"
    save(True, f"{found} matched of {len(buyers)}; {seen} records")
    return f"FL: {found} matched, {sum(len(v) for v in want.values())} not found by exact name ({seen} records read)"


# ---------------- Ohio ----------------
def oh(buyers):
    files = sorted(glob.glob(os.path.join(ROOT, "pipeline", "buyers", "registry", "ohio-*.csv")))
    if not files:
        return "OH: no report yet (owner downloads it from ohiosos.gov; see this script's notes)"
    rows = list(csv.DictReader(open(files[-1], encoding="utf-8-sig", errors="replace")))
    if not rows:
        return "OH: report is empty"
    cols = {c.lower(): c for c in rows[0]}
    pick = lambda *keys: next((cols[c] for c in cols if any(k in c for k in keys)), None)
    cn, cs, cnum, cdate, cag = pick("business name", "name"), pick("status"), pick("charter", "number", "entity"), pick("effective", "date"), pick("agent")
    if not cn:
        return f"OH: no name column in {os.path.basename(files[-1])}"
    idx = {}
    for r in rows:
        idx.setdefault(norm(r.get(cn)), r)
    hit = 0
    for b in buyers:
        r = idx.get(norm(b["name"]))
        b["entity_checked_on"] = TODAY.isoformat()
        if r:
            hit += 1
            b["entity_status"] = f"{(r.get(cs) or 'listed').lower()} (OH; {('charter ' + r[cnum]) if cnum and r.get(cnum) else ''}{(', effective ' + r[cdate]) if cdate and r.get(cdate) else ''})"
            if cag and r.get(cag):
                b["registered_agent"] = r[cag]
            note(b, f"entity: Ohio Secretary of State business report {os.path.basename(files[-1])}")
        else:
            b["entity_status"] = f"not found by exact name (OH report {os.path.basename(files[-1])})"
    return f"OH: {hit} of {len(buyers)} matched in {os.path.basename(files[-1])}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--state", default="all")
    ap.add_argument("--limit", type=int, default=100)
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    rows = list(csv.DictReader(open(BUY)))
    cols = list(rows[0].keys()) if rows else []
    st_of = lambda b: (b.get("market_id") or "")[:2]

    def safe(name, fn):   # one state's failure never loses another state's results
        try:
            return fn()
        except Exception as e:  # noqa: BLE001
            return f"{name}: failed ({type(e).__name__}: {e})"
    out = []
    if a.state in ("tx", "all"):
        w = [b for b in rows if st_of(b) == "tx" and due(b, a.force)]
        out.append(safe("TX", lambda: f"TX: {tx(w, a.limit)} checked") if w else "TX: none waiting")
    if a.state in ("fl", "all"):
        w = [b for b in rows if st_of(b) == "fl" and due(b, a.force)]
        out.append(safe("FL", lambda: fl(w, a.force)) if w else "FL: none waiting")
    if a.state in ("oh", "all"):
        w = [b for b in rows if st_of(b) == "oh" and due(b, a.force)]
        out.append(safe("OH", lambda: oh(w)) if w else "OH: none waiting")
    with open(BUY, "w", newline="") as f:
        wr = csv.DictWriter(f, fieldnames=cols)
        wr.writeheader()
        wr.writerows(rows)
    print("entity_check: " + "; ".join(out))


if __name__ == "__main__":
    main()
