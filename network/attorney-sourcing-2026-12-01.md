# Attorney quotes in every live state (owner decision 2026-12-01)

Owner review starts 2026-12-08 as the backup, but an attorney is still the goal: once one approves a market, its letters go out without the owner approving each one.

1. **Tampa (fl-hillsborough):** email the 5 remaining Florida Bar-verified candidates now: Jolyon Acosta, Samuel Dolcimascolo, Joshua Keleske, Kristopher Fernandez, Christopher Brewer (pipeline/attorney-candidates.csv; all board-certified, in good standing, no discipline). Follow up with Kelly, Martin and Montañez after 3 business days if they haven't replied.
2. **Ohio (oh-franklin), Texas (tx-harris), Tennessee (tn-shelby):** the current candidates come from the Law.AI directory and are unverified (that directory was wrong for 5 of 8 in Tampa). Verify the top candidates on each state's own lookup: Supreme Court of Ohio attorney directory; State Bar of Texas "Find a Lawyer" and the Texas Board of Legal Specialization certified lists (tbls.org; it returned 503 on 2026-12-01, retry); Tennessee Board of Professional Responsibility. Record bar number, status and discipline history, then email the top 3 verified per market. Prefer board-certified real-estate or probate attorneys.
3. **Pennsylvania (pa-philadelphia):** wholesaling needs a licence (Act 52). Ask only attorneys who could also say whether a licensed partner arrangement works; letters stay closed there without a licence or partner.

Rules for every email: sign with the company name, business address and reply email only (no phone); log it in pipeline/outbound-log.csv with recipient_role "professional (attorney candidate, <bar> verified)" and compliance "PASS: <why>"; save the exact text in network/sent/. These are revenue work under the AI fund: use the cheapest model.

## Progress 2026-12-01 (fast desk, H-0022)
- Step 1 (Tampa): done 4 of 5. Quote requests sent 2026-12-01 to Jolyon Acosta, Samuel Dolcimascolo, Joshua Keleske and Kristopher Fernandez (status `contacted`; copies in network/sent/). Sent without the phone number that the 2026-11-27 rule forbids (the 11-30 emails included it; not repeated here).
- Christopher Brewer: held. His bar listing is verified, but the email address on file (cbrewer@iqhqreit.com) is not a law-firm domain; confirm it on his firm's own website or the bar listing before sending.
- Follow-ups for Kelly, Martin and Montañez (contacted 2026-11-30): due 2026-12-03 if no reply.
- Step 2 (Ohio, Texas, Tennessee): not started; the state bar lookups were blocked for automated access in earlier runs (H-0006, H-0021). Next: the Supreme Court of Ohio directory, then the Texas and Tennessee bar pages, checking each site's terms first.

## Progress 2026-12-06 (fast desk, H-0022)
- Follow-ups due 2026-12-03 sent 2026-12-06 to Peter John Kelly (Bush Ross), Stephanie M Martin (Lieser Skaff) and Felix Gabriel Montañez, same subject and no-fee wording; copies in network/sent/ and pipeline/outbound-log.csv. Inbox check (Resend received API) showed no attorney replies after 2026-11-27 (only simulation mail).
- Still open: Brewer (confirm email domain on firm site or bar listing before sending); Ohio, Texas and Tennessee bar verification (step 2); Philadelphia stays closed without a licence or partner.

2026-12-13 fast desk (H-0039): done 4 Tampa follow-ups (already in outbound-log, not in sent-mail.csv: recipients need reconciling). Not sent: Brewer (no firm address confirmed; bar-listed address is a REIT domain, do not use). OH/TX/TN quotes not started: candidates have no bar-verified email yet. Next: professional-network to bar-verify top 3 in OH Franklin, TX Harris, TN Shelby, then send via scripts/send_email.py. Next: reconcile sent-mail.csv for 2026-12-13.

## 2026-12-26 slice A (H-0048, tx-harris)
- Alice A. Bonner (bar 02604000): a web search (Justia, Avvo) matched the bar number and a Houston firm, and lists probate on Avvo. The official State Bar of Texas directory was not checked. Status: **not verified**. No quote sent.
- Still open for Harris: the other 7 candidates, and the official bar check for each.
