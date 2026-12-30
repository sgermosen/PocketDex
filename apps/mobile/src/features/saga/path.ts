/** The way through a globe: which stops can be seen, where they lie, and what waits there. Pure: nothing in here writes. */
import type { GameContent, PlayerState, RealmDef, Species, StageDef, StageId } from '@game/core';
import { peekStage } from '@game/core';
import { markerOf } from '../../state/stories.ts';

/** done = cleared, here = this one is on, near = the two after it, mist = still hidden. */
export type StopState = 'done' | 'here' | 'near' | 'mist';

export interface Stop {
  stage: StageDef;
  state: StopState;
  stars: 0 | 1 | 2 | 3;
  /** Three stars, and the present was not fetched yet. It waits for ever. */
  present: boolean;
  /** Middle of the stop as a share of the width, 0-1. */
  x: number;
  /** Middle of the stop in points below the first one. */
  y: number;
}

/** From one stop to the next, in points. */
export const STEP = 124;
/** So many stops after the one that is on can be seen. The charter wants the next three to be visible, with the one that is on. */
const NEAR = 2;

/** Two stops on one side, then two on the other. Never in the middle: a title needs one side for itself. */
const SIDES = [-1, 1, 1, -1] as const;
const SWINGS = [0.2, 0.26, 0.22, 0.28, 0.23] as const;

function placeOf(index: number, last: boolean): number {
  if (last) return 0.5;
  return 0.5 + SIDES[index % SIDES.length]! * SWINGS[index % SWINGS.length]!;
}

/** Every stop of a globe from the first to the last. A globe that still sleeps has none. */
export function stopsOf(player: PlayerState, realm: RealmDef): Stop[] {
  const progress = player.realms[realm.id];
  if (!progress?.unlocked) return [];
  return realm.stages.map((stage, index) => {
    const { stars, bonusClaimed } = peekStage(player, realm, stage);
    const ahead = index - progress.stage;
    return {
      stage,
      state: ahead < 0 ? 'done' : ahead === 0 ? 'here' : ahead <= NEAR ? 'near' : 'mist',
      stars,
      present: stars === 3 && !bonusClaimed,
      x: placeOf(index, index === realm.stages.length - 1),
      y: index * STEP,
    };
  });
}

export interface Way {
  /** SVG path data: from the first stop to the one that is on. Empty when nobody has walked yet. */
  walked: string;
  /** From there to the last stop that can be seen, and half a step on into the Mist. */
  ahead: string;
}

const n = (value: number): number => Math.round(value * 10) / 10;

/** Swings from stop to stop: it leaves each of them straight down and arrives straight from above. */
export function wayThrough(stops: readonly Stop[], width = 1): Way {
  const bend = STEP * 0.52;
  const start = ({ x, y }: Stop): string => `M${n(x * width)} ${n(y)}`;
  const leg = (from: Stop, to: Stop): string =>
    `C${n(from.x * width)} ${n(from.y + bend)} ${n(to.x * width)} ${n(to.y - bend)} ${n(to.x * width)} ${n(to.y)}`;
  const through = (part: readonly Stop[]): string =>
    part.length < 2 ? '' : part.slice(1).reduce((d, to, i) => d + leg(part[i]!, to), start(part[0]!));

  const known = stops.filter(({ state }) => state !== 'mist');
  const here = known.findIndex(({ state }) => state === 'here');
  const turn = here < 0 ? known.length - 1 : here;
  // the first one in the Mist is only drawn halfway, under the Mist
  const hidden = stops[known.length];
  return {
    walked: through(known.slice(0, turn + 1)),
    ahead: through([...known.slice(turn), ...(hidden ? [hidden] : [])]),
  };
}

/** Friends of this globe whom the family has helped, one beside each stop that can be seen, the first ones at the top. */
export function friendsBeside(
  player: PlayerState,
  content: GameContent,
  realm: RealmDef,
  stops: readonly Stop[],
): Species[] {
  const met = (content.wildByRealm.get(realm.id) ?? []).filter(({ id }) => player.album[id]?.purified);
  // between two stops, so the last one has nobody beside it
  const room = stops.filter(({ state }) => state !== 'mist').length - 1;
  return met.slice(0, Math.max(0, room));
}

/** Where a story can be heard that nobody has opened yet: how the stage begins that is on, and what happened in the newest one. */
export function untoldIn(player: PlayerState, content: GameContent, stops: readonly Stop[]): ReadonlySet<StageId> {
  const here = stops.find(({ state }) => state === 'here');
  const newest = stops.findLast(({ state, stage }) => state === 'done' && stage.outro?.length);
  const waits = (beats: 'intro' | 'outro', stop: Stop | undefined): StageId[] =>
    stop && markerOf({ beats, stage: stop.stage.id }, player, content) ? [stop.stage.id] : [];
  return new Set([...waits('intro', here), ...waits('outro', newest)]);
}
