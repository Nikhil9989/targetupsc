---
unit: eco-06a
title: National income and its measures (GDP, GNP, NNP, per capita)
book: SIQ-ECO-2E
book_sections: ["6", "6.1", "6.2", "6.3", "6.4", "6.4.1", "6.4.2", "6.4.3", "6.4.4", "6.4.5", "6.4.6", "6.4.7", "6.4.8", "6.4.9"]
book_pages: "105-114"
source_mode: official   # written to the book's TOC from NCERT Macroeconomics and MoSPI releases
level: beginner
syllabus: [GS3.ECO.01, PRE.CUR.05]
anchors: [A13, A11]
ring1_ncert: ["E12: National Income Accounting", "E10: Development"]
builds_on: ["eco-01a What economics is", "eco-01b Markets"]
time: "Day 1: sections 0-5 (about 75 min). Day 2: sections 6-12 (about 60 min)"
data_checked: 2026-12-18
---

# National income: measuring the size of the economy

## 0. Before you start (the words you need)
You know goods, services, stocks and flows from Ch 1. Add these four.

| Word | Plain meaning | Example |
|---|---|---|
| **Value added** | The value a producer adds on top of what it bought from others | A baker buys flour for ₹30 and sells bread for ₹50: value added is ₹20 |
| **Depreciation** | The wear and tear of machines and buildings during the year | A taxi loses some value every year it runs |
| **Domestic** | Produced inside the country's borders, by anyone | A Korean firm's phone factory in Noida |
| **National** | Produced by the country's residents, wherever they are | An Indian engineer's income earned in Dubai counts as Indian national income |

**The one idea:** GDP is the market value of everything finally produced inside India in a year. All the other measures are GDP with something added or taken away.

## 1. The big idea in one story
A farmer grows wheat and sells it to a miller for ₹100. The miller makes flour and sells it to a baker for ₹160. The baker sells bread to you for ₹250.

- If we add all sales, 100 + 160 + 250 = ₹510. But the wheat was counted three times: in the wheat, inside the flour and inside the bread. That is **double counting**.
- Correct way 1: count only the **final** good, the bread: ₹250.
- Correct way 2: add only what each stage **added**: 100 + 60 + 90 = ₹250.

Both give ₹250. That is GDP for this tiny economy. Now imagine doing this for 145 crore people and millions of firms. That is the job of the National Statistics Office (NSO) under MoSPI.

## 2. Concept definitions (learn these exactly)
1. **National income:** the total money value of all final goods and services produced by the normal residents of a country in a year, net of depreciation, at factor cost. (Formally, this is NNP at factor cost, NNP_FC.)
2. **Gross Domestic Product (GDP):** the market value of all final goods and services produced within the domestic territory of a country in a year.
3. **Net Domestic Product (NDP):** GDP minus depreciation.
4. **Gross National Product (GNP):** GDP plus net factor income from abroad (NFIA).
5. **Net factor income from abroad (NFIA):** factor income earned by residents abroad minus factor income earned by non-residents in India (wages, rent, interest, profit, dividends).
6. **Net National Product (NNP):** GNP minus depreciation.
7. **Market price and factor cost:** market price includes indirect taxes and excludes subsidies. Factor cost is what the factors (land, labour, capital, enterprise) actually receive. Factor cost = market price − net indirect taxes (indirect taxes − subsidies).
8. **Basic price:** used for GVA in India; it includes production taxes but excludes product taxes, minus the matching subsidies.
9. **Personal income:** income actually received by households from all sources, including transfers, before personal direct taxes.
10. **Personal disposable income:** personal income minus direct taxes (and fees and fines). This is what a household can spend or save.
11. **Per capita income:** national income divided by population. India uses per capita NNI.
12. **Nominal GDP:** GDP valued at current year prices.
13. **Real GDP:** GDP valued at constant prices of a base year, so that only quantities change.
14. **GDP deflator:** (Nominal GDP ÷ Real GDP) × 100. It measures the price rise of everything produced, not just a basket.
15. **Domestic territory:** the political frontiers plus ships and aircraft operated by residents, fishing vessels and oil rigs in its waters, and its embassies and military bases abroad.
16. **Normal resident:** a person or institution whose centre of economic interest is in the country, usually living there for a year or more.

## 3. How it is built (layer 1: concepts)

### The ladder of measures
Start with GDP at market price and take two steps: **domestic to national** (add NFIA) and **gross to net** (subtract depreciation). Then switch **market price to factor cost** (subtract net indirect taxes).

| Measure | Formula |
|---|---|
| GDP_MP | Market value of final output inside the country |
| NDP_MP | GDP_MP − depreciation |
| GNP_MP | GDP_MP + NFIA |
| NNP_MP | GNP_MP − depreciation |
| NNP_FC (national income) | NNP_MP − indirect taxes + subsidies |
| Personal income | National income − undistributed profits − corporate tax − net interest paid by households + transfer payments |
| Personal disposable income | Personal income − personal direct taxes − fees and fines |

### Worked example (₹ crore)
| Item | Value |
|---|---|
| GDP at market price | 1,000 |
| Depreciation | 100 |
| Net factor income from abroad | −20 |
| Indirect taxes | 120 |
| Subsidies | 20 |

- GNP_MP = 1,000 − 20 = **980**
- NNP_MP = 980 − 100 = **880**
- National income (NNP_FC) = 880 − 120 + 20 = **780**

Try it: if India's NFIA had been +30, what would national income be? (Answer: 830.)

### Why India's GNP is smaller than its GDP
More profit, interest and dividends flow out of India to foreign investors than flow in from Indians' investments abroad. So NFIA is negative, and GNP < GDP. (Remittances do not change this: they are transfers, not factor income; see the BoP unit.)

### Real vs nominal, and the deflator
If nominal GDP rose 12.5% and real GDP rose 7.9%, prices of all output rose roughly 4.3% (12.5 − 7.9 is an approximation; the exact deflator change is 1.125 ÷ 1.079 − 1 ≈ 4.3%). The deflator covers every good and service produced, including exports and investment goods, but not imports. The CPI covers only what households buy, including imports.

### What GDP leaves out, and why that matters (6.2, 6.3)
**Why we measure it:** to know the size and growth of the economy, compare countries, plan budgets (tax revenue, deficit as % of GDP), and see which sectors grow.

**Problems in measuring it:**
- A big informal sector with no accounts.
- Work done at home without pay (cooking, caring) is left out, though it is real output.
- Production for own use by farmers is only partly counted.
- Illegal and black market activity is missed.
- Double counting risk, and changing prices.
- Data comes late and gets revised several times.

## 4. Concept tree (mind map)
```
National income measures
├── GDP: final output inside the borders
│   ├── Nominal: current prices
│   ├── Real: base-year prices
│   └── Deflator: nominal ÷ real × 100
├── Domestic to national
│   ├── NFIA: residents' income abroad − foreigners' income here
│   └── GNP = GDP + NFIA (India: NFIA negative)
├── Gross to net
│   ├── Depreciation: wear and tear
│   ├── NDP = GDP − depreciation
│   └── NNP = GNP − depreciation
├── Market price to factor cost
│   ├── Subtract indirect taxes, add subsidies
│   └── National income = NNP at factor cost
├── Household view
│   ├── Personal income: adds transfers, removes retained profits
│   └── Disposable income: after direct taxes
├── Per capita income: national income ÷ population
└── Why it is hard
    ├── Informal sector, unpaid home work
    ├── Double counting, changing prices
    └── Late data and revisions
```

## 5. Memory hooks
- **"Gross has dirt, Net is washed."** Gross includes depreciation; net washes it out.
- **"Domestic = Borders, National = People."** Domestic counts where it is made; national counts who made it.
- **G-N-N-F: "GDP, add NFIA, Net it, then Factor it."** The order of the ladder.
- **"Market price wears tax make-up."** Remove indirect taxes and add back subsidies to see the factor cost face.
- **Deflator = "Nominal over Real, times hundred."** N over R, like "No Rush".

## 6. India's system (layer 2: what Mains asks)
**Who measures.** The National Statistics Office (NSO) under the Ministry of Statistics and Programme Implementation (MoSPI) publishes the National Accounts. The first national income estimates came from Dadabhai Naoroji (1867-68, in *Poverty and Un-British Rule in India*). After Independence, the National Income Committee (1949) under P.C. Mahalanobis set up the system; the Central Statistical Organisation (CSO) began official estimates. The CSO and NSSO were merged into the NSO in 2019.

**Which number is headline.** Since the 2015 revision, India reports **GVA at basic prices** for sectors and **GDP at market prices** (GVA + product taxes − product subsidies) as the headline growth number, in line with the UN System of National Accounts (SNA 2008).

**Why per capita income matters more for people.** India is among the largest economies by total GDP, but per capita income is far lower than in upper-middle-income countries because the population is so large. Mains answers that celebrate total GDP should add per capita income and its distribution.

**Mains angle.** Questions ask about the limits of GDP as a measure of welfare (next unit), the gap between GDP and GNP, or why data revisions erode trust. Use the measures ladder and the problems list.

## 7. Live data (layer 3, checked 18 Dec 2026)
**2025-26 (provisional estimates, 5 June 2026, new series with base 2022-23)**
| Measure | Value |
|---|---|
| Real GDP | ₹323.12 lakh crore, growth **7.7%** (7.1% in 2024-25) |
| Nominal GDP | ₹346.36 lakh crore, growth 8.9% |
| Real GVA | growth 7.9% |
| Gross National Income (current prices) | ₹342.05 lakh crore |
| Net National Income (current prices) | ₹295.62 lakh crore |
| **Per capita NNI (current prices)** | **₹2,08,090**, growth 7.9% |
| Private consumption (PFCE) | 56.7% of GDP (current prices) |
| Investment (GFCF) | 31.9% of GDP (current prices) |

- Note that GNI (₹342.05 lakh crore) is below GDP (₹346.36 lakh crore): India's NFIA is negative.
- **Q2 2026-27:** real GDP grew 7.9% and nominal GDP 12.5%, so the implicit deflator rose about 4.3%.

Sources: [MoSPI provisional estimates 2025-26, PIB (5 Jun 2026)](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/jun/doc202665884801.pdf); [MoSPI press note, Q2 2026-27](https://www.mospi.gov.in/uploads/release_calendar/1796035887893_Press_Note_on_GDP_Estimates_for_Q2_2026-27.pdf).

## 7a. Then and now (how the numbers moved)
Older figures are kept on purpose: the book, a question paper or an interviewer may quote them. Say the year with every number.

| Indicator | Book era (2022-23 / BE 2023-24) | In between | Latest (date) | Trend |
|---|---|---|---|---|
| Real GDP growth | 7.2% (2022-23, old series) | 7.1% (2024-25) | **7.7%** (2025-26, new series) | Steady 7%+ |
| Base year | 2011-12 | - | **2022-23** | New series from Feb 2026 |
| Growth projection used in the book | 6.5% for 2023-24 (Economic Survey 2022-23, range 6-6.8%) | - | Actual growth came out higher | Projections are not outcomes: quote with the source year |

Sources for the older figures: [PIB, MoSPI: provisional estimates 2022-23 (31 May 2023)](https://pib.gov.in/PressReleasePage.aspx?PRID=1928682); [PRS: Economic Survey 2022-23 summary](https://prsindia.org/policy/report-summaries/economic-survey-2022-23). Latest figures: section 7.

## 8. On the board
**Diagram 1: the ladder (flow)**
```
 GDP at market price
   │  + NFIA (India: negative)
   ▼
 GNP at market price
   │  − depreciation
   ▼
 NNP at market price
   │  − indirect taxes + subsidies
   ▼
 NNP at factor cost = NATIONAL INCOME
   │  ÷ population
   ▼
 Per capita income  (₹2,08,090 in 2025-26)
```
What to notice: each step changes only one thing: who (national), wear and tear (net) or taxes (factor cost).

**Diagram 2: GDP vs GNP for India (compare)**
```
 GDP ₹346.36 lakh cr  ███████████████████████████
 GNI ₹342.05 lakh cr  ██████████████████████████▌   (net income outflow)
```

## 9. Common confusions
- **"GDP counts all sales."** No. Only final goods and services, or the sum of value added. Intermediate goods are left out.
- **"Second-hand sales add to GDP."** No. A used car was counted when it was made. Only the dealer's commission is new value added.
- **"Transfer payments like pensions are part of GDP."** No. They are not payment for current production. They do enter personal income.
- **"Remittances make India's GNP bigger than GDP."** No. Remittances are transfers. India's NFIA is negative, so GNP < GDP.
- **"Real GDP growth is always lower than nominal."** Usually, but not when prices fall (deflation); then real growth can be higher.

## 10. Explain it back
**Prompt 1 (foundation):** "Explain to a Class 10 student why we cannot simply add up every sale in the country to find GDP. Use the wheat, flour and bread example."
Keys the evaluator checks:
- Double counting of intermediate goods
- Count only final goods, or add value added at each stage
- Both methods give the same answer

**Prompt 2 (application):** "India's GDP is bigger than its Gross National Income. A friend says this means Indians abroad send little money home. Correct them."
Keys the evaluator checks:
- GNP = GDP + NFIA; NFIA is factor income (interest, profit, dividends, wages)
- India's NFIA is negative because more investment income flows out to foreigners
- Remittances are transfers, not factor income, so they do not enter NFIA

## 11. Flashcards
1. Q: Define GDP. A: Market value of all final goods and services produced within a country's domestic territory in a year.
2. Q: GNP formula? A: GDP + net factor income from abroad (NFIA).
3. Q: What is NFIA? A: Factor income earned by residents abroad minus factor income earned by non-residents in the country.
4. Q: Net vs gross? A: Net = gross − depreciation.
5. Q: National income is which measure? A: NNP at factor cost.
6. Q: Factor cost from market price? A: Market price − indirect taxes + subsidies.
7. Q: Personal disposable income? A: Personal income − personal direct taxes (and fees, fines).
8. Q: GDP deflator formula? A: (Nominal GDP ÷ Real GDP) × 100.
9. Q: Deflator vs CPI, one difference? A: The deflator covers all domestic output and excludes imports; CPI covers a household basket and includes imports.
10. Q: Are second-hand goods sales in GDP? A: No, only the dealer's service (commission) is.
11. Q: Is India's NFIA positive or negative? A: Negative (GNI < GDP).
12. Q: Who first estimated India's national income? A: Dadabhai Naoroji (1867-68).
13. Q: Which body publishes India's national accounts? A: NSO under MoSPI.
14. Q: India's real GDP growth in 2025-26 (provisional)? A: 7.7% (MoSPI, 5 June 2026). *Refresh at each release.*
15. Q: India's per capita NNI in 2025-26 at current prices? A: ₹2,08,090. *Refresh yearly.*
16. Q: Real GDP growth: 2022-23 (old series) vs 2025-26 (new series)? A: 7.2% vs 7.7%. *Then and now.*

## 12. Practice
**Prelims**
1. Consider the following: (1) Wages paid to Indian workers in Dubai (2) Profits of a Japanese car company's factory in Gujarat (3) Pension received by a retired government employee. Which of these are included in India's GDP?
   (a) 2 only (b) 1 and 2 only (c) 2 and 3 only (d) 1, 2 and 3
   **Answer: (a).** Dubai wages are national, not domestic; pensions are transfers.
2. National income at factor cost is equal to:
   (a) GDP at market price minus depreciation (b) NNP at market price minus net indirect taxes (c) GNP at market price plus subsidies (d) NDP at factor cost plus NFIA minus depreciation
   **Answer: (b).**
3. If nominal GDP grows at 11% and real GDP at 7%, the GDP deflator has risen by about:
   (a) 18% (b) 7% (c) 4% (d) 11%
   **Answer: (c).**
4. Which one of the following is NOT included in GDP?
   (a) Rent from owner-occupied houses (imputed) (b) Services of a housewife at home (c) Production of food grains for self-consumption by farmers (d) Government services
   **Answer: (b).**
5. India's GNP is less than its GDP because:
   (a) Depreciation is high (b) Indirect taxes exceed subsidies (c) Net factor income from abroad is negative (d) Remittances are counted as outflows
   **Answer: (c).**

**Mains (GS3, 150 words, 10 marks)**
"Distinguish between GDP and GNP. Why is India's GNP lower than its GDP, and what does this tell us about its economy?"

Answer skeleton:
- **Intro:** define both; domestic territory vs normal residents.
- **Body 1:** the link: GNP = GDP + NFIA; what NFIA includes and excludes (remittances are transfers).
- **Body 2:** India's case: 2025-26 GNI ₹342 lakh crore vs GDP ₹346 lakh crore; outflow of profits, dividends and interest to foreign investors and lenders.
- **Body 3:** meaning: India is a net importer of capital (FDI, FPI, ECBs); growth partly funded from abroad; a future need to earn more from Indian investments abroad.
- **Conclusion:** the gap is normal for a capital-importing developing economy; track it as outward investment grows.

## 13. Links to other topics
- **Ch 6 Part B (eco-06b):** how GDP is estimated in India, GVA, and GDP vs welfare.
- **Ch 3 Inflation:** the GDP deflator next to CPI and WPI.
- **Ch 11 BoP (eco-11a):** primary income is the NFIA in the current account.
- **Ch 9 Public finance:** deficits and debt are measured as % of GDP.

## 14. Refresh flags
- Annual estimates: first advance estimates in early January, second advance estimates with Q3 at the end of February, provisional estimates at the end of May or early June.
- Quarterly GDP comes out about two months after each quarter ends (end of February, May, August, November).
