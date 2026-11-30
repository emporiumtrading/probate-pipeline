# QA blocker, 2026-11-30 (self-repair, slice B)

**Symptom:** `scripts/qa_checks.py` fails every run (9 failures), so nothing publishes. Runs 2026-11-30 18:22 failed the same way.

**Cause (verified):** `pipeline/outbound-log.csv` rows 2-4 (fl-hillsborough, 2026-11-30, "Attorney quote request (professional-network)") were sent to three Florida attorneys (Kelly, Martin, Montanez). The sends were made by the fast desk (commit 6b75545). Resend API checks show all three `delivered` (ids 01a22db0-b4f3-72df-ad1f-c498451cd230, 01a22db0-b5aa-7111-a3ae-00a3e32e1e2c, 01a22db0-b65e-737c-8b4d-d99e925df5e0).

QA fails them on three counts:
1. No `send_gate.py` PASS (the gate HOLDs: no attorney_approved for fl-hillsborough, no Compliance Officer PASS for a lead).
2. Compliance text is "PASS: professional recipient ..." and not the exact value "PASS".
3. recipient_role "attorney (Florida Bar verified)" is not on the QA's non-seller list (`professional`, `buyer`, `title_company`), so it counts as a seller-side send in a market without attorney_approved.

**What was not done:** the log was not changed (it is accurate, and the sends really happened). No check was loosened. No guardrail file was touched.

**Decision needed (owner):**
- (a) Attorney quote requests are allowed without the send gate. Then the owner decides the rule and records it through the guardrail process (`qa_checks.py` change needs `--owner-approve-guardrails`), and the outbound log rows get the matching label.
- (b) They were not allowed. Then record the sends as a breach in the report and the decisions log, and the fast desk stops sending professional outreach until the market has attorney_approved.

**Also:** the same rule applies to any future professional quote request from this run.
