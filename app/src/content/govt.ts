/**
 * Government sources: what to read and where it lands in the syllabus. Links are the official ones
 * (indiabudget.gov.in, pib.gov.in, publicationsdivision.nic.in, darpg.gov.in). Topic tags here are the
 * starting point; "Map to syllabus" asks Claude for the full mapping, saved like a mapped article.
 */
export type GovtKind = 'survey' | 'budget' | 'arc' | 'yojana';
export interface GovtDoc {
  id: string;
  kind: GovtKind;
  title: string;
  url: string;
  /** Official PDF Claude can read directly. */
  pdf?: string;
  topics: string[];
  year?: string;
}

const ES = 'https://www.indiabudget.gov.in/economicsurvey/doc/eschapter/';
const es = (n: string, title: string, topics: string[]): GovtDoc => ({
  id: 'es26-' + n,
  kind: 'survey',
  title,
  url: ES + `echap${n}.pdf`,
  pdf: ES + `echap${n}.pdf`,
  topics: [...topics, 'PRE.CUR.05'],
  year: '2025-26',
});

export const SURVEY: GovtDoc[] = [
  es('01', 'State of the economy: pushing the growth frontier', ['GS3.ECO.01', 'GS3.ECO.02']),
  es('02', 'Fiscal developments: anchoring stability through credible consolidation', ['GS3.ECO.04', 'GS3.ECO.08']),
  es('03', 'Monetary management and financial intermediation', ['GS3.ECO.05', 'GS3.ECO.07']),
  es('04', 'External sector: playing the long game', ['GS3.ECO.09', 'GS2.IR.03']),
  es('05', 'Inflation: tamed and anchored', ['GS3.ECO.06']),
  es('06', 'Agriculture and food management', ['GS3.AGR.01', 'GS3.AGR.03', 'GS3.AGR.04']),
  es('07', 'Services: from stability to new frontiers', ['GS3.ECO.01', 'GS3.ECO.03']),
  es('08', 'Industry’s next leap: structural transformation and global integration', ['GS3.ECO.10', 'GS3.ECO.09']),
  es('09', 'Investment and infrastructure', ['GS3.ECO.11', 'GS3.ECO.12']),
  es('10', 'Environment and climate change', ['GS3.ENV.04', 'GS3.ENV.07']),
  es('11', 'Education and health: what works and what’s next', ['GS2.GOV.05', 'GS2.GOV.06']),
  es('12', 'Employment and skill development', ['GS3.ECO.03', 'GS2.GOV.06']),
  es('13', 'Rural development and social progress', ['GS2.GOV.03', 'GS1.SOC.04']),
  es('14', 'Evolution of the AI ecosystem in India', ['GS3.SCI.03']),
  es('15', 'Urbanisation: making India’s cities work', ['GS1.SOC.05', 'GS2.STR.07']),
  es('16-1', 'From import substitution to strategic resilience', ['GS3.ECO.10', 'GS3.ECO.09']),
  es('16-2', 'Building strategic resilience: state, private sector and citizens', ['GS3.ECO.10', 'GS2.GOV.01']),
];

export const BUDGET: GovtDoc[] = [
  {
    id: 'bud27-speech',
    kind: 'budget',
    title: 'Union Budget 2026-27: Budget speech',
    url: 'https://www.indiabudget.gov.in/doc/budget_speech.pdf',
    pdf: 'https://www.indiabudget.gov.in/doc/budget_speech.pdf',
    topics: ['GS3.ECO.04', 'GS3.ECO.08', 'PRE.CUR.05', 'PRE.CUR.01'],
    year: '2026-27',
  },
  {
    id: 'bud27-glance',
    kind: 'budget',
    title: 'Union Budget 2026-27: Budget at a glance',
    url: 'https://www.indiabudget.gov.in/doc/Budget_at_Glance/budget_at_a_glance.pdf',
    pdf: 'https://www.indiabudget.gov.in/doc/Budget_at_Glance/budget_at_a_glance.pdf',
    topics: ['GS3.ECO.04', 'PRE.CUR.05'],
    year: '2026-27',
  },
];

const DARPG = 'https://darpg.gov.in/';
const arc = (n: number, title: string, year: string, topics: string[]): GovtDoc => ({
  id: 'arc2-' + n,
  kind: 'arc',
  title: `${n}. ${title}`,
  url: DARPG,
  topics,
  year,
});
/** The Second Administrative Reforms Commission's 15 reports (2006–2009). */
export const ARC: GovtDoc[] = [
  arc(1, 'Right to Information: Master key to good governance', '2006', ['GS4.ETH.18', 'GS2.GOV.08']),
  arc(2, 'Unlocking human capital: entitlements and governance (NREGA)', '2006', ['GS2.GOV.03', 'GS3.ECO.03']),
  arc(3, 'Crisis management: from despair to hope', '2006', ['GS3.DM.01']),
  arc(4, 'Ethics in governance', '2007', ['GS4.ETH.13', 'GS4.ETH.14', 'GS4.ETH.20']),
  arc(5, 'Public order: justice for each, peace for all', '2007', ['GS3.SEC.07', 'GS2.GOV.01']),
  arc(6, 'Local governance', '2007', ['GS2.STR.07', 'GS2.CON.06']),
  arc(7, 'Capacity building for conflict resolution: friction to fusion', '2008', ['GS3.SEC.01', 'GS2.CON.09']),
  arc(8, 'Combating terrorism', '2008', ['GS3.SEC.06', 'GS3.SEC.02']),
  arc(9, 'Social capital: a shared destiny', '2008', ['GS2.GOV.02']),
  arc(10, 'Refurbishing of personnel administration', '2008', ['GS2.GOV.09', 'GS4.ETH.07']),
  arc(11, 'Promoting e-governance: the smart way forward', '2008', ['GS2.GOV.08', 'GS3.SCI.03']),
  arc(12, 'Citizen-centric administration: the heart of governance', '2009', ['GS4.ETH.19', 'GS2.GOV.08']),
  arc(13, 'Organisational structure of Government of India', '2009', ['GS2.STR.04']),
  arc(14, 'Strengthening financial management systems', '2009', ['GS3.ECO.04', 'GS2.STR.09']),
  arc(15, 'State and district administration', '2009', ['GS2.STR.02', 'GS2.GOV.01']),
];

export const YOJANA_HOME = 'https://www.publicationsdivision.nic.in/journals/';
export const PIB_HOME = 'https://www.pib.gov.in/';
export const isPib = (url?: string) => !!url && /^https:\/\/(www\.)?pib\.gov\.in\//i.test(url);

/** A Yojana article you paste in gets a stable link of its own, so it saves and revises like any note. */
export const yojanaUrl = (month: string, title: string) =>
  `${YOJANA_HOME}?issue=${encodeURIComponent(
    month +
      '-' +
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 40),
  )}`;

export const GOVT_LABEL: Record<GovtKind | 'pib', string> = {
  survey: 'Economic Survey',
  budget: 'Union Budget',
  arc: '2nd ARC',
  yojana: 'Yojana',
  pib: 'PIB',
};
