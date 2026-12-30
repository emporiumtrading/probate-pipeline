# Attorney network: oh-lucas


- 2026-12-15 H-0048 progress (fast desk, 2026-12-15): candidates still unverified. Web search cannot read the state bar lookups (name queries return only directory pages), so no bar number or good-standing check was recorded. Next: read each bar's own lookup (OH Public Attorney List, ARDC lawyersearch, PA attorney search, TN BPR, TX State Bar) for the top 3 per market, then quote via send_email.py. Done 0 of 9 markets; next: oh-franklin.

## 2026-12-18 fast desk (H-0048)
- Verified, probate focus: see pipeline/attorney-candidates.csv (status verified). No firm email found yet; no quote sent. Next: firm contact address from its own site, State bar or Avvo profile; then top 3 by send_email.py.

2026-12-26 fast desk (H-0048, professional-network): no quote requests sent yet. Web search found no published email for Gonzalez Wood, Eggleston & Briscoe, Dixon Hayes or Champion (forms or phones only). Eastman & Smith: David C. Krock email is from a public directory, but his Ohio registration is not confirmed, so no quote sent. Next: confirm Krock on the Ohio register, then published addresses for the verified firms.
2026-12-26 fast desk: dixonhayes.com and egglestonbriscoe.com contact pages publish no email (forms and phones only). No quote sent to them.

- 2026-12-28 (fast desk, H-0048): no quote email sent yet. Marshall & Melhorn site redirects to marshallcurphey.com (different name; check before use). Eggleston & Briscoe and Eastman & Smith show only third-party emails; Kivitz & Kivitz site cert expired. Use only firm-site or bar-profile emails.

## 2026-12-30 fast desk (H-0048, professional-network)
- Bridgett J. Root (Marshall & Melhorn, OH 0069956, verified 2026-12-15): business email published on the firm's own site (legacy.marshall-melhorn.com/team). Quote request sent 2026-12-30 via send_email.py (logged in outbound-log.csv). Status set to contacted.
- Drew A. Nitschke, same firm (OH 0072706): not sent, one request per firm. Third firm still needed (Dixon Hayes and Eastman & Smith publish no usable email).
- Next: quote reply from Root, or third firm with a published email.
