/* approvals-ui.js — "Hermes asks for your approval" (owner decision 2026-12-13).
   A banner under the Full autonomy bar appears when Hermes has asked to go past a gate. Each request
   shows what it changes (the exact diff for a change, the lead, message and the gate's reasons for a
   send) with Approve and Reject. Only this login can approve (web/approvals.js). */
(function () {
  'use strict';
  const h = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) { if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
    for (const c of kids) if (c) e.append(c);
    return e;
  };
  const bar = h('div', { id: 'ap-bar', role: 'region', 'aria-label': 'Approvals Hermes asked for', style: 'display:none;padding:10px 16px;border-bottom:1px solid #e5c07b;background:#fff8e6' });
  const dlg = h('dialog', { style: 'max-width:820px;width:92vw;border:1px solid #ccc;border-radius:12px;padding:20px' });
  const pre = (t) => h('pre', { style: 'white-space:pre-wrap;font-size:12px;max-height:45vh;overflow:auto;background:#f6f6f3;padding:8px;border-radius:6px', text: t });
  const when = (d) => (d ? new Date(d).toLocaleString() : '');

  const decide = async (a, decision, btns) => {
    const note = decision === 'reject' ? (prompt('Why not? (optional, Hermes sees this)') || '') : '';
    if (decision === 'approve' && !confirm(a.kind === 'change' ? `Approve and merge "${a.title}" into the live system?` : `Approve this one send: "${a.title}"?`)) return;
    btns.forEach((b) => { b.disabled = true; });
    const r = await fetch('/api/approvals/decide', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: a.id, decision, note }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) alert(`Couldn't record it: ${j.error || r.status}`);
    else if (j.status === 'conflict') alert(j.note);
    dlg.close(); render();
  };

  const show = (a) => {
    const ok = h('button', { type: 'button', class: 'pp-btn pp-btn-primary', text: a.kind === 'change' ? 'Approve and merge' : 'Approve this send' });
    const no = h('button', { type: 'button', class: 'pp-btn', text: 'Reject' });
    ok.onclick = () => decide(a, 'approve', [ok, no]); no.onclick = () => decide(a, 'reject', [ok, no]);
    dlg.replaceChildren(
      h('h2', { text: a.title }),
      h('p', { class: 'pp-sub', text: `${a.kind === 'change' ? 'Change to rules, settings or protected files' : 'One send the gate holds'} · asked ${when(a.created_at)} · ${a.id}` }),
      h('h3', { text: 'Why Hermes asks' }), h('p', { style: 'white-space:pre-wrap', text: a.why }),
      a.kind === 'change' ? h('div', {}, h('h3', { text: `Files (branch ${a.branch}, commit ${String(a.head_sha).slice(0, 7)})` }), pre(a.files), h('details', {}, h('summary', { text: 'The exact change' }), pre(a.diff || ''))) :
        h('div', {}, h('h3', { text: 'The send' }), h('p', { text: `Lead ${a.lead_id}: ${a.item}` }), h('h3', { text: 'What the gate says' }), pre(a.gates),
          h('p', { class: 'pp-sub', text: 'Approving lets this one send through within 7 days. The stop list, a family that asked us to stop, Dead or Paid leads and licence states stay closed whatever you approve.' })),
      a.status === 'pending' ? h('div', { style: 'display:flex;gap:8px;margin-top:12px' }, ok, no, h('button', { type: 'button', class: 'pp-btn', text: 'Later', onclick: () => dlg.close() }))
        : h('p', {}, h('b', { text: `${a.status} ${when(a.decided_at)}` }), a.note ? ` · ${a.note}` : ''));
    if (!dlg.open) dlg.showModal();
  };

  const render = async () => {
    let list = [];
    try { const r = await fetch('/api/approvals', { credentials: 'same-origin' }); if (!r.ok) return; list = await r.json(); } catch { return; }
    const pend = list.filter((a) => a.status === 'pending');
    const recent = list.filter((a) => a.status !== 'pending').slice(0, 5);
    if (!pend.length && !recent.length) { bar.style.display = 'none'; return; }
    bar.style.display = '';
    bar.replaceChildren(
      h('b', { text: pend.length ? `Hermes asks for your approval (${pend.length})` : 'Approvals' }),
      ...pend.map((a) => h('div', { style: 'margin-top:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap' },
        h('span', { text: `${a.kind === 'change' ? 'Change' : 'Send'}: ${a.title}` }),
        h('button', { type: 'button', class: 'pp-btn', text: 'Review', onclick: () => show(a) }))),
      recent.length ? h('details', { style: 'margin-top:6px' }, h('summary', { text: 'Recent answers' }),
        ...recent.map((a) => h('div', { style: 'margin:4px 0' }, h('a', { href: '#', text: a.title, onclick: (e) => { e.preventDefault(); show(a); } }), ` · ${a.status} ${when(a.decided_at)}`))) : null);
  };

  const mount = () => {
    if (document.getElementById('ap-bar')) return;
    const top = document.getElementById('fa-bar') || document.querySelector('.ei-bar');
    if (top && top.parentNode) top.parentNode.insertBefore(bar, top.nextSibling); else document.body.prepend(bar);
    document.body.append(dlg);
    render();
    setInterval(() => { if (!dlg.open) render(); }, 60000);
  };
  // After the Full autonomy bar mounts, so the banner sits under it.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(mount, 300)); else setTimeout(mount, 300);
})();
