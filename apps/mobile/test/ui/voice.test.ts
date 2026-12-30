import { beforeEach, expect, it, vi } from 'vitest';
import { inSentences, toSay } from '../../src/ui/text/sentences.ts';
import { hush, say } from '../../src/ui/voice.ts';

const heard = vi.hoisted((): string[] => []);
/** What the phone has to say: which line it speaks, and when somebody puts it away. */
const phone = vi.hoisted(() => ({
  reports: [] as Array<{ onDone(): void; onStopped(): void }>,
  goes: (_to: 'active' | 'inactive' | 'background'): void => {},
}));
vi.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: { addEventListener: (_: string, listener: typeof phone.goes) => void (phone.goes = listener) },
}));
vi.mock('expo-speech', () => ({
  speak: (text: string, reports: (typeof phone.reports)[number]) => {
    heard.push(text);
    phone.reports.push(reports);
  },
  stop: async () => void heard.push('(silence)'),
}));

beforeEach(() => {
  heard.splice(0);
  phone.reports.splice(0);
});

it('says one line at a time', () => {
  say({ text: 'Hello!', language: 'en-US' });
  say({ text: 'Shall we go?', language: 'en-US' });
  expect(heard).toEqual(['(silence)', 'Hello!', '(silence)', 'Shall we go?']);
  hush();
  expect(heard.at(-1)).toBe('(silence)');
});

it('reads a word that is kept in one line like any other', () => {
  say({ text: 'Tell your grown\u2011up.', language: 'en-US' });
  expect(heard.at(-1)).toBe('Tell your grown-up.');
  say({ text: 'Tell your grown-\u2060up.', language: 'en-US' });
  expect(heard.at(-1)).toBe('Tell your grown-up.');
});

it('lets a screen that goes to sleep stop its own line, but not what the next screen says already', () => {
  const stopFire = say({ text: 'A story for tonight', language: 'en-US' });
  const stopStory = say({ text: 'Once upon a time', language: 'en-US' });
  stopFire();
  expect(heard.at(-1)).toBe('Once upon a time');
  stopStory();
  expect(heard.at(-1)).toBe('(silence)');
});

it('says nothing any more when the phone goes into a pocket', () => {
  say({ text: 'Once upon a time', language: 'en-US' });
  phone.goes('inactive');
  expect(heard.at(-1), 'somebody only looks at the time').toBe('Once upon a time');
  phone.goes('background');
  expect(heard.at(-1)).toBe('(silence)');
});

it('closes the mouth of whoever was stopped, but not of whoever speaks now', () => {
  const closed: string[] = [];
  const speak = (who: string) =>
    say({ text: 'Hello!', who, language: 'en-US', onStopped: () => closed.push(who), onDone: () => closed.push(who) });
  speak('wick');
  speak('nana');
  // the phone tells it a moment later
  phone.reports[0]!.onStopped();
  expect(closed).toEqual([]);
  hush();
  phone.reports[1]!.onStopped();
  expect(closed).toEqual(['nana']);
});

it('takes a breath after a headline, which has no full stop', () => {
  expect(toSay('A new page', 'It is in the album.')).toBe('A new page. It is in the album.');
  expect(toSay('Walk home?', 'The sun is getting low')).toBe('Walk home? The sun is getting low.');
  expect(toSay('¿Volvemos a casa?', undefined, ' ')).toBe('¿Volvemos a casa?');
  expect(toSay('He said “hello!”', '')).toBe('He said “hello!”');
  expect(toSay('Your way home:', 'left')).toBe('Your way home: left.');
  // a goal, how far it is, and what it brings
  expect(inSentences(['Thirsty Shoes', 'Visit 2 wishing wells.', '1 of 2', undefined])).toBe(
    'Thirsty Shoes. Visit 2 wishing wells. 1 of 2.',
  );
  expect(inSentences([undefined, 'What Does It Need?', '3 of 3', 'Done'])).toBe('What Does It Need? 3 of 3. Done.');
});
