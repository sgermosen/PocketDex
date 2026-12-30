/** Who plays with things to touch instead of gestures, and how a game knows that somebody listens to a screen reader. */
import { beforeEach, expect, it, vi } from 'vitest';
import { MODELS } from '../../src/games/models/index.ts';
import type { Player } from '../../src/games/models/model.ts';
import { playsBig } from '../../src/games/models/model.ts';

const phone = vi.hoisted(() => ({
  OS: 'android',
  reads: false,
  tell: (_on: boolean): void => undefined,
}));
vi.mock('react-native', () => ({
  Platform: phone,
  AccessibilityInfo: {
    isScreenReaderEnabled: async () => phone.reads,
    addEventListener: (event: string, tell: (on: boolean) => void) => {
      if (event === 'screenReaderChanged') phone.tell = tell;
    },
  },
}));
/** The app starts on this phone. */
async function start(OS: string, reads: boolean): Promise<() => boolean> {
  Object.assign(phone, { OS, reads });
  vi.resetModules();
  const { readerIsOn } = await import('../../src/games/parts/reader.ts');
  await Promise.resolve();
  return readerIsOn;
}
beforeEach(() => {
  phone.tell = () => undefined;
});

const big = (who: Partial<Player>): string[] => {
  const nobody: Player = { bigButtons: false, little: false, calm: false, reader: false };
  return Object.entries(MODELS).flatMap(([id, model]) => (playsBig(model, { ...nobody, ...who }) ? [id] : []));
};
it('are all games for the youngest and with big buttons, and otherwise only what would fly, close in or be silent', () => {
  expect(big({})).toEqual([]);
  expect(big({ bigButtons: true })).toHaveLength(8);
  expect(big({ little: true })).toHaveLength(8);
  expect(big({ calm: true })).toEqual(['tickle-bubbles', 'tippy-tap']);
  expect(big({ reader: true })).toEqual(['tippy-tap']);
});

it.each(['android', 'ios'])(
  'is known from the start of the app, and when somebody switches it on later (%s)',
  async (OS) => {
    expect((await start(OS, true))()).toBe(true);
    const readerIsOn = await start(OS, false);
    expect(readerIsOn()).toBe(false);
    phone.tell(true);
    expect(readerIsOn()).toBe(true);
    phone.tell(false);
    expect(readerIsOn()).toBe(false);
  },
);

it('is never believed of a browser, which always says yes', async () => {
  expect((await start('web', true))()).toBe(false);
});
