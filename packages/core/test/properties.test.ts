/** Whatever a family taps, the state stays valid, and the server comes to the same result as the phone. */
import { describe, expect, it } from 'vitest';
import type { GameContent, PlayerState } from '../src/index.ts';
import { AGE_BANDS, DAY, execute, migrate, newPlayer, Rng } from '../src/index.ts';
import { Play } from './support/play.ts';
import { later, likelyCommand, spoiled } from './support/random-play.ts';
import { toy } from './support/toy-content.ts';
import { brokenPromises } from './support/valid.ts';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
/** Milliseconds for a busy build machine. On a quiet one these tests take two seconds. */
const SLOW = 60_000;

interface Report {
  accepted: Map<string, number>;
  refused: Map<string, number>;
}

const ZONES = [-480, 0, 60, 330, 780];
const startOf = (seed: number) => {
  const rng = new Rng(seed);
  return {
    now: Date.parse('2026-12-10T08:00:00Z') + Math.floor(rng.range(0, 30)) * DAY,
    tz: rng.pick(ZONES),
    guest: rng.chance(0.7),
    ageBand: rng.pick(AGE_BANDS),
  };
};

function wildFamily(seed: number, commands: number, content: GameContent, report: Report): Play {
  const { ageBand, ...start } = startOf(seed);
  const rng = new Rng(seed * 7919);
  const p = new Play({ content, id: `family-${seed}`, ...start, profile: { ageBand } });
  if (!p.state.guest) p.run({ type: 'sys.seeds', seeds: { '2026-12-24': 5, '2026-12-25': 6, '2026-12-26': 7 } });
  for (let i = 0; i < commands; i++) {
    p.wait(Math.round(later(p, rng)));
    if (rng.chance(0.005)) p.tz = rng.pick(ZONES);
    p.parent = rng.chance(0.5);
    const likely = likelyCommand(p, rng);
    const strange = rng.chance(0.12);
    const cmd = clone(strange ? spoiled(likely, rng) : likely);
    const before = p.state;
    const text = i % 10 === 0 ? JSON.stringify(before) : '';
    const r = execute(before, cmd, p.ctx);
    if (text && JSON.stringify(before) !== text) throw new Error(`${cmd.type} changed the old state`);
    if (!r.ok) {
      report.refused.set(r.error, (report.refused.get(r.error) ?? 0) + 1);
      // "unknown" means that a rule fell over something it did not expect
      if (!strange && r.error === 'unknown') throw new Error(`${JSON.stringify(cmd)}: ${r.message}`);
      continue;
    }
    report.accepted.set(cmd.type, (report.accepted.get(cmd.type) ?? 0) + 1);
    const { content: _, ...when } = p.ctx;
    p.tape.push({ cmd, ctx: when });
    p.state = r.state;
    // what comes from the server or from a grown-up does not tidy up, so look at the state after the next tick
    const quiet = cmd.type.startsWith('sys.') || cmd.type === 'safety.update';
    const next = quiet ? execute(p.state, { type: 'tick', activeMs: 0 }, p.ctx) : r;
    const broken = next.ok ? brokenPromises(next.state, content, p.now) : [`the next tick says ${next.error}`];
    if (broken.length) throw new Error(`Family ${seed}, command ${i} ${JSON.stringify(cmd)}: ${broken.join(', ')}`);
  }
  return p;
}

describe('random families', () => {
  const report: Report = { accepted: new Map(), refused: new Map() };
  const families: Play[] = [];

  it(
    'never break a promise of the state',
    () => {
      for (let seed = 1; seed <= 14; seed++) families.push(wildFamily(seed, 450, toy, report));
      expect(families.reduce((n, p) => n + p.tape.length, 0)).toBeGreaterThan(2000);
    },
    SLOW,
  );

  it('really try everything', () => {
    const { accepted, refused } = report;
    for (const type of [
      'tick',
      'walk',
      'outing.start',
      'outing.end',
      'outing.extend',
      'purify.start',
      'purify.feeling',
      'purify.round',
      'purify.seal',
      'well.open',
      'creature.buddy',
      'creature.team',
      'creature.feed',
      'creature.level',
      'creature.glowup',
      'creature.release',
      'pot.plant',
      'pot.open',
      'item.use',
      'quest.claim',
      'quest.swap',
      'stage.bonus',
      'match.finish',
      'shop.buy',
      'wardrobe.equip',
      'talk',
      'sys.grant',
      'sys.match',
      'sys.family',
      'sys.purchase',
      'sys.trade',
      'starter.choose',
      'profile.update',
      'safety.update',
      'realm.select',
    ]) {
      expect(accepted.get(type) ?? 0, type).toBeGreaterThan(0);
    }
    for (const code of [
      'notEnoughMoney',
      'notEnoughItems',
      'dailyCap',
      'notReady',
      'invalid',
      'notFound',
      'noOuting',
      'quietHours',
      'alreadyClaimed',
      'busy',
    ]) {
      expect(refused.get(code) ?? 0, code).toBeGreaterThan(0);
    }
  });

  it('are the same after a trip through JSON', () => {
    for (const p of families) {
      expect(clone(p.state)).toEqual(p.state);
      expect(migrate(clone(p.state), toy)).toEqual(p.state);
    }
  });

  it(
    'give the same state when the server plays the tape again',
    () => {
      for (const [i, p] of families.entries()) {
        const { id, createdAt: now, guest } = p.state;
        let state: PlayerState = newPlayer(toy, { id, now, guest, profile: { ageBand: startOf(i + 1).ageBand } });
        for (const { cmd, ctx } of p.tape) {
          const r = execute(state, cmd, { ...ctx, content: toy });
          if (!r.ok) throw new Error(`${cmd.type} was accepted by the phone, the server says ${r.error}`);
          state = r.state;
          // the server loads the state from its database now and then
          if (state.seq % 25 === 0) state = clone(state);
        }
        expect(state).toEqual(p.state);
      }
    },
    SLOW,
  );
});
