# Compliance review: buyer introduction letter (templates/buyer-intro-letter.md)

## 2026-12-14 Compliance Officer review (fast desk, H-0043): PASS
- Identifies the company (Emporium Investments), business mailing address and reply email. No phone number, no text or call request.
- Names no property and no street address; mentions counties only as markets we work in. Doesn't claim a contract exists; the offer is conditional ("when we have a house under contract").
- Opt-out: replying "stop" to the same address, and the stop list is applied before any later letter.
- No false urgency, no income or return claims, no investment-advice wording, no signature for the owner.
- Merge fields filled at send time by scripts/send_letter.py: {name} (buyer's name from buyers.csv), date.
- Open item (not blocking): the reply address must read replies to a working inbox before a second letter. Replies are recorded by buyer-list (buy box and money answers) and the stop word goes on the stop list at once.
