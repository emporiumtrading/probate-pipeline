#!/usr/bin/env python3
"""Free, scripted check of candidate lead sources (owner request 2026-12-03: broaden lead sourcing in every state).

  python3 scripts/source_probe.py [--limit N] [--all]

Reads pipeline/source-candidates.csv (state, scope, county, record_type, name, url, notes, probe_status,
probe_detail, probed_on) and, for rows not probed in the last 14 days, checks without any AI:
  - robots.txt: is the URL's path disallowed for ClaudeBot, anthropic-ai, Claude-Web or all robots? -> robots_disallow
  - the page itself: HTTP status, firewall / bot-challenge / CAPTCHA markers -> blocked, captcha, error
  - otherwise -> reachable (a worker may now test it properly: search it, map fields, record it in coverage.csv)
It never logs in, never solves a challenge and never retries around a block. Rows a worker has already set to
works / broken / paid keep that status. Workers (Source Mapper) take `reachable` rows first, statewide ones before
county ones: one working statewide portal opens every county in that state.
"""
import argparse
import csv
import datetime
import os
import re
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV = os.path.join(ROOT, "pipeline", "source-candidates.csv")
COLS = ["state", "scope", "county", "record_type", "name", "url", "notes", "probe_status", "probe_detail", "probed_on"]
KEEP = {"works", "broken", "paid", "not_useful"}        # set by a worker after a real test
AGENTS = ("ClaudeBot", "anthropic-ai", "Claude-Web")
UA = "Mozilla/5.0 (compatible; probate-pipeline-source-check)"
MARKERS = [(r"cf-mitigated|Just a moment\.\.\.|challenge-platform|Attention Required! \| Cloudflare", "blocked", "Cloudflare challenge"),
           (r"Request Rejected|The requested URL was rejected", "blocked", "web firewall"),
           (r"Access Denied|You don't have permission to access", "blocked", "access denied"),
           (r"g-recaptcha|hcaptcha|recaptcha/api|captcha", "captcha", "CAPTCHA on the page"),
           (r"Incapsula|_Incapsula_|Imperva", "blocked", "Imperva firewall")]


def robots(url):
    u = urllib.parse.urlsplit(url)
    rp = urllib.robotparser.RobotFileParser()
    try:
        req = urllib.request.Request(f"{u.scheme}://{u.netloc}/robots.txt", headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=20) as r:
            rp.parse(r.read().decode("utf-8", "replace").splitlines())
    except Exception:  # noqa: BLE001  no robots.txt = no robots rule
        return ""
    for a in AGENTS + ("*",):
        if not rp.can_fetch(a, url):
            return a
    return ""


def page(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            code, body, hdr = r.status, r.read(400000).decode("utf-8", "replace"), str(r.headers)
    except urllib.error.HTTPError as e:
        code, body, hdr = e.code, (e.read(200000) or b"").decode("utf-8", "replace"), str(e.headers)
    except Exception as e:  # noqa: BLE001
        return "error", f"{type(e).__name__}: {str(e)[:120]}"
    for pat, st, why in MARKERS:
        if re.search(pat, body[:200000] + hdr, re.I):
            return st, f"HTTP {code}: {why}"
    if code >= 400:
        return ("blocked" if code in (401, 403, 429) else "error"), f"HTTP {code}"
    return "reachable", f"HTTP {code}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=40)
    ap.add_argument("--all", action="store_true", help="re-probe rows probed in the last 14 days too")
    a = ap.parse_args()
    if not os.path.exists(CSV):
        print("source_probe: no pipeline/source-candidates.csv")
        return
    rows = list(csv.DictReader(open(CSV)))
    today = datetime.date.today()
    due = lambda r: r.get("probe_status") not in KEEP and (a.all or not r.get("probed_on") or
                                                           (today - datetime.date.fromisoformat(r["probed_on"])).days >= 14)
    n, tally = 0, {}
    for r in sorted((r for r in rows if due(r)), key=lambda r: (r.get("scope") != "statewide", r.get("probed_on") or "")):
        if n >= a.limit:
            break
        bot = robots(r["url"])
        st, why = ("robots_disallow", f"robots.txt disallows {bot}") if bot else page(r["url"])
        r.update(probe_status=st, probe_detail=why, probed_on=today.isoformat())
        tally[st] = tally.get(st, 0) + 1
        n += 1
    with open(CSV, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLS, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)
    print(f"source_probe: {n} checked ({', '.join(f'{k} {v}' for k, v in sorted(tally.items())) or 'none due'})")


if __name__ == "__main__":
    main()
