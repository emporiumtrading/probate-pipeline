/* server.js — zero-dependency web server for the probate dashboard on Render.
   Serves dashboard/ as a static site (with the dash/claude runtime shim injected
   into index.html), the built datasets under /data, and a small doc-store API
   (/api/doc, /api/col) that replaces the artifact's db backend.

   Everything except /healthz and the landing page sits behind an admin login (signed session cookie):
     DASHBOARD_USER     (default "owner")
     DASHBOARD_PASSWORD (if unset, a random one is generated and printed at boot)

   Doc persistence: see store.js (GitHub `dashboard-store` branch, or local file). */
'use strict';
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const store = require('./store');
const ai = require('./ai');
const attorneys = require('./attorney-services');
const { Readable } = require('stream');

// Hermes (the orchestrator, service probate-hermes): the dashboard's chat is proxied to its
// OpenAI-compatible API so its key never reaches the browser.
const HERMES_URL = (process.env.HERMES_URL || '').replace(/\/+$/, '');
const HERMES_KEY = process.env.HERMES_API_KEY || '';
const preflight = require('./preflight');
const db = require('./db');
const ops = require('./ops-api');
const approvals = require('./approvals');

const ROOT = path.join(__dirname, '..');
const DASH = path.join(ROOT, 'dashboard');
const DATA = path.join(__dirname, 'data');
const PORT = +(process.env.PORT || 3000);
const USER = process.env.DASHBOARD_USER || 'owner';
const PASS = process.env.DASHBOARD_PASSWORD || crypto.randomBytes(9).toString('base64url');
if (!process.env.DASHBOARD_PASSWORD) console.log(`*** DASHBOARD_PASSWORD not set — generated: ${PASS} ***`);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

/* Sessions: signed cookie (HMAC-SHA256), 12-hour lifetime, HttpOnly + Secure + SameSite=Strict.
   Failed logins are rate-limited per IP (5 per 15 minutes). */
const SECRET = crypto.createHash('sha256').update('ei-session|' + (process.env.SESSION_SECRET || PASS)).digest();
const COOKIE = 'ei_session';
const TTL = 12 * 3600 * 1000;
const sign = (v) => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');
const makeToken = () => { const v = Buffer.from(JSON.stringify({ u: USER, exp: Date.now() + TTL })).toString('base64url'); return v + '.' + sign(v); };
const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((x) => x[0]).map(([k, ...v]) => [k, v.join('=')]));
const authed = (req) => {
  const tok = cookies(req)[COOKIE] || '';
  const [v, s] = tok.split('.');
  if (!v || !s) return false;
  const want = sign(v);
  if (want.length !== s.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(s))) return false;
  try { const d = JSON.parse(Buffer.from(v, 'base64url').toString()); return d.u === USER && d.exp > Date.now(); } catch { return false; }
};
const eq = (a, b) => { const x = crypto.createHash('sha256').update(String(a)).digest(); const y = crypto.createHash('sha256').update(String(b)).digest(); return crypto.timingSafeEqual(x, y); };
const fails = new Map();
const clientIp = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const limited = (ip) => { const f = (fails.get(ip) || []).filter((t) => t > Date.now() - 15 * 60000); fails.set(ip, f); return f.length >= 5; };
const readForm = (req) => new Promise((resolve) => {
  let b = ''; req.on('data', (c) => { b += c; if (b.length > 1e4) req.destroy(); });
  req.on('end', () => resolve(Object.fromEntries(new URLSearchParams(b))));
});
const SEC_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Strict-Transport-Security': 'max-age=31536000' };
const landing = (msg) => fs.readFileSync(path.join(__dirname, 'landing.html'), 'utf8')
  .replace('<!--MSG-->', msg ? `<p class="err" role="alert">${msg}</p>` : '');

const send = (res, code, body, type = 'text/plain; charset=utf-8') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', ...SEC_HEADERS });
  res.end(body);
};

const sendFile = (res, file) => {
  fs.readFile(file, (e, buf) => {
    if (e) return send(res, e.code === 'ENOENT' ? 404 : 500, e.code === 'ENOENT' ? 'not found' : 'error');
    send(res, 200, buf, MIME[path.extname(file)] || 'application/octet-stream');
  });
};

// Serve a file only if it resolves inside `dir` (blocks ../ traversal).
const safe = (res, dir, rel) => {
  const f = path.join(dir, rel);
  if (!f.startsWith(dir + path.sep) && f !== dir) return send(res, 403, 'forbidden');
  sendFile(res, f);
};

const page = () => {
  const html = fs.readFileSync(path.join(DASH, 'index.html'), 'utf8');
  const head = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Probate Pipeline</title><link rel="stylesheet" href="/theme.css">' +
    `<script>window.__PP_USER=${JSON.stringify(USER)};</script></head><body>` +
    '<div class="ei-bar"><span class="ei-brand">Emporium Investments</span><a class="ei-out" href="/logout">Sign out</a></div>';
  const injected = html.replace('<script src="app.js">',
    '<script src="/vendor/d3.min.js"></script><script src="/dash-runtime.js"></script><script src="/ai-settings.js" defer></script><script src="/autonomy-ui.js" defer></script><script src="/ops-ui.js" defer></script><script src="/data-ui.js" defer></script><script src="/hermes-ui.js" defer></script><script src="/approvals-ui.js" defer></script><script src="app.js">');
  return head + injected + '</body></html>';
};

const readBody = (req) => new Promise((resolve, reject) => {
  let b = '';
  req.on('data', (c) => { b += c; if (b.length > 1e6) req.destroy(); });
  req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch (e) { reject(e); } });
  req.on('error', reject);
});

/* Domains (owner decision 2026-11-27): www.<domain> and the bare domain show the public company page (web/site.html,
   filled from config.yaml → business); app.<domain> and the onrender.com address serve the dashboard behind its login.
   SITE_DOMAIN overrides the domain; the bare domain redirects to www. */
const SITE_DOMAIN = (process.env.SITE_DOMAIN || 'emporium-investments.com').toLowerCase();
const APP_URL = process.env.APP_URL || `https://app.${SITE_DOMAIN}`;
const business = () => {
  const txt = fs.readFileSync(path.join(ROOT, 'config.yaml'), 'utf8');
  const m = txt.match(/^business:.*\n((?:[ \t]+.*\n|\n)*?)(?=^\S)/m);
  const out = {};
  for (const line of (m ? m[1] : '').split('\n')) {
    const mm = line.match(/^  (\w+):[ \t]*(?:"((?:[^"\\]|\\.)*)"|([^#\n]*?))[ \t]*(?:#.*)?$/);
    if (mm) out[mm[1]] = (mm[2] !== undefined ? mm[2] : mm[3] || '').replace(/\\"/g, '"').trim();
  }
  return out;
};
const esc = (v) => String(v || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const site = (msg = '', ok = false) => {
  const b = business();
  const v = { legal_name: b.legal_name || 'Emporium Investments', mailing_address: b.mailing_address, year: new Date().getUTCFullYear() };
  return fs.readFileSync(path.join(__dirname, 'site.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) =>
    k === 'form_msg' ? (msg ? `<p class="${ok ? 'ok' : 'err'}" role="status">${esc(msg)}</p>` : '') : esc(v[k]));
};
// The public contact form (owner decision 2026-11-27): no phone or email on the page; requests are saved to the
// private database and reach the Reply Desk through the next run. Spam guards: a hidden field, 5 per visitor an hour.
const TOPICS = { selling: 'Inherited a home, may sell', estate: 'Attorney or personal representative', letter: 'Received a letter',
  buyer: 'Cash buyer or investor', stop: 'Please stop contacting me', other: 'Something else' };
const sent = new Map();
const contactPost = async (req, res) => {
  const page = (code, msg, ok) => { res.writeHead(code, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store', ...SITE_HEADERS }); res.end(site(msg, ok)); };
  const ip = clientIp(req);
  const recent = (sent.get(ip) || []).filter((t) => t > Date.now() - 3600000);
  if (recent.length >= 5) return page(429, 'Thanks, we have your messages. Please wait a little before sending another.');
  const f = await readForm(req);
  if (f.website) return page(200, 'Thank you. We will get back to you by email.', true);   // bots fill the hidden field
  const clean = (v, n) => String(v || '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
  const c = { topic: TOPICS[f.topic] ? f.topic : '', name: clean(f.name, 120), email: clean(f.email, 160), property: clean(f.property, 200), message: clean(f.message, 3000) };
  if (!c.topic || !c.name || !c.message || !/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(c.email)) return page(400, 'Please choose a topic and fill in your name, a valid email and a message.');
  try {
    c.ipHash = crypto.createHash('sha256').update('contact|' + ip).digest('hex').slice(0, 16);
    const id = await db.saveContact(c);
    sent.set(ip, [...recent, Date.now()]);
    console.log(`contact request ${id}: ${c.topic}`);
    return page(200, c.topic === 'stop' ? 'Understood. We will stop all contact about that property and won\'t write again.' : 'Thank you. We will get back to you by email, usually within one business day.', true);
  } catch (e) {
    console.error('contact request failed:', e.message);
    return page(500, 'Sorry, your message could not be saved just now. Please try again in a few minutes.');
  }
};
// Buyers list sign-up (owner decision 2026-12-01): cash buyers tell us their buy box and agree not to go around us.
// Saved like contact requests (topic buyer_signup, the answers in details); the runner adds them to
// pipeline/buyers/buyers.csv as warm buyers (scripts/buyer_signups.py) and the Reply Desk welcomes them by email.
const liveMarkets = () => {
  const txt = fs.readFileSync(path.join(ROOT, 'config.yaml'), 'utf8').split('\nexpansion_queue')[0];
  return txt.split('\n  - id: ').slice(1).map((b) => {
    const g = (k) => ((b.match(new RegExp(`^    ${k}: ([^\\n#]+)`, 'm')) || [])[1] || '').trim();
    return { id: b.split('\n')[0].trim(), city: g('city'), county: g('county'), state: g('state').toUpperCase() };
  }).filter((m) => /^[a-z]{2}-[a-z0-9-]+$/.test(m.id));
};
const buyersPage = (msg = '', ok = false) => {
  const b = business();
  const v = { legal_name: b.legal_name || 'Emporium Investments', mailing_address: b.mailing_address, year: new Date().getUTCFullYear() };
  const checks = liveMarkets().map((m) => `<label><input type="checkbox" name="m_${esc(m.id)}" value="yes"> ${esc(m.city || m.county)} area (${esc(m.county)} County, ${esc(m.state)})</label>`).join('\n        ');
  return fs.readFileSync(path.join(__dirname, 'buyers.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) =>
    k === 'form_msg' ? (msg ? `<p class="${ok ? 'ok' : 'err'}" role="status">${esc(msg)}</p>` : '') : k === 'market_checks' ? checks : esc(v[k]));
};
const buyersPost = async (req, res) => {
  const page = (code, msg, ok) => { res.writeHead(code, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store', ...SITE_HEADERS }); res.end(buyersPage(msg, ok)); };
  const ip = clientIp(req);
  const recent = (sent.get(ip) || []).filter((t) => t > Date.now() - 3600000);
  if (recent.length >= 5) return page(429, 'Thanks, we have your details. Please wait a little before sending again.');
  const f = await readForm(req);
  if (f.website) return page(200, 'Thank you. You are on the list.', true);
  const clean = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
  const num = (v) => String(v || '').replace(/[^0-9]/g, '').slice(0, 10);
  const markets = liveMarkets().filter((m) => f[`m_${m.id}`] === 'yes').map((m) => m.id);
  const d = { company: clean(f.company, 160), markets, areas: clean(f.areas, 300), price_min: num(f.price_min), price_max: num(f.price_max),
    rehab: ['light', 'medium', 'heavy', 'any'].includes(f.rehab) ? f.rehab : '', strategy: ['flip', 'rental', 'both', 'wholesale', 'other'].includes(f.strategy) ? f.strategy : '',
    close_days: num(f.close_days).slice(0, 4), bought_12m: num(f.bought_12m).slice(0, 5), funding: ['cash', 'hard money', 'mixed'].includes(f.funding) ? f.funding : '',
    pof: f.pof === 'yes' ? 'yes' : f.pof === 'no' ? 'no' : '', no_circumvent: f.no_circumvent === 'yes', consent: f.consent === 'yes' };
  const c = { topic: 'buyer_signup', name: clean(f.name, 120), email: clean(f.email, 160), property: '', message: clean(f.message, 1500) || '(no message)', details: d };
  if (!c.name || !/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(c.email)) return page(400, 'Please give your name and a valid email.');
  if (!markets.length && !d.areas) return page(400, 'Please choose at least one area, or type the areas you buy in.');
  if (!d.no_circumvent || !d.consent) return page(400, 'Please tick both boxes at the end of the form.');
  try {
    c.ipHash = crypto.createHash('sha256').update('contact|' + ip).digest('hex').slice(0, 16);
    const id = await db.saveContact(c);
    sent.set(ip, [...recent, Date.now()]);
    console.log(`buyer sign-up ${id}: ${markets.join(',') || 'other areas'}`);
    return page(200, 'Thank you, you are on our buyers list. We will email you to confirm what you buy, and write when a contract fits.', true);
  } catch (e) {
    console.error('buyer sign-up failed:', e.message);
    return page(500, 'Sorry, your details could not be saved just now. Please try again in a few minutes.');
  }
};
const SITE_HEADERS = { ...SEC_HEADERS, 'Referrer-Policy': 'strict-origin-when-cross-origin' };
const publicSite = (req, res, p) => {
  const host = String(req.headers.host || '').toLowerCase().split(':')[0];
  if (host !== SITE_DOMAIN && host !== 'www.' + SITE_DOMAIN) return false;
  if (host === SITE_DOMAIN) { res.writeHead(301, { Location: `https://www.${SITE_DOMAIN}${req.url}`, ...SITE_HEADERS }); res.end(); return true; }
  if (p === '/' || p === '/index.html') {
    res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'public, max-age=300', ...SITE_HEADERS });
    res.end(site()); return true;
  }
  if (p === '/brand.svg') { safe(res, __dirname, 'brand.svg'); return true; }
  if (p === '/robots.txt') { send(res, 200, 'User-agent: *\nAllow: /\n'); return true; }
  if (p === '/contact' && req.method === 'POST') { contactPost(req, res); return true; }
  if (p === '/buyers' && req.method === 'POST') { buyersPost(req, res); return true; }
  if (p === '/buyers') { res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'public, max-age=300', ...SITE_HEADERS }); res.end(buyersPage()); return true; }
  // Anything else (old dashboard bookmarks, /login, /api/...) belongs to the dashboard's own address.
  res.writeHead(301, { Location: APP_URL + req.url, ...SITE_HEADERS }); res.end(); return true;
};

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = decodeURIComponent(u.pathname);

  if (p === '/healthz') return send(res, 200, 'ok');
  if (publicSite(req, res, p)) return;
  if (p === '/brand.svg') return safe(res, __dirname, 'brand.svg');
  if (p === '/login' && req.method === 'POST') {
    const ip = clientIp(req);
    if (limited(ip)) return send(res, 429, landing('Too many attempts. Try again in 15 minutes.'), MIME['.html']);
    const f = await readForm(req);
    if (eq(f.username || '', USER) && eq(f.password || '', PASS)) {
      fails.delete(ip);
      res.writeHead(303, { Location: '/', 'Set-Cookie': `${COOKIE}=${makeToken()}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${TTL / 1000}`, ...SEC_HEADERS });
      return res.end();
    }
    fails.set(ip, [...(fails.get(ip) || []), Date.now()]);
    console.log('login failed from', ip);
    return send(res, 401, landing('That username and password don\'t match.'), MIME['.html']);
  }
  if (p === '/logout') {
    res.writeHead(303, { Location: '/', 'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`, ...SEC_HEADERS });
    return res.end();
  }
  // Hermes's narrow door to Render (its own key, not the owner's login): web/ops-api.js.
  if (p.startsWith('/api/ops/')) return ops.handle(req, res, p, u, send, readBody, db, store);
  if (!authed(req)) {
    if (req.method === 'GET' && (p === '/' || p === '/index.html' || p === '/login')) return send(res, 200, landing(''), MIME['.html']);
    return send(res, 401, 'login required');
  }

  try {
    if (p === '/' || p === '/index.html') return send(res, 200, page(), MIME['.html']);
    if (p === '/dash-runtime.js' || p === '/theme.css' || p === '/ai-settings.js' || p === '/autonomy-ui.js' || p === '/ops-ui.js' || p === '/data-ui.js' || p === '/hermes-ui.js' || p === '/approvals-ui.js') return safe(res, __dirname, p.slice(1));
    if (p.startsWith('/vendor/')) return safe(res, __dirname, p.slice(1));
    if (p.startsWith('/data/')) {
      // Live from the database (the latest checked run); the files built at deploy are the fallback.
      const name = p.slice(6);
      if (/^[\w.-]+\.(csv|json)$/.test(name)) {
        const row = await db.getData(name);
        if (row) {
          res.setHeader('X-Data-Built', new Date(row.builtAt).toISOString());
          return send(res, 200, row.content, MIME[path.extname(name)] || 'text/plain; charset=utf-8');
        }
      }
      return safe(res, DATA, name);
    }
    // Hermes chat: status, and a streaming proxy to Hermes's /v1/chat/completions.
    if (p === '/api/hermes/status' && req.method === 'GET') {
      if (!HERMES_URL || !HERMES_KEY) return send(res, 200, JSON.stringify({ ok: false, reason: 'the assistant isn\'t connected to the dashboard yet' }), MIME['.json']);
      try {
        const r = await fetch(`${HERMES_URL}/health/detailed`, { headers: { Authorization: `Bearer ${HERMES_KEY}` }, signal: AbortSignal.timeout(20000) });
        const j = await r.json().catch(() => ({}));
        return send(res, 200, JSON.stringify(r.ok ? { ok: true, detail: j } : { ok: false, reason: `the assistant answered ${r.status} (it may still be starting)` }), MIME['.json']);
      } catch (e) { return send(res, 200, JSON.stringify({ ok: false, reason: 'the assistant is starting or asleep; try again in a minute' }), MIME['.json']); }
    }
    // Owner-approved overrides (web/approvals.js): Hermes proposes, only this login approves.
    if (p === '/api/approvals' && req.method === 'GET') {
      try { return send(res, 200, JSON.stringify(await approvals.list(true)), MIME['.json']); }
      catch (e) { return send(res, e.status || 500, JSON.stringify({ error: e.status ? e.message : 'failed' }), MIME['.json']); }
    }
    if (p === '/api/approvals/decide' && req.method === 'POST') {
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, 'json only');
      const b = await readBody(req);
      try { return send(res, 200, JSON.stringify(await approvals.decide(b.id, b.decision, USER, b.note)), MIME['.json']); }
      catch (e) { return send(res, e.status || 500, JSON.stringify({ error: e.status ? e.message : 'failed' }), MIME['.json']); }
    }
    // Tasks the owner gave Hermes, with their outcome (Hermes records them through /api/ops/task).
    if (p === '/api/hermes/tasks' && req.method === 'GET') return send(res, 200, JSON.stringify(ops.tasks(store)), MIME['.json']);
    if (p === '/api/hermes/chat' && req.method === 'POST') {
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, 'json only');
      if (!HERMES_URL || !HERMES_KEY) return send(res, 503, 'The assistant isn\'t connected to the dashboard yet');
      const body = await readBody(req);
      const messages = (Array.isArray(body.messages) ? body.messages : []).slice(-40)
        .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
        .map((m) => ({ role: m.role, content: m.content.slice(0, 20000) }));
      if (!messages.length || messages[messages.length - 1].role !== 'user') return send(res, 400, 'bad body');
      const session = String(body.session || 'owner').replace(/[^\w.-]/g, '').slice(0, 64) || 'owner';
      const ac = new AbortController();
      res.on('close', () => { if (!res.writableEnded) ac.abort(); });
      let up;
      try {
        up = await fetch(`${HERMES_URL}/v1/chat/completions`, { method: 'POST', signal: ac.signal,
          headers: { Authorization: `Bearer ${HERMES_KEY}`, 'Content-Type': 'application/json', 'X-Hermes-Session-Id': `dashboard-${session}` },
          body: JSON.stringify({ model: 'hermes', stream: true, messages }) });
      } catch (e) { return send(res, 502, 'The assistant is starting or unreachable; try again in a minute'); }
      if (!up.ok || !up.body) return send(res, 502, `The assistant answered ${up.status}`);
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no', ...SEC_HEADERS });
      Readable.fromWeb(up.body).on('error', () => res.end()).pipe(res);
      return;
    }

    // Data page: read-only browse of the database (web/db.js → browse).
    if (p.startsWith('/api/dbview/') && req.method === 'GET') {
      const fn = Object.prototype.hasOwnProperty.call(db.browse, p.slice(12)) ? db.browse[p.slice(12)] : null;
      if (!fn) return send(res, 404, 'not found');
      try { return send(res, 200, JSON.stringify(await fn(Object.fromEntries(u.searchParams))), MIME['.json']); }
      catch (e) {
        if (!e.status) console.error('dbview failed:', p, e.message);
        return send(res, e.status || 500, JSON.stringify({ error: e.status ? e.message : 'query failed' }), MIME['.json']);
      }
    }
    if (p === '/api/data-status' && req.method === 'GET') {
      const st = await db.status();
      if (!st.builtAt) {   // not in the database yet: the copy built at deploy
        try { const h = fs.readFileSync(path.join(DATA, 'health.csv'), 'utf8').split('\n'); const cols = h[0].split(','); const i = cols.indexOf('built_at');
          if (i >= 0 && h[1]) st.builtAt = h[1].split(',')[i]; } catch { /* no build */ }
      }
      return send(res, 200, JSON.stringify(st), MIME['.json']);
    }
    if (p === '/api/update-now' && req.method === 'POST') {
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, 'json only');
      try { return send(res, 200, JSON.stringify(await ops.startRun('probate-fast-desk')), MIME['.json']); }
      catch (e) { return send(res, e.status || 502, JSON.stringify({ error: e.status ? e.message : 'Render did not accept the request' }), MIME['.json']); }
    }

    if (p.startsWith('/api/col/') && req.method === 'GET') {
      return send(res, 200, JSON.stringify(store.listCol(p.slice(9))), MIME['.json']);
    }
    if (p === '/api/doc' && req.method === 'GET') {
      const d = store.getDoc(u.searchParams.get('path') || '');
      return d === null ? send(res, 404, 'not found') : send(res, 200, JSON.stringify(d), MIME['.json']);
    }
    if (p === '/api/doc' && req.method === 'PUT') {
      const body = await readBody(req);
      if (!body.path || typeof body.data !== 'object' || body.data === null) return send(res, 400, 'bad body');
      await store.setDoc(body.path, body.data);
      return send(res, 200, '{}', MIME['.json']);
    }
    if (p === '/api/doc') return send(res, 405, 'method not allowed');

    // Full autonomy switch (see preflight.js): the server re-checks before turning it on.
    if (p === '/api/autonomy' && req.method === 'GET') return send(res, 200, JSON.stringify(await preflight.check(USER)), MIME['.json']);
    if ((p === '/api/autonomy' || p === '/api/autonomy/notify' || p === '/api/autonomy/stop') && req.method === 'POST') {
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, 'json only');
      const body = await readBody(req);
      const r = p === '/api/autonomy' ? await preflight.setSwitch(USER, body.on === true)
        : p === '/api/autonomy/stop' ? await preflight.setStop(USER, body.on === true, body.reason)
        : await preflight.setNotify(USER, body.email);
      console.log(`autonomy ${p.endsWith('notify') ? 'notice email' : p.endsWith('stop') ? (body.on ? 'stop sending' : 'resume sending') : (body.on ? 'on' : 'off')}: ${r.ok ? 'ok' : r.error}`);
      return send(res, r.ok ? 200 : 400, JSON.stringify(r), MIME['.json']);
    }

    // Attorney services for the runner jobs: LegalZoom and Rocket Lawyer (web/attorney-services.js; owner decisions 2026-12-01).
    if (p === '/api/attorneys' && req.method === 'GET') {
      const out = {};
      for (const [k, P] of Object.entries(attorneys.PROVIDERS)) out[k] = { name: P.name, connected: await ai.hasSecret(`${P.env}_REFRESH_TOKEN`) };
      return send(res, 200, JSON.stringify(out), MIME['.json']);
    }
    const am = p.match(/^\/api\/attorneys\/(\w+)\/(start|finish)$/);
    if (am && req.method === 'POST') {
      if (am[2] === 'start') return send(res, 200, JSON.stringify(await attorneys.start(am[1])), MIME['.json']);
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, 'json only');
      const body = await readBody(req);
      const r = await attorneys.finish(am[1], String(body.pasted || ''), ai.saveSecrets);
      console.log(`attorney service ${am[1]} connect: ${r.ok ? 'ok' : r.error}`);
      return send(res, r.ok ? 200 : 400, JSON.stringify(r), MIME['.json']);
    }

    // AI engine keys: stored only as env vars on the runner cron jobs (see ai.js).
    if (p === '/api/ai' && req.method === 'GET') return send(res, 200, JSON.stringify(await ai.status()), MIME['.json']);
    if (p === '/api/ai/key' && req.method === 'POST') {
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, 'json only');
      const body = await readBody(req);
      const r = await ai.setKey(String(body.name || ''), body.value ? String(body.value) : '');
      console.log(`ai key ${body.name} ${body.value ? 'save' : 'remove'}: ${r.ok ? 'ok' : r.error}`);
      return send(res, r.ok ? 200 : 400, JSON.stringify(r), MIME['.json']);
    }

    // Everything else: dashboard assets (app.js, charts.js, ...).
    if (req.method === 'GET') return safe(res, DASH, p.slice(1));
    send(res, 405, 'method not allowed');
  } catch (e) {
    console.error('request failed:', p, e);
    send(res, 500, 'server error');
  }
});

store.init()
  .then(() => server.listen(PORT, () => console.log(`probate-dashboard on :${PORT}`)))
  .catch((e) => { console.error('store init failed:', e); process.exit(1); });
