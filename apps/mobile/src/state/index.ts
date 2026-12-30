/**
 * The stores of the app. Screens use the hooks with a selector, everything else uses getState():
 *
 *   const light = useGame((g) => g.player.light.current);
 *   useGame.getState().run({ type: 'outing.start', together: true });
 */
import { dayKey } from '@game/core';
import { languageOf } from '@game/i18n';
import { useStore } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import { HARNESS } from '../config.ts';
import { backstage, services } from '../services/index.ts';
import { speak, texts } from '../services/language.ts';
import { learnWords } from '../services/net/our-words.ts';
import { toBase64Url } from '../services/shared/base64.ts';
import { createDeviceStore } from './device.ts';
import { createGame } from './game/store.ts';
import { createParty } from './party/store.ts';
import { createPayments } from './payments.ts';
import { createRegions } from './regions.ts';
import { createSession } from './session/store.ts';
import { testing } from './testing.ts';
import { createWorld } from './world/store.ts';

export interface StoreHook<S> extends StoreApi<S> {
  (): S;
  <T>(selector: (state: S) => T): T;
}
function hook<S>(api: StoreApi<S>): StoreHook<S> {
  const use = <T>(selector: (state: S) => T = (state) => state as unknown as T): T => useStore(api, selector);
  return Object.assign(use, api) as StoreHook<S>;
}

const net = () => services.net;
const local = () => services.local;
const { vault, attestation } = backstage;

const game = createGame({
  local,
  net,
  now: () => services.clock.now(),
  tz: () => services.clock.tz(),
  notBefore: (time, atLeast) => backstage.notBefore(time, atLeast),
  aheadBy: () => backstage.aheadBy(),
  id: () => toBase64Url(backstage.random(12)),
  app: () => services.device,
  session: () => vault.current(),
  confirmed: () => vault.current()?.role === 'adult' && session.store.getState().emailVerified,
  // the pages say why nothing works any more, not only after the next start
  paused() {
    session.store
      .getState()
      .refresh()
      .catch(() => undefined);
  },
  stayedOutside: () => session.importRefused(),
  ...(HARNESS ? { testing: () => testing } : {}),
});
const regions = createRegions({
  local,
  net,
  secure: () => services.secure,
  today: () => dayKey({ now: services.clock.now(), tz: services.clock.tz() }),
});
/** The face that unlocks a phone may be the child's own: whoever plays as a child gets the question for grown-ups. */
const isKid = (): boolean =>
  vault.current()?.role === 'kid' || game.store.getState().player.profile.ageBand !== 'adult';
const device = createDeviceStore({
  services,
  game: game.store,
  regions,
  isKid,
  random: (n) => backstage.random(n),
  speak(locale) {
    speak(locale);
    game.speak(languageOf(locale));
  },
});
const session = createSession({
  net,
  local,
  deviceId: () => services.device.id(),
  vault,
  attestation,
  game,
  locale: () => device.store.getState().locale,
});
const world = createWorld({ services, game: game.store, device: device.store });
const party = createParty({
  realtime: () => services.realtime,
  clock: () => services.clock,
  playerId: () => vault.current()?.playerId ?? null,
});

game.store.subscribe((next, previous) => {
  if (next.content !== previous.content) learnWords(next.content);
});

/** The player and the rules. */
export const useGame = hook(game.store);
/** What belongs to this phone and never leaves it. */
export const useDevice = hook(device.store);
/** The family account. */
export const useSession = hook(session.store);
/** The player inside the globe. */
export const useWorld = hook(world.store);
/** Realtime with family and friends. */
export const useParty = hook(party.store);

/** Family store. Only behind the parent gate. */
export const payments = createPayments({
  net,
  local,
  now: () => services.clock.now(),
  store: () => services.store,
  game: () => game.store.getState(),
  write: (hundredths, currency) => texts().price(hundredths, currency),
  mayBuy: () => vault.current()?.role === 'adult',
  confirm: (reason) => device.confirm(reason),
});

/** For src/state/start.ts and src/debug only. */
export const engine = { game, device, session, world, party };
