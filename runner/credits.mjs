/* credits.mjs — know what the AI engines can spend before a run starts (owner decision 2026-11-27).

   Claude (Anthropic): Anthropic has no API for the prepaid credit balance, so each run makes one tiny test call
   (1 output token on the cheapest model, a fraction of a cent). "Credit balance is too low" means Claude is skipped
   for this run (no wasted attempts) and the owner is emailed once a day (runner/notify.py). Every Claude attempt's
   real cost (from Claude Code's own report) is added to pipeline/ai-spend.csv; with a monthly budget in config.yaml
   (ai_budget.claude_monthly_usd), Claude is held to its cheapest model past 80% and skipped at 100% until next month.

   OpenRouter: its key API reports the limit left and whether the account is on the free tier (50 free-model requests
   a day, or 1,000 once $10 of credit was ever bought; 20 a minute either way). The runner keeps its own daily count,
   paces requests under the per-minute cap and stops, instead of retrying, when the day's cap is reached.

   State: pipeline/ai-credits.json (no keys). */
import fs from 'node:fs';
import path from 'node:path';

const today = () => new Date().toISOString().slice(0, 10);
const month = () => new Date().toISOString().slice(0, 7);
const statePath = (cwd) => path.join(cwd, 'pipeline', 'ai-credits.json');
export const readState = (cwd) => { try { return JSON.parse(fs.readFileSync(statePath(cwd), 'utf8')); } catch { return {}; } };
export const writeState = (cwd, s) => fs.writeFileSync(statePath(cwd), JSON.stringify(s, null, 1) + '\n');

// AI fund (owner decision 2026-11-29): a fund for a whole period (e.g. $200 for 365 days), refilled by a share of
// each closing's profit (same profit rule as scripts/reserve.py). Daily allowance = what's left / days left, so a quiet
// day leaves more for a busy one. Returns null when no fund is configured.
const cfgText = (cwd) => fs.readFileSync(path.join(cwd, 'config.yaml'), 'utf8');
const cfgNum = (cwd, k) => { const m = cfgText(cwd).match(new RegExp(`^\\s+${k}:\\s*([\\d.]+)`, 'm')); return m ? +m[1] : 0; };
const cfgDay = (cwd, k) => { const m = cfgText(cwd).match(new RegExp(`^\\s+${k}:\\s*(\\d{4}-\\d{2}-\\d{2})`, 'm')); return m ? m[1] : ''; };
const csvRows = (p) => {
  if (!fs.existsSync(p)) return [];
  const [h, ...b] = fs.readFileSync(p, 'utf8').trim().split('\n');
  const cols = h.split(',');
  return b.map((l) => { const v = l.split(','); return Object.fromEntries(cols.map((c, i) => [c, (v[i] || '').replace(/^"|"$/g, '')])); });
};
export function fund(cwd) {
  const base = cfgNum(cwd, 'fund_usd');
  if (!base) return null;
  const start = cfgDay(cwd, 'fund_start') || today();
  const days = cfgNum(cwd, 'fund_days') || 365;
  const share = cfgNum(cwd, 'fund_profit_share');
  const end = new Date(Date.parse(start) + days * 86400000).toISOString().slice(0, 10);
  // Refill: share x profit of each closed deal (assignment fee / double-close spread minus its costs), from the ledger.
  const INCOME = ['assignment_fee', 'double_close_spread'];
  const money = (v) => +String(v || 0).replace(/[$,]/g, '') || 0;
  const ledger = csvRows(path.join(cwd, 'pipeline', 'ledger.csv'));
  let refill = 0; const closings = [];
  for (const t of csvRows(path.join(cwd, 'pipeline', 'deal-tracker.csv'))) {
    if (!['Closed', 'Paid'].includes(t.stage)) continue;
    const mine = ledger.filter((r) => r.lead_id === t.lead_id && (r.status || '').toLowerCase() === 'actual');
    const profit = mine.filter((r) => INCOME.includes(r.category)).reduce((a, r) => a + money(r.amount), 0)
      - mine.filter((r) => !INCOME.includes(r.category) && r.category !== 'refund').reduce((a, r) => a + Math.abs(money(r.amount)), 0);
    if (profit > 0) { refill += profit * share; closings.push({ lead: t.lead_id, add: +(profit * share).toFixed(2) }); }
  }
  const total = base + refill;
  const sp = path.join(cwd, 'pipeline', 'ai-spend.csv');
  const lines = fs.existsSync(sp) ? fs.readFileSync(sp, 'utf8').split('\n').slice(1).filter(Boolean) : [];
  const inPeriod = lines.filter((l) => l.slice(0, 10) >= start && l.slice(0, 10) < end);
  const spent = inPeriod.reduce((t, l) => t + (+l.split(',')[4] || 0), 0);
  const todaySpend = inPeriod.filter((l) => l.startsWith(today())).reduce((t, l) => t + (+l.split(',')[4] || 0), 0);
  const daysLeft = Math.max(1, Math.round((Date.parse(end) - Date.parse(today())) / 86400000));
  const allowance = Math.max(0, (total - (spent - todaySpend)) / daysLeft);
  return { base, refill: +refill.toFixed(2), total: +total.toFixed(2), spent: +spent.toFixed(2), left: +(total - spent).toFixed(2),
    start, end, daysLeft, todaySpend: +todaySpend.toFixed(2), allowance: +allowance.toFixed(2), closings,
    low: total > 0 && (total - spent) < (cfgNum(cwd, 'fund_low_alert') || 0.2) * total };
}

// The owner's budget from the dashboard (Setup → AI engines, passed in by run.mjs) wins over config.yaml.
const budgetUsd = (cwd) => {
  if (process.env.AI_MONTHLY_USD && +process.env.AI_MONTHLY_USD > 0) return +process.env.AI_MONTHLY_USD;
  const m = fs.readFileSync(path.join(cwd, 'config.yaml'), 'utf8').match(/^\s+claude_monthly_usd:\s*([\d.]+)/m);
  return m ? +m[1] : 0;
};

export const monthSpend = (cwd) => {
  const p = path.join(cwd, 'pipeline', 'ai-spend.csv');
  if (!fs.existsSync(p)) return 0;
  return fs.readFileSync(p, 'utf8').split('\n').slice(1).filter((l) => l.startsWith(month()))
    .reduce((t, l) => t + (+l.split(',')[4] || 0), 0);
};

// The cost Claude Code reports at the end of a run (stream-json output: "total_cost_usd").
export const recordSpend = (cwd, slice, engine, model, tail) => {
  const all = [...String(tail).matchAll(/"total_cost_usd"\s*:\s*([\d.]+)/g)];
  if (!all.length) return 0;
  const usd = +all[all.length - 1][1];
  const p = path.join(cwd, 'pipeline', 'ai-spend.csv');
  if (!fs.existsSync(p)) fs.writeFileSync(p, 'date,slice,engine,model,cost_usd\n');
  fs.appendFileSync(p, `${new Date().toISOString()},${slice},${engine},${model},${usd.toFixed(4)}\n`);
  return usd;
};

async function claude(cwd, state, models) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return { ok: !!process.env.CLAUDE_CODE_OAUTH_TOKEN, why: 'no API key to test' };
  let ok = true;
  let why = 'credit ok';
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: AbortSignal.timeout(30000),
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: models[0], max_tokens: 1, messages: [{ role: 'user', content: 'ok' }] }),
    });
    if (!r.ok) {
      const t = (await r.text()).slice(0, 300);
      if (/credit balance/i.test(t)) { ok = false; why = 'credit balance too low (add credit at console.anthropic.com, Settings, Billing)'; }
      else if (r.status === 401 || r.status === 403) { ok = false; why = `key refused (${r.status})`; }
      else why = `test call answered ${r.status}; trying anyway`;   // overloaded or rate-limited: not a credit problem
    }
  } catch (e) { why = `test call failed (${e.name}); trying anyway`; }
  const prev = state.claude || {};
  state.claude = { ...prev, checked: new Date().toISOString(), ok, why,
    blocked_since: ok ? '' : (prev.blocked_since || new Date().toISOString()) };
  const budget = budgetUsd(cwd);
  const spent = monthSpend(cwd);
  let cap = null;
  const f = fund(cwd);
  if (f) {
    state.claude.fund = f;
    if (ok && f.left <= 0) { ok = false; why = `AI fund used ($${f.spent} of $${f.total}); free engines only until it's topped up`; }
    else if (ok && f.low) { cap = models[0]; why += `; AI fund low ($${f.left} left), cheapest model only`; }
  } else if (ok && budget > 0) {
    if (spent >= budget) { ok = false; why = `monthly budget used ($${spent.toFixed(2)} of $${budget})`; }
    else if (spent >= 0.8 * budget) { cap = models[0]; why += `; past 80% of the $${budget} monthly budget, cheapest model only`; }
  }
  state.claude.month = month();
  state.claude.month_spend_usd = +spent.toFixed(2);
  state.claude.budget_usd = budget;
  return { ok, why, cap };
}

// Each run type's share of OpenRouter's daily free requests (owner request 2026-11-28: split the free tier across the
// work). The cap is per account across all free models, so the split is by run, not by model: the morning run (new
// leads, deep-dives) gets the most, the 5 fast-desk runs a little each, so an early run can't use up the day.
const SHARE = { a: 0.4, b: 0.25, c: 0.12, 'fast-desk': 0.04 };

async function openrouter(state, slice) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return { ok: false, why: 'no key' };
  const o = state.openrouter && state.openrouter.day === today() ? state.openrouter : { day: today(), requests: 0 };
  let free = true;
  let left = null;
  try {
    const r = await fetch('https://openrouter.ai/api/v1/key', { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000) });
    if (r.status === 401 || r.status === 403) return { ok: false, why: `key refused (${r.status})` };
    const j = (await r.json().catch(() => ({}))).data || {};
    free = j.is_free_tier !== false;
    left = j.limit_remaining ?? null;
  } catch { /* keep the local count */ }
  const daily = free ? 50 : 1000;
  const remaining = Math.max(0, daily - (o.requests || 0) - 2);   // a small reserve
  state.openrouter = { ...o, free_tier: free, daily_cap: daily, credit_left: left };
  if (o.exhausted === today() || remaining < 5) {
    return { ok: false, why: `daily cap reached (${o.requests || 0}/${daily} today${free ? '; $10 of credit raises it to 1,000' : ''})` };
  }
  if (left !== null && left <= 0 && !free) return { ok: false, why: 'no credit left on the key' };
  const share = Math.max(2, Math.ceil(daily * (SHARE[slice] ?? 0.1)));
  const allow = Math.min(remaining, share);
  return { ok: true, why: `${allow} of ${remaining} requests left today for this run (its share: ${share})`, minIntervalMs: 3200, maxRequests: allow };
}

// Pacing (owner request 2026-11-27: be economical, not just alert): with a monthly budget, each day may spend what's
// left divided by the days left in the month. Past today's share, Claude runs on its cheapest model with a short
// time limit, and only when free engines can't do the work.
export function economy(cwd) {
  const f = fund(cwd);
  if (f) return { budget: f.total, todaySpend: f.todaySpend, allowance: f.allowance, over: f.todaySpend >= f.allowance, fund: f };
  const budget = budgetUsd(cwd);
  const p = path.join(cwd, 'pipeline', 'ai-spend.csv');
  const lines = fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split('\n').slice(1) : [];
  const todaySpend = lines.filter((l) => l.startsWith(today())).reduce((t, l) => t + (+l.split(',')[4] || 0), 0);
  if (!budget) return { budget: 0, todaySpend, allowance: null, over: false };
  const now = new Date();
  const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  const daysLeft = daysInMonth - now.getUTCDate() + 1;
  const spentBeforeToday = monthSpend(cwd) - todaySpend;
  const allowance = Math.max(0, (budget - spentBeforeToday) / daysLeft);
  return { budget, todaySpend: +todaySpend.toFixed(2), allowance: +allowance.toFixed(2), over: todaySpend >= allowance };
}

export async function checkCredits(cwd, claudeModels, slice = 'a') {
  const state = readState(cwd);
  const out = { claude: await claude(cwd, state, claudeModels), openrouter: await openrouter(state, slice) };
  writeState(cwd, state);
  return out;
}

// The free models picked (and test-called) once a day, reused by every run that day: testing costs requests too.
export function cachedPick(cwd) {
  const p = readState(cwd).openrouter_pick;
  return p && p.day === today() && Array.isArray(p.models) && p.models.length ? p.models : null;
}
export function savePick(cwd, models) {
  const s = readState(cwd);
  s.openrouter_pick = { day: today(), models };
  writeState(cwd, s);
}

export function noteOpenrouter(cwd, used, exhausted) {
  const s = readState(cwd);
  const o = s.openrouter && s.openrouter.day === today() ? s.openrouter : { day: today(), requests: 0 };
  o.requests = (o.requests || 0) + used;
  if (exhausted) o.exhausted = today();
  s.openrouter = { ...(s.openrouter || {}), ...o };
  writeState(cwd, s);
}
