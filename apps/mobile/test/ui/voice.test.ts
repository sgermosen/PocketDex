import { beforeEach, expect, it, vi } from 'vitest';
import { inSentences, toSay } from '../../src/ui/text/sentences.ts';
import { hush, say } from '../../src/ui/voice.ts';

const heard = vi.hoisted((): string[] => []);
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('expo-speech', () => ({
  speak: (text: string) => heard.push(text),
  stop: async () => void heard.push('(silence)'),
}));

beforeEach(() => void heard.splice(0));

it('says one line at a time', () => {
  say({ text: 'Hello!', language: 'en-US' });
  say({ text: 'Shall we go?', language: 'en-US' });
  expect(heard).toEqual(['(silence)', 'Hello!', '(silence)', 'Shall we go?']);
  hush();
  expect(heard.at(-1)).toBe('(silence)');
});

it('lets a screen that goes to sleep stop its own line, but not what the next screen says already', () => {
  const stopFire = say({ text: 'A story for tonight', language: 'en-US' });
  const stopStory = say({ text: 'Once upon a time', language: 'en-US' });
  stopFire();
  expect(heard.at(-1)).toBe('Once upon a time');
  stopStory();
  expect(heard.at(-1)).toBe('(silence)');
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
