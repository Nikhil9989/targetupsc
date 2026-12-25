/**
 * Written study text → words a phone's voice reads well. "₹2.5 lakh crore" is said "2.5 lakh crore rupees",
 * "2026-27" is "2026 to 27", "NPAs" is "N P A's", "NABARD" is a word, and arrows and other signs become words.
 * Pure text in, text out; checked over every unit in __tests__/listen.test.tsx.
 */

/** Short forms people say as a word (or that need their own spelling to come out right). Everything else in capitals is spelled out. */
const SAID: Record<string, string> = {
  AASHA: 'Aasha', AFTA: 'Afta', AMRUT: 'Amrut', APEC: 'Apec', APEDA: 'Apeda', ASEAN: 'Asean', ASUSE: 'Asuse', AgriStack: 'Agri Stack', BEE: 'B E E', BEPS: 'Beps',
  BHARATI: 'Bharati', BHAVYA: 'Bhavya', BHEL: 'Bhel', BHIM: 'Bheem', BIMSTEC: 'Bimstec', BOLT: 'Bolt', BOOT: 'Boot', BRICS: 'Brics', BharatNet: 'Bharat Net', BillPay: 'Bill Pay',
  CENVAT: 'Cenvat', CHAMPIONS: 'Champions', COICOP: 'Coicop', COVID: 'Covid', CRAFICARD: 'Crafi card', CRAR: 'C R A R', CROPIC: 'Cropic', CareEdge: 'Care Edge', DAY: 'Day', DESA: 'Desa', DIPAM: 'Dipam',
  DISCOM: 'Discom', DISCOMs: 'Discoms', DRIVE: 'Drive', DevINE: 'Devine', DigiLocker: 'Digi Locker', EFTA: 'Efta', EXIM: 'Exim', FAME: 'Fame', FASTag: 'Fast tag', FATCA: 'Fatca', FEMA: 'Fema', FERA: 'Fera',
  FIT: 'Fit', GAAR: 'Gaar', GAIL: 'Gail', GAP: 'Gap', GATS: 'Gats', GATT: 'Gatt', GIFT: 'Gift', GeM: 'Gem', GrAMs: 'Grams', HAM: 'Ham', HELP: 'Help', IDEAS: 'Ideas',
  INVIT: 'Invit', IOSCO: 'Iosco', ISRO: 'Isro', InvIT: 'Invit', InvITs: 'Invits', JAM: 'Jam', JAY: 'Jay', KABIL: 'Kabil', KALIA: 'Kalia', KISAN: 'Kisan', KUSUM: 'Kusum', LEADS: 'Leads', LERMS: 'Lerms',
  LiFE: 'Life', MIGA: 'Miga', MISS: 'Miss', MITRA: 'Mitra', MODVAT: 'Modvat', MUDRA: 'Mudra', MeitY: 'Meity', MoRTH: 'Morth', MoSPI: 'Mospi', NABARD: 'Nabard', NAFED: 'Nafed', NAFIS: 'Nafis',
  NAM: 'Naam', NATO: 'Nato', NITI: 'Neeti', NOT: 'not', NaBFID: 'Nab fid', NewSpace: 'New Space', OASIS: 'Oasis', OPEC: 'Opec', PACS: 'Packs', PAN: 'Pan', PARIVESH: 'Parivesh', PAT: 'Pat', PEG: 'Peg', PESA: 'Pesa',
  PISA: 'Pisa', POSHAN: 'Poshan', PRANAM: 'Pranam', PRASHAD: 'Prashad', PayNow: 'Pay Now', PhonePe: 'Phone Pay', PowerGrid: 'Power Grid', RAM: 'Ram', RAMP: 'Ramp', READY: 'Ready', REER: 'Reer', NEER: 'Neer', REIT: 'Reet',
  REITs: 'Reets', RERA: 'Rera', ReBIT: 'Rebit', RoDTEP: 'Rod tep', RuPay: 'Roo pay', SAFTA: 'Safta', SAIL: 'Sail', SAMPADA: 'Sampada', SARFAESI: 'Sarfaesi', SATAT: 'Satat', SEBI: 'Sebby', SFURTI: 'Sfoorti',
  SHANTI: 'Shanti', SIDBI: 'Sidby', SIGHT: 'Sight', SIMs: 'Sims', SPACe: 'Space', SVAMITVA: 'Swamitva', SVANidhi: 'Swanidhi', SWAMIH: 'Swamih', SWIFT: 'Swift', SWOP: 'Swop', TECH: 'Tech', TOP: 'Top', TRAI: 'Try', TRIMS: 'Trims', TRIPS: 'Trips',
  TReDS: 'Treds', ThePrint: 'The Print', UDAN: 'Udaan', UDAY: 'Uday', UJALA: 'Ujala', UNCTAD: 'Unctad', VAT: 'Vat', WANI: 'Wani', WASH: 'Wash', WINDS: 'Winds', YES: 'Yes', ZED: 'Zed', kWh: 'kilowatt hours', GWh: 'gigawatt hours',
};

const ROMAN: Record<string, string> = { II: '2', III: '3', IV: '4', VI: '6', VII: '7', VIII: '8', IX: '9', XI: '11', XII: '12', XXIV: '24' };
const MONTH: Record<string, string> = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Sept: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };
const MON = 'Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec';
const SHORT_MONTH = new RegExp(String.raw`\b(${MON})\b\.?(?=[-–]?[ ,]*\d|[-–](?:${MON}|May)\b)|(?<=\d |[-–])(${MON})\b\.?`, 'g');
const SCALE: Record<string, string> = { bn: 'billion', mn: 'million', tn: 'trillion', cr: 'crore' };
const UNIT: Record<string, string> = {
  kg: 'kilograms', km: 'kilometres', sq: 'square', ha: 'hectares', MW: 'megawatts', GW: 'gigawatts', BU: 'billion units', MT: 'million tonnes', bps: 'basis points', pp: 'percentage points', yr: 'year', t: 'tonnes',
};
const PER: Record<string, string> = { kg: 'kilogram', yr: 'year', km: 'kilometre', ha: 'hectare' };
const CURRENCY: Record<string, string> = { '₹': 'rupees', $: 'dollars', 'US$': 'US dollars', 'A$': 'Australian dollars', 'NZ$': 'New Zealand dollars', '€': 'euros', '£': 'pounds' };

/** Text without its markup: links keep their words, bold loses its stars, notes to other units go. */
export function plainText(s: string): string {
  return s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\*\*/g, '')
    .replace(/\s*\([^()]*\beco-\d\d[a-z]\b[^()]*\)/g, '')
    .replace(/\s*\((?:see |link to )?Ch \d[^()]*\)/g, '')
    // Section numbers of the book, "(18.7.2, 18.7.3)", are for the page, not the ear.
    .replace(/\s*\((?:\d+(?:\.\d+)+(?:, | to |-|–)?)*\d+\.\d+\.\d+(?:(?:, | to |-|–)\d+(?:\.\d+)+)*\)/g, '')
    .replace(/\beco-\d\d[a-z]\b/g, 'its own unit')
    .replace(/\s+/g, ' ')
    .trim();
}

const NUM = String.raw`\d[\d,]*(?:\.\d+)?`;
const BIG = '(?:lakh crore|lakh|crore|thousand|million|billion|trillion|bn|mn|tn|cr)';
const MONEY = new RegExp(String.raw`(US\$|NZ\$|A\$|[$₹€£]) ?(${NUM})(?:( ?[-–] ?| to )(?:US\$|[$₹€£])?(${NUM}))?((?:[ -]?${BIG}\b)?)`, 'g');

/** One token with two or more capitals, said as a word or letter by letter. */
function sayShort(w: string): string {
  if (SAID[w]) return SAID[w];
  if (ROMAN[w]) return ROMAN[w];
  const plural = /^[A-Z][A-Za-z]*[A-Z]s$/.test(w);
  const stem = plural ? w.slice(0, -1) : w;
  if (SAID[stem]) return SAID[stem] + 's';
  // A long mixed-case name is words run together; a short one (BoP, MoU) is still letters.
  if (/[a-z]/.test(stem) && stem.length > 5) return stem.replace(/([a-z])([A-Z])/g, '$1 $2');
  return stem.toUpperCase().split('').join(' ') + (plural ? "'s" : '');
}

/** What the voice is given for one line. */
export function toSpeech(text: string): string {
  let s = plainText(text);
  s = s.replace(MONEY, (_, c: string, a: string, dash: string | undefined, b: string | undefined, big: string) => {
    const scale = big.replace(/^[ -]/, '');
    return `${a}${dash ? ` to ${b}` : ''}${scale ? ' ' + (SCALE[scale] ?? scale) : ''} ${CURRENCY[c]}`;
  });
  s = s.replace(/(US\$|₹|\$|€) ?(lakh crore|crore|lakh|billion|million|bn)\b/g, (_, c: string, k: string) => `${SCALE[k] ?? k} ${CURRENCY[c]}`);
  s = s.replace(/US\$|[₹$€£]/g, (c) => ` ${CURRENCY[c]} `);

  // Dates, years and ranges.
  s = s.replace(/\b(Q[1-4]|H[12]) (?=(?:FY)?\d{2})/g, '$1 of ');
  // Only beside a number or another month: "Jan Dhan" is a scheme.
  s = s.replace(SHORT_MONTH, (_, a?: string, b?: string) => MONTH[(a ?? b)!]);
  s = s.replace(/(January|February|March|April|May|June|July|August|September|October|November|December)[-–](?=[A-Z])/g, '$1 to ');
  s = s.replace(/\b(\d+)[-–](\d+)[-–](\d+)\b/g, '$1, $2, $3');
  s = s.replace(/(\d%?) ?[-–] ?(?=\d)/g, '$1 to ');

  s = s.replace(/\b(\d+):(\d+)\b/g, '$1 to $2');
  s = s.replace(/\b(rupee|dollar)s (?=(?:economy|economies|fund|loan|limit|goal|mark|package|note|coin)\b)/g, '$1 ');
  s = s.replace(/\b(Committee|Narasimham|Tier|Phase|Basel|Part|Schedule|Pillar|AT|Annex) I\b/g, '$1 1').replace(/\bI(?= ?(?:=|\/ ?II\b|(?:and|or|to|vs) II\b))/g, '1');

  // Fractions and slashes.
  s = s.replace(/\b1\/3\b/g, 'one third').replace(/\b2\/3\b/g, 'two thirds').replace(/\b3\/4\b/g, 'three quarters');
  s = s.replace(/\b9\/11\b/g, '9 11').replace(/\b((?:19|20)\d\d)\/(\d\d)\b/g, '$1 to $2');
  s = s.replace(/\b(\d+)\/(\d+)\b/g, (_, a: string, b: string) => (+b > +a && +b >= 90 && +b <= 200 ? `${a} out of ${b}` : `${a} and ${b}`));
  s = s.replace(/ ?\/(kg|yr|km|ha|quintal|month|day|year|tonne)\b/g, (_, u: string) => ` per ${PER[u] ?? u}`);
  s = s.replace(/\band\/or\b/g, 'or').replace(/\b(SC)\/(ST)\b/g, '$1 $2').replace(/ ?\/ ?/g, ' or ');

  // Signs.
  s = s.replace(/(\w)\((\w)\)/g, '$1 $2').replace(/@ ?(?=\d)/g, 'at ').replace(/ < /g, ' is less than ');
  s = s.replace(/\+ \.\.\. =/g, 'and so on, equals');
  s = s.replace(/±\s*/g, ' plus or minus ').replace(/(^|[\s("“:=])[-−–](?=\d)/g, '$1minus ').replace(/(^|[\s("“:=])\+(?=\d)/g, '$1plus ');
  s = s.replace(/−/g, ' minus ').replace(/\s*(?:→|►|─+►)\s*/g, ', then ').replace(/[↔]/g, ' and ').replace(/↑/g, ' up ').replace(/↓/g, ' down ');
  s = s.replace(/÷/g, ' divided by ').replace(/×/g, ' times ').replace(/≤ ?/g, ' at most ').replace(/≥ ?/g, ' at least ').replace(/≈ ?/g, ' about ');
  s = s.replace(/> ?(?=\d)/g, 'more than ').replace(/< ?(?=\d)/g, 'less than ').replace(/ > /g, ', then ').replace(/=/g, ' equals ');
  s = s.replace(/(\d)\+/g, '$1 plus').replace(/\s*\+\s*/g, ' plus ').replace(/&/g, ' and ').replace(/%/g, ' percent').replace(/Δ/g, 'change in ');
  s = s.replace(/\s*[·│|•]\s*/g, ', ').replace(/\s+[-–—]+\s+|—/g, ', ').replace(/[#^_~`*]/g, ' ').replace(/["“”]/g, '').replace(/\.{3}|…/g, ', ');

  // Units after a number, and common short words.
  s = s.replace(/(\d) ?(bn|mn|tn|cr)\b/g, (_, d: string, k: string) => `${d} ${SCALE[k]}`);
  s = s.replace(/(\d) ?(kg|km|sq|ha|MW|GW|BU|MT|bps|pp|t)\b/g, (_, d: string, k: string) => `${d} ${UNIT[k]}`);
  s = s.replace(/\bsquare km\b/g, 'square kilometres').replace(/(\d)x\b/g, '$1 times').replace(/\bvs\b\.?/g, 'versus').replace(/\be\.g\./g, 'for example').replace(/\bi\.e\./g, 'that is').replace(/\bincl\./g, 'including');
  s = s.replace(/\bCh\.? (?=\d)/g, 'chapter ').replace(/\bArt\.? (?=\d)/g, 'Article ').replace(/\bNo\. (?=\d)/g, 'number ').replace(/\bProf\./g, 'Professor').replace(/\bDr\./g, 'Doctor');

  // Short forms last, once the units that look like them are gone.
  s = s.replace(/\b[A-Z](?:-[A-Z])+\b|\b[A-Z](?:\.[A-Z])+\b\.?/g, (w) => w.replace(/\.$/, '').replace(/[-.]/g, ' '));
  s = s.replace(/\b(\d+)([A-Z]{1,3})\b/g, (_, d: string, l: string) => `${d} ${l.split('').join(' ')}`);
  s = s.replace(/\b([A-Z]{1,4})(\d+)\b/g, (_, l: string, d: string) => `${l.split('').join(' ')} ${d}`);
  s = s.replace(/\b[A-Za-z]*[A-Z][A-Za-z]*[A-Z][A-Za-z]*\b/g, sayShort);

  return s
    .replace(/\(\s*/g, ', ')
    .replace(/\s*\)/g, ', ')
    .replace(/\s+/g, ' ')
    .replace(/(?:\s*,)+\s*(?=[.?!:;,]|$)/g, '')
    .replace(/\s+([.,?!:;])/g, '$1')
    .replace(/([.?!:;]),/g, '$1')
    .replace(/\.{2,}/g, '.')
    .replace(/^[,.:\s]+/, '')
    .trim();
}

const NO_STOP = /(?:\b(?:Prof|Dr|Art|vs|St|Mr|Ms|e\.g|i\.e|No|[A-Z])\.)$/;
/** Sentences of a paragraph, so the player can show, repeat and skip one at a time. */
export function sentences(text: string): string[] {
  const out: string[] = [];
  for (const bit of plainText(text).split(/(?<=[.?!]["”)]?)\s+(?=["“(]?[A-Z₹$\d])/)) {
    const prev = out[out.length - 1];
    // "Dr. Rajan" and "No. 45" are not ends; "No. They are transfers" is.
    if (prev && NO_STOP.test(prev) && (!/\bNo\.$/.test(prev) || /^\d/.test(bit))) out[out.length - 1] = `${prev} ${bit}`;
    else if (bit) out.push(bit);
  }
  return out;
}
