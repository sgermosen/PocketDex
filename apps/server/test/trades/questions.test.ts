/** What a grown-up reads before it says yes or no to a trade, and which words never leave the own family. */
import { DAY } from '@game/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { befriend, confirmAddress, family, sign } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { allow, answer, good, guests, leave, neighbours, nod, nodded, offer, statusOf } from './support.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

const decide = (grownUp: Phone, id: string, approve: boolean) =>
  grownUp.call('POST /v1/approvals/:id', { params: { id }, body: { approve } });

describe('the question', () => {
  it('says in the own language who moves where, with invented names and both pictures', async () => {
    const mama = await world.parent({ locale: 'es-MX' });
    const dad = await world.parent({ familyCode: (await mama.ok('POST /v1/family/invite')).code, locale: 'en-US' });
    const kid = await world.kid(mama, { nickname: 'Golden Otter' });
    const uncle = await world.parent({ nickname: 'Brave Lantern' });
    const { avatar } = (await uncle.ok('GET /v1/me')).me;
    await befriend(world, kid, uncle);
    await allow(mama, kid, 'approved');
    const [[give], [get]] = [await guests(world, kid, 'soxolo'), await guests(world, uncle, 'blanketeer')];
    // the uncle begins, and still everything is told from the side of the child
    const { id } = await good(offer(uncle, kid, get!));
    await good(answer(kid, id, give!));
    await good(nod(uncle, id, give!));
    await good(nod(kid, id, get!));

    const [spanish] = await mama.ok('GET /v1/approvals');
    const picture = { level: 1, prismatic: false, size: 'normal', metRealm: expect.any(String) };
    expect(spanish).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      kind: 'trade',
      kid: { playerId: kid.id, nickname: 'Golden Otter' },
      title: 'Farol Valiente',
      detail:
        'Nutria Dorada quiere intercambiar con Farol Valiente: Soxolo se muda con Farol Valiente, y Mantinela se muda con Nutria Dorada. Después ya no se puede deshacer. Las páginas de los dos álbumes se quedan.',
      other: { playerId: uncle.id, nickname: 'Brave Lantern', avatar },
      trade: {
        give: { uid: give, speciesId: 'soxolo', ...picture },
        get: { uid: get, speciesId: 'blanketeer', ...picture },
      },
      // the last nod may be the one of the other side, and at what time it plays is nobody's business
      createdAt: Date.UTC(2027, 2, 10, 12),
    });
    const [english] = await dad.ok('GET /v1/approvals');
    expect(english).toEqual({
      ...spanish,
      title: 'Brave Lantern',
      detail:
        'Golden Otter would like to trade with Brave Lantern: Soxolo moves in with Brave Lantern, and Blanketeer moves in with Golden Otter. Nobody can take it back afterwards. The pages in both albums stay.',
    });
    // nothing that sounds like a price, a hurry or a judgement
    for (const { detail } of [spanish!, english!]) expect(detail).not.toMatch(/fair|just|worth|val[eo]|hurry|pront|!/i);

    // whoever of the two answers first decides
    expect((await decide(dad, english!.id, true)).status).toBe(200);
    expect((await decide(mama, english!.id, true)).status).toBe(200);
    expect((await decide(mama, english!.id, false)).error).toBe('conflict');
    expect(await statusOf(id, kid, uncle)).toBe('done');
  });

  it('is nobody else’s: not of the child, not of the other family', async () => {
    const { one, two } = await neighbours(world);
    const { id } = await nodded(world, one.kid, two.kid);
    const [question] = await one.parent.ok('GET /v1/approvals');
    expect((await decide(one.kid, question!.id, true)).error).toBe('parentOnly');
    expect((await decide(two.parent, question!.id, true)).error).toBe('notFound');
    expect(await statusOf(id, one.kid, two.kid)).toBe('waitingParent');
    await good(leave(one.kid, id));
    expect((await decide(one.parent, question!.id, true)).error).toBe('notFound');
  });

  it('comes with one mail on a day, however much is traded, and the mail says nothing about the other one', async () => {
    const [{ parent, kid }, other] = [await family(world), await world.parent({ nickname: 'Brave Lantern' })];
    await confirmAddress(world, parent);
    await befriend(world, kid, other);
    await allow(parent, kid, 'approved');
    world.clock.advance(DAY);
    await world.settled();
    world.mails.length = 0;
    const first = await nodded(world, kid, other);
    await nodded(world, kid, parent);
    await world.settled();
    const mails = world.mails.filter(({ to }) => to === parent.email);
    expect(mails).toHaveLength(1);
    expect(mails[0]!.text).toContain('Brave Marmot would like to trade a creature.');
    for (const word of ['Brave Lantern', 'Soxolo', 'Fortling', first.id, other.id])
      expect(JSON.stringify(mails)).not.toContain(word);
    // nobody hears by mail what became of it
    await sign(world, kid);
    await world.settled();
    expect(world.mails.filter(({ to }) => to === parent.email)).toHaveLength(1);
    expect(world.mails.filter(({ to }) => to === other.email)).toEqual([]);
  });
});

describe('words', () => {
  let one: { parent: Phone; kid: Phone };
  let two: { parent: Phone; kid: Phone };
  beforeEach(async () => {
    ({ one, two } = await neighbours(world));
  });

  it('that a child or a grown-up has typed never reach the other family, before, during and after a trade', async () => {
    await confirmAddress(world, one.parent);
    await confirmAddress(world, two.parent);
    await one.parent.ok('PATCH /v1/family', { body: { name: 'Quagga456' } });
    world.clock.advance(DAY);
    await world.settled();
    world.mails.length = 0;
    const [[give], [get]] = [await guests(world, one.kid, 'soxolo'), await guests(world, two.kid, 'fortling')];
    const named = await one.kid.play({ type: 'creature.rename', uid: give!, nickname: 'Zebra123' });
    expect(named.results).toMatchObject([{ ok: true }]);
    expect(JSON.stringify(named.state)).toContain('Zebra123');

    const heard: unknown[] = [];
    /** Everything that the other family can ask for. */
    const look = async () => {
      for (const phone of [two.kid, two.parent])
        heard.push(
          await phone.ok('GET /v1/me'),
          await phone.ok('GET /v1/player'),
          await phone.ok('GET /v1/trades'),
          await phone.ok('GET /v1/friends'),
        );
      heard.push(await two.parent.ok('GET /v1/approvals'), await two.parent.ok('GET /v1/account/export'));
    };
    const { id } = await good(offer(one.kid, two.kid, give!));
    await look();
    heard.push(await good(answer(two.kid, id, get!)));
    await good(nod(one.kid, id, get!));
    heard.push(await good(nod(two.kid, id, give!)));
    await look();
    await sign(world, one.kid);
    await look();
    await sign(world, two.kid);
    await look();
    await world.settled();

    expect(await statusOf(id, one.kid, two.kid)).toBe('done');
    const text = JSON.stringify(heard);
    expect(text).toContain(one.kid.id);
    expect(world.mails.map(({ to }) => to).sort()).toEqual([one.parent.email, two.parent.email].sort());
    for (const word of ['Zebra123', 'Quagga456', one.parent.email]) {
      expect(text).not.toContain(word);
      expect(JSON.stringify(world.mails.filter(({ to }) => to !== one.parent.email))).not.toContain(word);
      expect(world.log.join('')).not.toContain(word);
    }
  });

  it('are not in the log either, and neither is who trades with whom', async () => {
    world.log.length = 0;
    const { id, give, get } = await nodded(world, one.kid, two.kid);
    await sign(world, one.kid);
    await sign(world, two.kid);
    await world.settled();
    const lines = world.log.join('');
    expect(lines).toContain('/v1/trades');
    for (const word of ['soxolo', 'fortling', 'Brave Marmot', give, get, one.kid.id, two.kid.id, id])
      expect(lines, word).not.toContain(word);
  });
});
