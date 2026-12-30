/**
 * The camera of the engine stands where the game sends it. Android took every command and carried out none: the parade in the real app asks the
 * same question (apps/mobile/src/debug/parade.ts), and here it is known that the question itself is right.
 */
import type { StageCreature, StageScene } from '../apps/mobile/src/contracts/stage.ts';
import { expect, test } from './support/game.ts';

const snoozle: StageCreature = { key: 'snoozle', speciesId: 'snoozle' };
const plumpo: StageCreature = { key: 'plumpo', speciesId: 'plumpo' };
/** One after the other, and the two in the middle have the same opening of the lens: that was what the camera stumbled over. */
const SCENES: StageScene[] = [
  { kind: 'title', lit: true },
  { kind: 'globe', view: 'overview' },
  { kind: 'encounter', creature: snoozle, mist: 1, realm: 'cozy-hollow' },
  { kind: 'encounter', creature: plumpo, mist: 0, realm: 'cozy-hollow' },
];

test('the camera of the engine follows the game from scene to scene', async ({ game }) => {
  test.slow();
  await game.open({ age: 'kid', stage: true });
  for (const scene of SCENES) {
    await game.do((g, wanted) => g.scene(wanted), scene);
    await game.everythingOnStage({ seconds: 60, longer: true });
    const name = scene.kind === 'encounter' ? `${scene.kind} with ${scene.creature.speciesId}` : scene.kind;
    await expect
      .poll(() => game.do((g) => g.camera()?.share ?? null), { message: `${name}: how far away it is` })
      .toBeLessThan(0.03);
    const off = await game.do((g) => g.camera());
    expect(off?.degrees, `${name}: where it looks`).toBeLessThan(2);
  }
});
