import { router } from 'expo-router';
import { View } from 'react-native';

import { BookHero } from '@/components/book-hero';
import { Bar, LinkRow, Screen, Section, T } from '@/components/ui';
import { READ_KEY, type ReadState } from '@/content/books';
import { useDecks } from '@/content/decks';
import { finished, finishedCount, LAST_KEY, nextStep, PATH } from '@/core/book-plan';
import { today } from '@/core/schedule';
import { useKV } from '@/data/kv';
import { space } from '@/theme/tokens';

/** Learn: the book leads. The next unit, the stage it belongs to chapter by chapter, then the other ways in. */
export default function Learn() {
  const [read] = useKV<ReadState>(READ_KEY, {});
  const [last] = useKV<string | null>(LAST_KEY, null);
  const step = nextStep(read, last);
  const t = today();
  const decks = useDecks();
  const done = finishedCount(read);
  const stage = step ? PATH.filter((s) => s.book === step.book && s.stage === step.stage) : [];
  const chapters = [...new Set(stage.map((s) => s.chapter))].map((n) => {
    const units = stage.filter((s) => s.chapter === n);
    return { n, title: units[0].chapterTitle, total: units.length, done: units.filter((s) => finished(s.unit, read)).length };
  });
  const openBook = (chapter?: string) => router.push({ pathname: '/book', params: { subject: (step ?? PATH[0]).subject.id, ...(chapter ? { chapter } : {}) } });

  return (
    <Screen>
      <T v="h1" style={{ marginTop: space.lg }}>
        Learn
      </T>
      <View style={{ marginTop: space.lg }}>
        <BookHero />
      </View>

      {step ? (
        <Section title={`Stage ${step.stage}: ${step.stageName.split(':')[0]}`}>
          {chapters.map((c) => (
            <LinkRow key={c.n} label={c.title} hint={`Chapter ${c.n}`} right={c.done === c.total ? 'Done' : `${c.done} of ${c.total}`} onPress={() => openBook(c.n)} />
          ))}
        </Section>
      ) : null}

      <Section title="The whole book" right={<T v="note">{`${done} of ${PATH.length} units`}</T>}>
        <Bar value={PATH.length ? done / PATH.length : 0} />
        <View style={{ marginTop: space.sm }}>
          <LinkRow label="All chapters" onPress={() => openBook()} />
          {decks.length ? <LinkRow label="Slides" right={String(decks.length)} href="/slides" /> : null}
        </View>
      </Section>

      <Section title="More to learn from">
        <LinkRow label="Your Optional" hint="PSIR and Statistics" href="/optional" />
        {t.kind !== 'sweep' ? <LinkRow label="One theme across papers" hint={t.anchor.title} href="/theme" /> : null}
        <LinkRow label="Library and notes" href="/library" />
        <LinkRow label="Syllabus map" href="/syllabus" />
      </Section>
    </Screen>
  );
}
