/** One family on three phones against the real server. Everything that several phones do together stands on this. */
import { addKid, joinAsGrownUp, pair, signUp } from './support/family.ts';
import { expect, test } from './support/game.ts';

test('two grown-ups and a child become one family, and a guest keeps what was found', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open({ age: 'adult' });
  await mum.do(async (g) => {
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    await g.walk(300);
  });
  const before = (await mum.state()).player.stats.meters;
  expect(before).toBeGreaterThan(200);

  await signUp(mum);
  const session = (await mum.state()).session;
  expect(session).toMatchObject({ status: 'signedIn', role: 'adult', problem: null });
  expect((await mum.state()).player.stats.meters).toBeCloseTo(before, 0);

  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum));
  expect((await kid.state()).session).toMatchObject({ status: 'signedIn', role: 'kid' });

  const dad = await anotherPhone({ age: 'adult' });
  await joinAsGrownUp(mum, dad);
  await expect.poll(async () => (await mum.state()).session.family?.members.length).toBe(3);
});
