---
unit: eco-05b
title: Bank health: capital, Basel norms, bad loans and how India cleaned them up
book: SIQ-ECO-2E
book_sections: ["5.5", "5.5.1", "5.5.2", "5.5.3", "5.6", "5.6.1", "5.6.2", "5.6.3", "5.6.4", "5.6.5", "5.7"]
book_pages: "81-94"
source_mode: official   # written to the book's TOC from RBI master directions, RBI FSR, IBBI and the IBC
level: beginner
syllabus: [GS3.ECO.05, GS3.ECO.07]
anchors: [A11, A18]
ring1_ncert: ["E12: Money and Banking"]
builds_on: ["eco-05a Banking structure", "eco-02b Money supply"]
time: "Day 1: sections 0-5 (about 70 min). Day 2: sections 6-12 (about 60 min)"
data_checked: 2026-12-18
fills: [GS3.ECO.07]
---

# Bank health: capital, Basel norms, bad loans and the clean-up

## 0. Before you start (the words you need)
| Word | Plain meaning | Example |
|---|---|---|
| **Asset (of a bank)** | What the bank owns or is owed | Loans it gave, bonds it holds |
| **Liability (of a bank)** | What the bank owes others | Your deposit is the bank's liability |
| **Capital** | The owners' own money in the bank, which absorbs losses first | Shares, retained profits |
| **Default** | Failing to repay on time | A firm stops paying loan EMIs |
| **Provision** | Money a bank sets aside from profit to cover an expected loss | Keeping ₹40 aside for a ₹100 loan that looks shaky |

**The one idea:** a bank lends out most of the money it owes depositors. If too many loans go bad, it cannot repay depositors. Capital is the cushion that absorbs those losses, and rules like the Basel norms decide how thick that cushion must be.

## 1. The big idea in one story
A bank has ₹100 of deposits and ₹10 of its owners' capital. It lends ₹100. If ₹5 of loans go bad, the owners lose ₹5 and depositors are safe. If ₹15 go bad, capital is wiped out and depositors lose money.

Now rumour spreads that the bank is in trouble. Everyone rushes to withdraw at once: a **bank run**. Even a healthy bank cannot pay everyone on the same day, because the money is lent out for years. That is why regulators demand enough capital, enough liquid assets, early recognition of bad loans, deposit insurance, and quick ways to recover money from defaulters. India learned this the hard way: by March 2018 about 11 out of every 100 rupees lent by banks had gone bad.

## 2. Concept definitions (learn these exactly)
1. **Bank run:** a rush by many depositors to withdraw at the same time because they fear the bank will fail; it can bring down even a solvent bank. Example: Yes Bank (2020), where RBI imposed a moratorium and SBI led a rescue.
2. **Capital Adequacy Ratio (CAR or CRAR):** capital ÷ risk-weighted assets × 100. It measures how much of its own money a bank holds against the riskiness of its loans.
3. **Risk-weighted assets (RWA):** assets multiplied by a risk weight (0% for government bonds, higher for risky loans), so riskier lending needs more capital.
4. **Tier 1 capital:** core, loss-absorbing capital: equity shares and reserves (Common Equity Tier 1, CET1) plus Additional Tier 1 bonds.
5. **Tier 2 capital:** supplementary capital: subordinated debt, some provisions; absorbs loss only when the bank fails.
6. **Basel norms:** international bank capital rules set by the Basel Committee on Banking Supervision (BCBS) at the Bank for International Settlements, Basel, Switzerland.
7. **Basel I (1988):** credit risk only; minimum CAR 8%.
8. **Basel II (2004):** three pillars: (1) minimum capital, (2) supervisory review, (3) market discipline through disclosure.
9. **Basel III (2010, after the 2008 crisis):** more and better capital, capital conservation buffer, countercyclical buffer, leverage ratio, liquidity ratios (LCR, NSFR).
10. **Liquidity Coverage Ratio (LCR):** high-quality liquid assets must cover 30 days of net cash outflows under stress.
11. **Net Stable Funding Ratio (NSFR):** stable funding must cover long-term assets over one year.
12. **Leverage ratio:** Tier 1 capital ÷ total exposure (not risk-weighted); stops banks growing too big on thin capital.
13. **Non-Performing Asset (NPA):** a loan whose interest or principal is overdue for more than **90 days**.
14. **Substandard asset:** NPA for up to 12 months. **Doubtful asset:** NPA for more than 12 months. **Loss asset:** loss identified but not yet written off.
15. **Gross NPA (GNPA):** total bad loans before provisions. **Net NPA (NNPA):** GNPA minus provisions.
16. **Provision Coverage Ratio (PCR):** provisions ÷ GNPA; higher means a bank is better prepared.
17. **Teaser loan:** a loan with a low fixed rate in the first years that resets to a higher rate later; RBI warned it hides the borrower's real repayment capacity.
18. **Write-off:** removing a bad loan from the balance sheet after providing fully for it; recovery efforts continue.
19. **Asset Reconstruction Company (ARC):** a company that buys bad loans from banks at a discount and tries to recover them (under the SARFAESI Act, 2002).
20. **Insolvency and Bankruptcy Code (IBC), 2016:** a time-bound process in which creditors take control of a defaulting firm and either approve a resolution plan or liquidate it.

## 3. How it is built (layer 1: concepts)

### A bank's balance sheet (5.5)
| Liabilities (what it owes) | Assets (what it owns) |
|---|---|
| Deposits (current, savings, term) | Cash and balances with RBI (CRR) |
| Borrowings | Government securities (SLR) |
| Capital and reserves | Loans and advances |
| | Fixed assets |

A bank fails when assets fall below liabilities (insolvency) or when it cannot pay depositors on time (illiquidity). A bank run turns illiquidity into insolvency.

### Worked example: CAR
A bank has ₹1,000 of loans. Risk weights: ₹400 of home loans at 50%, ₹600 of corporate loans at 100%.
- RWA = 400 × 0.5 + 600 × 1.0 = 200 + 600 = ₹800
- Capital = ₹96
- CAR = 96 ÷ 800 × 100 = **12%**
India's minimum (with the buffer) is 11.5%, so this bank passes. If ₹20 of the corporate loans go bad and are written off from capital, capital falls to ₹76 and RWA to ₹780: CAR = 9.7%. The bank must now raise capital or cut lending.

### Basel III in India (5.5.3)
| Component | Basel III global | RBI requirement |
|---|---|---|
| Minimum CET1 | 4.5% | 5.5% |
| Minimum total CRAR | 8% | 9% |
| Capital conservation buffer (CCB) | 2.5% | 2.5% |
| Total with CCB | 10.5% | **11.5%** |
| Leverage ratio | 3% | 4% for D-SIBs, 3.5% for other banks |
| Extra for D-SIBs (SBI, HDFC Bank, ICICI Bank) | | additional CET1 surcharge |

**India is stricter than Basel** on minimum capital: a frequent Prelims point.

### Types of loans (5.6.1, 5.6.2, 5.6.3)
- **By interest rate:** fixed rate (same rate throughout) and floating rate (moves with an external benchmark such as the repo rate since 2019; see eco-04b).
- **By borrower:** retail (home, car, personal, education), corporate, agriculture, MSME, priority sector.
- **Secured vs unsecured:** backed by collateral or not (personal loans and credit cards are unsecured).
- **Teaser loans:** popularised in home loans around 2009; RBI raised provisioning on them because borrowers could default when rates reset.

### How a loan becomes an NPA (5.6.4)
```
Regular ─► SMA-0 (1-30 days overdue) ─► SMA-1 (31-60) ─► SMA-2 (61-90) ─► NPA (90+)
NPA ─► Substandard (≤12 months) ─► Doubtful (>12 months) ─► Loss
```
SMA = Special Mention Account, an early warning before a loan becomes an NPA.

## 4. Concept tree (mind map)
```
Bank health
├── Safety cushions
│   ├── Capital: Tier 1 (CET1, AT1), Tier 2
│   ├── CAR = capital ÷ risk-weighted assets
│   ├── Liquidity: LCR (30 days), NSFR (1 year)
│   └── Deposit insurance: DICGC ₹5 lakh
├── Basel norms (BCBS, BIS, Basel)
│   ├── Basel I 1988: 8%, credit risk
│   ├── Basel II 2004: 3 pillars
│   └── Basel III 2010: buffers, leverage, liquidity
│       └── India: 9% + 2.5% CCB = 11.5%
├── Bad loans
│   ├── SMA-0, 1, 2 then NPA at 90 days
│   ├── Substandard, doubtful, loss
│   ├── GNPA, NNPA, PCR
│   └── Teaser loans, unsecured loans
├── NPA crisis
│   ├── Causes: boom lending, twin balance sheet, evergreening
│   └── AQR 2015 revealed hidden bad loans
└── Fixes
    ├── Recognition: AQR, 4R, PCA framework
    ├── Recovery: DRT, SARFAESI, ARCs, NARCL, IBC
    ├── Recapitalisation: Indradhanush, bonds
    └── Next: Expected Credit Loss from April 2027
```

## 5. Memory hooks
- **NPA at 90: "Ninety days, no pay, NPA."**
- **India's CAR 11.5 = "9 plus 2.5": "Nine to stand, two-and-a-half to stand firm."**
- **Basel II pillars = "C-S-M": Capital, Supervision, Market discipline: "Can Supervisors Monitor?"**
- **The 4R strategy = "Recognise, Resolve, Recapitalise, Reform": "first see the wound, then clean it, then feed the patient, then change the diet."**
- **SMA 0-1-2 = "30-60-90 traffic light":** green, amber, red before NPA.

## 6. India's system (layer 2: what Mains asks)

### The NPA crisis (5.6.5)
**Causes:**
- **Boom-time lending (2004-2011):** banks lent heavily to infrastructure, power, steel and telecom on optimistic forecasts.
- **Project delays:** land, environment clearances and coal block cancellations (2014) stalled projects.
- **Twin balance sheet problem (Economic Survey 2016-17):** over-leveraged companies and stressed banks pulling each other down.
- **Evergreening:** giving new loans to repay old ones, hiding stress.
- **Weak governance in PSBs:** political pressure, poor credit appraisal, frauds.
- **Hidden stress revealed:** RBI's Asset Quality Review (AQR, 2015) forced banks to recognise bad loans. GNPA peaked at about 11.2% in March 2018.

**Effects:** banks stopped lending to industry, investment slowed, the government had to put in capital from the budget, and depositors' trust was hit (PMC Bank 2019, Yes Bank 2020, Lakshmi Vilas Bank 2020).

### Measures to tackle NPAs (5.7)
| Era | Measure | What it does |
|---|---|---|
| 1993 | Debt Recovery Tribunals (DRTs) | Special courts for bank recovery |
| 2002 | SARFAESI Act | Banks can seize secured assets without courts; ARCs created |
| 2014 | Joint Lenders' Forum, 5:25 scheme, SDR | Early restructuring (later withdrawn) |
| 2015 | Asset Quality Review | Hidden NPAs recognised |
| 2015 | Mission Indradhanush | 7-point PSB reform including capital and governance |
| 2016 | IBC; IBBI as regulator; NCLT as adjudicator | Time-bound insolvency: creditor in control |
| 2017 | Prompt Corrective Action (PCA) revised | Weak banks barred from risky lending until fixed |
| 2017-18 | 4R strategy; ₹2.11 lakh crore recapitalisation (bonds) | Clean up and refill PSB capital |
| 2021 | NARCL (bad bank) + IDRCL; government guarantee on security receipts | Takes over large old NPAs |
| 2027 | Expected Credit Loss (ECL) provisioning | Provide for losses before default, not after |

**IBC in brief.** A financial or operational creditor files at the NCLT. If admitted, an insolvency professional runs the firm; a Committee of Creditors (CoC) votes on resolution plans. The process should end in 180 days (extendable to 330 days including litigation). If no plan, the firm is liquidated. **Section 29A** bars wilful defaulters and promoters of NPA firms from bidding. **Pre-packaged insolvency** for MSMEs was added in 2021.

**IBC: the debate.** Supporters: a "credit culture" shift; promoters now fear losing control, so many settle before admission. Critics: long delays, deep haircuts (creditors recover roughly 30% of admitted claims), and more cases end in liquidation than resolution.

### Mains angle
"Analyse the causes of the NPA crisis and evaluate the measures taken", "Has IBC met its objectives?", "Basel III and Indian banks". Use the cause list, the measures table and the IBC data below.

## 7. Live data (layer 3, checked 18 Dec 2026)
- **Bad loans now:** gross NPA ratio of scheduled commercial banks was **1.8% in March 2026**, a multi-decade low; RBI's baseline stress test projects **1.9% by March 2028**. Banks stay well above the minimum capital even under severe stress (RBI FSR, June 2026).
- **IBC recovery:** in July-September 2026 (Q2 FY27), **91 resolution plans** were approved (42 a year earlier). Creditors realised **30.4% of admitted claims**, a haircut of nearly 70%. **1,917** insolvency cases were ongoing, and 69% of ongoing liquidations had run over two years (CareEdge on IBBI data).
- **Expected Credit Loss:** RBI's ECL framework starts on **1 April 2027** with no extension. Banks will provide for expected losses in advance, with a transition window for older loans. The same reforms revise risk weights: 75% for eligible retail loans, 125% for unsecured personal loans and credit card dues.
- **NARCL:** the bad bank aims to take over stressed loans of about ₹1.68 lakh crore (Business Standard, 2026).

Sources: [Business Today on the RBI FSR (June 2026)](https://www.businesstoday.in/latest/corporate/story/bank-npas-may-edge-up-to-1-9-by-fy28-despite-stronger-balance-sheets-rbi-in-financial-stability-report-540134-2026-06-30); [Business Today on IBC recovery in Q2 FY27](https://www.businesstoday.in/latest/corporate/story/ibc-creditors-recover-more-in-q2fy27-but-haircuts-still-near-70-570834-2026-12-02); [Outlook Business on RBI's 2027 ECL norms](https://www.outlookbusiness.com/economy-and-policy/banks-cant-delay-bad-loan-recognition-now-heres-what-rbis-2027-credit-loss-norms-mean); [RBI Master Directions](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=13400); [Business Standard on NARCL acquisitions](https://www.business-standard.com/industry/news/narcl-s-stressed-asset-acquisitions-set-to-cross-1-68-trillion-125070101418_1.html); [IIMA: 10 Years of IBC (2026)](https://iima.ac.in/sites/default/files/2026-10/Publication-10%20Years%20of%20IBC_Chapter_2026.pdf).

## 7a. Then and now (how the numbers moved)
Older figures are kept on purpose: the book, a question paper or an interviewer may quote them. Say the year with every number.

| Indicator | Book era (2022-23 / BE 2023-24) | In between | Latest (date) | Trend |
|---|---|---|---|---|
| Gross NPA ratio (SCBs) | 3.9% (March 2023) | - | **1.8%** (March 2026); 1.9% projected for March 2028 | Multi-decade low |
| Loan-loss provisioning | Incurred-loss model (book era) | ECL norms finalised | **Expected Credit Loss from 1 April 2027** | From backward- to forward-looking |
| IBC resolution plans per quarter | - | 42 (Q2 FY26) | **91** (Q2 FY27); 30.4% realisation | More plans, but deep haircuts |

Sources for the older figures: [RBI Financial Stability Report, June 2023](https://rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=55943); [Business Standard: GNPA at decadal best of 3.9%](https://business-standard.com/finance/news/gnpas-fall-to-decadal-best-of-3-9-in-march-set-to-improve-further-rbi-123062800645_1.html). Latest figures: section 7.

## 8. On the board
**Diagram 1: the life of a bad loan (flow)**
```
Loan given ─► EMI missed ─► SMA-0 ─► SMA-1 ─► SMA-2 ─► NPA (90 days)
                                                   │
            ┌──────────────────────────────────────┤
            ▼                  ▼                   ▼
   Restructure / OTS     Sell to ARC/NARCL     IBC at NCLT
                                              ├── Resolution plan (CoC 66%)
                                              └── Liquidation
```

**Diagram 2: the twin balance sheet problem (cycle)**
```
 Firms over-borrow ─► projects stall ─► firms can't repay
        ▲                                     │
        │                                     ▼
 Investment falls ◄── banks stop lending ◄── bank NPAs rise
```
What to notice: the loop feeds itself; breaking it needs both bank clean-up (recognition, capital) and firm clean-up (IBC).

**Diagram 3: the capital cushion (bars)**
```
 CET1 minimum     ████████████ 5.5%
 + AT1, Tier 2    ███████ to 9%
 + CCB            █████ to 11.5%
```

## 9. Common confusions
- **"NPA means the loan is lost."** No. It means overdue for 90 days; much can still be recovered.
- **"Write-off means the borrower is forgiven."** No. It is an accounting step; recovery continues.
- **"Higher CAR means more profit."** No. It means more safety; holding more capital can lower returns.
- **"India follows Basel III exactly."** No. RBI's minimum CRAR (9%) and CET1 (5.5%) are higher than Basel's 8% and 4.5%.
- **"IBC is only for banks."** No. Any financial or operational creditor (even a supplier) can file.
- **"Net NPA is the smaller, real number of bad loans."** Net NPA is what is left after provisions; the bad loans are the gross figure.

## 10. Explain it back
**Prompt 1 (foundation):** "Explain to a friend why a bank needs its own capital even though it has crores in deposits, using the idea of a cushion."
Keys the evaluator checks:
- Deposits are owed to depositors (liabilities), not the bank's own money
- Capital absorbs loan losses first
- CAR links capital to the riskiness of loans (risk-weighted assets)

**Prompt 2 (application):** "A steel company has not paid its bank for 120 days. Walk through what the bank must do and the options it has to recover the money."
Keys the evaluator checks:
- Classify as NPA (over 90 days), substandard, make provisions
- Options: restructuring or one-time settlement, SARFAESI or sale to an ARC/NARCL
- IBC at NCLT: CoC, resolution plan within the timeline, else liquidation

## 11. Flashcards
1. Q: When does a loan become an NPA? A: When interest or principal is overdue for more than 90 days.
2. Q: Formula for CAR? A: Capital ÷ risk-weighted assets × 100.
3. Q: RBI minimum CRAR including the capital conservation buffer? A: 11.5% (9% + 2.5%).
4. Q: RBI minimum CET1 (without buffer)? A: 5.5% (Basel III: 4.5%).
5. Q: Three pillars of Basel II? A: Minimum capital, supervisory review, market discipline.
6. Q: Which body sets Basel norms, and where is it? A: Basel Committee on Banking Supervision, at the BIS, Basel, Switzerland.
7. Q: What does LCR cover? A: Net cash outflows over 30 days of stress with high-quality liquid assets.
8. Q: Substandard vs doubtful? A: Substandard: NPA up to 12 months; doubtful: NPA over 12 months.
9. Q: What is the twin balance sheet problem? A: Stressed corporate balance sheets and stressed bank balance sheets dragging each other down (Economic Survey 2016-17).
10. Q: What did the 2015 AQR do? A: Forced banks to recognise hidden bad loans.
11. Q: The 4Rs? A: Recognition, Resolution, Recapitalisation, Reforms.
12. Q: Which law lets banks seize secured assets without courts? A: SARFAESI Act, 2002.
13. Q: Who adjudicates IBC cases? A: NCLT (appeals to NCLAT, then Supreme Court).
14. Q: What does Section 29A of the IBC do? A: Bars wilful defaulters and certain defaulting promoters from bidding for the firm.
15. Q: India's bad bank set up in 2021? A: National Asset Reconstruction Company Ltd (NARCL), with IDRCL to resolve the loans.
16. Q: SCB gross NPA ratio in March 2026? A: 1.8% (projected 1.9% by March 2028). *Refresh with each FSR (June, December).*
17. Q: When does RBI's Expected Credit Loss framework start? A: 1 April 2027.
18. Q: What share of admitted claims did IBC creditors realise in Q2 FY27? A: 30.4% (haircut near 70%). *Refresh quarterly.*
19. Q: Gross NPA ratio in the book era vs now? A: 3.9% (March 2023) vs 1.8% (March 2026). *Then and now.*

## 12. Practice
**Prelims**
1. Consider the following about the Capital Adequacy Ratio: (1) It is the ratio of a bank's capital to its total deposits. (2) RBI's minimum requirement is higher than the Basel III minimum. Which is correct?
   (a) 1 only (b) 2 only (c) Both (d) Neither
   **Answer: (b).** CAR is capital to risk-weighted assets, not deposits; RBI's 9% exceeds Basel's 8%.
2. A loan account is classified as a non-performing asset when interest or principal remains overdue for more than:
   (a) 30 days (b) 60 days (c) 90 days (d) 180 days
   **Answer: (c).**
3. The Liquidity Coverage Ratio under Basel III requires banks to hold high-quality liquid assets to meet outflows over:
   (a) 7 days (b) 30 days (c) 90 days (d) one year
   **Answer: (b).**
4. Which of the following were introduced under the Basel III framework? (1) Capital conservation buffer (2) Leverage ratio (3) Net Stable Funding Ratio
   (a) 1 and 2 only (b) 2 and 3 only (c) 1 and 3 only (d) 1, 2 and 3
   **Answer: (d).**
5. Under the Insolvency and Bankruptcy Code, 2016, the resolution plan is approved by:
   (a) The NCLT alone (b) The Committee of Creditors, then the NCLT (c) The RBI (d) The IBBI
   **Answer: (b).** The CoC votes (66%); the NCLT then approves.
6. The "twin balance sheet problem" refers to:
   (a) Fiscal and current account deficits (b) Stressed corporates and stressed banks (c) RBI and government balance sheets (d) Assets and liabilities of NBFCs
   **Answer: (b).**

**Mains (GS3, 250 words, 15 marks)**
"Despite a sharp fall in gross NPAs, questions remain about the effectiveness of the Insolvency and Bankruptcy Code. Critically examine."

Answer skeleton:
- **Intro:** GNPA from about 11.2% (2018) to 1.8% (2026); IBC (2016) shifted control from debtor to creditor.
- **Body 1 (achievements):** credit culture; pre-admission settlements; resolution plans give creditors about twice liquidation value; time-bound framework; Section 29A.
- **Body 2 (concerns):** delays far beyond 330 days; haircuts near 70%; liquidation outnumbering resolution; NCLT capacity; litigation.
- **Body 3 (way forward):** more NCLT benches, pre-pack for larger firms, information utilities, cross-border insolvency, faster admission (14 days), ECL from 2027 for early recognition.
- **Conclusion:** IBC changed behaviour; its next phase must change speed and value.

## 13. Links to other topics
- **eco-05a:** the banks whose health this unit checks.
- **eco-05c:** Narasimham committees (origin of capital norms) and PSB mergers.
- **eco-04b:** CRR, SLR and how monetary policy reaches through bank balance sheets.
- **Ch 7 Growth:** how the twin balance sheet slowed investment.
- **Ch 17 Industry and MSMEs:** pre-pack insolvency for MSMEs.

## 14. Refresh flags
- GNPA, CAR and stress tests: RBI Financial Stability Report each June and December.
- IBC recovery data: IBBI quarterly newsletter.
- ECL framework: confirm the 1 April 2027 start and transition rules.
- Any change to deposit insurance cover (₹5 lakh now).
