/**
 * What the rules have decided in one step, told as a row of little moments. Pure. The picture walks behind the rules: every beat says
 * how the table looks while it lasts, and after the last one it looks exactly as the rules know it.
 */
import type { ElementId, Lane, Match, MatchEvent, SpeciesId, TrickId } from '@game/core';
import type { SoundId } from '@game/sound-factory/ids';
import type { StageCue } from '../../contracts/stage.ts';

type Hit = Extract<MatchEvent, { type: 'hit' }>;
export type Grade = Hit['grade'];
export type Wind = NonNullable<Lane['incoming']>['move'];

export interface Fan {
  /** What the wind of the guest is made of. */
  element: ElementId;
  move: Wind;
  /** How well it was hugged. null = the wind is still on its way. */
  hug: Grade | null;
}
export interface View {
  /** Which guest stands on the rug. */
  foe: number;
  /** Which friend of this side stands on the other one. */
  active: number;
  /** Everybody who sits and rests. Keys of the stage. */
  resting: string[];
  /** 0-1 by the key of the stage, both sides. */
  courage: Record<string, number>;
  /** 0-3 of the friend on the rug. */
  sparkle: number;
  fan: Fan | null;
}

/** Only ids: whoever shows them has the words. */
export type Say =
  | { say: 'effect'; effect: 'soft' | 'prickly' }
  /** take = which of the lines for it. Thirty-one Cheer-Offs with the same three words would be a machine. */
  | { say: 'grade'; grade: Grade; take: Take }
  | { say: 'trick'; species: SpeciesId }
  | { say: 'happy' | 'comes' | 'warms'; species: SpeciesId }
  | { say: 'hug'; grade: Exclude<Grade, 'miss'>; take: Take }
  /** key = the uid of a friend: it may have a name of its own. */
  | { say: 'break' | 'swap' | 'snack'; key: string; species: SpeciesId };

/** Only for those who listen to the screen: what the others see. */
export type Ear =
  /** key = the uid of a friend, null = the guest. */
  | { ear: 'courage'; key: string | null; species: SpeciesId; share: number }
  | { ear: 'wind'; move: Wind; element: ElementId; to: ElementId };
export type Take = 0 | 1 | 2;

export type Touch = 'tick' | 'soft' | 'light' | 'medium' | 'success';
export interface Beat {
  ms: number;
  view: View;
  cue?: StageCue | StageCue[];
  sound?: SoundId;
  touch?: Touch;
  words?: Say;
  ear?: Ear;
}

/** The engine calls its guests "0", "1"... On the stage nobody else may have that key. */
export const guestKey = (key: string | number): string => `guest-${key}`;

export function viewOf(match: Match, laneIndex: number): View {
  const lane = match.lanes[laneIndex]!;
  const courage: View['courage'] = {};
  const resting: string[] = [];
  const see = (key: string, one: Lane['team'][number]): void => {
    courage[key] = one.courage / one.courageMax;
    if (one.resting) resting.push(key);
  };
  for (const foe of match.foes) see(guestKey(foe.key), foe);
  for (const friend of lane.team) see(friend.key, friend);
  const { incoming } = lane;
  return {
    foe: match.foe,
    active: lane.active,
    resting,
    courage,
    sparkle: lane.team[lane.active]?.sparkle ?? 0,
    fan: incoming ? { element: incoming.element, move: incoming.move, hug: null } : null,
  };
}

const CHEER_SOUND = {
  miss: 'cheer-soft',
  nice: 'cheer-nice',
  great: 'cheer-great',
  perfect: 'cheer-perfect',
} as const satisfies Record<Grade, SoundId>;
const CHEER_POWER: Record<Grade, number> = { miss: 0.35, nice: 0.5, great: 0.65, perfect: 0.8 };
const SPECIAL_POWER: Record<Grade, number> = { miss: 0.85, nice: 0.9, great: 0.95, perfect: 1 };
const WIND_POWER: Record<Wind, number> = { puff: 0.4, whirl: 0.75 };
/** So long travels a cheer from one rug to the other: CHEER_S of the stage and its breath before. */
export const TRAVEL_MS = 930;

type Tricks = (species: SpeciesId) => TrickId | undefined;

/** From here on a guest cannot hide any more that it likes it. */
const WARM = 0.5;

/**
 * `before` and `after` are what the rules knew around these events. Only what this side of the table sees is told. `known`: this friend
 * has cheered for this guest before, so everybody has heard already what it does to it, and the cheer itself gets the praise.
 */
export function beatsOf(
  before: Match,
  events: readonly MatchEvent[],
  after: Match,
  laneIndex: number,
  trickOf: Tricks,
  known = false,
): Beat[] {
  const end = viewOf(after, laneIndex);
  const team = after.lanes[laneIndex]!.team;
  const beats: Beat[] = [];
  let view = viewOf(before, laneIndex);
  const beat = (ms: number, change: Partial<View>, more: Omit<Beat, 'ms' | 'view'> = {}): void => {
    view = { ...view, ...change };
    beats.push({ ms, view, ...more });
  };
  /** In one step everybody is touched by at most one cheer, so the rules know already how much is left. */
  const now = (key: string): Pick<View, 'courage'> => ({
    courage: { ...view.courage, [key]: end.courage[key] ?? 0 },
  });
  const rests = (key: string): Pick<View, 'resting'> => ({ resting: [...view.resting, key] });
  const friend = () => team[view.active]!;
  const take = (before.log % 3) as Take;
  /** Whoever waits and is awake hops along. */
  const crowd = (): StageCue[] =>
    team.flatMap(({ key }, i) =>
      i === view.active || view.resting.includes(key) ? [] : [{ cue: 'clip' as const, key, clip: 'happy' as const }],
    );

  const ourCheer = (hit: Hit): void => {
    const key = guestKey(hit.target);
    // somebody else at the table has cheered: this side only sees what it did
    if (hit.lane !== laneIndex) return beat(500, now(key));
    const special = hit.move === 'special';
    const { key: own, speciesId } = friend();
    const trick = trickOf(speciesId);
    if (special)
      beat(
        700,
        { sparkle: 0 },
        {
          cue: [...(trick ? [{ cue: 'trick' as const, key: own, trick }] : []), ...crowd()],
          sound: 'cheer-special',
          touch: 'medium',
          words: { say: 'trick', species: speciesId },
        },
      );
    const power = (special ? SPECIAL_POWER : CHEER_POWER)[hit.grade];
    beat(
      TRAVEL_MS,
      { sparkle: friend().sparkle },
      {
        cue: [
          { cue: 'cheer', side: 'own', element: hit.element, power },
          ...(hit.grade === 'perfect' && !special ? crowd() : []),
        ],
        sound: CHEER_SOUND[hit.grade],
        touch: hit.grade === 'perfect' ? 'success' : 'light',
      },
    );
    const [was, is] = [view.courage[key] ?? 0, end.courage[key] ?? 0];
    const warms = was > WARM && is <= WARM && is > 0;
    const species = after.foes[Number(hit.target)]!.speciesId;
    beat(500, now(key), {
      ...(hit.effect === 'soft' ? { sound: 'soft-spot' } : hit.effect === 'prickly' ? { sound: 'grumble' } : {}),
      ...(warms ? { cue: { cue: 'clip', key, clip: 'happy' } } : {}),
      words:
        hit.effect !== 'plain' && !known
          ? { say: 'effect', effect: hit.effect }
          : warms
            ? { say: 'warms', species }
            : { say: 'grade', grade: hit.grade, take },
      ear: { ear: 'courage', key: null, species, share: is },
    });
  };

  const theirCheer = (hit: Hit): void => {
    if (hit.lane !== laneIndex) return;
    const move = hit.move === 'whirl' ? 'whirl' : 'puff';
    // the fan answers the finger at once, before the wind is there
    beat(
      TRAVEL_MS,
      { fan: { element: hit.element, move, hug: hit.grade } },
      {
        cue: { cue: 'cheer', side: 'foe', element: hit.element, power: WIND_POWER[move] },
        ...(hit.grade === 'miss'
          ? { touch: 'soft' }
          : { sound: 'hug-the-wind', touch: 'light', words: { say: 'hug', grade: hit.grade, take } }),
      },
    );
    const { key, speciesId } = friend();
    beat(500, now(hit.target), {
      ear: { ear: 'courage', key, species: speciesId, share: end.courage[key] ?? 0 },
    });
  };

  for (const event of events) {
    switch (event.type) {
      case 'hit':
        if (event.by === 'team') ourCheer(event);
        else theirCheer(event);
        break;
      case 'incoming': {
        if (event.lane !== laneIndex) break;
        const { incoming } = after.lanes[laneIndex]!;
        if (!incoming) break;
        const { element, move } = incoming;
        beat(
          600,
          { fan: { element, move, hug: null } },
          {
            sound: 'gust-incoming',
            touch: move === 'whirl' ? 'medium' : 'soft',
            ear: { ear: 'wind', move, element, to: friend().element },
          },
        );
        break;
      }
      case 'rest': {
        if (event.who === 'foe') {
          // no words: what has moved it so much is still to be read
          beat(1200, rests(guestKey(event.key)), { sound: 'foe-tired', touch: 'soft' });
        } else if (event.lane === laneIndex) {
          const { key, speciesId } = friend();
          beat(
            1200,
            { ...rests(event.key), fan: null },
            { touch: 'soft', words: { say: 'break', key, species: speciesId } },
          );
        }
        break;
      }
      case 'foe.next': {
        const next = after.foes[event.index]!;
        const { key, speciesId } = before.foes[before.foe]!;
        beat(
          1300,
          { fan: null },
          { cue: { cue: 'leave', key: guestKey(key) }, words: { say: 'happy', species: speciesId } },
        );
        beat(1900, { foe: event.index }, { words: { say: 'comes', species: next.speciesId } });
        break;
      }
      case 'swap':
        if (event.lane !== laneIndex) break;
        beat(
          1000,
          { active: event.to, sparkle: team[event.to]!.sparkle, fan: null },
          {
            sound: 'cheer-swap',
            touch: 'light',
            words: { say: 'swap', key: team[event.to]!.key, species: team[event.to]!.speciesId },
          },
        );
        break;
      case 'snack': {
        if (event.lane !== laneIndex) break;
        const { key, speciesId } = friend();
        beat(900, now(key), {
          cue: [
            { cue: 'hearts', key },
            { cue: 'clip', key, clip: 'happy' },
          ],
          sound: 'cheer-snack',
          touch: 'light',
          words: { say: 'snack', key, species: speciesId },
        });
        break;
      }
      case 'end':
        beat(
          1600,
          { fan: null },
          {
            ...(event.won ? { cue: { cue: 'confetti' } } : {}),
            sound: event.won ? 'match-won' : 'match-not-yet',
            touch: event.won ? 'success' : 'soft',
          },
        );
        break;
    }
  }
  // the fan is folded again, or somebody else at the table has changed something that is not told here
  if (JSON.stringify(view) !== JSON.stringify(end)) beats.push({ ms: 0, view: end });
  return beats;
}

/** Before anybody has begun: the first guest is there, and all ribbons are rolled out. */
export const NOBODY_YET: View = { foe: 0, active: 0, resting: [], courage: {}, sparkle: 0, fan: null };
