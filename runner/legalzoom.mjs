/* legalzoom.mjs — give the run's Claude engine LegalZoom's attorney tools (owner decision 2026-12-01).

   The owner connects LegalZoom once on the dashboard (web/legalzoom.js); the runner jobs then hold
   LEGALZOOM_CLIENT_ID / LEGALZOOM_CLIENT_SECRET / LEGALZOOM_REFRESH_TOKEN as Render env vars. Each run trades the refresh
   token for a short-lived access token and writes a Claude Code MCP config (outside the repo) pointing at
   https://www.legalzoom.com/mcp/claude with that token, which run.mjs passes to Claude with --mcp-config. If LegalZoom
   rotates the refresh token, the new one is written back to the runner jobs' env vars through the Render API.
   Free engines don't get it (their agent has no MCP client). Nothing is written to git or the database. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const META = 'https://auth.apigw.legalzoom.com/.well-known/oauth-authorization-server';
const RESOURCE = 'https://www.legalzoom.com/mcp/claude';
const NAMES = ['probate-slice-a', 'probate-slice-b', 'probate-slice-c', 'probate-fast-desk'];

async function saveRotated(token) {
  const key = process.env.RENDER_API_KEY;
  if (!key) return 'no Render key to save the rotated token';
  const api = (m, p, body) => fetch(`https://api.render.com/v1${p}`, { method: m, signal: AbortSignal.timeout(30000),
    headers: { Authorization: `Bearer ${key}`, Accept: 'application/json', 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
    .then((r) => r.json().catch(() => null));
  const list = (await api('GET', `/services?${NAMES.map((n) => `name=${n}`).join('&')}&limit=20`)) || [];
  for (const s of list.map((x) => x.service).filter((s) => s && NAMES.includes(s.name))) {
    await api('PUT', `/services/${s.id}/env-vars/LEGALZOOM_REFRESH_TOKEN`, { value: token });
  }
  return 'rotated refresh token saved';
}

// Returns { file, why } — file is the MCP config path, or null when LegalZoom isn't connected or the token failed.
export async function legalzoomMcp() {
  const { LEGALZOOM_CLIENT_ID: id, LEGALZOOM_CLIENT_SECRET: secret, LEGALZOOM_REFRESH_TOKEN: refresh } = process.env;
  if (!id || !refresh) return { file: null, why: 'not connected (Setup → Attorney review (LegalZoom))' };
  try {
    const m = await (await fetch(META, { signal: AbortSignal.timeout(20000) })).json();
    const r = await fetch(m.token_endpoint, { method: 'POST', signal: AbortSignal.timeout(20000),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh, client_id: id, ...(secret ? { client_secret: secret } : {}), resource: RESOURCE }) });
    const t = await r.json().catch(() => ({}));
    if (!r.ok || !t.access_token) return { file: null, why: `token refresh refused (${r.status} ${t.error || ''}): reconnect on the Setup page`, expired: true };
    let note = '';
    if (t.refresh_token && t.refresh_token !== refresh) note = `; ${await saveRotated(t.refresh_token)}`;
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lz-')), 'mcp.json');
    fs.writeFileSync(file, JSON.stringify({ mcpServers: { legalzoom: { type: 'http', url: RESOURCE, headers: { Authorization: `Bearer ${t.access_token}` } } } }), { mode: 0o600 });
    return { file, why: `connected${note}` };
  } catch (e) {
    return { file: null, why: `couldn't reach LegalZoom (${e.name})` };
  }
}
