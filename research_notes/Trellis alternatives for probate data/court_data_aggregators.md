# US court-data aggregators as Trellis alternatives for newly filed probate cases

Research date: 2026-12-04. Method: web search plus page fetches, capped at about 15 tool calls. Some vendor sites blocked automated fetches: unicourt.com/coverage returned HTTP 405 and clio.com/work/docket/coverage/state returned 403. For those vendors the notes rely on search snippets and third-party listings, and say so. **No vendor page I could read confirms probate dockets specifically in Cuyahoga, Hamilton or Franklin (OH), Harris, Dallas or Bexar (TX), or the NY Surrogate's Courts.** Treat every coverage claim below as unverified for those counties until the vendor's coverage explorer, or a sales rep, confirms it in writing.

## Q1: Which aggregators include state probate (decedent estate) dockets, and where?

### Takeaway
The big legal-docket aggregators (UniCourt, Docket Alarm, CourtLink, Bloomberg Law, Trellis) all claim broad state coverage, and Docket Alarm and CourtLink say outright that they reach some probate courts. None publishes a per-county probate list I could verify for OH, TX or NY. Federal-only tools are no help at all: CourtAPI/courtapi-mcp, CourtListener/RECAP, PacerPro and Docketbird. The products built for this exact use case are the niche probate-lead vendors (ProbateFeed, Keystone Court Data, ProbateData, US Probate Leads and others), not the legal-research aggregators.

### Cited Findings
**Trellis (baseline for comparison)**
- Trellis claims 45 jurisdictions, 3,335 courts and 2,481 counties. Its coverage table marks civil, family and probate per state, "not every state has every type", and it gives no per-county probate detail. The MCP page's county count (2,671) does not match the coverage page's — [Vaquill on Trellis API](https://www.vaquill.ai/blog/trellis-api-state-court-data-what-it-offers)

**UniCourt (Enterprise API)**
- Coverage figures conflict: a third-party directory says "over 4,000 state and federal courts across more than 40 states"; LawNext reported 1,200–1,300 courts in 13 states in 2023 — [LawNext 2023](https://lawnext.com/2023/04/with-new-enterprise-api-unicourt-takes-an-api-first-approach-to-providing-legal-data-as-a-service.html); [UniCourt state expansion press release, 2023](https://www.businesswire.com/news/home/20231025343218/en/UniCourt-Expands-Its-State-Court-Docket-Coverage)
- UniCourt says its APIs connect to "140+ million federal (PACER) and state court records" — [Vaquill, court records vs court data API](https://www.vaquill.ai/blog/court-records-api-vs-court-data-api)
- No source I found states whether probate is a covered case type. The UniCourt coverage page blocked the fetch (HTTP 405). UNVERIFIED.

**Docket Alarm (vLex / Fastcase, now part of Clio)**
- Its coverage guide says state coverage "often includes specific venues for probate, real estate, and chancery courts" (example: Delaware Chancery). It names no IL, OH, TX or NY probate venue — [vLex Docket Alarm coverage guide](https://support.vlex.com/docket-alarm/docket-alarm-home/getting-started/system-coverage-guide)
- A 2020 blog post announced Massachusetts Probate and Family Court coverage — [Docket Alarm blog July 2020](https://www.docketalarm.com/blog/2020/07/more-courts-more-api-coverage-in-docket.html)
- State coverage claims differ: "45+ states" on the coverage page, "43+" elsewhere. The per-court map did not render in the fetch — [Docket Alarm coverage](https://www.docketalarm.com/coverage)
- A quarterly PDF coverage snapshot exists — [Docket Alarm Courts Coverage PDF](https://py2.docketalarm.com/site_media/Docket%20Alarm%20Courts%20Coverage.pdf) (not read)

**LexisNexis CourtLink**
- Claims "322M+ federal and state court dockets and documents" with 100k dockets added a week. A product sheet says it covers "federal and circuit courts, to probate and small claims courts" — [LexisNexis CourtLink](https://www.lexisnexis.com/en-us/products/courtlink.page); [CourtLink overview PDF](https://www.lexisnexis.com/pdf/Courtlink/courtlink-overview.pdf)
- No state-by-state probate list was found.

**Bloomberg Law Dockets**
- Added over 320 state courts in 2023. A 2025 update extended collection to courts in GA, NC, **OH**, OR, **TX** and VT. The court types (probate or not) are not stated — [Bloomberg Law dockets features](https://pro.bloomberglaw.com/?p=34163); [Latest enhancements](https://pro.bloomberglaw.com/?p=29038)
- Claims over 200 million federal and state dockets — [Vaquill, court records vs court data API](https://www.vaquill.ai/blog/court-records-api-vs-court-data-api)

**Clio Docket (state coverage page)**
- The page exists at clio.com/work/docket/coverage/state but returned 403 to automated fetch. Coverage is UNVERIFIED — [Clio Docket state coverage](https://www.clio.com/work/docket/coverage/state/)

**Judyrecords**
- Full-Text API covers "over 750M cases"; Structured Objects API covers "over 725M cases and 1.4B parties". The API page says nothing about probate — [judyrecords API](https://www.judyrecords.com/api)

**CourtListener / RECAP (Free Law Project)**
- Federal-focused, with case law from 2,000+ courts. State trial dockets (probate) are thin to absent — [Free Law Project, API in memberships, May 2026](https://free.law/2026/05/07/api-included-in-memberships/); [Vaquill](https://www.vaquill.ai/blog/court-records-api-vs-court-data-api)

**CourtAPI (courtio/courtapi-mcp)**
- Covers federal courts only, via PACER: "state courts are not supported" — [Glama listing](https://glama.ai/mcp/servers/courtio/courtapi-mcp); [npm @courtio/courtapi-mcp](https://socket.dev/npm/package/@courtio/courtapi-mcp)

**Midpage**
- An opinions/case-law product ("16M+ US opinions" with a citator), not trial dockets. Not suited to new probate filings — [Vaquill best legal data APIs](https://www.vaquill.ai/blog/best-legal-data-apis-developers)

**Probate-lead specialists (not legal aggregators, but built for this use case)**
- **ProbateFeed** reads county dockets nightly. The only live county is Hillsborough, FL; Tarrant County, TX is "coming soon"; other counties are added by member vote. None of the target counties is covered — [ProbateFeed](https://probatefeed.com/)
- **Keystone Court Data** pulls probate filings "directly from the county probate court the day the petition is filed" and sells one subscriber per county — [Keystone probate leads](https://keystonecourtdata.com/probate-leads)
- **ProbateData** claims 80+ counties in 15+ states plus DC (another page says 130+ counties) with a daily direct court feed. A third-party listing says weekly. This is self-published and the claims conflict — [ProbateData comparison blog](https://www.probatedata.com/blog/which-providers-offer-county-level-probate-leads-in-the-us-2026)
- The same self-published comparison lists AllTheLeads (50 states, daily or monthly per county: inconsistent), USLeadList (85%+ of counties, weekly, pay per lead), PropStream (weekly probate, 1–2 week lag), US Probate Leads (claims every county) and LeadFuzion (1,600+ counties, daily claimed). None of them mentions an API — [ProbateData comparison blog](https://www.probatedata.com/blog/which-providers-offer-county-level-probate-leads-in-the-us-2026)
- **June Labs** markets "daily leads from court and county records" — [June Labs](https://junelabs.dev/) (page not read; UNVERIFIED)
- Apify actors: a Hillsborough FL probate actor (from $3.00 per 1,000 cases), a county-recorder documents index that includes affidavits of heirship, a Harris County court records scraper, and generic probate/foreclosure scrapers — [Apify FL probate](https://apify.com/finaldynamics/florida-probate-leads/api/javascript); [Apify county recorded docs](https://apify.com/regdata/us-county-recorded-documents); [Apify Harris County scraper](https://apify.com/maximedupre/harris-county-court-records-scraper)

**Direct county source (relevant to the Ohio gap)**
- The Cuyahoga County Probate Court runs its own e-filing system and a public "web docket" showing accepted estate documents — [Cuyahoga Probate e-filings](https://probate.cuyahogacounty.gov/efilings.aspx); [EST filing guide](https://probate.cuyahogacounty.gov/pdf/est/guides/ESTFilingGuide.pdf)

### Inferences
- Trellis returned nothing for Cuyahoga, Hamilton and Harris, and no aggregator verifiably covers those probate courts. Ohio probate courts are separate county courts, and Texas probate runs through statutory probate courts and county clerks. The most reliable path is probably the county's own public docket: Cuyahoga's web docket, the Harris County Clerk's probate search, and NYSCEF/eSurrogate for NY Surrogate's Courts. That means scraping or polling within each site's terms, or using a per-county lead vendor (Keystone, or ProbateData if it covers the county).
- CourtLink and Docket Alarm are the aggregators most likely to hold some probate venues, since each says so explicitly. Both are law-firm priced and built around alerts, not bulk lead feeds.
- Bloomberg's 2025 expansion into Ohio and Texas courts may or may not include probate. Ask before buying.

### Gaps
- Westlaw dockets, PacerPro, Gavelytics/Pre/Dicta, Courtbase, CourtDrive, InfoTrack and Docketbird: no searches in budget, so nothing is verified. Background knowledge (UNVERIFIED): PacerPro and Docketbird are federal/PACER-focused, and Gavelytics (state trial-court analytics, mainly CA, TX, NY, IL, FL) was reportedly acquired by Pre/Dicta. Confirm before relying on any of this.
- I found no vendor page confirming coverage of the NY Surrogate's Courts.
- I did not read the Docket Alarm quarterly coverage PDF or the Clio state coverage page (blocked). Those are the next documents to check for probate venues.

## Q2: Can you search or stream new filings by county, case type and filing date (alerts, webhooks, bulk)?

### Takeaway
All the major aggregators offer new-case alerts, and several offer API or webhook delivery. None documents a "probate case type in county X filed since date Y" feed for the target counties. The lead specialists do deliver daily new-filing lists by county, but in very few counties.

### Cited Findings
- Trellis: the API can create and delete alerts, and webhooks fire on alert events. Results are paginated with next-page tokens. Requestable documents are capped monthly in LA and Cook counties — [Vaquill on Trellis API](https://www.vaquill.ai/blog/trellis-api-state-court-data-what-it-offers)
- UniCourt: webhooks are included and not billed. Billable calls are Search, Case, Download Document, Order Document Confirm and Update Cases — [AI Legal Index, UniCourt pricing](https://ailegalindex.com/vendors/unicourt/pricing) (third party)
- Docket Alarm: pay-as-you-go plan "$3/day new case alerts"; flat-fee plan has "unlimited alerts & docket tracking". The REST API is unified across courts — [Docket Alarm coverage/pricing](https://www.docketalarm.com/coverage); [Docket Alarm API v1](https://www.docketalarm.com/api/v1/). There is also an open-source tool that "uses the Docket Alarm API to pull state court cases in bulk" — [PyPI docket-alarm-api-bulk-download](https://pypi.org/project/docket-alarm-api-bulk-download)
- CourtLink alerts watch "newly filed cases involving parties, judges, attorneys, firms and subject matter" — [LexisNexis CourtLink](https://www.lexisnexis.com/en-us/products/courtlink.page)
- The Bloomberg Law Enterprise Dockets API delivers docket alerts as JSON to a secure FTP site at regular intervals — [Bloomberg Enterprise Dockets API](https://pro.bloomberglaw.com/products/court-dockets-search/enterprise-dockets-api-solution/); [Dockets API fact sheet (Oct 2026)](https://assets.bbhub.io/bna/sites/18/2026/10/Bloomberg-Law-Dockets-API-Fact-Sheet.pdf) (fact sheet not read)
- CourtListener lets users create search and case alerts through the API; it also has webhooks and bulk data, but its coverage is federal — [Free Law Project](https://free.law/2026/05/07/api-included-in-memberships/); [CourtListener APIs](https://courtlistener.com/help/api/)
- ProbateFeed: nightly 4 a.m. docket read, delivery by 7 a.m., "within 24 hours of appearing on the docket"; CRM webhook on the 3-county plan — [ProbateFeed](https://probatefeed.com/)
- Keystone argues that aggregators licensing upstream data "typically refresh on a weekly or monthly cycle" (a vendor's self-interested claim) — [Keystone](https://keystonecourtdata.com/probate-leads)

### Inferences
- For a daily server-side feed, Docket Alarm (REST plus alerts) and UniCourt (REST plus webhooks) suit automation best among the aggregators. That only matters if the county's probate court is actually in their coverage.

### Gaps
- I found no documentation of filtering by case type equal to probate/estate in UniCourt's or Docket Alarm's search parameters.

## Q3: Fields returned (decedent, petitioner/executor, attorney, property, case number, filing date)

### Takeaway
The legal aggregators return standard docket metadata: case number, case title, filing date, parties and roles, attorneys, docket entries, and sometimes documents. Only the lead vendors add property matching and contact data for the personal representative.

### Cited Findings
- Docket Alarm returns docket metadata plus the associated PDF filings — [Vaquill](https://www.vaquill.ai/blog/court-records-api-vs-court-data-api)
- Judyrecords' structured API exposes cases and parties (1.4B parties) — [judyrecords API](https://www.judyrecords.com/api)
- Trellis tools cover case search, case details, complaints, documents, parties and judges — [Vaquill on Trellis](https://www.vaquill.ai/blog/trellis-api-state-court-data-what-it-offers)
- The ProbateFeed sample record includes the PR's name and mailing address, matched property address and owner of record, assessed value, homestead status, mortgage estimate, motivation signals and attorney of record. Higher plans add a PR phone trace — [ProbateFeed](https://probatefeed.com/)

### Inferences
- In probate dockets the case title usually carries the decedent's name ("Estate of X"), and the petitioner shows up as a party. Property mentions require the documents (petition/inventory), which aggregators charge for, or a separate property-record match.

### Gaps
- I found no field-level schema for probate cases from UniCourt, Docket Alarm, CourtLink or Bloomberg.

## Q4: Access method, authentication, server-side and automation restrictions

### Takeaway
UniCourt, Docket Alarm, Judyrecords and Bloomberg offer REST APIs or feeds sold under sales contracts. Trellis and ProbateFeed offer MCP, as does CourtAPI (federal only). Judyrecords allows programmatic access only through its API.

### Cited Findings
- UniCourt: API access is Enterprise-only; the self-serve plans exclude the API — [AI Legal Index](https://ailegalindex.com/vendors/unicourt/pricing)
- Docket Alarm: the API is not included in the flat-fee membership; bulk API rates are negotiated — [Docket Alarm pricing](https://www.docketalarm.com/pricing)
- Trellis: token-based API; the MCP uses OAuth 2.0 and is read-only; there is no self-serve key page or public sandbox — [Vaquill on Trellis](https://www.vaquill.ai/blog/trellis-api-state-court-data-what-it-offers)
- Judyrecords: "Programmatic access to judyrecords is permitted exclusively through the judyrecords API" — [judyrecords terms](https://www.judyrecords.com/terms)
- CourtAPI MCP needs COURTAPI_APP_ID and COURTAPI_APP_KEY set as environment variables — [npm @courtio/courtapi-mcp](https://socket.dev/npm/package/@courtio/courtapi-mcp)
- ProbateFeed is itself an MCP server; developer details are at offmarketapi.com — [ProbateFeed](https://probatefeed.com/)
- Midpage offers API, MCP and an SQL replica, scoped per customer (opinions only) — [Vaquill best APIs](https://www.vaquill.ai/blog/best-legal-data-apis-developers)

### Gaps
- Server-side or automation limits in the UniCourt, Docket Alarm, CourtLink and Bloomberg contracts are not public.

## Q5: Pricing and minimums

### Takeaway
The legal aggregators are sales-led and mostly unpublished: UniCourt's API reportedly starts around $2,250/month (third-party figure), and Docket Alarm's API is a separate negotiated purchase. Lead specialists cost $49–$449 per county per month.

### Cited Findings
- UniCourt self-serve plans: Personal $49, Professional $149, Premium $299 a month, all without the API. Enterprise is custom — [AI Legal Index](https://ailegalindex.com/vendors/unicourt/pricing). Review sites list "starting $2,250 per month" (unverified, and the aggregators disagree) — [GetApp](https://www.getapp.com/legal-law-software/a/unicourt/); [Capterra](https://www.capterra.com/p/232162/UniCourt/)
- Docket Alarm: pay-as-you-go $39.99/month plus per-use fees; new-case alerts $3/day; third-party listings cite $99/month per feature; the API is separate and bulk rates are negotiated — [Docket Alarm pricing](https://www.docketalarm.com/pricing); [Software Advice](https://www.softwareadvice.com/legal/docket-alarm-profile/)
- Trellis: no published API price; API billing is monthly and separate from website plans; trials go through Sales — [Vaquill on Trellis](https://www.vaquill.ai/blog/trellis-api-state-court-data-what-it-offers)
- CourtListener: tiered memberships with higher rate limits; the new-user default is below the old 5,000 requests/hour — [Free Law Project](https://free.law/2026/05/07/api-included-in-memberships/)
- Judyrecords: pricing not published (api@judyrecords.com) — [judyrecords API](https://www.judyrecords.com/api)
- ProbateFeed: $49/month for 1 county, $99 for 3 counties, $199 for API/MCP (all counties), founding cohort of 25 seats, 7-day trial — [ProbateFeed](https://probatefeed.com/)
- Keystone Court Data: $99–$449 per county per month, exclusive per county — [Keystone](https://keystonecourtdata.com/probate-leads)

### Gaps
- No published pricing for CourtLink, Bloomberg's Dockets API, Westlaw dockets or Clio Docket.

## Q6: Terms of use on marketing/solicitation and FCRA

### Takeaway
Only Judyrecords' terms were readable. They disclaim consumer-reporting-agency status and bar using its data for eligibility decisions, but say nothing about marketing or solicitation. The other vendors' terms were not checked.

### Cited Findings
- Judyrecords: "judyrecords is not a 'consumer reporting agency' and does not provide 'consumer reports'"; data may not be used in consumer reports or for credit, insurance, employment or housing eligibility; its use must comply with applicable laws; marketing is not addressed — [judyrecords terms](https://www.judyrecords.com/terms)

### Inferences
- Marketing to estate representatives is not an FCRA "permissible purpose" question unless the data feeds an eligibility decision. Some state laws and court rules restrict commercial solicitation using court records. That is for the Compliance Officer and a local attorney; nothing here is legal advice.

### Gaps
- I did not review the terms of UniCourt, Docket Alarm/vLex, CourtLink, Bloomberg, Trellis or ProbateFeed for solicitation clauses. Their enterprise agreements typically restrict redistribution and resale (UNVERIFIED, general knowledge).
