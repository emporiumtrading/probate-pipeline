
## 2026-12-04 Compliance Officer review (fast desk, H-0031): Letter 1, mail to counsel of record, HOLD
- Checked: recipient is counsel of record (not family); investor/assignment statement present; state disclosure wording present (OH); no false urgency, no court/government implication, no pressure; no phone/text; opt-out line; stop list; state rules from state_rules.py.
- Merge fields filled at send time: letter date.
- Fix before PASS: recipient office address still a placeholder (look up in the state bar directory; fast-desk H-0017)
- Fix before PASS: remove the "[license # or licensed partner]" line (no licence needed in OH per state-rules.csv)

## 2026-12-14 Compliance Officer review (fast desk, H-0045): Letter 1, mail to counsel of record, PASS
- Checked: recipient is counsel of record for the estate (not family); investor/assignment statement present; Ohio wholesaler disclosure (R.C. 5301.95) promised before any contract; no false urgency, no court or government implication, no pressure; no phone or text; opt-out line; stop list; no licence line.
- Fixes from 2026-12-04 HOLD verified: recipient office address filled from the Supreme Court of Ohio directory (contacts.md); licence line removed. Only remaining bracket is the date line, which send_letter.py fills at send time.
- Gate: send_gate.py PASS once this review is in place (owner-approved letter, owner review).

## 2026-12-27 Compliance review (H-0071)
Letter 1 (2026-12-14) named an addressee who is not counsel of record or fiduciary on the docket. Section 7 recipients only: a valid recipient is required. HOLD: no follow-up or new letter until counsel of record is confirmed from the docket and the market gate is recorded (oh-franklin has no attorney_approved date). Nothing sent today.
