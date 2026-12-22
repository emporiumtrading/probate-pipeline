
## 2026-12-04 Compliance Officer review (fast desk, H-0031): Letter 1, mail to counsel of record, HOLD
- Checked: recipient is counsel of record (not family); investor/assignment statement present; state disclosure wording present (FL); no false urgency, no court/government implication, no pressure; no phone/text; opt-out line; stop list; state rules from state_rules.py.
- Merge fields filled at send time: letter date.
- Fix before PASS: recipient office address still a placeholder (look up in the state bar directory; fast-desk H-0017)
2026-12-14 fast desk (owner decision outreach/approved, not sent): gate fails: market has no attorney_approved date in config.yaml, so family/estate-attorney letters stay held drafts (Hard limits). Owner approval recorded; send after the Legal Advisor records attorney approval for this market. Still counsel-of record check and stop list needed.

## 2026-12-22 Compliance Officer re-review (runner, slice B; handoff H-0066): Letter 1, mail to counsel of record, HOLD (gate)
- Recipient address: filled from The Florida Bar directory per H-0040 (office address no longer a placeholder).
- Checked: recipient is counsel of record (not family); investor/assignment statement present; FL disclosure wording present; no false urgency, no court or government implication, no pressure; no phone or text; opt-out line; stop list; 90-day wait after the date of death met (see tracker).
- Content: PASS.
- Still held: market fl-hillsborough has no `attorney_approved` date in config.yaml. Sending waits for the Legal Advisor's recorded approval (the owner's approval of the letter is already on file). Nothing sent.
