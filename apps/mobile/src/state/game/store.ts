/**
 * The player on this phone. Commands run here at once and offline; for families they also wait in a queue for the
 * server, whose answer counts. Pure logic: storage, network and clock come from outside, so tests run the real thing.
 */
import { contentWith } from '@game/content';
import type { Command, GameContent, GameEvent, LiveConfig, MemberRole, PlayerResponse, PlayerState, Result, SyncResponse } from '@game/core';
import { BALANCE, DEFAULT_LIVE, execute, isSystemCommand, migrate, newPlayer } from '@game/core';
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import { NetError } from '../../contracts/services.ts';
import type { LocalStorage, NetService } from '../../contracts/services.ts';
import type { GameStore } from '../../contracts/state.ts';
import { createListeners } from '../../services/shared/listeners.ts';
import type { Timers } from '../../services/shared/timing.ts';
import { backoff, realTimers } from '../../services/shared/timing.ts';
import { CommandQueue } from './queue.ts';
import { samePlayer } from './same.ts';
import type { SavedGame } from './saved.ts';
import { GAME_KEY, GUEST, readSaved } from './saved.ts';
import { createSoon } from './soon.ts';

export interface GameDeps {
  local(): LocalStorage;
  net(): NetService;
  now(): number;
  tz(): number;
  /** A new id for a command or a guest. */
  id(): string;
  session(): { playerId: string; role: MemberRole } | null;
  timers?: Timers;
  /** Automated tests may use system commands and forget about quiet hours, as long as nobody is signed in. */
  testing?(): { sandbox: boolean } | null;
}

/** What the other stores use. Screens only see GameStore. */
export interface Game {
  store: StoreApi<GameStore>;
  /** Reads the phone. Afterwards the phase is 'new' or 'playing'. */
  open(language: string): Promise<void>;
  /** Texts of creatures and quests in another language. */
  speak(language: string): void;
  /**
   * Somebody signs in on this phone. import = the guest's progress moves into the account, as far as the server
   * accepts it. load = the account has its own. keep() stores the session in between, so that a crash loses nothing.
   * refused = the server does not believe the guest's progress. Rejects without network; the player arrives later.
   */
  join(playerId: string, how: 'import' | 'load', keep: () => Promise<void>): Promise<{ refused: boolean }>;
  /** Tells the rules how late it is. playing = the time since the last call was spent in front of the screen. */
  beat(playing: boolean): void;
  refreshLive(): Promise<void>;
  /** The network is back, the line said that something is new, or the app comes back. */
  sendSoon(ms: number): void;
  /** The app goes to the background: save and send everything. */
  settle(): Promise<void>;
  /** Tells the screens again whether everything is with the server. */
  showSync(): void;
}

const SOON = { save: 1_000, saveWalk: 15_000, send: 2_000, sendWalk: 60_000 };
const RETRY = { first: 5_000, max: 5 * 60_000 };
/** The server cannot read the request, so sending the same again never helps. */
const UNREADABLE = new Set(['invalid', 'privacy', 'tooLarge']);
/** The account keeps its own progress, or this save cannot be from the real game. */
const NO_IMPORT = new Set(['alreadyImported', 'importRefused', 'tooLarge']);

const refused = (error: Extract<Result, { ok: false }>['error'], message: string): Result => ({ ok: false, error, message });

function playerIn(reply: unknown): PlayerResponse | null {
  const isPlayer = (v: unknown): v is PlayerResponse => typeof v === 'object' && v !== null && 'state' in v && 'rev' in v && 'live' in v;
  if (isPlayer(reply)) return reply;
  const inner = (reply as { player?: unknown } | null | undefined)?.player;
  return isPlayer(inner) ? inner : null;
}

export function createGame(deps: GameDeps): Game {
  const events = createListeners<[GameEvent[], PlayerState]>();
  let language = 'en';
  let owner = GUEST;
  let rev = 0;
  let joining: SavedGame['joining'];
  let queue = new CommandQueue();
  /** Progress of somebody who is not signed in on this phone any more, for example after a backup was restored. */
  let shelf: SavedGame | null = null;
  /** Grows whenever another player begins. Answers for the previous one are ignored. */
  let epoch = 0;
  let failures = 0;
  let refusedImport = false;
  let lastBeat = deps.now();
  let lane: Promise<unknown> = Promise.resolve();

  const shipped = contentWith(DEFAULT_LIVE, language);
  const nobody = newPlayer(shipped, { id: 'nobody', now: 0, guest: true });
  const isAdult = (): boolean => deps.session()?.role === 'adult';

  const saver = createSoon(write, (error) => {
    console.error('The game could not be saved', error);
    return 10_000;
  }, deps.timers, deps.now);
  const sender = createSoon(() => exclusive(() => talk()), (error) => {
    showSync();
    if (!(error instanceof NetError)) {
      console.error('The game could not be sent', error);
      return RETRY.max;
    }
    // nothing changes by itself: somebody has to sign in again
    if (error.status === 401 || error.code === 'suspended') return null;
    return Math.max(backoff(failures++, RETRY.first, RETRY.max), (error.retryAfter ?? 0) * 1000);
  }, deps.timers, deps.now);

  /** One conversation with the server at a time: two answers about the same player must never overtake each other. */
  function exclusive<T>(job: () => Promise<T>): Promise<T> {
    const next = lane.then(job);
    lane = next.catch(() => undefined);
    return next;
  }

  async function write(): Promise<void> {
    const { phase, player, content } = store.getState();
    if (phase !== 'playing') return;
    const saved: SavedGame = { v: 1, owner, state: player, rev, queue: queue.plain(), live: content.live, ...(joining ? { joining } : {}) };
    await deps.local().set(GAME_KEY, saved);
  }

  function syncState(): GameStore['sync'] {
    if (!deps.session()) return 'guest';
    if (!deps.net().online()) return 'offline';
    return queue.length || joining ? 'waiting' : 'synced';
  }
  function showSync(): void {
    const sync = syncState();
    if (sync !== store.getState().sync) store.setState({ sync });
  }

  // ---------------------------------------------------------------- the rules, here and now

  function run(cmd: Command, { parent = false }: { parent?: boolean } = {}): Result {
    const { phase, player, content } = store.getState();
    if (phase !== 'playing') return refused('notReady', 'Nobody is playing yet');
    const session = deps.session();
    const testing = session ? null : (deps.testing?.() ?? null);
    if (isSystemCommand(cmd) && !testing) return refused('forbidden', 'Only the server may do that');
    if (session && cmd.type === 'safety.update' && (cmd.patch.purchases ?? cmd.patch.monthlyCapCents) !== undefined) {
      return refused('forbidden', 'Purchases belong to the whole family: PUT /v1/family/players/:id/safety');
    }
    const now = deps.now();
    const tz = deps.tz();
    // the server believes the session, not a tap on this phone
    const allowed = parent && session?.role !== 'kid';
    const result = execute(player, cmd, { now, tz, content, parent: allowed, ...(testing?.sandbox ? { sandbox: true } : {}) });
    if (!result.ok) return result;
    if (cmd.type === 'tick' && !result.events.length && samePlayer(player, result.state)) return { ok: true, state: player, events: [] };

    const quiet = cmd.type === 'walk' || cmd.type === 'tick';
    let next = result.state;
    if (owner !== GUEST) {
      next = queue.add({ id: deps.id(), at: now, tz, cmd }, player, next, content);
      sender.within(quiet ? SOON.sendWalk : SOON.send);
    }
    store.setState({ player: next, sync: syncState() });
    saver.within(quiet ? SOON.saveWalk : SOON.save);
    if (result.events.length) events.emit(result.events, next);
    return { ok: true, state: next, events: result.events };
  }

  function begin(player: PlayerState): void {
    store.setState({ phase: 'playing', player, sync: syncState() });
    run({ type: 'tick', activeMs: 0 });
  }

  // ---------------------------------------------------------------- the server

  function useLive(live: LiveConfig): GameContent {
    const { content } = store.getState();
    if (live.version === content.live.version) return content;
    const next = contentWith(live, language);
    store.setState({ content: next });
    saver.within(SOON.save);
    return next;
  }
  async function refreshLive(): Promise<void> {
    const { live } = await deps.net().call('GET /v1/live');
    useLive(live);
  }

  /** The server has sent the whole player. Commands that it does not know yet run again on top. */
  function take(reply: PlayerResponse): void {
    const playerId = deps.session()?.playerId;
    // an order for another member of the family answers with that member
    if (!playerId || reply.state.id !== playerId) return;
    if (owner !== playerId) queue.clear();
    const content = useLive(reply.live);
    const arrived = owner !== playerId;
    owner = playerId;
    rev = reply.rev;
    joining = undefined;
    shelf = null;
    store.setState({ phase: 'playing', player: queue.replay(reply.state, content, isAdult()) });
    // it may be a new day since this player was seen last
    if (arrived) run({ type: 'tick', activeMs: 0 });
    showSync();
    saver.within(0);
  }

  async function arrive(): Promise<void> {
    const mine = epoch;
    const net = deps.net();
    let reply: PlayerResponse;
    if (joining === 'import' && owner === GUEST && store.getState().phase === 'playing') {
      reply = await net.call('POST /v1/player/import', { body: { state: store.getState().player } }).catch((error: unknown) => {
        if (!(error instanceof NetError && NO_IMPORT.has(error.code))) throw error;
        refusedImport = error.code !== 'alreadyImported';
        return net.call('GET /v1/player');
      });
    } else reply = await net.call('GET /v1/player');
    if (mine === epoch) take(reply);
  }

  /** Sends what is waiting and takes over what the server says. Also useful with an empty queue: is there anything new? */
  async function talk(): Promise<void> {
    const session = deps.session();
    if (!session) return;
    if (owner !== session.playerId) {
      await arrive();
      failures = 0;
      return;
    }
    let size: number = BALANCE.trust.batch;
    let again: boolean;
    do {
      again = false;
      const mine = epoch;
      const batch = queue.take(size);
      let reply: SyncResponse;
      try {
        reply = await deps.net().call('POST /v1/player/sync', { body: { rev, commands: batch } });
      } catch (error) {
        if (!batch.length || !(error instanceof NetError && UNREADABLE.has(error.code))) throw error;
        // one command spoils the whole letter: look for it in smaller letters and leave it out
        if (batch.length > 1) size = Math.ceil(batch.length / 2);
        else {
          console.error('A command could not be sent', batch[0]!.cmd.type, error.code);
          queue.settle([batch[0]!.id]);
          // revision 0 never fits, so the server answers with its own version
          rev = 0;
          again = true;
        }
        continue;
      }
      if (mine !== epoch) return;
      settle(batch.map((c) => c.id), reply);
      if (reply.liveVersion !== store.getState().content.live.version) await refreshLive();
    } while (queue.length > 0 || again);
    failures = 0;
    showSync();
  }

  function settle(ids: string[], reply: SyncResponse): void {
    queue.settle(ids);
    rev = reply.rev;
    if (reply.state) store.setState(({ content }) => ({ player: queue.replay(reply.state!, content, isAdult()) }));
    saver.within(SOON.save);
  }

  const store = createStore<GameStore>()(() => ({
    phase: 'loading',
    content: shipped,
    player: nobody,
    sync: 'guest',
    run,
    onEvents: (listener) => events.add(listener),
    startGuest(profile) {
      epoch++;
      queue.clear();
      owner = GUEST;
      rev = 0;
      joining = undefined;
      shelf = null;
      const { content } = store.getState();
      begin(newPlayer(content, { id: deps.id(), now: deps.now(), guest: true, profile: { locale: language, ...profile } }));
      saver.within(0);
    },
    async syncNow() {
      sender.within(0);
      await sender.flush();
    },
    onServer: (call) =>
      exclusive(async () => {
        // the server has to know what was found a moment ago before somebody gives it away
        if (queue.length || owner !== deps.session()?.playerId) await talk();
        const reply = await call();
        const player = playerIn(reply);
        if (player) take(player);
        else await talk().catch(() => sender.within(RETRY.first));
        return reply;
      }),
    async forget() {
      epoch++;
      queue.clear();
      owner = GUEST;
      rev = 0;
      joining = undefined;
      shelf = null;
      store.setState({ phase: 'new', player: nobody, sync: 'guest' });
      void sender.drop();
      await saver.drop();
      await deps.local().remove(GAME_KEY);
    },
  }));

  return {
    store,
    async open(wanted) {
      language = wanted;
      const saved = readSaved(await deps.local().get<unknown>(GAME_KEY));
      const content = contentWith(saved?.live ?? DEFAULT_LIVE, language);
      store.setState({ content });
      const session = deps.session();
      if (saved && (saved.owner === GUEST || saved.owner === session?.playerId)) restore(saved, content);
      else {
        shelf = saved;
        store.setState({ phase: 'new', sync: syncState() });
      }
      // signed in, but the player has not arrived yet. The server refuses an import that would replace anything
      if (session && owner !== session.playerId) joining = saved?.joining ?? (saved?.owner === GUEST ? 'import' : 'load');
      if (session) sender.within(0);
    },
    speak(wanted) {
      if (wanted === language) return;
      language = wanted;
      store.setState(({ content }) => ({ content: contentWith(content.live, language) }));
    },
    async join(playerId, how, keep) {
      // the same person has signed in again: what is waiting here still counts
      if (shelf?.owner === playerId) restore(shelf, store.getState().content);
      if (owner !== playerId) {
        epoch++;
        joining = owner === GUEST ? how : 'load';
        await write();
      }
      await keep();
      failures = 0;
      refusedImport = false;
      showSync();
      await exclusive(() => talk()).catch((error: unknown) => {
        sender.within(RETRY.first);
        throw error;
      });
      return { refused: refusedImport };
    },
    beat(playing) {
      const now = deps.now();
      const activeMs = playing ? Math.max(0, now - lastBeat) : 0;
      lastBeat = now;
      if (store.getState().phase === 'playing') run({ type: 'tick', activeMs });
    },
    refreshLive,
    sendSoon(ms) {
      if (deps.session()) sender.within(ms);
    },
    async settle() {
      saver.within(0);
      if (queue.length || joining) sender.within(0);
      await Promise.all([saver.flush(), sender.flush()]);
    },
    showSync,
  };

  function restore(saved: SavedGame, content: GameContent): void {
    epoch++;
    ({ owner, rev, joining } = saved);
    queue = new CommandQueue(saved.queue);
    shelf = null;
    begin(migrate(saved.state, content));
  }
}
