/** Starter cards, from the hub and revision-deck prototypes. They join the deck as new cards on first open. */
import type { Card } from '@/core/deck';

export const STARTER_CARDS: Omit<Card, 'due'>[] = [
  {
    "id": "c1",
    "src": "theme",
    "paper": "GS2",
    "sj": "Polity",
    "q": "Which Article lets the President promulgate ordinances when Parliament is not in session?",
    "a": "Article 123. Governors have the same power under Article 213."
  },
  {
    "id": "c2",
    "src": "theme",
    "paper": "PSIR",
    "sj": "PSIR · Theory",
    "q": "Who wrote A Theory of Justice (1971), and what is the \"veil of ignorance\"?",
    "a": "John Rawls. People choose principles of justice without knowing their own place in society, so the rules come out fair."
  },
  {
    "id": "c3",
    "src": "theme",
    "paper": "GS1",
    "sj": "History",
    "q": "When was the Indian National Congress founded, and who presided over its first session?",
    "a": "December 1885, in Bombay. W. C. Bonnerjee presided."
  },
  {
    "id": "c4",
    "src": "theme",
    "paper": "GS3",
    "sj": "Economy",
    "q": "What does the RBI’s Monetary Policy Committee decide, and how many members does it have?",
    "a": "It sets the policy repo rate. Six members: three from the RBI, three appointed by the Government."
  },
  {
    "id": "c5",
    "src": "theme",
    "paper": "PSIR",
    "sj": "PSIR · IR",
    "q": "Which school of IR did Kenneth Waltz found with Theory of International Politics (1979)?",
    "a": "Neorealism, or structural realism. State behaviour is shaped by the anarchic structure of the international system."
  },
  {
    "id": "c6",
    "src": "theme",
    "paper": "GS1",
    "sj": "Geography",
    "q": "Which is the longest river of peninsular India?",
    "a": "The Godavari, about 1,465 km, rising at Trimbakeshwar in Maharashtra."
  },
  {
    "id": "c7",
    "src": "theme",
    "paper": "STAT",
    "sj": "Statistics · Paper I",
    "q": "What does the Central Limit Theorem say?",
    "a": "For independent, identically distributed values with finite variance, the mean of a large sample is approximately normally distributed, whatever the shape of the original distribution."
  },
  {
    "id": "r01",
    "src": "theme",
    "paper": "GS2",
    "sj": "Theme · federalism",
    "q": "Which Article lets the President set up an Inter-State Council?",
    "a": "Article 263. A permanent Council was set up in 1990 on the Sarkaria Commission’s advice."
  },
  {
    "id": "r02",
    "src": "theme",
    "paper": "GS2",
    "sj": "Theme · federalism",
    "q": "Which Schedule holds the Union, State and Concurrent Lists?",
    "a": "The Seventh Schedule, under Article 246."
  },
  {
    "id": "r03",
    "src": "theme",
    "paper": "PSIR",
    "sj": "Theme · federalism",
    "q": "Who called the Indian Constitution “quasi-federal”?",
    "a": "K. C. Wheare: a unitary state with subsidiary federal features, rather than a federal state with unitary features."
  },
  {
    "id": "r04",
    "src": "theme",
    "paper": "GS3",
    "sj": "Theme · inflation, RBI",
    "q": "Which index does the RBI’s inflation target use?",
    "a": "Headline CPI (Combined), released by the NSO. Target 4%, band 2% to 6%."
  },
  {
    "id": "r05",
    "src": "theme",
    "paper": "GS3",
    "sj": "Theme · inflation, RBI",
    "q": "What is the repo rate?",
    "a": "The rate at which the RBI lends short-term money to banks against government securities."
  },
  {
    "id": "r06",
    "src": "theme",
    "paper": "STAT",
    "sj": "Theme · inflation, RBI",
    "q": "Laspeyres vs Paasche price index: what weights does each use?",
    "a": "Laspeyres weights by base-year quantities; Paasche by current-year quantities. Laspeyres tends to overstate price rise."
  },
  {
    "id": "r07",
    "src": "theme",
    "paper": "GS2",
    "sj": "Theme · neighbours",
    "q": "Who brokered the Indus Waters Treaty, and when was it signed?",
    "a": "The World Bank, in 1960. India put the treaty in abeyance in April 2025."
  },
  {
    "id": "r08",
    "src": "theme",
    "paper": "GS2",
    "sj": "Theme · neighbours",
    "q": "Which seven countries are in BIMSTEC?",
    "a": "Bangladesh, Bhutan, India, Myanmar, Nepal, Sri Lanka and Thailand."
  },
  {
    "id": "r09",
    "src": "theme",
    "paper": "PSIR",
    "sj": "Theme · neighbours",
    "q": "What is the Gujral Doctrine?",
    "a": "Five principles for India’s smaller neighbours (1996): India gives without asking for reciprocity, with non-interference and respect for sovereignty."
  },
  {
    "id": "r10",
    "src": "theme",
    "paper": "GS4",
    "sj": "Theme · federalism",
    "q": "Name the seven Nolan principles of public life.",
    "a": "Selflessness, integrity, objectivity, accountability, openness, honesty, leadership."
  },
  {
    "id": "r11",
    "src": "ncert",
    "paper": "GS1",
    "sj": "NCERT · India: Physical Environment (XI)",
    "q": "How many states does the Tropic of Cancer pass through?",
    "a": "Eight: Gujarat, Rajasthan, Madhya Pradesh, Chhattisgarh, Jharkhand, West Bengal, Tripura and Mizoram."
  },
  {
    "id": "r12",
    "src": "ncert",
    "paper": "GS1",
    "sj": "NCERT · India: Physical Environment (XI)",
    "q": "Which is the highest peak of the Western Ghats?",
    "a": "Anamudi, about 2,695 m, in the Anaimalai Hills of Kerala."
  },
  {
    "id": "r13",
    "src": "ncert",
    "paper": "GS1",
    "sj": "NCERT · Themes in Indian History I (XII)",
    "q": "Who first deciphered Brahmi, and when?",
    "a": "James Prinsep, in 1838."
  },
  {
    "id": "r14",
    "src": "ncert",
    "paper": "GS1",
    "sj": "NCERT · Themes in Indian History I (XII)",
    "q": "Which Harappan site has a dockyard?",
    "a": "Lothal, in Gujarat."
  },
  {
    "id": "r15",
    "src": "ncert",
    "paper": "GS2",
    "sj": "NCERT · Indian Constitution at Work (XI)",
    "q": "Which Amendment added Fundamental Duties?",
    "a": "The 42nd Amendment, 1976, on the Swaran Singh Committee’s advice. They sit in Part IVA, Article 51A."
  },
  {
    "id": "r16",
    "src": "ncert",
    "paper": "GS3",
    "sj": "NCERT · Indian Economic Development (XI)",
    "q": "Which crop and region gained most from the early Green Revolution?",
    "a": "Wheat, in Punjab, Haryana and western Uttar Pradesh."
  },
  {
    "id": "r17",
    "src": "ncert",
    "paper": "STAT",
    "sj": "NCERT · Statistics for Economics (XI)",
    "q": "Which average is not pulled by extreme values?",
    "a": "The median (the mode too). The mean is pulled toward outliers."
  },
  {
    "id": "r18",
    "src": "ncert",
    "paper": "GS3",
    "sj": "NCERT · Biology (XII)",
    "q": "Which biodiversity hotspots cover parts of India?",
    "a": "Four: the Himalaya, Indo-Burma, Western Ghats and Sri Lanka, and Sundaland (the Nicobar Islands)."
  },
  {
    "id": "r19",
    "src": "ncert",
    "paper": "GS1",
    "sj": "NCERT · Fundamentals of Physical Geography (XI)",
    "q": "Which way does the Coriolis force turn winds in the northern hemisphere?",
    "a": "To the right. In the southern hemisphere, to the left."
  },
  {
    "id": "r20",
    "src": "quiz",
    "paper": "GS2",
    "sj": "Quiz · Polity",
    "q": "Which Schedule holds the anti-defection law, and which Amendment added it?",
    "a": "The Tenth Schedule, added by the 52nd Amendment in 1985."
  },
  {
    "id": "r21",
    "src": "quiz",
    "paper": "GS2",
    "sj": "Quiz · Polity",
    "q": "How long can the Rajya Sabha hold a Money Bill?",
    "a": "14 days. After that it is deemed passed by both Houses."
  },
  {
    "id": "r22",
    "src": "quiz",
    "paper": "PSIR",
    "sj": "Quiz · PSIR",
    "q": "Who wrote “Two Concepts of Liberty”, and what are the two?",
    "a": "Isaiah Berlin (1958): negative liberty, freedom from interference, and positive liberty, being one’s own master."
  },
  {
    "id": "r23",
    "src": "quiz",
    "paper": "STAT",
    "sj": "Quiz · Statistics",
    "q": "If A and B are independent, what is P(A and B)?",
    "a": "P(A) × P(B)."
  },
  {
    "id": "r24",
    "src": "quiz",
    "paper": "GS3",
    "sj": "Quiz · Economy",
    "q": "Who releases the Wholesale Price Index?",
    "a": "The Office of the Economic Adviser, DPIIT, Ministry of Commerce and Industry."
  },
  {
    "id": "r25",
    "src": "quiz",
    "paper": "GS1",
    "sj": "Quiz · Modern history",
    "q": "Who founded the Satyashodhak Samaj, and when?",
    "a": "Jyotirao Phule, in 1873."
  },
  {
    "id": "r26",
    "src": "quiz",
    "paper": "STAT",
    "sj": "Quiz · Statistics",
    "q": "What is a Type I error?",
    "a": "Rejecting a null hypothesis that is true. Its probability is the significance level, α."
  },
  {
    "id": "r27",
    "src": "news",
    "paper": "GS3",
    "sj": "News · agriculture",
    "q": "Under PM Fasal Bima Yojana, what premium does a farmer pay for kharif crops?",
    "a": "2% of the sum insured. Rabi 1.5%; commercial and horticultural crops 5%."
  },
  {
    "id": "r28",
    "src": "news",
    "paper": "GS2",
    "sj": "News · Finance Commission",
    "q": "Who chairs the 16th Finance Commission, and which years does it cover?",
    "a": "Arvind Panagariya; its award covers 2026–27 to 2030–31. Finance Commissions come from Article 280."
  },
  {
    "id": "r29",
    "src": "news",
    "paper": "GS3",
    "sj": "News · climate",
    "q": "What is India’s 2030 target for the emissions intensity of GDP?",
    "a": "45% below the 2005 level, in the updated NDC of 2022."
  },
  {
    "id": "r30",
    "src": "news",
    "paper": "GS2",
    "sj": "News · IR",
    "q": "Where is the International Solar Alliance headquartered?",
    "a": "Gurugram, Haryana. It was launched by India and France at COP21 in 2015."
  },
  {
    "id": "r31",
    "src": "news",
    "paper": "GS3",
    "sj": "News · climate",
    "q": "By when has India pledged net zero?",
    "a": "2070, announced at COP26 in Glasgow, 2021."
  },
  {
    "id": "r32",
    "src": "theme",
    "paper": "GS1",
    "sj": "Theme · monsoon",
    "q": "Which winds bring the north-east monsoon rain to Tamil Nadu?",
    "a": "The retreating (north-east) monsoon, October to December, picking up moisture over the Bay of Bengal."
  },
  {
    "id": "r33",
    "src": "ncert",
    "paper": "GS1",
    "sj": "NCERT · India: Physical Environment (XI)",
    "q": "What are the “Kalbaisakhi”?",
    "a": "Evening thunderstorms with squalls over West Bengal and Assam in the hot season."
  },
  {
    "id": "r34",
    "src": "quiz",
    "paper": "PSIR",
    "sj": "Quiz · PSIR",
    "q": "Which thinker wrote of the “iron law of oligarchy”?",
    "a": "Robert Michels, in Political Parties (1911)."
  }
];
