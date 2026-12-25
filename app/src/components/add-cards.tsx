import { View } from 'react-native';

import { Button, T } from '@/components/ui';
import { addCard, DECK_KEY, getDeck, NEW_CAP, removeCard, type Card } from '@/core/deck';
import type { NewCard } from '@/core/pictures';
import { useKV } from '@/data/kv';
import { space, usePalette } from '@/theme/tokens';

/** Puts a set of cards in the deck, says how many are there, and lets the unseen ones be taken out again. */
export function AddCards({ cards, small, what = 'cards' }: { cards: NewCard[]; small?: boolean; what?: string }) {
  const p = usePalette();
  const [deck] = useKV<Card[]>(DECK_KEY, getDeck());
  const byId = new Map(deck.map((c) => [c.id, c]));
  const left = cards.filter((c) => !byId.has(c.id));
  const unseen = cards.filter((c) => byId.has(c.id) && !byId.get(c.id)!.seen);
  if (!cards.length) return null;
  const n = left.length;
  const one = what.replace(/s$/, '');
  if (n)
    return (
      <View style={{ marginTop: space.md }}>
        <Button small={small} kind={small ? 'ghost' : 'primary'} style={small ? { alignSelf: 'flex-start' } : undefined} label={`Add ${n === cards.length ? '' : 'the other '}${n} ${n === 1 ? one : what} to revision`} onPress={() => left.forEach((c) => addCard(c))} />
        {n > NEW_CAP ? (
          <T v="note" style={{ marginTop: 6 }}>
            They join at up to {NEW_CAP} new cards a day.
          </T>
        ) : null}
      </View>
    );
  return (
    <View style={{ marginTop: space.md }}>
      <T v="note" color={p.done}>
        ✓ {cards.length === 1 ? 'In your deck.' : `All ${cards.length} are in your deck.`}
      </T>
      {unseen.length ? <Button small kind="quiet" style={{ alignSelf: 'flex-start', marginTop: 6 }} label={cards.length === 1 ? 'Take it out' : `Take out the ${unseen.length} not seen yet`} onPress={() => unseen.forEach((c) => removeCard(c.id))} /> : null}
    </View>
  );
}
