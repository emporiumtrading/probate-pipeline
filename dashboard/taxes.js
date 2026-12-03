/* Tax-delinquent tab (owner decision 2026-11-27): inherited houses with unpaid property taxes. Data: tax_summary.csv
   (one row), tax_leads.csv (one row per lead: what's owed, the tax-sale date, the 12-month wait after death) and
   tax_counties.csv (one row per live county: whether its delinquent-tax list is found). Built by
   scripts/build_dashboard_data.py from pipeline/tax-delinquent.csv (the Tax & Lien Checker) and coverage.csv. */
(function () {
  const PP = window.PP, C = PP.chart, M = PP.money;
  const one = () => { const d = dash.data('tax_summary'); return d.status === 'ok' && d.data[0] ? d.data[0] : {}; };
  const leadsT = () => { const d = dash.data('tax_leads'); return d.status === 'ok' ? d.data : []; };
  const txt = (el, v) => { el.textContent = v; };

  dash.draw('bTax', (el) => { const n = +one().urgent || 0; el.textContent = n ? String(n) : ''; });
  dash.draw('txLeads', (el) => txt(el, one().leads ?? '—'));
  dash.draw('txOwed', (el) => { const s = one(); txt(el, s.owed !== undefined ? M(+s.owed) : '—'); });
  dash.draw('txUrgent', (el) => txt(el, one().urgent ?? '—'));
  dash.draw('txCounties', (el) => { const s = one(); txt(el, s.counties ? `${s.counties_working} of ${s.counties}` : '—'); });
  dash.draw('txRule', (el) => { const s = one();
    txt(el, s.enabled === 'yes'
      ? `On. Only owners who died at least ${s.wait_months} months ago; no letter before then, and none if the date of death is unknown. ${s.waiting || 0} lead(s) are waiting for that date.`
      : 'Off in config.yaml → lead_types. Nothing is sourced or sent for this lead type.'); });

  const chip = (v) => /^Urgent|passed/.test(v) ? 'pp-bad' : /^Waiting|On hold|not checked/.test(v) ? 'pp-warn' : /^Ready|Closed/.test(v) ? 'pp-ok' : '';
  dash.draw('txRows', (tb) => PP.rows(tb, 'tax_leads', [{ f: 'address' }, { f: 'city' }, { f: 'state' }, { f: 'status', chip },
    { f: 'amount_owed', cls: 'pp-n', fmt: (v) => v === '' ? '—' : M(+v) }, { f: 'years_delinquent', cls: 'pp-n' },
    { f: 'tax_sale_date' }, { f: 'days_to_sale', cls: 'pp-n' }, { f: 'redemption_after_sale' }, { f: 'first_letter_ok' },
    { f: 'potential_earnings', cls: 'pp-n', fmt: (v) => v === '' ? '—' : M(+v) }, { f: 'stage' }],
    'No tax-delinquent leads yet. The Source Mapper is finding each county\'s delinquent-tax list; matches to owners who died 12+ months ago show here.', PP.openDeal));

  dash.draw('txSaleChart', (el) => {
    const bands = [['Past', (d) => d < 0], ['0–30 days', (d) => d <= 30], ['31–60', (d) => d <= 60], ['61–120', (d) => d <= 120], ['120+', () => true]];
    const rows = bands.map(([b]) => ({ b, n: 0 }));
    leadsT().filter((r) => r.days_to_sale !== '' && !/Closed|Dropped/.test(r.status)).forEach((r) => { const i = bands.findIndex(([, f]) => f(+r.days_to_sale)); rows[i].n += 1; });
    C.vcols(el, rows.some((r) => r.n) ? rows : [], { title: 'Leads by time left before the tax sale', x: (r) => r.b, series: [{ key: 'n', label: 'Leads', color: dash.colors[0] }],
      fmt: (v) => String(v), fmtAxis: (v) => d3.format('d')(v), empty: 'No tax-sale dates recorded yet.' }); });

  dash.draw('txCountyRows', (tb) => PP.rows(tb, 'tax_counties', [{ f: 'state' }, { f: 'county' },
    { f: 'list_status', chip: (v) => v === 'Working' ? 'pp-ok' : v === 'Not found yet' ? '' : 'pp-warn' }, { f: 'list_source' },
    { f: 'leads', cls: 'pp-n' }, { f: 'owed', cls: 'pp-n', fmt: (v) => M(+v || 0) }, { f: 'next_sale' }], 'No live counties.'));

  // This deal's state rules (Deal detail page)
  const SRL = { status: 'Research status', wholesale_license: 'Licence needed to wholesale', wholesale_disclosure: 'Wholesaler disclosure required',
    seller_cancel_days: 'Seller cancellation (days)', probate_court_approval: 'Court approval of the sale', estate_price_floor: 'Minimum estate price',
    tax_sale_type: 'Tax sale type', tax_redemption_after_sale: 'Family can redeem after a tax sale', contact_rules: 'Extra contact rules', last_verified: 'Last checked' };
  dash.draw('dRules', (el) => { el.replaceChildren(); const d = PP.first('deal'); const s = dash.data('state_rules');
    const r = d && s.status === 'ok' ? s.data.find((x) => x.state === d.state) : null;
    if (!r) { const li = document.createElement('li'); li.textContent = d ? `No rules row for ${d.state} yet.` : '—'; el.appendChild(li); return; }
    Object.entries(SRL).forEach(([k, lbl]) => { const li = document.createElement('li'); li.textContent = `${lbl}: ${r[k] || '—'}`; el.appendChild(li); }); });

  // Attorney services (Markets & legal page; owner decisions 2026-12-01).
  dash.draw('attSvcRows', (tb) => PP.rows(tb, 'attorney_services', [{ f: 'service' },
    { f: 'status', chip: (v) => v === 'Connected' ? 'pp-ok' : v === 'Reconnect needed' ? 'pp-bad' : 'pp-warn' }, { f: 'plan' },
    { f: 'requests_this_year', cls: 'pp-n' }, { f: 'open', cls: 'pp-n' }, { f: 'approvals', cls: 'pp-n' },
    { f: 'extra_cost_usd', cls: 'pp-n', fmt: (v) => `$${(+v || 0).toFixed(2)}` }, { f: 'last_request' }, { f: 'note' }], 'No attorney services yet.'));
  dash.draw('attReqRows', (tb) => PP.rows(tb, 'attorney_requests', [{ f: 'date' }, { f: 'service' }, { f: 'kind' }, { f: 'market' }, { f: 'topic' },
    { f: 'status', chip: (v) => v === 'approved' ? 'pp-ok' : v === 'refused' || v === 'changes' ? 'pp-warn' : '' }, { f: 'included_in_plan' },
    { f: 'cost_usd', cls: 'pp-n', fmt: (v) => v ? `$${(+v).toFixed(2)}` : '—' }, { f: 'answer_file' }], 'No requests yet. They appear here once a service is connected.'));

  // Emails the system sent (Markets & legal page; owner request 2026-12-01).
  dash.draw('sentRows', (tb) => PP.rows(tb, 'sent_mail', [{ f: 'date' }, { f: 'to_kind' }, { f: 'to_name' }, { f: 'about' }, { f: 'subject' },
    { f: 'delivery', chip: (v) => v === 'delivered' || v === 'opened' ? 'pp-ok' : v === 'bounced' || v === 'complained' ? 'pp-bad' : '' },
    { f: 'excerpt' }, { f: 'file' }], 'No emails sent yet. Copies appear here after the next run.'));

  // Coverage of every county (Markets & legal page; owner request 2026-12-03).
  dash.draw('covNote', (el) => { const d = dash.data('coverage_states'); const r = d.status === 'ok' ? d.data : [];
    const sum = (k) => r.reduce((a, x) => a + (+x[k] || 0), 0);
    txt(el, `${sum('live')} of ${sum('counties') || 3144} US counties are live, ${sum('testing')} are being tested and ${sum('blocked')} are blocked. A county covers every city, village and town in it. Each run adds the next counties to test, priority states first (now Illinois), then states with a statewide court portal, then the largest counties by deaths per year. "Share of deaths covered" is how much of the state's probate volume the live counties reach.`); });
  dash.draw('covRows', (tb) => PP.rows(tb, 'coverage_states', [{ f: 'state' }, { f: 'counties', cls: 'pp-n' }, { f: 'live', cls: 'pp-n' },
    { f: 'source_works', cls: 'pp-n' }, { f: 'testing', cls: 'pp-n' }, { f: 'blocked', cls: 'pp-n' }, { f: 'not_started', cls: 'pp-n' },
    { f: 'share_covered', cls: 'pp-n' }, { f: 'statewide_portal' }], 'No coverage data yet.'));

  // State rules (Markets & legal page): one row per state + DC from legal/state-rules.csv.
  dash.draw('srNote', (el) => { const d = dash.data('state_rules'); const rows = d.status === 'ok' ? d.data : [];
    const done = rows.filter((r) => r.status !== 'Not started').length;
    txt(el, `${done} of ${rows.length || 51} states have their rules at least partly researched. Every worker checks this table before acting on a lead; "unknown" means the strictest rule is assumed, and a state that isn't started is research only. The Legal Advisor fills it from the sources in each state's legal file, live markets first.`); });
  const srChip = (v) => v === 'Attorney approved' || v === 'Verified' ? 'pp-ok' : v === 'Partly researched' ? 'pp-warn' : '';
  dash.draw('srRows', (tb) => PP.rows(tb, 'state_rules', [{ f: 'state' }, { f: 'live' }, { f: 'status', chip: srChip }, { f: 'known' },
    { f: 'wholesale_license' }, { f: 'wholesale_disclosure' }, { f: 'probate_court_approval' }, { f: 'estate_price_floor' }, { f: 'tax_sale_type' },
    { f: 'tax_redemption_after_sale' }, { f: 'contact_rules' }, { f: 'last_verified' }], 'No state rules yet.'));
})();
