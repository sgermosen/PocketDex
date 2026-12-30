/**
 * A family to look at, with some afternoons of play behind it. It goes through the same services and rules as every
 * real family, on a clock that starts some days ago, so reports, numbers and the ledger look like real ones.
 */
import type { AvatarLook, CreateKidRequest } from '@game/core';
import { DAY, DEFAULT_AVATAR, HOUR, MINUTE } from '@game/core';
import { addDays, utcDay } from '../lib/clock.ts';
import { randomToken } from '../lib/crypto.ts';
import { newId } from '../lib/ids.ts';
import { CONSENT_VERSIONS } from '../services/consent-versions.ts';
import type { Services } from '../services/index.ts';
import type { CliCommand } from './command.ts';
import { UsageError, withServer } from './command.ts';
import { DemoPlayer } from './demo-player.ts';

/** Nobody can own an address of this domain. */
export const DEMO_EMAIL = 'demo@example.com';
const AFTERNOONS = 4;

const look = (more: Partial<AvatarLook>): AvatarLook => ({ ...DEFAULT_AVATAR, ...more });
const PARENT = { nickname: 'Sunny Otter', locale: 'en', avatar: look({ body: 'tall', hair: 'bun', color: '#3f8f8a' }) };
const KIDS: readonly CreateKidRequest[] = [
  {
    nickname: 'Brave Marmot',
    ageBand: 'kid',
    avatar: look({ body: 'medium', skin: 's4', hair: 'curly', hairColor: 'black', aid: 'glasses' }),
    consentVersion: CONSENT_VERSIONS[0],
  },
  {
    nickname: 'Cosy Badger',
    ageBand: 'little',
    avatar: look({ skin: 's4', hair: 'puffs', hairColor: 'black', color: '#e9b44c' }),
    consentVersion: CONSENT_VERSIONS[0],
  },
];
/** Metres per minute and skill, in the order parent, first child, second child. */
const TEMPER: ReadonlyArray<{ pace: number; skill: number }> = [
  { pace: 75, skill: 0.75 },
  { pace: 70, skill: 0.85 },
  { pace: 45, skill: 0.55 },
];

export interface DemoFamily {
  email: string;
  password: string;
  children: Array<{ nickname: string; pairCode: string }>;
}

/** `clock` belongs to the services. It ends at `until`, the real time. */
export async function seedDemo(
  services: Services,
  clock: { at: number },
  { until, tz }: { until: number; tz: number },
): Promise<DemoFamily> {
  const { base, accounts, families, farewell, passwords, sessions } = services;
  const today = utcDay(until + tz * MINUTE);
  const fourPm = (daysAgo: number): number => Date.parse(`${addDays(today, -daysAgo)}T16:00:00Z`) - tz * MINUTE;
  clock.at = fourPm(AFTERNOONS) - 2 * HOUR;

  const password = randomToken(12);
  const passwordHash = await passwords.hash(password);
  const { token } = await base.db.tx(async (t) => {
    const [old] = await t.query<{ family_id: string }>(
      'SELECT p.family_id FROM accounts a JOIN players p ON p.id = a.player_id WHERE a.email_hash = $1',
      [base.lookup.hash('email', DEMO_EMAIL)],
    );
    if (old) await farewell.eraseFamily(t, old.family_id);
    return accounts.open(
      t,
      PARENT,
      { email: DEMO_EMAIL, passwordHash, code: null, confirmed: true },
      { deviceId: newId(), platform: 'web', network: 'command line' },
    );
  });
  const parent = (await sessions.byToken(token))!;
  const kids = [];
  for (const kid of KIDS) kids.push(await families.addKid(parent, kid));

  const members = [parent, ...kids.map((k) => ({ ...parent, playerId: k.playerId, role: k.role }))];
  for (let daysAgo = AFTERNOONS; daysAgo > 0; daysAgo--) {
    for (const [i, member] of members.entries()) {
      clock.at = fourPm(daysAgo);
      // a phone that has not heard yet what the others did opens a jar that the server has opened for it already
      await services.background.idle();
      const { state, rev } = await services.players.load(member.playerId);
      const player = new DemoPlayer({
        state,
        content: services.live.content,
        now: clock.at,
        tz,
        parent: member.role === 'adult',
        ...TEMPER[i]!,
      });
      player.outing(18 + 2 * daysAgo);
      clock.at = player.now;
      const { results } = await services.sync.run(member, { rev, commands: player.queue });
      const refused = results.find((r) => !r.ok);
      if (refused) throw new Error(`The server refused a command of the demo family: ${refused.error}`);
    }
  }

  clock.at = until;
  const children = [];
  for (const { playerId, nickname } of kids)
    children.push({ nickname, pairCode: (await families.pairCode(parent, playerId)).code });
  await base.db.tx((t) => sessions.revokeAll(t, parent.playerId));
  return { email: DEMO_EMAIL, password, children };
}

export const seedDemoFamily: CliCommand = {
  name: 'seed-demo',
  about: 'Makes a family with some days of play behind it, and replaces the last one. Refused in production.',
  async run(_, { config: read, say, complain }) {
    const config = read();
    if (config.env === 'production') throw new UsageError('There are no demo families in production');
    const until = Date.now();
    const clock = { at: until - AFTERNOONS * DAY, now: () => clock.at };
    const tz = -new Date().getTimezoneOffset();
    const demo = await withServer(config, { clock, complain }, (services) => seedDemo(services, clock, { until, tz }));
    say(`The demo family is ready.
Grown-up: ${demo.email}, password ${demo.password}
${demo.children.map((c) => `Child:    ${c.nickname}, pairing code ${c.pairCode} (ten minutes)`).join('\n')}`);
    return 0;
  },
};
