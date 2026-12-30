/** Wakes the stores up in the right order and keeps them going: time, background, network, news from the server. */
import type { ServerMessage } from '@game/core';
import { languageOf } from '@game/i18n';
import { backstage, services } from '../services/index.ts';
import { watchForeground } from './foreground.ts';
import { emptyVaultOfFreshInstallation } from './fresh-installation.ts';
import { hearNotice } from './hear.ts';
import { engine, payments, useDevice, useGame, useSession, useWorld } from './index.ts';
import { createPackKeeper, packsFor } from './packs.ts';
import { createReminders } from './reminder.ts';

const { game, device, session, world, party } = engine;

const TICK_MS = 30_000;
/** Whoever was away longer than this has probably given the phone to somebody else. */
const AWAY_MS = 60_000;
const LIVE_MS = 60 * 60_000;

const quietly = (job: Promise<unknown>): void => {
  job.catch((error: unknown) => {
    if (__DEV__) console.info('Later:', error);
  });
};

function hear(message: ServerMessage): void {
  party.hear(message);
  quietly(
    hearNotice(message, {
      sync: () => game.sendSoon(0),
      ask: () => game.ask(),
      refresh: () => useSession.getState().refresh(),
      refreshApprovals: session.refreshApprovals,
      refreshLive: game.refreshLive,
    }),
  );
}

let started: Promise<void> | null = null;

/** Safe to call again. Resolves as soon as the first screen can be chosen: useGame has left the phase 'loading'. */
export function startStores(): Promise<void> {
  started ??= start();
  return started;
}

async function start(): Promise<void> {
  await emptyVaultOfFreshInstallation(services.local, services.secure);
  await backstage.vault.load();
  await device.open();
  await session.open();
  await game.open(languageOf(useDevice.getState().locale));

  let lastLive = Number.NEGATIVE_INFINITY;
  let leftAt = 0;
  let inFront = true;

  let shelfIsKnown = false;
  const figures = createPackKeeper({
    wanted() {
      // before that, everything on the phone would count as missing
      if (!shelfIsKnown) return [];
      const { player, content } = useGame.getState();
      return packsFor(player, content, { now: services.clock.now(), tz: services.clock.tz() });
    },
    ensure: (id) => services.assets.ensure(id),
    now: () => services.clock.now(),
  });

  const reminders = createReminders({ services, device: useDevice, game: useGame });

  const signedIn = (): boolean => useSession.getState().status === 'signedIn';
  /** Nobody is at the other end for a session that has expired or an account that is paused. */
  const heard = (): boolean => {
    const { problem } = useSession.getState();
    return signedIn() && problem !== 'expired' && problem !== 'suspended';
  };
  function line(): void {
    if (inFront && heard()) services.realtime.connect();
    else services.realtime.close();
  }
  function news(): void {
    game.ask();
    quietly(figures.look());
    quietly(reminders.plan());
    if (signedIn()) {
      quietly(useSession.getState().refresh());
      quietly(payments.settle());
    }
    if (useDevice.getState().region === 'missing') quietly(device.loadRegions());
    else quietly(device.renewRegions());
    if (services.clock.now() - lastLive < LIVE_MS) return;
    lastLive = services.clock.now();
    quietly(game.refreshLive());
  }

  setInterval(() => {
    if (!inFront) return;
    game.beat(true);
    // a new friend, a new day, a globe that wakes up soon, or an attempt that broke off
    quietly(figures.look());
  }, TICK_MS);

  watchForeground((next) => {
    inFront = next;
    const now = services.clock.now();
    line();
    if (!next) {
      game.beat(true);
      // on Android the sheet of the store counts as leaving, and whoever looks for a card needs more than a minute. The door has its own clock
      leftAt = payments.paying() ? Number.POSITIVE_INFINITY : now;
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
  device.onMap(world.drawMap);
  // a grown-up has made the globe of this player smaller or larger
  useGame.subscribe((now, before) => {
    if (now.player.safety.radiusM === before.player.safety.radiusM || !useWorld.getState().map) return;
    if (useDevice.getState().globe) quietly(device.loadRegions());
  });

  // what our server has taken out of the map during the walk
  useGame.subscribe((now, before) => {
    if (before.player.outing && !now.player.outing) quietly(device.renewRegions());
  });

  reminders.watch(() => quietly(reminders.plan()));

  line();
  // drawing the map takes a moment; the first screen comes first
  setTimeout(() => {
    quietly(
      backstage.openAssets().finally(() => {
        shelfIsKnown = true;
        return figures.look();
      }),
    );
    if (useDevice.getState().globe) {
      quietly(
        device
          .loadRegions()
          .catch(async (error: unknown) => {
            // the network said no before the meadow was there
            if (!useWorld.getState().map) await world.drawMap(useDevice.getState().globe, []);
            throw error;
          })
          // the map of the phone first, the question afterwards
          .then(() => device.renewRegions()),
      );
    } else quietly(world.drawMap(null, []));
    news();
  }, 50);
}
