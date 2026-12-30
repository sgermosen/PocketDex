/**
 * The player on this phone. Commands run here at once and offline; for families they also wait in a queue for the
 * server, whose answer counts. Pure logic: storage, network and clock come from outside, so tests run the real thing.
 */
import { contentWith } from '@game/content';
import type {
  Command,
  GameContent,
  GameEvent,
  LiveConfig,
  PlayerResponse,
  PlayerState,
  Result,
  SyncResponse,
} from '@game/core';
import {
  BALANCE,
  DEFAULT_LIVE,
  execute,
  HOUR,
  isSystemCommand,
  leaveAccount,
  migrate,
  newPlayer,
  withClockPutBack,
  withoutStrangers,
} from '@game/core';
import { createStore } from 'zustand/vanilla';
import { NetError } from '../../contracts/services.ts';
import type { GameStore } from '../../contracts/state.ts';
import { createListeners } from '../../services/shared/listeners.ts';
import { backoff } from '../../services/shared/timing.ts';
import { foreign, isTooOld } from './age.ts';
import { CommandQueue } from './queue.ts';
import { hasAll, NO_IMPORT, playerIn, UNREADABLE } from './replies.ts';
import { samePlayer } from './same.ts';
import type { SavedGame } from './saved.ts';
import { GAME_KEY, GUEST, LEFT_KEY, readSaved } from './saved.ts';
import { createSoon } from './soon.ts';
import type { Game, GameDeps } from './types.ts';

// Only metres wait two minutes. Whoever leaves the app has them kept at once, and a crash costs two minutes of a walk at most
const SOON = { save: 1_000, saveWalk: 2 * 60_000, send: 2_000, sendWalk: 60_000 };
const RETRY = { first: 5_000, max: 5 * 60_000 };
/** The step counter of a phone needs some seconds to tell what has happened in the pocket. */
const WAKING_MS = 12_000;
/** Somebody looks at the clock every thirty seconds at least while the app is in front (beat). Less than this the server does not mind. */
const A_JUMP = 55_000;
const refused = (error: Extract<Result, { ok: false }>['error'], message: string): Result => ({
  ok: false,
  error,
  message,
});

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
  /** The server has answered since the app came to the front and since the last failure: this phone knows the time. */
  let greeted = false;
  /** The server needs a newer app than this one. Nothing is sent by itself any more, and everything waits here. */
  let refusesUs = false;
  /** The clock was ahead when something was played that the server does not know yet. */
  let movedBack = false;
  let lastBeat = deps.now();
  let lastLook = lastBeat;
  let wakingUntil = 0;
  let lane: Promise<unknown> = Promise.resolve();

  const shipped = contentWith(DEFAULT_LIVE, language);
  const nobody = newPlayer(shipped, { id: 'nobody', now: 0, guest: true });
  const who = () => ({ parent: deps.session()?.role === 'adult', confirmed: deps.confirmed() });

  const saver = createSoon(
    write,
    (error) => {
      console.error('The game could not be saved', error);
      return 10_000;
    },
    deps.timers,
    deps.now,
  );
  const sender = createSoon(
    () => exclusive(() => talk()),
    (error) => {
      greeted = false;
      showSync();
      if (!(error instanceof NetError)) {
        console.error('The game could not be sent', error);
        return RETRY.max;
      }
      if (error.code === 'suspended') deps.paused?.();
      // nothing changes by itself: somebody has to sign in again, or to bring a newer app
      if (error.status === 401 || error.code === 'suspended' || error.code === 'outdated') return null;
      return Math.max(backoff(failures++, RETRY.first, RETRY.max), (error.retryAfter ?? 0) * 1000);
    },
    deps.timers,
    deps.now,
  );

  function send(ms: number): void {
    // whoever only ever hears a no would pay for it with the battery
    if (!refusesUs) sender.within(ms);
  }

  /** One conversation with the server at a time: two answers about the same player must never overtake each other. */
  function exclusive<T>(job: () => Promise<T>): Promise<T> {
    const next = lane.then(job);
    lane = next.catch(() => undefined);
    return next;
  }

  function everything(): SavedGame {
    const { player, content } = store.getState();
    const { live } = content;
    const { version: app } = deps.app();
    return { v: 1, owner, state: player, rev, queue: queue.plain(), after: queue.after, live, app };
  }
  async function write(): Promise<void> {
    if (store.getState().phase !== 'playing') return;
    const saved: SavedGame = { ...everything(), ...(joining ? { joining } : {}) };
    await deps.local().set(GAME_KEY, saved);
  }

  function syncState(): GameStore['sync'] {
    if (!deps.session()) return 'guest';
    if (refusesUs || isTooOld(deps.app(), store.getState().content.live)) return 'outdated';
    if (!deps.net().online()) return 'offline';
    return queue.length || joining ? 'waiting' : 'synced';
  }
  function showSync(): void {
    const sync = syncState();
    if (sync !== store.getState().sync) store.setState({ sync });
  }

  // ---------------------------------------------------------------- the rules, here and now

  /** The answer of the rules at this moment. Nothing is kept yet. */
  function judge(cmd: Command, now: number, tz: number, parent: boolean): Result {
    const { phase, player, content } = store.getState();
    if (phase !== 'playing') return refused('notReady', 'Nobody is playing yet');
    const session = deps.session();
    const testing = session ? null : (deps.testing?.() ?? null);
    if (isSystemCommand(cmd) && !testing) return refused('forbidden', 'Only the server may do that');
    if (session && cmd.type === 'safety.update' && (cmd.patch.purchases ?? cmd.patch.monthlyCapCents) !== undefined) {
      return refused('forbidden', 'Purchases belong to the whole family: PUT /v1/family/players/:id/safety');
    }
    // the server believes the session, not a tap on this phone
    const allowed = parent && session?.role !== 'kid';
    return execute(player, cmd, {
      now,
      tz,
      content,
      parent: allowed,
      confirmed: allowed && (deps.confirmed() || !!testing),
      ...(testing?.sandbox ? { sandbox: true } : {}),
    });
  }

  /**
   * What time is it? A clock that jumps while the game is in front, as beside the settings of a tablet, may be wrong now: the server is
   * greeted once more before it hears of anything, because it refuses whatever comes from the future, once and for all.
   */
  function look(): number {
    const now = deps.now();
    if (Math.abs(now - lastLook) >= A_JUMP) greeted = false;
    lastLook = now;
    return now;
  }

  function run(cmd: Command, { parent = false }: { parent?: boolean } = {}): Result {
    const { player, content } = store.getState();
    const now = look();
    const tz = deps.tz();
    // the walk of before moves back first, as long as the clock knows by how much
    if (deps.aheadBy?.().ms) putRight(now);
    const result = judge(cmd, now, tz, parent);
    if (!result.ok) return result;
    if (cmd.type === 'tick' && !result.events.length && samePlayer(player, result.state))
      return { ok: true, state: player, events: [] };

    const quiet = cmd.type === 'walk' || cmd.type === 'tick';
    let next = result.state;
    if (owner !== GUEST) {
      next = queue.add({ id: deps.id(), at: now, tz, cmd }, player, next, content);
      send(quiet ? SOON.sendWalk : SOON.send);
    }
    keepTime(next);
    store.setState({ player: next, sync: syncState() });
    saver.within(quiet ? SOON.saveWalk : SOON.save);
    if (result.events.length) events.emit(result.events, next);
    return { ok: true, state: next, events: result.events };
  }

  /**
   * What a phone with a wrong clock has calculated differs a little: revision 0 never fits, so the server answers with its own version.
   */
  function putRight(now: number): void {
    const believed = queue.last?.at ?? now;
    if (!queue.noLaterThan(now, deps.aheadBy?.())) return;
    rev = 0;
    movedBack = true;
    const { at } = queue.last!;
    const player = withClockPutBack(store.getState().player, believed - at, at, queue.claims);
    store.setState({ player });
    keepTime(player);
    saver.within(0);
  }

  /** The server never lets the time of a player go back. A guest plays by the clock of the phone, whatever happens to it. */
  function keepTime(player: PlayerState): void {
    if (owner === GUEST) deps.notBefore?.(0);
    else deps.notBefore?.(queue.last?.at ?? player.updatedAt, queue.length ? queue.soonest : player.updatedAt);
  }

  function begin(player: PlayerState): void {
    keepTime(player);
    store.setState({ phase: 'playing', player, sync: syncState() });
    run({ type: 'tick', activeMs: 0 });
  }

  // ---------------------------------------------------------------- the server

  function takeLive(live: LiveConfig): GameContent {
    const { content } = store.getState();
    if (live.version === content.live.version) return content;
    const next = contentWith(live, language);
    store.setState({ content: next });
    saver.within(SOON.save);
    return next;
  }
  async function refreshLive(): Promise<void> {
    const { live } = await deps.net().call('GET /v1/live');
    takeLive(live);
    showSync();
  }

  /** The player as this app can show it. Rejects one that needs a newer app before anything here has changed. */
  function readable(state: PlayerState): PlayerState {
    const { content } = store.getState();
    if (foreign(content, state)) throw new NetError('outdated', 'This player needs a newer app', 426, undefined, state);
    return withoutStrangers(state, content);
  }

  /**
   * The server needs a newer app. The game goes on as without a network, with what the answer has brought along for that. The first answer
   * that is a yes again begins with the player as the server has it.
   */
  function goOnAlone({ seeds, safety }: NonNullable<NetError['alone']>): void {
    refusesUs = true;
    greeted = false;
    rev = 0;
    if (seeds) obey({ type: 'sys.seeds', seeds });
    if (safety) obey({ type: 'safety.update', patch: safety });
    showSync();
    saver.within(SOON.save);
  }
  /** Something that was decided on the server already, so it does not wait in the queue. */
  function obey(cmd: Command): void {
    const { player, content } = store.getState();
    if (owner !== deps.session()?.playerId) return;
    const result = execute(player, cmd, { now: deps.now(), tz: deps.tz(), content, parent: true, confirmed: true });
    // a newer server may mean something else by it, and then this phone stays with what it has
    if (result.ok) store.setState({ player: result.state });
  }

  /** The server has sent the whole player. Commands that it does not know yet run again on top. */
  function take(reply: PlayerResponse): void {
    const playerId = deps.session()?.playerId;
    // an order for another member of the family answers with that member
    if (!playerId || reply.state.id !== playerId) return;
    const state = readable(reply.state);
    if (owner !== playerId) queue.clear();
    const content = takeLive(reply.live);
    const arrived = owner !== playerId;
    owner = playerId;
    rev = reply.rev;
    joining = undefined;
    shelf = null;
    store.setState({ phase: 'playing', player: queue.replay(state, content, who()) });
    // it may be a new day since this player was seen last
    if (arrived) run({ type: 'tick', activeMs: 0 });
    showSync();
    saver.within(0);
  }

  /**
   * The game of this phone as one of a guest, when the account that is coming does not have it. A guest has no other copy. Neither has a phone
   * whose old account is gone: a deleted child gets a new chair, and everybody comes along. As long as the former player sits at the same
   * table, the server has that game, and nobody gets the friends of a sister. null = nothing here can get lost.
   */
  async function onlyHere(): Promise<(() => SavedGame) | null> {
    if (store.getState().phase !== 'playing') return null;
    if (owner === GUEST) return everything;
    const former = owner;
    const { family } = await deps.net().call('GET /v1/me');
    if (family.members.some((one) => one.playerId === former)) return null;
    return () => ({
      ...everything(),
      owner: GUEST,
      state: leaveAccount(store.getState().player, deps.id()),
      rev: 0,
      queue: [],
    });
  }

  async function arrive(): Promise<void> {
    const mine = epoch;
    const net = deps.net();
    const comesBack = owner !== GUEST;
    const here = await onlyHere();
    if (mine !== epoch) return;
    const load = async (): Promise<PlayerResponse> => {
      const own = await net.call('GET /v1/player');
      return { ...own, state: readable(own.state) };
    };
    let reply: PlayerResponse;
    let left = false;
    if (joining === 'import' && here) {
      reply = await net
        .call('POST /v1/player/import', { body: { state: here().state } })
        .catch(async (error: unknown) => {
          if (!(error instanceof NetError && NO_IMPORT.has(error.code))) throw error;
          const own = await load();
          // it may have moved in before, and only the answer got lost
          left = error.code !== 'alreadyImported' || !hasAll(own.state, store.getState().player);
          return own;
        });
    } else {
      reply = await load();
      // a guest has read that the account counts before signing in. Whoever had an account was only asked for the same address
      left = comesBack && here !== null && !hasAll(reply.state, store.getState().player);
    }
    if (left && here && mine === epoch) await deps.local().set(LEFT_KEY, here());
    if (mine !== epoch) return;
    refusedImport = left;
    take(reply);
    if (left) deps.stayedOutside?.();
  }

  /** Sends what is waiting and takes over what the server says. Also useful with an empty queue: is there anything new? */
  async function talk(): Promise<void> {
    const mine = epoch;
    try {
      await converse();
    } catch (error) {
      if (mine === epoch && error instanceof NetError && error.code === 'outdated') goOnAlone(error.alone ?? {});
      throw error;
    }
  }
  async function converse(): Promise<void> {
    const session = deps.session();
    if (!session) return;
    if (owner !== session.playerId) {
      await arrive();
      greeted = true;
      refusesUs = false;
      failures = 0;
      return showSync();
    }
    if (queue.length) store.setState({ wentBack: null });
    let size: number = BALANCE.trust.batch;
    let again: boolean;
    do {
      again = false;
      const mine = epoch;
      const now = look();
      if (greeted) putRight(now);
      const batch = greeted ? queue.take(size) : [];
      // with other times the server would take it for something new, when the answer gets lost and the app is closed
      if (batch.length && movedBack) await saver.flush();
      if (mine !== epoch) return;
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
          rev = 0;
          again = true;
        }
        continue;
      }
      if (mine !== epoch) return;
      if (!greeted) {
        // nothing is sent to a player whom this app cannot read
        if (reply.state) readable(reply.state);
        greeted = true;
        refusesUs = false;
        // this answer may contain something that was sent before and never confirmed: the next one is clear about it
        if (queue.length) {
          if (reply.state) {
            rev = 0;
            queue.startOn(store.getState().player.realm, reply.state, deps.id);
          }
          continue;
        }
      }
      settle(
        batch.map((c) => c.id),
        reply,
      );
      if (reply.liveVersion !== store.getState().content.live.version) await refreshLive();
    } while (queue.length > 0 || again);
    failures = 0;
    showSync();
  }

  function settle(ids: string[], reply: SyncResponse): void {
    const { player: before, content } = store.getState();
    const { since = Number.POSITIVE_INFINITY } = queue;
    // these have arrived, also when the player who comes back needs a newer app
    queue.settle(ids);
    rev = reply.rev;
    if (reply.state) {
      const player = queue.replay(readable(reply.state), content, who());
      // nobody whom the family has met just now disappears without a word
      const species = Object.values(before.creatures)
        .filter((one) => one.metAt >= since && !player.creatures[one.uid])
        .map((one) => one.speciesId);
      const { wentBack } = store.getState();
      store.setState({
        player,
        wentBack: species.length
          ? { species: [...(wentBack?.species ?? []), ...species], clock: movedBack || !!wentBack?.clock }
          : wentBack,
      });
    }
    // the game that is still saved has a time that has not come yet. Closed now and opened again, the app would believe it
    saver.within(movedBack ? 0 : SOON.save);
    if (queue.length) return;
    movedBack = false;
    keepTime(store.getState().player);
  }

  const store = createStore<GameStore>()(() => ({
    phase: 'loading',
    content: shipped,
    player: nobody,
    sync: 'guest',
    wentBack: null,
    run,
    wouldRefuse(cmd, { parent = false } = {}) {
      const answer = judge(cmd, deps.now(), deps.tz(), parent);
      return answer.ok ? null : answer.error;
    },
    onEvents: (listener) => events.add(listener),
    startGuest(profile) {
      epoch++;
      queue.clear();
      owner = GUEST;
      rev = 0;
      joining = undefined;
      shelf = null;
      const { content } = store.getState();
      begin(
        newPlayer(content, { id: deps.id(), now: deps.now(), guest: true, profile: { locale: language, ...profile } }),
      );
      saver.within(0);
    },
    async syncNow() {
      sender.within(0);
      await sender.flush();
    },
    onServer: (call) =>
      exclusive(async () => {
        // the server has to know what was found a moment ago before somebody gives it away
        if (queue.length || refusesUs || owner !== deps.session()?.playerId) await talk();
        const reply = await call();
        const player = playerIn(reply);
        // it is done, so nothing that comes now may look like a no. A player who needs a newer app waits on the server
        if (player && !foreign(store.getState().content, player.state)) take(player);
        else await talk().catch(() => send(RETRY.first));
        return reply;
      }),
    async forget() {
      // whoever signs out finds the game again that the account did not take. Whoever deletes the game of a guest means both
      const left = owner === GUEST ? null : readSaved(await deps.local().get<unknown>(LEFT_KEY));
      epoch++;
      queue.clear();
      owner = GUEST;
      rev = 0;
      joining = undefined;
      shelf = null;
      if (left) restore(left, store.getState().content);
      else store.setState({ phase: 'new', player: nobody, sync: 'guest' });
      void sender.drop();
      await saver.drop();
      if (left) await write();
      else await deps.local().remove(GAME_KEY);
      await deps.local().remove(LEFT_KEY);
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
      // on the way from one account to another: whether the game comes along is not decided yet
      const between = !!session && !!saved?.joining;
      if (saved && (saved.owner === GUEST || saved.owner === session?.playerId || between)) restore(saved, content);
      else {
        shelf = saved;
        store.setState({ phase: 'new', sync: syncState() });
      }
      // signed in, but the player has not arrived yet. The server refuses an import that would replace anything
      if (session && owner !== session.playerId)
        joining = saved?.joining ?? (saved?.owner === GUEST ? 'import' : 'load');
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
        joining = how;
        await write();
      } else joining = undefined;
      await keep();
      failures = 0;
      refusedImport = false;
      refusesUs = false;
      showSync();
      await exclusive(() => talk()).catch((error: unknown) => {
        send(RETRY.first);
        throw error;
      });
      return { refused: refusedImport };
    },
    async playOn(keep) {
      const { phase, player } = store.getState();
      if (owner !== GUEST) {
        epoch++;
        // what waits in the queue has happened in this state already
        queue.clear();
        owner = GUEST;
        rev = 0;
        if (phase === 'playing') begin(leaveAccount(player, deps.id()));
      }
      // a guest who was on the way into the account stays here as well
      joining = undefined;
      void sender.drop();
      await write();
      await keep();
      showSync();
    },
    beat(playing) {
      const now = look();
      const activeMs = playing ? Math.max(0, now - lastBeat) : 0;
      lastBeat = now;
      const { phase, player } = store.getState();
      if (phase !== 'playing') return;
      const { outing } = player;
      const silence = outing ? now - (outing.seenAt ?? outing.startedAt) : 0;
      // hours in the pocket may have been one long walk: the rules would end the outing a moment before its steps arrive
      if (!playing && silence > BALANCE.limits.forgottenOutingHours * HOUR) wakingUntil = now + WAKING_MS;
      const waking = wakingUntil - now;
      if (waking <= 0 || waking > WAKING_MS) run({ type: 'tick', activeMs });
      // some answers of the rules change with the clock alone: at seven the globe wakes up. So every screen asks again
      if (store.getState().player === player) store.setState({});
    },
    async refreshLive() {
      await refreshLive();
      // the operators may have put the limit back
      if (refusesUs) sender.within(0);
    },
    sendSoon(ms) {
      if (deps.session()) send(ms);
    },
    ask() {
      if (deps.session()) sender.within(0);
    },
    async settle() {
      saver.within(0);
      if (queue.length || joining) send(0);
      await Promise.all([saver.flush(), sender.flush()]);
      // the conversation may have changed something once more
      await saver.flush();
      // somebody may change the clock of the phone meanwhile
      greeted = false;
    },
    showSync,
  };

  function restore(saved: SavedGame, content: GameContent): void {
    epoch++;
    ({ owner, rev, joining } = saved);
    if (saved.app !== deps.app().version) rev = 0;
    queue = new CommandQueue(saved.queue, saved.after);
    shelf = null;
    begin(migrate(saved.state, content));
  }
}
