import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { CloudBackupSection } from '@/components/cloud-backup';
import { load, memoryBackend, setBackend } from '@/data/kv';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('expo-crypto', () => ({ getRandomBytes: (n: number) => require('crypto').randomBytes(n) }));

const cloud: unknown[] = [];
beforeEach(() => {
  setBackend(memoryBackend({ 'ai-server': { url: 'https://s', key: 'k' }, 'quiz-history': ['q1'] }));
  cloud.length = 0;
  (global as any).fetch = jest.fn(async (url: string, init: { body: string }) => {
    const b = JSON.parse(init.body);
    if (url.endsWith('/v1/backup/put')) cloud.push(b);
    const out = url.endsWith('/v1/backup/get') ? { found: false } : { ok: true };
    return { ok: true, status: 200, json: async () => out };
  });
});

test('turning backup on asks for the code to be written down first, then backs up', async () => {
  await render(<CloudBackupSection />);
  expect(screen.getByText(/two years of cards/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Turn on backup'));
  const code = screen.getByText(/^([0-9A-Z]{4}-){5}[0-9A-Z]{4}$/).props.children as string;
  const start = () => screen.getByRole('button', { name: 'Start backing up' });
  expect(start().props.accessibilityState.disabled).toBe(true);
  await fireEvent.changeText(screen.getByLabelText('Last four characters of the code'), 'ZZZZ' === code.slice(-4) ? 'YYYY' : 'ZZZZ');
  expect(start().props.accessibilityState.disabled).toBe(true);
  await fireEvent.changeText(screen.getByLabelText('Last four characters of the code'), code.slice(-4).toLowerCase());
  expect(start().props.accessibilityState.disabled).toBe(false);
  await fireEvent.press(start());
  await waitFor(() => expect(screen.getByText(/Backed up just now/)).toBeTruthy(), { timeout: 15000 });
  expect(cloud).toHaveLength(1);
  // Plaintext keys hold '-', which base64 never does, so a random ciphertext can't match by chance (a bare 'q1' could).
  expect(JSON.stringify(cloud[0])).not.toContain('quiz-history');
  expect((load('sync-cfg', null) as any).vault).toMatch(/^[0-9a-f]{64}$/);
});
