/**
 * Line drawings for art and culture picture cards: monuments reduced to the parts UPSC names. Drawn here as vector
 * shapes (no photos, so nothing to license and they work offline); each part can be marked on its own.
 * Terms follow NCERT Class XI, An Introduction to Indian Art, where it covers the monument. Schematic, not to scale.
 */
export interface ArtPart {
  id: string;
  name: string;
  /** What it is, in one line. */
  note: string;
  d: string;
  /** Lines only (railings, poles): marked by colour of stroke, not fill. */
  line?: boolean;
  /** Where its number or question mark sits. */
  at: [number, number];
}
export interface ArtDrawing {
  id: string;
  title: string;
  topic: string;
  src: string;
  parts: ArtPart[];
  /** Drawn under or over the parts, never asked. */
  base?: string;
  detail?: string;
  /** A card on the whole drawing, asked without naming it. */
  whole?: { q: string; a: string };
}

export const ART_W = 340;
export const ART_H = 250;

const NCERT = 'NCERT Class XI, An Introduction to Indian Art';
const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const ellipse = (x: number, y: number, a: number, b: number) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`;
const seq = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');
const spokes = (x: number, y: number, r: number, n: number) =>
  seq(n, (i) => {
    const a = (2 * Math.PI * i) / n;
    return `M${x} ${y}L${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`;
  });
const railing = (x0: number, x1: number) => seq(Math.floor((x1 - x0) / 12) + 1, (i) => `M${x0 + i * 12} 188V218`) + [192, 201, 210].map((y) => `M${x0} ${y}H${x1}`).join('');
const minaret = (x: number) => `M${x - 6} 200L${x - 4} 82H${x + 4}L${x + 6} 200ZM${x - 7} 82A7 9 0 0 1 ${x + 7} 82ZM${x - 8} 120h16v4h-16ZM${x - 8} 160h16v4h-16Z`;
const chhatri = (x: number) => `M${x - 11} 112A11 13 0 0 1 ${x + 11} 112ZM${x - 9} 112v13h3v-13ZM${x + 6} 112v13h3v-13ZM${x - 1.5} 112v13h3v-13Z`;

export const ART: ArtDrawing[] = [
  {
    id: 'stupa',
    title: 'Stupa',
    topic: 'GS1.ART.02',
    src: NCERT,
    base: 'M10 222H330',
    parts: [
      { id: 'anda', name: 'Anda', note: 'The solid hemispherical dome.', d: 'M84 160C84 58 256 58 256 160Z', at: [118, 128] },
      { id: 'medhi', name: 'Medhi', note: 'The circular drum the dome stands on.', d: rect(70, 160, 200, 58), at: [92, 174] },
      { id: 'harmika', name: 'Harmika', note: 'The square railing on top of the dome, around the central pole.', d: rect(150, 60, 40, 24), at: [204, 72] },
      { id: 'chhatra', name: 'Chhatra', note: 'The parasol discs on the pole, a sign of honour.', d: `M168.5 60V14h3V60Z${ellipse(170, 48, 24, 4)}${ellipse(170, 35, 17, 3.5)}${ellipse(170, 23, 11, 3)}`, at: [206, 34] },
      { id: 'vedika', name: 'Vedika', note: 'The railing that encloses the walking path.', d: railing(26, 134) + railing(206, 314), line: true, at: [44, 176] },
      { id: 'torana', name: 'Torana', note: 'The carved gateway. Sanchi has four, one on each side.', d: `${rect(144, 128, 7, 90)}${rect(189, 128, 7, 90)}M130 120Q170 110 210 120v8Q170 118 130 128ZM130 136Q170 126 210 136v7Q170 133 130 143ZM130 151Q170 141 210 151v7Q170 148 130 158Z`, at: [170, 180] },
      { id: 'path', name: 'Pradakshina path', note: 'The path for walking around the stupa in worship.', d: rect(26, 219, 288, 8), at: [170, 238] },
    ],
  },
  {
    id: 'nagara',
    title: 'Nagara temple',
    topic: 'GS1.ART.04',
    src: NCERT,
    whole: { q: 'Which temple style is this, and what gives it away?', a: 'Nagara, the north Indian style: a curving shikhara crowned by an amalaka and kalasha, a raised platform, and no large boundary wall or gopuram.' },
    detail: 'M224 205V178a11 11 0 0 1 22 0V205M62 205V160M80 205V160M98 205V160M116 205V160M134 205V160M200 120H270M208 95H262M216 70H254',
    parts: [
      { id: 'jagati', name: 'Jagati', note: 'The raised stone platform, with steps up to it.', d: 'M22 205H316V225H8V215H22Z', at: [60, 216] },
      { id: 'mandapa', name: 'Mandapa', note: 'The pillared hall where worshippers gather.', d: 'M44 205V156L98 112L152 156V205Z', at: [98, 142] },
      { id: 'antarala', name: 'Antarala', note: 'The vestibule joining the mandapa to the sanctum.', d: 'M152 205V152L166 138L180 152V205Z', at: [166, 180] },
      { id: 'garbha', name: 'Garbhagriha', note: 'The small, dark sanctum that holds the main icon.', d: rect(180, 150, 110, 55), at: [272, 180] },
      { id: 'shikhara', name: 'Shikhara', note: 'The curving, mountain-like spire over the sanctum.', d: 'M180 150C185 98 204 58 222 44H248C266 58 285 98 290 150Z', at: [235, 107] },
      { id: 'amalaka', name: 'Amalaka', note: 'The ribbed stone disc on top of the spire.', d: ellipse(235, 38, 22, 7), at: [272, 40] },
      { id: 'kalasha', name: 'Kalasha', note: 'The pot-shaped finial above the amalaka.', d: 'M231 31C223 26 226 16 233 16L235 6L237 16C244 16 247 26 239 31Z', at: [256, 16] },
    ],
  },
  {
    id: 'dravida',
    title: 'Dravida temple',
    topic: 'GS1.ART.04',
    src: NCERT,
    whole: { q: 'Which temple style is this, and what gives it away?', a: 'Dravida, the south Indian style: a stepped pyramidal vimana, a gopuram in the boundary wall and a tank inside the complex.' },
    base: 'M0 215H104M158 215H340',
    detail: 'M46 215V186a9 9 0 0 1 18 0V215M28 175H82M32 150H78M36 125H74M40 100H70M176 215V182M192 215V182M208 215V182',
    parts: [
      { id: 'prakara', name: 'Prakara', note: 'The high boundary wall around the whole complex.', d: rect(6, 172, 14, 43) + rect(318, 172, 14, 43), at: [325, 160] },
      { id: 'gopuram', name: 'Gopuram', note: 'The entrance gateway tower in the front wall.', d: 'M20 215L42 70H68L90 215ZM38 70C38 54 72 54 72 70Z', at: [55, 88] },
      { id: 'tank', name: 'Temple tank', note: 'The water reservoir inside the complex.', d: 'M104 215H110V222H116V229H146V222H152V215H158V236H104Z', at: [131, 206] },
      { id: 'mandapa', name: 'Mandapa', note: 'The pillared hall in front of the sanctum.', d: 'M166 215V182H160V172H222V215Z', at: [190, 160] },
      { id: 'garbha', name: 'Garbhagriha', note: 'The sanctum that holds the main icon.', d: rect(222, 165, 80, 50), at: [262, 192] },
      { id: 'vimana', name: 'Vimana', note: 'The stepped pyramid tower over the sanctum. It climbs in straight storeys, not a curve.', d: 'M220 165V145H304V165ZM228 145V125H296V145ZM236 125V105H288V125ZM244 105V87H280V105Z', at: [262, 135] },
      { id: 'shikhara', name: 'Shikhara (or stupika)', note: 'In the south, shikhara means only this crowning cap, often octagonal.', d: 'M246 87L242 74L250 60H274L282 74L278 87ZM259 60L262 44L265 60Z', at: [298, 72] },
    ],
  },
  {
    id: 'capital',
    title: 'Ashokan pillar, Sarnath',
    topic: 'GS1.ART.02',
    src: NCERT,
    detail: `${circle(170, 110, 7)}${spokes(170, 110, 7, 12)}M150 122V158M160 122V163M170 122V164M180 122V163M190 122V158`,
    parts: [
      { id: 'wheel', name: 'Dharmachakra', note: 'The crowning wheel of law, now broken and kept in the Sarnath museum. It is missing from the State Emblem.', d: circle(170, 30, 20) + spokes(170, 30, 20, 16), at: [208, 30] },
      { id: 'lions', name: 'Four lions, back to back', note: 'Addorsed lions facing the four directions; only three show from any side.', d: `M138 101L142 74H198L202 101Z${circle(147, 70, 10)}${circle(193, 70, 10)}${circle(170, 66, 14)}`, at: [222, 80] },
      { id: 'abacus', name: 'Abacus', note: 'Carved with an elephant, a bull, a horse and a lion, with 24-spoked wheels between them.', d: rect(126, 101, 88, 18), at: [232, 111] },
      { id: 'lotus', name: 'Lotus bell', note: 'The bell-shaped inverted lotus under the abacus.', d: 'M134 119C118 146 138 160 148 166H192C202 160 222 146 206 119Z', at: [228, 144] },
      { id: 'shaft', name: 'Shaft', note: 'Cut from a single rock. Achaemenian pillars were built up in pieces.', d: 'M152 166L147 244H193L188 166Z', at: [170, 206] },
    ],
  },
  {
    id: 'chaitya',
    title: 'Chaitya hall, plan',
    topic: 'GS1.ART.03',
    src: 'the Buddhist rock-cut halls at Karla and Bhaja',
    whole: { q: 'Seen from above: is this a chaitya or a vihara? How can you tell?', a: 'A chaitya, the prayer hall: a long nave ending in a rounded apse with a stupa in it. A vihara is where monks lived, with small cells around a hall.' },
    base: 'M30 105V55H232A70 70 0 0 1 232 195H30V145',
    parts: [
      { id: 'aisle', name: 'Side aisles', note: 'The passages behind the pillars. They join behind the stupa, so worshippers can walk around it.', d: 'M34 59H232A66 66 0 0 1 232 191H34V171H232A46 46 0 0 0 232 79H34Z', at: [130, 69] },
      { id: 'nave', name: 'Nave', note: 'The long central hall between the two rows of pillars.', d: rect(50, 90, 140, 70), at: [118, 125] },
      { id: 'apse', name: 'Apse', note: 'The rounded far end of the hall.', d: 'M194 90H232A35 35 0 0 1 232 160H194Z', at: [204, 101] },
      { id: 'pillars', name: 'Pillars', note: 'Two rows that part the nave from the aisles and curve behind the stupa.', d: [58, 80, 102, 124, 146, 168, 190, 212].map((x) => circle(x, 84, 3.5) + circle(x, 166, 3.5)).join('') + [-70, -35, 0, 35, 70].map((a) => circle(232 + 41 * Math.cos((a * Math.PI) / 180), 125 + 41 * Math.sin((a * Math.PI) / 180), 3.5)).join(''), at: [146, 178] },
      { id: 'stupa', name: 'Stupa', note: 'The object of worship, standing in the apse.', d: circle(236, 125, 17), at: [236, 125] },
      { id: 'door', name: 'Entrance', note: 'Above it sits the great horseshoe-shaped chaitya window that lights the hall.', d: rect(24, 105, 12, 40), at: [14, 125] },
    ],
  },
  {
    id: 'taj',
    title: 'Mughal tomb, Taj Mahal',
    topic: 'GS1.ART.05',
    src: 'the Taj Mahal, Agra',
    base: 'M104 200V125H236V200Z',
    detail: 'M154 200V160Q154 146 170 136Q186 146 186 160V200M114 200V180Q122 168 130 180V200M210 200V180Q218 168 226 180V200M114 160V146Q122 136 130 146V160ZM210 160V146Q218 136 226 146V160Z',
    parts: [
      { id: 'plinth', name: 'Plinth', note: 'The raised square platform. The minarets stand at its corners.', d: rect(38, 200, 264, 16), at: [84, 208] },
      { id: 'minar', name: 'Minaret', note: 'Four free-standing towers, each over 40 m, with two balconies on the way up.', d: minaret(52) + minaret(288), at: [52, 60] },
      { id: 'pishtaq', name: 'Pishtaq', note: 'The high rectangular frame around the arched recess, the iwan.', d: `${rect(145, 116, 50, 84)}`, at: [170, 178] },
      { id: 'chhatri', name: 'Chhatri', note: 'The small domed kiosks around the main dome.', d: chhatri(122) + chhatri(218), at: [244, 104] },
      { id: 'drum', name: 'Drum', note: 'The cylinder that lifts the dome.', d: rect(147, 98, 46, 18), at: [170, 107] },
      { id: 'dome', name: 'Onion dome', note: 'The bulbous marble dome, about 35 m high.', d: 'M147 98C128 76 152 56 170 38C188 56 212 76 193 98Z', at: [170, 76] },
      { id: 'finial', name: 'Finial', note: 'The gilded crowning piece on the dome.', d: 'M168.5 40V16h3V40ZM166 30h8v4h-8Z', at: [190, 26] },
      { id: 'charbagh', name: 'Charbagh', note: 'The garden in front, cut into four by water channels, like the rivers of Paradise.', d: 'M60 222H160V244H40ZM180 222H280L300 244H180Z', at: [106, 234] },
    ],
  },
];

export const artById = (id: string) => ART.find((a) => a.id === id);
