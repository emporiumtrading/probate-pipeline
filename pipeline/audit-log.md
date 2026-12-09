# Quality audit log

## 2026-12-05 (fast desk, handoff H-0034: first audit run)
Sample (10 GO/NEGOTIATE leads, FL 3 / OH 4 / TX 3), audit files in `leads/<id>/audit.md`.
- Max offer arithmetic: 10 of 10 PASS. Across all 94 GO/NEGOTIATE FL/OH/TX rows, buyer max = 0.70 × ARV − repairs and MAO = buyer max − $10,000 fee hold with no mismatch.
- Source citations: 7 of 10 cite URLs. FAIL on 2 (tx-harris-548398 names sources with no URLs; tx-harris-548399 cites none). Both set back to Researched and removed from the approval queue; tracker notes updated.
- Owner-of-record, signing-authority, comps and legal-point checks: CAN'T VERIFY for all 10 (no primary-source re-fetch this firing).
- Flags for the Deal Analyst (not fails): oh-franklin-648122 NEGOTIATE assumes a certificate of transfer to John H. Young Jr. ("very likely"), not yet recorded. oh-franklin-648195 depends on appointment of the applicant (hearing 2026-12-17) and an appraisal waiver.
- Pass rate for this run: 0 of 10 fully verified; 8 of 10 pass the arithmetic and citation checks.
- Open: finish primary-source re-checks (owner of record, court record, two comps each) for the 8 remaining leads; keep H-0034 open.

## Blocked this firing
- H-0017 (contact-finder, office addresses): 5 Ohio drafts still hold placeholders (not 19). The Supreme Court of Ohio Attorney Directory is a script-driven search (#/search) that fetch tools can't query by registration number; robots.txt allows the directory path. Next: a manual lookup, or the firm's website, for reg. 0090589 and the other four numbers in `leads/oh-franklin-*/outreach-drafts.md`.

## Slice C firing, 2026-12-05 (H-0034, MAO arithmetic)
- Checked the tracker's MAO on all 106 rows with ARV and MAO: MAO = 70% of ARV minus repairs minus $10,000 on 104 rows, and within $1 of that on the other 2 (rounding). The arithmetic is consistent. Verified from the tracker, not from the comparables.
- Not yet done: the ARV evidence (comparable sales) for each GO/NEGOTIATE lead. The leniency question (88% GO/NEGOTIATE) is therefore open. Next firing: sample 10 leads (FL, OH, TX) and check two comps each, as above.
- H-0034 stays open.

## 2026-12-07 fast desk: H-0034 first audit (quality-auditor)
- **MAO math, all 106 tracker rows with ARV, repairs and MAO filled: 0 mismatches.** Rule the rows follow: MAO = 0.70 × ARV(mid) − repairs(mid) − $10,000 assignment fee. 22 rows lack one of the three values (not checked). VERIFIED by script on the tracker, 2026-12-07.
- **ARV evidence, sample of the first 10 underwriting files (FL Hillsborough): FAIL on sourcing.** None of the 10 cites a listing, sale or assessor source with a URL or sale date. Three say "from the retail comps in research.md" (003696 not, but 003866, 003890, 003940, 003697 point there), and 003638, 003731 and 003892 name sales without addresses, dates or sources. Fix: each underwriting file lists 3 or more comps (address, sale date, price, sf, source URL) before its ARV is used for a GO or NEGOTIATE verdict.
- **Verdict count:** the 95-of-108 GO/NEGOTIATE figure (H-0034) is not yet reproduced; the tracker has no GO stage, and the verdicts sit in the underwriting files. Not audited yet.
- Not yet done: the remaining 4 of the sample of 10 (FL, OH, TX mix), the lien check and equity-after-liens math. Next firing: continue from the list above.

## 2026-12-09 fast desk: H-0034 sample completed (quality-auditor)
- **Sample of 10 (FL, OH, TX), per-lead `leads/<id>/audit.md`:** FAIL 7, CAN'T VERIFY 3, PASS 0.
- **FAIL on ARV sourcing:** FL 003997, 004014, 004087 (ARV = 75th-percentile $/sf of neighbourhood sales, comps unchecked); OH 648788 (ARV = auditor value × 1.15, assumed); TX 548468 and 548573 (ARV "ASSUMED" from HCAD values); FL 003892 (comps without URL or sale date, from the 12-07 pass). TX 548468 and 548573 also have unreleased deeds of trust or liens and unconfirmed estate authority.
- **Actions on FAIL:** stage set back to Researched in `pipeline/deal-tracker.csv` (FL 003892, TX 548468, TX 548573; the others were already Researched). TX 548468 and 548573 approval lines marked AUDIT HOLD. Nothing was sent (no outbound rows).
- **CAN'T VERIFY, owner-approved letters left in the queue:** OH 648594 (Prairie Township code liens, mortgage unverified), OH 648208 and 648255 (judgments and Medicaid liens unknown; comps not re-checked). send_gate and a title commitment must clear these before any send.
- **Math:** 0 mismatches re-run on all tracker rows with ARV, repairs and MAO (the 12-07 check, repeated).
- **Verdict count:** the tracker's notes column carries NEGOTIATE for 110 of 139 rows, WALK AWAY for 8, no verdict for 21, and no GO. The 88% figure in H-0034 is reproduced in this direction; the lenience is in the ARV inputs, not in the arithmetic.
- **Systemic finding for the Deal Analyst:** ARVs for most NEGOTIATE leads are a neighbourhood percentile or an assumption, not comps. Recommend the analyst stop writing NEGOTIATE until two comps per lead are checked with URL and sale date.
