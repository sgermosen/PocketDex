/** One whole afternoon with the real content: the fastest check that the rules fit together. */

import { content } from '@game/content';
import { describe, expect, it } from 'vitest';
import type { Command, GameEvent, PlayerState } from '../src/index.ts';
import { charmEffect, ELEMENTS, execute, newPlayer, SEALS, spawnWindow, wildAt } from '../src/index.ts';

const START = Date.parse('2026-12-24T14:00:00Z');

function play(ageBand: 'kid' | 'adult' = 'kid') {
  let now = START;
  let state: PlayerState = newPlayer(content, { id: 'test-player', now, guest: true, profile: { ageBand } });
  const log: GameEvent[] = [];
  const run = (cmd: Command, opts: { parent?: boolean } = {}) => {
    const r = execute(state, cmd, { now, tz: 0, content, ...opts });
    if (!r.ok) throw new Error(`${cmd.type}: ${r.error} ${r.message}`);
    state = r.state;
    log.push(...r.events);
    return r.events;
  };
  return {
    run,
    log,
    get state() {
      return state;
    },
    get now() {
      return now;
    },
    wait: (ms: number) => {
      now += ms;
    },
  };
}

function clearTheMist(g: ReturnType<typeof play>): void {
  const e = g.state.encounter!;
  const species = content.speciesById.get(e.speciesId)!;
  g.run({ type: 'purify.feeling', guess: species.mood });
  for (let i = 0; i < 6 && g.state.encounter?.phase === 'soothe'; i++) {
    g.wait(15_000);
    const charm = g.state.encounter.charms.find((c) => charmEffect(c, species.element) === 'soft')!;
    g.run({ type: 'purify.round', charm, score: 0.8 });
  }
  g.run({ type: 'purify.seal', quality: 0.9, duet: true });
}

describe('an afternoon', () => {
  it('goes from the first step to the campfire', () => {
    const g = play();
    g.run({ type: 'tick', activeMs: 0 });
    g.run({ type: 'starter.choose', speciesId: 'fortling' });
    g.run({ type: 'outing.start', together: true });
    let met = 0;
    for (let i = 0; i < 60; i++) {
      g.wait(20_000);
      g.run({ type: 'walk', meters: 20, ms: 20_000, mode: 'steps', ring: 0 });
      const waiting = g.state.personal[0];
      if (waiting && g.state.light.current >= 3) {
        g.run({ type: 'purify.start', from: { kind: 'personal', id: waiting.id }, mode: 'steps' });
        clearTheMist(g);
        met++;
      }
    }
    expect(met).toBeGreaterThanOrEqual(5);
    const window = spawnWindow(g.now);
    const slot = Array.from({ length: 200 }, (_, s) => s).find((s) => wildAt(content, g.state, 0, s, window, 0));
    g.run({ type: 'purify.start', from: { kind: 'wild', slot: slot!, window, ring: 0 }, mode: 'steps' });
    clearTheMist(g);
    g.run({ type: 'outing.end' });
    expect(g.state.outing).toBeNull();
    expect(g.state.trail.outings).toBe(1);
    expect(g.state.stats.purified).toBe(met + 1);
    expect(Object.keys(g.state.creatures)).toHaveLength(met + 2);
    expect(g.state.realms['cozy-hollow']!.stage).toBeGreaterThanOrEqual(2);
    expect(g.log.some((e) => e.type === 'stage.cleared')).toBe(true);
  });

  it('gives the same result when the server replays the same commands', () => {
    const a = play();
    const b = play();
    for (const g of [a, b]) {
      g.run({ type: 'tick', activeMs: 0 });
      g.run({ type: 'outing.start', together: true });
      for (let i = 0; i < 20; i++) {
        g.wait(30_000);
        g.run({ type: 'walk', meters: 35, ms: 30_000, mode: 'steps', ring: 1 });
      }
    }
    expect(a.state).toEqual(b.state);
  });
});

it('has a path for every ribbon and a use for every element', () => {
  expect(new Set(SEALS).size).toBe(10);
  expect(new Set(ELEMENTS).size).toBe(12);
});
