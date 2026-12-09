import { Box, Screen, T } from '@/components/ui';
import { space } from '@/theme/tokens';

/** A screen whose port lands in a later phase. Says what is coming, so the tap is never a dead end. */
export function Coming({ title, phase, what }: { title: string; phase: number; what: string }) {
  return (
    <Screen back="Back" title={title}>
      <Box tone="soft" style={{ marginTop: space.xl }}>
        <T v="label">Arrives in phase {phase}</T>
        <T v="h2" style={{ marginTop: 4 }}>
          {title}
        </T>
        <T v="small" style={{ marginTop: space.sm }}>
          {what}
        </T>
      </Box>
    </Screen>
  );
}
