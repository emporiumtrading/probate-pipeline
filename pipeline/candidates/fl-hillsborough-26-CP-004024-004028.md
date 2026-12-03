# Candidates: 26-CP-004024 (Calder, trust) and 26-CP-004028 (Patel, heirs). Added as tracker leads 2026-12-03 (H-0028)
Checked 2026-12-03 by the fast desk (Heir & Title Tracer role), owner decision 2026-12-03: "go ahead on your own".

## Verified
- Clerk daily filings ProbateFiling_20261125.csv (https://publicrec.hillsclerk.com/Probate/dailyfilings/ProbateFiling_20261125.csv; copy in workcache/heir-tracer/fl-hillsborough-raw/):
  - 26-CP-004024, "Notice of Trust", filed 2026-11-25, no attorney. Decedent JOHN U CALDER, DOD 02/22/2025, 1506 Piney Branch Circle, Valrico FL 33594. Trustee JULIETT CALDER, 2414 Needham Drive, Valrico FL 33596.
  - 26-CP-004028, "Formal Administration", filed 2026-11-25. Decedent BHARAT PIYUSHKANT PATEL, DOD 11/17/2019, 5914 Browder Road, Tampa FL 33625-4127. Petitioner RIKESH PATEL (attorney Donald Michael Lins per the filing). Beneficiary INDIRA B PATEL, same address.
- Hillsborough PAO parcel layer (maps.hillsboroughcounty.org PAO/HC_Properties MapServer/1, queries 2026-12-03):
  | case | folio | owner | site | last sale (PAO) |
  |---|---|---|---|---|
  | 004024 | 0867690740 | John U Calder Jr /Trustee | 1506 Piney Branch Cir, Valrico 33594 | 2020-07-16, $100 |
  | 004028 | 0190300950 | Indira B Patel / Trustee | 5914 Browder Rd, Tampa 33625 | 2020-11-20, $100 |
- Name-only owner search (for the other parcels): 004024 "CALDER + JOHN" gave 6 owners; only 0867690740 has the decedent's address (the others are Calderoni / Calderon). 004028 "PATEL + BHARAT" gave 33 owners; none but 0190300950 is at the decedent's address. The other owners (e.g. Bharat and Latika Patel, Apollo Beach; Bharatkumar Patel, Odessa) are other people with the same name: not leads.

## Reading
- 004024: the parcel was already in a trust before the death (2020 $100 transfer). Lead type: trust (enabled). Match: name and address both confirmed. The Jr. in the filing title and the owner field both refer to John U Calder; no second John U Calder is on the parcel layer.
- 004028: the 2020-11-20 $100 deed is AFTER the 2019 death and goes to a trustee who is also the beneficiary. That is a transfer to heirs, not to an unrelated buyer, so it is kept as a post_probate_heirs lead (enabled). The deed itself must be read by hand: Official Records is manual only (owner decision 2026-12-03, H-0027).

## Not confirmed (next steps for the main run / owner)
- Recorded deed text for both (Official Records, manual only): grantee, trust name, whether a successor trustee is named.
- 004024: the successor trustee (Juliett Calder) and trust terms from the Notice of Trust (not in the filing); whether the trust is revocable and who must sign.
- 004028: whether Indira B Patel acts as trustee for the heirs; the estate's own claims period.
- Liens, mortgages and title: not checked (Tax & Lien Checker and the title step still to run).
- No outreach until the 90-day wait is satisfied (004024: death 2025-02-22, past; 004028: death 2019-11-17, past) and the market has attorney_approved (fl-hillsborough: check config.yaml).
