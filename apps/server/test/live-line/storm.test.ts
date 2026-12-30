/**
 * Nine phones, two of them of the same player, press whatever they like at the same moment. Some are in a tunnel, a
 * friendship comes and goes, and the database takes its time. After every wave all phones have to tell the same story.
 * `ROUNDS=300 npx vitest run --project server live-line/storm` plays longer, `SEED=7` plays one storm again.
 */
import type { ClientMessage, Match, PartyMember } from '@game/core';
import { autoAction, BALANCE } from '@game/core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { befriend, end as endFriendship, noticesOf } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import type { LineWorld, Talk } from './support.ts';
import { call, gone, MINUTE, pass, prepare, SECOND, STAGE, secondPhone, startLineWorld } from './support.ts';

const ROUNDS = Number(process.env.ROUNDS ?? 100);
const SEED = Number(process.env.SEED ?? 1);

let world: LineWorld;
beforeAll(async () => {
  world = await startLineWorld();
});
afterAll(() => world?.close());

/** A storm that stands still says where. */
async function inTime<T>(what: string, work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Stands still: ${what}`)), 30_000);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

interface Player {
  phone: Phone;
  family: number;
  uids: string[];
  talk: Talk | null;
}

/** What the app shows after these messages (apps/mobile/src/state/party/store.ts). */
function screen({ heard }: Talk) {
  let table: { code: string; members: PartyMember[] } | null = null;
  let room: { stage: string; ready: string[] } | null = null;
  let match: Match | null = null;
  for (const m of heard) {
    if (m.t === 'party') table = m;
    if (m.t === 'party.closed') table = room = match = null;
    if (m.t === 'coop.room') [room, match] = [m, null];
    if (m.t === 'coop.start') match = m.match;
    if (m.t === 'coop.update' && match) match = m.match;
    if (m.t === 'coop.end') room = match = null;
  }
  return { table, room, match };
}

it(`tells everybody the same story in ${ROUNDS} waves (seed ${SEED})`, async () => {
  let state = SEED;
  const random = (): number => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;

  // the second family knows the first and the third one, but those two do not know each other
  const parents = [await world.parent(), await world.parent(), await world.parent()];
  const players: Player[] = [];
  for (const [family, parent] of parents.entries()) {
    const phones = [parent, await world.kid(parent), ...(family === 1 ? [await world.kid(parent)] : [])];
    for (const phone of phones) {
      const uids = await prepare(world, phone, { open: random() < 0.7, level: 4 });
      players.push({ phone, family, uids, talk: await call(world, phone) });
    }
  }
  // the family that sits with everybody has a tablet, too: one player, one chair, two phones
  const { phone: owner, family, uids } = players[2]!;
  const tablet = await secondPhone(world, owner);
  players.push({ phone: tablet, family, uids, talk: await call(world, tablet) });
  const allGone = async (): Promise<void> => {
    for (const p of players) if (!players.some((q) => q.talk && q.phone.id === p.phone.id)) await gone(world, p.phone);
  };
  const talks = players.map((p) => p.talk!);
  const [a, b, c] = parents as [Phone, Phone, Phone];
  await befriend(world, a, b);
  await befriend(world, b, c);
  let bcKnow = true;
  // answers that overtake each other
  const { friends, players: book } = world.services;
  const slowly = async <T>(answer: Promise<T>): Promise<T> => {
    const value = await answer;
    if (random() < 0.5) await new Promise((resolve) => setTimeout(resolve, random() * 8));
    return value;
  };
  const [mayMeet, read] = [friends.familiesMayMeet.bind(friends), book.read.bind(book)];
  friends.familiesMayMeet = (one, two) => slowly(mayMeet(one, two));
  book.read = (db, id) => slowly(read(db, id));
  const seen = { full: 0, together: 0, matches: 0, ends: 0 };

  for (let round = 0; round < ROUNDS; round++) {
    const codes = players.flatMap((p) => (p.talk && screen(p.talk).table?.code) || []);
    const news: Array<Promise<unknown>> = [];
    for (let i = 0; i < 16; i++) {
      const player = pick(players);
      const { talk, uids } = player;
      if (!talk) continue;
      const { match, room } = screen(talk);
      const lane = match?.lanes.findIndex((l) => l.playerId === player.phone.id) ?? -1;
      const action = match && lane >= 0 ? autoAction(match, lane, random()) : null;
      // somebody who plays mostly plays, otherwise no Cheer-Off would ever end
      const message: ClientMessage =
        action && random() < 0.9
          ? { t: 'coop.act', action }
          : pick<ClientMessage>([
              { t: 'party.create' },
              { t: 'party.join', code: codes.length ? pick(codes) : 'BBBB' },
              { t: 'party.join', code: codes.length ? pick(codes) : 'BBBB' },
              ...(random() < 0.3 ? [{ t: 'party.leave' } as const] : []),
              { t: 'emote', id: 'hi' },
              // whoever opens it again sends everybody back to the start
              ...(!room || random() < 0.2 ? [{ t: 'coop.open', stage: STAGE } as const] : []),
              { t: 'coop.ready', uids: random() < 0.9 ? uids : [] },
              { t: 'coop.ready', uids },
              { t: 'coop.ready', uids },
              { t: 'coop.begin' },
              { t: 'coop.begin' },
            ]);
      talk.say(message);
    }
    if (random() < 0.15) {
      const player = pick(players);
      if (player.talk) news.push(player.talk.hangUp().then(() => (player.talk = null)));
    }
    if (random() < 0.1) {
      news.push(bcKnow ? endFriendship(b, c) : befriend(world, b, c));
      bcKnow = !bcKnow;
    }
    await inTime(`the news of wave ${round}`, Promise.all(news));
    await allGone();
    if (random() < 0.3) for (const p of players) if (!p.talk) talks.push((p.talk = await call(world, p.phone)));
    if (random() < 0.3) await inTime(`the clock of wave ${round}`, pass(world, 20 * SECOND));
    // on a real PostgreSQL notices travel on a line of their own: wait until all of them have arrived
    await inTime(
      `the notices of wave ${round}`,
      noticesOf(world, async () => {}),
    );
    // twice, because what one phone says may still travel to the others
    for (let twice = 0; twice < 2; twice++)
      for (const p of players) if (p.talk) await inTime(`the answers of wave ${round}`, p.talk.answered(world));

    const there = players.filter((p) => p.talk).map((p) => ({ ...p, view: screen(p.talk!) }));
    for (const { phone, view } of there) {
      const say = `wave ${round}`;
      expect(world.services.parties.needs(phone.id), say).toBe(view.table !== null);
      if (!view.table) continue;
      const ids = view.table.members.map((m) => m.playerId);
      expect(ids, say).toContain(phone.id);
      expect(new Set(ids).size, say).toBe(ids.length);
      expect(ids.length, say).toBeLessThanOrEqual(BALANCE.match.maxLanes);
      expect(
        view.table.members.map((m) => m.host),
        say,
      ).toEqual(ids.map((_, i) => i === 0));
      const families = new Set(ids.map((id) => players.find((p) => p.phone.id === id)!.family));
      expect(families.has(0) && families.has(2), say).toBe(false);
      if (!bcKnow) expect(families.has(1) && families.has(2), say).toBe(false);
      if (families.size > 1) seen.together++;
      if (ids.length === BALANCE.match.maxLanes) seen.full++;
      if (view.match) seen.matches++;
      for (const other of there) {
        const sameTable = other.view.table?.code === view.table.code;
        expect(sameTable, say).toBe(ids.includes(other.phone.id));
        if (!sameTable) continue;
        expect(other.view.table, say).toEqual(view.table);
        const plays = (v: typeof view, id: string) => v.match?.lanes.some((l) => l.playerId === id);
        if (plays(view, phone.id) && plays(other.view, other.phone.id))
          expect(other.view.match, say).toEqual(view.match);
        if (view.room && other.view.room && !view.match && !other.view.match)
          expect(other.view.room, say).toEqual(view.room);
      }
    }
  }
  seen.ends = talks.reduce((n, talk) => n + talk.heard.filter((m) => m.t === 'coop.end').length, 0);
  if (process.env.ROUNDS) console.info(seen);
  // where somebody sits comes before everything else that happens there
  for (const { heard } of talks) {
    // a ping is answered at once, wherever somebody sits
    const [first, second] = heard.map((m) => m.t).filter((t) => t !== 'pong');
    expect(first).toBe('ready');
    expect(['party', 'party.closed']).toContain(second);
  }
  // a storm in which nothing happens proves nothing
  if (ROUNDS >= 100) for (const [what, count] of Object.entries(seen)) expect([what, count > 0]).toEqual([what, true]);
  for (const p of players) await p.talk?.hangUp();
  for (const p of players) p.talk = null;
  await allGone();
  // when everybody is gone nothing stays in memory
  await pass(world, 3 * MINUTE);
  const { lines, parties } = world.services;
  expect([lines.size, parties.size]).toEqual([0, 0]);
  expect(Reflect.get(lines, 'byPlayer')).toEqual(new Map());
  expect(Reflect.get(parties, 'tableOf')).toEqual(new Map());
  const mistakes = world.log.filter((line) => (JSON.parse(line) as { level: number }).level >= 50);
  expect(mistakes).toEqual([]);
}, 600_000);
