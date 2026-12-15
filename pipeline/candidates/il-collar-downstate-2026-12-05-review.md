# Illinois collar and downstate Trellis cases: parcel check (2026-12-05, slice B, H-0036)

Source: `il-collar-downstate-2026-12-04-trellis.tsv` (41 rows: DuPage, Kane, Sangamon, St. Clair).

## DuPage (15 cases) — blocked for owner-name matching
- DuPage GIS (`gis.dupageco.org`, ArcGIS, `ParcelSearch/DuPageAssessmentParcelSearch` layer 1 "Basic Search"; robots.txt on dupagecounty.gov disallows only `?event=` URLs) answers queries from this cloud.
- The layer carries PIN, property address and a `MAJOR_PROPERTY_OWNER` field, but only **2,836 of 337,346 parcels** have any owner value. Owner-name matching is not usable on it. Address matching needs the decedent's address, which the Trellis case titles don't give.
- Next step for DuPage: the county's paid assessor/recorder bulk owner file (see `pipeline/paid-sources.md`), or a per-case address from the clerk's case file (clerk search is not automated here).
- Nothing added as a lead. No names of decedents or heirs recorded here beyond the candidate file.

## Kane, Sangamon, St. Clair (25 cases) — not reached this run
- Kane clerk host unreachable from the cloud (2026-12-04). Sangamon and St. Clair not tested this run.

## 2026-12-07 fast desk (H-0036) continuation
Re-tested hosts: Kane GIS and Sangamon GIS still unreachable from the cloud (no response); St. Clair county site answers (200) but no owner-name parcel service found yet. DuPage unchanged (owner field mostly empty). Blocked; next: St. Clair assessor open data, or the paid owner file. Progress: 2026-12-07: hosts retested, no new matches.

## 2026-12-10 fast desk (H-0036)
Still blocked: DuPage owner field empty, Kane/Sangamon GIS unreachable (per 12-07 retest), St. Clair no owner-name service. Needs paid owner file (pipeline/paid-sources.md) or per-case addresses. No new matches. H-0037 still needs owner/setup session.

## 2026-12-10 fast desk (H-0036)
No change: DuPage owner field still sparse; Kane/Sangamon GIS unreachable as of 12-07; St. Clair has no owner-name parcel service found. Still blocked on a paid assessor/recorder owner file (owner decision) or per-case addresses. Not retried further to save AI fund.

## 2026-12-13 fast desk continuation (H-0036)
No change: same blockers (DuPage owner field sparse, Kane/Sangamon GIS unreachable, St. Clair no owner-name service). Needs paid owner file or per-case addresses. No replies, owner decisions or other urgent items waiting.

## Slice B continuation, 2026-12-13 (H-0036)
- DuPage: still blocked (owner-name field on the layer covers 2,836 of 337,346 parcels; needs the paid bulk owner file or the clerk's case file).
- Kane: the county GIS FAQ page is unreachable from this box (HTTP 000); Kane's parcel application (DevNet / Property Tax Inquiry) is not tested.
- Sangamon: the county's land-records page links to ArcGIS web apps (sangis.maps.arcgis.com). No REST query endpoint with an owner field found; the public ArcGIS catalogue search returned 0 Sangamon parcel layers.
- St. Clair: the parcels-and-maps page is reachable (HTTP 200) and links ArcGIS Experience apps; no REST endpoint or owner search confirmed yet.
- Nothing added as a lead. Next: open each county's app for its service URL (the app's configuration JSON), or buy the county owner file (pipeline/paid-sources.md).

## 2026-12-14 slice A (H-0036, budget-limited run)
- St. Clair: the county's Property Tax Inquiry (DEVNET, linked from stclaircountyil.gov parcels page) searches by owner name, parcel number or address. Not yet tested: check robots.txt and terms before any automated query; until then manual only. Next: test with one known name.
- St. Clair bulk owner data: no free official download found. Paid third-party files exist (see pipeline/paid-sources.md). Assessor office number from a directory listing: verify on the county site before use.
- DuPage, Kane, Sangamon: no change this run (see 2026-12-05 and 2026-12-10 notes).
- Nothing added as a lead today.

## Progress 2026-12-15 (slice C, Researcher, H-0036)
- DuPage parcel file (`il-collar-downstate-2026-12-04-trellis-dupage-parcels.tsv`) now has name matches: exact for 2026PR000814 (Stanevich), 000815 (Brunke), 000821 (Straka, two parcels), 000824 (Shoevlin); likely for 000812 (Simms, joint owner with Tammy, two parcels). These are name matches only: not yet tracker leads, because DuPage is not a live market. Next: confirm each decedent is the owner (date of death, heirs) before any lead is opened.
- Kane, Sangamon and St. Clair: still open (Kane and Sangamon GIS unreachable from the cloud; St. Clair owner-name layer not yet found).
