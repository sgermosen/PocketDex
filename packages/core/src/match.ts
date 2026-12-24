/**
 * Cheer-Off engine. Deterministic: the same setup and the same actions always give the same result, so the
 * server can replay a whole match, and a family match runs only on the server.
 */

import { BALANCE } from './balance.ts';
import { charmEffect } from './chart.ts';
import type { GameContent, MatchDef } from './content-types.ts';
import { heartsOf, statsOf } from './creature.ts';
import { need } from './errors.ts';
import { matchFlag } from './flags.ts';
import type { ElementId } from './ids.ts';
import type { Fighter, Lane, Match, MatchAction, MatchEvent, MatchSetup } from './match-types.ts';
import { hash01, hash32 } from './rng.ts';
import type { PlayerState } from './state.ts';

const B = BALANCE.match;

const elementFactor = (by: ElementId, target: ElementId): number => {
  const effect = charmEffect(by, target);
  return effect === 'soft' ? B.soft : effect === 'prickly' ? B.prickly : 1;
};

export const timingGrade = (timing: number): 'miss' | 'nice' | 'great' | 'perfect' =>
  timing >= 0.9 ? 'perfect' : timing >= 0.65 ? 'great' : timing >= 0.3 ? 'nice' : 'miss';

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

export function createMatch(setup: MatchSetup, content: GameContent): Match {
  const fighter = (key: string, speciesId: string, level: number, hearts: number, tough: number): Fighter => {
    const species = content.speciesById.get(speciesId);
    need(species, 'notFound', 'Unknown Brumigo');
    const s = statsOf(species, level, hearts);
    const courage = Math.max(1, Math.round(s.heart * B.courage * tough));
    return {
      key,
      speciesId,
      name: species.name,
      element: species.element,
      level,
      courage,
      courageMax: courage,
      glow: s.glow,
      zip: s.zip,
      sparkle: 0,
      resting: false,
    };
  };
  const crowd = 1 + (setup.lanes.length - 1) * B.laneToughness;
  const foes = setup.foes.map((f, i): Fighter => {
    const { toughness = 1 } = f;
    const foe = fighter(String(i), f.speciesId, f.level, 0, toughness * crowd);
    // a guardian does not only sit there longer. More children on our side do not make anybody blow harder
    return { ...foe, glow: foe.glow * toughness ** B.toughGlow };
  });
  const lanes: Lane[] = setup.lanes.map((l) => ({
    playerId: l.playerId,
    name: l.name,
    team: l.team.map((t) => fighter(t.uid, t.speciesId, t.level, t.hearts, 1)),
    active: 0,
    phase: l.team.length ? 'choose' : 'out',
    incoming: null,
    snacksLeft: l.snacks,
    turns: 0,
  }));
  // without foes there is nothing to win against, without a team nobody can cheer
  const status = !foes.length ? 'won' : lanes.every((l) => l.phase === 'out') ? 'lost' : 'running';
  const match: Match = { seed: setup.seed, draws: 0, lanes, foes, foe: 0, status, log: 0 };
  // the livelier one starts with a spark
  for (const lane of lanes) {
    const a = lane.team[0];
    if (a && foes[0] && a.zip > foes[0].zip) a.sparkle = B.firstSparkle;
  }
  return match;
}

/** What one side can do right now. The app shows only these buttons. */
export function legalActions(match: Match, laneIndex: number): Array<MatchAction['do']> {
  const lane = match.lanes[laneIndex];
  if (!lane || match.status !== 'running' || lane.phase === 'out') return [];
  if (lane.phase === 'guard') return ['guard'];
  const me = lane.team[lane.active]!;
  const out: Array<MatchAction['do']> = ['cheer'];
  if (me.sparkle >= B.sparkleForSpecial) out.push('special');
  if (lane.team.some((f, i) => i !== lane.active && !f.resting)) out.push('swap');
  if (lane.snacksLeft > 0 && me.courage < me.courageMax) out.push('snack');
  return out;
}

/** Plays one action. Returns a new match and what happened. Illegal actions return null. */
export function playMatch(prev: Match, action: MatchAction): { match: Match; events: MatchEvent[] } | null {
  if (!legalActions(prev, action.lane).includes(action.do)) return null;
  const match = JSON.parse(JSON.stringify(prev)) as Match;
  const events: MatchEvent[] = [];
  const lane = match.lanes[action.lane]!;
  const me = lane.team[lane.active]!;
  const foe = match.foes[match.foe]!;
  match.log++;
  const draw = (label: string): number => hash01(match.seed, label, match.draws++);

  const finish = (won: boolean): void => {
    match.status = won ? 'won' : 'lost';
    for (const l of match.lanes) l.incoming = null;
    events.push({ type: 'end', won });
  };

  const foeAnswers = (): void => {
    if (match.status !== 'running' || lane.phase === 'out') return;
    const f = match.foes[match.foe]!;
    lane.turns++;
    if (lane.turns >= B.maxTurns) {
      finish(false);
      return;
    }
    const move = lane.turns % B.whirlEvery === 0 ? 'whirl' : 'puff';
    const power = f.glow * B.foePower * (move === 'whirl' ? B.whirlPower : 1) * (0.9 + draw('puff') * 0.2);
    lane.incoming = { move, power, element: f.element };
    lane.phase = 'guard';
    events.push({ type: 'incoming', lane: action.lane, move });
  };

  const cheer = (special: boolean, timing: number): void => {
    const t = clamp01(timing);
    const power = me.glow * B.cheer * (special ? B.special : 1) * (1 + t * B.timingBonus);
    const amount = Math.max(1, Math.round(power * elementFactor(me.element, foe.element)));
    foe.courage = Math.max(0, foe.courage - amount);
    me.sparkle = special ? 0 : Math.min(B.sparkleForSpecial, me.sparkle + 1);
    events.push({
      type: 'hit',
      by: 'team',
      lane: action.lane,
      move: special ? 'special' : 'cheer',
      element: me.element,
      effect: charmEffect(me.element, foe.element),
      amount,
      grade: timingGrade(t),
      target: foe.key,
    });
    if (foe.courage > 0) return;
    foe.resting = true;
    events.push({ type: 'rest', who: 'foe', lane: action.lane, key: foe.key });
    if (match.foe + 1 >= match.foes.length) {
      finish(true);
      return;
    }
    match.foe++;
    // everybody takes a breath when a new foe steps up
    for (const l of match.lanes) {
      if (l.phase === 'guard') l.phase = 'choose';
      l.incoming = null;
    }
    events.push({ type: 'foe.next', index: match.foe });
  };

  switch (action.do) {
    case 'cheer':
    case 'special': {
      const before = match.foe;
      cheer(action.do === 'special', action.timing);
      if (match.foe === before) foeAnswers();
      break;
    }
    case 'swap': {
      const next = lane.team[action.to];
      if (!next || next.resting || action.to === lane.active) return null;
      const quick = next.zip > foe.zip;
      lane.active = action.to;
      events.push({ type: 'swap', lane: action.lane, to: action.to });
      if (!quick) foeAnswers();
      break;
    }
    case 'snack': {
      const heal = Math.round(me.courageMax * B.snackHeal);
      me.courage = Math.min(me.courageMax, me.courage + heal);
      lane.snacksLeft--;
      events.push({ type: 'snack', lane: action.lane, heal });
      foeAnswers();
      break;
    }
    case 'guard': {
      const gust = lane.incoming!;
      const t = clamp01(action.timing);
      const amount = Math.max(
        1,
        Math.round(gust.power * elementFactor(gust.element, me.element) * (1 - t * B.guardBest)),
      );
      me.courage = Math.max(0, me.courage - amount);
      lane.incoming = null;
      lane.phase = 'choose';
      events.push({
        type: 'hit',
        by: 'foe',
        lane: action.lane,
        move: gust.move,
        element: gust.element,
        effect: charmEffect(gust.element, me.element),
        amount,
        grade: timingGrade(t),
        target: me.key,
      });
      if (me.courage <= 0) {
        me.resting = true;
        events.push({ type: 'rest', who: 'team', lane: action.lane, key: me.key });
        const next = lane.team.findIndex((f) => !f.resting);
        if (next >= 0) {
          lane.active = next;
          events.push({ type: 'swap', lane: action.lane, to: next });
        } else {
          lane.phase = 'out';
          if (match.lanes.every((l) => l.phase === 'out')) finish(false);
        }
      }
      break;
    }
  }
  return { match, events };
}

/** Seed of the next try of a stage. Known to both sides, not chosen by the client. */
export const matchSeed = (state: PlayerState, stageId: string): number =>
  hash32(state.id, 'match', stageId, state.flags[matchFlag(stageId)] ?? 0);

/**
 * Setup of a solo match from the player's current team. Nothing is lost by losing: the others remember every try and
 * sit down a little sooner.
 */
export function soloSetup(state: PlayerState, def: MatchDef, stageId: string): MatchSetup {
  const patience = Math.max(B.easiest, 1 - (state.flags[matchFlag(stageId)] ?? 0) * B.easierPerTry);
  return {
    seed: matchSeed(state, stageId),
    lanes: [
      {
        playerId: state.id,
        name: state.profile.nickname,
        snacks: B.snacks,
        team: state.team.flatMap((uid) => {
          const c = state.creatures[uid];
          return c ? [{ uid, speciesId: c.speciesId, level: c.level, hearts: heartsOf(c.love) }] : [];
        }),
      },
    ],
    foes: def.foes.map((f) => ({ speciesId: f.speciesId, level: f.level, toughness: (f.toughness ?? 1) * patience })),
  };
}

/** Replays a finished solo match. Stops at the first illegal action. */
export function replayMatch(setup: MatchSetup, actions: readonly MatchAction[], content: GameContent): Match {
  let match = createMatch(setup, content);
  for (const a of actions) {
    if (match.status !== 'running') break;
    const step = playMatch(match, a);
    if (!step) break;
    match = step.match;
  }
  return match;
}

/** Simple player used by tests, the simulator and the "need help?" hint. skill 0-1 = timing. */
export function autoAction(match: Match, laneIndex: number, skill = 0.7): MatchAction | null {
  const legal = legalActions(match, laneIndex);
  if (!legal.length) return null;
  const lane = match.lanes[laneIndex]!;
  if (legal.includes('guard')) return { lane: laneIndex, do: 'guard', timing: skill };
  const me = lane.team[lane.active]!;
  const foe = match.foes[match.foe]!;
  if (legal.includes('swap') && elementFactor(me.element, foe.element) < B.soft) {
    const to = lane.team.findIndex(
      (f, i) => i !== lane.active && !f.resting && charmEffect(f.element, foe.element) === 'soft',
    );
    if (to >= 0) return { lane: laneIndex, do: 'swap', to };
  }
  if (legal.includes('snack') && me.courage < me.courageMax * 0.35) return { lane: laneIndex, do: 'snack' };
  if (legal.includes('special')) return { lane: laneIndex, do: 'special', timing: skill };
  return { lane: laneIndex, do: 'cheer', timing: skill };
}
