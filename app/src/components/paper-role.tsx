/** Paper roles (just pass / gets you in / counts for rank) and how much of a paper's syllabus is reached. */
import { View } from 'react-native';

import { T } from '@/components/ui';
import type { PaperGuide, Role } from '@/content/exam-structure';
import { topicsOf } from '@/content/syllabus';
import { fonts, radius, usePalette, type Palette } from '@/theme/tokens';

export const ROLE_LABEL: Record<Role, string> = { gate: 'Just pass', screen: 'Gets you in', rank: 'Counts for rank' };

export function roleColor(p: Palette, r: Role) {
  return r === 'rank' ? p.band : r === 'screen' ? p.sun : p.mute;
}

/** Topics of the paper's own syllabus papers, reached so far. Prelims GS counts GS I-III too; OPT only the Optionals still in play. */
export function feedCoverage(g: PaperGuide, cov: Record<string, { l?: number | null; d?: number | null }>, optionals: string[]) {
  const own = g.id === 'OPT' ? g.feeds.filter((f) => (f.startsWith('PSIR') ? optionals.includes('PSIR') : optionals.includes('Statistics'))) : g.id === 'PRE' ? g.feeds : g.feeds.slice(0, 1);
  const ids = own.flatMap((f) => topicsOf(f).map((t) => t.id));
  return { total: ids.length, linked: ids.filter((id) => cov[id]?.l != null).length };
}

export function Tag({ role }: { role: Role }) {
  const p = usePalette();
  const c = roleColor(p, role);
  return (
    <View style={{ borderWidth: 1.5, borderColor: c, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 1 }}>
      <T v="small" style={{ fontSize: 12, fontFamily: fonts.head }} color={c}>
        {ROLE_LABEL[role]}
      </T>
    </View>
  );
}
