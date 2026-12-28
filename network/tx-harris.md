# Attorney network: tx-harris


- 2026-12-15 H-0048 progress (fast desk, 2026-12-15): candidates still unverified. Web search cannot read the state bar lookups (name queries return only directory pages), so no bar number or good-standing check was recorded. Next: read each bar's own lookup (OH Public Attorney List, ARDC lawyersearch, PA attorney search, TN BPR, TX State Bar) for the top 3 per market, then quote via send_email.py. Done 0 of 9 markets; next: oh-franklin.

## 2026-12-18 fast desk (H-0048)
- Verified, probate focus: see pipeline/attorney-candidates.csv (status verified). No firm email found yet; no quote sent. Next: firm contact address from its own site, State bar or Avvo profile; then top 3 by send_email.py.

## Fast desk 2026-12-18 (continuation)
- Eggleston & Briscoe, egglestonbriscoe.com: business address 2190 North Loop West, Suite 200, Houston TX 77018. Contact page is a web form only, no email; no quote sent (a form is not an approved channel).
- Bonner, Conerly Law Group (5850 San Felipe St, Ste 500), Gonzalez and A. H. Evans: no official email found in search.
- Next: fetch each firm's own site for an email; email the top 3 verified per market with send_email.py; no phone numbers.

- 2026-12-28 (fast desk, H-0048): no quote email sent yet. Marshall & Melhorn site redirects to marshallcurphey.com (different name; check before use). Eggleston & Briscoe and Eastman & Smith show only third-party emails; Kivitz & Kivitz site cert expired. Use only firm-site or bar-profile emails.

## 2026-12-28 slice C (H-0048, full autonomy)
- Searched for published business emails: Conerly Law Group (Avvo/Justia only, live chat), Gonzalez Wood & Associates (no such firm found; closest "The Gonzalez Law Group" has only a contact form), Alice A. Bonner & Associates (phone only, conflicting addresses). No email sent: a phone number or web form is not an approved channel.
- Next: check the State Bar directory profile for each firm's listed contact; otherwise leave unquoted and log it.
