/** The globe: the screen that is open while people really walk. Everything here is done without the 3D picture. */

import type { AtlasPack } from '@game/core';
import { project } from '@game/core';
import { largeLetters, winterEvening } from './support/evening.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';

const MINUTE = 60_000;

/**
 * Who lives around a player is chosen by chance, and whoever stands within reach is talked about before everything else.
 * Those have been met already here, so nobody is in the way of what the test wants to see.
 */
async function nobodyInReach(game: Game): Promise<void> {
  await expect.poll(async () => (await game.state()).world.sensors).toBe('ok');
  await game.do((g) => {
    const reach = g.state().world.near.filter(({ metres }) => metres <= 50);
    const met = reach.flatMap(({ from }) => (from.kind === 'wild' ? [`s:${from.slot}:${from.window}`] : []));
    const claims = Object.fromEntries(met.map((key) => [key, Number.MAX_SAFE_INTEGER]));
    g.stores.game.setState(({ player }) => ({ player: { ...player, claims: { ...player.claims, ...claims } } }));
  });
}

/** Two touches of one quick finger, wherever the second one lands. */
async function twice(game: Game, name: string | RegExp): Promise<void> {
  const one = game.control(name).first();
  // the first one only for show: it waits until the page listens and the line stands still
  await one.click({ trial: true });
  const { x, y, width, height } = (await one.boundingBox())!;
  for (let i = 0; i < 2; i++) await game.page.mouse.click(x + width / 2, y + height / 2);
}

/** Another app lies in front for a moment, or a question of the phone. */
const away = (game: Game): Promise<void> =>
  game.page.evaluate(() => {
    for (const state of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });

test('from a sleeping globe through the door into the walk, and home again', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.at('globe');
  await game.picture('asleep', { also: ['small', 'tablet'] });

  await game.tap('Start our walk');
  await game.at('handshake');
  // a new page does not hear the second tap of a quick finger
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  await game.hold(['Big thumb', 'Little thumb'], () => game.at('globe'));
  await game.at('globe');
  await nobodyInReach(game);
  await expect(game.text(/The map is a picture, not a guide/)).toBeVisible();
  await game.picture('first-steps', { also: ['small'] });
  expect((await game.state()).world.sensors).toBe('ok');

  await game.do((g) => g.walk(60, 45));
  await expect(game.text('60 m')).toBeVisible();
  await expect(game.text(/The map is a picture, not a guide/)).toBeHidden();
  await game.picture('walking', { also: ['small', 'tablet'] });

  // looking at something else on the way does not stop the walk
  await game.do((g) => g.nav.push('gallery'));
  await game.do((g) => g.walk(40, 45));
  await game.do((g) => g.nav.back());
  await expect(game.text('100 m')).toBeVisible();

  await game.tap('To the campfire');
  await expect(game.text(/Go home now/)).toBeVisible();
  await game.tap('Not now');
  await game.at('globe');
  await game.tap('To the campfire');
  await game.tap('Home');
  await game.at('campfire');
  await game.tap('Home');
  await game.tap(/Good night, phone/);
  await game.at('globe');
  await expect(game.control('Start our walk')).toBeVisible();
  expect((await game.state()).world.sensors).toBe('idle');
});

test('says hello only to those who stand still', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.call('snoozle');
    await g.walk(60, 45);
  });
  const hello = game.control('Say hello');
  await expect(game.text(/First we stand still/)).toBeVisible();
  await expect(hello).toBeDisabled();
  await game.picture('stand-still');
  await expect(hello).toBeEnabled();
  await expect(game.text('Somebody is there')).toBeVisible();
  await game.picture('somebody', { also: ['small', 'tablet'] });
  const before = (await game.state()).player.light.current;
  // chance decides who stands closest, and somebody rare costs more: the lantern gives what the button has said
  const cost = Number(/\d+/.exec((await hello.getAttribute('aria-label'))!)![0]);
  expect(cost).toBeGreaterThan(0);
  await hello.click();
  const { player } = await game.state();
  expect(player.encounter?.phase).toBe('feel');
  expect(player.light.current).toBe(before - cost);
});

test('a visitor who has to wait until tomorrow does not hold up the walk: outside the others are greeted', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    // it came with a Cloud Ride, and after it six new faces on the sofa. Then the rain has stopped
    g.call('snoozle', { kind: 'called', atHome: true });
    const met = g
      .state()
      .world.near.flatMap(({ from }) => (from.kind === 'wild' ? [`s:${from.slot}:${from.window}`] : []));
    const claims = Object.fromEntries(met.map((key) => [key, Number.MAX_SAFE_INTEGER]));
    g.stores.game.setState(({ player }) => ({
      player: { ...player, claims, day: { ...player.day, strollPurified: 6 } },
    }));
  });
  const visitor = game.page.getByTestId('flat-creature');
  await expect(visitor).toHaveCount(1);
  await expect(game.text('Walk a little. Somebody always comes by.')).toBeVisible();
  await expect(game.control('Say hello')).toHaveCount(0);

  // the finger that touches it hears why, and nothing more is said about it
  await game.settled();
  const { x, y } = await visitor.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect);
  await game.page.mouse.click(x, y);
  await expect(game.text('That is plenty for the sofa today. The others will come another day.')).toBeVisible();
  await game.picture('visitor-waits', { also: ['small'] });
  expect((await game.state()).player.encounter).toBeNull();
  await expect(game.text('Walk a little. Somebody always comes by.')).toBeVisible();

  await game.do((g) => g.walk(60, 45));
  await game.do((g) => void g.call('fortling'));
  await game.tap('Say hello');
  expect((await game.state()).player.encounter).toMatchObject({ speciesId: 'fortling' });
});

test('opens a well and shows what came up', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.well();
  });
  await expect(game.control('Open the well')).toBeVisible();
  await game.tap('Open the well');
  await expect(game.text('Look what came up!')).toBeVisible();
  await game.picture('well-gives');
  expect((await game.state()).player.outing?.wells).toBe(1);
});

test('walks from the sofa without touching the map', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do((g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: false });
  });
  await game.tap('How shall we walk?');
  await expect(game.text('Live map')).toBeVisible();
  await game.picture('ways', { also: ['small'] });
  await game.tap(/^From the sofa/);
  await nobodyInReach(game);
  const go = game.control(/Go there|Wander a little/);
  await expect(go).toBeVisible();
  await game.picture('sofa');
  await go.first().click();
  await expect
    .poll(async () => (await game.state()).player.outing?.meters ?? 0, { timeout: 20_000 })
    .toBeGreaterThan(5);
});

test('on the smallest phone Wick is brief, and the sleeping globe stands free above his words', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  for (const locale of ['en', 'es'] as const) {
    await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
    await expect(game.text(/^Shh/)).toBeVisible();
    await game.settled();
    const words = (await game.text(/^Shh/).last().boundingBox())!;
    const light = (await game.page
      .getByLabel(/^(Light|Luz)/)
      .first()
      .boundingBox())!;
    // with two more lines the glass was as small as a button
    expect(words.y - (light.y + light.height), locale).toBeGreaterThan(200);
  }
});

test('a phone that may not feel steps offers another way', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => {
    g.permit('steps', 'denied');
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
  });
  await expect(game.text('I cannot feel your steps.')).toBeVisible();
  await game.picture('denied', { also: ['small'] });
  await game.tap('From the sofa');
  await expect(game.text('I cannot feel your steps.')).toBeHidden();
  expect((await game.state()).world).toMatchObject({ mode: 'stroll', sensors: 'ok' });
});

test('a phone that would ask again needs one touch, and nobody is asked behind their back', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do((g) => {
    g.permit('steps', 'unasked', 'unasked');
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: false });
  });
  const asked = async (): Promise<string[]> => [...(await game.do((g) => g.diary())).asked];
  await expect(game.text('I cannot feel your steps.')).toBeVisible();
  expect(await asked()).toEqual(['steps']);
  await expect(game.control('Settings of the phone')).toBeHidden();
  await game.picture('ask-again', { also: ['small'] });

  // the question of the phone sends the app to the background, and so does a message from grandma
  for (let i = 0; i < 2; i++) await away(game);
  await expect(game.text('I cannot feel your steps.')).toBeVisible();
  expect(await asked()).toEqual(['steps']);

  // the second "no" is for good: now only the settings of the phone help
  await game.do((g) => g.permit('steps', 'unasked', 'denied'));
  await game.tap('Ask once more');
  await expect(game.control('Ask once more')).toBeHidden();
  await expect(game.control('Settings of the phone')).toBeVisible();
  expect(await asked()).toEqual(['steps', 'steps']);

  // somebody says yes there and comes back
  await game.do((g) => g.permit('steps', 'granted'));
  await away(game);
  await expect(game.text('I cannot feel your steps.')).toBeHidden();
  expect((await game.state()).world).toMatchObject({ mode: 'steps', sensors: 'ok' });
  expect(await asked()).toHaveLength(2);
});

test('whoever keeps their place to themselves walks on with steps, after one touch', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    await g.place();
    g.permit('location', 'denied');
    g.run({ type: 'safety.update', patch: { modes: { steps: true, stroll: true, gps: true } } }, { parent: true });
    g.run({ type: 'outing.start', together: false });
    g.run({ type: 'flag', key: 'ui:mode', value: 0 });
  });
  await game.tap('How shall we walk?');
  await game.tap(/^Live map/);
  await expect(game.text('The map cannot see where we are.')).toBeVisible();
  // the phone does not ask again, so the second way out leads to its settings
  await expect(game.control('Settings of the phone')).toBeVisible();
  await expect(game.control('Ask once more')).toHaveCount(0);
  await game.settled();
  await game.picture('no-place', { also: ['small', 'tablet'] });
  await game.tap('Count steps');
  await expect(game.text('The map cannot see where we are.')).toBeHidden();
  expect((await game.state()).world).toMatchObject({ mode: 'steps', sensors: 'ok' });
});

test('the live map speaks of the place and not of steps, and asks again after one touch', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    await g.place();
    g.permit('location', 'unasked', 'unasked');
    g.run({ type: 'safety.update', patch: { modes: { steps: true, stroll: true, gps: true } } }, { parent: true });
    g.run({ type: 'outing.start', together: false });
  });
  await game.tap('How shall we walk?');
  await game.tap(/^Live map/);
  await expect(game.text('The map cannot see where we are.')).toBeVisible();
  await game.picture('ask-again-for-the-map', { also: ['small'] });
  await game.do((g) => g.permit('location', 'unasked', 'granted'));
  await game.tap('Ask once more');
  await expect(game.text('The map cannot see where we are.')).toBeHidden();
  expect((await game.state()).world).toMatchObject({ mode: 'gps', sensors: 'ok' });
});

/** Everybody who waits less than so many metres from the middle of the globe. */
const inTheMiddle = (game: Game, metres: number): Promise<string[]> =>
  game.do((g, reach) => {
    const { near, wells, map } = g.stores.world.getState();
    const all = [...near, ...wells, ...(map?.places ?? []).map(({ slot, pos }) => ({ key: `place ${slot}`, pos }))];
    return all.filter(({ pos }) => Math.hypot(pos.x, pos.y) < reach).map(({ key }) => key);
  }, metres);

test('a grown-up says that a place is not safe: nobody waits there any more, at once and only on this phone', async ({
  game,
}) => {
  await game.open({ age: 'adult' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    await g.place();
    g.parent(false);
    g.run({ type: 'safety.update', patch: { modes: { steps: true, stroll: true, gps: true } } }, { parent: true });
    g.run({ type: 'outing.start', together: true });
    g.call('snoozle');
    g.well();
  });
  await game.tap('How shall we walk?');
  await expect(game.control(/^Live map/)).toBeVisible();
  // steps know nothing of a place out there
  await expect(game.control(/Is a place here not safe/)).toBeHidden();
  await game.tap(/^Live map/);
  const sent: string[] = [];
  game.page.on('request', (request) => {
    if (request.url().includes('/v1/')) sent.push(`${request.url()} ${request.postData() ?? ''}`);
  });
  await game.tap('How shall we walk?');
  await expect(game.control(/Is a place here not safe/)).toBeVisible();
  await expect(game.control(/Forget my quiet places/)).toBeHidden();
  await game.settled(2_000);
  await game.picture('ways-live', { also: ['small'] });

  // a child who holds this phone does not get further
  await game.do((g) => g.grownUp('no'));
  await game.tap(/Is a place here not safe/);
  await expect(game.text('Who waits there?')).toBeHidden();
  await game.do((g) => g.grownUp('yes'));
  // the button lies where this line was: the second tap of a quick finger must not choose anybody
  await twice(game, /Is a place here not safe/);
  await expect(game.text('Who waits there?')).toBeVisible();
  await game.settled();
  await expect(game.text('Done, on this phone')).toBeHidden();
  await expect(game.text('Wishing well').last()).toBeVisible();
  await game.settled();
  await game.picture('not-here', { also: ['small', 'tablet'] });
  const before = await game.do((g) => {
    const { near, wells, pos } = g.stores.world.getState();
    const all = [...near, ...wells].map((one) => ({
      pos: one.pos,
      away: Math.hypot(one.pos.x - pos.x, one.pos.y - pos.y),
    }));
    return all.sort((a, b) => a.away - b.away)[0]!.pos;
  });
  await twice(game, 'Nobody waits here');
  await expect(game.text('Done, on this phone')).toBeVisible();
  await game.at('ways');
  await game.picture('not-here-done', { also: ['small'] });
  const left = await game.do((g, bad) => {
    const { near, wells, map, mode, sensors } = g.stores.world.getState();
    const close = [...near, ...wells, ...(map?.places ?? [])].filter(
      ({ pos }) => Math.hypot(pos.x - bad.x, pos.y - bad.y) < 38,
    );
    // a pretend phone that stands still hears nothing from the satellites after a while
    return { close: close.length, live: mode === 'gps' && /ok|weak/.test(sensors), circles: map?.quiet.length };
  }, before);
  // the walk goes on
  expect(left).toEqual({ close: 0, live: true, circles: 1 });
  expect((await game.state()).player.outing).not.toBeNull();
  expect((await game.state()).device.parentOpen).toBe(false);

  await game.tap('Tell us');
  await game.at('legal');
  await expect(game.text('Before the first walk')).toBeVisible();
  await game.do((g) => g.nav.back());
  await game.tap('Back to our walk');
  await game.at('globe');

  await game.reopen();
  await expect.poll(() => game.do((g) => g.stores.world.getState().map?.quiet.length)).toBe(1);
  await game.do((g) => g.grownUp('yes'));
  await game.at('globe');
  await game.tap('How shall we walk?');
  await expect(game.control(/Forget my quiet places/)).toBeVisible();
  await game.settled(2_000);
  await game.picture('ways-forget', { also: ['small'] });
  await game.tap(/Forget my quiet places/);
  await expect(game.control(/Forget my quiet places/)).toBeHidden();
  expect(await game.do((g) => g.stores.world.getState().map?.quiet)).toEqual([]);
  expect(sent.join()).not.toMatch(/quiet/);
});

test('a place that is not safe, without a network, on the smallest phone with large letters', async ({ game }) => {
  await game.open({ age: 'adult', size: 'small' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.stores.device.getState().change({ locale: 'es', bigButtons: true, calmMotion: true, leftHanded: true });
    await g.place();
    g.parent(false);
    g.run({ type: 'safety.update', patch: { modes: { steps: true, stroll: true, gps: true } } }, { parent: true });
    g.run({ type: 'outing.start', together: true });
    g.befriend('snoozle');
    g.call('snoozle');
    g.grownUp('yes');
  });
  await game.at('globe');
  await game.tap('¿Cómo caminamos?');
  await game.tap(/^Mapa en vivo/);
  await game.do((g) => g.offline(true));

  // nobody is close by: that is good news, and no empty list
  await expect(async () => {
    await game.do((g) => g.nav.reset('globe'));
    await game.tap('¿Cómo caminamos?');
    await game.do((g) => g.stores.world.setState({ near: [], wells: [] }));
    await game.tap(/¿Hay aquí un lugar que no es seguro/);
    await expect(game.text('Nadie espera cerca')).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await game.picture('not-here-nobody', { also: ['phone'] });
  // the way back of an Android phone turns one page back, as the round button does
  await game.do((g) => g.phoneBack());
  await expect(game.control(/^Mapa en vivo/)).toBeVisible();

  // somebody whom the family knows has a face and a name. Chance may have sent a second one of them
  const friend = game.page.getByTestId(/^waits-p:p-test-snoozle/);
  await expect(async () => {
    await game.do((g) => g.nav.reset('globe'));
    await game.tap('¿Cómo caminamos?');
    await game.tap(/¿Hay aquí un lugar que no es seguro/);
    await expect(friend).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await expect(friend).toHaveAccessibleName(/^Despertarde\. a unos/);
  await game.settled();
  await largeLetters(game);
  await game.settled(300);
  await game.photo('not-here-large-letters.es');
  await friend.click();
  await game.tap('Que nadie espere aquí');
  await expect(game.text('Listo, en este teléfono')).toBeVisible();
  await game.settled();
  await largeLetters(game);
  await game.settled(300);
  await game.photo('not-here-done-large-letters.es');
  await expect(game.control('Volver al paseo')).toBeInViewport({ ratio: 1 });
  const { quiet, live } = await game.do((g) => {
    const { map, mode, sensors } = g.stores.world.getState();
    return { quiet: map?.quiet.length, live: mode === 'gps' && /ok|weak/.test(sensors) };
  });
  expect({ quiet, live }).toEqual({ quiet: 1, live: true });
  await game.tap('Contarnos');
  await game.at('legal');
});

test('what our server has taken out of the map is empty on the next day, on a phone that had the map before', async ({
  game,
}) => {
  await game.open({ age: 'adult' });
  await game.do((g) => g.place());
  const center = await game.do((g) => g.stores.device.getState().globe!.center);
  const RADIUS = 200;
  expect((await inTheMiddle(game, RADIUS)).length).toBeGreaterThan(3);

  // "game quiet add" on Monday
  let asked = 0;
  await game.page.route('**/v1/atlas/12/**', async (route) => {
    asked++;
    expect(route.request().headers()['if-none-match']).toBeTruthy();
    const headers = { ...route.request().headers() };
    delete headers['if-none-match'];
    const reply = await route.fetch({ headers });
    const pack = (await reply.json()) as AtlasPack;
    const { x, y } = project(pack.origin, center);
    const quiet = [{ x: Math.round(x), y: Math.round(y), r: RADIUS }];
    await route.fulfill({ response: reply, headers: { ...reply.headers(), etag: '"new"' }, json: { ...pack, quiet } });
  });
  await away(game);
  await game.settled(1_000);
  expect(asked).toBe(0);

  // on Tuesday somebody opens the app
  await game.do((g) => g.setTime('2026-05-31T15:00'));
  await away(game);
  await expect.poll(() => inTheMiddle(game, RADIUS - 2)).toEqual([]);
  const once = asked;
  expect(once).toBeGreaterThan(0);
  await away(game);
  await game.settled(1_000);
  expect(asked).toBe(once);
  expect((await game.state()).world.map?.places).toBeGreaterThan(50);
});

test('without real streets there is no live map, and steps count', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.offline(true);
    await g.place().catch(() => undefined);
    g.run({ type: 'outing.start', together: false });
    await g.move('gps');
  });
  await expect(game.text(/We have no streets here on our map yet/)).toBeVisible();
  await game.picture('no-streets', { also: ['small'] });
  await game.tap('Count steps');
  await expect(game.text(/We have no streets here/)).toBeHidden();
  expect((await game.state()).world).toMatchObject({ mode: 'steps', sensors: 'ok' });
});

test('waits for somebody who is riding, and names the source of the map', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    await g.place();
  });
  // under the glass of the sleeping globe stands an invented little world: no street of the map, and nobody to name
  expect((await game.state()).world.map?.attribution).toMatch(/An invented town/);
  await expect(game.text(/An invented town/)).toHaveCount(0);
  await game.do(async (g) => {
    g.run({ type: 'outing.start', together: false });
    await g.move('gps');
    g.run({ type: 'flag', key: 'ui:mode', value: 0 });
  });
  await expect(game.page.getByLabel(/The live map is on/)).toBeVisible();
  await expect(game.text(/An invented town/)).toBeVisible();
  await game.do((g) => g.walk(200, 90, { speed: 9 }));
  await expect(game.text(/Never play while riding or driving/)).toBeVisible();
  // the map lies in the dark now, and on a small phone half of the line would look out between the two cards
  await expect(game.text(/An invented town/)).toBeHidden();
  await game.picture('too-fast', { also: ['small'] });
});

/** Watches a note picture by picture until it has gone. Gives the names of the buttons of the globe that it has ever covered, also on its way. */
const coveredByTheNote = (game: Game): Promise<string[]> =>
  game.page.evaluate(async () => {
    const find = (id: string) => document.querySelector<HTMLElement>(`[data-testid=${id}]`);
    const picture = () => new Promise(requestAnimationFrame);
    while (!find('toast')) await picture();
    const covered = new Set<string>();
    for (let note = find('toast'); note; note = find('toast')) {
      const box = note.getBoundingClientRect();
      if (Number(getComputedStyle(note.parentElement!).opacity) > 0.05)
        for (const id of ['to-campfire', 'bag', 'quests', 'ways', 'say-hello']) {
          const button = find(id)?.getBoundingClientRect();
          if (!button) continue;
          const wide = Math.min(box.right, button.right) - Math.max(box.left, button.left);
          const high = Math.min(box.bottom, button.bottom) - Math.max(box.top, button.top);
          if (wide > 0 && high > 0) covered.add(id);
        }
      await picture();
    }
    return [...covered];
  });

for (const { tongue, words, leftHanded } of [
  { tongue: 'en', words: /The sun is getting low/, leftHanded: false },
  { tongue: 'es', words: /El sol está bajando/, leftHanded: true },
] as const)
  test(`the evening comes with a note that covers no button, ${tongue}, ${leftHanded ? 'left' : 'right'} hand`, async ({
    game,
  }) => {
    await game.open({ age: 'kid', size: 'small' });
    await game.do(
      (g, wishes) => {
        g.run({ type: 'flag', key: 'tip:map', value: 1 });
        g.stores.device.getState().change(wishes);
        g.run({ type: 'outing.start', together: true });
      },
      { locale: tongue, leftHanded },
    );
    const watched = coveredByTheNote(game);
    await game.do((g, ms) => g.passTime(ms), 22 * MINUTE);
    await expect(game.text(words)).toBeVisible();
    // a slow machine still counts the minutes of the walk while the note comes in
    await expect
      .poll(() =>
        game.page
          .getByTestId('toast')
          .locator('..')
          .evaluate((note) => Number(getComputedStyle(note).opacity) === 1 && note.getBoundingClientRect().top > 6),
      )
      .toBe(true);
    await game.picture('dusk-note', { languages: [tongue] });
    expect(await watched).toEqual([]);
  });

test('the evening comes, and a grown-up may give fifteen minutes more', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    g.grownUp('yes');
  });
  await game.do((g, ms) => g.passTime(ms), 22 * MINUTE);
  await expect(game.text(/The sun is getting low/)).toBeVisible();
  await game.picture('dusk', { languages: ['en'] });
  await game.do((g, ms) => g.passTime(ms), 4 * MINUTE);
  await expect(game.text(/Time to walk home/)).toBeVisible();
  await expect(game.text(/The sun is getting low/), 'the note would say the same once more, and lie on it').toHaveCount(
    0,
  );
  await game.picture('sunset', { also: ['small', 'tablet'] });
  await game.tap('15 more minutes');
  await expect(game.text(/Time to walk home/)).toBeHidden();
  expect((await game.state()).player.outing).toMatchObject({ extended: true, sunset: false });
  // one yes for one thing: the child has the phone back, and the rooms of the grown-ups are closed
  expect((await game.state()).device.parentOpen).toBe(false);
  await game.do((g, ms) => g.passTime(ms), 16 * MINUTE);
  await expect(game.control('To the campfire').last()).toBeVisible();
  await expect(game.control('15 more minutes')).toHaveCount(0);
});

test('in the quiet hours and after a full day nobody is asked for more time, because it would be refused', async ({
  game,
}) => {
  const walkFor = (minutes: number) =>
    game.do((g, ms) => {
      g.run({ type: 'outing.end' });
      g.run({ type: 'outing.start', together: true });
      return g.passTime(ms);
    }, minutes * MINUTE);
  const timeToGo = async () => {
    await expect(game.text(/Time to walk home/)).toBeVisible();
    await expect(game.page.getByTestId('sunset-campfire')).toBeVisible();
  };
  const more = game.page.getByTestId('more-daylight');

  await game.open({ age: 'kid', at: '2026-05-30T19:50' });
  await game.do((g) => g.run({ type: 'flag', key: 'tip:map', value: 1 }));
  await walkFor(12);
  await timeToGo();
  await expect(more, 'the globe sleeps from eight o’clock on').toHaveCount(0);

  await game.do((g) => g.setTime('2026-05-31T10:00'));
  await walkFor(26);
  await timeToGo();
  await expect(more, 'in the morning it is there').toBeVisible();
  await walkFor(26);
  await walkFor(12);
  await timeToGo();
  await expect(more, 'sixty minutes are a full day').toHaveCount(0);
});

test('at night there is no walk, and nobody is left at a closed door', async ({ game }) => {
  await game.open({ age: 'kid', at: '2026-05-30T21:15' });
  await expect(game.text(/The globe is sleeping now/)).toBeVisible();
  await expect(game.control('Start our walk')).toHaveCount(0);
  await game.picture('night');
});

test('in the morning the globe wakes up by itself, also for somebody who was there too early', async ({ game }) => {
  await game.open({ age: 'kid', at: '2026-05-31T06:40' });
  await expect(game.text(/The globe is sleeping now/)).toBeVisible();
  // the phone lies on the breakfast table: nobody touches it, and nothing about the player changes
  await game.do((g) => g.setTime('2026-05-31T07:01'));
  await expect(game.control('Start our walk')).toBeVisible();
  await expect(game.text(/The globe is sleeping now/)).toHaveCount(0);
});

const SOON = /Soon it gets dark/;

/** Everything that the phone does so that somebody else hears of it: commands of the screens, flags, and requests. */
async function listen(game: Game): Promise<(ms: number) => Promise<string[]>> {
  const requests: string[] = [];
  game.page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    // pictures and sounds of the app lie on the phone itself, only a browser asks for them
    if (!pathname.startsWith('/assets/')) requests.push(`${request.method()} ${pathname}`);
  });
  await game.do((g) => {
    const { run } = g.stores.game.getState();
    const heard: string[] = [];
    Object.assign(globalThis, { heard });
    g.stores.game.setState({
      run(command, options) {
        heard.push(command.type);
        return run(command, options);
      },
    });
  });
  return async (ms) => {
    requests.length = 0;
    const commands = await game.do(async (g, time) => {
      const { heard } = globalThis as unknown as { heard: string[] };
      heard.length = 0;
      await g.passTime(time);
      // effects of the screens come after the picture
      await new Promise((done) => setTimeout(done, 1_500));
      const { flags } = g.stores.game.getState().player;
      return [...heard, ...Object.keys(flags).map((key) => `flag ${key}`)];
    }, ms);
    return [...commands, ...requests];
  };
}

test('says once that it gets dark soon, and nobody outside of the phone hears of it', async ({ game }) => {
  await winterEvening(game, '2027-01-18T16:35');
  await game.do((g) => g.run({ type: 'outing.start', together: true }));
  await nobodyInReach(game);
  const minutes = await listen(game);

  const quiet = await minutes(2 * MINUTE);
  await expect(game.text(SOON)).toBeHidden();
  // the sun goes down a minute after five, so the light changes in these two minutes
  await game.do((g) => g.setTime('2027-01-18T16:40:10'));
  const evening = await minutes(2 * MINUTE);
  await expect(game.text(SOON)).toBeVisible();
  expect(evening).toEqual(quiet);
  await game.picture('soon-dark', { also: ['small'] });
  expect((await game.state()).player.outing).toMatchObject({ sunset: false });

  await expect(game.text(SOON)).toBeHidden({ timeout: 20_000 });
  expect(await minutes(2 * MINUTE)).toEqual(quiet);
  await expect(game.text(SOON)).toBeHidden();
});

test('large letters on the smallest phone: the word about the evening is there from the first to the last letter', async ({
  game,
}) => {
  await winterEvening(game, '2027-01-18T16:35');
  await game.page.setViewportSize(SIZES.small);
  await game.do((g) => g.run({ type: 'outing.start', together: true }));
  await nobodyInReach(game);
  await game.do((g, ms) => g.passTime(ms), 8 * MINUTE);
  await expect(game.text(SOON)).toBeVisible();
  await largeLetters(game);
  await game.picture('soon-dark-large-letters', { languages: ['en'] });
});

test('says nothing about the evening in summer', async ({ game }) => {
  await winterEvening(game, '2027-06-18T16:35');
  await game.do((g) => g.run({ type: 'outing.start', together: true }));
  await nobodyInReach(game);
  await game.do((g, ms) => g.passTime(ms), 8 * MINUTE);
  await expect(game.text(SOON)).toBeHidden();
});

test('says nothing about the evening to whoever walks from the sofa, until they go outside', async ({ game }) => {
  await winterEvening(game, '2027-01-18T16:35');
  await game.do((g) => {
    g.grownUp('yes');
    g.run({ type: 'outing.start', together: true });
  });
  await game.do((g) => g.move('stroll'));
  await game.tap('How shall we walk?');
  await game.tap(/^From the sofa/);
  await game.at('globe');
  await game.do((g, ms) => g.passTime(ms), 8 * MINUTE);
  await expect(game.text(SOON)).toBeHidden();
  await game.tap('How shall we walk?');
  await game.tap(/^Count steps|^Steps/);
  await game.at('globe');
  await expect(game.text(SOON)).toBeVisible();
});
