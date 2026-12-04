# Commercial probate-lead and deceased-owner data vendors (Trellis alternatives)

Research date: 2026-12-04. Mostly vendor marketing pages and one affiliate review site; anything not confirmed on a fetched page is marked UNVERIFIED or listed under Gaps. Budget limits meant several requested vendors (ListSource, DataTree, CoreLogic/Cotality, RealEstateAPI, REIPro, Propwire, Regrid, ProbatePro, LeadsWhere?) were not researched directly. They are listed as gaps, not as findings.

## Which vendors source from actual court probate filings vs obituaries/death records matched to property?

### Takeaway
Three vendors say on their own sites that they use court filings: ProbateData.com, The Warren Group and PropertyRadar. US Probate Leads and AllTheLeads also claim courthouse sourcing, but only through review sites or vague marketing. PropStream and DealMachine sell "pre-probate" data, which is a death record matched to the title owner, with no court case behind it. I found no documented probate or deceased flag for BatchData or ATTOM.

### Cited Findings
- ProbateData.com: "Courthouse-verified probate filings monitored daily across 130+ counties" (vendor marketing) — [ProbateData.com](https://www.probatedata.com/)
- The Warren Group sells three separate products. "Probate" is court case data with a case number. "Pre-Probate" covers decedents with no case number and no personal representative or attorney fields. "Divorce" is the third — [Warren Group probate leads](https://www.thewarrengroup.com/solutions/marketing-lists/probate-leads)
- PropertyRadar calls its probate data "court-sourced". A record appears when a petition is filed at the local probate court, and the decedent is then matched to owners and addresses. Cases it cannot match confidently are hidden — [PropertyRadar help: Using probate data](https://help.propertyradar.com/en/articles/13901487-using-probate-data)
- PropertyRadar claims it is "the only platform that pulls real probate filings directly from county courthouses" and that "many platforms that claim 'probate' actually show only deceased-owner flags". These are competitor claims and should be read as biased — [PropertyRadar help](https://help.propertyradar.com/en/articles/13901487-using-probate-data)
- PropStream's pre-probate data "matches the current name on a property title with the name and address of a death record". The page does not name the source of the death records — [PropStream: What is pre-probate](https://www.propstream.com/what-is-pre-probate)
- DealMachine flags pre-probate leads by watching death notices and estate records and matching them to parcel ownership. It describes this as "not a simple public records download" (vendor marketing) — [DealMachine Pre-Probate Lead Index 2026](https://dealmachine.com/blog/pre-probate-lead-index-2026)
- US Probate Leads: an affiliate review says it pulls "court data retrieved monthly". I could not reach the vendor's site (HTTP 503 on 2026-12-04) — [AgentAdvice review](https://www.agentadvice.com/best-probate-lead-sellers)
- AllTheLeads: the review says it sources from records filed at the county courthouse and sells both pre-probate and probate leads. The vendor's own homepage does not describe its method. Its PropertyPlus add-on uses "big data" relationships to find property owned by the decedent — [AgentAdvice](https://www.agentadvice.com/best-probate-lead-sellers); [AllTheLeads](https://www.alltheleads.com/)
- USLeadList: the review describes "pre-probate lists" (inheritance lists), which suggests inferred deceased-owner data rather than court cases — [AgentAdvice](https://www.agentadvice.com/best-probate-lead-sellers)
- BatchData: its Quick Lists flags (owner occupancy, equity, foreclosure, liens, vacancy and others) did not show a deceased or probate flag in the search snippets — [BatchData Quick Lists](https://batchdata.io/quick-lists)
- ATTOM: owner data comes from county public records plus proprietary algorithms. I found no probate or deceased-owner field in the public results. ATTOM acquired Estated — [ATTOM API docs](https://api.developer.attomdata.com/docs); [Estated](https://estated.com/)
- Apify actor `getascraper/probate-foreclosure-leads-scraper` scrapes official county and city portals (recorder or clerk sites, open-data portals). It covers only "a small, carefully checked list" of sources. Its examples are Orleans County, LA and Howard County, MD — [Apify actor](https://apify.com/getascraper/probate-foreclosure-leads-scraper.md)

### Inferences
- The pipeline needs the personal representative and attorney from an actual case. For that, Warren Group, ProbateData.com and PropertyRadar are the court-filing candidates. PropStream, DealMachine and USLeadList pre-probate data can show only that an owner probably died; whether a case has been opened is unknown.
- Pre-probate data could still help as an early signal or second source. It needs a court lookup before any letter goes out, because the person who can legally sign is unknown.

### Gaps
- I could not confirm court sourcing for US Probate Leads from the vendor itself (site down) or for AllTheLeads (homepage too vague).
- Not researched: ListSource, DataTree (First American), CoreLogic/Cotality, RealEstateAPI.com, REIPro, Realeflow (FAQ URL returned 404), Propwire, Regrid, ProbatePro and LeadsWhere?. Searches for "Probate Pro" and "LeadsWhere" returned no vendor pages.

## Exact coverage for the target counties; do they publish county lists?

### Takeaway
ProbateData.com publishes a county list, and it covers every target county except statewide Illinois and upstate New York beyond Dutchess and Erie. The Warren Group says it has a coverage table, but the table did not render, so its coverage is unverified. PropertyRadar's probate coverage is only partly published; Bexar County, TX is confirmed. DealMachine's pre-probate data covers NY, IL, OH and TX at the state level.

### Cited Findings
- ProbateData.com lists 168 counties across 28 states plus DC. Target-county coverage:
  - **Illinois:** Cook, DuPage and Lake only. Not statewide.
  - **Ohio:** Cuyahoga, Franklin, Hamilton, Geauga, Lake, Stark and Summit. All three target Ohio counties are covered.
  - **Texas:** Bexar, Dallas, Harris, Collin, Denton, Fort Bend, Galveston, Hays, Montgomery, Tarrant, Travis and Williamson. All three target Texas counties are covered.
  - **New York:** Dutchess, Erie, Kings, Nassau, New York, Queens and Richmond.

  Source: [ProbateData counties](https://www.probatedata.com/counties)
- ProbateData.com's FAQ says Prospect and Commercial plan downloads reach "every covered county nationwide". The page does not explain how that squares with the 2- and 3-county plan limits — [ProbateData counties](https://www.probatedata.com/counties)
- The Warren Group says its coverage table shows where it collects probate and divorce data and how often. The table was not in the fetched page. The company will research counties that aren't listed. Contact: datasolutions@thewarrengroup.com, 617.896.5356 — [Warren Group](https://www.thewarrengroup.com/solutions/marketing-lists/probate-leads)
- PropertyRadar's probate data is "limited to the states and counties where we currently receive probate court filings." It gives Bexar County, TX as an example: 202 probate records matched to property owners in January 2026 — [PropertyRadar help](https://help.propertyradar.com/en/articles/13901487-using-probate-data); [PropertyRadar probate LP](https://www.propertyradar.com/lp/probate-leads)
- DealMachine, using platform data pulled 2026-06-29, reports 322,373 pre-probate properties across 22 states: New York 106,471, Illinois 66,354, Ohio 56,125 and Texas 14,228 (vendor marketing) — [DealMachine](https://dealmachine.com/blog/pre-probate-lead-index-2026)
- PropStream cites "over 3.5 million" pre-probate data points and calls itself nationwide — [PropStream](https://www.propstream.com/what-is-pre-probate)
- AllTheLeads claims all 50 states, with a "Check Your County" lookup. No county list is published — [AllTheLeads](https://www.alltheleads.com/)
- US Probate Leads targets by city or zip and has a "weak county option", per the review — [AgentAdvice](https://www.agentadvice.com/best-probate-lead-sellers)
- BatchData property data covers 131M+ properties in 3,100+ counties. This is not probate-specific — [BatchData Quick Lists](https://batchdata.io/quick-lists)

### Inferences
- ProbateData.com is the only vendor found with published coverage of all six target Ohio and Texas counties, plus NYC, Nassau and Erie.
- No vendor found covers Illinois statewide. Downstate Illinois would still need another source (Trellis, direct court portals, or Warren Group if its table includes them).
- Pre-probate counts are highest in NY, IL and OH, which fits as an early-signal layer for those states.

### Gaps
- I could not see the Warren Group coverage table or PropertyRadar's full probate county list, which is at propertyradar.com/coverage but was not fetched.
- I did not confirm whether US Probate Leads or AllTheLeads cover the target counties.

## Freshness (days from filing to delivery); historical depth

### Takeaway
ProbateData.com says it monitors daily and delivers leads the next morning. Warren Group delivers weekly, on Wednesdays. PropertyRadar shows a record once a petition is filed but gives no lag. AllTheLeads and US Probate Leads deliver monthly. No vendor publishes a measured lag from filing to delivery.

### Cited Findings
- ProbateData.com monitors filings daily, delivers leads "the following morning" after setup and sends them on a schedule. Its comparison table lists AllTheLeads as monthly — [ProbateData.com](https://www.probatedata.com/)
- Warren Group updates and delivers weekly on Wednesdays, when there are new filings. One-time historical lists are available for counties it already covers — [Warren Group](https://www.thewarrengroup.com/solutions/marketing-lists/probate-leads)
- PropertyRadar shows records when the petition is filed, not when a document is recorded. It suggests filing-date filters such as "This Week" and "Last 30 Days" — [PropertyRadar help](https://help.propertyradar.com/en/articles/13901487-using-probate-data)
- AllTheLeads delivers new property leads "every month" — [AllTheLeads](https://www.alltheleads.com/)
- US Probate Leads uses court data "retrieved monthly". Bulk historical probate leads are available, per the review — [AgentAdvice](https://www.agentadvice.com/best-probate-lead-sellers)
- PropStream does not say how fast death records are added — [PropStream](https://www.propstream.com/what-is-pre-probate)

### Inferences
- For a daily pipeline that must wait 90 days after death, monthly feeds are workable but leave leads stale. Daily or weekly feeds (ProbateData, Warren, PropertyRadar) suit it better.

### Gaps
- No vendor states an actual filing-to-delivery lag in days or a historical depth in years.

## Fields included; personal representative mailing address and attorney?

### Takeaway
Warren Group lists the fullest probate field set, including personal representative and attorney information. PropertyRadar has the attorney of record and up to five relatives, but no personal representative field is listed. ProbateData.com advertises property and skip-trace fields and does not mention personal representative or attorney.

### Cited Findings
- Warren Group probate fields: geography, name of deceased, case number, property address, mailing address, property value, property characteristics, date of death, personal representative information and attorney information. Pre-Probate drops the case number, personal representative and attorney — [Warren Group](https://www.thewarrengroup.com/solutions/marketing-lists/probate-leads)
- PropertyRadar fields: case number, filing date, court, decedent name, attorney of record (when available), and relatives data covering up to five nearest relatives with names, addresses and contact info. No personal representative field is listed — [PropertyRadar help](https://help.propertyradar.com/en/articles/13901487-using-probate-data)
- ProbateData.com fields: AVM, beds, baths, square feet, lot, year built, current owner of record, whether the property was listed or sold since filing, skip tracing, DNC flags and 27+ filters including estate value. Decedent name, date of death, personal representative address, attorney and heirs are not mentioned on the homepage — [ProbateData.com](https://www.probatedata.com/)
- US Probate Leads includes attorney information and skip-traces its data, per the review. Executor fields are unconfirmed — [AgentAdvice](https://www.agentadvice.com/best-probate-lead-sellers)
- AllTheLeads: USPS-validated addresses, DNC registry checks and skip-traced phone numbers "when available" — [AllTheLeads](https://www.alltheleads.com/)
- PropStream: a deceased-owner indicator in Ownership Info, included in exports — [PropStream](https://www.propstream.com/what-is-pre-probate)
- Apify actor: decedentName, executorName, caseNumber, parcelApn, filingDate, propertyAddress and estimatedValueUsd, filled only where the source publishes them. "Many leads will lack an owner name or address" — [Apify actor](https://apify.com/getascraper/probate-foreclosure-leads-scraper.md)

### Inferences
- Warren Group is the only vendor whose published field list clearly matches what the pipeline needs: personal representative, attorney, date of death and property value.
- ProbateData.com would need a sample file to confirm whether it includes the personal representative and attorney.

### Gaps
- Whether the personal representative's *mailing address* (not just a name) is included is unconfirmed for every vendor. Warren says "personal representative information" without detail.
- Heirs fields: only PropertyRadar's relatives data comes close.

## Delivery method suitable for automated ingestion

### Takeaway
I found no vendor with a documented probate API, webhook or SFTP feed. Delivery is mostly CSV, email or CRM. PropertyRadar has an API feature page, but probate access through it is unconfirmed. The Apify actor can be run through Apify's own API, but it is scraping-based and covers few counties.

### Cited Findings
- ProbateData.com: CSV export, email delivery and CRM-compatible CSVs (Follow Up Boss, LionDesk and others). Custom CRM integration is on the Commercial tier only. No API is mentioned — [ProbateData.com](https://www.probatedata.com/)
- Warren Group: weekly subscription delivery, with orders placed through its online store. The format is not stated — [Warren Group](https://www.thewarrengroup.com/solutions/marketing-lists/probate-leads)
- PropertyRadar links to /features/api, but the probate pages do not say whether probate data is exposed through the API — [PropertyRadar LP](https://www.propertyradar.com/lp/probate-leads)
- AllTheLeads: leads go to its CRM dashboard (Lead Manager), with exports to dialers — [AllTheLeads](https://www.alltheleads.com/); [AgentAdvice](https://www.agentadvice.com/best-probate-lead-sellers)
- ATTOM: self-serve developer API registration at api.developer.attomdata.com. Probate fields are unconfirmed — [ATTOM API docs](https://api.developer.attomdata.com/docs)
- Apify actor: pay-per-event and run through the Apify platform — [Apify actor](https://apify.com/getascraper/probate-foreclosure-leads-scraper.md)

### Inferences
- Automated ingestion would probably mean parsing emailed CSVs or using CSV downloads (ProbateData, Warren), unless a vendor offers SFTP on request. Ask both vendors about SFTP or API.

### Gaps
- None of the vendors researched mentioned SFTP, webhooks or MCP.

## Published prices, minimums, trials

### Takeaway
Only ProbateData.com and Warren Group publish usable prices. ProbateData.com charges $147, $347 or $847 a month for 1, 2 or 3 counties. Warren Group gives an example of about $0.50 per record on an annual subscription. AllTheLeads and US Probate Leads quote prices on request.

### Cited Findings
- ProbateData.com monthly plans:
  - Deliver: $147 for 1 county
  - Prospect: $347 for 2 counties plus 100 extra downloads
  - Commercial: $847 for 3 counties plus 300 extra downloads

  No long-term contract; "cancel anytime". The trial offer is inconsistent on the page: a promo says "$1 Trial for 14 Days", while the plans list a 7-day trial — [ProbateData.com](https://www.probatedata.com/)
- Warren Group prices by estimated record volume per county. Its example is 150 probate records a month at $0.50 per record, or $900 a year on a 12-month subscription. Volume discounts and custom multi-market quotes are available — [Warren Group](https://www.thewarrengroup.com/solutions/marketing-lists/probate-leads)
- PropertyRadar: probate data is included with Solo, Team and Business plans but not legacy plans. Relatives unlocks come in fixed amounts per plan, with overage charges:

  | Plan | Unlocks included | Overage per unlock |
  |---|---|---|
  | Solo | 25 | $0.20 |
  | Team | 50 | $0.15 |
  | Business | 250 | $0.10 |

  There is a 5-day free trial. Plan prices were not captured — [PropertyRadar help](https://help.propertyradar.com/en/articles/13901487-using-probate-data); [PropertyRadar LP](https://www.propertyradar.com/lp/probate-leads)
- US Probate Leads: an undated third-party figure gives $150 a month for 25 leads, $200 for 50, $300 for 100, or a custom price for all leads in a county. UNVERIFIED and possibly stale — [search snippet citing a review site; see AgentAdvice](https://www.agentadvice.com/best-probate-lead-sellers)
- AllTheLeads: prices are quoted per county on request. Cancellation needs 30 days' notice — [AllTheLeads](https://www.alltheleads.com/); [AgentAdvice](https://www.agentadvice.com/best-probate-lead-sellers)
- PropStream: pre-probate has no extra cost on top of a subscription. 7-day free trial with 50 free leads. Plan price was not captured — [PropStream](https://www.propstream.com/what-is-pre-probate)
- DealMachine: "start at $119/mo" — [DealMachine](https://dealmachine.com/blog/pre-probate-lead-index-2026)
- Apify actor: from $0.66 per 1,000 records, pay-per-event, and runs with no results cost nothing — [Apify actor](https://apify.com/getascraper/probate-foreclosure-leads-scraper.md)
- Other vendors found (not researched further):
  - Tracerfy probate leads: $0.10 per delivered lead, no minimum — [Tracerfy](https://www.tracerfy.com/leads/probate/)
  - Vulcan7 early probate: $99 a month for 50 leads — [Vulcan7](https://vulcan7.com/early-probate-leads-real-estate)

### Inferences
- Covering the six target Ohio and Texas counties on ProbateData.com would take several plans; the Commercial plan covers 3 counties at $847 a month. Warren Group's per-record pricing could be cheaper if its coverage includes these counties.

### Gaps
- No prices captured for PropertyRadar plans, BatchData, ATTOM, ListSource, DataTree, CoreLogic, RealEstateAPI, REIPro, Realeflow or Propwire.

## Terms restricting direct mail/marketing; DNC/TCPA; FCRA

### Takeaway
I did not read any vendor's terms of service. The only compliance details found are DNC flags (ProbateData.com, AllTheLeads) and USLeadList's resale cap of three buyers per lead.

### Cited Findings
- ProbateData.com includes DNC flags. Its Terms of Use and Disclaimer are linked but were not read — [ProbateData.com](https://www.probatedata.com/)
- AllTheLeads runs DNC registry checks — [AllTheLeads](https://www.alltheleads.com/)
- USLeadList sells each lead at most three times — [AgentAdvice](https://www.agentadvice.com/best-probate-lead-sellers)
- AgentAdvice discloses affiliate commissions. The article was updated in January 2026, but its body still says "of 2024" — [AgentAdvice](https://www.agentadvice.com/best-probate-lead-sellers)

### Inferences
- Many buyers get the same lists (shared, non-exclusive leads). Expect competing letters to the same executor.
- This pipeline does not phone or text automatically, so TCPA risk is low. Phone fields from skip tracing should not trigger automated calls.

### Gaps
- No ToS, FCRA disclaimers or resale and use restrictions were reviewed for any vendor. These must be read before signing up.
- I found no Reddit, G2 or Capterra reviews within budget. One BiggerPockets thread on AllTheLeads exists but was not read ([BiggerPockets](https://biggerpockets.com/forums/898/topics/667357-all-the-leads-probate-leads-experiences)).
