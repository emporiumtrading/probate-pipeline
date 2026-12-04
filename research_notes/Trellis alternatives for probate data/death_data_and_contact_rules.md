# Death and Obituary Data Sources, and the Legal and Terms-of-Use Limits on Contacting Heirs (US, late 2026)

Not legal advice. Every legal point here is something to confirm with a local attorney. Research date: 2026-12-04. About 16 searches and fetches were run, so coverage is broad but shallow. Items marked **[UNVERIFIED]** come from general knowledge or secondary sources and were not checked against a primary source in this session.

## Which obituary/death sources allow commercial use via API or licence, and at what price?

### Takeaway
The only death source found with a published price and a formal commercial licence is the SSA Death Master File, sold by NTIS. It costs about $2,930 a year for certification, $3,105 for the base file and $12,762 a year for weekly updates by HTTPS, but certification needs a "legitimate fraud prevention interest" or a business purpose grounded in law, regulation or fiduciary duty. Real-estate marketing probably does not qualify. No public, self-serve obituary API with commercial rights was found. Obituary feeds are partner-gated (funeral software vendors) or sold under quote-only data licences (Legacy.com, Berwyn Group). Scraping aggregators such as Echovita is legally contested. Property-data platforms (PropStream "Pre-Probate") are the practical, already-licensed route to "deceased owner" flags, with pricing set by each platform's subscription.

### Cited Findings
**SSA Death Master File via NTIS (LADMF)**
- Section 203 of the Bipartisan Budget Act of 2013 bars Commerce from releasing DMF records during the 3 years after a death unless the requester is certified. The rule is 15 CFR Part 1110, effective Nov 28, 2016. — [Federal Register PRA notice 2026-06019, scheduled 03/27/2026](https://public-inspection.federalregister.gov/2026-06019.pdf)
- To be certified, a person must show a "legitimate fraud prevention interest or legitimate business purpose pursuant to a law, governmental rule, regulation, or fiduciary duty." They also need an independent Accredited Conformity Assessment Body (ACAB) attestation of information-security safeguards, renewed every 3 years. Certification itself is renewed every year. — [FR 2026-06019](https://public-inspection.federalregister.gov/2026-06019.pdf); [NTIS LADMF page](https://www.ntis.gov/ladmf/ladmf.xhtml)
- NTIS price list:
  - Base file (5251L): $3,105, more than 90 million records.
  - Weekly updates: $12,762 a year by HTTPS (5465L), or $16,676 a year by sFTP (5465F).
  - Monthly updates: $4,645 a year by HTTPS, or $6,977 by sFTP.
  - Weekly updates are mandatory under the Use and Resale agreement.
  - Certification processing fee: $2,930 a year.
  - The order form is dated 10/2022 even though its filename says FY24, so the prices may be stale. — [NTIS LADMF Raw Data](https://www.ntis.gov/ladmf/LADMF_RawData.xhtml); [Order form](https://ntis.gov/ladmf/ladmf_assets/LADMF_Raw_Data_Order_Form_FY24.pdf); [NTIS pay page](https://ntis.gov/ladmf/pay.xhtml)
- A 2023 PRA estimate put the ACAB attestation form at $247 per form. That is NTIS's processing fee, not the auditor's own cost, which is likely much higher. — [search summary of FR notice 2023-24127](https://public-inspection.federalregister.gov/2023-24127.pdf)
- Since November 2011, SSA has left state-reported deaths out of the public DMF. About 25 million of its 126 million death records are excluded, so the NTIS file under-covers deaths. — [SSA, Requesting SSA's Death Information](https://www.ssa.gov/dataexchange/request_dmf.html)

**Obituary aggregators and feeds**
- Legacy.com says it collects obituaries "from all active funeral home web sites and most newspaper web sites." It sells data and services through a sales and order form, but no public price or API was found. — [sales.legacy.com](https://sales.legacy.com/?p=10157)
- Legacy.com bought Obitdata.com, which supplies market-share data to the funeral industry. Legacy also runs MarketIQ, a competitive-intelligence tool for funeral homes. Both are funeral-industry products, not marketing feeds. — [BuiltIn](https://builtin.com/articles/legacycom-acquires-obitdatacom-leading-provider-market-share-information-us-funeral-industry); [Legacy MarketIQ](https://www.legacy.com/legacypro/article/legacycom-launches-marketiq-the-first-competitive-intelligence-tool-built-exclusively-for-funeral)
- Families who submit obituaries through Legacy's partner newspapers grant Legacy a "royalty-free, perpetual, irrevocable, non-exclusive" licence. Legacy's own terms on scraping were not retrieved. — [Hugh Stephens blog, 2025](https://hughstephensblog.net/2025/04/20/obituaries-and-copyright-if-you-publish-an-obituary-in-the-globe-and-mail-or-many-other-papers-be-prepared-for-legacy-com-and-its-upsell-business-model/)
- Commentary describes Echovita as scraping obituaries, including from Legacy.com, without the families' consent. Third-party Echovita scrapers on Apify say they are "not affiliated with or endorsed by Echovita." — [Hugh Stephens blog](https://hughstephensblog.net/tag/afterlife/); [Apify Echovita scraper](https://apify.com/crawlerbros/echovita-scraper.md)
- Tribute Technology runs Tribute Archive. Its APIs are partner-gated and push obituary cases into its system rather than pulling a general feed out. Its terms page returned HTTP 403 to automated fetching. — [apis.io Tribute Technology](https://apis.io/apis/tributetech/tributetech-obituaries-api/); [tributearchive.com/terms-policy](https://www.tributearchive.com/terms-policy)
- funeralOne's Cases API needs a key issued by a funeralOne engineer under a partner arrangement. Passare's public API (2020) is only for website providers that Passare has given a key. — [apis.io funeralOne](https://apis.io/apis/funeralone/funeralone-cases-api/); [Passare](https://www.passare.com/passare-announces-new-public-api-for-web-providers/)
- Berwyn Group sells automated bulk obituary data as a data-export product. Price not found. — [Berwyn Group](https://berwyngroup.com/obituary-solutions/)
- Genealogy and obituary sites commonly ban commercial use and automated scraping, crawling or harvesting. — [Harvard Petrie-Flom](https://petrieflom.law.harvard.edu/2021/01/14/online-terms-of-use-for-genealogy-websites-whats-in-the-fine-print)

**Commercial death data and deceased flags**
- LexisNexis Risk sells deceased monitoring built from the SSA DMF, state records, obituaries, funeral homes and proprietary databases. Its sales sheet now redirects to the LexisNexis Risk home page, so details and price were not retrieved. — [LexisNexis deceased solutions sheet (search snippet)](https://risk.lexisnexis.com/-/media/files/product%20pages/brochure/lnrs-deceased-solutions-sales-sheet-2025-v2.pdf)
- PropStream's "Pre-Probate" filter "cross-references county death records with property owner records" and flags properties where an owner on title is identified as deceased. PropStream cites more than 3.5 million such properties nationwide. It does not name its death-data vendor. — [PropStream launch post](https://propstream.com/news/propstream-launch-new-data-filter-pre-probate); [PropStream quick list definitions](https://propstream.com/propstream-quick-list-definitions); [PropStream pre-probate page](https://www.propstream.com/what-is-pre-probate)
- PropertyRadar, a competitor, says deceased flags have "no court filing, no case number, no filing date, no attorney of record." This is a competitor's claim, not an independent audit. — [PropertyRadar](https://www.propertyradar.com/lp/probate-leads)
- ATTOM sells address-based match-and-append of assessor and recorder data. Whether it offers a deceased flag was not confirmed. AccurateAppend lists email, phone, demographic and hygiene appends, with no deceased flag found. — [ATTOM match & append](https://www.attomdata.com/match-append/); [AccurateAppend](https://accurateappend.com/?p=211)

### Inferences
- The LADMF is a poor fit for this company. Its eligibility test (fraud prevention, or a duty under law, regulation or fiduciary obligation) does not plainly cover buying houses. The 3-year bar means an uncertified buyer gets only deaths more than 3 years old, which is useless for finding fresh leads. Total first-year cost is roughly $18,000 or more before the auditor's fee.
- The licensed, low-friction path is a property-data platform the company may already use (PropStream, PropertyRadar, BatchData and similar). These vendors take on the death-data licensing. The company should still read the platform's own terms on marketing use and resale.
- Scraping Legacy, Echovita or Tribute Archive carries terms-of-service, copyright and possibly computer-access risk. Avoid it unless counsel approves.

### Gaps
- Legacy.com's current Terms of Use text on scraping and commercial use was not retrieved.
- No pricing was found for any of these: Legacy data licence, Berwyn, LexisNexis, TransUnion TLOxp, Experian deceased flags, Melissa deceased suppression, Dignity Memorial, FrontRunner, Tributes.com, or newspaper syndication. All appear to be quote-only. No source was found for Melissa, TLOxp, Experian, FrontRunner or Dignity Memorial feeds.
- State vital-records death indexes were not researched state by state. Many states restrict access to recent death records, but this is **[UNVERIFIED]**.

## How fresh is each (days after death)?

### Takeaway
Few published freshness figures were found. Structurally, the order is roughly: obituaries (days, published around the funeral), then property-data deceased flags (unknown, depends on the vendor), then the LADMF (weekly updates, but only for certified users; everyone else waits 3 years), then probate court filings (weeks to months).

### Cited Findings
- LADMF weekly updates exist, but deaths in the past 3 years go only to certified persons. — [FR 2026-06019](https://public-inspection.federalregister.gov/2026-06019.pdf); [NTIS Raw Data](https://www.ntis.gov/ladmf/LADMF_RawData.xhtml)
- PropStream describes pre-probate as the period between death and the official transfer of title. It positions the flag as earlier than probate filings, but publishes no lag in days. — [PropStream](https://www.propstream.com/what-is-pre-probate)

### Inferences
- Obituaries usually appear within days of death, before the funeral. This is general knowledge and **[UNVERIFIED]** as a measured lag.
- Even an early signal must be held back if the company's own rule is to wait 90 days after death before contact (`config.yaml`). Freshness therefore matters for queueing and research, not for how soon outreach can start.

### Gaps
- No vendor published median days from death to flag. Ask vendors for SLAs during trials.

## Which laws or terms would restrict contacting heirs or personal representatives using these data in IL, OH, TX, NY?

### Takeaway
No statute was found in IL, OH, TX or NY that specifically bars using probate records or obituaries to send a mailed purchase offer to heirs. The binding rules found are wholesaling-conduct statutes:
- **Ohio** ORC 5301.95, effective March 2, 2026: signed written disclosure before contract, and the seller may cancel if it is missing.
- **Texas** Occ. Code 1101.0045 and Prop. Code 5.086: written disclosure to the buyer and, since 2024, to the seller.
- **Illinois**: licence needed for more than one wholesale deal a year, per secondary sources.
- **New York**: cease-and-desist zones under RPL 442-h, where registered owners may not be solicited.

South Carolina is the clearest example found of a general ban on using government records for commercial solicitation. FCRA is mostly not triggered by marketing use, now that the CFPB's 2024 data-broker rule has been withdrawn, but vendor permissible-purpose clauses still bind.

### Cited Findings
**Ohio**
- SB 155 was signed Dec 1, 2025, and took effect March 2, 2026, as ORC 5301.95. It covers 1 to 4 unit residential property.
- A wholesaler must give the owner a signed disclosure before a binding contract. The disclosure must say the wholesaler does not represent the seller and may assign the contract for profit.
- Without the disclosure, the seller may cancel any time before closing without penalty, and deposits must be returned within 30 days.
- Violations are enforced under the Consumer Sales Practices Act. — [JD Supra](https://www.jdsupra.com/legalnews/new-ohio-law-targets-real-estate-9640322/); [ORC 5301.95 text](https://codes.ohio.gov/assets/laws/revised-code/authenticated/53/5301/5301.95/3-2-2026/5301.95-3-2-2026.pdf); [Ohio REALTORS](https://www.ohiorealtors.org/blog/2263/breaking-news-wholesaling-reform-becomes-law-in-ohio/)
- Separately, Ohio licence law treats marketing the property itself, rather than the wholesaler's equitable interest, as licensed activity. — [Hondros](https://www.hondros.com/resources/blog/wholesaling-real-estate-legal/)

**Texas**
- Occ. Code 1101.0045 and Prop. Code 5.086 (SB 2212, 2017) require written disclosure of the nature of the wholesaler's interest. Without it, the activity may count as unlicensed brokerage.
- SB 1577 (2023, effective Jan 1, 2024) added a written notice to the seller. — [TREC](https://www.trec.texas.gov/article/sale-equitable-interests-real-estate-clarified); [SB 1577 analysis](https://capitol.texas.gov/tlodocs/88R/analysis/html/SB01577S.htm); [Prop. Code 5.086](https://law.justia.com/codes/texas/2022/property-code/title-2/chapter-5/subchapter-d/section-5-086)

**Illinois**
- A 2019 amendment to the Real Estate License Act limits unlicensed people to one wholesale transaction a year. This comes from a secondary source; confirm against 225 ILCS 454. — [Hondros](https://www.hondros.com/resources/blog/wholesaling-real-estate-legal/); [REsimpli](https://resimpli.com/blog/do-you-need-a-license-to-wholesale-real-estate-in-illinois/)

**New York**
- Under RPL 442-h, once the Secretary of State sets up a cease-and-desist zone, no broker "or other person regularly engaged in the trade or business of buying and selling real estate" may solicit owners who have registered. The 2025 bill A5881 proposes adding more zones; whether it has passed is unknown. — [NY Senate RPL 442-H](https://www.nysenate.gov/legislation/laws/RPP/442-H); [NY DOS cease and desist zones](https://dos.ny.gov/cease-and-desist-zones); [NYC HPD](https://www.nyc.gov/site/hpd/services-and-information/cad-zone.page); [A5881](https://legislation.nysenate.gov/pdf/bills/2025/A5881)

**Other states (examples)**
- South Carolina, S.C. Code 30-2-50(A): no person "shall knowingly obtain or use personal information obtained from a state agency, a local government, or other political subdivision ... for commercial solicitation." Whether this reaches probate filings is unconfirmed. — [Canopy MLS summary](https://support.canopymls.com/kb/article/295-using-public-records-for-commercial-solicitation-in-south-carolina)
- Probate court records are generally public unless a statute or rule makes them confidential. — [RCFP Open Courts, probate](https://rcfp.org/open-court-sections/b-probate)

**FCRA and data brokers**
- On May 15, 2025, the CFPB withdrew its proposed Regulation V data-broker rule. That rule would have treated many data brokers as consumer reporting agencies. The Bureau said the rule was not aligned with its current FCRA interpretation. — [Federal Register 2025-08644](https://www.govinfo.gov/content/pkg/FR-2025-05-15/html/2025-08644.htm); [Orrick](https://infobytes.orrick.com/2025-05-16/cfpb-withdraws-its-proposed-rule-on-data-brokers/)

### Inferences
**FCRA [UNVERIFIED, confirm with counsel]**
- Death and court data used only to address a purchase offer is generally not a "consumer report," because it is not used to decide credit, insurance, employment or similar eligibility.
- But skip-trace tools such as TLOxp and LexisNexis Accurint are sold under GLBA/DPPA permissible-use certifications, and their contracts usually forbid marketing use. Using them to find heirs for solicitation may breach the contract even where it breaks no statute.

**Phone and text [UNVERIFIED]**
- TCPA rules restrict autodialed or prerecorded calls and texts to cell phones without prior express consent. The National DNC Registry applies to telemarketing calls, including real-estate purchase solicitations. The company never auto-calls or texts, which keeps it out of the main exposure, but any manual calling should still check DNC.

**Email [UNVERIFIED]**
- CAN-SPAM requires for commercial email: no deceptive headers or subject lines, identification as an ad, a valid physical postal address, a working opt-out honored within 10 business days, and responsibility for vendors who send on the company's behalf.

**US mail [UNVERIFIED]**
- No federal law bars mailing solicitations to estates.
- Mail that looks like a government notice or court document can raise federal deceptive-mailing issues (39 USC 3001(h) to (i)) and state UDAP issues. Letters should not imitate court notices.

**Waiting periods [UNVERIFIED]**
- No general state law was found requiring a waiting period after death before a real-estate solicitation.
- The well-known 30-day bans (for example, Florida Bar Rule 4-7.18 and Texas barratry rules) apply to lawyers soliciting accident or disaster victims, not to home buyers.
- The company's 90-day rule is a self-imposed policy and is not legally required in any state found.

**Court-data aggregators [UNVERIFIED]**
- Court-data aggregators such as Trellis and UniCourt typically license data for internal research and ban redistribution, bulk export and sometimes marketing. Probate lead vendors often add no-resale and no-sharing clauses.
- Read each contract; the actual terms were not retrieved here.

**Other wholesaling rules [UNVERIFIED]**
- Several states (for example, Pennsylvania, Oklahoma, South Carolina and Connecticut) also have wholesaling-disclosure or licensing statutes. The pipeline covers all 50 states, so a state-by-state check is needed.

### Gaps
- No primary source was found for IL, OH, TX or NY statutes barring use of court records for commercial solicitation. None was found, which is not proof that none exists. Ask local counsel:
  - Texas Gov't Code ch. 552, the commercial-purpose rules for public information.
  - Illinois FOIA 5 ILCS 140/3.1, the rules for commercial-purpose requests.
  - Any county clerk's online-records terms of use that ban commercial solicitation.
- The exact text of Illinois 225 ILCS 454 on wholesaling was not retrieved.
- Trellis, UniCourt and probate-lead-vendor terms were not retrieved.
- The FTC data-broker guidance was not fetched.

### Items for an attorney to confirm
1. Whether a real-estate buyer can qualify for LADMF certification at all.
2. Whether using skip-trace (GLBA/DPPA-gated) data to find heirs breaches vendor contracts or state law.
3. Whether IL, OH, TX or NY bar using court or clerk records for commercial solicitation, and whether county portal terms of use do.
4. Ohio 5301.95 disclosure form and timing; Texas 5.086 notice to seller and buyer; Illinois one-deal-per-year limit; New York zone registrant lists (check before every NY mailing).
5. The CAN-SPAM checklist for any email, and DNC and TCPA if any manual calling is ever added.
6. Mail design rules, so letters do not imitate court or government notices.
7. Whether the personal representative, rather than the heirs, is the only proper contact while probate is open, and any duty-to-estate concerns when contacting heirs directly.
