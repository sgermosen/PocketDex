import { content } from '@game/content';
import type { Command, PlayerState, RouteBody, RouteId } from '@game/core';
import { execute, newPlayer, newProfile } from '@game/core';
import { encodeShare } from '@game/globe';
import { describe, expect, it } from 'vitest';
import { isOurWord, learnWords } from '../src/services/net/our-words.ts';
import { findPlace, refusePlaces } from '../src/services/net/privacy-gate.ts';
import { WEDNESDAY } from './support/time.ts';

/** A guest who has walked for an hour, with creatures, wells, quests and a trail in the save. */
function guest(): PlayerState {
  let state = newPlayer(content, { id: 'guest-1', now: WEDNESDAY, guest: true });
  let now = WEDNESDAY;
  const run = (cmd: Command): void => {
    now += 5_000;
    const result = execute(state, cmd, { now, tz: 120, content });
    if (result.ok) state = result.state;
  };
  run({ type: 'tick', activeMs: 0 });
  run({ type: 'starter.choose', speciesId: 'fortling' });
  run({ type: 'outing.start', together: true });
  run({ type: 'globe.place', flavour: 12 });
  for (let i = 0; i < 700; i++) run({ type: 'walk', meters: 6, ms: 5_000, mode: 'steps', ring: 1 });
  run({ type: 'well.open', at: { kind: 'map', slot: 12 } });
  for (const { id } of Object.values(state.personal))
    run({ type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' });
  for (const item of content.items)
    run({ type: 'sys.grant', grants: [{ type: 'item', id: item.id, qty: 1 }], reason: 'test' });
  for (const species of content.species)
    run({ type: 'sys.grant', grants: [{ type: 'creature', speciesId: species.id }], reason: 'test' });
  return state;
}

/** One body for every request of the app. A new route with a body does not compile without an example here. */
type AppRoute = Exclude<RouteId, `${string} /admin/${string}` | `${string} /v1/store/${string}`>;
type WithBody = { [R in AppRoute]: [RouteBody<R>] extends [undefined] ? never : R }[AppRoute];
const { avatar } = newProfile();
const visitor = {
  deviceId: '0a4d6b1e-5a2c-4a52-9d0f-6f3a1c2b7e88',
  work: { challenge: 'c'.repeat(40), answer: '1zz' },
};
const uuid = '6e1f2b1c-8c1d-4b7e-9f3a-2d4c5b6a7e81';
const BODIES: { [R in WithBody]: RouteBody<R> } = {
  'POST /v1/device/challenge': { deviceId: visitor.deviceId },
  'POST /v1/device/attest': {
    deviceId: visitor.deviceId,
    platform: 'ios',
    challenge: 'c',
    keyId: 'k',
    attestation: 'o2Zmb3Jt',
  },
  'POST /v1/auth/register': {
    ...visitor,
    email: 'long.street@example.com',
    password: 'a long password',
    nickname: 'Moss',
    avatar,
    locale: 'es-MX',
    birthYear: 1985,
    acceptTerms: true,
    familyCode: 'ABCD-EFGH',
  },
  'POST /v1/auth/login': { ...visitor, email: 'a@example.com', password: 'a long password' },
  'POST /v1/auth/pair': { deviceId: visitor.deviceId, code: 'ABCD-EFGH' },
  'POST /v1/auth/forgot': { email: 'a@example.com' },
  'POST /v1/auth/reset': { token: 't', password: 'a long password' },
  'POST /v1/auth/verify-email': { token: 't' },
  'POST /v1/auth/consent': { token: 't' },
  'POST /v1/auth/consent/renew': { token: 't', version: '2026-01' },
  'POST /v1/auth/consent/take-back': { token: 't' },
  'POST /v1/auth/leave-link': { email: 'a@example.com' },
  'POST /v1/auth/leave': { token: 't' },
  'PATCH /v1/family': { name: 'Our family' },
  'POST /v1/family/kids': { nickname: 'Moss', ageBand: 'kid', avatar, consentVersion: '2026-01' },
  'PATCH /v1/family/players/:id': { nickname: 'Brave Lantern', ageBand: 'tween', avatar },
  'DELETE /v1/family/players/:id': { password: 'a long password' },
  'POST /v1/family/invite': { password: 'a long password' },
  'PUT /v1/family/players/:id/safety': newPlayer(content, { id: 'x', now: 0 }).safety,
  'DELETE /v1/account': { password: 'a long password' },
  'POST /v1/player/sync': {
    rev: 3,
    commands: [
      { type: 'walk', meters: 12.3, ms: 5_000, mode: 'gps', ring: 2 },
      { type: 'globe.place', flavour: 12 },
      { type: 'purify.start', from: { kind: 'wild', slot: 3687, window: 998_964, ring: 0 }, mode: 'gps' },
      { type: 'well.open', at: { kind: 'map', slot: 1479 } },
      { type: 'safety.update', patch: { radiusM: 800, quietFrom: 1_200 } },
    ].map((cmd, i) => ({ id: `command-${i}`, at: WEDNESDAY, tz: 120, cmd: cmd as Command })),
  },
  'POST /v1/player/import': { state: guest() },
  'POST /v1/friends': { code: 'FERN-1234' },
  'POST /v1/gifts': { to: uuid, emote: 'hug', item: 'marshmallow' },
  'POST /v1/trades': { to: uuid, giveUid: 'c12', wants: 'fortling' },
  'POST /v1/trades/:id/answer': { giveUid: 'c12' },
  'POST /v1/trades/:id/confirm': { getUid: 'c7' },
  'POST /v1/approvals/:id': { approve: true },
  'POST /v1/shop/orders': { offerId: 'keeper-pass-30', forPlayerId: uuid, provider: 'google' },
  'POST /v1/shop/orders/:id/confirm': {
    receipt: { provider: 'google', productId: 'keeper_pass_30', purchaseToken: 'abc.def' },
  },
};

describe('the privacy gate', () => {
  it.each([
    [{ lat: 1 }],
    [{ Longitude: 1 }],
    [{ homeLat: 1 }],
    [{ last_position: {} }],
    [{ pos: { x: 1, y: 2 } }],
    [{ gps: [1, 2, 3] }],
    [{ streetName: 'x' }],
    [{ globe: {} }],
    [{ salt: 'x' }],
    [{ note: { deep: [{ deeper: { coords: [] } }] } }],
    [{ commands: [{ cmd: { type: 'walk', meters: 3, at: { lng: 1 } } }] }],
    [{ list: [48.137_43, 11.575_49] }],
    [{ text: 'meet me at 48.13743, 11.57549' }],
    [{ text: 'geo:48.1,11.5' }],
    [{ '48.13743,11.57549': true }],
  ])('refuses %j', (body) => {
    expect(findPlace(body)).not.toBeNull();
    expect(() => refusePlaces(body)).toThrow(/never leave the phone/);
  });

  it('refuses the text of the globe sticker', () => {
    const share = encodeShare({
      center: { lat: 48.137_43, lng: 11.575_49 },
      radiusM: 800,
      salt: 'c2FsdHNhbHRzYWx0c2FsdA',
    });
    expect(findPlace({ code: share })).toBe('body.code');
  });

  it('names the field but never its content', () => {
    try {
      refusePlaces({ a: { homeLatitude: 48.137_43 } });
      expect.unreachable();
    } catch (error) {
      expect(error).toMatchObject({ code: 'privacy' });
      expect((error as Error).message).toContain('body.a.homeLatitude');
      expect((error as Error).message).not.toContain('48');
    }
    expect(findPlace({ seen: { '48.13743,11.57549': 1 } })).toBe('body.seen.*');
  });

  it('is not fooled by an endless structure', () => {
    const loop: Record<string, unknown> = {};
    loop.again = loop;
    expect(findPlace(loop)).not.toBeNull();
  });

  it.each(Object.entries(BODIES))('lets %s pass', (_, body) => {
    expect(findPlace(JSON.parse(JSON.stringify(body)), isOurWord)).toBeNull();
  });

  it('lets creatures pass whose made-up id happens to spell a place', () => {
    const creatures = { '75-148po6s': { level: 1 }, '3-4lat9z': { level: 2 } };
    expect(findPlace({ state: { creatures } }, isOurWord)).toBeNull();
    expect(findPlace({ state: { somethingElse: creatures } }, isOurWord)).not.toBeNull();
    expect(findPlace({ state: { creatures: { '75-148po6s': { lat: 1 } } } }, isOurWord)).toBe(
      'body.state.creatures.75-148po6s.lat',
    );
  });

  it('lets harmless words and numbers pass', () => {
    expect(
      findPlace({
        slot: 12,
        along: 1,
        platform: 'ios',
        relations: [0.5, 0.25],
        sizes: [1.2, 0.8],
        colour: '#aabbcc',
        latest: 3,
        longest: 4,
        'long-light': 1,
      }),
    ).toBeNull();
  });

  it('lets our own names pass, also those of a festival that has just arrived', () => {
    const save = { album: { 'street-musician': { found: 1 } }, flags: { 'bought:city-lights': 1 } };
    expect(findPlace(save, isOurWord)).not.toBeNull();
    const [species] = content.species;
    learnWords({
      ...content,
      speciesById: new Map([...content.speciesById, ['street-musician', species!]]),
      allOffersById: new Map([...content.allOffersById, ['city-lights', content.offers[0]!]]),
    });
    expect(findPlace(save, isOurWord)).toBeNull();
    expect(findPlace({ album: { 'street-musician': { lat: 1 } } }, isOurWord)).toBe('body.album.street-musician.lat');
    learnWords(content);
  });
});
