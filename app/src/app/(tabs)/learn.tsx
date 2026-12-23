import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BookHero } from '@/components/book-hero';
import { LinkRow, Screen, Sheet, T } from '@/components/ui';
import { READ_KEY, type ReadState } from '@/content/books';
import { useDecks } from '@/content/decks';
import { finished, finishedCount, LAST_KEY, nextStep, PATH } from '@/core/book-plan';
import { today } from '@/core/schedule';
import { plural } from '@/core/time';
import { useKV } from '@/data/kv';
import { space } from '@/theme/tokens';

/** Learn: the book leads. The next unit, then four rows; the stage's chapters and the other ways in open as sheets. */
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
  const stageDone = chapters.reduce((n, c) => n + c.done, 0);
  const [sheet, show] = useState<'stage' | 'more' | null>(null);
  const hide = () => show(null);
  const openBook = (chapter?: string) => {
    hide();
    router.push({ pathname: '/book', params: { subject: (step ?? PATH[0]).subject.id, ...(chapter ? { chapter } : {}) } });
  };

  return (
    <Screen>
      <T v="h1" style={{ marginTop: space.lg }}>
        Learn
      </T>
      <View style={{ marginTop: space.lg }}>
        <BookHero />
      </View>

      <View style={{ marginTop: space.lg }}>
        {step ? <LinkRow label={`Stage ${step.stage}: ${step.stageName.split(':')[0]}`} hint={plural(chapters.length, 'chapter')} right={`${stageDone} of ${plural(stage.length, 'unit')}`} onPress={() => show('stage')} /> : null}
        <LinkRow label="The whole book" right={`${done} of ${plural(PATH.length, 'unit')}`} onPress={() => openBook()} />
        <LinkRow label="Your Optional" hint="PSIR and Statistics" href="/optional" />
        <LinkRow label="More to learn from" hint={decks.length ? 'Slides, library, syllabus map' : 'Library, syllabus map'} onPress={() => show('more')} />
      </View>

      <Sheet open={sheet === 'stage'} onClose={hide} title={step ? `Stage ${step.stage}: ${step.stageName.split(':')[0]}` : undefined}>
        {chapters.map((c) => (
          <LinkRow key={c.n} label={c.title} hint={`Chapter ${c.n}`} right={c.done === c.total ? 'Done' : `${c.done} of ${c.total}`} onPress={() => openBook(c.n)} />
        ))}
      </Sheet>

      <Sheet open={sheet === 'more'} onClose={hide} title="More to learn from">
        {decks.length ? <LinkRow label="Slides" right={String(decks.length)} href="/slides" /> : null}
        <LinkRow label="Library and notes" href="/library" />
        <LinkRow label="Syllabus map" href="/syllabus" />
        {t.kind !== 'sweep' ? <LinkRow label="One theme across papers" hint={t.anchor.title} href="/theme" /> : null}
      </Sheet>
    </Screen>
  );
}
