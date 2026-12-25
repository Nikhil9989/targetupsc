import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import Listen from '@/app/listen';
import { BookHero } from '@/components/book-hero';
import { UNITS, unitById } from '@/content/books';
import { getRead, nextStep, PATH } from '@/core/book-plan';
import { minutesOf, playlist, RECALL, savePlace, scriptOf, startLine } from '@/core/listen';
import { sentences, toSpeech } from '@/core/speech';
import { load, memoryBackend, setBackend } from '@/data/kv';
import { listenTo, report, setEngine } from '@/data/narrator';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true }, useLocalSearchParams: jest.fn(() => ({})) }));

const voice = { start: jest.fn(), append: jest.fn(), command: jest.fn(), seek: jest.fn(), setRate: jest.fn() };
beforeEach(() => {
  setBackend(memoryBackend());
  jest.clearAllMocks();
  setEngine(voice);
});

describe('written text to speech', () => {
  test.each([
    ['₹2.5 lakh crore', '2.5 lakh crore rupees'],
    ['US$ 19.2 billion, or $67.0 bn', '19.2 billion US dollars, or 67.0 billion dollars'.replace('US', 'U S')],
    ['a $5 trillion economy', 'a 5 trillion dollar economy'],
    ['₹10-20 lakh', '10 to 20 lakh rupees'],
    ['**4% ±2%** in 2026-27', '4 percent plus or minus 2 percent in 2026 to 27'],
    ['reserves of "-74.9"', 'reserves of minus 74.9'],
    ['NPAs, NABARD and the RBI', "N P A's, Nabard and the R B I"],
    ['BoP in Q2 2026-27', 'B O P in Q 2 of 2026 to 27'],
    ['Jan Dhan began in Aug 2014', 'Jan Dhan began in August 2014'],
    ['Jul-Sep 2026', 'July to September 2026'],
    ['MCLR (2016) → repo', 'M C L R, 2016, then repo'],
    ['₹20/kg', '20 rupees per kilogram'],
    ['Narasimham Committee II', 'Narasimham Committee 2'],
    ['Section 45ZB (see eco-04a)', 'Section 45 Z B'],
    ['[RBI](https://rbi.org.in) says so', 'R B I says so'],
  ])('%s', (a, b) => expect(toSpeech(a)).toBe(b));

  test('sentences split at ends, not at initials or "No. 45"', () => {
    expect(sentences('Dr. Rajan led it. It grew 2.5% a year.')).toEqual(['Dr. Rajan led it.', 'It grew 2.5% a year.']);
    expect(sentences('No. They are transfers.')).toEqual(['No.', 'They are transfers.']);
    expect(sentences('Order No. 45 stands.')).toEqual(['Order No. 45 stands.']);
  });
});

describe('scripts', () => {
  test('every unit reads clean: no signs, links, unit codes or empty lines, and nothing too long for the voice', () => {
    const bad: string[] = [];
    for (const u of UNITS)
      for (const l of scriptOf(u).lines)
        if (/[^\x20-\x7eéáíçüúãóêô]|[=<>[\]{}|\\@#*_~^/$+]|https?:|eco-\d|\.\.|undefined|January Dhan/.test(l.say) || !l.say.trim() || l.say.length > 1000) bad.push(`${u.id}: ${l.say}`);
    expect(bad).toEqual([]);
  });

  test('parts point at their own first line, and every unit ends in recall', () => {
    for (const u of UNITS) {
      const s = scriptOf(u);
      s.parts.forEach((p, i) => expect(s.lines[p.at]).toMatchObject({ part: i, kind: 'part' }));
      expect(s.parts[s.parts.length - 1].title).toBe(RECALL);
      expect(minutesOf(u)).toBeGreaterThan(4);
    }
  });

  test('a flashcard is asked, waited on, then answered; a wrong belief is asked, never stated', () => {
    const s = scriptOf(unitById('eco-11a')!);
    const q = s.lines.findIndex((l) => l.show === 'What are invisibles?');
    expect(s.lines[q]).toMatchObject({ kind: 'q', gap: 5000 });
    expect(s.lines[q + 1].kind).toBe('a');
    const myth = s.lines.findIndex((l) => l.show.includes('Remittances are capital'));
    expect(s.lines[myth].say).toBe('True or false? Remittances are capital.');
    expect(s.lines[myth + 1]).toMatchObject({ say: 'No.', kind: 'a' });
  });
});

describe('listening', () => {
  test('starts where it stopped, and queues the units after it', () => {
    jest.useFakeTimers();
    const id = PATH[0].unit.id;
    savePlace({ unit: id, line: 12 });
    listenTo(id);
    expect(voice.start).toHaveBeenCalledWith([scriptOf(PATH[0].unit)], id, 12, 1);
    jest.runAllTimers();
    expect(voice.append.mock.calls.map((c) => c[0][0].id)).toEqual(PATH.slice(1, 8).map((s) => s.unit.id));
    jest.useRealTimers();
    expect(playlist(PATH[PATH.length - 1].unit.id)).toHaveLength(1);
  });

  test('a unit heard to the end starts over, and no part is marked done by listening', () => {
    const u = PATH[0].unit;
    report({ status: 'playing', unit: u.id, line: scriptOf(u).lines.length - 1 });
    expect(startLine(u.id)).toBe(0);
    expect(getRead()).toEqual({});
  });

  test('player: shows the line, hides an answer until it is said, and controls the voice', async () => {
    const u = unitById('eco-11a')!;
    const s = scriptOf(u);
    const q = s.lines.findIndex((l) => l.show === 'What are invisibles?');
    (useLocalSearchParams as jest.Mock).mockReturnValue({ unit: u.id });
    await render(<Listen />);
    await fireEvent.press(screen.getByLabelText('Play'));
    expect(voice.start).toHaveBeenCalled();
    await act(async () => report({ status: 'playing', unit: u.id, line: q }));
    expect(screen.getByText('What are invisibles?')).toBeTruthy();
    expect(screen.getByText('Your turn: answer aloud')).toBeTruthy();
    expect(screen.queryByText(s.lines[q + 1].show)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Skip'));
    expect(voice.seek).toHaveBeenLastCalledWith(q + 1);
    await fireEvent.press(screen.getByLabelText('Say again'));
    expect(voice.seek).toHaveBeenLastCalledWith(q - 1);
    await fireEvent.press(screen.getByLabelText('Pause'));
    expect(voice.command).toHaveBeenLastCalledWith('pause');
    await fireEvent.press(screen.getByText('Speed'));
    await fireEvent.press(screen.getByText('1.25×'));
    expect(voice.setRate).toHaveBeenCalledWith(1.25);
    expect(load('listen-rate', 1)).toBe(1.25);
    await fireEvent.press(screen.getByText('Parts'));
    await fireEvent.press(screen.getByText('Memory hooks'));
    expect(voice.seek).toHaveBeenLastCalledWith(s.parts.find((x) => x.title === 'Memory hooks')!.at);
    await act(async () => report({ status: 'idle', error: 'voice' }));
    expect(screen.getByText('No English voice answered')).toBeTruthy();
  });

  test('one tap from the cover; no button where nothing can speak', async () => {
    const u = nextStep()!.unit;
    const r = await render(<BookHero />);
    await fireEvent.press(screen.getByText(`Listen instead, ${minutesOf(u)} min`));
    expect(voice.start).toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/listen', params: { unit: u.id } });
    await r.unmount();
    setEngine(null);
    await render(<BookHero />);
    expect(screen.queryByText(/Listen/)).toBeNull();
  });
});
