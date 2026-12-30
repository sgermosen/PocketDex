/** What a rehearsal plays: everybody out for a walk, the day of an update, open lines, and strangers at the door. */
import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type { AssetManifest, PlayerState, ServerMessage } from '@game/core';
import { MINUTE } from '@game/core';
import { measured, openLine, openNet } from './door.ts';
import type { PretendFamily } from './families.ts';
import { longSaves, minutesUntilEvening, networkOf, proveRehearsal, signUp, solve } from './families.ts';
import { squaresOf, TOWNS } from './maps.ts';
import { Phone } from './phone.ts';
import { planOuting } from './recorder.ts';
import { Book } from './report.ts';

export interface Playing {
  server: string;
  book: Book;
  families: readonly PretendFamily[];
  tz: number;
  minutes: number;
  /** All phones behind one address, like the customers of one mobile provider. */
  oneNetwork: boolean;
  say(text: string): void;
}

const ONE_NETWORK = networkOf(0);
const people = (families: readonly PretendFamily[]) =>
  families.flatMap(({ number, network, grownUp, child }) =>
    [grownUp, child].map((session) => ({ number, network, session })),
  );
/** Families do not come on the second. A fifth of the time: with 25 minutes the first five. */
const arrivalMs = (minutes: number): number => (minutes * MINUTE) / 5;

export async function walk({ server, book, families, tz, minutes, oneNetwork, say }: Playing): Promise<void> {
  const left = minutesUntilEvening(tz, Date.now());
  if (left < minutes * 1.5 + 15)
    throw new Error(`For these families it is nearly evening, and their globes fall asleep. Begin with a new morning`);
  const start = Date.now();
  const phones: Phone[] = [];
  let out = 0;
  const go = async ({ number, network, session }: ReturnType<typeof people>[number]): Promise<Phone> => {
    const where = { server, book, network: oneNetwork ? ONE_NETWORK : network };
    // brothers, sisters and parents leave the house together
    await sleep(Math.max(0, start + (arrivalMs(minutes) * number) / Math.max(1, families.length) - Date.now()));
    const keys = () => session;
    const phone = new Phone({ ...session, book, tz, net: openNet(where, keys), line: openLine(where, keys) });
    phones.push(phone);
    await phone.open();
    out++;
    const route = `${number} ${Math.floor(start / MINUTE)}`;
    await phone.play(planOuting(phone.content, phone.player, { start: Date.now(), tz, minutes, route }));
    await phone.settle();
    return phone;
  };
  const watching = setInterval(() => say(`${out} phones are out, ${book.commands} commands so far`), MINUTE);
  const back = await Promise.allSettled(people(families).map(go));
  clearInterval(watching);
  say(`${out} phones are back, now they are compared with the server`);
  // only now: what the last one of a family does can reach the first one
  let next = 0;
  const compare = async (): Promise<void> => {
    for (let mine = back[next++]; mine; mine = back[next++]) {
      if (mine.status === 'rejected') book.lost.push(`a phone gave up: ${(mine.reason as Error).message}`);
      else
        await mine.value.compare().catch((error: unknown) => {
          book.lost.push(`could not be compared: ${(error as Error).message}`);
        });
    }
  };
  await Promise.all(Array.from({ length: 20 }, compare));
  for (const phone of phones) phone.close();
}

/** PARALLEL in apps/mobile/src/services/assets/packs.ts. */
const FILES_AT_ONCE = 4;

/** An update is out: phones start, look at the list of models, load one new globe and four squares of the map. */
export async function release(
  { server, book, minutes, say }: Playing,
  phones: number,
  oneNetwork = false,
): Promise<void> {
  const start = Date.now();
  let without = 0;
  const one = async (number: number): Promise<void> => {
    await sleep(Math.max(0, start + (minutes * MINUTE * number) / phones - Date.now()));
    const network = oneNetwork ? ONE_NETWORK : networkOf(number);
    const net = openNet({ server, network, book }, () => null);
    await net.call('GET /v1/live');
    const signed = await net.call('GET /v1/assets/manifest');
    const { packs } = JSON.parse(signed.payload) as AssetManifest;
    // the first globe is part of the app; the next one is what an update brings
    const big = packs.filter(({ id, bytes }) => id !== 'core' && bytes > 5_000_000);
    const files = [...(big[number % Math.max(1, big.length)]?.files ?? [])];
    if (!files.length) without++;
    const load = measured(book, network, () => false);
    const worker = async (): Promise<void> => {
      for (let file = files.pop(); file; file = files.pop())
        await load(`${server}/v1/assets/files/${file.sha256}`, { method: 'GET' });
    };
    await Promise.all(Array.from({ length: FILES_AT_ONCE }, worker));
    for (const params of squaresOf(number % TOWNS)) await net.call('GET /v1/atlas/12/:x/:y', { params });
    book.finished++;
  };
  const results = await Promise.allSettled(Array.from({ length: phones }, (_, number) => one(number)));
  for (const r of results) if (r.status === 'rejected') book.lost.push(`gave up: ${(r.reason as Error).message}`);
  if (without) say(`This server has no models, so ${without} phones have loaded none`);
}

const EMOTE_EVERY_MS = 10_000;
/** A picture message that takes longer than this was lost. */
const EMOTE_LATE_MS = 15_000;

/** Families sit at one table and send picture messages: what counts is how long one of them travels to the other phone. */
export async function line({ server, book, families, minutes, oneNetwork, say }: Playing): Promise<void> {
  const start = Date.now();
  const end = start + minutes * MINUTE;
  let tables = 0;
  const one = async ({ number, network, grownUp, child }: PretendFamily): Promise<void> => {
    await sleep((arrivalMs(minutes) * number) / Math.max(1, families.length));
    const where = { server, book, network: oneNetwork ? ONE_NETWORK : network };
    const [host, guest] = [openLine(where, () => grownUp), openLine(where, () => child)];
    let sentAt = 0;
    let together = false;
    const heard = (message: ServerMessage): void => {
      if (message.t === 'error') book.impossible('line', message.code);
      if (message.t === 'emote' && sentAt) {
        book.answered('LINE a picture message', performance.now() - sentAt, 200, Date.now());
        sentAt = 0;
      }
    };
    host.listen((message) => {
      heard(message);
      if (message.t !== 'party') return;
      if (message.members.length < 2) guest.send({ t: 'party.join', code: message.code });
      else if (!together) {
        together = true;
        tables++;
      }
    });
    guest.listen((message) => {
      heard(message);
    });
    host.connect();
    guest.connect();
    host.send({ t: 'party.create' });
    let speaker = 0;
    while (Date.now() < end) {
      await sleep(EMOTE_EVERY_MS);
      if (!together) continue;
      if (sentAt && performance.now() - sentAt < EMOTE_LATE_MS) continue;
      if (sentAt) book.answered('LINE a picture message', performance.now() - sentAt, 'lost', Date.now());
      sentAt = performance.now();
      [host, guest][speaker++ % 2]!.send({ t: 'emote', id: 'heart' });
    }
    host.send({ t: 'party.leave' });
    await sleep(1_000);
    if (!together) book.lost.push(`family ${number} never sat at one table`);
    book.finished += 2;
    host.close();
    guest.close();
  };
  const watching = setInterval(() => say(`${tables} families sit together`), MINUTE);
  await Promise.all(families.map(one));
  clearInterval(watching);
}

const STRANGERS = 200;

/**
 * Two hundred wrong passwords from two hundred networks. A server that took them all for one network would ask for more and more work and
 * then for patience: every number of the rehearsal would be about that limit and not about the machine.
 */
export async function doors({ server, book }: Pick<Playing, 'server' | 'book'>): Promise<void> {
  const own = { server, network: networkOf(0), book };
  await proveRehearsal({ ...own, book: new Book() }, (await signUp(own)).session);
  const first = new Set<number>();
  const one = async (number: number): Promise<void> => {
    const network = networkOf(10_000 + number);
    const net = openNet({ server, network, book, fine: (_, status) => status === 401 }, () => null);
    const deviceId = randomUUID();
    const challenge = await net.call('POST /v1/device/challenge', { body: { deviceId } });
    first.add(challenge.difficulty);
    const work = await solve(challenge);
    const email = `nobody-${number}@example.com`;
    const code = await net
      .call('POST /v1/auth/login', { body: { email, password: 'not the right one', deviceId, work } })
      .then(
        () => 'nobody at all',
        (error: { code?: string }) => error.code,
      );
    if (code !== 'credentials') book.lost.push(`stranger ${number} heard "${code}" instead of "credentials"`);
    book.finished++;
  };
  for (let number = 0; number < STRANGERS; number += 10)
    await Promise.all(Array.from({ length: 10 }, (_, i) => one(number + i)));
  if (first.size > 1)
    book.lost.push(
      `the server takes different networks for one: it asked for ${[...first].join(', ')} bits of work. Is TRUST_PROXY right?`,
    );
}

const GUESTS = { phones: 30, networks: 8, bytes: 2.5 * 1024 * 1024 };

/** A game that is as heavy as a phone can make it: the same friends again and again, each with a name of its own. */
export function heavySave(save: PlayerState, bytes: number): PlayerState {
  const friends = Object.values(save.creatures);
  const creatures = { ...save.creatures };
  let size = JSON.stringify(save).length;
  for (let i = 0; size < bytes; i++) {
    const uid = `again-${i}`;
    creatures[uid] = { ...friends[i % friends.length]!, uid };
    size += JSON.stringify({ [uid]: creatures[uid] }).length - 1;
  }
  return { ...save, creatures };
}

/** Families who have played without an account register at the same moment and bring their whole games: does the memory suffice? */
export async function guests({ server, book, say }: Pick<Playing, 'server' | 'book' | 'say'>): Promise<number> {
  const state = heavySave(longSaves(1, Date.now())[0]!, GUESTS.bytes);
  const phones = await Promise.all(
    Array.from({ length: GUESTS.phones }, async (_, i) => {
      const where = { server, network: networkOf(12_000 + (i % GUESTS.networks)), book };
      const { session } = await signUp({ ...where, book: new Book() });
      if (i === 0) await proveRehearsal({ ...where, book: new Book() }, session);
      return openNet(where, () => session);
    }),
  );
  say(`${GUESTS.phones} phones bring ${(JSON.stringify(state).length / 1e6).toFixed(1)} MB each`);
  const bring = async (net: (typeof phones)[number], number: number): Promise<void> => {
    let code: string | undefined = 'busy';
    // the server says itself when there is room again
    for (let look = 0; look < 24 && code === 'busy'; look++) {
      if (look > 0) await sleep(5_000);
      code = await net.call('POST /v1/player/import', { body: { state } }).then(
        () => undefined,
        (error: { code?: string }) => error.code ?? 'no answer',
      );
    }
    if (code) book.lost.push(`guest ${number} heard "${code}" instead of getting the own game back`);
    book.finished++;
  };
  await Promise.all(phones.map(bring));
  return GUESTS.phones;
}
