/* Attorneys & email tab (owner request 2026-12-01): every conversation with attorneys and vendors, one per person or
   firm: emails we sent (copies from Resend), their replies and attachments, and requests through LegalZoom and Rocket
   Lawyer. Filters by state, county, city, kind and channel; click a conversation to read it. Data: correspondence.json
   (scripts/build_dashboard_data.py; no addresses or phone numbers). */
(function () {
  const all = () => { const d = dash.data('correspondence'); return d.status === 'ok' && Array.isArray(d.data) ? d.data : []; };
  // Filters and the open conversation live in the page address (dash.params), so changing them redraws the tab.
  const KEYS = { state: 'c_state', county: 'c_county', city: 'c_city', kind: 'c_kind', channel: 'c_chan' };
  const P = () => dash.params();
  const F0 = () => Object.fromEntries(Object.entries(KEYS).map(([k, q]) => [k, P()[q] || '']));
  const shown = () => { const F = F0(); return all().filter((t) => (!F.state || t.state === F.state) && (!F.county || t.county === F.county) && (!F.city || t.city === F.city)
    && (!F.kind || t.kind === F.kind) && (!F.channel || (t.channel || '').includes(F.channel))); };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  const filter = (key, label) => (sel) => {
    const F = F0();
    const pool = all().filter((t) => Object.entries(F).every(([k, v]) => k === key || !v || (k === 'channel' ? (t.channel || '').includes(v) : t[k] === v)));
    const vals = [...new Set(pool.flatMap((t) => (key === 'channel' ? (t.channel || '').split(', ') : [t[key]])).filter(Boolean))].sort();
    sel.replaceChildren(new Option(`All ${label}`, ''), ...vals.map((v) => new Option(v, v)));
    sel.value = vals.includes(F[key]) ? F[key] : '';
    sel.onchange = () => dash.setParams({ [KEYS[key]]: sel.value || null, c_thread: null });
  };
  dash.draw('corrState', filter('state', 'states'));
  dash.draw('corrCounty', filter('county', 'counties'));
  dash.draw('corrCity', filter('city', 'cities'));
  dash.draw('corrKind', filter('kind', 'kinds'));
  dash.draw('corrChannel', filter('channel', 'channels'));

  dash.draw('corrSum', (p) => {
    const t = shown();
    p.textContent = `${t.length} conversation${t.length === 1 ? '' : 's'}, ${t.reduce((a, x) => a + x.count, 0)} messages, ${t.reduce((a, x) => a + x.replies, 0)} replies, ${t.reduce((a, x) => a + x.attachments, 0)} attachments.`;
  });

  dash.draw('corrRows', (tb) => {
    tb.replaceChildren();
    const rows = shown();
    if (!rows.length) { const tr = tb.insertRow(); const td = tr.insertCell(); td.colSpan = 9; td.className = 'pp-muted'; td.textContent = all().length ? 'Nothing matches these filters.' : 'No conversations yet. Emails to attorneys and vendors appear here after the next run.'; return; }
    for (const t of rows) {
      const tr = tb.insertRow();
      tr.className = 'pp-click' + (t.id === P().c_thread ? ' pp-sel' : '');
      tr.tabIndex = 0;
      [t.name, t.firm, t.kind, [t.city, t.county, t.state].filter(Boolean).join(', '), t.channel, t.last, String(t.count), String(t.replies), String(t.attachments)]
        .forEach((v, i) => { const td = tr.insertCell(); td.textContent = v || '—'; if (i >= 6) td.className = 'pp-n'; });
      const open = () => { dash.setParams({ c_thread: t.id }); setTimeout(() => document.getElementById('corr-thread')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); };
      tr.onclick = open; tr.onkeydown = (e) => { if (e.key === 'Enter') open(); };
    }
  });

  dash.draw('corrThread', (box) => {
    box.replaceChildren();
    const t = all().find((x) => x.id === P().c_thread);
    const head = document.getElementById('corr-thread-head');
    if (head) head.textContent = t ? `${t.name}${t.firm ? ' · ' + t.firm : ''}` : 'Conversation';
    if (!t) { box.append(el('p', 'pp-sub', 'Click a conversation above to read every message in it.')); return; }
    box.append(el('p', 'pp-sub', `${t.kind} · ${[t.city, t.county, t.state].filter(Boolean).join(', ') || 'no market'} · ${t.channel}. Newest at the bottom. Full copies are in the repo (network/sent/, pipeline/inbox/).`));
    const list = el('div', 'pp-thread');
    for (const m of t.messages) {
      const item = el('div', `pp-cv ${m.dir === 'in' ? 'pp-cv-in' : 'pp-cv-out'}`);
      const h = el('div', 'pp-cv-head');
      h.append(el('b', '', `${m.dir === 'in' ? 'From ' + t.name : 'Emporium Investments'} · ${m.channel}`), el('span', '', `${m.date}${m.time ? ' ' + m.time : ''}${m.status ? ' · ' + m.status : ''}`));
      item.append(h);
      if (m.subject) { const sj = el('div'); sj.append(el('b', '', m.subject)); item.append(sj); }
      item.append(el('div', 'pp-cv-body', m.body || '(no text saved)'));
      if (m.attachments && m.attachments.length) {
        const a = el('div', 'pp-sub', `Attachments: ${m.attachments.join(', ')}`);
        item.append(a);
      }
      list.append(item);
    }
    box.append(list);
  });
})();
