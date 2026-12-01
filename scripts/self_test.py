#!/usr/bin/env python3
"""self_test.py: catch the kinds of bugs found in real runs before they ship (owner request 2026-11-29).

Run by qa_checks.py on every run and before every push. Prints one line per failure and exits 1 if any.

  1. Python compatibility with the server. Render's Python is older than the sessions' (it rejected a backslash
     inside an f-string expression, 2026-11-29), so every script must parse with Python 3.10 rules, and no f-string may
     hold a backslash, a comment or its own quote character inside a {...} expression (allowed only from 3.12).
  2. JavaScript syntax: node --check on every runner, web and dashboard script.
  3. Market parsing: the letter gate (send_gate.py) and the attorney search (find_attorneys.py) must find every live
     market in config.yaml (send_gate once skipped every other market, 2026-11-28).
  4. Nothing collected before the engines can be undone by a failed attempt: in runner/run.mjs the "commit what was
     collected" step must come after the service checks, live simulation, email replies, website forms and Stripe
     import, and before the engines start (a reset once re-ran the simulation 7 times and wiped website forms).
  5. Free AI agents never get git instructions or the GitHub token (a free model once spent its run on git).
"""
import ast
import io
import os
import re
import subprocess
import sys
import tokenize

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fails = []


def rel(p):
    return os.path.relpath(p, ROOT)


def files(dirs, exts):
    for d in dirs:
        for base, sub, names in os.walk(os.path.join(ROOT, d)):
            sub[:] = [s for s in sub if s not in ("node_modules", "__pycache__", ".git", "data")]
            for n in names:
                if n.endswith(exts):
                    yield os.path.join(base, n)


# 1. Python: parse as 3.10, and no 3.12-only f-string expressions
def fstring_problems(src):
    """Backslashes, comments or the enclosing quote inside f-string {...} parts (legal only from Python 3.12)."""
    out = []
    if sys.version_info < (3, 12):      # older tokenizers reject these outright; ast.parse below reports them
        return out
    stack = []      # (quote, depth of braces inside replacement fields)
    try:
        for tok in tokenize.generate_tokens(io.StringIO(src).readline):
            name = tokenize.tok_name[tok.type]
            if name == "FSTRING_START":
                q = tok.string.lstrip("rRbBfFuU")
                stack.append(q[:3] if q[:3] in ('"""', "'''") else q[:1])
            elif name == "FSTRING_END" and stack:
                stack.pop()
            elif stack and name not in ("FSTRING_MIDDLE",):
                q = stack[-1]
                if name == "COMMENT":
                    out.append((tok.start[0], "comment inside an f-string expression"))
                elif "\\" in tok.string and name != "FSTRING_MIDDLE":
                    out.append((tok.start[0], "backslash inside an f-string expression"))
                elif name == "STRING" and q in tok.string[:4] and len(q) == 1:
                    out.append((tok.start[0], f"the f-string's own quote ({q}) reused inside its expression"))
                elif name == "FSTRING_START" and q in tok.string and len(q) == 1:
                    out.append((tok.start[0], f"nested f-string reuses the outer quote ({q})"))
    except (tokenize.TokenError, SyntaxError) as e:
        out.append((0, f"could not tokenize: {e}"))
    return out


for p in files(("scripts", "runner", "hermes", "web"), (".py",)):
    src = open(p, encoding="utf-8").read()
    try:
        ast.parse(src, filename=rel(p), feature_version=(3, 10))
    except SyntaxError as e:
        fails.append(f"{rel(p)}:{e.lineno}: not valid on the server's Python (3.10 rules): {e.msg}")
        continue
    for line, why in fstring_problems(src):
        fails.append(f"{rel(p)}:{line}: {why}; the server's Python rejects it (move it to a variable first)")

# 2. JavaScript syntax
node = subprocess.run(["node", "--version"], capture_output=True, text=True)
if node.returncode == 0:
    for p in files(("runner", "web", "dashboard", "hermes"), (".js", ".mjs")):
        r = subprocess.run(["node", "--check", p], capture_output=True, text=True)
        if r.returncode:
            fails.append(f"{rel(p)}: JavaScript syntax error: {(r.stderr or '').strip().splitlines()[-1][:160]}")

# 3. Market parsing matches config.yaml
cfg = open(os.path.join(ROOT, "config.yaml")).read()
live_part = cfg.split("\nexpansion_queue")[0]
expected = []
for blk in live_part.split("\n  - id: ")[1:]:
    mid, _, body = blk.partition("\n")
    st = re.search(r"^    state: (\w\w)", body, re.M)
    co = re.search(r"^    county: ([^\n#]+)", body, re.M)
    if st and co:
        expected.append((mid.strip(), st.group(1), co.group(1).strip()))
if not expected:
    fails.append("config.yaml: no live markets found (markets: list unreadable?)")
sys.path.insert(0, os.path.join(ROOT, "scripts"))
try:
    import find_attorneys
    got = [m["market"] for m in find_attorneys.markets()]
    missing = [m for m, _, _ in expected if m not in got]
    if missing:
        fails.append(f"find_attorneys.py misses live markets: {', '.join(missing)}")
except Exception as e:
    fails.append(f"find_attorneys.py: market list failed ({type(e).__name__}: {e})")
# The letter gate's own lookup: a lead in every live market must not be reported as "not a live market".
try:
    import csv
    import send_gate
    trk = list(csv.DictReader(open(os.path.join(ROOT, "pipeline", "deal-tracker.csv"))))
    tested = 0
    for mid, st, co in expected:
        lead = next((r for r in trk if r.get("state", "").upper() == st and r.get("county", "").strip().lower() == co.lower()), None)
        if not lead:
            continue
        tested += 1
        if any("is not a live market" in w for w in send_gate.gate(lead["lead_id"], False)):
            fails.append(f"send_gate.py: treats {mid} ({co}, {st}) as not a live market")
    if expected and not tested:
        fails.append("send_gate.py: no lead in any live market to test the market lookup with")
except Exception as e:
    fails.append(f"send_gate.py: market check failed ({type(e).__name__}: {e})")

# 4. Collected work is committed before the engines
run = open(os.path.join(ROOT, "runner", "run.mjs")).read()
pos = {k: run.find(v) for k, v in {
    "channels": "runner/channels.py'", "live_sim": "scripts/live_sim.py'", "replies": "scripts/fetch_replies.py'",
    "forms": "pullContacts(WORK)", "stripe": "scripts/stripe_fetch.py'",
    "commit": "Runner: inbox, forms and service checks (before the engines)", "engines": "engines: for (const eng of runOrder)"}.items()}
for k, v in pos.items():
    if v < 0:
        fails.append(f"runner/run.mjs: can't find the {k} step; update scripts/self_test.py if it was renamed")
if all(v >= 0 for v in pos.values()):
    for k in ("channels", "live_sim", "replies", "forms", "stripe"):
        if not pos[k] < pos["commit"] < pos["engines"]:
            fails.append(f"runner/run.mjs: the {k} step isn't committed before the engines start (a failed attempt's reset would undo it)")

# 5. Free agents: no git instructions, no GitHub token
agent = open(os.path.join(ROOT, "runner", "agent.mjs")).read()
system = (re.search(r"const SYSTEM = `(.*?)`;", agent, re.S) or [None, ""])[1]
if re.search(r"(?i)\bpush to origin|git pull --rebase first", system):
    fails.append("runner/agent.mjs: the free agents' instructions tell them to push with git (the runner does that)")
shell = (re.search(r"const shellEnv = .*", run) or [""])[0]
if not re.search(r"for \(const k of \['LEGALZOOM_CLIENT_ID', 'LEGALZOOM_CLIENT_SECRET', 'LEGALZOOM_REFRESH_TOKEN'\]\) delete engineEnv\[k\]", run):
    fails.append("runner/run.mjs: the engines' environment still holds the LegalZoom sign-in (Claude should get only the short-lived token)")
if "GITHUB_TOKEN" not in shell:
    fails.append("runner/run.mjs: the free agents' shells still get GITHUB_TOKEN")

for f in fails:
    print("FAIL", f)
print(f"self-test: {len(fails)} failure{'s' if len(fails) != 1 else ''}")
sys.exit(1 if fails else 0)
