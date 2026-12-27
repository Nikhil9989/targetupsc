import { useLocalSearchParams } from 'expo-router';

import { Talk } from '@/components/talk';
import { Screen, T } from '@/components/ui';
import { subjectOf } from '@/core/talk';
import { space } from '@/theme/tokens';

/** A book unit taught in conversation. */
export default function TalkScreen() {
  const { unit } = useLocalSearchParams<{ unit: string }>();
  const s = subjectOf(String(unit));
  if (!s)
    return (
      <Screen back="Back" title="Talk">
        <T v="body" style={{ marginTop: space.lg }}>
          This unit is not in the app yet.
        </T>
      </Screen>
    );
  return <Talk key={s.id} subject={s} />;
}
