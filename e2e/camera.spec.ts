/**
 * The camera of the engine stands where the game sends it. Android took every command and carried out none: the parade in the real app asks the
 * same question (apps/mobile/src/debug/parade.ts), and here it is known that the question itself is right.
 */
import type { StageCreature, StageScene } from '../apps/mobile/src/contracts/stage.ts';
import type { Game } from './support/game.ts';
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

/** How light the picture is where the clock of a phone stands: 0 = black, 1 = white. */
async function lightBehindTheClock(game: Game): Promise<number> {
  const strip = await game.page.screenshot({ clip: { x: 40, y: 0, width: 80, height: 5 } });
  return game.page.evaluate(
    async (url) => {
      const picture = new Image();
      picture.src = url;
      await picture.decode();
      const sheet = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!;
      sheet.drawImage(picture, 0, 0);
      const { data } = sheet.getImageData(0, 0, picture.width, picture.height);
      const share = [0.2126, 0.7152, 0.0722, 0];
      return data.reduce((sum, value, i) => sum + (value / 255) ** 2.2 * share[i % 4]!, 0) / (data.length / 4);
    },
    `data:image/png;base64,${strip.toString('base64')}`,
  );
}

test('the clock of the phone has dark letters on a light sky, and white ones at night', async ({ game }) => {
  test.slow();
  await game.open({ age: 'adult', at: '2026-05-30T15:00', stage: true });
  const friends = [plumpo, snoozle];
  const { profile, wardrobe } = (await game.state()).player;
  const keeper = { avatar: profile.avatar, equipped: wardrobe.equipped };
  const scenes: Record<string, { scene: StageScene | null; light: boolean }> = {
    attic: { scene: { kind: 'title', lit: true }, light: false },
    meeting: { scene: { kind: 'encounter', creature: plumpo, mist: 0, realm: 'cozy-hollow' }, light: false },
    'Cheer-Off': {
      scene: { kind: 'match', realm: 'cozy-hollow', own: friends, ownActive: 0, foe: plumpo, resting: [] },
      light: true,
    },
    campfire: { scene: { kind: 'campfire', friends, keeper }, light: false },
    garden: { scene: { kind: 'garden' }, light: true },
    walk: { scene: null, light: true },
  };
  for (const [name, { scene, light }] of Object.entries(scenes)) {
    if (!scene) await game.do((g) => g.run({ type: 'outing.start', together: false }));
    await game.do((g, wanted) => g.scene(wanted), scene ?? ({ kind: 'globe', view: 'follow' } satisfies StageScene));
    await game.everythingOnStage({ seconds: 60 });
    await expect.poll(async () => (await game.state()).lightEdge, { message: name }).toBe(light);
    // the rule only computes what the engine paints: here is the picture itself
    const painted = await lightBehindTheClock(game);
    if (light) expect(painted, name).toBeGreaterThan(0.3);
    else expect(painted, name).toBeLessThan(0.36);
  }
});
