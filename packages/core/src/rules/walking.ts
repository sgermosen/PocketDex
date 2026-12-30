/** Metres are the engine of everything: Light, friends, pots, goals and everybody who turns up on the way. */

import { BALANCE } from '../balance.ts';
import type { CommandOf } from '../commands.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
import type { ElementId, Ring, WalkMode } from '../ids.ts';
import { WALK_MODES } from '../ids.ts';
import { lightCap } from '../player.ts';
import { hash32 } from '../rng.ts';
import { rollCreature } from '../spawn.ts';
import { dayKey, daysBetween, MINUTE } from '../time.ts';
import { finite, ringOf, SOFA } from './guards.ts';
import { showWaitingTrails } from './trails.ts';

const L = BALANCE.limits;
const HUNDRED = 100;
/** Whole hundreds of metres that a step completes. Rounding every step would reward walking in tiny steps. */
const hundreds = (before: number, after: number): number => Math.floor(after / HUNDRED) - Math.floor(before / HUNDRED);

export function walk(g: Engine, cmd: CommandOf<'walk'>): void {
  const { s } = g;
  need(s.outing, 'noOuting', 'Start an outing first');
  const meters = finite(cmd.meters, 'meters');
  const ms = finite(cmd.ms, 'ms');
  const ring = ringOf(cmd.ring);
  if (!WALK_MODES.includes(cmd.mode)) fail('invalid', 'Unknown mode');
  if (meters <= 0 || ms <= 0) fail('invalid', 'Nothing walked');
  if (!s.safety.modes[cmd.mode]) fail('forbidden', 'This way of moving is switched off');

  const stroll = cmd.mode === 'stroll';
  const cap = stroll ? (s.safety.gentle ? L.gentleMetersPerDay : L.strollMetersPerDay) : L.metersPerDay;
  const used = stroll ? (s.day.uses['stroll'] ?? 0) : s.day.meters;
  const m = Math.min(meters, (ms / 1000) * L.maxSpeedMs, g.ctx.sandbox ? L.metersPerDay : cap - used);
  if (m <= 0) fail(stroll ? 'strollCap' : 'dailyCap', 'That is enough walking for today');
  if (stroll) s.day.uses['stroll'] = used + m;
  // whoever the joystick has reached was met with the joystick, also when a child changes over just for the hello
  if (stroll) s.day.uses[SOFA] = 1;
  else delete s.day.uses[SOFA];

  g.events.push({ type: 'walked', meters: m, mode: cmd.mode, ring });
  for (let left = m; left > 0; left -= L.walkStepM) step(g, Math.min(left, L.walkStepM), cmd.mode, ring);
}

/** A short piece of the way. The same distance gives the same, in one command or in fifty. */
function step(g: Engine, m: number, mode: WalkMode, ring: Ring): void {
  const { s } = g;
  const o = s.outing!;
  /** Joystick metres count half for Light and not for goals, unless the child cannot walk much. */
  const full = mode !== 'stroll' || s.safety.gentle;
  const before = s.stats.meters;
  o.meters += m;
  s.stats.meters += m;
  s.stats[mode === 'gps' ? 'gpsMeters' : mode === 'steps' ? 'stepMeters' : 'strollMeters'] += m;

  const { light } = s;
  const { metersPerLight } = BALANCE.light;
  light.carryMeters += m * (full ? 1 : L.strollLightShare) * g.boost('light');
  const units = Math.floor(light.carryMeters / metersPerLight);
  if (units > 0) {
    light.carryMeters -= units * metersPerLight;
    g.light(units, 'walk');
  }
  if (light.current >= lightCap(s)) light.carryMeters = Math.min(light.carryMeters, metersPerLight - 1);

  g.xp(hundreds(before, s.stats.meters) * BALANCE.xp.per100m);

  const buddy = s.buddy ? s.creatures[s.buddy] : undefined;
  if (buddy) {
    const walked = buddy.buddyMeters;
    buddy.buddyMeters += m;
    buddy.sinceGlowUp += m;
    const units = hundreds(walked, buddy.buddyMeters);
    if (units > 0) g.love(buddy.uid, units * BALANCE.creature.lovePer100mBuddy);
  }

  if (full) countForGoals(g, m);
  // the way home shortens the trails too; whoever is found then waits for the next outing
  for (const t of s.trails) t.metersLeft = Math.max(0, t.metersLeft - m);
  if (!o.sunset) surprises(g, m, ring);
  g.advance({ type: 'walked', meters: m, mode, ring });
}

function countForGoals(g: Engine, m: number): void {
  const { s } = g;
  s.day.meters += m;
  for (const pot of s.pots) {
    if (!pot.seed || pot.seed.walked >= pot.seed.meters) continue;
    pot.seed.walked = Math.min(pot.seed.meters, pot.seed.walked + m);
    if (pot.seed.walked >= pot.seed.meters) g.events.push({ type: 'pot.ready', pot: pot.id });
  }
  walkGoals(g, m);
}

/** Three goals, then the round starts again. What is left at midnight is still there next Sunday. */
function walkGoals(g: Engine, m: number): void {
  const { walkGoal, profile } = g.s;
  const round = BALANCE.walkGoals[profile.ageBand];
  walkGoal.meters += m;
  for (let goal = round[walkGoal.reached]!; walkGoal.meters >= goal; goal = round[walkGoal.reached]!) {
    const index = walkGoal.reached;
    g.emit({ type: 'walk.goal', index, meters: goal });
    g.earn('buttons', BALANCE.reward.walkGoalButtons[index]!, 'walkGoal');
    walkGoal.reached = (index + 1) % round.length;
    if (!walkGoal.reached) walkGoal.meters -= goal;
  }
}

/**
 * Everybody who comes along begins a new hundred of numbers. So the tenth visitor of a day is the same one for the phone
 * and for the server, also when only one of them has accepted what the child did after the ninth. The first hundred of a day
 * belongs to the day that the family saw, and the numbers never go back: whoever was met while the clock ran ahead does not
 * come a second time when that day is really there.
 */
function newHundred(g: Engine): void {
  const { s } = g;
  const next = Math.floor((Math.max(s.nextUid, s.rng) - 1) / HUNDRED) + 1;
  const first = Math.max(daysBetween('1970-01-01', dayKey(g.seen)) * 1000 + 1, next) * HUNDRED;
  s.nextUid = Math.max(s.nextUid, first);
  s.rng = Math.max(s.rng, first);
}

/** Creatures, wells, trails and chime calls that appear because somebody walked. */
function surprises(g: Engine, m: number, ring: Ring): void {
  const { s } = g;
  showWaitingTrails(g);

  const passBy = (kind: 'walkby' | 'called', label: string, element?: ElementId): void => {
    const r = rollCreature(g.c, s, g.seen, ring, g.rng(label), element);
    if (r && (!r.eventId || g.isNearDay)) g.personal({ ...r, kind, ring, stay: 'passing' });
  };
  s.nextWalkBy -= m;
  if (s.nextWalkBy <= 0) {
    newHundred(g);
    s.nextWalkBy += BALANCE.spawn.walkByEveryM * g.rng('gap').range(0.85, 1.15);
    passBy('walkby', 'walkby');
  }
  if (s.chime) {
    s.chime.metersToNext -= m;
    if (s.chime.metersToNext <= 0) {
      s.chime.metersToNext += Math.max(L.walkStepM, s.chime.everyMeters);
      passBy('called', 'chime', s.chime.element);
    }
  }
  s.nextWell -= m;
  if (s.nextWell <= 0) {
    s.nextWell += BALANCE.well.walkWellEveryM;
    const n = s.nextUid++;
    const expiresAt = g.now + BALANCE.well.walkWellMinutes * MINUTE;
    s.walkWell = { id: `w${n.toString(36)}`, placeSeed: hash32(s.id, 'well', n), bornAt: g.now, expiresAt };
    g.events.push({ type: 'walkwell.spawn', id: s.walkWell.id });
  }
}

export function globePlace(g: Engine, cmd: CommandOf<'globe.place'>): void {
  const flavour = finite(cmd.flavour, 'flavour');
  if (!Number.isInteger(flavour) || flavour < 0 || flavour > 63) fail('invalid', 'flavour must be 0-63');
  if (flavour === g.s.flavour) return;
  g.useDaily('globe.place', L.globeMovesPerDay);
  g.s.flavour = flavour;
}
