/**
 * Design system, from docs/design-principles.md ("Visual system").
 * The answer script: white paper, blue-black ink, hairline rules carry the structure.
 * Chakra blue for calm focus (one cover per screen), saffron only for the next action and exam days,
 * green for done, amber for mistakes. No red anywhere (Yerkes–Dodson).
 */
import { useColorScheme } from 'react-native';

const light = {
  bg: '#ffffff',
  ink: '#171b3d',
  mute: '#5a6080',
  line: '#e3e5ef',
  soft: '#f4f5fa',
  band: '#1b2a8c',
  bandBg: '#1b2a8c',
  onBand: '#ffffff',
  sun: '#ff8a1f',
  onSun: '#1b1200',
  est: '#8a5a00',
  amber: '#b26b00',
  amberSoft: '#fff3df',
  done: '#1f9d6b',
  doneSoft: '#e4f6ee',
  gs: '#4c5fd6',
  psir: '#5a3fb0',
  stat: '#0b6f80',
  essay: '#6b7088',
  rec: '#8e9df5',
};

const dark: typeof light = {
  bg: '#0b1024',
  ink: '#eef0fa',
  mute: '#a6acc8',
  line: '#232a4a',
  soft: '#141c3a',
  band: '#8fa0ff',
  bandBg: '#1b2a8c',
  onBand: '#ffffff',
  sun: '#ff8a1f',
  onSun: '#1b1200',
  est: '#ffc27a',
  amber: '#ffc27a',
  amberSoft: '#2a2210',
  done: '#3cc98f',
  doneSoft: '#11291f',
  gs: '#7d8ff0',
  psir: '#b9a6ff',
  stat: '#5fd0dc',
  essay: '#a6acc8',
  rec: '#4559c9',
};

export type Palette = typeof light;
export const palettes = { light, dark };

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Archivo for figures and headings, Source Sans 3 for text. */
export const fonts = {
  head: 'Archivo_700Bold',
  headHeavy: 'Archivo_800ExtraBold',
  headMed: 'Archivo_500Medium',
  body: 'SourceSans3_400Regular',
  bodyBold: 'SourceSans3_600SemiBold',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 36 };
/** Radius follows hierarchy: lg for the one cover per screen, md for tiles, sm for inputs, pill only for actions and chips. */
export const radius = { sm: 6, md: 12, lg: 18, pill: 999 };

/**
 * Type scale on a 16 px base, about a minor third apart: 13 · 14 · 16 · 17 · 20 · 28 · 64.
 * Lesson text (Learn, lectures, the Optional) reads one step larger: read 17 on a 28 line (1.65) and
 * note 15 on 22 for hints, because long study reading on a phone at arm's length tires the eye first.
 */
export const type = { label: 13, small: 14, note: 15, body: 16, read: 17, h3: 17, h2: 20, h1: 28, num: 24, hero: 64 };

/** Colour for a paper id (GS1, PSIR2, STAT1, ESSAY…). Optionals keep their own colours everywhere. */
export function paperColor(p: Palette, paper: string): string {
  if (paper.startsWith('PSIR')) return p.psir;
  if (paper.startsWith('STAT')) return p.stat;
  if (paper.startsWith('ESSAY')) return p.essay;
  return p.gs;
}
