# Ohio purchase agreement with probate addendum — DRAFT, for attorney review

**Status: draft — for attorney review. Not for use until the Ohio attorney approves it and the market has `attorney_approved` in config.yaml.** Drafted by Contract Desk (H-0049, 2026-12-15) from `legal/OH.md` (sections 1–2 and "Required contract disclosures"). Every clause marked [ATTORNEY] needs the attorney's answer.

Sources used: R.C. 5301.95 (wholesaler disclosure, cancellation, no-waiver; statute text per `legal/OH.md` row 1.1–1.4, verified 2026-11-19); `legal/OH.md` §2 probate sale authority. Not yet verified in this file: the exact probate-court approval rule for a sale by an executor or administrator in Ohio [ATTORNEY].

---

## 1. Parties and property
- **Buyer (purchaser):** [Wholesaler legal name], an Ohio or foreign entity registered as required by `legal/OH.md` (Foreign registration row) — [ATTORNEY: confirm the registration step before signing].
- **Seller:** [Name of the executor or administrator, with title "Executor/Administrator of the Estate of ___, deceased"], Probate Case No. [____], [County] Probate Court.
- **Property:** [Street address], [City], Ohio [ZIP]; parcel no. [____] (Franklin County / Lucas County / Summit County auditor). Residential, 1–4 dwelling units.
- **Record owner(s) of the property:** [List per the title search. [ATTORNEY]: whether the decedent, the estate or each heir signs the 5301.95 disclosure is open. See `legal/OH.md` item 2.]

## 2. Price and terms
- Purchase price: $[____] (not above the lead's MAO in `leads/<id>/underwriting.md`).
- Earnest money: $[____] (ask for $0 first; only inside the reserve per `scripts/reserve.py`), held by [title company], which the owner confirmed by phone at its official number. No money is paid to any individual or to an account given by email.
- Closing date: on or before [date], or [__] days after the probate-court order, whichever is later [ATTORNEY].
- Assignability: Buyer may assign this agreement, or its right to purchase, to an end buyer without the seller's consent. [ATTORNEY: confirm this is allowed for an estate sale in Ohio.]
- Inspection / due diligence period: [__] days from the date of this agreement, during which Buyer may cancel for any reason and receive the earnest money back. [ATTORNEY]

## 3. Probate addendum (estate sale)
1. Seller represents that Seller is the court-appointed fiduciary with the authority to sell the property, and that letters of authority are in effect (copy attached).
2. If the will or the court requires approval of the sale, closing is conditioned on the court's approval order. If the order is not entered by [date], either party may cancel and the earnest money returns to Buyer. [ATTORNEY: whether this is an order of confirmation or a sale-authority order.]
3. Seller will deliver the executed deed, the estate's closing affidavit and any heirs' consents the title company requires.
4. No term of this agreement waives a right of any heir, creditor or the court.

## 4. Wholesaler disclosure (R.C. 5301.95)
- Before this agreement is signed, Buyer gives the record owner(s) the written wholesaler disclosure **separate from this agreement**, in bold and at least 12-point type, in the form required by R.C. 5301.95. **[Insert the exact statutory form text here from the statute; do not paraphrase. Source: codes.ohio.gov, R.C. 5301.95.]**
- The record owner signs the disclosure and the date. If the disclosure is not signed before this agreement, the agreement is void at the seller's option and the earnest money goes to the seller (`legal/OH.md` item 1.3).
- No provision of this agreement waives the disclosure or the cancellation right (R.C. 5301.95, no-waiver clause, `legal/OH.md` item 1.4).

## 5. Cancellation and earnest money
- If the seller cancels under R.C. 5301.95 before closing, the title company returns the earnest money to the seller and the agreement ends. Buyer has no claim for that.
- Other cancellation grounds: [ATTORNEY].

## 6. Disclosures and property condition
- Lead-based paint disclosure if the house was built before 1978 (federal form; attorney to confirm required for estate sales).
- Property sold as is, subject to the inspection period in section 2.
- Seller discloses known defects to the extent of the fiduciary's knowledge.

## 7. Closing costs and fees
- Title insurance, escrow and recording fees: [split per market norm — ATTORNEY].
- Real-estate commission: none unless stated here: [____]. No referral or finder fee is paid to any unlicensed person (`legal/OH.md` fee-splitting).

## 8. General
- Governing law: Ohio. Venue: [county].
- Entire agreement; changes only in writing signed by the parties.
- Notices by email to the addresses in the signature blocks, with a copy by mail.
- Counterparts and electronic signatures: allowed where the attorney confirms the title company accepts them.

## Signatures
Signatures are by the parties only. The company does not sign for the owner. The company's own e-signature is used only under `config.yaml` → `company_signature` after `scripts/sign_check.py` passes.

Seller: ______________________ Name/Title: __________ Date: ______
Buyer: _______________________ Name/Title: __________ Date: ______

Attorney approval: Reviewed by [attorney name, Ohio Bar no.] on [date]. Approval notes: [____]. Until this line is filled in, the template is not used.
