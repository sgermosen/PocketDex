/** Playing together: the party of a family or of approved friends, picture messages and shared Cheer-Offs. */
import type { Match, MatchEvent, ServerMessage } from '@game/core';
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import type { ClockService, RealtimeService } from '../../contracts/services.ts';
import type { PartyStore } from '../../contracts/state.ts';

export interface PartyDeps {
  realtime(): RealtimeService;
  clock(): ClockService;
  playerId(): string | null;
}
export interface Party {
  store: StoreApi<PartyStore>;
  /** Every message of the server. */
  hear(message: ServerMessage): void;
}

/** Picture messages float over the screen and are then forgotten. */
const EMOTE_MS = 6_000;
const MAX_EMOTES = 12;
type Coop = NonNullable<PartyStore['coop']>;

export function createParty({ realtime, clock, playerId }: PartyDeps): Party {
  const send: RealtimeService['send'] = (message) => {
    // a guest has no line; for families it is usually open already
    realtime().connect();
    realtime().send(message);
  };
  const empty = { code: null, members: [], coop: null, problem: null };

  const store = createStore<PartyStore>()((set, get) => ({
    ...empty,
    emotes: [],
    create() {
      set({ problem: null });
      send({ t: 'party.create' });
    },
    join(code) {
      set({ problem: null });
      send({ t: 'party.join', code: code.trim().toUpperCase() });
    },
    leave() {
      if (get().code) send({ t: 'party.leave' });
      set(empty);
    },
    emote: (id) => send({ t: 'emote', id }),
    openCoop: (stage) => send({ t: 'coop.open', stage }),
    ready: (uids) => send({ t: 'coop.ready', uids }),
    begin: () => send({ t: 'coop.begin' }),
    act: (action) => send({ t: 'coop.act', action }),
    closeCoop: () => set({ coop: null }),
  }));

  const room = (change: Partial<Coop> & Pick<Coop, 'stage'>): void => {
    const { coop } = store.getState();
    const base: Coop =
      coop?.stage === change.stage
        ? coop
        : { stage: change.stage, ready: [], lane: 0, match: null, events: [], result: null };
    store.setState({ coop: { ...base, ...change } });
  };
  /** The same as an answer to what this phone has asked for: the last refusal is forgotten. */
  const answer = (change: Partial<Coop> & Pick<Coop, 'stage'>): void => {
    room(change);
    store.setState({ problem: null });
  };
  /** The own lane comes from the server when the match starts; a phone that was in a tunnel finds it by its player. */
  const laneIn = (match: Match, known: number): number => {
    const mine = match.lanes.findIndex((l) => l.playerId === playerId());
    return mine >= 0 ? mine : known;
  };
  function update(match: Match, events: MatchEvent[]): void {
    const { coop } = store.getState();
    if (coop) store.setState({ coop: { ...coop, match, events, lane: laneIn(match, coop.lane) } });
  }

  return {
    store,
    hear(message) {
      switch (message.t) {
        case 'ready':
          // the line is new: right after this the server tells the whole situation once more, and a match may have ended meanwhile
          store.setState({ coop: null });
          break;
        case 'party': {
          const { members, coop } = store.getState();
          const hostOf = (all: PartyStore['members']) => all.find(({ host }) => host)?.playerId;
          const [was, is] = [hostOf(members), hostOf(message.members)];
          // the guests were those of somebody who has gone home: whoever is the host now chooses anew. A match goes on
          const gone = was !== undefined && was !== is && !coop?.match;
          store.setState({
            code: message.code,
            members: message.members,
            problem: null,
            ...(gone ? { coop: null } : {}),
          });
          break;
        }
        case 'party.closed':
          store.setState(empty);
          break;
        case 'emote': {
          const at = clock().now();
          const fresh = store.getState().emotes.filter((e) => at - e.at < EMOTE_MS);
          store.setState({ emotes: [...fresh, { from: message.from, id: message.id, at }].slice(-MAX_EMOTES) });
          break;
        }
        case 'coop.room':
          answer({ stage: message.stage, ready: message.ready, match: null, events: [], result: null });
          break;
        case 'coop.start':
          answer({ stage: message.stage, match: message.match, lane: message.lane, events: [], result: null });
          break;
        case 'coop.update':
          update(message.match, message.events);
          break;
        case 'coop.end':
          room({ stage: message.stage, result: { won: message.won } });
          break;
        case 'error':
          store.setState({ problem: message.code });
          break;
        default:
      }
    },
  };
}
