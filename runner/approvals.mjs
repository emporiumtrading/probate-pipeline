/* approvals.mjs — what the owner approved on the dashboard (web/approvals.js, owner decision 2026-12-13).

   Read from Postgres (owner_approvals), which only the dashboard writes; Hermes and the AI engines hold no
   database password. The runner uses it three ways:
     1. exemptHermes(): commits of an approved change are kept by the Hermes audit (no undo of protected files).
     2. applyGuardrails(): after an approved change that touches config.yaml or daily-run.md, the guardrail
        fingerprint (scripts/guardrails.sha256) is updated once, as the owner's --owner-approve-guardrails would.
     3. sends: approved one-off sends are written to a file outside the repo (OWNER_APPROVALS_FILE) that
        scripts/send_gate.py reads, and to pipeline/owner-approvals.csv as the record qa_checks.py checks. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import pg from 'pg';

const connect = async () => {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  const c = new pg.Client({ connectionString: url, ssl: /sslmode=require/.test(url) ? { rejectUnauthorized: false } : false });
  await c.connect();
  return c;
};

export async function loadApprovals() {
  let c;
  try {
    c = await connect();
    if (!c) return { rows: [], note: 'owner approvals: no DATABASE_URL' };
    const t = await c.query("select to_regclass('owner_approvals') as t");
    if (!t.rows[0].t) return { rows: [], note: 'owner approvals: none yet' };
    const r = await c.query("select id, kind, title, base_sha, head_sha, files, lead_id, item, decided_at, guard_applied_at from owner_approvals where status = 'approved' order by decided_at");
    return { rows: r.rows, note: `owner approvals: ${r.rows.length} approved` };
  } catch (e) { return { rows: [], note: `owner approvals unavailable: ${e.message}` }; }
  finally { if (c) await c.end().catch(() => {}); }
}

// The commits of every approved change (base..head as the owner saw it).
export function exemptHermes(rows, work) {
  const keep = new Set();
  for (const a of rows.filter((x) => x.kind === 'change' && x.base_sha && x.head_sha)) {
    const r = spawnSync('git', ['rev-list', `${a.base_sha}..${a.head_sha}`], { cwd: work, encoding: 'utf8' });
    (r.stdout || '').split('\n').filter(Boolean).forEach((s) => keep.add(s));
  }
  return keep;
}

export async function applyGuardrails(rows, work, git) {
  const todo = rows.filter((a) => a.kind === 'change' && !a.guard_applied_at && /(^|\s)(config\.yaml|\.claude\/skills\/probate-wholesale-deal\/references\/daily-run\.md)\b/m.test(a.files || ''));
  if (!todo.length) return '';
  // Only once the approved commit is in main here.
  const ready = todo.filter((a) => spawnSync('git', ['merge-base', '--is-ancestor', a.head_sha, 'HEAD'], { cwd: work }).status === 0);
  if (!ready.length) return '';
  const dir = path.join(work, '..', 'guard-data');
  fs.rmSync(dir, { recursive: true, force: true });
  spawnSync('python3', ['scripts/build_dashboard_data.py', dir], { cwd: work, encoding: 'utf8' });
  const q = spawnSync('python3', ['scripts/qa_checks.py', dir, '--owner-approve-guardrails'], { cwd: work, encoding: 'utf8' });
  if (!/guardrails\.sha256 updated/.test(q.stdout || '')) return `guardrail update for ${ready.map((a) => a.id).join(', ')} failed`;
  git(['add', 'scripts/guardrails.sha256']);
  if (spawnSync('git', ['diff', '--cached', '--quiet'], { cwd: work }).status !== 0)
    git(['commit', '-q', '-m', `Runner: guardrails updated for owner-approved ${ready.map((a) => a.id).join(', ')}`]);
  let c;
  try { c = await connect(); if (c) await c.query('update owner_approvals set guard_applied_at = now() where id = any($1)', [ready.map((a) => a.id)]); }
  catch (e) { return `guardrails updated, but marking ${ready.map((a) => a.id).join(', ')} failed: ${e.message}`; }
  finally { if (c) await c.end().catch(() => {}); }
  return `guardrails updated for owner-approved ${ready.map((a) => a.id).join(', ')}`;
}

export function writeSends(rows, work, git) {
  const sends = rows.filter((a) => a.kind === 'send').map((a) => ({ id: a.id, lead_id: a.lead_id, item: a.item, title: a.title, approved_at: new Date(a.decided_at).toISOString() }));
  const file = path.join(work, '..', 'owner-approvals.json');
  fs.writeFileSync(file, JSON.stringify(sends, null, 1));
  const csvq = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
  const rec = path.join(work, 'pipeline', 'owner-approvals.csv');
  const body = 'id,kind,lead_id,item,title,approved_at\n' + sends.map((s) => [s.id, 'send', s.lead_id, s.item, s.title, s.approved_at].map(csvq).join(',')).join('\n') + (sends.length ? '\n' : '');
  if (!fs.existsSync(rec) || fs.readFileSync(rec, 'utf8') !== body) {
    fs.writeFileSync(rec, body);
    git(['add', 'pipeline/owner-approvals.csv']);
    git(['commit', '-q', '-m', 'Runner: owner-approved sends record']);
  }
  return file;
}
