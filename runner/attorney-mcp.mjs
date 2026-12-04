/* attorney-mcp.mjs — give the run's Claude engine the attorney services the owner connected (owner decisions
   2026-12-01: LegalZoom, and Rocket Lawyer as backup and for price). For each connected service the runner trades the
   refresh token (Render env vars, saved by the dashboard: web/attorney-services.js) for a short-lived access token and
   adds it to one Claude Code MCP config outside the repo, passed with --mcp-config. Rotated refresh tokens are saved
   back to the runner jobs' env vars. The run writes pipeline/attorney-services.json (no secrets) for the dashboard and
   the Legal Advisor's choice of service. Free engines don't get these tools. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SERVICES = {
  legalzoom: { name: 'LegalZoom', env: 'LEGALZOOM', server: 'legalzoom', resource: 'https://www.legalzoom.com/mcp/claude',
    meta: 'https://auth.apigw.legalzoom.com/.well-known/oauth-authorization-server' },
  rocketlawyer: { name: 'Rocket Lawyer', env: 'ROCKETLAWYER', server: 'rocketlawyer', resource: 'https://api.rocketlawyer.com/mcp-du/mcp',
    meta: 'https://www.rocketlawyer.com/users-du/oauth/realms/mcp-realm/.well-known/openid-configuration' },
  // Court-records data (owner decision 2026-12-04): Trellis state trial-court dockets (Source Mapper, Researcher).
  trellis: { name: 'Trellis', env: 'TRELLIS', server: 'trellis', resource: 'https://mcp.trellis.law/mcp-trellis',
    meta: 'https://mcp.trellis.law/.well-known/oauth-authorization-server', auth: 'none' },
};
const RUNNERS = ['probate-slice-a', 'probate-slice-b', 'probate-slice-c', 'probate-fast-desk'];
export const SECRET_NAMES = Object.values(SERVICES).flatMap((s) => ['CLIENT_ID', 'CLIENT_SECRET', 'REFRESH_TOKEN'].map((k) => `${s.env}_${k}`));

async function saveRotated(name, token) {
  const key = process.env.RENDER_API_KEY;
  if (!key) return 'no Render key to save the rotated token';
  const api = (m, p, body) => fetch(`https://api.render.com/v1${p}`, { method: m, signal: AbortSignal.timeout(30000),
    headers: { Authorization: `Bearer ${key}`, Accept: 'application/json', 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
    .then((r) => r.json().catch(() => null));
  const list = (await api('GET', `/services?${RUNNERS.map((n) => `name=${n}`).join('&')}&limit=20`)) || [];
  for (const s of list.map((x) => x.service).filter((s) => s && RUNNERS.includes(s.name))) await api('PUT', `/services/${s.id}/env-vars/${name}`, { value: token });
  return 'rotated sign-in saved';
}

async function token(S) {
  const id = process.env[`${S.env}_CLIENT_ID`], secret = process.env[`${S.env}_CLIENT_SECRET`], refresh = process.env[`${S.env}_REFRESH_TOKEN`];
  if (!id || !refresh) return { connected: false, why: 'not connected (Setup → Attorney services and data)' };
  try {
    const m = await (await fetch(S.meta, { signal: AbortSignal.timeout(20000) })).json();
    const r = await fetch(m.token_endpoint, { method: 'POST', signal: AbortSignal.timeout(20000),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh, client_id: id, ...(secret && S.auth !== 'none' ? { client_secret: secret } : {}), resource: S.resource }) });
    const t = await r.json().catch(() => ({}));
    if (!r.ok || !t.access_token) return { connected: false, expired: true, why: `sign-in refused (${r.status} ${t.error || ''}): reconnect on the Setup page` };
    const note = t.refresh_token && t.refresh_token !== refresh ? `; ${await saveRotated(`${S.env}_REFRESH_TOKEN`, t.refresh_token)}` : '';
    return { connected: true, access: t.access_token, why: `connected${note}` };
  } catch (e) {
    return { connected: false, why: `couldn't reach ${S.name} (${e.name})` };
  }
}

// Returns { file, status }: file = MCP config path (null when nothing is connected); status per service, no secrets.
export async function attorneyMcp(work) {
  const servers = {}, status = {};
  for (const [k, S] of Object.entries(SERVICES)) {
    const t = await token(S);
    status[k] = { name: S.name, connected: t.connected, expired: !!t.expired, why: t.why, checked: new Date().toISOString(), mcp_server: S.server };
    if (t.connected) servers[S.server] = { type: 'http', url: S.resource, headers: { Authorization: `Bearer ${t.access}` } };
  }
  try { fs.writeFileSync(path.join(work, 'pipeline', 'attorney-services.json'), JSON.stringify(status, null, 1) + '\n'); } catch { /* best effort */ }
  if (!Object.keys(servers).length) return { file: null, status };
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'att-')), 'mcp.json');
  fs.writeFileSync(file, JSON.stringify({ mcpServers: servers }), { mode: 0o600 });
  return { file, status };
}
