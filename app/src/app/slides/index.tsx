import { View } from 'react-native';

import { DeckRow } from '@/components/slides';
import { Box, Screen, Section, T } from '@/components/ui';
import { SUBJECTS } from '@/content/books';
import { deckName, useDecks } from '@/content/decks';
import { space } from '@/theme/tokens';

/** Every slide deck, by subject and chapter. */
export default function SlidesScreen() {
  const decks = useDecks();
  return (
    <Screen back="Back" title="Slide decks">
      <T v="h1" style={{ marginTop: space.lg }}>
        Slide decks
      </T>
      <T v="note" style={{ marginTop: space.xs }}>
        Made in NotebookLM from the book units. Open one to read it through, or Present to show it full screen.
      </T>
      {decks.length === 0 ? (
        <Box style={{ marginTop: space.lg }}>
          <T v="body">No decks yet. Make one in NotebookLM from a unit, download it as PDF, and add it with scripts/build_decks.py. It shows up here on its own.</T>
        </Box>
      ) : null}
      {SUBJECTS.map((s) => {
        const ds = decks.filter((d) => d.subject === s.id);
        if (!ds.length) return null;
        const chapters = [...new Set(ds.map((d) => d.chapter))];
        const titleOf = (n: number) => s.books[0].stages.flatMap((st) => st.chapters).find((c) => Number(c.n) === n)?.title;
        return chapters.map((n) => (
          <Section key={`${s.id}-${n}`} title={`Chapter ${n}${titleOf(n) ? `: ${titleOf(n)}` : ''}`} hint={s.title}>
            <View>
              {ds
                .filter((d) => d.chapter === n)
                .map((d) => (
                  <DeckRow key={d.id} d={d} title={deckName(d)} />
                ))}
            </View>
          </Section>
        ));
      })}
    </Screen>
  );
}
