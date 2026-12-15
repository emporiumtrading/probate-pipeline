# Florida purchase agreement with probate addendum — DRAFT, for attorney review

**Status: draft — for attorney review. Not for use until the Florida attorney approves it and the market has `attorney_approved` in config.yaml.** Drafted by Contract Desk (H-0049, 2026-12-15) from `legal/FL.md` (sections 1–2) and the FL-733.612 statute text in `legal/sources/FL-733.612.txt`. Every clause marked [ATTORNEY] needs the attorney's answer.

Sources: `legal/FL.md` 1.3–1.6 (no Florida wholesaler statute or statutory cancellation right; the personal-representative exemption under s. 475.011; FDUTPA risk for misleading sellers); `legal/FL.md` 1.8 (flood disclosure, s. 689.302); s. 733.612 (personal representative's powers to sell, per the statute text on file).

---

## 1. Parties and property
- **Buyer:** [Wholesaler legal name], [entity type, state of formation]. Buyer acts for itself, not as a broker.
- **Seller:** [Name], as Personal Representative of the Estate of [decedent], deceased, Probate Case No. [____], [County] Circuit Court, Probate Division. Letters of Administration issued [date] (copy attached).
- **Property:** [Street address], [City], Florida [ZIP]; folio/parcel no. [____] ([county] Property Appraiser). Single-family or other residential.
- **Title:** Seller represents that the decedent held record title to the property at death. [ATTORNEY: confirm whether any heir deed, transfer or homestead claim needs to be shown on the title.]

## 2. Price and terms
- Purchase price: $[____] (not above the lead's MAO in `leads/<id>/underwriting.md`).
- Earnest money: $[____] (ask for $0 first; only inside the reserve in `scripts/reserve.py`), held by [title company], confirmed by the owner by phone at the title company's official number. No money goes to any individual or to an account given by email.
- Closing: on or before [date], or [__] days after the court order or the signed deed, whichever is later [ATTORNEY].
- Assignment: Buyer may assign this agreement, or its right to purchase, to another buyer without Seller's consent. [ATTORNEY: confirm no licensing issue under s. 475.01 for an assignment fee. See `legal/FL.md` item 1.5.]
- Due-diligence period: [__] days from the effective date, during which Buyer may cancel and receive the earnest money back.

## 3. Probate addendum (personal representative sale)
1. **Authority.** Seller represents that Letters of Administration are in force and that Seller has the power to sell the property under the will and s. 733.612 without a court order, or that the court order below has been entered. [ATTORNEY: if the will restricts the sale, or the estate is in a formal or unsupervised administration with a restriction, a court order is required.]
2. **Court order.** If required, closing is conditioned on entry of the order by [date]. If not entered, either party may cancel and the earnest money returns to Buyer.
3. **Heirs and creditors.** Seller will tell Buyer of any known heir dispute or creditor claim that affects title. Closing waits for the title company's clearance of those matters.
4. **Homestead.** If the property was the decedent's homestead, the closing waits for the attorney's confirmation that the homestead rules in the Florida Constitution and the probate code have been met. [ATTORNEY]
5. **Deed and documents.** Seller delivers a personal representative's deed, the estate's closing affidavit, and any affidavit the title company needs.
6. No term of this agreement waives a right of any heir, a creditor or the court.

## 4. Disclosures
- **Flood disclosure** (s. 689.302, `legal/FL.md` 1.8): Seller gives the statutory FLOOD DISCLOSURE form, in the form and wording the statute requires. **[Insert the exact statutory text from s. 689.302; do not paraphrase.]**
- **Property condition:** Sold as is, subject to the due-diligence period. Seller discloses known material defects to the extent of the fiduciary's knowledge.
- **Lead-based paint** (if built before 1978): federal disclosure form. [ATTORNEY: whether required for an estate sale.]
- **Marketing:** Buyer does not advertise the property for sale before the contract is signed; the contract, not the house, is what is marketed (`legal/FL.md` 1.5).

## 5. Cancellation and earnest money
- Cancellation under the due-diligence period or the addendum: earnest money returns to Buyer.
- Default by Buyer after the due-diligence period: [ATTORNEY: liquidated-damages amount, if any, and the escrow rule].
- The title company disburses earnest money only under this agreement or a written release signed by both parties.

## 6. Fees and closing costs
- Owner's title insurance, closing and recording fees: [split — ATTORNEY].
- Documentary stamp tax on the deed: [who pays — ATTORNEY].
- No referral, finder or assignment fee is paid to an unlicensed person for procuring a buyer or seller (`legal/FL.md` fee-splitting).

## 7. General
- Governing law: Florida. Venue: [county].
- Entire agreement; amendments in writing signed by both parties.
- Notices: by email to the addresses in the signature blocks, with a copy by mail.
- Electronic signatures: allowed where the title company accepts them [ATTORNEY].

## Signatures
Signatures are by the parties only. The company does not sign for the owner. The company's own e-signature is used only under `config.yaml` → `company_signature` after `scripts/sign_check.py` passes.

Seller (as Personal Representative): ______________________ Date: ______
Buyer: ______________________ Name/Title: __________ Date: ______

Attorney approval: Reviewed by [attorney name, Florida Bar no.] on [date]. Notes: [____]. Until this line is filled in, the template is not used.
