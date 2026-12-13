/* approvals.js — owner-approved overrides (owner decision 2026-12-13).

   Hermes may ask to go past a gate, but only the owner can say yes, with the Approve button on the
   dashboard (behind the owner's login). Two kinds:
     change  Hermes pushed a branch (hermes/proposal-...) that changes rules, settings or protected files.
             On Approve the dashboard merges exactly the commit the owner saw (head_sha) into main.
             The runner then keeps those commits (no undo of protected files) and, when the change
             touches the guardrails, records the new guardrail fingerprint (runner/approvals.mjs).
     send    one message about one lead that the send gate holds. On Approve, the gate lets that one
             send through within 7 days (scripts/send_gate.py). Never overridable: the stop list, a
             family that asked us to stop, a Dead or Paid lead, a licence state that isn't licensed or
             partnered, phoning or texting, signing for the owner, bank details.
   The record lives in Postgres (owner_approvals). Hermes holds no database password and no owner
   login, so it can propose and read outcomes (/api/ops/proposal, /api/ops/proposals) but never approve. */
'use strict';
const crypto = require('crypto');

const TOKEN = process.env.GITHUB_TOKEN || '';
// The pipeline repo itself (GITHUB_REPO on the dashboard is the separate doc-store repo, web/store.js).
const REPO = process.env.PIPELINE_REPO || 'emporiumtrading/probate-pipeline';
let pool = null, ready = null;
const getPool = () => {
  const URL_ = process.env.DATABASE_URL || '';
  if (!URL_) { const e = new Error('no database on the dashboard'); e.status = 503; throw e; }
  if (!pool) {
    const { Pool } = require('./vendor/pg.cjs');
    pool = new Pool({ connectionString: URL_, max: 2, idleTimeoutMillis: 30000, connectionTimeoutMillis: 5000,
      ssl: /sslmode=require/.test(URL_) ? { rejectUnauthorized: false } : false });
    pool.on('error', (e) => console.log('approvals pool error:', e.message));
  }
  return pool;
};
const q = async (sql, params) => {
  const p = getPool();
  if (!ready) ready = p.query(`create table if not exists owner_approvals (
      id text primary key, kind text not null, title text not null, why text not null default '',
      branch text, base_sha text, head_sha text, files text, diff text,
      lead_id text, item text, gates text,
      status text not null default 'pending', created_at timestamptz not null default now(),
      decided_at timestamptz, decided_by text, note text, guard_applied_at timestamptz)`).catch((e) => { ready = null; throw e; });
  await ready;
  return (await p.query(sql, params)).rows;
};

const clean = (v, n) => String(v || '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, n);
const err = (status, msg) => Object.assign(new Error(msg), { status });

const gh = async (method, p, body) => {
  if (!TOKEN || !REPO) throw err(503, 'GITHUB_TOKEN not set on the dashboard');
  const r = await fetch(`https://api.github.com/repos/${REPO}${p}`, { method, signal: AbortSignal.timeout(30000),
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'probate-dashboard' },
    body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, ok: r.ok, j };
};

// Hermes: create a proposal.
async function propose(b) {
  const kind = b.kind === 'send' ? 'send' : b.kind === 'change' ? 'change' : '';
  if (!kind) throw err(400, 'kind must be "change" or "send"');
  const title = clean(b.title, 200).trim(), why = clean(b.why, 3000).trim();
  if (!title || !why) throw err(400, 'title and why are needed (why: what it changes, why it is worth it, what could go wrong)');
  const pending = await q("select count(*)::int as n from owner_approvals where status = 'pending'");
  if (pending[0].n >= 20) throw err(429, '20 proposals already wait for the owner');
  const id = 'A-' + new Date().toISOString().replace(/\D/g, '').slice(0, 12) + '-' + crypto.randomBytes(2).toString('hex');
  if (kind === 'change') {
    const branch = clean(b.branch, 100);
    if (!/^hermes\/proposal-[\w.-]+$/.test(branch)) throw err(400, 'push the change to a branch named hermes/proposal-<name> first');
    const c = await gh('GET', `/compare/main...${encodeURIComponent(branch).replace(/%2F/g, '/')}`);
    if (!c.ok) throw err(400, `could not compare main...${branch} (GitHub ${c.status})`);
    if (!c.j.ahead_by) throw err(400, 'the branch has no commits that main lacks');
    const head = c.j.commits[c.j.commits.length - 1].sha, base = c.j.merge_base_commit.sha;
    // The same commit filed again (Hermes retried after a lost reply): answer with the request already on file.
    const dup = (await q("select id, status from owner_approvals where kind = 'change' and head_sha = $1 and status in ('pending', 'approved') limit 1", [head]))[0];
    if (dup) return { id: dup.id, status: dup.status, note: 'already filed for this exact commit' };
    const files = (c.j.files || []).map((f) => `${f.status} ${f.filename} (+${f.additions} -${f.deletions})`).join('\n');
    const diff = (c.j.files || []).map((f) => `--- ${f.filename}\n${f.patch || '(binary or too large to show)'}`).join('\n\n').slice(0, 60000);
    await q('insert into owner_approvals (id, kind, title, why, branch, base_sha, head_sha, files, diff) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
      [id, kind, title, why, branch, base, head, files.slice(0, 8000), diff]);
  } else {
    const lead = clean(b.lead_id, 60).trim(), item = clean(b.item, 300).trim(), gates = clean(b.gates, 2000).trim();
    if (!/^[\w.-]+$/.test(lead)) throw err(400, 'lead_id needed');
    if (!item || !gates) throw err(400, 'item (which message, e.g. leads/<id>/drafts/letter-1.md) and gates (what the send gate says) are needed');
    await q('insert into owner_approvals (id, kind, title, why, lead_id, item, gates) values ($1,$2,$3,$4,$5,$6,$7)', [id, kind, title, why, lead, item, gates]);
  }
  console.log(`approvals: ${kind} proposal ${id} waits for the owner`);
  return { id, status: 'pending' };
}

const list = async (all) => q(`select id, kind, title, why, branch, head_sha, files, ${all ? 'diff,' : ''} lead_id, item, gates, status, created_at, decided_at, note
  from owner_approvals order by (status = 'pending') desc, created_at desc limit 60`);

// Owner: approve or reject. Approving a change merges exactly head_sha into main.
async function decide(id, decision, user, note) {
  if (!['approve', 'reject'].includes(decision)) throw err(400, 'decision must be approve or reject');
  const r = (await q('select * from owner_approvals where id = $1', [clean(id, 40)]))[0];
  if (!r) throw err(404, 'no such proposal');
  if (r.status !== 'pending') throw err(409, `already ${r.status}`);
  let status = decision === 'approve' ? 'approved' : 'rejected', msg = clean(note, 500);
  if (status === 'approved' && r.kind === 'change') {
    const m = await gh('POST', '/merges', { base: 'main', head: r.head_sha,
      commit_message: `Owner approved ${r.id}: ${r.title}\n\nMerged from ${r.branch} at ${r.head_sha.slice(0, 7)} with the owner's Approve on the dashboard.` });
    if (m.status === 409) { status = 'conflict'; msg = 'main changed in the same place; Hermes must rebase the branch and propose again'; }
    else if (!m.ok && m.status !== 204) throw err(502, `GitHub merge failed (${m.status} ${m.j.message || ''})`);
  }
  await q('update owner_approvals set status = $2, decided_at = now(), decided_by = $3, note = $4 where id = $1', [r.id, status, clean(user, 60), msg]);
  console.log(`approvals: ${r.id} ${status} by the owner`);
  return { id: r.id, status, note: msg };
}

module.exports = { propose, list, decide };
