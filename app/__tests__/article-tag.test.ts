import { tagArticle } from '@/core/article-tag';
import { TAG_TERMS } from '@/content/tag-terms';
import { topic } from '@/content/syllabus';

jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));

/** Real stories from December 2026 (headline, gist in our words) and the topics an aspirant would file each under. */
const STORIES: [string, string, string[]][] = [
  ['Knowledge Nugget | India gets its first rare earth permanent magnets (REPMs) plant: Why does it matter?', '', ['GS1.GEO.12', 'GS1.GEO.11', 'GS3.ECO.10']],
  ['UPSC Key: Cyber attack, Himalayan ibex, and Rare earth magnets', '', ['GS3.SEC.04', 'GS1.GEO.12', 'PRE.ENV.01']],
  ['Bad blood', 'A Chhattisgarh tribal protest over Adivasi self-government, forest rights and displacement safeguards.', ['GS1.SOC.13', 'GS2.CON.09']],
  ['Delhi to Brussels, a turning point in EU-India ties', 'A trade deal and security and research ties, with regulatory barriers deciding its impact.', ['GS2.IR.02']],
  ['Dilemma of a national judicial service', 'A proposed All India Judicial Service balances uniform recruitment against capacity, state autonomy and judicial independence.', ['GS2.STR.05']],
  ['Approaches to private higher education', 'Debate on expanding private higher education with conditions to protect equity and public institutions.', ['GS2.GOV.06']],
  ['A missed chance for electoral reform', 'Seat expansion revives debate on proportional representation and electoral fairness.', ['GS2.STR.08']],
  ['India’s trade turn', 'Recent trade agreements show India moving toward bilateral deals with Western partners.', ['GS2.IR.02', 'GS3.ECO.09']],
  ['Delimitation tangle: Why 50% increase in House seats may run into maths hurdles', 'A proposed 50% rise in seats faces rounding and statutory obstacles.', ['GS2.STR.08', 'GS2.CON.06']],
  ['India gets the certainty it needs, but that may not mean lower US tariffs', 'An interim US trade deal offers tariff predictability, but actual duties, market access and bargaining power remain unclear.', ['GS3.ECO.09', 'GS2.IR.03', 'GS2.IR.02']],
  ['Workers’ safety first: Mine tragedy calls for reform', 'The Chinakuri mine explosion exposes gaps in safety preparedness, rescue access and accountability.', ['GS3.DM.01', 'GS3.ECO.03', 'GS1.GEO.12']],
  ['Pact with EU will open new chapter for manufacturing in India', 'The India-EU trade pact offers preferential market access and industrial cooperation.', ['GS3.ECO.10', 'GS3.ECO.09', 'GS2.IR.02']],
  ['Mumbaikars ‘adjust’. Why won’t the city’s planners?', 'Mumbai’s dust and transport choices call for representative air monitoring and coordinated pollution control.', ['GS3.ENV.03', 'GS1.SOC.05']],
  ['How nitrogen fuelled boom in population, urbanisation', 'Industrial nitrogen fixation transformed food production, enabling population growth and urbanisation.', ['GS1.SOC.03', 'GS1.SOC.05', 'GS3.AGR.02']],
  ['New government in Israel: Easy wins, hard questions and an image to repair', 'Israel’s new government faces decisions on domestic reform, Gaza and Iran that will shape regional stability.', ['GS2.IR.03']],
  ['Ports in a storm', 'Sagarmala 2.0 raises questions about port capacity, State financing, and infrastructure returns.', ['GS3.ECO.11']],
  ['Made in India, powered by foreign defence technology', 'Defence manufacturing progress shows the need to control critical technologies while managing foreign dependence.', ['GS3.SCI.02', 'GS3.ECO.10', 'GS3.SEC.07']],
  ['Extent of India’s primary healthcare', 'Primary care spending figures hide household medicine costs, raising questions about quality, insurance, and continuity.', ['GS2.GOV.05']],
  ['Why the RBI may raise rates further', 'The RBI’s rate increase reflects currency defence, liquidity growth, and inflation risks in monetary policy.', ['GS3.ECO.05']],
  ['Article 21 and the expanding scope of fairness', 'The Supreme Court’s recognition of victims’ fair trial rights expands Article 21’s procedural fairness protections.', ['GS2.CON.03']],
  ['ICC trial under way as Duterte faces fallout from his bloody war on drugs', 'The trial examines alleged crimes against humanity and the ICC’s jurisdiction after the Philippines left the Rome Statute.', ['GS2.IR.05']],
  ['India’s price-sensitive market in need of a pocket-friendly green aviation', 'A draft sustainable aviation fuel policy aims to support production and demand while managing transition costs.', ['GS3.ENV.07', 'GS3.ECO.11']],
  ['Population Policy Needs Clarity, Not Coercion', 'A former Census Commissioner argues fertility is now below replacement level, so coercive measures like the two-child norm do more harm than good.', ['GS1.SOC.03']],
  ['India’s Young Women: Neither Learning Nor Earning', 'An analysis of PLFS 2025 finds a very large gender gap in youth who are neither in education, employment nor training.', ['GS1.SOC.02', 'GS3.ECO.03']],
  ['Ministry Disputes Report on VB-G RAM G Jobs', 'The Rural Development Ministry rejects a protest group’s figures on average work days under the scheme that replaced MGNREGA.', ['GS2.GOV.03', 'GS3.ECO.03']],
  ['Chennai Braces for a Harsh Summer', 'After weak monsoons, Chennai began alternate-day water supply, and the article links the shortage to encroachment on tanks and dependence on Krishna water.', ['GS1.GEO.07', 'GS1.SOC.05', 'GS1.GEO.11', 'GS1.GEO.09']],
  ['Hackers Steal ₹92 Crore From Bank of Maharashtra', 'Police say attackers breached the bank’s systems, manipulated approval roles and OTPs, and moved money through many transactions.', ['GS3.SEC.04', 'GS3.ECO.05']],
  ['Rajnath to Hold Defence Talks With Egyptian Counterpart', 'Rajnath Singh will meet Egypt’s defence minister to expand defence-industrial ties and security cooperation.', ['GS2.IR.02', 'GS3.SEC.07']],
  ['West Bengal Draft SSR Roll Lists 6.85 Crore Voters', 'West Bengal’s draft electoral roll after the special summary revision lists 6.85 crore electors. Over 91 lakh names were deleted during the earlier SIR.', ['GS2.STR.08']],
  ['Lok Sabha debates Constitution (132nd Amendment) and Delimitation (Second) Bills, 2026', 'Proposes a 50% seat increase using the 2011 Census as baseline.', ['GS2.STR.01', 'GS2.CON.05', 'GS2.STR.08']],
  ['India’s real GDP grows 7.9% in Q2 FY27', 'Growth was led by manufacturing and investment, ahead of an RBI rate review.', ['GS3.ECO.01']],
  ['SC declines interim stay on Vande Mataram recitation protocol', 'Relies on the Bijoe Emmanuel precedent against penalisation.', ['GS2.CON.03', 'GS2.STR.05', 'GS2.CON.04']],
  ['PRS flags worsening state finances', 'Combined state expenditure reaches Rs 68.8 lakh crore as revenue deficits widen.', ['GS3.ECO.04']],
  ['IMD reports 2026 El Niño peaked at record +2.46°C', 'Peak came in November; the event is likely to persist till April 2027.', ['GS1.GEO.05', 'GS1.GEO.07']],
  ['SC directs banks to release frozen cyber-fraud funds', 'Funds are due within 48 hours of refund orders; RBI urged to tighten liability norms.', ['GS3.SEC.04', 'GS3.ECO.05']],
  ['Delhi Jal Board opens nanobubble wastewater plant at Defence Colony drain', 'Aims to raise dissolved oxygen and help clean the Yamuna.', ['GS3.ENV.03', 'GS1.GEO.09']],
  ['No AI Companions, No Algorithmic Feeds: NCPCR’s Draft Framework to Regulate Children’s Online Platforms', 'The draft would switch off algorithmic feeds for under-18s, and AI chatbots for ages 13 to 15.', ['GS2.GOV.04', 'GS3.SCI.03', 'GS3.SEC.03']],
  ['India and Belgium Upgrade Ties to a Strategic Partnership', 'The upgrade came a day after the India–EU FTA was signed.', ['GS2.IR.02']],
  ['Rabi Crops Face a Bigger El Niño Threat as Farm Stress Deepens', 'Low reservoir storage and a warm winter threaten the Rabi season. Rain-fed crops like chana and jowar face the sharpest sowing declines.', ['GS3.AGR.01', 'GS1.GEO.05', 'GS1.GEO.14']],
  ['Canada Commits $250 Billion FDI in India over 15 Years under the CEPA', 'Canada’s pledge is the largest investment commitment in any Indian trade deal.', ['GS3.ECO.09', 'GS2.IR.02']],
  ['Kalashnikov for India: The Making of the AK-203', 'The first fully indigenous AK-203 from an Indo-Russian JV was handed over, with indigenous content rising to 100%.', ['GS3.SCI.02', 'GS3.SEC.07']],
  ['Only a Quarter of 657 ‘Antiquities’ Returned by the US Are Genuine: ASI Report', 'ASI found only a little over 160 of the returned objects qualify as antiquities under the 1972 Act.', ['GS1.ART.02', 'GS1.ART.12', 'GS1.ART.04']],
  ['Good Governance Week and ‘Prashasan Gaon Ki Ore’ Campaign 2026', 'The campaign runs in about 800 districts, focusing on grievance redressal and special camps.', ['GS2.GOV.08', 'GS2.GOV.01']],
  ['Aditya-L1’s VELC Sheds Light on Coronal Mass Ejection Expansion', 'The findings improve space-weather forecasting.', ['GS3.SCI.04']],
  ['Four Climate-Resilient Wheat Varieties from ARI, Pune', 'Four heat-tolerant wheat varieties were developed, three notified for commercial cultivation.', ['GS3.AGR.02', 'GS1.GEO.14', 'GS3.AGR.01']],
];

/** A second set, collected after the word list was written, to check it on stories it was not tuned to. */
const FRESH: [string, string, string[]][] = [
  ['Israel’s coalition crisis exposes the logic of apartheid', 'The coalition crisis links Arab political exclusion and occupation to the wider conflict over Palestinian rights and statehood.', ['GS2.IR.03']],
  ['Can evening courts solve pendency?', 'A proposed evening courts pilot raises questions about cutting judicial pendency without hurting adjudication quality.', ['GS2.STR.05']],
  ['The problem of stagnant real wages', 'Stagnant real wages fuel debate over corporate investment, worker bargaining power, and state intervention in the labour market.', ['GS3.ECO.03']],
  ['The limits of directly elected mayors in India', 'Direct mayoral elections and council conflicts show why functions and authority must be devolved to city governments.', ['GS2.STR.07']],
  ['The untapped potential of India-Nepal economic ties', 'India’s economic package for Nepal offers opportunities in cross-border power trade and connectivity.', ['GS2.IR.01']],
  ['Decoding the general purpose bonds: RBI’s proposed new funding for banks', 'The bonds could diversify bank funding as the credit-deposit growth gap widens.', ['GS3.ECO.05']],
  ['A reset with Canada, a wider global outreach', 'India’s reset with Canada and broader trade outreach reflect efforts to diversify partnerships.', ['GS2.IR.02']],
  ['Livestock sector success needs more open markets', 'Rising feed costs threaten livestock and fisheries, making imports and agricultural technology important.', ['GS3.AGR.07']],
  ['The tragedy of Mitteleuropa and Delhi’s blind spot', 'India’s renewed engagement with Central Europe raises issues of sovereignty and regional security dilemmas.', ['GS2.IR.02', 'GS2.IR.03']],
  ['Paradox of Indian aviation: Booming market, failing airlines', 'Repeated airline failures reveal structural pressures and passenger risks.', ['GS3.ECO.11']],
  ['India’s diaspora is a source of remittances. But it’s not yet an asset', 'India has struggled to tap diaspora investment and expertise beyond remittances.', ['GS2.IR.04']],
  ['The missing last mile in our welfare projects', 'Uneven health and education outcomes point to last-mile implementation gaps.', ['GS2.GOV.01', 'GS2.GOV.03']],
  ['SC allows Bilkis Bano to be heard: What rights does a victim have in a criminal trial?', 'The order underlines victims’ right to take part in criminal proceedings.', ['GS2.CON.03', 'GS2.STR.05']],
  ['Kimberley Process Plenary in New Delhi Closes India’s 2026 Chairship', 'The plenary adopted four administrative decisions on conflict diamonds and passed the chair to Ghana.', ['GS2.IR.05', 'GS2.IR.02']],
  ['Six Years after the Farmers’ Protests, Why MSP Is Still Not a Legal Right', 'Six committees since 2004 have not produced an enforceable right against selling below MSP.', ['GS3.AGR.03']],
  ['NASA’s Roman Space Telescope Releases First Images', 'Early images include the Carina Nebula and the Milky Way’s centre.', ['GS3.SCI.04']],
  ['Ground-Level Ozone Reaches Toxic Levels across Most of India', 'Ozone forms from NOx and VOCs under sunlight and heat, and NCAP does not target it.', ['GS3.ENV.03']],
  ['Decoding VIP Security: Who Gets Protection, How Much, and Who Decides', 'MHA and State governments decide VIP cover on IB and R&AW inputs.', ['GS3.SEC.07']],
  ['Tirumala’s Ancient Inscriptions: ASI’s Documentation Halted by the Temple Trust', 'TTD paused ASI’s documentation of over 750 inscriptions.', ['GS1.ART.02', 'GS1.ART.04', 'GS1.ART.12']],
  ['National Overseas Scholarship Scheme for ST Students: 20 Awards a Year for Study Abroad', 'The Tribal Affairs ministry’s scheme offers awards for STs and PVTGs.', ['GS2.GOV.03', 'GS2.GOV.06', 'GS1.SOC.13']],
  ['India’s DEEP, FAIR and FAST Proposals at the Miami G20', 'India put forward three voluntary ideas on reforms, sovereign credit ratings and cheaper remittances.', ['GS2.IR.02', 'GS2.IR.05']],
  ['AI’s immense promise is matched by its growing perils', 'AI’s benefits in health and defence weighed against autonomous agents, surveillance, bias and job loss.', ['GS3.SCI.03']],
  ['November 2026 PLFS: What Participation and Unemployment Measure', 'Higher LFPR and WPR in November show more people in the labour force and at work.', ['GS3.ECO.03']],
  ['RBI’s New Rules for Business Correspondent Banking Outlets', 'New rules separate outlets which can count a rural centre as banked from those which offer limited digital services.', ['GS3.ECO.05']],
  ['India’s Estimated Cost-Effectiveness Threshold per QALY', 'A national study estimated a base threshold per additional quality-adjusted life year, a benchmark for health spending.', ['GS2.GOV.05']],
  ['India and Qatar Conclude Bilateral Investment Agreement Talks', 'India and Qatar marked the end of negotiations at the second Joint Task Force on Investment.', ['GS2.IR.02']],
  ['PM Vishwakarma Evaluation: What Artisans Reported and What It Can Show', 'Most beneficiaries saw higher productivity and income.', ['GS2.GOV.03', 'GS2.GOV.01', 'GS1.ART.12']],
  ['Gangadeen Judgment: Supreme Court Sets Aside Five Bail Grants', '', ['GS2.STR.05', 'GS2.CON.03']],
  ['Jammu and Kashmir Assembly Nominations: What the Reorganisation Act Provides', '', ['GS2.STR.02', 'GS2.CON.09', 'GS1.POST.05']],
  ['ISRO Tests Two-Stage Main Parachute for Gaganyaan', '', ['GS3.SCI.04']],
];

const top3 = (t: string, b: string) => tagArticle(t, b).filter((x) => x.id.startsWith('GS')).map((x) => x.id);

test('every topic in the word list exists', () => {
  expect(Object.keys(TAG_TERMS).filter((id) => !topic(id))).toEqual([]);
});

const miss = (set: typeof STORIES) => set.filter(([t, b, want]) => !top3(t, b).some((x) => want.includes(x))).map(([t, b]) => `${t} -> ${top3(t, b).join(', ') || 'nothing'}`);

test('real stories land on the topics an aspirant would file them under', () => {
  expect(miss(STORIES)).toEqual([]);
});

test('fresh stories: at least three in four are placed, and a miss says nothing rather than something wrong', () => {
  const m = miss(FRESH);
  expect(m.length / FRESH.length).toBeLessThan(0.25);
  expect(m.filter((x) => !x.endsWith('nothing'))).toEqual([]);
});

test('capitals matter for short forms, plurals and endings match, and the optionals follow the choice', () => {
  const ids = (t: string, o?: string[]) => tagArticle(t, '', { optionals: o }).map((x) => x.id);
  expect(ids('Who said it? The camp was a ham sandwich, sir')).toEqual([]); // not WHO, HAM or SIR
  expect(ids('Secularism in the classroom')).toContain('GS1.SOC.10');
  expect(ids('Non-Aligned Movement at 65')).not.toContain('PSIR2.B.02');
  expect(ids('Non-Aligned Movement at 65', ['PSIR'])).toContain('PSIR2.B.02');
  expect(tagArticle('RBI holds repo rate', '')[0]).toMatchObject({ id: 'GS3.ECO.05', hits: ['repo rate', 'RBI'] });
});

test('a full article: one passing mention does not make a link', () => {
  const body = 'The Reserve Bank kept the repo rate steady as inflation eased. The monetary policy committee voted to hold. ' + 'Growth held up across the quarter and officials were calm. '.repeat(30) + 'A tiger was mentioned once.';
  const ids = tagArticle('Reserve Bank holds the repo rate', body).map((x) => x.id);
  expect(ids[0]).toBe('GS3.ECO.05');
  expect(ids).not.toContain('PRE.ENV.01');
});
