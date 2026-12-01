/* legalzoom.js — connect LegalZoom's attorney tools to the runner jobs (owner decision 2026-12-01).

   LegalZoom's MCP server for Claude (https://www.legalzoom.com/mcp/claude) signs in with standard MCP OAuth: dynamic
   client registration, authorization code + PKCE, refresh tokens (offline_access). Its sign-in only returns to
   localhost addresses (as for Claude Code's own MCP sign-in), so the owner signs in in their browser, lands on a
   "localhost" page that doesn't load, and pastes that page's address back here. The dashboard trades the code for
   tokens and saves them only as Render env vars on the runner jobs (never Hermes, never git or the database), where the
   jobs' Claude Code engine uses them to reach LegalZoom (runner/legalzoom.mjs).
*/
'use strict';
const crypto = require('crypto');

const META = 'https://auth.apigw.legalzoom.com/.well-known/oauth-authorization-server';
const RESOURCE = 'https://www.legalzoom.com/mcp/claude';
const REDIRECT = 'http://localhost:54545/callback';
const SCOPE = 'openid profile email offline_access legalzoom_mcp';
let pending = null;   // { state, verifier, client, at } — one sign-in at a time, in memory for 15 minutes

const b64url = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const meta = async () => (await fetch(META, { signal: AbortSignal.timeout(20000) })).json();

async function start() {
  const m = await meta();
  const reg = await fetch(m.registration_endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ client_name: 'Emporium Investments pipeline (Claude Code)', redirect_uris: [REDIRECT],
      grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'client_secret_post', scope: SCOPE }),
  });
  const client = await reg.json().catch(() => ({}));
  if (!reg.ok || !client.client_id) return { ok: false, error: `LegalZoom refused the registration (${reg.status} ${client.error_description || client.error || ''})` };
  const verifier = b64url(crypto.randomBytes(48));
  const state = b64url(crypto.randomBytes(18));
  pending = { state, verifier, client, at: Date.now(), tokenUrl: m.token_endpoint };
  const q = new URLSearchParams({ response_type: 'code', client_id: client.client_id, redirect_uri: REDIRECT, scope: SCOPE, state,
    code_challenge: b64url(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256', resource: RESOURCE });
  return { ok: true, url: `${m.authorization_endpoint}?${q}` };
}

// pasted: the full localhost address the browser landed on (or just the code)
async function finish(pasted, saveSecret) {
  if (!pending || Date.now() - pending.at > 15 * 60000) return { ok: false, error: 'the sign-in link expired; press Connect again' };
  let code = String(pasted || '').trim(), state = pending.state;
  try { const u = new URL(code); code = u.searchParams.get('code') || ''; state = u.searchParams.get('state') || ''; } catch { /* a bare code */ }
  if (!code) return { ok: false, error: 'no sign-in code in what was pasted: paste the whole address of the page LegalZoom sent you to' };
  if (state !== pending.state) return { ok: false, error: 'that sign-in belongs to an older link; press Connect again' };
  const c = pending.client;
  const res = await fetch(pending.tokenUrl, { method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT, client_id: c.client_id,
      ...(c.client_secret ? { client_secret: c.client_secret } : {}), code_verifier: pending.verifier, resource: RESOURCE }) });
  const t = await res.json().catch(() => ({}));
  if (!res.ok || !t.access_token) return { ok: false, error: `LegalZoom didn't issue a token (${res.status} ${t.error_description || t.error || ''})` };
  if (!t.refresh_token) return { ok: false, error: 'LegalZoom signed you in but gave no long-lived token (offline access); the jobs would lose access within the hour' };
  // Check the token works on the attorney tools before saving it.
  const mcp = await fetch(RESOURCE, { method: 'POST', signal: AbortSignal.timeout(30000),
    headers: { Authorization: `Bearer ${t.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) });
  const body = await mcp.text();
  const tools = (body.match(/"name"\s*:\s*"([a-z_]+)"/g) || []).length;
  if (!mcp.ok) return { ok: false, error: `signed in, but LegalZoom's attorney tools answered ${mcp.status}` };
  await saveSecret({ LEGALZOOM_CLIENT_ID: c.client_id, LEGALZOOM_CLIENT_SECRET: c.client_secret || '', LEGALZOOM_REFRESH_TOKEN: t.refresh_token });
  pending = null;
  return { ok: true, note: `Connected: LegalZoom's attorney tools answer (${tools} tools). The jobs use them from the next run.` };
}

module.exports = { start, finish, REDIRECT };
