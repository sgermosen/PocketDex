/** A whole server for one test file: the real app, a real database, a clock that can be moved, and pretend outsiders. */
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AvatarLook, CreateKidRequest, DevicePlatform, RegisterRequest } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import type { FastifyInstance } from 'fastify';
import type { Adapters, Mail } from '../../src/adapters.ts';
import { buildApp } from '../../src/app.ts';
import { createAtlasService } from '../../src/atlas/index.ts';
import type { ServerConfig } from '../../src/config.ts';
import { loadConfig } from '../../src/config.ts';
import type { Db } from '../../src/db/index.ts';
import { createIntegrityVerifier } from '../../src/integrity/index.ts';
import type { LinkPurpose } from '../../src/services/accounts.ts';
import { CONSENT_VERSIONS } from '../../src/services/consent-versions.ts';
import type { Services } from '../../src/services/index.ts';
import { createStoreVerifiers } from '../../src/store/index.ts';
import { testDb } from './db.ts';
import { Phone } from './phone.ts';
import { PretendStore } from './pretend-store.ts';

/** A Wednesday morning, far away from the end of a day, a month or a year. */
export const START = Date.UTC(2027, 2, 10, 9, 0);

export interface World {
  app: FastifyInstance;
  services: Services;
  config: ServerConfig;
  db: Db;
  clock: { now(): number; advance(ms: number): void; set(at: number): void };
  mails: Mail[];
  store: PretendStore;
  /** Every line of the log, as text. */
  log: string[];
  phone(platform?: DevicePlatform): Phone;
  /** A registered grown-up with an own family. */
  parent(more?: Partial<RegisterRequest & { familyCode: string }>, phone?: Phone): Promise<Phone>;
  /** A child of this family, playing on an own phone. */
  kid(parent: Phone, more?: Partial<CreateKidRequest>): Promise<Phone>;
  /** Waits for mails and other work behind the replies. */
  settled(): Promise<void>;
  /** The secret part of the newest link of this kind in the mails to somebody. */
  token(kind: LinkPurpose, to: string): string;
  close(): Promise<void>;
}

export interface WorldOptions {
  env?: Record<string, string>;
  adapters?: Partial<Adapters>;
  db?: Db;
}

export async function startWorld({ env = {}, adapters = {}, db }: WorldOptions = {}): Promise<World> {
  const config = loadConfig({
    APP_ENV: 'test',
    DATA_DIR: join(tmpdir(), 'game-server-test'),
    ASSETS_DIR: join(tmpdir(), 'game-server-test', 'no-assets'),
    ADMIN_DIR: join(tmpdir(), 'game-server-test', 'no-console'),
    LOG_LEVEL: 'debug',
    RATE_LIMIT_SCALE: '1000',
    ...env,
  });
  const database = db ?? (await testDb());
  let now = START;
  const clock = {
    now: () => now,
    advance: (ms: number) => void (now += ms),
    set: (at: number) => void (now = at),
  };
  const mails: Mail[] = [];
  const store = new PretendStore();
  const log: string[] = [];
  const app = await buildApp(config, {
    db: database,
    clock,
    logStream: { write: (line) => void log.push(line) },
    adapters: {
      integrity: createIntegrityVerifier(config, { now: clock.now }),
      stores: [...createStoreVerifiers(config), store],
      atlas: createAtlasService(config, { now: clock.now }),
      mailer: { send: async (mail) => void mails.push(mail) },
      ...adapters,
    },
  });
  await app.ready();
  const { services } = app;
  const phone = (platform?: DevicePlatform): Phone => new Phone(app, clock.now, platform);

  return {
    app,
    services,
    config,
    db: database,
    clock,
    mails,
    store,
    log,
    phone,
    async parent(more = {}, p = phone()) {
      p.email = more.email ?? `parent-${randomBytes(5).toString('hex')}@example.com`;
      p.password = more.password ?? `walk ${randomBytes(6).toString('hex')}`;
      p.session = await p.ok('POST /v1/auth/register', {
        body: {
          ...person(),
          ...more,
          email: p.email,
          password: p.password,
          work: await p.work(),
          deviceId: p.deviceId,
        },
      });
      return p;
    },
    async kid(parent, more = {}) {
      const { playerId } = await parent.ok('POST /v1/family/kids', { body: { ...child(), ...more } });
      const { code } = await parent.ok('POST /v1/family/players/:id/pair-code', { params: { id: playerId } });
      const p = phone();
      p.session = await p.ok('POST /v1/auth/pair', { body: { code, deviceId: p.deviceId } });
      return p;
    },
    async settled() {
      await services.background.idle();
      await services.outbox.idle();
    },
    token(kind, to) {
      const mail = mails.findLast((m) => m.to === to && m.text.includes(`/link/${kind}#`));
      const token = mail && new RegExp(`/link/${kind}#([A-Za-z0-9_-]{40,})`).exec(mail.text)?.[1];
      if (!token) throw new Error(`No mail with a ${kind} link for ${to}`);
      return token;
    },
    async close() {
      await app.close();
      await database.close();
    },
  };
}

export const AVATAR: AvatarLook = DEFAULT_AVATAR;

/** What a grown-up fills in. */
export const person = (): Omit<RegisterRequest, 'email' | 'password' | 'work'> => ({
  nickname: 'Sunny Otter',
  avatar: AVATAR,
  locale: 'en',
  birthYear: 1985,
  acceptTerms: true,
});

export const child = (): CreateKidRequest => ({
  nickname: 'Brave Marmot',
  ageBand: 'kid',
  avatar: AVATAR,
  consentVersion: CONSENT_VERSIONS[0],
});
