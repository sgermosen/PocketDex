/** The garden: one kind next step, dream pots that grow with real steps, everybody who lives there, and a goodbye that is asked for once. */
import { content } from '@game/content';
import { largeLetters } from './support/evening.ts';
import type { Game, Size } from './support/game.ts';
import { expect, PATIENCE, SIZES, test } from './support/game.ts';
import { makeFriends as befriend, notesAreGone } from './support/journey.ts';
import { listen } from './support/voice.ts';

const MAY = '2026-05-25T15:00';
const ALL: { also: Size[] } = { also: ['small', 'tablet'] };
const FAMILY = ['snoozle', 'soxolo', 'mallowink', 'plumpo', 'fortling', 'grandoze', 'escargogo'];

/** The first one as a new player gets it. The others have lived here for a while: no note about each of them lies on the pictures. */
async function makeFriends(game: Game, species: readonly string[]): Promise<string[]> {
  const [first] = await befriend(game, species.slice(0, 1));
  await expect(game.page.getByText(/ moves into your garden$/)).toBeVisible();
  await notesAreGone(game);
  return game.do(
    (g, { first, others }) => {
      const { player, content } = g.stores.game.getState();
      const one = player.creatures[first]!;
      const more = others.map((speciesId, i) => {
        if (!content.speciesById.has(speciesId)) throw new Error(speciesId);
        return { ...one, uid: `friend-${i}`, speciesId, metAt: one.metAt - 1_000 * (i + 1) };
      });
      g.stores.game.setState({
        player: { ...player, creatures: { ...player.creatures, ...Object.fromEntries(more.map((x) => [x.uid, x])) } },
      });
      return [first, ...more.map(({ uid }) => uid)];
    },
    { first: first!, others: species.slice(1) },
  );
}

const garden = (game: Game) => game.do((g) => g.nav.reset('garden'));
/** While one garden goes and the next one comes both are there for a moment. */
const id = (game: Game, name: string) => game.page.getByTestId(name).last();
/** A small finger drums. Not dblclick(): in a browser that marks the words. */
const drum = async (game: Game, name: string): Promise<void> => {
  const { x, y, width, height } = (await id(game, name).boundingBox())!;
  for (let i = 0; i < 3; i++) await game.page.mouse.click(x + width / 2, y + height / 2);
};
const seeds = (game: Game, qty: number, item = 'seed-small') =>
  game.do((g, grant) => void g.give([{ type: 'item', ...grant }]), { id: item, qty });
/** One more pot is a present of the journey or of the stall. */
const morePots = (game: Game, more: number) =>
  game.do((g, n) => void g.give(Array.from({ length: n }, () => ({ type: 'pot' as const }))), more);
/** Weeks of walking in one line. `left` = metres that are missing in each pot, null = nothing grows in it. */
const grow = (game: Game, left: Array<number | null>) =>
  game.do(
    (g, metres) =>
      g.stores.game.setState(({ player, content }) => ({
        player: {
          ...player,
          pots: player.pots.map((pot, i) => {
            const missing = metres[i] ?? null;
            const pool = content.seedPools[0]!.species;
            if (missing === null) return { ...pot, seed: null };
            return {
              ...pot,
              seed: {
                speciesId: 'grandoze',
                pool,
                meters: 800,
                walked: 800 - missing,
                plantedAt: g.services.clock.now(),
              },
            };
          }),
        },
      })),
    left,
  );
const buddy = (game: Game, uid: string | null) =>
  game.do((g, who) => void g.run({ type: 'creature.buddy', uid: who }), uid);
const leftIn = async (game: Game): Promise<number> => {
  const [pot] = (await game.state()).player.pots;
  return pot!.seed!.meters - pot!.seed!.walked;
};
const spokenNow = async (spoken: () => Promise<Array<string | null>>) => (await spoken()).filter(Boolean).at(-1);

test('the first visit: one friend, one empty pot, and one kind thing to do', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  const [first] = await makeFriends(game, ['snoozle']);
  await game.tap('Garden');
  await game.at('garden');
  await expect(id(game, 'step-care')).toHaveAttribute('aria-label', 'Look after Dozibel');
  await expect(id(game, 'pot-1')).toHaveAttribute('aria-label', 'Empty dream pot');
  await game.picture('first', ALL);

  // a pot without a seed: nothing to buy, and a way out
  await id(game, 'pot-1').click();
  await expect(game.text('Wishing wells hide a dream seed sometimes.')).toBeVisible();
  await game.picture('no-seed', ALL);
  await id(game, 'to-the-globe').click();
  await game.at('globe');

  // whoever is touched comes closer, and "back" lets it go again
  await garden(game);
  await id(game, `painted-${first}`).click();
  await expect(id(game, 'visit')).toHaveAttribute('aria-label', 'Visit Dozibel');
  await expect(id(game, 'who')).toContainText('Dozibel');
  await game.picture('friend', ALL);
  await game.do((g) => g.nav.back());
  await expect(id(game, 'visit')).toHaveCount(0);
  await game.at('garden');
  await id(game, `painted-${first}`).click();
  await id(game, 'back-to-garden').click();
  await expect(id(game, 'step-care')).toBeVisible();
  // a second touch on the same friend opens its page
  await id(game, `painted-${first}`).click();
  await id(game, `painted-${first}`).click();
  await game.at('creature');
});

test('a child plants, walks, opens and visits: every step is the big button', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await makeFriends(game, ['snoozle']);
  await seeds(game, 2);
  await seeds(game, 1, 'seed-grand');
  await garden(game);
  await game.tap('Plant a seed');
  await expect(game.text(/^Somebody of these \d+ is asleep inside\.$/)).toBeVisible();
  await expect(id(game, 'sleepers').getByLabel('Dozibel')).toHaveCount(1);
  await game.picture('seeds', ALL);
  // another seed, other dreams
  const words = await game.text(/^Somebody of these/).textContent();
  await id(game, 'choose-seed-grand').click();
  await expect(game.text(/^Somebody of these/)).not.toHaveText(words!);
  await id(game, 'choose-seed-small').click();
  // a small finger drums: one seed is planted, and nobody goes for a walk by accident
  await drum(game, 'plant');
  await expect(id(game, 'left')).toHaveText(/^Another 800\sm$/);
  await game.settled();
  await game.at('garden');
  await game.picture('planted', ALL);
  expect((await game.state()).player.bag['seed-small']).toBe(1);

  await id(game, 'to-the-globe').click();
  await game.at('globe');
  await game.do(async (g) => {
    g.run({ type: 'outing.start', together: true });
    await g.move('stroll');
    await g.stroll(150);
  });
  expect(await leftIn(game), 'the sofa does not count').toBe(800);
  await game.do(async (g) => {
    await g.move('steps');
    await g.walk(400);
  });
  const left = await leftIn(game);
  expect(left).toBeLessThan(500);
  await garden(game);
  await expect(id(game, 'pot-1')).toHaveAttribute('aria-label', /^Dream pot, another \d+\sm$/);
  await game.do((g) => void g.run({ type: 'outing.end' }));
});

test('a ready pot waits, and whoever was inside says hello', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little', at: MAY });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await makeFriends(game, ['snoozle']);
  await grow(game, [0]);
  await garden(game);
  // nothing opens by itself
  await game.settled();
  await expect(id(game, 'step-open')).toBeVisible();
  await expect(id(game, 'newcomer')).toHaveCount(0);
  await expect(id(game, 'pot-1')).toHaveAttribute('aria-label', 'Dream pot, ready to open');
  await game.picture('ready', ALL);

  // drumming opens it once and skips nothing
  await drum(game, 'step-open');
  await expect(id(game, 'newcomer')).toContainText('Grandoze');
  await expect(id(game, 'newcomer')).toContainText('A new page');
  await expect(id(game, 'hello')).toHaveAttribute('aria-label', 'Hello, Grandoze!');
  await expect(game.page.getByTestId('toast')).toHaveCount(0);
  expect(await spokenNow(spoken)).toMatch(/^Grandoze\. A new page\. /);
  await game.picture('hatched', ALL);
  // a touch beside it ends the celebration, and the friend stands in the meadow
  await id(game, 'painted-ground').click({ position: { x: 5, y: 5 } });
  await expect(id(game, 'newcomer')).toHaveCount(0);
  await expect(id(game, 'step-care')).toBeVisible();
  // the note about the new level has waited: on a small phone it lay on the face that had just come out
  await expect(game.page.getByTestId('toast')).toContainText('Keeper level 2!');

  // somebody whom the album knows already
  await grow(game, [0]);
  await id(game, 'pot-1').click();
  await expect(id(game, 'hello')).toBeVisible();
  await expect(id(game, 'newcomer')).not.toContainText('A new page');
  await id(game, 'hello').click();
  await game.at('creature');
  await garden(game);
  await expect(id(game, 'newcomer')).toHaveCount(0);
});

test('four pots: empty, growing, nearly there and ready, for both hands', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await makeFriends(game, FAMILY);
  await morePots(game, 3);
  await seeds(game, 1);
  await grow(game, [null, 380, 12, 0]);
  await garden(game);
  await expect(id(game, 'pot-3')).toHaveAttribute('aria-label', /^Dream pot, another 12\sm$/);
  await game.settled(4_000);
  await game.picture('four-pots', ALL);
  await game.do((g) => g.stores.device.getState().change({ leftHanded: true, bigButtons: true }));
  await game.picture('left-handed', ALL);
  await game.do((g) => g.stores.device.getState().change({ leftHanded: false, bigButtons: false }));

  await id(game, 'pot-2').click();
  await expect(id(game, 'left')).toHaveText(/^Another 380\sm$/);
  await expect(game.text('The pot counts your steps outside, not the sofa.')).toBeVisible();
  await game.picture('growing', ALL);
  // legs that need rest: no word about the sofa
  await game.do((g) => void g.run({ type: 'safety.update', patch: { gentle: true } }, { parent: true }));
  await expect(game.text(/not the sofa/)).toHaveCount(0);
  // the metres arrive while somebody looks
  await grow(game, [null, 0, 12, 0]);
  await expect(id(game, 'left')).toHaveText('Something is moving inside!');
  await game.picture('ready-in-the-tray');
  await id(game, 'open-pot').click();
  await expect(id(game, 'hello')).toBeVisible();
});

test('small fingers everywhere: nobody comes out of a pot without a hello', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  const [first] = await makeFriends(game, ['snoozle']);
  await morePots(game, 1);
  await grow(game, [0, 0]);
  await garden(game);
  await game.settled();
  // two fingers on two pots in the same moment: one opens, the other one waits. Then a finger on the picture at once, which skips neither the
  // name nor the story. All in one breath: a slow machine would need longer for the questions in between than the 0.7 s this is about
  await game.do(async (g, old) => {
    const touch = (testid: string): void => document.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!.click();
    for (const pot of ['pot-1', 'pot-2']) touch(pot);
    while (!document.querySelector('[data-testid="newcomer"]')) await new Promise(requestAnimationFrame);
    const uid = Object.keys(g.stores.game.getState().player.creatures).find((one) => one !== old)!;
    touch(`painted-${uid}`);
    touch('painted-ground');
  }, first);
  expect((await game.state()).player.pots.map(({ seed }) => seed !== null)).toEqual([false, true]);
  await expect(id(game, 'newcomer')).toBeVisible();
  await expect(id(game, 'hello')).toBeVisible();
  await game.at('garden');
  // back is always a way out, and the second pot is next
  await game.do((g) => g.nav.back());
  await expect(id(game, 'step-open')).toBeVisible();
  await id(game, 'step-open').click();
  await id(game, 'hello').click();
  await game.at('creature');
  // the celebration is over when they come home
  await game.do((g) => g.nav.back());
  await expect(id(game, 'step-care')).toBeVisible();
  await expect(id(game, 'newcomer')).toHaveCount(0);
  // and also when somebody turns round on the doorstep, long before the garden has fallen asleep
  await grow(game, [0]);
  await id(game, 'pot-1').click();
  await expect(id(game, 'hello')).toBeVisible();
  // a sheet over the celebration is no way out of it
  await game.do((g) => g.nav.push('settings'));
  await game.at('settings');
  await game.do((g) => g.nav.back());
  await game.at('garden');
  await expect(id(game, 'hello')).toBeVisible();
  await game.do(async (g) => {
    document.querySelector<HTMLElement>('[data-testid="hello"]')!.click();
    await new Promise(requestAnimationFrame);
    if (g.nav.current !== 'creature') throw new Error(`"Hello" led to ${g.nav.current}`);
    g.nav.back();
  });
  await expect(id(game, 'newcomer')).toHaveCount(0);
  await expect(id(game, 'step-care')).toBeVisible();
});

test('a screen reader hears every way once and no row of question marks', async ({ game }) => {
  await game.open({ age: 'adult', at: MAY });
  const [first] = await makeFriends(game, ['snoozle']);
  await seeds(game, 1);
  await garden(game);
  await id(game, `painted-${first}`).click();
  await expect(game.page.getByRole('button', { name: 'Back to the garden' })).toHaveCount(1);
  await id(game, 'back-to-garden').click();
  await id(game, 'pot-1').click();
  await expect(id(game, 'sleepers').getByRole('img', { name: 'Dozibel' })).toHaveCount(1);
  await expect(id(game, 'sleepers').getByRole('img', { name: '?', exact: true })).toHaveCount(0);
});

test('a garden in which nobody lives yet says who will', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await garden(game);
  await expect(game.text('Whoever you help on a walk moves in here.')).toBeVisible();
  await expect(id(game, 'step-walk')).toBeVisible();
  await game.picture('nobody-yet', ALL);
  await id(game, 'everybody').click();
  await expect(game.text('Room for everybody')).toBeVisible();
});

test('the painted garden at night has its lamps on', async ({ game }) => {
  await game.open({ age: 'kid', at: '2026-05-25T22:00' });
  await makeFriends(game, FAMILY);
  await garden(game);
  await game.settled(4_000);
  await game.picture('night', { ...ALL, languages: ['en'] });
});

test('a seed with a name on it shows who sleeps inside', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await makeFriends(game, ['snoozle']);
  await seeds(game, 1);
  await game.do((g) => void g.give([{ type: 'seed', speciesId: 'soxolo', meters: 800 }]));
  await garden(game);
  await game.tap('Plant a seed');
  await expect(game.text('Soxolo is asleep inside.')).toBeVisible();
  await game.picture('named', ALL);
  await id(game, 'plant').click();
  await expect(id(game, 'left')).toHaveText(/^Another 800\sm$/);
  await expect(game.text('Soxolo is asleep inside.')).toBeVisible();
});

test('a mystery stays one: the pot never tells, shows or loads who is inside', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await makeFriends(game, ['snoozle']);
  const asked: string[] = [];
  game.page.on('request', (request) => void asked.push(request.url()));
  await grow(game, [300]);
  await garden(game);
  await id(game, 'pot-1').click();
  await expect(id(game, 'left')).toBeVisible();
  await game.settled();
  await expect(game.page.getByLabel(/grandoze/i)).toHaveCount(0);
  await expect(game.page.getByText(/grandoze/i)).toHaveCount(0);
  expect(asked.filter((url) => /grandoze/i.test(url))).toEqual([]);
});

test('forty friends: sorted three ways, and two of them go home', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid', at: MAY });
  const wanted = content.species.filter((_, i) => i % 9 === 0).slice(0, 39);
  const uids = await makeFriends(game, ['snoozle', ...wanted.map((species) => species.id)]);
  await game.do((g) =>
    g.stores.game.setState(({ player }) => ({
      player: {
        ...player,
        creatures: Object.fromEntries(
          Object.entries(player.creatures).map(([uid, one], i) => [
            uid,
            { ...one, metAt: 1_000 - i, level: 1 + (i % 12), prismatic: i % 11 === 5, favourite: i === 5 },
          ]),
        ),
      },
    })),
  );
  const [pal, helper, , ...others] = uids;
  await buddy(game, pal!);
  await game.do((g, uid) => void g.run({ type: 'creature.team', uids: [uid] }), helper!);
  await garden(game);
  await id(game, 'everybody').click();
  await expect(id(game, `friend-${pal}`)).toBeVisible();
  await game.settled(4_000);
  await game.picture('everybody', ALL);
  await game.control('A to Z').click();
  await game.settled();
  await game.picture('by-name');
  await game.control('Globe').click();
  await expect(game.text('Cozy Hollow')).toBeVisible();
  await game.picture('by-globe', ALL);
  await game.control('New').click();

  await id(game, 'send-home').click();
  await expect(id(game, 'send')).toBeDisabled();
  await id(game, `friend-${pal}`).click();
  await expect(id(game, 'choosing')).toContainText('is your buddy and stays with you.');
  await game.picture('stays', ALL);
  await id(game, `friend-${helper}`).click();
  await expect(id(game, 'choosing')).toContainText('is in your team and stays with you.');
  await id(game, `friend-${others[0]}`).click();
  await id(game, `friend-${others[1]}`).click();
  await expect(id(game, 'send')).toHaveAttribute('aria-label', 'Send 2 home');
  await game.picture('chosen', ALL);

  const before = (await game.state()).player;
  await id(game, 'send').click();
  await expect(game.text('Say goodbye to 2 friends?')).toBeVisible();
  await game.picture('goodbye', ALL);
  await game.tap('Not now');
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await id(game, 'send').click();
  await game.picture('goodbye-spanish', { ...ALL, languages: ['es'] });
  await game.tap('Ahora no');
  await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));
  expect(Object.keys((await game.state()).player.creatures)).toHaveLength(uids.length);
  await id(game, 'send').click();
  await game.page.getByRole('button', { name: 'Send 2 home' }).last().click();
  await expect(id(game, 'send-home')).toBeVisible();
  const after = (await game.state()).player;
  expect(Object.keys(after.creatures)).toHaveLength(uids.length - 2);
  expect(after.wallet.thread).toBeGreaterThan(before.wallet.thread);
  expect(after.album).toEqual(before.album);

  await id(game, `friend-${pal}`).click();
  await game.at('creature');
});

test('somebody always stays', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  const all = await makeFriends(game, ['plumpo', 'fortling']);
  // nobody is a buddy, a favourite or in the team
  await game.do((g, uids) => {
    g.stores.game.setState(({ player }) => ({
      player: {
        ...player,
        buddy: null,
        team: [],
        creatures: Object.fromEntries(uids.map((uid) => [uid, { ...player.creatures[uid]!, favourite: false }])),
      },
    }));
  }, all);
  await garden(game);
  await id(game, 'everybody').click();
  await id(game, 'send-home').click();
  await id(game, `friend-${all[0]}`).click();
  await id(game, `friend-${all[1]}`).click();
  await expect(id(game, 'choosing')).toHaveText('Somebody has to stay with you.');
  await game.picture('last-one');
  await id(game, 'keep-all').click();
  await expect(id(game, 'send-home')).toBeVisible();
});

test('the round buttons lead to the stall, the wardrobe and the photo spot', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  for (const door of ['shop', 'wardrobe', 'photo'] as const) {
    await garden(game);
    await id(game, `door-${door}`).click();
    await game.at(door);
    await game.settled();
    await game.do((g) => g.nav.back());
    await game.at('garden');
  }
});

test('large letters and calm mode keep every word', async ({ game }) => {
  await game.open({ age: 'adult', at: MAY });
  await makeFriends(game, FAMILY);
  await seeds(game, 1);
  await grow(game, [null]);
  await game.do((g) => g.stores.device.getState().change({ calmMotion: true, bigButtons: true }));
  await garden(game);
  await game.settled(4_000);
  await largeLetters(game);
  await game.picture('large-letters', ALL);
  await id(game, 'pot-1').click();
  await game.settled();
  await largeLetters(game);
  await game.picture('large-letters-seeds', ALL);
});

test.describe('with the 3D picture', () => {
  test.setTimeout(240_000);

  test('stage: the small buttons lie below the pots, and a finger finds everybody', async ({ game }) => {
    await game.open({ age: 'kid', at: MAY, stage: true });
    await makeFriends(game, FAMILY.slice(0, 5));
    await morePots(game, 2);
    await seeds(game, 1);
    await grow(game, [null, 380, 0]);
    await garden(game);
    expect(await game.do((g) => g.stage(120_000, true)), 'everybody should be there').toBe(true);
    await game.picture('stage-day', { also: ['small'], languages: ['en'] });
    const things = await game.do((g) => g.touchables());
    for (const pot of [1, 2, 3]) {
      const thing = things.find(({ tap }) => tap.on === 'pot' && tap.id === pot)!;
      const chip = (await id(game, `pot-${pot}`).boundingBox())!;
      expect(Math.abs(chip.x + chip.width / 2 - thing.x)).toBeLessThan(24);
      expect(chip.y).toBeGreaterThan(thing.y);
    }
    // a friend in the picture comes closer
    await expect(async () => {
      const [friend] = await game.do((g) => g.touchables().filter(({ tap }) => tap.on === 'creature'));
      await game.page.mouse.click(friend!.x, friend!.y);
      await expect(id(game, 'visit')).toBeVisible({ timeout: 4_000 * PATIENCE });
    }).toPass({ timeout: 40_000 * PATIENCE });
    await game.do((g) => g.stage(60_000, 1));
    await game.picture('stage-friend', { languages: ['en'] });
    // nobody touches anything for a while: the whole meadow comes back by itself. A slow machine still draws the picture then
    await expect(id(game, 'step-open')).toBeVisible({ timeout: 40_000 * PATIENCE });
    await expect(id(game, 'visit')).toHaveCount(0);
    await id(game, 'step-open').click();
    await expect(id(game, 'hello')).toBeVisible();
    await game.do((g) => g.stage(60_000, 1));
    await game.picture('stage-hatched', { languages: ['en'] });
  });

  test('stage: the round buttons cover nobody and no pot, on a usual and on a small phone', async ({ game }) => {
    await game.open({ age: 'kid', at: MAY, stage: true });
    await makeFriends(game, ['linenoceros', ...FAMILY.slice(1, 5)]);
    await morePots(game, 3);
    await grow(game, [null, 380, 12, 500]);
    await garden(game);
    expect(await game.do((g) => g.stage(120_000, true)), 'everybody should be there').toBe(true);
    await game.picture('stage-four-pots', { also: ['small', 'tablet'], languages: ['en'] });
    for (const size of ['phone', 'small'] as const) {
      await game.page.setViewportSize(SIZES[size]);
      await game.settled(1_500);
      await game.do((g) => g.stage(60_000, 1));
      const ways = (await id(game, 'garden-ways').boundingBox())!;
      const things = await game.do((g) =>
        g.touchables().filter(({ tap }) => tap.on === 'pot' || tap.on === 'creature'),
      );
      expect(things.length).toBeGreaterThan(6);
      for (const { x, y, tap } of things)
        expect(y < ways.y || y > ways.y + ways.height, `${size}: ${JSON.stringify(tap)} at ${x},${y}`).toBe(true);
    }
  });

  test('stage: a pot from close by, and the garden at night', async ({ game }) => {
    await game.open({ age: 'kid', at: '2026-05-25T21:00', stage: true });
    await makeFriends(game, FAMILY.slice(0, 4));
    await grow(game, [300]);
    await garden(game);
    expect(await game.do((g) => g.stage(120_000, true)), 'everybody should be there').toBe(true);
    await game.picture('stage-night', { languages: ['en'] });
    await id(game, 'pot-1').click();
    await game.do((g) => g.stage(60_000, 1));
    await game.picture('stage-pot', { languages: ['en'] });
  });
});
