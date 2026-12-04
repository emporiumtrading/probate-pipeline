# Cook County Trellis matches: name review (2026-12-04, fast desk, H-0029)

Source files: `il-cook-2026-12-04-trellis.tsv` (48 estate and will cases, Trellis, research only) and `il-cook-2026-12-04-trellis-parcels.tsv` (89 parcel rows, name match from the earlier pass). Scored by `review.tsv` in this folder.

**Result:** 48 cases. 24 have at least one parcel whose owner name matches the decedent (surname and first name). 4 match only on the mailing name (owner of record is someone else; a sale or transfer after death needs a deed check). 20 have no parcel name match.

**Not yet in the files (next step):** date of death, assessed value and heirs for each case. Trellis case pages and the Cook clerk's case search are not automated here (clerk blocks automated requests; Trellis is test and coverage use only until `data_services.trellis.terms_ok` is set). Assessed value needs the Cook open-data parcel dataset (Socrata). Until then none of these is a tracker lead.

**Not done:** deed history per parcel (after-death sales), heirs, values. Owner-name matches with "&" or trustee names (e.g. Williams: NORTON & WILLIAMS; Smith: ERIC HOBERMAN TRUSTEE) need a manual deed check.

Progress: 2026-12-04: done name review of 48 cases; next: value and date of death from open data, deed check for owner-match parcels, then IL rules before any lead.
