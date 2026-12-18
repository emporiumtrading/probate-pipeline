/* run.mjs — Render cron entrypoint for the pipeline runners.

   Replaces the claude.ai scheduled sessions with a headless Claude Code run
   against a fresh clone of this repo. Steps:

   1. Clone the pipeline repo (GitHub token auth).
   2. Pull the dashboard doc store (docs.json on the store repo's
      dashboard-store branch) and build the import files the owner_*.py
      scripts expect — replacing the artifact's db_list calls.
   3. Run the slice's prompt file with the first engine that works: Claude
      (`claude -p`, cheap models by default), then NVIDIA, then OpenRouter
      (runner/agent.mjs, same prompt and tools), then scripts/auto_slice.py.
      Order and models come from the dashboard's AI settings. Render rebuilds
      the dashboard on the push.
   4. Backstop `git push` so a slice that forgot still saves.

   Usage: node run.mjs <a|b|c|fast-desk>

   Env: GITHUB_TOKEN (required), PIPELINE_REPO, STORE_REPO, STORE_BRANCH,
        ANTHROPIC_API_KEY / NVIDIA_API_KEY / OPENROUTER_API_KEY (any or none),
        optional CLAUDE_MODEL, NVIDIA_MODEL, OPENROUTER_MODEL, MAX_MINUTES, AGENT_MINUTES. */
'use strict';
import { spawnSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { runAgent } from './agent.mjs';
import { syncDeploys } from './deploy.mjs';
import { syncDb } from './dbsync.mjs';
import { restoreWorkcache, saveWorkcache } from './workcache.mjs';
import { pullContacts } from './contacts.mjs';
import { checkCredits, recordSpend, noteOpenrouter, economy, cachedPick, savePick } from './credits.mjs';
import { attorneyMcp, SECRET_NAMES as ATT_SECRETS } from './attorney-mcp.mjs';
import { loadApprovals, exemptHermes, applyGuardrails, writeSends } from './approvals.mjs';

const SLICE = process.argv[2] || 'a';
const PIPELINE_REPO = process.env.PIPELINE_REPO || 'emporiumtrading/probate-pipeline';
const STORE_REPO = process.env.STORE_REPO || 'emporiumtrading/probate-dashboard-store';
const STORE_BRANCH = process.env.STORE_BRANCH || 'dashboard-store';
const TOKEN = process.env.GITHUB_TOKEN;
const WORK = process.env.WORK_DIR || '/tmp/pipeline-work';

if (!TOKEN) { console.error('GITHUB_TOKEN is required'); process.exit(1); }
// Engines are tried in order until one finishes the slice: Claude (cheap models by
// default), then NVIDIA, then OpenRouter's free models (both through runner/agent.mjs,
// which runs the whole slice with tools), then the scripted run (scripts/auto_slice.py),
// which needs no AI at all. The order and the models come from the owner's AI settings
// on the dashboard (store doc .../settings/ai); keys come from this service's env.
const git = (args, opts = {}) => spawnSync('git', args, { cwd: WORK, stdio: 'inherit', ...opts });

const ghApi = async (p) => {
  const res = await fetch(`https://api.github.com${p}`, {
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'probate-runner' },
  });
  if (res.status === 404) return null;
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`GitHub ${p}: ${res.status} ${j.message || ''}`);
  return j;
};

/* ---------- 1. clone ---------- */
fs.rmSync(WORK, { recursive: true, force: true });
let r = spawnSync('git', ['clone', '--quiet', `https://x-access-token:${TOKEN}@github.com/${PIPELINE_REPO}.git`, WORK], { stdio: 'inherit' });
if (r.status !== 0) { console.error('clone failed'); process.exit(1); }
git(['config', 'user.name', 'Pipeline runner']);
git(['config', 'user.email', 'runner@probate-pipeline.local']);

// Commits inside the run identify themselves without touching global config.
const agentEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Pipeline runner', GIT_AUTHOR_EMAIL: 'runner@probate-pipeline.local',
  GIT_COMMITTER_NAME: 'Pipeline runner', GIT_COMMITTER_EMAIL: 'runner@probate-pipeline.local',
};

/* ---------- 2. sync the doc store into import files ---------- */
// store docs.json: {"data/users/<uid>/<collection...>/<docId>": {...fields}}
const storeFile = await ghApi(`/repos/${STORE_REPO}/contents/docs.json?ref=${STORE_BRANCH}`);
const storeDocs = storeFile ? JSON.parse(Buffer.from(storeFile.content, 'base64').toString('utf8')) : {};

const IMP = path.join(WORK, 'store', 'import');
fs.mkdirSync(IMP, { recursive: true });
const importFile = (name, colPath) => {
  const docs = Object.entries(storeDocs)
    .filter(([p]) => p.includes(`/${colPath}/`))
    .map(([p, data]) => ({ id: p.split('/').pop(), data }));
  fs.writeFileSync(path.join(IMP, `${name}.json`), JSON.stringify({ docs }));
  return docs.length;
};
const counts = {
  outreach: importFile('outreach', 'decisions/outreach'), sign: importFile('sign', 'decisions/sign'),
  wire: importFile('wire', 'decisions/wire'), exceptions: importFile('exceptions', 'decisions/exceptions'),
  'setup-areas': importFile('setup-areas', 'setup/areas'),
};
console.log('store import docs:', JSON.stringify(counts));
// Workers' working data (bulk extracts, research caches, where a long job stopped) comes back from the database.
try { console.log(await restoreWorkcache(WORK)); } catch (e) { console.log('workcache: restore failed', e.message); }
// The attorney-packet builder needs PyYAML, which the Render jobs' Python doesn't ship: install it once if missing.
if (spawnSync('python3', ['-c', 'import yaml'], { cwd: WORK }).status !== 0) {
  const pip = spawnSync('python3', ['-m', 'pip', 'install', '--user', '--quiet', '--disable-pip-version-check', '--break-system-packages', 'pyyaml'], { cwd: WORK, encoding: 'utf8' });
  console.log(`pyyaml: ${pip.status === 0 ? 'installed' : 'could not install: ' + `${pip.stderr || pip.stdout || ''}`.trim().slice(-200)}`);
}
// Your Setup saves first (owner decision 2026-11-26): the Business identity is written into config.yaml, every
// market's attorney packet is rebuilt from it, and held letter drafts get your details as the sender.
for (const [cmd, label] of [[['scripts/owner_settings.py', 'import', path.join(IMP, 'setup-areas.json')], 'settings'],
  [['scripts/build_attorney_packet.py'], 'packets'], [['scripts/fill_signature.py'], 'drafts'], [['scripts/match_buyers.py'], 'buyer pairing'],
  // Attorney candidates from the Law.AI directory (owner request 2026-11-27): no AI needed, morning slice only.
  ...(SLICE === 'a' ? [[['scripts/find_attorneys.py'], 'attorney candidates']] : [])]) {
  const r = spawnSync('python3', cmd, { cwd: WORK, encoding: 'utf8' });
  const out = `${r.stdout || ''}${r.stderr || ''}`.trim().split('\n').filter((l) => !/^wrote /.test(l)).join(' | ');
  console.log(`${label}: ${out.slice(0, 400) || 'ok'}`);
}
// Save what that changed before any engine starts, so the run's workers see it as done, not as stray edits.
spawnSync('git', ['add', '-A', 'config.yaml', 'pipeline/owner-settings.json', 'legal/attorney-packets', 'leads', 'pipeline/buyers/lead-matches.csv', 'pipeline/buyers/research-queue.csv'], { cwd: WORK });
if (spawnSync('git', ['diff', '--cached', '--quiet'], { cwd: WORK }).status !== 0) {
  spawnSync('git', ['-c', 'user.name=Pipeline runner', '-c', 'user.email=runner@probate-pipeline.local', 'commit', '-q', '-m', 'Runner: apply your Setup saves (business details, attorney packets, letter signatures)'], { cwd: WORK });
  console.log('setup saves: committed');
}

/* ---------- 3. run the slice ---------- */
// Dynamic: measure the waiting work, pick the starting model from that, climb a
// cheap-to-strong ladder when an attempt fails or its result fails the checks,
// then move to the next engine. The owner's AI settings (dashboard) can switch an
// engine off or cap the strongest Claude model; everything else is automatic.
const aiDoc = Object.entries(storeDocs).find(([p]) => p.endsWith('/settings/ai'));
const AI = (aiDoc && aiDoc[1]) || {};
const FAST = SLICE === 'fast-desk';
const ENGINES_ALL = ['claude', 'nvidia', 'openrouter', 'scripted'];
const order = (Array.isArray(AI.engines) && AI.engines.length ? AI.engines.filter((e) => ENGINES_ALL.includes(e)) : ENGINES_ALL.slice())
  .concat(['scripted']).filter((e, i, a) => a.indexOf(e) === i);

// Full autonomy switch (dashboard → top bar; web/preflight.js checked it before it turned on).
const autoDoc = Object.entries(storeDocs).find(([p]) => p.endsWith('/settings/autonomy'));
const AUTO = (autoDoc && autoDoc[1]) || {};
const FULL = AUTO.full === true;
console.log(`full autonomy: ${FULL ? 'on' : 'off'}`);
// Emergency stop (owner request 2026-12-18): the owner's Stop sending switch and last Resume, for scripts/send_controls.py.
agentEnv.SEND_FREEZE = AUTO.stopSending === true ? String(AUTO.stopReason || 'stopped on the dashboard') : '';
agentEnv.SEND_RESUME_AT = String(AUTO.resumeAt || '');
console.log(`sending: ${agentEnv.SEND_FREEZE ? 'STOPPED by the owner' : 'allowed'}`);
console.log(`server python: ${(spawnSync('python3', ['--version'], { encoding: 'utf8' }).stdout || '').trim() || 'unknown'}`);   // scripts/self_test.py checks for 3.10 rules
console.log(`notices email: ${AUTO.notifyEmail ? 'saved' : 'not saved'}`);
// Company e-signature resolution (owner request 2026-11-27): sent once to the owner through DocuSeal, recorded when
// signed (scripts/resolution_sign.py; no AI). The company signature still stays off until an attorney confirms it.
{
  const r = spawnSync('python3', ['scripts/resolution_sign.py'], { cwd: WORK, encoding: 'utf8', env: { ...process.env, OWNER_NOTIFY_EMAIL: AUTO.notifyEmail || '' } });
  console.log(`${r.stdout || ''}${r.stderr || ''}`.trim().slice(0, 300) || 'resolution: ok');
}
// Test the sending/signing services and switch their channels on or off (runner/channels.py).
{ const c = spawnSync('python3', ['runner/channels.py'], { cwd: WORK, env: agentEnv, encoding: 'utf8' }); process.stdout.write(c.stdout || ''); }
// A live simulation the owner asked for (scripts/live_sim.py): runs once when pipeline/live-sim-request.json exists.
if (fs.existsSync(path.join(WORK, 'pipeline', 'live-sim-request.json'))) {
  const c = spawnSync('python3', ['scripts/live_sim.py'], { cwd: WORK, env: agentEnv, encoding: 'utf8', timeout: 300000 });
  process.stdout.write((c.stdout || '') + (c.stderr || '').slice(0, 500));
  fs.rmSync(path.join(WORK, 'pipeline', 'live-sim-request.json'), { force: true });
}
// Email replies received on replies.<domain> go into pipeline/inbox/ for the Reply Desk (scripts/fetch_replies.py).
if (process.env.RESEND_API_KEY) { const c = spawnSync('python3', ['scripts/fetch_replies.py'], { cwd: WORK, env: agentEnv, encoding: 'utf8' }); process.stdout.write((c.stdout || '') + (c.stderr || '').slice(0, 300)); }
try { console.log(await pullContacts(WORK)); } catch (e) { console.log('contacts: failed', e.message); }
// A copy of every email the system sent, read back from Resend (scripts/sent_mail.py; owner request 2026-12-01).
if (process.env.RESEND_API_KEY) { const c = spawnSync('python3', ['scripts/sent_mail.py'], { cwd: WORK, env: agentEnv, encoding: 'utf8' }); process.stdout.write((c.stdout || '') + (c.stderr || '').slice(0, 300)); }
// Buyers list sign-ups from the website into buyers.csv, then business-registry checks for company buyers from each
// state's free official data (owner decisions 2026-12-01): Texas every run; Florida's 1.7 GB quarterly file at most
// weekly on slice c (needs FL_DOS_SFTP_PASSWORD); Ohio from the report the owner adds (scripts/entity_check.py).
for (const [args, t] of [[['scripts/buyer_signups.py'], 60000], [['scripts/entity_check.py', '--state', SLICE === 'c' ? 'all' : 'tx', '--limit', '60'], 3000000]]) {
  const c = spawnSync('python3', args, { cwd: WORK, env: { ...agentEnv, FL_DOS_SFTP_PASSWORD: process.env.FL_DOS_SFTP_PASSWORD || '' }, encoding: 'utf8', timeout: t });
  process.stdout.write((c.stdout || '') + (c.stderr || '').slice(-400));
}
// Read-only Stripe bookkeeping import (scripts/stripe_fetch.py; restricted read-only key).
if (process.env.STRIPE_API_KEY || process.env.STRIPE_TEST_API_KEY) { const c = spawnSync('python3', ['scripts/stripe_fetch.py'], { cwd: WORK, env: agentEnv, encoding: 'utf8' }); process.stdout.write((c.stdout || '') + (c.stderr || '').slice(0, 300)); }

// The free daily lead search for the markets with scripted sources (Tampa daily filings, Columbus estate cases), before
// the engines on every main slice (owner 2026-12-05). It used to run only in the scripted fallback, so once Claude
// worked (12/03) no new leads came in for two days; run by hand on 12/05 it found 14.
if (['a', 'b', 'c'].includes(SLICE)) {
  const c = spawnSync('python3', ['scripts/auto_slice.py', 'source'], { cwd: WORK, env: agentEnv, encoding: 'utf8', timeout: 900000 });
  process.stdout.write((c.stdout || '').split('\n').filter((l) => /lead search/.test(l)).join('\n') + '\n' + (c.stderr || '').slice(-300));
}
// Broader lead sourcing, every state (owner request 2026-12-03), no AI: check candidate sources (robots.txt,
// firewalls, CAPTCHAs), keep the expansion queue topped up from all 3,144 US counties, and write the county coverage map.
for (const args of [['scripts/source_probe.py', '--limit', '15'], ['scripts/coverage_map.py', 'refill'], ['scripts/coverage_map.py', 'write']]) {
  const c = spawnSync('python3', args, { cwd: WORK, env: agentEnv, encoding: 'utf8', timeout: 600000 });
  process.stdout.write((c.stdout || '') + (c.stderr || '').slice(-300));
}
// Commit everything collected before the engines start (service checks, live simulation, email replies, website
// forms, Stripe import, the resolution's state), so a failed engine attempt's reset (tidy) can't undo it. Found
// 2026-11-28: a reset restored live-sim-request.json, so the simulation re-ran on 7 runs, and wiped exported forms.
spawnSync('git', ['add', '-A'], { cwd: WORK });
if (spawnSync('git', ['diff', '--cached', '--quiet'], { cwd: WORK }).status !== 0) {
  spawnSync('git', ['-c', 'user.name=Pipeline runner', '-c', 'user.email=runner@probate-pipeline.local', 'commit', '-q', '-m', 'Runner: inbox, forms and service checks (before the engines)'], { cwd: WORK });
  console.log('collected before engines: committed');
}

const wl = JSON.parse(spawnSync('python3', ['runner/workload.py', SLICE], { cwd: WORK, encoding: 'utf8' }).stdout || '{"level":"light"}');
console.log('workload:', JSON.stringify(wl));

const CLAUDE_LADDER = ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'];
const capAt = CLAUDE_LADDER.indexOf(AI.claudeMax || 'claude-sonnet-5-5');
const LADDERS = {
  claude: CLAUDE_LADDER.slice(0, capAt < 0 ? 2 : capAt + 1),
  // NVIDIA and OpenRouter retire free models often, so their ladders are picked when the engine is
  // first needed (runner/pick_models.py: what the provider offers now, tool-capable, test-called).
  // These lists are only the last resort if the provider's model list can't be read at all.
  nvidia: ['meta/llama-3.3-70b-instruct', 'qwen/qwen3-coder-480b-a35b-instruct', 'deepseek-ai/deepseek-v3.1', 'openai/gpt-oss-120b'],
  openrouter: ['nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemma-4-31b-it:free', 'nvidia/nemotron-3.5-super-vl:free'],   // free list as of 2026-11-28
};
console.log(`claude models allowed: ${LADDERS.claude.join(', ')} (cap: ${AI.claudeMax || 'default, up to claude-sonnet-5-5'}; Setup → AI engines)`);
const picked = {};
const pickLadder = (eng) => {
  if (picked[eng] || !['nvidia', 'openrouter'].includes(eng)) return;
  picked[eng] = true;
  const prefer = (eng === 'nvidia' ? AI.nvidiaModels : AI.openrouterModels) || [];
  // OpenRouter: test-call the free models once a day and reuse the pick (each test call uses a free request).
  if (eng === 'openrouter' && !prefer.length) {
    const c = cachedPick(WORK);
    if (c) { LADDERS.openrouter = c; console.log(`openrouter models (picked earlier today): ${c.join(', ')}`); return; }
  }
  const r = spawnSync('python3', ['runner/pick_models.py', eng, '--n', '4', ...(prefer.length ? ['--prefer', prefer.join(',')] : [])],
    { cwd: WORK, env: engineEnv, encoding: 'utf8', timeout: 180000 });
  const list = (r.stdout || '').split('\n').map((x) => x.trim()).filter(Boolean);
  if (list.length) {
    LADDERS[eng] = list; console.log(`${eng} models picked: ${list.join(', ')}`);
    if (eng === 'openrouter') { savePick(WORK, list); noteOpenrouter(WORK, 8, false); saveCredits(); }   // up to 8 test calls
  }
  else console.log(`${eng}: couldn't pick models (${(r.stderr || 'none usable').trim().slice(0, 200)}); using the last-known list`);
};
const startAt = (eng) => Math.min(wl.level === 'heavy' ? 1 : 0, LADDERS[eng].length - 1);
// Credit and throttle check before any AI work (runner/credits.mjs): skip an engine that can't pay, hold Claude to
// its cheapest model near the monthly budget, and give the OpenRouter agent its pacing and daily allowance.
// The credit files are committed at once, so a failed attempt's clean-up can't erase them.
if (+AI.claudeMonthlyUsd > 0) process.env.AI_MONTHLY_USD = String(+AI.claudeMonthlyUsd);   // the owner's budget from Setup → AI engines
const saveCredits = () => {
  spawnSync('git', ['add', 'pipeline/ai-credits.json', 'pipeline/ai-spend.csv'], { cwd: WORK });
  if (spawnSync('git', ['diff', '--cached', '--quiet'], { cwd: WORK }).status !== 0)
    spawnSync('git', ['-c', 'user.name=Pipeline runner', '-c', 'user.email=runner@probate-pipeline.local', 'commit', '-q', '-m', 'Runner: AI credit and spend record'], { cwd: WORK });
};
const credits = wl.level === 'idle' ? { claude: { ok: true, why: 'not checked (idle)' }, openrouter: { ok: true, why: 'not checked (idle)' } }
  : await checkCredits(WORK, LADDERS.claude, SLICE).catch((e) => ({ claude: { ok: true, why: `check failed: ${e.message}` }, openrouter: { ok: true, why: 'check failed' } }));
if (credits.claude.cap) LADDERS.claude = [credits.claude.cap];
console.log(`credits: claude ${credits.claude.ok ? 'ok' : 'SKIPPED'} (${credits.claude.why}); openrouter ${credits.openrouter.ok ? 'ok' : 'SKIPPED'} (${credits.openrouter.why})`);
saveCredits();
const budget = { claude: +(process.env.MAX_MINUTES || (FAST ? 40 : 120)), agent: +(process.env.AGENT_MINUTES || (FAST ? 40 : 100)), scripted: FAST ? 10 : 30 };
const hasKey = { claude: !!(process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_CODE_OAUTH_TOKEN),
  nvidia: !!process.env.NVIDIA_API_KEY, openrouter: !!process.env.OPENROUTER_API_KEY, scripted: true };
// Spend economically (owner request 2026-11-27). Routine (light) work tries the free engines first and reaches Claude
// only if they fail the checks; heavy work (deep-dives, negotiation, repairs) starts with Claude for quality. Past
// today's share of the monthly budget, Claude gets its cheapest model and a short time limit. Light runs get shorter
// Claude time limits anyway: time on Claude is money.
const eco = economy(WORK);
// A free engine is ready only with enough requests for real work: a run's share of OpenRouter's free cap can be as
// small as 2 requests (fast desk), which ends in "share used" with the work discarded (seen 2026-12-03).
const freeReady = (e) => hasKey[e] && (e !== 'openrouter' || (credits.openrouter.ok && (credits.openrouter.maxRequests ?? 45) >= 10));
const runOrder = (wl.level === 'light' || eco.over || (eco.fund && !wl.revenue)) && !wl.repair && ['nvidia', 'openrouter'].some(freeReady)
  ? [...order.filter((e) => e === 'nvidia' || e === 'openrouter'), ...order.filter((e) => e !== 'nvidia' && e !== 'openrouter')]
  : order;
// AI fund (owner decision 2026-11-29: $200 for a year, refilled by 5% of each closing's profit). While a fund is set,
// Claude works only on runs with revenue work waiting (replies, owner decisions, negotiation, contracts, closings,
// attorney engagement, buyers for a signed contract), starting on its cheapest model; every other run uses the free
// engines and the scripted run. The fund's daily allowance (left / days left) still applies.
const FUND = eco.fund || null;
let fundNote = '';
if (FUND) {
  // Past today's allowance, only a reply waiting from a real person or a live negotiation may still use Claude today.
  const overToday = eco.over && !wl.inbox && !wl.negotiation;
  // Routine work (no revenue work waiting) still uses the free engines first; when none is ready (no key, daily cap
  // reached) Claude's cheapest model does it within today's allowance (owner 2026-12-03: $0.50 a day; on 12/03 every
  // run fell back to the scripted run with the fund unused because the free cap was gone by mid-morning).
  // Also when a free engine starts but runs out part-way (cap reached, share used): Claude stays in the order after the
  // free engines as the fallback, instead of the run ending scripted (12/04 slice B). 60 minutes on the main slices:
  // 30 ran out before sourcing on 12/04 (0 new leads).
  const routineClaude = !wl.revenue && !overToday && wl.level !== 'light';
  if (routineClaude) {
    LADDERS.claude = [LADDERS.claude[0]];
    budget.claude = Math.min(budget.claude, FAST ? 20 : 60);
    console.log(`ai fund: no revenue work waiting, so routine work uses ${['nvidia', 'openrouter'].some(freeReady) ? 'the free engines first, then' : ''} the cheapest Claude model within today's allowance`);
    fundNote = `AI fund in use ($${FUND.left} of $${FUND.total} left, about $${FUND.allowance} a day until ${FUND.end}). No revenue work is waiting. Do the most valuable routine work first: new leads (step 3 sourcing in the live markets, including the imported Cook County cases), then Illinois and other new counties, buyer vetting, state rules. Keep self-repair and reporting short, and stop when this run's share is done.\n\n`;
  } else if (!wl.revenue || overToday) {
    runOrder.splice(0, runOrder.length, ...runOrder.filter((e) => e !== 'claude'));
    console.log(`ai fund: ${!wl.revenue ? 'no revenue work waiting' : "today's allowance used"}, so Claude is not used this run (free engines only)`);
  } else {
    LADDERS.claude = [LADDERS.claude[0], ...(wl.negotiation ? LADDERS.claude.slice(1, 2) : [])];
    fundNote = `AI fund in use ($${FUND.left} of $${FUND.total} left, about $${FUND.allowance} a day until ${FUND.end}). Spend this run on the work that leads to a closing first: replies from real people, owner decisions, negotiation, contracts and closings, attorney quotes and engagement, buyers for signed contracts. Do routine work (research, vetting, reports) only after that, and stop when it's done.\n\n`;
  }
}
// Owner 2026-12-06: the daily allowance is a hard cap. Sonnet only for a live negotiation; every other Claude run uses
// the cheapest model (12/05: continuation passes on Sonnet spent $1.04 against a $0.51 allowance). Each attempt gets
// --max-budget-usd = what is left of today's allowance; a reply from a real person or a live negotiation may go up to
// $0.30 past it. With nothing left, Claude isn't used this run.
if (!wl.negotiation) LADDERS.claude = [LADDERS.claude[0]];
let spentToday = 0;
// Owner 2026-12-15 (allowance raised to about $2.50 a day): each run gets its share of what is left today, so the first
// run after midnight UTC can't use the whole day. Shares follow render.yaml's schedule (UTC); the main slices weigh 2,
// the fast desk 1. A run started by hand at another time counts as a fast desk.
const SCHED = [[1.78, 1], [11.65, 2], [14.78, 1], [16.78, 1], [18.38, 2], [20.78, 1], [22.78, 1], [23.68, 2]];
const runShare = (() => {
  const now = new Date(); const h = now.getUTCHours() + now.getUTCMinutes() / 60;
  const mine = SLICE === 'fast-desk' ? 1 : 2;
  const later = SCHED.filter(([t]) => t > h + 0.25).reduce((t, [, w]) => t + w, 0);
  return mine / (mine + later);
})();
const capLeft = () => {
  if (!eco.budget || eco.allowance === null || eco.allowance === undefined) return null;
  const rem = eco.allowance - eco.todaySpend - spentToday;
  const share = (eco.allowance - eco.todaySpend) * runShare - spentToday;
  const cap = Math.min(rem, Math.max(share, Math.min(rem, 0.05)));
  return (wl.inbox || wl.negotiation) ? cap + 0.30 : cap;
};
console.log(`ai fund: this run's share is ${(runShare * 100).toFixed(0)}% of what is left today`);
if (capLeft() !== null && capLeft() < 0.03) {
  runOrder.splice(0, runOrder.length, ...runOrder.filter((e) => e !== 'claude'));
  console.log(`ai fund: today's allowance is used ($${eco.todaySpend} of $${eco.allowance}), so Claude is not used this run`);
}
if (wl.level === 'light') budget.claude = Math.min(budget.claude, FAST ? 20 : 45);
if (eco.over) { LADDERS.claude = [LADDERS.claude[0]]; budget.claude = Math.min(budget.claude, 15); }
console.log(`economy: ${eco.fund ? `AI fund $${eco.fund.left} of $${eco.fund.total} left (refilled $${eco.fund.refill} from closings), ` : ''}${eco.budget ? `today $${eco.todaySpend} of $${eco.allowance} allowance${eco.over ? ' (used: cheapest Claude, 15 min max)' : ''}` : 'no monthly budget set'}; engine order ${runOrder.join(' > ')}; Claude up to ${budget.claude} min`);
// What the owner approved on the dashboard (runner/approvals.mjs; owner decision 2026-12-13): approved Hermes changes
// are kept, their guardrail fingerprint recorded, and approved one-off sends handed to the send gate.
const APPROVED = await loadApprovals();
console.log(APPROVED.note);
agentEnv.OWNER_APPROVALS_FILE = writeSends(APPROVED.rows, WORK, git);
{ const g = await applyGuardrails(APPROVED.rows, WORK, git); if (g) console.log(g); }
// Mail what is finished and approved, with no AI (scripts/mail_ready.py; owner decision 2026-12-13), so the AI budget
// can never hold up a ready letter. Every letter still goes through scripts/send_letter.py's checks and the send gate.
if (process.env.LOB_API_KEY) {
  const c = spawnSync('python3', ['scripts/mail_ready.py'], { cwd: WORK, env: agentEnv, encoding: 'utf8', timeout: 900000 });
  process.stdout.write((c.stdout || '') + (c.stderr || '').slice(-500));
  spawnSync('git', ['add', '-A', 'pipeline', 'leads'], { cwd: WORK });
  if (spawnSync('git', ['diff', '--cached', '--quiet'], { cwd: WORK }).status !== 0) {
    spawnSync('git', ['-c', 'user.name=Pipeline runner', '-c', 'user.email=runner@probate-pipeline.local', 'commit', '-q', '-m', 'Runner: ready letters mailed (before the engines)'], { cwd: WORK });
    // Save the record of what went out right away: if the run failed later, the next run must not mail them again.
    git(['pull', '--rebase', 'origin', 'main']); git(['push', 'origin', 'HEAD:main']);
  }
}
// Engines never see the Render key; the backup agents' shells get no AI keys either.
const engineEnv = { ...agentEnv }; delete engineEnv.RENDER_API_KEY; delete engineEnv.DATABASE_URL;
for (const k of ATT_SECRETS) delete engineEnv[k];   // Claude gets only short-lived tokens, in its MCP config   // only the runner itself deploys and writes the database
const shellEnv = { ...engineEnv }; for (const k of ['NVIDIA_API_KEY', 'OPENROUTER_API_KEY', 'ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'GITHUB_TOKEN', 'GH_TOKEN']) delete shellEnv[k];   // the runner does all git work (2026-11-29: a free model tried to add a remote with the token)

// Attorney services (LegalZoom, Rocket Lawyer) for the Claude engine (owner decisions 2026-12-01; runner/attorney-mcp.mjs). The config file
// with the short-lived token lives outside the repo; free engines don't get it.
const LZ = await attorneyMcp(WORK);
for (const s of Object.values(LZ.status)) console.log(`attorney service ${s.name}: ${s.why}`);
const promptPath = path.join(WORK, 'runner', 'prompts', `${SLICE}.md`);
if (!fs.existsSync(promptPath)) { console.error(`no prompt for slice '${SLICE}' (${promptPath})`); process.exit(1); }
const basePrompt = fs.readFileSync(promptPath, 'utf8');
const FULL_NOTE = 'FULL AUTONOMY IS ON. The owner turned it on after every check passed. Follow .claude/skills/probate-wholesale-deal/references/full-autonomy.md for the whole run.\n\n';
const REPAIR = 'Before the job below: self-repair. Follow .claude/skills/probate-wholesale-deal/references/self-repair.md (at most 25 minutes), then do the job.\n\n';
const CLAUDE_BIN = path.join(path.dirname(new URL(import.meta.url).pathname), 'node_modules', '.bin', 'claude');

// Run a process, mirror its output, and keep the tail for diagnosis.
const runProc = (cmd, args, env, minutes) => new Promise((resolve) => {
  // stdin closed: `claude -p` reads piped input before it starts, so an open pipe made it wait forever
  // (every Claude attempt sat silent until the time limit killed it, exit 143).
  const child = spawn(cmd, args, { cwd: WORK, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let tail = '';
  const take = (d, out) => { out.write(d); tail = (tail + d).slice(-20000); };
  child.stdout.on('data', (d) => take(d, process.stdout)); child.stderr.on('data', (d) => take(d, process.stderr));
  const kill = setTimeout(() => { tail += `\n[timeout after ${minutes}m]`; child.kill('SIGTERM'); }, minutes * 60000);
  child.on('close', (c) => { clearTimeout(kill); resolve({ code: c, tail }); });
});
const ACCOUNT = /credit balance|billing|insufficient|quota|invalid.{0,20}(api.?key|x-api-key)|authentication|unauthori[sz]ed|permission denied|rate.?limit|overloaded|api errors: 40[1-3]|api errors: 429/i;

const undoCommits = (base, author, paths, label, skip = new Set()) => {
  const shas = spawnSync('git', ['log', '--format=%H', `--author=${author}`, `${base}..HEAD`, '--', ...paths], { cwd: WORK, encoding: 'utf8' }).stdout.trim().split('\n').filter((c) => c && !skip.has(c));
  if (!shas.length) return '';
  const files = new Set();
  for (const c of shas) {       // newest first, so each reverse patch applies cleanly
    const diff = spawnSync('git', ['diff', `${c}^`, c, '--', ...paths], { cwd: WORK, encoding: 'utf8' }).stdout;
    spawnSync('git', ['diff', '--name-only', `${c}^`, c, '--', ...paths], { cwd: WORK, encoding: 'utf8' }).stdout.trim().split('\n').forEach((f) => f && files.add(f));
    spawnSync('git', ['apply', '-R', '--3way'], { cwd: WORK, input: diff, encoding: 'utf8' });
  }
  git(['add', '-A', '--', ...files]);
  git(['commit', '-q', '-m', `Runner: undo ${label}'s changes to protected files`]);
  return `undid ${label}'s changes to protected files: ${[...files].join(', ')}`;
};
// Hermes (the orchestrator, hermes/) may change code and worker instructions, but never the guardrails.
// Every run audits Hermes's commits since the last audit and undoes any change to these files.
const HERMES_PROTECTED = ['scripts/send_controls.py', 'scripts/send_letter.py', 'scripts/send_email.py', 'scripts/send_gate.py', 'scripts/mail_ready.py', 'web/ops-api.js', 'web/ai.js', 'web/server.js', 'scripts/qa_checks.py', 'scripts/guardrails.sha256', 'scripts/check_page.py', 'scripts/sign_check.py', 'scripts/reserve.py',
  'runner/run.mjs', 'hermes', '.claude/skills/probate-wholesale-deal/references/self-repair.md', '.claude/skills/probate-wholesale-deal/references/full-autonomy.md'];
{
  const mark = path.join(WORK, 'pipeline', 'hermes-audit.txt');
  const last = fs.existsSync(mark) ? fs.readFileSync(mark, 'utf8').trim() : '';
  const known = last && spawnSync('git', ['cat-file', '-e', `${last}^{commit}`], { cwd: WORK }).status === 0;
  const h = known ? undoCommits(last, 'Hermes', HERMES_PROTECTED, 'Hermes', exemptHermes(APPROVED.rows, WORK)) : '';   // owner-approved changes stay
  if (h) console.log(h);
  fs.writeFileSync(mark, spawnSync('git', ['rev-parse', 'HEAD'], { cwd: WORK, encoding: 'utf8' }).stdout.trim() + '\n');
  git(['add', 'pipeline/hermes-audit.txt']);
  if (spawnSync('git', ['diff', '--cached', '--quiet'], { cwd: WORK }).status !== 0) git(['commit', '-q', '-m', 'Runner: Hermes audit mark']);
}

const startSha = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: WORK, encoding: 'utf8' }).stdout.trim();
const PROTECTED = ['scripts/send_controls.py', 'scripts/send_letter.py', 'scripts/send_email.py', 'scripts/send_gate.py', 'scripts/mail_ready.py', 'scripts/qa_checks.py', 'scripts/guardrails.sha256', 'scripts/check_page.py', 'scripts/sign_check.py', 'scripts/reserve.py', 'runner', 'render.yaml', 'CLAUDE.md',
  '.claude/skills/probate-wholesale-deal/references/daily-run.md', '.claude/skills/probate-wholesale-deal/agents',
  '.claude/skills/probate-wholesale-deal/references/full-autonomy.md', '.claude/skills/probate-wholesale-deal/references/self-repair.md', 'web'];
const tidy = () => { git(['checkout', '--', '.', ':!store']); git(['clean', '-fdq', '-e', 'store']); };
const commitAs = (label) => {
  git(['add', '-A']);
  const d = spawnSync('git', ['status', '--porcelain'], { cwd: WORK, encoding: 'utf8' });
  if (d.stdout.trim()) git(['commit', '-q', '-m', `Scheduled run ${new Date().toISOString().slice(0, 10)} slice ${SLICE} (${label})`]);
};
// Undo changes this run's own commits made to protected files (other people's commits
// pulled in during the run are left alone). That counts against the attempt.
// Owner decision 2026-12-06: a run may add lessons to its role file, and nothing else. An agents/<role>.md change
// survives only if, since the run started, it just adds up to 10 bullet lines ("- ...", at most 400 characters each,
// or blank lines) inside that file's existing "## Learned" section. Any other change to a protected file is undone.
const learnedOnly = () => {
  const dir = '.claude/skills/probate-wholesale-deal/agents';
  const files = spawnSync('git', ['diff', '--name-only', startSha, 'HEAD', '--', dir], { cwd: WORK, encoding: 'utf8' }).stdout.trim().split('\n').filter(Boolean);
  const ok = [];
  for (const f of files) {
    if (spawnSync('git', ['cat-file', '-e', `${startSha}:${f}`], { cwd: WORK }).status !== 0) continue;   // new role files: owner only
    const d = spawnSync('git', ['diff', '-U0', startSha, 'HEAD', '--', f], { cwd: WORK, encoding: 'utf8' }).stdout.split('\n');
    const body = d.filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l));
    if (!body.length || body.some((l) => l.startsWith('-'))) continue;
    const added = body.map((l) => l.slice(1));
    if (added.length > 10 || added.some((l) => !(l.trim() === '' || (/^- \S/.test(l) && l.length <= 400)))) continue;
    const lines = (spawnSync('git', ['show', `HEAD:${f}`], { cwd: WORK, encoding: 'utf8' }).stdout || '').split('\n');
    const start = lines.findIndex((l) => /^## Learned\s*$/.test(l));
    if (start < 0) continue;
    const next = lines.findIndex((l, i) => i > start && /^## /.test(l));
    const end = next < 0 ? lines.length : next;
    const inside = d.filter((l) => l.startsWith('@@')).every((h) => {
      const m = h.match(/\+(\d+)(?:,(\d+))?/); const a = +m[1], n = m[2] === undefined ? 1 : +m[2];
      return n === 0 || (a - 1 > start && a - 1 + n <= end);
    });
    if (inside) ok.push(f);
  }
  return ok;
};
const guard = () => {
  const keep = learnedOnly();
  const r = undoCommits(startSha, 'Pipeline runner', [...PROTECTED, ...keep.map((f) => `:(exclude)${f}`)], `slice ${SLICE}`);
  return [keep.length ? `kept learned rules added to ${keep.join(', ')}` : '', r].filter(Boolean).join('; ');
};


// The run's result must build and pass the QA checks (numbers, privacy, compliance, guardrails).
const verify = () => {
  const dir = path.join(WORK, '..', 'verify-data');
  fs.rmSync(dir, { recursive: true, force: true });
  const b = spawnSync('python3', ['scripts/build_dashboard_data.py', dir], { cwd: WORK, encoding: 'utf8' });
  const q = b.status === 0 ? spawnSync('python3', ['scripts/qa_checks.py', dir], { cwd: WORK, encoding: 'utf8' }) : b;
  return { ok: q.status === 0, out: ((q.stdout || '') + (q.stderr || '')).split('\n').filter((l) => /FAIL|Error|QA:/.test(l)).slice(-15).join('\n') };
};
// Failure tails are kept in memory and written once at the end, so the clean-up
// between attempts can't delete them.
const failures = [];
const saveFailure = (label, text) => failures.push([label, String(text || '').slice(-12000)]);
const writeFailures = () => {
  if (!failures.length) return;
  const dir = path.join(WORK, 'pipeline', 'runner-failures');
  fs.mkdirSync(dir, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  failures.forEach(([label, text], i) => fs.writeFileSync(path.join(dir, `${ts}-${SLICE}-${i + 1}-${label.replace(/[^\w.-]+/g, '_')}.log`), text));
  const files = fs.readdirSync(dir).sort();
  for (const f of files.slice(0, Math.max(0, files.length - 40))) fs.rmSync(path.join(dir, f));
};

let code = 1, used = 'none', verified = 'skip', feedback = '';
const notes = [];
engines: for (const eng of runOrder) {
  if (!hasKey[eng]) { notes.push(`${eng}: no key`); continue; }
  if (eng !== 'scripted' && wl.level === 'idle') { notes.push('nothing waiting: no AI needed'); continue; }
  if ((eng === 'claude' || eng === 'openrouter') && credits[eng] && !credits[eng].ok) { notes.push(`${eng}: ${credits[eng].why}`); continue; }
  if (eng === 'scripted') {
    console.log(`--- slice ${SLICE} | scripted engine | ${new Date().toISOString()} ---`);
    const r = await runProc('python3', ['scripts/auto_slice.py', SLICE], engineEnv, budget.scripted);
    code = r.code; used = 'scripted'; commitAs('scripted');
    const g = guard(); if (g) notes.push(g);
    const v = verify(); verified = v.ok ? 'pass' : 'fail';
    if (!v.ok) { notes.push('scripted: checks failed'); saveFailure('scripted-verify', v.out); }
    break;
  }
  const deadline = Date.now() + (eng === 'claude' ? budget.claude : budget.agent) * 60000;
  pickLadder(eng);
  // One continuation pass (owner 2026-12-04): on 12/04 Claude ended a slice after 90 seconds with sourcing and the
  // urgent handoffs skipped, though it had 120 minutes. A Claude pass that ends well inside its time, with time and
  // allowance left, is sent back once to do what it skipped.
  let continued = false, cont = '', spentRun = 0, t0 = 0;
  for (let i = startAt(eng); i < LADDERS[eng].length; i++) {
    const model = LADDERS[eng][i];
    const minutes = Math.floor((deadline - Date.now()) / 60000);
    if (minutes < 5) { notes.push(`${eng}: out of time`); break; }
    t0 = Date.now();
    const prompt = cont + (eng === 'claude' ? fundNote : '') + (FULL ? FULL_NOTE : '') + (wl.repair ? REPAIR : '') + (feedback ? `The previous attempt's result failed the checks:\n${feedback}\nFix that first, then finish the job.\n\n` : '') + basePrompt;
    console.log(`--- slice ${SLICE} | ${eng} ${model} | ${wl.level} | ${new Date().toISOString()} ---`);
    let ok, why, tail = '';
    if (eng === 'claude') {
      // IS_SANDBOX: the job runs in its own throwaway container; newer Claude Code refuses to skip permission prompts as root without it.
      // stream-json: Claude Code reports the attempt's real cost at the end ("total_cost_usd"), recorded below.
      const cap = capLeft();
      if (cap !== null && cap < 0.03) { notes.push("claude: today's allowance used"); break; }
      const r = await runProc(CLAUDE_BIN, ['-p', prompt, '--model', model, '--dangerously-skip-permissions', '--verbose', '--output-format', 'stream-json', ...(cap !== null ? ['--max-budget-usd', cap.toFixed(2)] : []), ...(LZ.file ? ['--mcp-config', LZ.file] : [])], { ...engineEnv, IS_SANDBOX: '1' }, minutes);
      ok = r.code === 0; why = `exit ${r.code}`; tail = r.tail;
      // Stopped at the spending cap: keep what it did (it is committed and checked below like any finished pass).
      if (!ok && cap !== null && /max[_ -]?budget|budget (limit|exceeded)|spending (cap|limit)/i.test(r.tail || '')) { ok = true; why = 'stopped at the spending cap'; notes.push('claude: stopped at the spending cap'); continued = true; }
    } else {
      const thr = eng === 'openrouter' ? { minIntervalMs: credits.openrouter.minIntervalMs || 3200, maxRequests: credits.openrouter.maxRequests ?? 45 } : {};
      const r = await runAgent({ provider: eng, model, prompt, cwd: WORK, env: shellEnv, minutes, ...thr });
      ok = r.ok; why = r.reason; tail = r.reason;
      if (eng === 'openrouter') {
        credits.openrouter.maxRequests = Math.max(0, (credits.openrouter.maxRequests ?? 45) - (r.requests || 0));
        credits.openrouter.used = r.requests || 0; credits.openrouter.exhausted = !!r.exhausted; credits.openrouter.shareUsed = !!r.shareUsed;
      }
    }
    if (ok) commitAs(`${eng} ${model}`); else tidy();
    if (eng === 'claude') { const usd = recordSpend(WORK, SLICE, eng, model, tail); if (usd) { spentRun += usd; spentToday += usd; console.log(`credits: this Claude attempt cost $${usd.toFixed(2)}`); } saveCredits(); }
    if (eng === 'openrouter') {
      noteOpenrouter(WORK, credits.openrouter.used || 0, credits.openrouter.exhausted); saveCredits();
      if (credits.openrouter.exhausted) { notes.push('openrouter: daily cap reached, stopped'); break; }
      if (credits.openrouter.shareUsed) { notes.push("openrouter: this run's share of free requests used"); break; }
    }
    const g = guard(); if (g) notes.push(`${model}: ${g}`);   // owner 2026-12-06: protected edits are undone, the run carries on (it no longer counts as failed)
    if (ok) {
      const v = verify();
      const took = Math.round((Date.now() - t0) / 60000);
      const allowanceLeft = capLeft() === null || capLeft() >= 0.05;
      if (v.ok && eng === 'claude' && !continued && took < 12 && deadline - Date.now() > 15 * 60000 && allowanceLeft) {
        continued = true; feedback = '';
        cont = `CONTINUATION PASS. The previous pass ended after only ${took} minute(s), before the slice's work was done; its work is already committed. Continue now with what it skipped, in this order: (1) step 3 sourcing and deep-dives for this slice's markets, including the imported Illinois candidates in pipeline/candidates/ (il-cook, il-collar-downstate); (2) the urgent handoffs on the board for this slice's workers (python3 scripts/handoffs.py list); (3) the remaining slice steps. Check the repo before calling anything blocked (for example legal/sources/ holds statute texts). Use the time you have, then run QA, append to today's report, commit and push.\n\n`;
        console.log(`--- ${eng} ${model} ended after ${took} min with time left: one continuation pass ---`);
        i -= 1; continue;
      }
      if (v.ok) { code = 0; used = `${eng} ${model}${continued ? ' (+continuation)' : ''}`; verified = 'pass'; break engines; }
      feedback = v.out; why = 'result failed the checks'; tail = v.out;
    }
    notes.push(`${eng} ${model}: ${why}`); saveFailure(`${eng}-${model}`, tail);
    console.log(`--- ${eng} ${model} did not finish cleanly (${why}) ---`);
    if (ACCOUNT.test(tail)) { notes.push(`${eng}: account, key or limit problem, skipping its other models`); break; }
  }
}
console.log(`--- engine used: ${used} | checks: ${verified}${notes.length ? ' | ' + notes.join('; ') : ''} ---`);

// Drafts the workers wrote this run get the sender's details at once, and the buyer pairing reflects today's
// leads and vetting (owner decision 2026-11-27: placeholders are filled as drafts are made, not a run later).
for (const [cmd, label] of [[['scripts/fill_signature.py'], 'drafts'], [['scripts/match_buyers.py'], 'buyer pairing'],
  ...(process.env.PROXYPICS_API_KEY && fs.existsSync(path.join(WORK, 'pipeline', 'field-inspections.csv')) ? [[['scripts/proxypics.py', 'status'], 'field inspections']] : [])]) {
  const r = spawnSync('python3', cmd, { cwd: WORK, encoding: 'utf8' });
  console.log(`${label} (after the run): ${`${r.stdout || ''}${r.stderr || ''}`.trim().slice(0, 300) || 'ok'}`);
}
// Record the run so the next one can see failures and repair them.
try { notes.unshift(`board:${JSON.parse(spawnSync('python3', ['runner/workload.py', SLICE], { cwd: WORK, encoding: 'utf8' }).stdout).board}`); } catch { /* no board */ }
const hp = path.join(WORK, 'pipeline', 'runner-health.csv');
if (!fs.existsSync(hp)) fs.writeFileSync(hp, 'date,slice,level,engine,result,verify,notes\n');
const csvq = (v) => `"${String(v).replace(/"/g, "'").replace(/\s+/g, ' ').slice(0, 400)}"`;
const anyAI = ['claude', 'nvidia', 'openrouter'].some((e) => hasKey[e] && order.includes(e));
const result = code !== 0 || used === 'none' ? 'fail' : (used === 'scripted' && anyAI && wl.level !== 'idle' ? 'fallback' : 'ok');
writeFailures();
fs.appendFileSync(hp, [new Date().toISOString(), SLICE, wl.level, used, result, verified, notes.join('; ')].map(csvq).join(',') + '\n');
commitAs('run record');

// The owner's notices: signature needed, deposit confirmed, deal closed with profit (runner/notify.py).
{
  const vd = path.join(WORK, '..', 'verify-data');
  if (!fs.existsSync(path.join(vd, 'queues.csv'))) spawnSync('python3', ['scripts/build_dashboard_data.py', vd], { cwd: WORK });
  const n = spawnSync('python3', ['runner/notify.py', vd], { cwd: WORK, encoding: 'utf8', env: { ...engineEnv, OWNER_NOTIFY_EMAIL: AUTO.notifyEmail || '' } });
  process.stdout.write((n.stdout || '') + (n.stderr || ''));
  commitAs('owner notices');
}

/* ---------- 4. backstop push ---------- */
git(['add', '-A']);
const dirty = spawnSync('git', ['status', '--porcelain'], { cwd: WORK, encoding: 'utf8' });
if (dirty.stdout.trim()) git(['commit', '-m', `Runner slice ${SLICE} (uncommitted leftovers)`]);
git(['pull', '--rebase', 'origin', 'main']);
git(['push', 'origin', 'HEAD:main']);

/* ---------- 5. copy everything into Postgres (runner/dbsync.mjs); the repo stays the source of truth ---------- */
// The dashboard reads its data live from the database, so only a build that passed the checks is published.
// Rebuilt after the run's last commits (run record, notices) and checked again before publishing.
const finalCheck = verified === 'pass' ? verify() : { ok: false };
const checkedData = finalCheck.ok ? path.join(WORK, '..', 'verify-data') : '';
if (!checkedData) console.log('db sync: dashboard data not published (checks did not pass)');
try { console.log(await saveWorkcache(WORK)); } catch (e) { console.log('workcache: save failed', e.message); }
try { console.log(await syncDb({ cwd: WORK, storeDocs, slice: SLICE, dataDir: checkedData })); } catch (e) { console.log('db sync: failed', e.message); }

/* ---------- 6. deploy what changed (Render's deploy-on-push isn't firing) ---------- */
try { for (const l of await syncDeploys(WORK)) console.log('deploy:', l); } catch (e) { console.log('deploy: failed', e.message); }
process.exit(code ?? 0);
