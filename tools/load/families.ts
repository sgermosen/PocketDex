/** Invented families: they register like real ones, one after the other, and wait in a file for the next outing. */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { content } from '@game/content';
import type { AvatarLook, ChallengeResponse, PlayerState, SessionInfo, WorkAnswer } from '@game/core';
import { DAY, HOUR, MINUTE } from '@game/core';
import { NetError } from '../../apps/mobile/src/contracts/services.ts';
import { zeroBits } from '../../apps/mobile/src/services/net/work.ts';
import { CONSENT_VERSIONS } from '../../apps/server/src/services/consent-versions.ts';
import { HABITS, playFamily } from '../../packages/content/test/family/index.ts';
import type { Address } from './door.ts';
import { openNet } from './door.ts';
import type { Book } from './report.ts';

export interface PretendFamily {
  number: number;
  /** Pretended address, another network for each family. */
  network: string;
  grownUp: SessionInfo;
  child: SessionInfo;
}
export interface Families {
  server: string;
  /** Minutes to add to UTC: for all of them it is early in the afternoon, whatever time it is here. */
  tz: number;
  families: PretendFamily[];
}

/** The globe sleeps from eight in the evening. Noon leaves time for several outings. */
const NOON = 12;
const EVENING = 20;
export const noonFor = (now: number): number => (NOON - new Date(now).getUTCHours()) * 60;
export const minutesUntilEvening = (tz: number, now: number): number =>
  (EVENING * HOUR - ((((now + tz * MINUTE) % DAY) + DAY) % DAY)) / MINUTE;

export const networkOf = (number: number): string => `10.${(number >> 8) & 255}.${number & 255}.7`;

export function readFamilies(file: string, server: string): Families {
  const known = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Families) : null;
  if (known?.server === server) return known;
  throw new Error(`Nobody lives at ${server} yet. First: npm run load -- morning --server=${server}`);
}
export function writeFamilies(file: string, families: Families): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(families));
}

/** The same work as `solveWork` of the app, ten times as fast, and with a pause for everybody else in this program. */
export async function solve({ challenge, difficulty }: ChallengeResponse): Promise<WorkAnswer> {
  for (let i = 0; ; i++) {
    if (zeroBits(createHash('sha256').update(`${challenge}:${i}`).digest()) >= difficulty)
      return { challenge, answer: String(i) };
    if (i % 5_000 === 4_999) await new Promise((done) => setImmediate(done));
  }
}

const AVATAR: AvatarLook = {
  body: 'tall',
  skin: 's5',
  hair: 'curly',
  hairColor: 'black',
  aid: 'glasses',
  color: '#5c8ee6',
};

/** A few saves of two months for all of them: to play one takes half a second. */
export function longSaves(count: number, now: number, days = 60): PlayerState[] {
  const firstDay = new Date(now - days * DAY).toISOString().slice(0, 10);
  return Array.from({ length: count }, (_, i) => playFamily(content, HABITS[0], i + 1, days, { firstDay })[0]!.state);
}

/** A grown-up opens an account, with an address that nobody has. */
export async function signUp(where: Address): Promise<{ session: SessionInfo; email: string }> {
  const net = openNet(where, () => null);
  const deviceId = randomUUID();
  const email = `load-${randomBytes(8).toString('hex')}@example.com`;
  const work = await solve(await net.call('POST /v1/device/challenge', { body: { deviceId } }));
  const session = await net.call('POST /v1/auth/register', {
    body: {
      email,
      password: `load ${randomBytes(12).toString('hex')}`,
      nickname: 'Sunny Otter',
      avatar: AVATAR,
      locale: 'en',
      birthYear: 1985,
      acceptTerms: true,
      deviceId,
      work,
    },
  });
  return { session, email };
}

/** One request with a proof that everybody can make. Production refuses it, so production can never be loaded by mistake. */
export async function proveRehearsal(where: Address, session: SessionInfo): Promise<void> {
  const net = openNet({ ...where, fine: () => true }, () => session);
  // it brings nothing along, so a server that believes the proof says no to the rest and changes nothing
  const state = { schema: 1, guest: false, id: 'nobody' } as unknown as PlayerState;
  const code = await net.call('POST /v1/player/import', { body: { state } }).then(
    () => 'accepted',
    (error: unknown) => (error instanceof NetError ? error.code : String(error)),
  );
  if (!['accepted', 'importRefused', 'alreadyImported'].includes(code))
    throw new Error(
      `STOPPED. ${where.server} did not accept a proof of the development (${code}). Real families may live there. A rehearsal needs INTEGRITY_MODE=monitor or dev: infra/load.sh`,
    );
}

export interface MorningPlan {
  server: string;
  book: Book;
  families: number;
  /** Seconds between two families. */
  pace: number;
  /** Address of the mail catcher. Without it nobody follows the link: only for a server that does not wait for that. */
  mail?: string;
  say(text: string): void;
}

export async function morning({ server, book, families, pace, mail, say }: MorningPlan): Promise<Families> {
  const saves = longSaves(12, Date.now());
  const register = async (number: number): Promise<PretendFamily> => {
    const network = networkOf(number);
    const where: Address = { server, network, book, fine: (route) => route === 'POST /v1/player/import' };
    const { session: grownUp, email } = await signUp(where);
    const parent = openNet(where, () => grownUp);
    if (number === 0) await proveRehearsal(where, grownUp);
    if (mail) await parent.call('POST /v1/auth/verify-email', { body: { token: await tokenFromLetter(mail, email) } });

    const { playerId } = await parent.call('POST /v1/family/kids', {
      body: { nickname: 'Little Heron', ageBand: 'kid', avatar: AVATAR, consentVersion: CONSENT_VERSIONS[0] },
    });
    // the rehearsal has several outings on one day
    await parent.call('PUT /v1/family/players/:id/safety', { params: { id: playerId }, body: { dailyMinutes: 0 } });
    const { code } = await parent.call('POST /v1/family/players/:id/pair-code', { params: { id: playerId } });
    let child: SessionInfo | null = null;
    const phone = openNet(where, () => child);
    child = await phone.call('POST /v1/auth/pair', { body: { code, deviceId: randomUUID() } });
    if (number % 2 === 1)
      await phone.call('POST /v1/player/import', { body: { state: saves[(number >> 1) % saves.length]! } });
    book.finished += 2;
    return { number, network, grownUp, child };
  };

  // the first one alone: if this is not a rehearsal, one invented family is all that happens
  const all = [await register(0)];
  const others: Array<Promise<void>> = [];
  for (let number = 1; number < families; number++) {
    await sleep(pace * 1_000);
    others.push(
      register(number).then(
        (family) => void all.push(family),
        (error: unknown) => void book.lost.push(`family ${number} could not register: ${(error as Error).message}`),
      ),
    );
    if (number % 100 === 0) say(`${all.length} families have registered`);
  }
  await Promise.all(others);
  return { server, tz: noonFor(Date.now()), families: all.sort((a, b) => a.number - b.number) };
}

/** Follows the link out of the letter (https://mailpit.axllent.org/docs/api-v1/). The catcher forgets old letters, so this happens at once. */
async function tokenFromLetter(mail: string, to: string): Promise<string> {
  const ask = async <T>(path: string): Promise<T> =>
    (await fetch(`${mail}/api/v1/${path}`, { signal: AbortSignal.timeout(10_000) })).json() as Promise<T>;
  for (let i = 0; i < 100; i++) {
    const { messages } = await ask<{ messages?: Array<{ ID: string }> }>(
      `search?query=${encodeURIComponent(`to:${to}`)}`,
    );
    if (messages?.[0]) {
      const { Text } = await ask<{ Text: string }>(`message/${messages[0].ID}`);
      const token = /[?&#/](?:token=)?([A-Za-z0-9_-]{40,})/.exec(Text)?.[1];
      if (token) return token;
      throw new Error('there is no link in the letter');
    }
    await sleep(500);
  }
  throw new Error('no letter within 50 seconds');
}
