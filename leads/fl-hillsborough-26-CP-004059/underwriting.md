# Underwriting: 3021 W Heiter St, Tampa FL (automated, low confidence)
- ARV **$752,000** (75th percentile $/sq ft of 29 neighbourhood sales in the last year).
- Repairs **$69,000** (assumed by age, built 1978). Not inspected.
- Buyer max **$457,400** · Max offer **$447,400**.
- Deal Analyst to check these comps by hand before any offer.

| Recent sale | Sq ft | Price | Date |
|---|---|---|---|
| 4208 N River View Ave | 1950 | $390,500 | 2026-10-27 |
| 4322 N River View Ave | 2101 | $880,000 | 2026-10-01 |
| 3012 W Leroy St | 2421 | $760,000 | 2026-09-04 |
| 2901 W Collins St 2 | 1755 | $625,000 | 2026-08-27 |

## Sold comps check (fast desk, 2026-12-17, H-0038, partial)
- Source: Hillsborough PAO parcel layer (MapServer layer 1, public ArcGIS query): SITE_ZIP 33607, S_DATE since 2025-12-14, living area 1,900–2,800 sq ft, price over $100k. Subject: 3021 W Heiter St, 2,310 sq ft, built 1978.
- The query hit the 60-record transfer limit (more matches exist), so the 60 most recent sales were read. They include many condominium units (e.g. 1905 N Oregon Ave, 2511 N Grady Ave, 1435–1443 W Chestnut St), which are not comparable to a 1978 single-family house. Median price per sq ft over those 60 is about $258 (IQR about $233–$273). This is not a single-family ARV and does not confirm the $752k ARV in the sheet.
- Next: filter to single-family use codes (the layer's use field, not yet checked), pull the full set, and re-run the max offer. Until then the lead stays NEGOTIATE (low confidence) and no offer is made on the $752k ARV.
