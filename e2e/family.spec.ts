/** The kitchen table: who is here, and what do we do together? */
import type { AgeBand, AvatarLook, MemberRole } from '@game/core';
import { DEFAULT_AVATAR, NICKNAME_FIRST, NICKNAME_SECOND } from '@game/core';
import { addKid, pair, signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { listen } from './support/voice.ts';

const ALL: Parameters<Game['picture']>[1] = { also: ['small', 'tablet'] };
const at = (game: Game, id: string) => game.page.getByTestId(id).filter({ visible: true }).last();

const LOOKS = [
  DEFAULT_AVATAR,
  { ...DEFAULT_AVATAR, skin: 's2', hair: 'bun', hairColor: 'ginger', color: '#17918b' },
  { ...DEFAULT_AVATAR, skin: 's5', hair: 'curly', hairColor: 'black', color: '#ffbf3a' },
  { ...DEFAULT_AVATAR, skin: 's1', hair: 'long', hairColor: 'blond', color: '#d2437a' },
  { ...DEFAULT_AVATAR, skin: 's4', hair: 'bob', hairColor: 'black', aid: 'glasses', color: '#4f9e4a' },
] satisfies AvatarLook[];
/** A family of this size at the table of this phone, without a server: nobody can invite eleven people in a test. */
async function sitDown(game: Game, count: number, { role = 'adult' }: { role?: MemberRole } = {}): Promise<void> {
  await game.do((g) => g.offline(true));
  const members = Array.from({ length: count }, (_, i) => {
    const adult = i === 0 ? role === 'adult' : i % 3 === 1;
    return {
      playerId: `p${i}`,
      role: (adult ? 'adult' : 'kid') as MemberRole,
      nickname: `${NICKNAME_FIRST[(i * 5) % NICKNAME_FIRST.length]} ${NICKNAME_SECOND[(i * 7) % NICKNAME_SECOND.length]}`,
      ageBand: (adult ? 'adult' : 'kid') as AgeBand,
      avatar: LOOKS[i % LOOKS.length]!,
      level: 4,
    };
  });
  await game.do(
    (g, { members, role }) =>
      g.stores.session.setState({
        status: 'signedIn',
        problem: null,
        role,
        playerId: 'p0',
        family: { id: 'f1', name: 'Cosy Kettle', members },
      }),
    { members, role },
  );
}
/** Which jar stands there, and how much the others have put in. */
const fill = (game: Game, others: number, number = 0): Promise<unknown> =>
  game.do((g, how) => g.run({ type: 'sys.family', week: '2026-W20', ...how }), { others, number });
async function toTheTable(game: Game): Promise<void> {
  await game.do((g) => g.nav.reset('family'));
  await game.at('family');
}

test('a guest sits at a table with empty chairs, and the envelope is for the grown-up', async ({ game }) => {
  await game.open({ age: 'kid' });
  await fill(game, 7);
  await toTheTable(game);
  await expect(at(game, 'me')).toHaveAccessibleName('You');
  await expect(game.page.getByRole('listitem')).toHaveCount(1);
  await expect(at(game, 'doors')).toHaveCount(0);
  await expect(at(game, 'seen')).toHaveCount(0);
  await expect(at(game, 'jar-goal')).toContainText('7 of 20');
  await game.picture('guest', ALL);
  await game.do((g) => g.grownUp('yes'));
  await at(game, 'letter').click();
  await game.at('parents');
});

test('four people and a jar that is half full', async ({ game }) => {
  const spoken = await listen(game);
  await game.open();
  await fill(game, 11);
  await sitDown(game, 4);
  await toTheTable(game);
  await expect(game.page.getByRole('list', { name: 'At the table' }).getByRole('listitem')).toHaveCount(4);
  await expect(at(game, 'seen')).toHaveCount(0);
  await game.picture('four', ALL);
  // a touch says who that is, if the family wants a voice
  const before = (await spoken()).length;
  await at(game, 'member-p1').click();
  expect(await spoken()).toHaveLength(before);
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await at(game, 'member-p1').click();
  const name = await at(game, 'member-p1').getAttribute('aria-label');
  await expect.poll(async () => (await spoken()).at(-1)).toBe(name);
  // whoever cannot read asks the jar
  await at(game, 'jar').click();
  await expect.poll(async () => (await spoken()).at(-1)).toContain('We fill it together. 11 of 20');
  await at(game, 'door-friends').click();
  await game.at('friends');
});

test('every size of a family finds its chairs', async ({ game }) => {
  await game.open({ size: 'small' });
  await fill(game, 14, 1);
  for (const count of [1, 2, 3, 6, 7]) {
    await sitDown(game, count);
    await toTheTable(game);
    await expect(game.page.getByRole('listitem')).toHaveCount(count);
    await game.picture(`people-${count}`, { languages: ['es'], also: ['phone'] });
  }
});

test('twelve people on a small phone', async ({ game }) => {
  await game.open({ size: 'small' });
  await fill(game, 14);
  await sitDown(game, 12);
  await toTheTable(game);
  await game.picture('twelve', { also: ['phone', 'tablet'] });
  await at(game, 'me').scrollIntoViewIfNeeded();
  await game.picture('twelve-below');
});

for (const size of ['phone', 'small'] as const)
  test(`a full jar rings until somebody opens it, ${size}`, async ({ game }) => {
    await game.open({ age: 'kid', size });
    await sitDown(game, 4, { role: 'kid' });
    await toTheTable(game);
    await fill(game, 20);
    await expect(at(game, 'open-jar')).toBeInViewport({ ratio: 1 });
    // the glow says it. A note would lie on the name of the family and on the teacup
    await expect(game.text('Done: A Street Full of Friends')).toHaveCount(0);
    await game.picture(`full-${size}`, { also: size === 'phone' ? ['tablet'] : [] });
    const before = (await game.state()).player.wallet.buttons;
    // the glass itself opens as well: that is where a small finger goes
    await at(game, size === 'phone' ? 'open-jar' : 'jar').click();
    await expect(at(game, 'jar-next')).toContainText('A new jar will stand here soon.');
    await expect(at(game, 'open-jar')).toHaveCount(0);
    expect((await game.state()).player.wallet.buttons).toBe(before + 150);
    await game.picture(`opened-${size}`, { also: size === 'phone' ? ['tablet'] : [] });
  });

test('small fingers drum on everything, and nothing opens that nobody wanted', async ({ game }) => {
  await game.open({ age: 'kid' });
  await sitDown(game, 4, { role: 'kid' });
  await game.do((g) => Object.assign(g.nav, { has: () => true }));
  // the news on the globe leads to the jar, not to the board
  await fill(game, 20);
  await game.text('Done: A Street Full of Friends').click();
  await game.at('family');
  await game.settled();
  const before = (await game.state()).player.wallet.buttons;
  const { x, y, width, height } = (await at(game, 'open-jar').boundingBox())!;
  // from one side to the other: under the button there are doors as soon as it is gone
  for (const share of [0.12, 0.37, 0.63, 0.88, 0.12, 0.37, 0.63, 0.88])
    await game.page.mouse.click(x + width * share, y + height * 0.3);
  await expect(at(game, 'jar-next')).toBeVisible();
  await game.at('family');
  expect((await game.state()).player.wallet.buttons).toBe(before + 150);
  // faces and the glass, all at once
  for (const id of ['me', 'jar', 'member-p1', 'jar', 'jar', 'member-p2', 'me', 'me']) await at(game, id).click();
  await game.at('family');
  // a moment later the very same place is a door like any other
  await game.settled(1_000);
  await game.page.mouse.click(x + width * 0.12, y + height * 0.3);
  await game.at('gifts');
  await game.do((g) => g.nav.back());
  await game.at('family');
  // two doors, one right after the other: the second one is out of reach as soon as the first one opens
  await game.settled(1_000);
  const middles = await Promise.all(
    ['door-gift', 'door-friends'].map(async (id) => {
      const box = (await at(game, id).boundingBox())!;
      return [box.x + box.width / 2, box.y + box.height / 2] as const;
    }),
  );
  for (const [across, down] of middles) await game.page.mouse.click(across, down);
  await game.settled(1_000);
  expect(['gifts', 'family']).toContain((await game.state()).screen);
});

test('a child knows what its grown-ups can see', async ({ game }) => {
  await game.open({ age: 'kid' });
  await fill(game, 4, 3);
  await sitDown(game, 3, { role: 'kid' });
  await toTheTable(game);
  await expect(at(game, 'seen')).toContainText('Never where.');
  await game.picture('child', ALL);
  await at(game, 'seen').click();
  await game.at('legal');
});

test('away, paused and loading: the table stays, and the jar still works', async ({ game }) => {
  await game.open({ age: 'kid' });
  await fill(game, 9);
  await sitDown(game, 3, { role: 'kid' });
  await game.do((g) => g.grownUp('yes'));
  await game.do((g) => g.stores.session.setState({ problem: 'expired' }));
  await toTheTable(game);
  await expect(at(game, 'away')).toBeVisible();
  await expect(at(game, 'doors')).toHaveCount(0);
  await game.picture('away', ALL);
  await at(game, 'back-to-the-table').click();
  await game.at('joinFamily');
  await game.do((g) => {
    g.stores.session.setState({ role: 'adult' });
  });
  await toTheTable(game);
  await at(game, 'back-to-the-table').click();
  await game.at('account');

  await game.do((g) => g.stores.session.setState({ problem: 'suspended' }));
  await toTheTable(game);
  await expect(at(game, 'paused')).toBeVisible();
  await game.picture('paused', ALL);
  await fill(game, 20);
  await at(game, 'open-jar').click();
  await expect(at(game, 'jar-next')).toBeVisible();

  await game.do((g) => g.stores.session.setState({ problem: null, family: null }));
  await expect(game.text('We are setting the table.')).toBeVisible();
  await game.picture('loading', ALL);
});

test('large letters, a left hand and calm pictures', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small', letters: 1.5 });
  await fill(game, 16);
  await sitDown(game, 6, { role: 'kid' });
  await game.do((g) =>
    g.stores.device.getState().change({ calmMotion: true, leftHanded: true, bigButtons: true, locale: 'es' }),
  );
  await toTheTable(game);
  await game.settled();
  await game.picture('large', { languages: ['es'] });
  await at(game, 'seen').scrollIntoViewIfNeeded();
  await game.picture('large-below', { languages: ['es'] });
});

test('four doors have room beside each other on the smallest phone', async ({ game }) => {
  await game.open({ size: 'small' });
  await sitDown(game, 2);
  // two of them lead to screens with tasks of their own: until those are there, only their pictures are looked at
  await game.do((g) => Object.assign(g.nav, { has: () => true }));
  await toTheTable(game);
  await expect(at(game, 'doors').getByRole('button')).toHaveCount(4);
  await game.settled();
  await game.picture('four-doors', ALL);
});

test('a real family: mum sees her child sit down, and a parcel waits', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(150_000);
  await mum.open();
  await signUp(mum);
  await toTheTable(mum);
  await expect(mum.page.getByRole('listitem')).toHaveCount(1);
  const added = await addKid(mum, { name: 'Brave Lantern' });
  await expect(at(mum, `member-${added.id}`)).toHaveAccessibleName('Brave Lantern');
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, added);
  await toTheTable(kid);
  await expect(kid.page.getByRole('listitem')).toHaveCount(2);
  await expect(at(kid, 'seen')).toBeVisible();
  await expect(at(kid, 'door-gift')).toHaveAccessibleName('Gift');

  // a parcel arrives while the child looks at the table
  await mum.do((g, to) => g.services.net.call('POST /v1/gifts', { body: { to, emote: 'heart' } }), added.id);
  await expect(at(kid, 'door-gift')).toHaveAccessibleName('Gift, 1');
  await kid.picture('a-parcel', { also: ['small'] });
  await at(kid, 'door-gift').click();
  await kid.at('gifts');

  await mum.do((g) => g.grownUp('yes'));
  await at(mum, 'teacup').click();
  await mum.at('parents');
});

test('without a network the table is laid as it was the last time', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await fill(game, 13);
  await sitDown(game, 5, { role: 'kid' });
  await toTheTable(game);
  await expect(at(game, 'jar-goal')).toContainText('13 de 20');
  // nobody at the table is asked about the network, and no door has a number that is not true
  await expect(at(game, 'door-gift')).toHaveAccessibleName('Regalo');
  await expect(at(game, 'away')).toHaveCount(0);
  await expect(at(game, 'paused')).toHaveCount(0);
  await at(game, 'door-gift').click();
  await game.at('gifts');
  await game.do((g) => g.nav.back());
  await game.at('family');
  await expect(game.page.getByRole('listitem')).toHaveCount(5);
});

test('whoever listens hears the place, the people, the jar and the doors, in this order', async ({ game }) => {
  await game.open({ age: 'kid' });
  await fill(game, 11);
  await sitDown(game, 3, { role: 'kid' });
  await toTheTable(game);
  await expect(at(game, 'family')).toMatchAriaSnapshot(`
    - heading "Cosy Kettle"
    - button "For grown-ups"
    - list "At the table":
      - listitem "You"
      - listitem "Merry Kite"
      - listitem "Bouncy Fern"
    - heading "A Street Full of Friends"
    - progressbar "11 of 20"
    - link /Never where/
    - button "Gift"
  `);
});
