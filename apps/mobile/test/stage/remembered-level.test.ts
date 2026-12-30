/** The level of this phone from one start of the app to the next. */
import { expect, it, vi } from 'vitest';
import { MemoryLocal } from '../support/memory.ts';

vi.mock('../../src/state/index.ts', () => ({ useDevice: () => undefined }));
vi.mock('../../src/state/battery.ts', () => ({ useLowPower: () => false }));
vi.mock('react-native-reanimated', () => ({ useReducedMotion: () => false }));
const { createMeasured, recallLevel, settleLevel } = await import('../../src/stage/use-quality.ts');

const local = new MemoryLocal();
const phone = (version: string) => ({ local, device: { version } });

it('survives a restart and not a new version', async () => {
  const first = createMeasured();
  await recallLevel(phone('1.0.0'), first);
  expect(first.getState()).toMatchObject({ level: 'normal', settled: false, recalled: true });
  settleLevel('low', phone('1.0.0'), first);

  const restarted = createMeasured();
  expect(restarted.getState().recalled).toBe(false);
  await recallLevel(phone('1.0.0'), restarted);
  expect(restarted.getState()).toMatchObject({ level: 'low', settled: true, recalled: true });

  const updated = createMeasured();
  await recallLevel(phone('1.1.0'), updated);
  expect(updated.getState()).toMatchObject({ level: 'normal', settled: false, recalled: true });
});

it('does not touch what a test has set by hand, and opens the stage when the phone cannot read', async () => {
  const byHand = createMeasured();
  byHand.setState({ level: 'high', fixed: true });
  await recallLevel(phone('1.0.0'), byHand);
  expect(byHand.getState()).toMatchObject({ level: 'high', recalled: true });

  const broken = createMeasured();
  await recallLevel(
    { local: { ...local, get: () => Promise.reject(new Error('full')) } as never, device: { version: '1' } },
    broken,
  );
  expect(broken.getState()).toMatchObject({ level: 'normal', recalled: true });
});
