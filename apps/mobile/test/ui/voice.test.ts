import { beforeEach, expect, it, vi } from 'vitest';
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
