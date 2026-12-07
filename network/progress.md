# Attorney sourcing progress (H-0006, H-0020)

- 2026-12-01 01:03 UTC fast desk: bar lookups for oh-franklin, tx-harris, tn-shelby, pa-philadelphia could not be read from this machine (OH: no usable search result; TX: 503; TN: 403; PA: results load by script). Nothing bypassed. Florida stays verified. No quote requests sent. Next: check each candidate on the state bar's lookup by hand or from a working session, record bar number and date in pipeline/attorney-candidates.csv.

- 2026-12-01 01:14 fast desk (H-0009 buyers, H-0008 sources): Florida Sunbiz entity search (search.sunbiz.org) returns 403 to automated requests from this box, so Hillsborough buyer entity checks are blocked; marked manual only for the fast desk. Recorded for the main run.

## Progress (attorney sourcing, H-0006)
- 2026-12-01 01:14 fast desk: Florida Bar lookups read for 8 of the counsel of record used in Hillsborough drafts (counsel addresses filled); no attorney quote was sent by the fast desk. OH/TX/TN/PA bar lookups still not readable from this machine; TX board site unreachable.

- 2026-12-04 scheduled run slice C (professional-network): sent three follow-up quote requests (Kelly, Martin, Montañez; no reply yet on the inbox check). Brewer (Florida Bar verified, 148652) has no public email found; no quote sent. Public listings place him at Gardner Brewer Hudson, Tampa; his firm's contact form needs a person to use it. OH/TX/TN/PA bar lookups still not readable from this machine.
- 2026-12-07 (fast desk): H-0017 done 14 of 19; 5 Ohio drafts still lack an office address (Reg. 0082855, 0071895, 0090589 x3: oh-franklin-648219/648255/648208/648257/648265). Ohio Supreme Court AttorneySearch is a JS app posting to Ajax.ashx with a CSRF token; a plain GetAttyInfo call returned an empty body, so next: try the SearchAttorney action (attyReg param) or have the owner look the 3 numbers up manually at supremecourt.ohio.gov/AttorneySearch.
