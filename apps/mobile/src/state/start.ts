/** Wakes the stores up in the right order and keeps them going: time, background, network, news from the server. */
import type { ServerMessage } from '@game/core';
import { languageOf } from '@game/i18n';
import { backstage, services } from '../services/index.ts';
import { SECURE } from '../services/shared/keys.ts';
import { watchForeground } from './foreground.ts';
import { engine, payments, useDevice, useGame, useSession, useWorld } from './index.ts';

const { game, device, session, world, party } = engine;

const INSTALLED = 'installed';
const TICK_MS = 30_000;
/** Whoever was away longer than this has probably given the phone to somebody else. */
const AWAY_MS = 60_000;
const LIVE_MS = 60 * 60_000;

const quietly = (job: Promise<unknown>): void => {
  job.catch((error: unknown) => {
    if (__DEV__) console.info('Later:', error);
  });
};

async function freshInstallation(): Promise<void> {
  if (await services.local.get(INSTALLED)) return;
  await Promise.all(Object.values(SECURE).map((key) => services.secure.remove(key)));
  await services.local.set(INSTALLED, true);
}

function hear(message: ServerMessage): void {
  party.hear(message);
  if (message.t !== 'notify') return;
  switch (message.topic) {
    case 'approval':
      return quietly(session.refreshApprovals());
    case 'live':
      return quietly(game.refreshLive());
    case 'family':
      return quietly(useSession.getState().refresh());
    case 'safety':
      quietly(useSession.getState().refresh());
      return game.sendSoon(0);
    default:
      // gift, trade, friend, state: the player may have changed
      game.sendSoon(0);
  }
}

let started: Promise<void> | null = null;

/** Safe to call again. Resolves as soon as the first screen can be chosen: useGame has left the phase 'loading'. */
export function startStores(): Promise<void> {
  started ??= start();
  return started;
}

async function start(): Promise<void> {
  await freshInstallation();
  await backstage.vault.load();
  await device.open();
  await session.open();
  await game.open(languageOf(useDevice.getState().locale));

  let lastLive = Number.NEGATIVE_INFINITY;
  let leftAt = 0;
  let inFront = true;

  const signedIn = (): boolean => useSession.getState().status === 'signedIn';
  function line(): void {
    if (inFront && signedIn()) services.realtime.connect();
    else services.realtime.close();
  }
  function news(): void {
    game.sendSoon(0);
    if (signedIn()) {
      quietly(useSession.getState().refresh());
      quietly(payments.settle());
    }
    if (useDevice.getState().region === 'missing') quietly(device.loadRegions());
    if (services.clock.now() - lastLive < LIVE_MS) return;
    lastLive = services.clock.now();
    quietly(game.refreshLive());
  }

  setInterval(() => {
    if (inFront) game.beat(true);
  }, TICK_MS);

  watchForeground((next) => {
    inFront = next;
    const now = services.clock.now();
    line();
    if (!next) {
      game.beat(true);
      leftAt = now;
      world.pause();
      quietly(game.settle());
      return;
    }
    // the time in the pocket is not playing time
    game.beat(false);
    if (now - leftAt > AWAY_MS) useDevice.getState().closeParentArea();
    world.resume();
    news();
  });

  services.net.onOnline((online) => {
    game.showSync();
    if (online) news();
  });
  services.realtime.listen(hear);
  services.store.onUnfinished(() => quietly(payments.settle()));
  backstage.onSignedOut(() => {
    session.expired();
    services.realtime.close();
  });
  useSession.subscribe((now, before) => {
    if (now.status !== before.status || now.problem !== before.problem) line();
  });
  device.onMap((globe, packs) => world.useMap(globe, packs));
  // a grown-up has made the globe of this player smaller or larger
  useGame.subscribe((now, before) => {
    if (now.player.safety.radiusM === before.player.safety.radiusM || !useWorld.getState().map) return;
    if (useDevice.getState().globe) quietly(device.loadRegions());
  });

  line();
  // drawing the map takes a moment; the first screen comes first
  setTimeout(() => {
    quietly(backstage.openAssets());
    if (useDevice.getState().globe) {
      quietly(
        device.loadRegions().catch((error: unknown) => {
          world.useMap(useDevice.getState().globe, []);
          throw error;
        }),
      );
    } else world.useMap(null, []);
    news();
  }, 50);
}
