/* ai.js — AI engine keys for the scheduled runners, managed from the dashboard.

   Keys are never written to the doc store or to git. The dashboard checks a key
   with its provider, then saves it as an environment variable on each runner
   cron job through Render's API, and starts a deploy so the next run uses it.
   Reading back only ever returns "set" and the last 4 characters.

   Env (dashboard service): RENDER_API_KEY (required for this page),
   RUNNER_SERVICES (optional, comma-separated cron job names). */
'use strict';

const RENDER = 'https://api.render.com/v1';
const RENDER_KEY = process.env.RENDER_API_KEY || '';
// The runner jobs and Hermes (the orchestrator) all get the keys saved on the Setup page.
const NAMES = (process.env.RUNNER_SERVICES || 'probate-slice-a,probate-slice-b,probate-slice-c,probate-fast-desk,probate-hermes')
  .split(',').map((s) => s.trim()).filter(Boolean);

// Hermes gets only what it needs: the AI keys and the GitHub token. No Render key, no database
// password and no sending/signing keys; it reaches Render through the dashboard's narrow
// /api/ops door (web/ops-api.js), and the runner jobs do all sending and signing.
const HERMES = process.env.HERMES_SERVICE || 'probate-hermes';
const HERMES_FORBIDDEN = ['LEGALZOOM_CLIENT_ID', 'LEGALZOOM_CLIENT_SECRET', 'LEGALZOOM_REFRESH_TOKEN', 'ROCKETLAWYER_CLIENT_ID', 'ROCKETLAWYER_CLIENT_SECRET', 'ROCKETLAWYER_REFRESH_TOKEN', 'TRELLIS_CLIENT_ID', 'TRELLIS_CLIENT_SECRET', 'TRELLIS_REFRESH_TOKEN', 'RENDER_API_KEY', 'DATABASE_URL', 'RESEND_API_KEY', 'LOB_API_KEY', 'DOCUSEAL_API_KEY', 'PROXYPICS_API_KEY', 'STRIPE_API_KEY', 'STRIPE_TEST_API_KEY'];

// The provider's own reason for refusing a key, shown to the owner on the Setup page (never the key itself).
const why = async (r) => { try { const j = await r.json(); const m = (j.error && (j.error.message || j.error)) || j.message || j.error_description || ''; return m ? `: ${String(m).replace(/[.\s]+$/, "").slice(0, 160)}` : ''; } catch { return ''; } };
const KEYS = {
  ANTHROPIC_API_KEY: { label: 'Claude (Anthropic)', check: async (v) => {
    const r = await fetch('https://api.anthropic.com/v1/models?limit=1', { headers: { 'x-api-key': v, 'anthropic-version': '2023-06-01' }, signal: AbortSignal.timeout(20000) });
    return r.ok ? null : `Anthropic answered ${r.status}`; } },
  NVIDIA_API_KEY: { label: 'NVIDIA', check: async (v) => {
    // Checked against the model list, not one model (NVIDIA retires free models; the runs pick their own).
    const r = await fetch('https://integrate.api.nvidia.com/v1/models', { headers: { Authorization: `Bearer ${v}` }, signal: AbortSignal.timeout(30000) });
    if (r.status === 401 || r.status === 403) return `NVIDIA answered ${r.status} (key not accepted)`;
    const c = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', { method: 'POST',
      headers: { Authorization: `Bearer ${v}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'any-model-check', max_tokens: 1, messages: [{ role: 'user', content: 'hi' }] }),
      signal: AbortSignal.timeout(30000) }).catch(() => null);
    return c && (c.status === 401 || c.status === 403) ? `NVIDIA answered ${c.status} (key not accepted)` : null; } },
  OPENROUTER_API_KEY: { label: 'OpenRouter', check: async (v) => {
    const r = await fetch('https://openrouter.ai/api/v1/key', { headers: { Authorization: `Bearer ${v}` }, signal: AbortSignal.timeout(20000) });
    return r.ok ? null : `OpenRouter answered ${r.status}`; } },
  // Services the workers send and sign through (the runner tests them and switches the channel on).
  // A full-access key is checked against its domains; a sending-only key (Resend's "restricted_api_key") can't list
  // domains, so it is checked by an empty send, which Resend rejects as invalid (422) without sending anything.
  RESEND_API_KEY: { label: 'Email (Resend)', service: true, check: async (v) => {
    const h = { Authorization: `Bearer ${v}`, 'Content-Type': 'application/json' };
    const r = await fetch('https://api.resend.com/domains', { headers: h, signal: AbortSignal.timeout(20000) });
    if (r.ok) return null;
    const j = await r.json().catch(() => ({}));
    if (/restricted/i.test(`${j.name} ${j.message}`)) {
      const s = await fetch('https://api.resend.com/emails', { method: 'POST', headers: h, body: '{}', signal: AbortSignal.timeout(20000) });
      if (s.status === 422 || s.status === 400) return null;   // the key is accepted; the empty email is (rightly) refused
      return `Resend answered ${s.status} to a sending-only key${await why(s)}`;
    }
    return `Resend answered ${r.status}${j.message ? `: ${j.message}` : ''}. Copy the key again from Resend → API Keys (it starts with re_).`; } },
  LOB_API_KEY: { label: 'Letters by mail (Lob)', service: true, check: async (v) => {
    if (/^(live|test)_pub_/.test(v)) return 'that is a Lob publishable key (…_pub_…). Paste the Secret API key from Lob → Settings → API Keys: it starts with live_ (no "pub")';
    if (!v.startsWith('live_')) return 'that is a Lob test key; letters only go out with the Live Secret key (starts with live_)';
    const auth = { Authorization: 'Basic ' + Buffer.from(v + ':').toString('base64') };
    const r = await fetch('https://api.lob.com/v1/addresses?limit=1', { headers: auth, signal: AbortSignal.timeout(20000) });
    if (r.ok) return null;
    // Lob: a live key works only for address verification until the account has a payment method on file.
    const u = await fetch('https://api.lob.com/v1/us_verifications', { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ primary_line: '208 S LaSalle St', city: 'Chicago', state: 'IL', zip_code: '60604' }), signal: AbortSignal.timeout(20000) });
    // 403 means Lob knows the key but the account isn't billable yet (no billing address or payment method); 401 means a wrong key.
    if (u.ok || u.status === 403) return { note: 'Key accepted. Lob mails letters only once your Lob account has a billing address and payment method: add them in Lob → Settings → Account/Billing, and the next run switches letters on.' };
    return `Lob answered ${u.status}${await why(u)}. In Lob → Settings → API Keys, copy the Live Secret key (starts with live_, not live_pub_) with its Copy button`; } },
  DOCUSEAL_API_KEY: { label: 'E-signature (DocuSeal)', service: true, check: async (v) => {
    const r = await fetch('https://api.docuseal.com/templates?limit=1', { headers: { 'X-Auth-Token': v }, signal: AbortSignal.timeout(20000) });
    return r.ok ? null : `DocuSeal answered ${r.status}${await why(r)}. Copy the key from DocuSeal → Settings → API`; } },
  // Field inspections (owner decision 2026-11-27): ProxyPics, nationwide photo and property-data collection. Checked with a
  // read-only call (the account's order templates); orders cost money and are placed only by the Field Inspections worker.
  // Bookkeeping (owner decision 2026-11-27): Stripe restricted keys with read-only permissions only. A secret key
  // (sk_) could move money, so it is refused; the system never writes to Stripe.
  STRIPE_API_KEY: { label: 'Stripe bookkeeping, live (read-only)', service: true, check: async (v) => {
    if (/^sk_/.test(v)) return 'that is a Stripe secret key, which can move money. Create a restricted key instead (Stripe → Developers → API keys → Create restricted key) with Read on Balance and Balance transactions, nothing else';
    if (!v.startsWith('rk_live_')) return v.startsWith('rk_test_') ? 'that is a test-mode key: save it in the Stripe test field' : 'not a Stripe restricted live key (starts with rk_live_)';
    const r = await fetch('https://api.stripe.com/v1/balance_transactions?limit=1', { headers: { Authorization: `Bearer ${v}` }, signal: AbortSignal.timeout(20000) });
    return r.ok ? null : `Stripe answered ${r.status}${await why(r)}. Give the restricted key Read access to Balance transactions`; } },
  STRIPE_TEST_API_KEY: { label: 'Stripe bookkeeping, test mode (read-only)', service: true, check: async (v) => {
    if (/^sk_/.test(v)) return 'that is a Stripe secret key. Use a restricted test key (rk_test_) with read-only permissions';
    if (!v.startsWith('rk_test_')) return 'not a Stripe restricted test key (starts with rk_test_)';
    const r = await fetch('https://api.stripe.com/v1/balance', { headers: { Authorization: `Bearer ${v}` }, signal: AbortSignal.timeout(20000) });
    return r.ok ? null : `Stripe answered ${r.status}${await why(r)}`; } },
  PROXYPICS_API_KEY: { label: 'Field inspections (ProxyPics)', service: true, check: async (v) => {
    const r = await fetch('https://api.proxypics.com/api/v3/photo-request-templates', { headers: { 'x-api-key': v, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    return r.ok ? null : `ProxyPics answered ${r.status}`; } },
};

const render = async (method, p, body) => {
  const res = await fetch(RENDER + p, { method, signal: AbortSignal.timeout(30000),
    headers: { Authorization: `Bearer ${RENDER_KEY}`, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => null);
  if (!res.ok && !(method === 'DELETE' && res.status === 404)) throw new Error(`Render ${method} ${p.split('?')[0]}: ${res.status}`);
  return j;
};

let services = null; // [{id, name}]
const runnerServices = async () => {
  if (services) return services;
  const q = NAMES.map((n) => `name=${encodeURIComponent(n)}`).join('&');
  const list = await render('GET', `/services?${q}&limit=50`);
  services = (list || []).map((x) => x.service).filter((s) => s && NAMES.includes(s.name)).map((s) => ({ id: s.id, name: s.name }));
  if (!services.length) { services = null; throw new Error('runner cron jobs not found on Render'); }
  return services;
};

// The runner jobs need the Render key too: after each run they deploy what changed
// (runner/deploy.mjs), since Render's deploy-on-push isn't firing for this repo.
let keyShared = false;
const shareRenderKey = async (svcs) => {
  if (keyShared) return;
  let changed = false;
  const jobs = svcs.filter((s) => s.name !== HERMES);
  for (const s of jobs) {
    const vars = await render('GET', `/services/${s.id}/env-vars?limit=100`);
    const cur = (vars || []).find((x) => x.envVar.key === 'RENDER_API_KEY');
    if (!cur || cur.envVar.value !== RENDER_KEY) { await render('PUT', `/services/${s.id}/env-vars/RENDER_API_KEY`, { value: RENDER_KEY }); changed = true; }
  }
  // The pipeline database (Render Postgres "probate-db"): give the runner jobs its private
  // address so each run copies the pipeline into it (runner/dbsync.mjs).
  const dbs = await render('GET', `/postgres?name=${encodeURIComponent(process.env.DB_NAME || 'probate-db')}&limit=5`);
  const db = (dbs || []).map((x) => x.postgres || x).find((d) => d && d.name === (process.env.DB_NAME || 'probate-db'));
  if (db) {
    const ci = await render('GET', `/postgres/${db.id}/connection-info`);
    const url = ci && ci.internalConnectionString;
    if (url) for (const s of jobs) {
      const vars = await render('GET', `/services/${s.id}/env-vars?limit=100`);
      const cur = (vars || []).find((x) => x.envVar.key === 'DATABASE_URL');
      if (!cur || cur.envVar.value !== url) { await render('PUT', `/services/${s.id}/env-vars/DATABASE_URL`, { value: url }); changed = true; }
    }
  }
  // Hermes works on the repo with the runner jobs' GitHub token, and needs any key saved before it
  // existed; copy them from the morning job. Its memory needs a persistent disk at /opt/data.
  const hermes = svcs.find((s) => s.name === HERMES);
  const ref = svcs.find((s) => s.name === 'probate-slice-a');
  if (hermes && ref) {
    const have = Object.fromEntries(((await render('GET', `/services/${ref.id}/env-vars?limit=100`)) || []).map((x) => [x.envVar.key, x.envVar.value]));
    const mine = Object.fromEntries(((await render('GET', `/services/${hermes.id}/env-vars?limit=100`)) || []).map((x) => [x.envVar.key, x.envVar.value]));
    for (const k of ['GITHUB_TOKEN', ...Object.keys(KEYS).filter((k) => !HERMES_FORBIDDEN.includes(k))]) {
      if (have[k] && mine[k] !== have[k]) { await render('PUT', `/services/${hermes.id}/env-vars/${k}`, { value: have[k] }); changed = true; }
    }
    for (const k of HERMES_FORBIDDEN) {
      if (k in mine) { await render('DELETE', `/services/${hermes.id}/env-vars/${k}`); changed = true; console.log(`hermes: removed ${k}`); }
    }
    const svc = await render('GET', `/services/${hermes.id}`);
    if (svc && !(svc.serviceDetails && svc.serviceDetails.disk)) {
      await render('POST', '/disks', { name: 'hermes-data', serviceId: hermes.id, mountPath: '/opt/data', sizeGB: 1 });
      console.log('hermes: persistent disk added at /opt/data');
      changed = true;
    }
  }
  if (changed) await redeploy(svcs);   // so the jobs pick the new settings up
  // The dashboard reads its data live from the same database (web/db.js): set the address here too,
  // and restart once to load it. After the restart the address matches, so this doesn't repeat.
  if (db) {
    const ci = await render('GET', `/postgres/${db.id}/connection-info`);
    const url = ci && ci.internalConnectionString;
    const me = ((await render('GET', `/services?name=${encodeURIComponent(process.env.DASHBOARD_SERVICE || 'probate-dashboard')}&limit=5`)) || [])
      .map((x) => x.service).find((x) => x && x.name === (process.env.DASHBOARD_SERVICE || 'probate-dashboard'));
    if (url && me && process.env.DATABASE_URL !== url) {
      await render('PUT', `/services/${me.id}/env-vars/DATABASE_URL`, { value: url });
      await render('POST', `/services/${me.id}/deploys`, { clearCache: 'do_not_clear' });
      console.log('dashboard: database address set; restarting to read data live');
    }
  }
  keyShared = true;
};

const status = async () => {
  if (!RENDER_KEY) return { renderReady: false, services: [], keys: Object.fromEntries(Object.entries(KEYS).map(([k, d]) => [k, { label: d.label, service: !!d.service, set: false, last4: '' }])) };
  const svcs = await runnerServices();
  await shareRenderKey(svcs).catch((e) => console.log('render key share failed:', e.message));
  const vars = await render('GET', `/services/${(svcs.find((s) => s.name === 'probate-slice-a') || svcs[0]).id}/env-vars?limit=100`);
  const have = Object.fromEntries((vars || []).map((x) => [x.envVar.key, x.envVar.value || '']));
  return { renderReady: true, services: svcs.map((s) => s.name),
    keys: Object.fromEntries(Object.entries(KEYS).map(([k, d]) => [k, { label: d.label, service: !!d.service, set: !!have[k], last4: have[k] ? have[k].slice(-4) : '' }])) };
};

const redeploy = (svcs) => Promise.allSettled(svcs.map((s) => render('POST', `/services/${s.id}/deploys`, { clearCache: 'do_not_clear' })));

// value null/'' removes the key.
const setKey = async (name, value) => {
  if (!KEYS[name]) return { ok: false, error: 'unknown key' };
  if (!RENDER_KEY) return { ok: false, error: 'RENDER_API_KEY is not set on the dashboard service yet' };
  const svcs = await runnerServices();
  let note = '';
  if (value) {
    value = String(value).trim();
    if (!/^[\x21-\x7e]{16,400}$/.test(value)) return { ok: false, error: 'that doesn\'t look like an API key' };
    let bad;
    try { bad = await KEYS[name].check(value); } catch (e) { bad = `couldn't reach the provider to check it (${e.name})`; }
    if (bad && typeof bad === 'object') { note = bad.note || ''; bad = null; }   // accepted, with something the owner should know
    if (bad) return { ok: false, error: bad };
    for (const s of svcs) if (!(s.name === HERMES && HERMES_FORBIDDEN.includes(name))) await render('PUT', `/services/${s.id}/env-vars/${name}`, { value });
  } else {
    for (const s of svcs) await render('DELETE', `/services/${s.id}/env-vars/${name}`);
  }
  await redeploy(svcs);
  return { ok: true, last4: value ? value.slice(-4) : '', note: typeof note === 'string' ? note : '' };
};

// On boot, share the key with the runner jobs without waiting for someone to open the page.
if (RENDER_KEY) runnerServices().then(shareRenderKey).then(() => console.log('render key shared with runner jobs'))
  .catch((e) => console.log('render key share failed:', e.message));

// Secrets the dashboard obtains itself (LegalZoom sign-in, web/legalzoom.js): runner jobs only, never Hermes.
const saveSecrets = async (vars) => {
  if (!RENDER_KEY) throw new Error('RENDER_API_KEY is not set on the dashboard service yet');
  const svcs = (await runnerServices()).filter((s) => s.name !== HERMES);
  for (const s of svcs) for (const [k, v] of Object.entries(vars)) {
    if (v) await render('PUT', `/services/${s.id}/env-vars/${k}`, { value: String(v) });
    else await render('DELETE', `/services/${s.id}/env-vars/${k}`);
  }
  await redeploy(svcs);
};
const hasSecret = async (k) => {
  if (!RENDER_KEY) return false;
  const svcs = await runnerServices();
  const vars = await render('GET', `/services/${(svcs.find((s) => s.name === 'probate-slice-a') || svcs[0]).id}/env-vars?limit=100`);
  return (vars || []).some((x) => x.envVar.key === k && x.envVar.value);
};

module.exports = { status, setKey, KEYS, saveSecrets, hasSecret };
