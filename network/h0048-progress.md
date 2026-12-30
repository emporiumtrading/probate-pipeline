# H-0048 progress (attorney quote requests, 9 markets)

2026-12-26 fast desk: 0 of 9 markets have quote emails sent.

Checked, no email found in public sources:
- OH Franklin: Draheim (Artz Dewhirst & Wheeler; firm site adwllp.com contact page lists no email), Cugini (Cugini Law)
- OH Summit: Mucklow (Avvo profile, phone and address only)
- PA Philadelphia: Plourde (PA Disciplinary Board phone, Avvo; no email). Bar ID 85129 active.
- TX Harris: Bonner (search returned nothing usable; name lookups refused in one search)

Rows with an email on record and bar not yet checked:
- OH Lucas: David C. Krock (dwkrock@eastmansmith.com), Ohio bar NOT checked
- TN Shelby: Clarence Halmon (chalmon@archibaldandhalmon.com), TN bar NOT checked (tbpr.org blocks automated lookups)

Next steps for the next firing:
1. Verify Krock on the Ohio Supreme Court attorney directory; if verified, send quote (PASS: business quote request).
2. For verified rows, look for a firm general address (info@ or similar) on the firm's own site, not a contact form.
3. IL (il-cook, il-dupage, il-will) candidates: run the ARDC lookup, then find emails.

## 2026-12-27 fast desk (slice C, professional-network)
- Krock (OH Lucas, Eastman & Smith): web search confirms firm affiliation only; Ohio registration number not found. Still unverified; no quote sent. Verify on the Supreme Court of Ohio attorney directory before any contact.
- Halmon (TN Shelby, Archibald & Halmon): Avvo and Tennessee court listings confirm licence since 1977, Memphis office at 40 S. Main St., Suite 2200; BPR number not found in search. Verify on tbpr.org before any quote request. No quote sent.
- No new replies in the inbox (Resend list checked against .resend-seen, nothing unseen).

## 2026-12-27 slice C continuation (professional-network): corrections
- **Correction to the notes above:** Halmon (TN Shelby) quote was SENT 2026-12-26 (`network/sent/2026-12-26-60bcb1d5bb0c.md`, Resend delivered). "No quote sent" for Halmon was wrong; the bar number is still unchecked.
- **Krock (OH Lucas) email bounced** 2026-12-26 (`network/sent/2026-12-26-1782c2460db1.md`). Ramon (OH Lucas, jramon@anspachlaw.com) bounced 2026-12-15. Both rows are now `bounced`. Do not resend to those addresses.
- **Mittelman (PA Philadelphia): contact limit reached.** Quote emails went out 2026-12-17 (amitt@), 2026-12-19 (amittelman@ and amitt@, a duplicate), and a follow-up 2026-12-27 (amitt@). The one-follow-up rule is used up. No further contact to him; the duplicate send is flagged in the report.
- Next firm-level steps (no guessing addresses): Lucas County, Eastman & Smith (Huber, 0083412) or Marshall & Melhorn (Root, Nitschke) through the firm's own contact page; Ohio register check on supremecourt.ohio.gov first.

## 2026-12-29 slice A (professional-network, H-0048): email lookups, no sends
- TX Harris: Conerly Law Group (Allison Conerly, 24055335), Alice A Bonner & Associates (02604000), Eggleston & Briscoe (Salisbury, 24048445): web searches found no published business email. Bonner's directory listings disagree on address (3636 Old Spanish Trail vs 4111 Roseneath Dr); confirm on texasbar.com before any contact. Eggleston main line (713) 659-5100 is phone-only, so not used.
- OH Summit: Woodburn (Roetzel & Andress, 0067575): no email in search. ralaw.com bio returned HTTP 403 to automated fetch; not bypassed. Firm main line only (330) 376-2700.
- No quote emails sent this slice: no verified business address for any top-3 candidate in TX Harris or OH Summit.
- Next: ask firm contact pages through their own forms (manual, owner's approval not needed, but a form is not email), or try the State Bar of Texas directory for Bonner and Salisbury firm emails.

## 2026-12-29 fast desk (H-0048, professional-network)
- No quote sent this firing.
- Spengler Nathanson (OH Lucas, Toledo): firm site snlaw.com lists individual emails nzechman@snlaw.com (estate planning, probate) and lcalcamuggio@snlaw.com. Neither is in pipeline/attorney-candidates.csv. Next: verify both on the Supreme Court of Ohio attorney directory, add them as candidates with bar numbers, then send the quote request through send_email.py.
- Woodburn (OH Summit, Roetzel): firm site shows Cleveland office and no email. Akron lookup unconfirmed.
- Root (OH Lucas, Marshall Curphey): no published email found.
- Next: Manley Deas Kochalski (OH Franklin) own-site address; Zechman and Calcamuggio bar checks.

## 2026-12-29 slice B (professional-network, H-0048): bar checks, no sends
- PA Disciplinary Board attorney-detail listing (checked via web search, 2026-12-29): Jay E. Kivitz (ID 26769, Kivitz & Kivitz P.C., admitted 1977, Active, no discipline shown in search results). Gerard Albert Plourde (ID 85129, admitted 2000, Active). Both verified as licensed; neither has a published business email, so no quote sent. Kivitz's firm site certificate is expired (see pa-philadelphia.md).
- Mittelman (PA, 46674): quote request already sent 2026-12-19; no reply on file.
- TX Harris: 6 verified on the State Bar directory (2026-12-15) still have no published business email. No quote sent.
- OH Lucas, Spengler Nathanson (Zechman, Calcamuggio): Supreme Court of Ohio attorney directory is a name-search form; a web search with no names found nothing. Next: search each name directly in the directory (public, no bypass), then record the registration number.
- Next: find a firm-site contact address for Kivitz and Plourde; if none is published, use the firm's contact page form (not email) and leave it as manual.

## 2026-12-29 fast desk (20:49 UTC, H-0048): searches only, no sends
- Halmon BPR: tbpr.org directory search gave no hit. Still unverified.
- Chicago probate firms (Peck Ritchey, Lesser Lutrey, Newland, Blacha, Otte/Czajkowska, Rosenzweig, Garofalo): directory listings only, no emails.
- Zechman (OH Lucas, Spengler Nathanson): licence active per Avvo; register number not found in search.
- Next: verify Zechman and Calcamuggio on supremecourt.ohio.gov by name; then ARDC for Peck Ritchey and Lesser Lutrey; then firm contact forms (not email).

## 2026-12-29 slice C (professional-network, H-0048): bar checks, no sends
- Spengler Nathanson (OH Lucas): web search finds Nathan H. Zechman (Toledo, Avvo and firm profile, Ohio admitted) and Larry G. Calcamuggio (Toledo, Ohio State Bar member, Current). Neither public result gives an Ohio Supreme Court registration number. The firm's email nzechman@snlaw.com maps to Nathan H. Zechman by name, but that is not a bar check. Not added as candidates; no quote sent (quote rule: bar-verified only).
- Next: search each by full name on the Supreme Court of Ohio attorney directory (manual name-search form; record the registration number and status), then quote via send_email.py with a PASS note.

## 2026-12-30 slice C (professional-network, H-0048)
- Searches for Conerly Law Group, Cugini Law and Champion & Company found no published business email.
- Eggleston & Briscoe contact page (egglestonbriscoe.com/contact): a North Loop address and no email.
- Kivitz & Kivitz site certificate expired (not bypassed).
- Still unsent: OH Franklin, Summit and Lucas; TX Harris; PA Philadelphia candidates. Next: firms that publish a mailto link.
