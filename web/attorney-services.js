/* attorney-services.js — connect attorney-service MCP servers to the runner jobs (owner decisions 2026-12-01:
   LegalZoom, then Rocket Lawyer as backup and for price; use whichever is available and cheaper per task).

   Both use standard MCP OAuth: dynamic client registration, authorization code + PKCE, refresh tokens. Both only
   return to localhost after sign-in (as for Claude Code's own MCP sign-in), so the owner signs in in their browser,
   lands on a "localhost" page that doesn't load, and pastes that address back. The dashboard trades the code for
   tokens, checks the tools answer, and saves the sign-in only as Render env vars on the runner jobs (never Hermes,
   git or the database). The jobs' Claude Code engine uses them (runner/attorney-mcp.mjs). */
'use strict';
const crypto = require('crypto');

const PROVIDERS = {
  legalzoom: { name: 'LegalZoom', env: 'LEGALZOOM', resource: 'https://www.legalzoom.com/mcp/claude',
    meta: 'https://auth.apigw.legalzoom.com/.well-known/oauth-authorization-server',
    scope: 'openid profile email offline_access legalzoom_mcp', redirect: 'http://localhost:54545/callback' },
  rocketlawyer: { name: 'Rocket Lawyer', env: 'ROCKETLAWYER', resource: 'https://api.rocketlawyer.com/mcp-du/mcp',
    meta: 'https://www.rocketlawyer.com/users-du/oauth/realms/mcp-realm/.well-known/openid-configuration',
    scope: 'openid rl-identity mcp:tools offline_access', redirect: 'http://localhost:54546/callback' },
  // Court-records data (owner decision 2026-12-04): Trellis state trial-court dockets, starting on its free account.
  // A public client (no client secret at the token endpoint); its registration lasts 30 days, then Reconnect.
  trellis: { name: 'Trellis', env: 'TRELLIS', resource: 'https://mcp.trellis.law/mcp-trellis',
    meta: 'https://mcp.trellis.law/.well-known/oauth-authorization-server', auth: 'none', kind: 'data',
    scope: 'mcp', redirect: 'http://localhost:54547/callback' },
};
const pending = {};   // provider -> { state, verifier, client, at, tokenUrl }; 15 minutes, in memory

const b64url = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function start(id) {
  const P = PROVIDERS[id];
  if (!P) return { ok: false, error: 'unknown service' };
  const m = await (await fetch(P.meta, { signal: AbortSignal.timeout(20000) })).json();
  const reg = await fetch(m.registration_endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ client_name: 'Emporium Investments pipeline (Claude Code)', redirect_uris: [P.redirect],
      grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: P.auth || 'client_secret_post', scope: P.scope }),
  });
  const raw = await reg.text();
  let client = {};
  try { client = JSON.parse(raw); } catch { /* an HTML page: a firewall answered, not the service */ }
  // Trellis's Cloudflare firewall refused Node.js requests to its sign-in endpoints from one network while curl got
  // through (2026-12-04). We don't disguise requests to get past a bot block: say so, so the owner can ask the service.
  if (reg.status === 403 && /<html/i.test(raw)) return { ok: false, error: `${P.name}'s firewall refused this server's sign-in request (403). Nothing is wrong with your account: ask ${P.name} support to allow MCP sign-in from the dashboard's server (Render), then press Connect again.` };
  if (!reg.ok || !client.client_id) return { ok: false, error: `${P.name} refused the registration (${reg.status} ${client.error_description || client.error || ''})` };
  const verifier = b64url(crypto.randomBytes(48));
  const state = b64url(crypto.randomBytes(18));
  pending[id] = { state, verifier, client, at: Date.now(), tokenUrl: m.token_endpoint };
  const q = new URLSearchParams({ response_type: 'code', client_id: client.client_id, redirect_uri: P.redirect, scope: P.scope, state,
    code_challenge: b64url(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256', resource: P.resource });
  return { ok: true, url: `${m.authorization_endpoint}?${q}` };
}

// pasted: the whole localhost address the browser landed on (or just the code)
async function finish(id, pasted, saveSecrets) {
  const P = PROVIDERS[id], pend = pending[id];
  if (!P) return { ok: false, error: 'unknown service' };
  if (!pend || Date.now() - pend.at > 15 * 60000) return { ok: false, error: 'the sign-in link expired; press Connect again' };
  let code = String(pasted || '').trim(), state = pend.state;
  try { const u = new URL(code); code = u.searchParams.get('code') || ''; state = u.searchParams.get('state') || ''; } catch { /* a bare code */ }
  if (!code) return { ok: false, error: `no sign-in code in what was pasted: paste the whole address of the page ${P.name} sent you to` };
  if (state !== pend.state) return { ok: false, error: 'that sign-in belongs to an older link; press Connect again' };
  const c = pend.client;
  const res = await fetch(pend.tokenUrl, { method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: P.redirect, client_id: c.client_id,
      ...(c.client_secret && P.auth !== 'none' ? { client_secret: c.client_secret } : {}), code_verifier: pend.verifier, resource: P.resource }) });
  const t = await res.json().catch(() => ({}));
  if (!res.ok || !t.access_token) return { ok: false, error: `${P.name} didn't issue a token (${res.status} ${t.error_description || t.error || ''})` };
  if (!t.refresh_token) return { ok: false, error: `${P.name} signed you in but gave no long-lived token; the jobs would lose access within the hour` };
  const mcp = await fetch(P.resource, { method: 'POST', signal: AbortSignal.timeout(30000),
    headers: { Authorization: `Bearer ${t.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) });
  const body = await mcp.text();
  if (!mcp.ok) return { ok: false, error: `signed in, but ${P.name}'s tools answered ${mcp.status}` };
  const tools = (body.match(/"name"\s*:\s*"([A-Za-z_-]+)"/g) || []).length;
  await saveSecrets({ [`${P.env}_CLIENT_ID`]: c.client_id, [`${P.env}_CLIENT_SECRET`]: P.auth === 'none' ? '' : (c.client_secret || ''), [`${P.env}_REFRESH_TOKEN`]: t.refresh_token });
  delete pending[id];
  return { ok: true, note: `Connected: ${P.name}'s tools answer (${tools} tools). The jobs use them from the next run.` };
}

const SECRET_NAMES = Object.values(PROVIDERS).flatMap((P) => ['CLIENT_ID', 'CLIENT_SECRET', 'REFRESH_TOKEN'].map((k) => `${P.env}_${k}`));
module.exports = { PROVIDERS, start, finish, SECRET_NAMES };
