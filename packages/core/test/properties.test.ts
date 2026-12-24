/** Whatever a family taps, the state stays valid, and the server comes to the same result as the phone. */
import { describe, expect, it } from 'vitest';
import type { GameContent, PlayerState } from '../src/index.ts';
import { AGE_BANDS, DAY, execute, migrate, newPlayer, Rng } from '../src/index.ts';
import { Play } from './support/play.ts';
import { likelyCommand, later, spoiled } from './support/random-play.ts';
import { toy } from './support/toy-content.ts';
import { brokenPromises } from './support/valid.ts';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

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
    if (text) expect(JSON.stringify(before), 'the old state is never touched').toBe(text);
    if (!r.ok) {
      report.refused.set(r.error, (report.refused.get(r.error) ?? 0) + 1);
      // "unknown" means that a rule fell over something it did not expect
      if (!strange) expect(r.error, `${JSON.stringify(cmd)}: ${r.message}`).not.toBe('unknown');
      continue;
    }
    report.accepted.set(cmd.type, (report.accepted.get(cmd.type) ?? 0) + 1);
    const { content: _, ...when } = p.ctx;
    p.tape.push({ cmd, ctx: when });
    p.state = r.state;
    if (i % 5 && !cmd.type.startsWith('sys.')) continue;
    const checked = execute(p.state, { type: 'tick', activeMs: 0 }, p.ctx);
    expect(checked.ok).toBe(true);
    if (checked.ok) expect(brokenPromises(checked.state, content, p.now), JSON.stringify(cmd)).toEqual([]);
  }
  return p;
}

describe('random families', () => {
  const report: Report = { accepted: new Map(), refused: new Map() };
  const families: Play[] = [];

  it('never break a promise of the state', () => {
    for (let seed = 1; seed <= 24; seed++) families.push(wildFamily(seed, 400, toy, report));
    expect(families.reduce((n, p) => n + p.tape.length, 0)).toBeGreaterThan(3000);
  });

  it('really try everything', () => {
    const { accepted, refused } = report;
    for (const type of [
      'tick', 'walk', 'outing.start', 'outing.end', 'outing.extend', 'purify.start', 'purify.feeling', 'purify.round', 'purify.seal', 'well.open',
      'creature.buddy', 'creature.team', 'creature.feed', 'creature.level', 'creature.glowup', 'creature.release', 'pot.plant', 'pot.open',
      'item.use', 'quest.claim', 'quest.dailyBonus', 'stage.bonus', 'match.finish', 'shop.buy', 'wardrobe.equip', 'talk', 'sys.grant',
      'sys.match', 'sys.family', 'sys.purchase', 'sys.trade', 'starter.choose', 'profile.update', 'safety.update', 'realm.select',
    ]) {
      expect(accepted.get(type) ?? 0, type).toBeGreaterThan(0);
    }
    for (const code of ['notEnoughMoney', 'notEnoughItems', 'dailyCap', 'notReady', 'invalid', 'notFound', 'noOuting', 'quietHours', 'alreadyClaimed', 'busy']) {
      expect(refused.get(code) ?? 0, code).toBeGreaterThan(0);
    }
  });

  it('are the same after a trip through JSON', () => {
    for (const p of families) {
      expect(clone(p.state)).toEqual(p.state);
      expect(migrate(clone(p.state), toy)).toEqual(p.state);
    }
  });

  it('give the same state when the server plays the tape again', () => {
    for (const [i, p] of families.entries()) {
      const { id, createdAt: now, guest } = p.state;
      let state: PlayerState = newPlayer(toy, { id, now, guest, profile: { ageBand: startOf(i + 1).ageBand } });
      for (const { cmd, ctx } of p.tape) {
        const r = execute(clone(state), clone(cmd), { ...ctx, content: toy });
        expect(r.ok, cmd.type).toBe(true);
        if (r.ok) state = r.state;
      }
      expect(state).toEqual(p.state);
    }
  });
});
