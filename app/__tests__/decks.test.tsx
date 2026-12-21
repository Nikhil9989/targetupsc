import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import DeckScreen from '@/app/slides/[id]';
import SlidesScreen from '@/app/slides';
import { slideUrl, type Deck } from '@/content/decks';
import { memoryBackend, setBackend } from '@/data/kv';

const mockLock = jest.fn(() => Promise.resolve());
jest.mock('expo-screen-orientation', () => ({ lockAsync: (...a: unknown[]) => mockLock(...(a as [])), OrientationLock: { LANDSCAPE: 'L', PORTRAIT_UP: 'P' } }));
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const deck: Deck = { id: 'eco-11a', subject: 'economy', unit: 'eco-11a', chapter: 11, label: '', title: 'Balance of Payments', slides: 4, w: 1600, h: 900, v: 'abc', made: '2026-12-21' };

beforeEach(() => {
  setBackend(memoryBackend());
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ decks: [deck] }) })) as unknown as typeof fetch;
});

test('slide images are numbered from 01 and carry the deck version', () => {
  expect(slideUrl(deck, 0)).toMatch(/website\/decks\/economy\/eco-11a\/01\.webp\?v=abc$/);
  expect(slideUrl(deck, 9)).toMatch(/\/10\.webp\?v=abc$/);
});

test('the deck list shows fetched decks by chapter', async () => {
  render(<SlidesScreen />);
  await waitFor(() => expect(screen.getByText('Chapter 11: External Sector')).toBeTruthy());
  expect(screen.getByText('Balance of Payments')).toBeTruthy();
});

test('a deck steps through its slides and presents in landscape', async () => {
  mockParams = { id: 'eco-11a' };
  render(<DeckScreen />);
  await waitFor(() => expect(screen.getByText('1 / 4')).toBeTruthy());
  fireEvent.press(screen.getByLabelText('Next slide'));
  expect(await screen.findByText('2 / 4')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Slide 4'));
  expect(await screen.findByText('4 / 4')).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByText('Present')));
  expect(mockLock).toHaveBeenCalledWith('L');
  await act(async () => fireEvent.press(screen.getByLabelText('Stop presenting')));
  expect(mockLock).toHaveBeenLastCalledWith('P');
});
