# Unusual deal situations (edge cases)

Most probate deals follow the normal path. These don't, and guessing on them loses money or causes harm. For each one: how it shows up in the records, the safe default (what the team does until it is resolved), and who owns it. `scripts/red_flags.py` scans every lead's files for the signals below and, with `--raise`, puts a handoff on the board for the owner of each new flag (`blocker` where the default is to hold the deal). A flag is a prompt to check, not a finding: the worker who owns it confirms or clears it, with evidence, by answering the handoff.

Run it in each deep-dive (step 4) and in every sweep: `python3 scripts/red_flags.py --raise`. Nothing here is legal advice: the Legal Advisor lists what to confirm with the market's attorney.

| Situation | Signals in the records | Safe default until resolved | Owner (handoff to) |
|---|---|---|---|
| **Insolvent estate**: debts or creditor claims larger than the house is worth | "insolvent", claims or Medicaid recovery larger than equity, "creditor claims exceed" | Hold: blocker. No offer until the Legal Advisor confirms who can sell, the order creditors are paid in, and whether the court must approve the price. | legal-advisor |
| **Will contest or estate lawsuit** | "will contest", "caveat", "contested", "objection to probate", "petition to remove", "lis pendens" | Hold: blocker. No contact except one neutral note through the estate's attorney (exceptions-desk "family dispute"). | legal-advisor |
| **Heir in bankruptcy** | "bankruptcy", "chapter 7", "chapter 13", "bankruptcy trustee" | Hold: blocker. That heir's share may belong to the bankruptcy trustee, who must agree to any sale. | legal-advisor |
| **Heir who has also died** (a chain of estates) | "predeceased", "deceased heir", "heir died", "estate of" an heir | Request: find who now speaks for that heir (their own estate's representative) before counting signatures. | heir-tracer |
| **Life estate** | "life estate", "remainderman", "remainder interest" | Question: when the life tenant dies, the remainder owners own the house, often with no probate. Confirm who holds title before any letter. | researcher |
| **Passes outside probate**: joint tenancy with survivorship, tenancy by the entirety, transfer-on-death or beneficiary deed | "right of survivorship", "JTWROS", "tenancy by the entirety", "transfer on death", "TOD deed", "beneficiary deed" | Hold: blocker. The estate may not own the house at all. Re-research the deed. If the survivor or beneficiary owns it, the lead becomes an inherited-owner lead, or Dead, and outreach to the estate stops. | researcher |
| **Mobile or manufactured home** | "manufactured home", "mobile home", "MH title", "lot rent", "park model" | Question: the home may be titled like a vehicle, separate from the land. Underwrite only if the land comes with it and the title is retired to real property, otherwise walk away. | deal-analyst |
| **Condemnation, demolition or vacate order** | "condemned", "demolition order", "order to demolish", "unsafe structure", "vacate order" | Request: re-price with the order's deadline, fines and repair cost. The buyer must be told. Walk away if the numbers break. | deal-analyst |
| **Hoarding, biohazard or unattended death** | "hoard", "biohazard", "unattended death", "squatter" | Request: add specialist cleanout cost and time. Letters stay gentle and never mention the condition. | field-inspections |
| **Already listed with a real-estate agent** | "listed", "MLS", "listing agent", "for sale by owner" with a listing | Hold outreach: contact only through the listing agent, never around them. Offer only if the numbers work at the listed terms, otherwise walk away. | acquisitions |
| **Already under contract with another buyer** | "under contract", "pending sale", "accepted an offer", "backup offer" | Hold outreach: no further letters. At most one short note offering a backup offer, through the attorney. | communications |
| **Contract can't be assigned**: the court or the seller forbids assignment | "non-assignable", "no assignment", "assignment prohibited", "court approval required" for assignment | Question: wholesale by assignment isn't possible. Double close only if funding is in place and the market's attorney confirms it. Otherwise walk away (the reserve never funds a purchase). | contract-desk |
| **Reverse mortgage (HECM)** | "reverse mortgage", "HECM", "due and payable" | Urgent request: the lender's payoff deadline (often 6 months after death, with extensions) drives the timeline. Get the payoff and dates into title.md. | transaction-coordinator |
| **Minor, incapacitated or missing heir** | "minor", "guardian", "conservator", "incapacitated", "unknown heirs", "whereabouts unknown" | Question: a court-appointed guardian or the court must approve. Add the time and cost. | legal-advisor |
| **Duplicate property**: the same house on two leads | the same street address on two leads (red_flags.py compares addresses) | Request: keep one lead, merge the other's files into it, and never contact the family twice. | researcher |

## How to clear a flag
Answer the handoff with what you found and the evidence (a file in the lead folder or a source URL). If the flag was wrong, say why in the answer. The detector remembers flags that were already raised (`pipeline/red-flags.csv`), so a cleared flag doesn't come back unless the records change.

## When a new kind of situation appears
If it isn't in this table, the worker who met it follows `references/learning.md`: handle it safely, find the answer, and add a row here (signals, safe default, owner) through the main run. Add its signals to `scripts/red_flags.py` too.
