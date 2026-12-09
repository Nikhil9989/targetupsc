/**
 * GS IV case studies for the drill. Original cases in the shape UPSC sets (a role, a situation with competing
 * pulls, two or three parts to answer), each with a model breakdown: stakeholders, values in conflict,
 * options weighed, the course of action in order, and what to cite. The model is one strong answer, not the
 * only one; the drill asks you to produce yours first and then compare (generation before feedback).
 */
import type { AwQuestion } from './answers';

export interface EthCase {
  id: string;
  title: string;
  role: string;
  text: string;
  asks: string[];
  stakeholders: { who: string; stake: string }[];
  issues: { v: string; why: string }[];
  options: { o: string; pro: string; con: string }[];
  best: number;
  course: string[];
  cite: { name: string; line: string }[];
  values: string[];
  topics: string[];
}

/** Values and tensions to pick from in the drill (the GS IV vocabulary). */
export const VALUE_BANK = [
  'Integrity',
  'Impartiality',
  'Objectivity',
  'Accountability',
  'Transparency',
  'Compassion',
  'Empathy',
  'Rule of law',
  'Public interest',
  'Conflict of interest',
  'Probity',
  'Courage of conviction',
  'Loyalty',
  'Duty of care',
  'Justice and fairness',
  'Non-partisanship',
  'Confidentiality',
  'Dedication to public service',
  'Sustainability',
  'Professional ethics',
];

export const CASES: EthCase[] = [
  {
    id: 'e01',
    title: 'Tankers and the MLA',
    role: 'District Collector',
    text: 'Your district is in its third drought year. Water tankers are short. The local MLA asks you, in front of your staff, to send the first tankers to six villages that voted for him. The health officer has just reported suspected cholera in two other villages, both with large Dalit hamlets.',
    asks: ['What are the ethical issues involved?', 'What will you do, and why?'],
    stakeholders: [
      { who: 'Villagers with cholera cases', stake: 'Life and health; already marginalised' },
      { who: 'Villagers in the MLA’s area', stake: 'Real need for water too' },
      { who: 'The MLA', stake: 'Political standing; legitimate role in voicing demands' },
      { who: 'Your staff', stake: 'Watching what the office stands for' },
      { who: 'You', stake: 'Career, relationship with the elected representative, conscience' },
    ],
    issues: [
      { v: 'Impartiality vs political pressure', why: 'Relief by need, not by vote' },
      { v: 'Right to life (Art. 21)', why: 'Cholera spreads fast without clean water' },
      { v: 'Social justice', why: 'Marginalised hamlets are first to be skipped' },
      { v: 'Accountability', why: 'Decisions on scarce relief must be recorded and defensible' },
    ],
    options: [
      { o: 'Do as the MLA asks', pro: 'Keeps the peace with him', con: 'Partisan, illegal in spirit, may cost lives' },
      { o: 'Refuse him bluntly in public', pro: 'Clear stand', con: 'Humiliates an elected leader; escalates conflict; tankers still short' },
      { o: 'Route by need on a written plan; explain to the MLA; involve him in it', pro: 'Saves lives, fair, defensible, keeps the relationship', con: 'He may still be displeased' },
    ],
    best: 2,
    course: [
      'Send the first tankers to the cholera villages with chlorination and a medical team, today',
      'Draw up a need-based roster for all villages (population, sources dried up, disease) and publish it',
      'Meet the MLA privately, share the roster, schedule his villages in order of need and ask him to help mobilise',
      'Record his request and your decision in a file note; inform the Divisional Commissioner',
      'Long term: map water sources, revive tanks under MGNREGS and Jal Jeevan Mission',
    ],
    cite: [
      { name: 'Gandhi’s talisman', line: 'Recall the face of the poorest person: will this step help him?' },
      { name: 'Rawls', line: 'Arrange inequalities to the benefit of the least advantaged.' },
      { name: 'Article 21', line: 'Right to life includes the right to safe drinking water.' },
    ],
    values: ['Impartiality', 'Compassion', 'Justice and fairness', 'Accountability', 'Non-partisanship'],
    topics: ['GS4.ETH.10', 'GS4.ETH.11', 'GS4.ETH.21'],
  },
  {
    id: 'e02',
    title: 'The contractor is a classmate',
    role: 'Executive Engineer, PWD',
    text: 'You chair the committee evaluating bids for a ₹40 crore bridge. One of the three bidders is owned by your close college friend, who has not contacted you. His bid is the lowest by a small margin, and his firm has a good record. A junior on the committee knows of your friendship.',
    asks: ['Identify the ethical issues.', 'What should you do?'],
    stakeholders: [
      { who: 'The public', stake: 'A safe bridge at a fair price' },
      { who: 'The three bidders', stake: 'A fair contest' },
      { who: 'Your friend', stake: 'Should not lose a fair win because of you' },
      { who: 'The committee and department', stake: 'Credibility of the tender' },
      { who: 'You', stake: 'Reputation; appearance of bias' },
    ],
    issues: [
      { v: 'Conflict of interest', why: 'A personal tie can sway, or seem to sway, judgment' },
      { v: 'Transparency', why: 'Undisclosed ties corrode trust even if the outcome is right' },
      { v: 'Objectivity', why: 'Award on merit alone' },
      { v: 'Fairness to the friend', why: 'Recusal should not punish a merited bid' },
    ],
    options: [
      { o: 'Say nothing; the bid is lowest anyway', pro: 'Likely the right result', con: 'Hidden conflict; if it surfaces, the tender is tainted' },
      { o: 'Reject the friend’s bid to stay safe', pro: 'No appearance of bias', con: 'Unfair to him and costlier for the public' },
      { o: 'Disclose in writing and recuse; let the committee decide on the record', pro: 'Clean, fair to all, protects the tender', con: 'Slight delay' },
    ],
    best: 2,
    course: [
      'Disclose the relationship in writing to the competent authority before evaluation',
      'Recuse from evaluating and voting on this tender; ask for an alternate chair',
      'Make sure evaluation criteria and scores are recorded and the result published on the e-procurement portal',
      'Avoid any private contact with the bidder until the award is final',
    ],
    cite: [
      { name: 'CCS (Conduct) Rules, 1964', line: 'A servant shall not deal with matters in which he or a relative has an interest.' },
      { name: 'Nolan principles', line: 'Integrity, objectivity, openness.' },
      { name: '2nd ARC, Ethics in Governance', line: 'Conflict of interest must be disclosed and managed, not just avoided.' },
    ],
    values: ['Conflict of interest', 'Transparency', 'Objectivity', 'Integrity'],
    topics: ['GS4.ETH.11', 'GS4.ETH.13', 'GS4.ETH.20'],
  },
  {
    id: 'e03',
    title: 'The factory that feeds the town',
    role: 'Regional Officer, State Pollution Control Board',
    text: 'A paper mill employing 3,000 people discharges untreated effluent into a river used for drinking downstream. Its owner says a treatment plant will take 18 months and closure would ruin the town. A local legislator warns you against “killing jobs”. Children in downstream villages show skin disease.',
    asks: ['What are the competing interests?', 'What course of action will you take?'],
    stakeholders: [
      { who: 'Downstream villagers, especially children', stake: 'Health and right to clean water' },
      { who: '3,000 workers and their families', stake: 'Livelihoods' },
      { who: 'Mill owner', stake: 'Business survival; legal liability' },
      { who: 'The river and its ecology', stake: 'Long-term damage' },
      { who: 'The Board and you', stake: 'Statutory duty; credibility' },
    ],
    issues: [
      { v: 'Rule of law vs livelihoods', why: 'The Water Act must be enforced, but bluntly closing hurts workers' },
      { v: 'Polluter pays', why: 'The cost should fall on the polluter, not on villagers' },
      { v: 'Sustainability', why: 'Development that poisons its own water is not development' },
      { v: 'Courage of conviction', why: 'Political pressure to look away' },
    ],
    options: [
      { o: 'Let it run until the plant is built', pro: 'Jobs safe', con: 'Villagers poisoned for 18 months; illegal' },
      { o: 'Close it at once', pro: 'Stops pollution now', con: 'Sudden job losses; owner may go to court and win time' },
      { o: 'Direct closure of the polluting line, interim treatment, bank guarantee and a time-bound plan; relief for villagers', pro: 'Stops harm, keeps most jobs, enforceable', con: 'Needs close monitoring' },
    ],
    best: 2,
    course: [
      'Issue directions under Section 33A of the Water Act: stop untreated discharge; allow operation only with interim treatment or reduced output',
      'Take a bank guarantee against the treatment-plant timeline; monitor online, inspect monthly',
      'Arrange safe drinking water and health camps downstream; levy environmental compensation on the polluter',
      'Put the decision and reasons in writing; brief the legislator on the plan',
    ],
    cite: [
      { name: 'Polluter pays principle', line: 'Upheld in Indian Council for Enviro-Legal Action (1996).' },
      { name: 'Article 21 and 48A', line: 'Right to a clean environment; the State’s duty to protect it.' },
      { name: 'Brundtland', line: 'Meet today’s needs without compromising those of future generations.' },
    ],
    values: ['Rule of law', 'Sustainability', 'Public interest', 'Courage of conviction', 'Compassion'],
    topics: ['GS4.ETH.11', 'GS4.ETH.12', 'GS3.ENV.06'],
  },
  {
    id: 'e04',
    title: 'The leaked file',
    role: 'Under Secretary in a ministry',
    text: 'You find that a senior officer has been sitting on a file about defective medical equipment bought for district hospitals; patients have been harmed. Your complaints up the line have gone nowhere. A journalist friend offers to publish the story if you pass her the file.',
    asks: ['What are the options before you?', 'Evaluate them and state what you will do.'],
    stakeholders: [
      { who: 'Patients in district hospitals', stake: 'Safety, life' },
      { who: 'The senior officer', stake: 'Accountability; due process' },
      { who: 'The ministry', stake: 'Trust, legal liability' },
      { who: 'The journalist', stake: 'A story; public interest' },
      { who: 'You', stake: 'Career, legal exposure, conscience' },
    ],
    issues: [
      { v: 'Confidentiality vs public interest', why: 'Official secrets and service rules vs harm to patients' },
      { v: 'Whistle-blowing through proper channels', why: 'The law offers routes with protection' },
      { v: 'Courage of conviction', why: 'Silence after failed complaints is complicity' },
      { v: 'Loyalty', why: 'To the Constitution and the public, not to a superior' },
    ],
    options: [
      { o: 'Drop it; you have tried', pro: 'No risk to you', con: 'Patients keep getting hurt' },
      { o: 'Leak the file to the press', pro: 'Fast public pressure', con: 'Breaks rules and possibly the law; you lose protection; due process skipped' },
      { o: 'Formal complaint under the Whistle Blowers Protection Act to the CVC, and alert the Health Secretary in writing to stop the equipment’s use', pro: 'Legal, protected, can act fast on safety', con: 'Slower; needs persistence' },
    ],
    best: 2,
    course: [
      'Write to the Secretary at once asking for the equipment to be withdrawn pending checks: patient safety first',
      'File a complaint with documents to the CVC under the Whistle Blowers Protection Act, 2014',
      'Keep copies and a dated record of every step; do not pass the file to the press',
      'Follow up; if nothing moves, escalate within the law (CVC, CAG audit, Parliament committee questions)',
    ],
    cite: [
      { name: 'Whistle Blowers Protection Act, 2014', line: 'Protects disclosures of wrongdoing made to the competent authority.' },
      { name: 'Edmund Burke', line: 'The only thing necessary for the triumph of evil is for good men to do nothing.' },
      { name: 'Satyendra Dubey', line: 'Reported highway contract fraud to the PMO; his murder in 2003 led to the 2004 whistle-blower resolution, forerunner of the 2014 Act.' },
    ],
    values: ['Courage of conviction', 'Confidentiality', 'Public interest', 'Accountability', 'Integrity'],
    topics: ['GS4.ETH.18', 'GS4.ETH.13', 'GS4.ETH.12'],
  },
  {
    id: 'e05',
    title: 'Fees or faith',
    role: 'Principal of a government school',
    text: 'A poor student’s father, a daily-wage worker, falsely declares a lower income to get a fee waiver for his daughter, a bright student. A teacher discovers this and insists on reporting it. The girl does not know.',
    asks: ['What values are in conflict?', 'How will you handle it?'],
    stakeholders: [
      { who: 'The girl', stake: 'Education and future; she did nothing wrong' },
      { who: 'The father', stake: 'His child’s chance; his honesty' },
      { who: 'The teacher', stake: 'Integrity of the scheme' },
      { who: 'Other needy students', stake: 'Waivers taken wrongly reduce theirs' },
    ],
    issues: [
      { v: 'Rule of law vs compassion', why: 'A false declaration vs a deserving child' },
      { v: 'Justice and fairness', why: 'To others who declared truthfully' },
      { v: 'Proportionality', why: 'Punishment should fit the wrong and not fall on the child' },
    ],
    options: [
      { o: 'Ignore it', pro: 'Child keeps studying', con: 'Condones a false declaration; teacher loses trust in you' },
      { o: 'Cancel the waiver and report the father', pro: 'Upholds the rules', con: 'Child may drop out; she pays for his act' },
      { o: 'Meet the father, have him correct the declaration, and find a legitimate route (scholarship, merit aid, CSR, alumni) to keep her in school', pro: 'Rules upheld, child protected', con: 'Needs effort' },
    ],
    best: 2,
    course: [
      'Thank the teacher and assure a proper resolution',
      'Meet the father privately; explain the problem; have him file a correct declaration',
      'Find lawful support: merit scholarships, state schemes for girls, CSR or alumni funds',
      'Keep the girl out of it; record the corrected file',
    ],
    cite: [
      { name: 'Kant', line: 'Treat persons as ends, never merely as means: the child is not a means to enforce a rule.' },
      { name: 'Article 21A', line: 'Free and compulsory education for children aged 6 to 14.' },
    ],
    values: ['Compassion', 'Rule of law', 'Justice and fairness', 'Empathy'],
    topics: ['GS4.ETH.11', 'GS4.ETH.04', 'GS4.ETH.08'],
  },
  {
    id: 'e06',
    title: 'Speed money at the RTO',
    role: 'Newly posted Regional Transport Officer',
    text: 'You find that licences at your office are issued in a day through agents who pay clerks; applicants without agents wait weeks. The staff union hints at a strike if you “disturb the system”. Your predecessor advises you to leave it alone.',
    asks: ['Identify the ethical issues.', 'What steps will you take?'],
    stakeholders: [
      { who: 'Citizens, especially the poor', stake: 'Equal, timely service' },
      { who: 'Honest staff', stake: 'Morale' },
      { who: 'Corrupt clerks and agents', stake: 'Illegal income' },
      { who: 'Road users', stake: 'Unqualified drivers endanger lives' },
      { who: 'You', stake: 'Authority; risk of a strike' },
    ],
    issues: [
      { v: 'Probity', why: 'Petty corruption normalised' },
      { v: 'Equality before the law', why: 'Service depends on paying agents' },
      { v: 'Courage of conviction', why: 'Pressure to conform' },
      { v: 'Citizen-centric administration', why: 'The office serves citizens, not staff' },
    ],
    options: [
      { o: 'Leave it', pro: 'No conflict', con: 'Corruption and unsafe licences go on' },
      { o: 'Suspend clerks on day one', pro: 'Strong signal', con: 'Strike; hard to prove; system unchanged' },
      { o: 'Redesign the process (online slots, faceless steps, CCTV, time limits), then act on evidence', pro: 'Removes the opportunity; lasting', con: 'Takes some weeks' },
    ],
    best: 2,
    course: [
      'Map the process and the points of discretion; publish a citizens’ charter with time limits',
      'Move to online appointments and faceless services (Sarathi), automated driving tests, CCTV at counters',
      'Set up a helpline and surprise checks; act on documented cases with vigilance',
      'Talk to the union: honest staff gain from less pressure; reward good performers',
    ],
    cite: [
      { name: '2nd ARC, Citizen-centric administration', line: 'Reduce discretion and face-to-face contact to curb corruption.' },
      { name: 'Prevention of Corruption Act, 1988 (amended 2018)', line: 'Giving a bribe is also an offence.' },
      { name: 'Kautilya', line: 'Just as one cannot tell when a fish drinks water, one cannot tell when an official takes money: hence systems of checks.' },
    ],
    values: ['Probity', 'Courage of conviction', 'Justice and fairness', 'Accountability', 'Dedication to public service'],
    topics: ['GS4.ETH.19', 'GS4.ETH.20', 'GS2.GOV.08'],
  },
  {
    id: 'e07',
    title: 'The viral video',
    role: 'Superintendent of Police',
    text: 'A video of a man allegedly insulting a religious symbol goes viral during a festival. Crowds gather at his house demanding his arrest. Your preliminary check suggests the video was edited. A minister calls asking you to arrest him “to calm things down”.',
    asks: ['What are the ethical dilemmas?', 'What will you do in the next 24 hours?'],
    stakeholders: [
      { who: 'The accused and his family', stake: 'Life, liberty, due process' },
      { who: 'The community', stake: 'Hurt sentiments; trust in police' },
      { who: 'The public', stake: 'Peace during the festival' },
      { who: 'The minister', stake: 'Political pressure' },
      { who: 'Police force', stake: 'Credibility and neutrality' },
    ],
    issues: [
      { v: 'Rule of law vs public pressure', why: 'Arrest on evidence, not on a mob’s demand' },
      { v: 'Right to life and liberty', why: 'Protect him from the mob' },
      { v: 'Non-partisanship', why: 'Police act on law, not political instructions' },
      { v: 'Misinformation', why: 'An edited video can set off violence' },
    ],
    options: [
      { o: 'Arrest him to calm the crowd', pro: 'Quick calm', con: 'Unjust if the video is fake; rewards mob pressure' },
      { o: 'Do nothing visible', pro: 'Avoids injustice', con: 'Crowd may turn violent' },
      { o: 'Protect him, verify the video forensically, act on the result, and talk to community leaders with facts', pro: 'Lawful, prevents violence, builds trust', con: 'Needs speed and firm handling' },
    ],
    best: 2,
    course: [
      'Secure the man and his family; deploy force and disperse the crowd lawfully',
      'Send the video for forensic analysis; trace who edited and spread it; request takedown under the IT Act',
      'Meet community leaders; share what is known; announce a fair probe; counter rumours on official handles',
      'Act strictly on the evidence: against him if genuine, against the creators if fake; log the minister’s call',
    ],
    cite: [
      { name: 'Prakash Singh case (2006)', line: 'Police must be insulated from political interference.' },
      { name: 'Arnesh Kumar (2014)', line: 'Arrest is not automatic; it must be necessary.' },
      { name: 'Ambedkar', line: 'Constitutional morality over popular morality.' },
    ],
    values: ['Rule of law', 'Non-partisanship', 'Objectivity', 'Courage of conviction', 'Duty of care'],
    topics: ['GS4.ETH.11', 'GS4.ETH.12', 'GS3.SEC.03'],
  },
  {
    id: 'e08',
    title: 'The data and the deadline',
    role: 'Data analyst in a state health mission',
    text: 'Your director asks you to “adjust” immunisation figures before a review by the Union ministry: coverage is 71%, the target was 85%, and funds for next year depend on it. He says everyone does it and that the money will help children next year.',
    asks: ['What ethical issues arise?', 'How would you respond?'],
    stakeholders: [
      { who: 'Unvaccinated children', stake: 'Their gap disappears from view' },
      { who: 'The director', stake: 'Funds and reputation' },
      { who: 'The ministry and public', stake: 'Policy based on true data' },
      { who: 'You', stake: 'Job; professional ethics' },
    ],
    issues: [
      { v: 'Integrity and professional ethics', why: 'Falsifying data is fraud' },
      { v: 'Means vs ends', why: 'Good ends do not justify false means' },
      { v: 'Accountability', why: 'Data exists so gaps can be fixed' },
    ],
    options: [
      { o: 'Adjust the figures', pro: 'Funds keep coming', con: 'Fraud; children missed get no attention; audits will find it' },
      { o: 'Refuse and report the director at once', pro: 'Clean', con: 'Burns the relationship before trying to persuade' },
      { o: 'Refuse to alter data; offer an honest analysis with a recovery plan that makes the case for funds', pro: 'Truthful and constructive', con: 'Director may still pressure you' },
    ],
    best: 2,
    course: [
      'Decline politely but firmly, in writing if pressed',
      'Prepare an honest report: where coverage fell, why (migration, hesitancy, cold chain), and a catch-up plan (Mission Indradhanush-style drives)',
      'Make the case that credible data and a plan earn more trust and funds than a number that audits will expose',
      'If pressure continues, escalate to the Mission Director or vigilance',
    ],
    cite: [
      { name: 'Gandhi', line: 'Means are ends in the making.' },
      { name: 'International Statistical Institute, Declaration on Professional Ethics', line: 'Do not present data selectively or falsely.' },
    ],
    values: ['Integrity', 'Professional ethics', 'Accountability', 'Courage of conviction'],
    topics: ['GS4.ETH.11', 'GS4.ETH.17', 'GS2.GOV.05'],
  },
  {
    id: 'e09',
    title: 'Relief camp, unequal hands',
    role: 'Sub-Divisional Magistrate running a flood relief camp',
    text: 'Food packets run short on day three. Volunteers from a religious organisation, who brought half the supplies, want to hand out their packets only to people of their faith. Other families in the camp protest.',
    asks: ['What ethical issues are involved?', 'What will you do?'],
    stakeholders: [
      { who: 'All flood-hit families', stake: 'Food and dignity, equally' },
      { who: 'The volunteer organisation', stake: 'Their charity; their beliefs' },
      { who: 'Camp administration', stake: 'Order and fairness' },
    ],
    issues: [
      { v: 'Equality and secularism', why: 'State-run relief cannot discriminate' },
      { v: 'Respect for voluntary effort', why: 'Their help is real and needed' },
      { v: 'Dignity', why: 'Relief by identity divides a camp in crisis' },
    ],
    options: [
      { o: 'Allow it', pro: 'Keeps their supplies', con: 'Discrimination inside a state camp; tension' },
      { o: 'Throw them out', pro: 'Equal treatment', con: 'Lose half the food; insult to volunteers' },
      { o: 'Pool all supplies and distribute by need; let them distribute their own outside the camp if they insist; arrange more supplies', pro: 'Fair, keeps peace, keeps most help', con: 'Some friction' },
    ],
    best: 2,
    course: [
      'Explain to the volunteers that inside a government camp aid goes by need to all; thank them publicly',
      'Pool supplies and distribute by family size and vulnerability (children, elderly, pregnant women first)',
      'Requisition more stock from the SDRF and nearby districts at once',
      'Set up a camp committee with members from all groups to oversee distribution',
    ],
    cite: [
      { name: 'Article 14 and 15', line: 'Equality; no discrimination on grounds of religion.' },
      { name: 'NDMA guidelines on minimum standards of relief', line: 'Relief must be without discrimination.' },
    ],
    values: ['Justice and fairness', 'Impartiality', 'Compassion', 'Rule of law'],
    topics: ['GS4.ETH.10', 'GS3.DM.01', 'GS4.ETH.21'],
  },
  {
    id: 'e10',
    title: 'The minister’s nephew',
    role: 'Recruitment officer in a state public service commission',
    text: 'During interviews for 30 posts, the commission chairman tells you a minister’s nephew must be selected. The nephew scored below the cut-off in the written test. The chairman controls your annual appraisal.',
    asks: ['What are the ethical issues?', 'What should you do?'],
    stakeholders: [
      { who: 'Candidates who qualified', stake: 'A fair chance at public jobs' },
      { who: 'The nephew', stake: 'Unearned benefit' },
      { who: 'The commission', stake: 'Its credibility' },
      { who: 'You', stake: 'Career vs integrity' },
    ],
    issues: [
      { v: 'Merit and fairness (Art. 16)', why: 'Equal opportunity in public employment' },
      { v: 'Nepotism', why: 'Favours by connection' },
      { v: 'Courage of conviction', why: 'Pressure from a superior who controls your career' },
    ],
    options: [
      { o: 'Comply', pro: 'Career safe', con: 'Illegal, unfair; you become complicit' },
      { o: 'Refuse quietly', pro: 'You stay clean', con: 'Someone else may do it; nothing recorded' },
      { o: 'Refuse and record: insist on the merit list as per rules, put the instruction on file, report to the full commission or vigilance if repeated', pro: 'Protects the process and you', con: 'Possible hostility' },
    ],
    best: 2,
    course: [
      'Tell the chairman respectfully that the rules allow only the merit list; ask for any instruction in writing',
      'Keep the evaluation records sealed and complete',
      'If pressure continues, report to the full commission and the vigilance authority',
    ],
    cite: [
      { name: 'Article 16 and 320', line: 'Equal opportunity in public employment; PSCs to recruit on merit.' },
      { name: 'Seven Principles of Public Life (Nolan)', line: 'Selflessness, integrity, objectivity.' },
    ],
    values: ['Integrity', 'Courage of conviction', 'Justice and fairness', 'Objectivity'],
    topics: ['GS4.ETH.11', 'GS4.ETH.07', 'GS4.ETH.13'],
  },
  {
    id: 'e11',
    title: 'AI that says no',
    role: 'Head of a public-sector bank’s digital lending unit',
    text: 'Your new AI credit model cuts defaults by 20%. An audit shows it rejects loan applications from women entrepreneurs in two districts at twice the rate of men with similar profiles. Withdrawing it would hurt the bank’s results this quarter.',
    asks: ['What are the ethical concerns?', 'What should the bank do?'],
    stakeholders: [
      { who: 'Women entrepreneurs', stake: 'Fair access to credit' },
      { who: 'The bank and depositors', stake: 'Sound lending' },
      { who: 'The regulator', stake: 'Fair-practice codes' },
      { who: 'Society', stake: 'Trust in algorithmic decisions' },
    ],
    issues: [
      { v: 'Algorithmic bias and fairness', why: 'Past data carries past discrimination' },
      { v: 'Transparency and explainability', why: 'Rejected applicants deserve reasons' },
      { v: 'Profit vs public purpose', why: 'A public-sector bank has an inclusion mandate' },
    ],
    options: [
      { o: 'Keep it; results matter', pro: 'Lower defaults', con: 'Systematic discrimination; regulatory and reputational risk' },
      { o: 'Scrap it', pro: 'Ends the bias', con: 'Loses real gains' },
      { o: 'Pause it for the affected segment, fix the bias, add human review and reasons, and audit regularly', pro: 'Keeps gains, fixes harm', con: 'Short-term cost' },
    ],
    best: 2,
    course: [
      'Route the affected applications to human review at once; re-examine recent rejections',
      'Find and remove the proxy features driving the gap; retrain with fairness tests',
      'Give applicants reasons for rejection; disclose the model’s use',
      'Set up periodic independent audits and report to the board',
    ],
    cite: [
      { name: 'Article 15', line: 'No discrimination on grounds of sex.' },
      { name: 'Rawls’ veil of ignorance', line: 'Design rules you would accept not knowing which side you are on.' },
    ],
    values: ['Justice and fairness', 'Transparency', 'Accountability', 'Professional ethics'],
    topics: ['GS4.ETH.16', 'GS4.ETH.11', 'GS3.SCI.03'],
  },
  {
    id: 'e12',
    title: 'Mining and the sacred grove',
    role: 'Collector of a tribal district (Fifth Schedule area)',
    text: 'A company has a coal lease covering a forest the local Gond community holds sacred. The state wants the project for jobs and revenue. The gram sabha meeting was held in a hurry, and villagers say most did not understand what they were agreeing to.',
    asks: ['What are the issues?', 'What will you do as Collector?'],
    stakeholders: [
      { who: 'The Gond community', stake: 'Land, forest rights, faith, way of life' },
      { who: 'The company', stake: 'Investment' },
      { who: 'The state', stake: 'Revenue, jobs, energy' },
      { who: 'The forest', stake: 'Biodiversity, water' },
    ],
    issues: [
      { v: 'Free, prior and informed consent', why: 'A rushed gram sabha is not consent' },
      { v: 'Development vs rights', why: 'Growth that dispossesses the weakest' },
      { v: 'Rule of law', why: 'PESA and the Forest Rights Act require real consent' },
      { v: 'Cultural respect', why: 'Sacred groves are part of identity' },
    ],
    options: [
      { o: 'Proceed on the recorded resolution', pro: 'Project on time', con: 'Consent is defective; unrest and court challenges likely' },
      { o: 'Cancel the project', pro: 'Protects the community', con: 'Not your power alone; ignores possible negotiated outcomes' },
      { o: 'Hold a fresh gram sabha with information in the local language, settle forest rights first, and report honestly to the state', pro: 'Lawful, fair, durable', con: 'Delay' },
    ],
    best: 2,
    course: [
      'Report to the state that the consent process was flawed; pause land handover',
      'Complete recognition of forest rights under the FRA, 2006',
      'Convene a fresh gram sabha with plain-language briefings, independent observers and time to deliberate',
      'Whatever the outcome, record it faithfully; if the project goes ahead, ensure fair compensation, District Mineral Foundation benefits and protection of the grove where possible',
    ],
    cite: [
      { name: 'Niyamgiri judgment (2013)', line: 'Gram sabhas decide on religious and cultural rights over forests.' },
      { name: 'PESA Act, 1996 and FRA, 2006', line: 'Consultation and consent of gram sabhas.' },
      { name: 'Nehru’s Panchsheel for tribal areas', line: 'Develop along the lines of their own genius.' },
    ],
    values: ['Rule of law', 'Justice and fairness', 'Sustainability', 'Empathy', 'Transparency'],
    topics: ['GS4.ETH.11', 'GS2.CON.09', 'GS1.SOC.13'],
  },
];

export const caseById = (id: string) => CASES.find((c) => c.id === id);

/** A case as a Write-an-answer question, so the full answer is timed and reviewed on the ethics rubric. */
export function caseAsQuestion(c: EthCase): AwQuestion {
  return {
    id: 'eth-' + c.id,
    t: 'eth',
    p: 'GS IV · Case',
    w: 250,
    m: 20,
    min: 15,
    d: 'Case study',
    from: 'Case drill: ' + c.title,
    topics: c.topics,
    q: `You are the ${c.role}. ${c.text} ${c.asks.join(' ')}`,
    dk: ['stakeholder', 'issue', 'option'],
    pts: [
      ['Stakeholders: ' + c.stakeholders.map((s) => s.who).join(', '), c.stakeholders.map((s) => s.who.split(/[ ,]/)[0].toLowerCase())],
      ['Issues: ' + c.issues.map((i) => i.v).join('; '), c.issues.map((i) => i.v.split(/[ (]/)[0].toLowerCase())],
      ['Options weighed, then: ' + c.options[c.best].o, ['option']],
      ['Course: ' + c.course[0], c.course[0].toLowerCase().split(/\W+/).filter((w) => w.length > 5).slice(0, 3)],
    ],
    wf: ['will', 'first'],
    mock: [2, 1, 2, 1, 1, 2],
  };
}
