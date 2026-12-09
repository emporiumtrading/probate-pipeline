# Cook County Trellis matches: name review (2026-12-04, fast desk, H-0029)

Source files: `il-cook-2026-12-04-trellis.tsv` (48 estate and will cases, Trellis, research only) and `il-cook-2026-12-04-trellis-parcels.tsv` (89 parcel rows, name match from the earlier pass). Scored by `review.tsv` in this folder.

**Result:** 48 cases. 24 have at least one parcel whose owner name matches the decedent (surname and first name). 4 match only on the mailing name (owner of record is someone else; a sale or transfer after death needs a deed check). 20 have no parcel name match.

**Not yet in the files (next step):** date of death, assessed value and heirs for each case. Trellis case pages and the Cook clerk's case search are not automated here (clerk blocks automated requests; Trellis is test and coverage use only until `data_services.trellis.terms_ok` is set). Assessed value needs the Cook open-data parcel dataset (Socrata). Until then none of these is a tracker lead.

**Not done:** deed history per parcel (after-death sales), heirs, values. Owner-name matches with "&" or trustee names (e.g. Williams: NORTON & WILLIAMS; Smith: ERIC HOBERMAN TRUSTEE) need a manual deed check.

Progress: 2026-12-04: done name review of 48 cases; next: value and date of death from open data, deed check for owner-match parcels, then IL rules before any lead.

## 2026-12-05 fast desk (H-0029): values added
`il-cook-2026-12-04-values.tsv` adds the Cook assessor's assessed total (open data dataset uzyt-m557, latest year) for all 89 parcel rows, plus a rough market value (Cook residential is assessed at about 10% of market; class 2xx; a rough guide only, not an ARV). Still not done: date of death, heirs, deed check. Progress: 2026-12-05: values done for 89 of 89 parcels; next: deed check for owner-match parcels, date of death (needs clerk or Trellis case page, not automated).

## 2026-12-06 fast desk (H-0029): deed check
`il-cook-2026-12-06-deeds.tsv` adds each parcel's latest recorded sale since 2018 (Cook open data parcel sales, wvhk-k5uv). 40 of 89 parcels have a recorded sale; several name-matched parcels were sold before the filing (or by someone with the same name), so those are not the decedent's. 41 owner-name-matched parcels (17 cases) have no sale since 2018, so the named owner still holds them as far as this data shows: best candidates are single-owner, uncommon-name cases (e.g. Polubinski, Grady, Kasser, Roberson, Riley, Sluis, McNealy, Lawrence, Hartsfield, Wright). Common names (Smith, Williams, Hunt) with many parcels are probably different people and need a clerk check.
Still not done: date of death, heirs (not automated; clerk blocks, Trellis terms not set). Progress: 2026-12-06: deed check done for 89 of 89; next: date of death and heirs by hand or after Trellis terms_ok; still not tracker leads until IL rules (H-0024/H-0030) are finished.

## 2026-12-07 fast desk (H-0029)
No change: date of death and heirs still need the clerk or Trellis terms_ok (both blocked from here). Still research only, not tracker leads. Progress: 2026-12-07: nothing further automatable.

## 2026-12-09 fast desk continuation (H-0029, H-0036)
No change: date of death and heirs still need the clerk or Trellis terms_ok (blocked from here). Progress: 2026-12-09: nothing further automatable; moved on.
