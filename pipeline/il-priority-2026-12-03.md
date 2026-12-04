# Illinois first (owner priority, 2026-12-03)

The owner wants leads from Illinois (Chicago and the collar counties) ahead of the other expansion markets. The whole state, not only Chicago: the 18 largest Illinois counties are at the top of `expansion_queue` in config.yaml (Cook, DuPage, Will, Lake, Kane, McHenry, Winnebago/Rockford, Madison, St. Clair, Champaign, Sangamon/Springfield, Peoria, McLean/Bloomington, Rock Island, Kendall, Tazewell, Kankakee, Macon/Decatur).

## Legal Advisor: Illinois rules first
- **Wholesaling licence.** The Real Estate License Act (225 ILCS 454) was amended by P.A. 100-0831 (effective 2019). Under it, a "pattern of business" of buying and selling contracts or options to buy real estate needs a licence; more than one such deal in 12 months counts as a pattern. Confirm this from the statute text. Record what is allowed without a licence: one deal a year, a double close that takes title, or partnering with an Illinois broker.
- Then the probate rules: independent administration, court approval of sales, the claims period. Then disclosures, seller cancellation rights and tax sales.
- Record everything in `legal/IL.md` and with `python3 scripts/state_rules.py set IL ...`. Illinois stays research only until this is done. If a licence is needed, Illinois is treated like PA, IA, SC and UT: closed until there is a licence or a licensed partner.

## Source Mapper: what was checked from the cloud on 2026-12-03
- **Cook County Clerk of the Circuit Court case search** (casesearch.cookcountyclerkofcourt.org, including the probate docket search) refuses automated requests ("Request Rejected"). Manual use only; do not bypass the block.
- **publicnoticeillinois.com** has an Estate Claims category, but its robots.txt disallows ClaudeBot and anthropic-ai. Do NOT use it.
- **Cook County open data** (datacatalog.cookcountyil.gov, Socrata API) works for parcels, owners and mailing addresses. Example dataset: 3723-97qp.
- **Judici** (judici.com, the case search many downstate Illinois circuit clerks use): robots.txt disallows `/cases/` and `/courts/cases/` for all robots, so no automated case search. It sells a subscriber service; get its price and terms for the owner.
- **To do:** test each collar county's circuit-clerk probate search and its parcel data. Record every result in `pipeline/coverage.csv` and `pipeline/sources-log.md`, and never bypass a block.
- **Where no automated probate source exists:** list the official alternatives (the clerk's bulk-data or subscription service, daily probate call lists) with prices, so the owner can decide.

## Progress (2026-12-03, fast desk)
- H-0024 partly done: legal/IL.md written with the licence question (1.1-1.7). Statute text not read directly (ilga.gov certificate error in the fetch tool); "two or more occasions" from IDFPR summary via search. Still to do: probate rules (section 2) and other items (section 3). Next: complete sections 2-3 from the statute and Illinois probate act.

## Progress (2026-12-04, fast desk)
- H-0024: statute fetch for 1-10 and 28-8 failed again (certificate error). Legal file unchanged except a 2026-12-04 note. Still open.
- H-0025/H-0026 collar counties, robots.txt from the cloud: Kane (no disallow), DuPage (no disallow; redirects to dupageco.org), Lake (general disallows on search pages only; Baidu and Yandex blocked), Will (no robots file; returns 202). Cook clerk: 44 disallow lines (its case search refuses automated requests). Not yet tested with a probate search; next run.
- H-0029: Cook Trellis name review done (see pipeline/candidates/il-cook-2026-12-04-review.md): 24 of 48 cases have an owner-name parcel match. Values, date of death and heirs still needed.

## Progress (2026-12-04, fast desk, second firing)
- H-0024: statute text still not readable. ilga.gov (both hosts) fails the certificate check; law.justia.com returns 403. Search did not return 225 ILCS 454/1-10. Recorded in legal/IL.md section 6. Next: an attorney's written confirmation, or another official copy that this cloud can reach.
- H-0025/H-0026: no new probate tests this firing; the robots.txt results above still stand. Next: test Kane and DuPage clerk probate search pages (read-only, public, no login or CAPTCHA), and record each in pipeline/coverage.csv and sources-log.md.
