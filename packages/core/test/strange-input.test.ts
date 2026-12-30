/** Typed but strange: negative and huge numbers, NaN, ids that nobody knows, names that JavaScript reserves. */
import { describe, expect, it } from 'vitest';
import type { Command, PlayerState } from '../src/index.ts';
import { execute } from '../src/index.ts';
import { busy, examples } from './support/examples.ts';
import type { Play } from './support/play.ts';
import { toy } from './support/toy-content.ts';
import { brokenPromises } from './support/valid.ts';

const NUMBERS = [Number.NaN, Infinity, -Infinity, -1, -0, 0, 0.5, 1e6, 2 ** 31, 2 ** 53, 1e308, 5e-324];
const TEXTS = [
  '',
  ' ',
  '__proto__',
  'constructor',
  'toString',
  'hasOwnProperty',
  'length',
  '0',
  'x'.repeat(10_000),
  '\u0000',
  '😀',
];

type Loose = Record<string, unknown>;
/** Every copy of a command in which one value was swapped for a strange one of the same type. */
function* variants(cmd: Command): Generator<Command> {
  const paths: string[][] = [];
  const collect = (v: unknown, path: string[]): void => {
    if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) collect(x, [...path, k]);
    else if (path.join() !== 'type') paths.push(path);
  };
  collect(cmd, []);
  for (const path of paths.slice(0, 40)) {
    const old = path.reduce<unknown>((o, k) => (o as Loose)[k], cmd);
    for (const strange of typeof old === 'number' ? NUMBERS : typeof old === 'string' ? TEXTS : [!old]) {
      const copy = JSON.parse(JSON.stringify(cmd)) as Loose;
      const parent = path.slice(0, -1).reduce<Loose>((o, k) => o[k] as Loose, copy);
      parent[path.at(-1)!] = strange;
      yield copy as unknown as Command;
    }
  }
}

const parentCtx = (p: Play) => ({ ...p.ctx, parent: true });
const checked = (state: PlayerState, p: Play): string[] => {
  const r = execute(state, { type: 'tick', activeMs: 0 }, p.ctx);
  return r.ok ? brokenPromises(r.state, toy, p.now) : [`the next tick says ${r.error}`];
};

describe('strange input', () => {
  const all = examples();

  it('the examples themselves work, apart from those that only show a refusal', () => {
    const refused = all.flatMap(([p, cmd]) => {
      const r = execute(p.state, cmd, parentCtx(p));
      return r.ok ? [] : [`${cmd.type}${'item' in cmd ? ` ${cmd.item}` : ''}: ${r.error}`];
    });
    expect(refused).toEqual([
      'pot.open: notReady',
      'item.use ride: notReady',
      'item.use apple: invalid',
      'item.use berry: invalid',
      'item.use seed-small: invalid',
      'item.use moon-button: invalid',
      'item.use key: notReady',
      'quest.claim: notReady',
      'realm.select: locked',
    ]);
  });

  it('is answered with an error or cut to size, and never leaves a broken state', () => {
    let tried = 0;
    for (const [p, cmd] of all) {
      for (const variant of variants(cmd)) {
        tried++;
        const what = () =>
          JSON.stringify(variant, (_, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)).slice(
            0,
            300,
          );
        const r = execute(p.state, variant, parentCtx(p));
        if (!r.ok) {
          expect(r.error, `${what()}: ${r.message}`).not.toBe('unknown');
          continue;
        }
        expect(checked(r.state, p), what()).toEqual([]);
      }
    }
    expect(tried).toBeGreaterThan(700);
  });

  it('nothing at all is refused as well', () => {
    const p = busy();
    const before = JSON.stringify(p.state);
    for (const [, cmd] of all) {
      const r = execute(p.state, { type: cmd.type } as Command, parentCtx(p));
      if (r.ok) expect(checked(r.state, p), cmd.type).toEqual([]);
    }
    for (const rubbish of [
      {},
      { type: '__proto__' },
      { type: 'constructor' },
      { type: 5 },
      { type: 'sys.' },
      null,
      undefined,
      [],
      'tick',
      7,
    ]) {
      expect(execute(p.state, rubbish as unknown as Command, p.ctx)).toMatchObject({ ok: false, error: 'unknown' });
    }
    expect(JSON.stringify(p.state)).toBe(before);
  });

  it('does not reach into the prototype of anything', () => {
    const p = busy();
    for (const [q, cmd] of all) for (const variant of variants(cmd)) execute(q.state, variant, parentCtx(q));
    expect(Object.keys(Object.prototype)).toEqual([]);
    expect(({} as Loose)['seen']).toBeUndefined();
    expect(p.refused({ type: 'creature.feed', uid: '__proto__', item: 'apple' })).toBe('notFound');
    expect(p.refused({ type: 'item.use', item: 'constructor' })).toBe('notFound');
    expect(p.refused({ type: 'talk', speciesId: 'constructor' })).toBe('notFound');
    expect(p.refused({ type: 'stage.bonus', stage: '__proto__' })).toBe('notFound');
  });
});
