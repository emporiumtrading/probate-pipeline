## Underwriting — 3420 E 33rd Ave, Tampa FL 33610
Deal Analyst, 2026-11-20. Buyer % 0.70 (pipeline default; no Tampa buyer has confirmed a number yet). Fee $10,000.

ARV low/mid/high: $240,000 / $265,000 / $290,000 — from the retail comps in research.md (renovated older homes, 1,110 sf subject; adjusted for 2-bed/1-bath and dated condition).
Repairs low/mid/high: $35,000 / $45,000 / $65,000 — **guess** (no photos): ~$35-45/sf medium rehab + roof/HVAC allowance for a 1951 home, plus cleanout.

### deal_calc.py (mid case)
```
python3 deal_calc.py --arv 265000 --repairs 45000 --fee 10000 --pct 0.70 --sensitivity
buyer_max_price: 140,500
assignment_fee: 10,000
max_offer_to_seller (MAO): 130,500
flags: []
MAO sensitivity (ARV -10/0/+10%, repairs -20/0/+30%): range $98,450 - $158,050
```

PAO just value $171,281 vs. MAO $130,500: MAO is BELOW the assessed value - expect pushback.

Hidden costs: cleanout ($2-5k), utilities/insurance on a vacant house, Florida doc stamps on the deed (0.70%, seller-paid by custom), any back taxes/tax certificates, code liens, court timing (homestead order or sale authorization 1-3 months).

Verdict: **NEGOTIATE (target price $115,000)** — four adult heirs splitting one house (summary administration, no PR); 75-year-old house owned since 1991; investors buying on the same block at $65k-$147k.

Best exit if wholesale fails: lower the fee to $5k; or refer the heirs to a listing agent (no referral fee unless licensed — see legal/FL.md); or walk away.

## Sold comps (fast desk 2026-12-14, H-0038; county parcel layer, public sales)
Subject: folio 1735080000, 3420 E 33rd Ave, 1,110 sf, 2 bd / 1 ba, EFF 1988. Neighbourhood sales since 2025-12-14 within +/-25% of subject size: 11 found (zip 33605 and 33610).
- Renovated-looking, arm's length-style prices: 3204 E 23rd Ave $290,000 (1,008 sf, 2 bd / 1 ba, built 1975, 2026-09-04); 3301 24th Ave $302,000 (1,113 sf, 2 bd / 1 ba, 1974, 2026-08-17); 3206 E 24th Ave $299,000 (970 sf, 3 bd / 1 ba, 1994, 2026-06-15); 3203 E 23rd Ave $325,000 (1,268 sf, 2 bd / 2 ba, 1982, 2026-05-27); 3103 E 23rd Ave $296,400 (1,344 sf, 3 bd / 2 ba, 2010, 2026-09-25)
- Low sales (likely as-is or distressed): 3414 E 28th Ave $101,400 (1,115 sf); 3103 E 28th Ave $75,800 (1,220 sf); 3511 E 22nd Ave $133,300 (1,262 sf); 3504 Lindell Ave $147,000 (1,028 sf)
- Read: the renovated-type band is about $290,000-$325,000. The $265,000 mid is below it, so this ARV is conservative; the as-is band is much lower, so the offer depends on the condition check (repairs). Sale type not verified.
Next: repairs evidence (photos or walk-through), then deal_calc.py.
