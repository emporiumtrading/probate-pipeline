2026-12-01: H-0017 progress (fast desk): 0 of 2 addresses found, blocked: Ohio Attorney Search (supremecourt.ohio.gov/attorneysearch) is a JavaScript search form with no plain-page results; Florida Bar directory not yet tried. Next: try the court filing address or the firm website, then Florida Bar; else Exceptions Desk.
2026-12-03: H-0017 progress (fast desk 2026-12-03): web search for the attorney by bar number found no office address (Ohio directory is a form; third-party listings do not match the bar number). Still a placeholder; needs the court filing address or manual directory lookup (H-0023 with the Exceptions Desk).
2026-12-04: H-0023 progress (slice A): Ohio reg 0090589 = Kacie D. Waugh, Esq. Avvo lists Clark & Waugh, LLP, 3083 Columbus St, Grove City OH 43123 (avvo.com/attorneys/43123-oh-kacie-waugh-4561718). Not used yet: the Avvo page does not show the bar number, so identity is unconfirmed. Confirm the reg number on the Supreme Court of Ohio attorney search by hand before filling the address.

## Office-address lookup 2026-12-08
Not confirmed; no verified office address yet. Details: workcache/contact-finder/2026-12-08-office-lookup.md. Draft keeps its placeholder; nothing sent.

## Recipient mailing address (2026-12-13, owner's setup session)
Ohio Atty Reg. 0090589: Waugh Law, LLC, 3083 Columbus Street, Grove City, OH 43123. Source: Supreme Court of Ohio Attorney Directory (supremecourt.ohio.gov/attorneysearch), looked up 2026-12-13: status Active, address valid.
For scripts/send_letter.py: --to-company "Waugh Law, LLC" --to-line1 "3083 Columbus Street" --to-city "Grove City" --to-state OH --to-zip 43123

2026-12-14 fast desk (H-0042): NOT MAILED. Lob returns deliverable_missing_unit for 3083 Columbus Street, Grove City OH 43123 (other occupant at the same street address). No suite found in the Grove City Chamber, Avvo or Justia listings (web search 2026-12-14). Next: the firm's own site or the Ohio Attorney Directory for a suite, then rerun send_letter.py --check. Ohio letter 1 for the other estates was mailed 2026-12-14.

2026-12-14 fast desk (H-0042 progress): done 8 of 10 Ohio Letter 1s (sent today, Lob); this one NOT mailed: no verified office address. Next: find the counsel's office address from the Ohio Supreme Court directory listing (bar number in counsel-lookup.md) or the court filing; do not use the unconfirmed Avvo address (Clark & Waugh, Grove City) until the bar number matches.
