# Professional network: Hillsborough County (Tampa), FL

Status 2026-11-21: **starting shortlist, nothing verified or scored yet.** No attorney or title company is engaged. Inquiries can't be sent until an email or mail channel works (see the Setup page); until then the owner can call or email these directly.

## Title companies (candidates to verify)
Source: HouseCashin "investor-friendly title companies, Tampa" directory (https://housecashin.com/title/fl/tampa/), a lead-generation site, so its ranking is not independent. Office address and phone must come from each company's own website before use.

| Company | Why listed | Verified? | Score |
|---|---|---|---|
| CLOSED Title | named investor-friendly in the directory above | no | not scored |
| Blueprint Title | named investor-friendly in the directory above | no | not scored |
| AMT Title Services | named investor-friendly in the directory above | no | not scored |

Ask each the title questions in `agents/professional-network.md` (assignments vs double closes, how the fee shows on the settlement statement, probate documents required, escrow of earnest money and wire-fraud verification). Investor forum reports are mixed on whether Tampa title companies close assignments and double closes; get the answer in writing before the first contract.

## Attorneys (not yet identified)
The public directories searched (Justia, Avvo, Oyez/Cornell listings for Tampa and Hillsborough real estate lawyers) do not show which attorneys handle wholesale assignments or probate property sales, so no names are listed here rather than guesses. Next steps:
1. **Florida Bar member search** for Hillsborough attorneys board-certified in Real Estate or in Wills, Trusts & Estates: https://www.floridabar.org/directories/find-mbr/
2. **Florida Bar Lawyer Referral Service**: https://www.floridabar.org/public/lrs/
3. Florida firms that publish on simultaneous closings (for example Lowndes, "Could your flip be a flop?": https://www.lowndes-law.com/newsroom/insights/could-your-flip-be-a-flop-addressing-the-complexities-of-simultaneous-closings-in-florida) know the issue; ask whether they take Hillsborough wholesale clients or can refer one.
Ask each the attorney questions in `agents/professional-network.md`. The engaged attorney reviews `legal/attorney-packets/fl-hillsborough.md`.

Sources searched 2026-11-21: web search "Tampa real estate attorney … wholesale assignment … probate" and "Tampa title company … assignment … double closing".

## Attorney review service: General Legal (connected 2026-11-22; declined 2026-11-22)
- **Declined.** Their attorney replied on 2026-11-22: probate matters are outside General Legal's expertise; the matter is closed. Attorneys for this market are sourced directly (`agents/professional-network.md` → Sourcing attorneys) and tracked in `pipeline/attorney-candidates.csv`.
- Matter **691d3c80-be1b-45cd-b2f2-f9c2ba40d09c**, "State coverage and fee terms for real estate wholesale contract review", opened 2026-11-22 (status: in_progress). It asks which states their attorneys are licensed in (FL, OH, TX, TN, PA and nationwide), whether they review wholesale assignment and probate-sale documents, pricing (template review, per-deal review, pay at closing or deferred), and turnaround.
- No documents uploaded yet. The Florida packet goes in only after (1) they confirm a Florida-licensed attorney and acceptable fees, and (2) the packet's "Who we are" section has no [missing] lines (owner fills the Setup page).
- Each evening run: Legal Advisor checks this matter's thread (`list_thread_messages`), routes questions on the handoff board, and reports the answers.
2026-11-27: H-0006 done 0 of 5 markets: bar directories block automated lookups (FL 403, TX unavailable, TN 403), so no attorney verified; next: Ohio Supreme Court attorney directory (check terms) or have a session with a browser verify FL candidates
2026-11-27: H-0006 blocked: floridabar.org, texasbar.com 403/503 from this box; no attorney can be verified automatically. Next: manual lookups (URLs in sources-log) or Ohio/TN directories

## Attorney candidates, checked 2026-11-28 (Florida Bar certification lists)
Source: the Florida Bar's board-certification member lists (Real Estate; Wills, Trusts & Estates), Tampa offices, all "Member in Good Standing / Eligible to Practice". Law.AI directory leads were dropped: 3 of 8 weren't Florida Bar members and the rest practice outside Hillsborough.

| # | Attorney | Firm | Bar # | Certification | Discipline |
|---|---|---|---|---|---|
| 1 | Peter John Kelly | Bush Ross, P.A. | 328618 | Real Estate + Wills, Trusts & Estates | None (10-year history) |
| 2 | Stephanie M Martin | Lieser Skaff, PLLC | 30585 | Real Estate (2013) | None (10-year history) |
| 3 | Jolyon Delphin Acosta | Bush Ross, P.A. | 31500 | Wills, Trusts & Estates | None (10-year history) |
| 4 | Felix Gabriel Montañez | Law Office of Felix G. Montañez, P.A. | 99892 | Real Estate | None (10-year history) |
| 5 | Joshua Thomas Keleske | Joshua T. Keleske, P.L. | 548472 | Wills, Trusts & Estates | None (10-year history) |
| 6 | Kristopher Emil Fernandez | Watson Sloane PLLC | 606847 | Real Estate | None (10-year history) |
| 7 | Samuel Brengle Dolcimascolo | Bush Ross, P.A. | 173047 | Wills, Trusts & Estates | None (10-year history) |
| 8 | Christopher Walter Brewer | (solo) | 148652 | Real Estate | None (10-year history) |

Quote requests go first to Kelly (both certifications; his firm covers probate and closings), Martin and Montañez/Keleske (smaller firms, likely lower flat fees). All eight: Member in Good Standing, eligible, Hillsborough County, 10-year discipline history None (each read on the Florida Bar profile 2026-11-28). Emails from the Bar listing are in pipeline/attorney-candidates.csv.
2026-11-30 (fast desk, H-0006): quote requests emailed to the top three verified attorneys: Peter John Kelly (Bush Ross), Stephanie M Martin (Lieser Skaff), Felix Gabriel Montañez (Montañez law office). Status set to `contacted`; they answer to reply@replies.emporium-investments.com, collected into pipeline/inbox/ by fetch_replies.py. Quote becomes `quoted` when the reply is read. H-0006 progress: FL done (1 of 5 markets); OH, TX, TN, PA and the expansion markets still need bar lookups, which are blocked from this box (see sources-log).

## Progress note (fast desk, 2026-11-30)
- H-0006 (attorney sourcing): OH, TX, TN and PA candidates are still unverified. The Ohio Supreme Court attorney search (supremecourt.ohio.gov/AttorneySearch) is a name/county form; the static fetch returned no records, so no bar status was read today. Robots.txt of supremecourt.ohio.gov disallows only /cms/ and /Content/ODCMB/ (no crawl-delay). Manual lookup link for the owner: https://www.supremecourt.ohio.gov/AttorneySearch/
- No quote requests were sent today (H-0019 is open: the three FL sends made before the gate are for the owner to decide).
