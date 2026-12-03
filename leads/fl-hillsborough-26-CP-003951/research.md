# Research: 9419 Tillotson Ct, Odessa FL 33556
Lead type: `small_estate` · Case 26-CP-003951 (Summary Administration Greater Than $1000) filed 2026-11-18 · Hillsborough County Clerk daily probate filings, ProbateFiling_20261119.csv (verified, 2026-11-20)

- Decedent: FIELDING, DEBORAH LOUISE · date of death 2022-02-11 (source: clerk daily filing file, verified) · earliest first contact under the 90-day rule: **2022-05-12**
- Decedent address in filing: 9419 TILLOTSON COURT, ODESSA, FL 33556
- Parcel: folio 0018620000, owner of record "Estate Of Deborah Louise Cox Fielding" (verified, Hillsborough PAO parcel layer, 2026-11-20). Name and address both match the decedent.
- 1500 sq ft, built 1961, 4 bd / 2 ba · just value $608,344 · last sale 2026-10-27 $100
- Tax mailing address: 9419 Tillotson Ct, Odessa Fl

## Notes
Summary administration; died 2022. A $100 deed was recorded 2026-10-27, after the death, yet the owner still reads 'Estate Of'. Heir & Title Tracer must read that deed before anything else; if it moved title to heirs this becomes post_probate_heirs.

## Not yet checked (manual or next run)
Official Records (mortgages, liens, deeds after death): https://publicaccess.hillsclerk.com/oripublicaccess/ · Tax Collector: https://hillsborough.county-taxes.com/public/search/property_tax · HOVER case file (personal representative, letters): https://hover.hillsclerk.com

## Deed check (2026-12-03, slice C, H-0003)
- Hillsborough PAO parcel layer (maps.hillsboroughcounty.org PAO/HC_Properties MapServer/1, queried 2026-12-03): folio 0018620000 still shows OWNER "Estate Of Deborah Louise Cox Fielding"; last sale date 2026-10-27, amount $100. The layer has no grantee field, so the grantee is not known from it.
- Grantee of the 2026-10-27 deed: NOT read. Official Records (publicaccess.hillsclerk.com) is manual only per owner decision 2026-12-03 (coverage.csv fl-hillsborough/deed_index), so no automated read. Owner or assistant can look up instrument for folio 0018620000 at https://publicaccess.hillsclerk.com/oripublicaccess/
- Until the grantee is known: stays a probate lead (not post_probate_heirs). If the grantee is an heir or family member, it becomes post_probate_heirs and the lead type changes; if it is an unrelated buyer, drop the parcel (daily-run step 3 rule).
- Next step: parked until the deed grantee is read by hand or a licensed title search is ordered.
