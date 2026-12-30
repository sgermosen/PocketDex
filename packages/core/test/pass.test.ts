/** The Keeper Pass is thirty days with a walk: neither a fever nor a holiday uses up a day that somebody has paid for. */
import { describe, expect, it } from 'vitest';
import type { PlayerState } from '../src/index.ts';
import { BALANCE, DAY, HOUR, hasPass, MINUTE, migrate, SCHEMA_VERSION } from '../src/index.ts';
import { Play } from './support/play.ts';
import { toy } from './support/toy-content.ts';
import { brokenPromises } from './support/valid.ts';

const PASS = toy.offerById.get('pass')!.grants;
/** Somebody with a pass of so many days. Grown-ups have no quiet hours, so they may walk at midnight. */
function keeper(days: number, now?: string): Play {
  const p = new Play({ profile: { ageBand: 'adult' }, ...(now ? { now } : {}) });
  p.tick();
  return p.set((s) => void (s.passDays = days));
}
function walk(p: Play, meters = 400): void {
  p.outside();
  p.walk(meters);
  p.run({ type: 'outing.end' });
}

describe('a day of the pass', () => {
  it('is used up by a day with a walk, however long the pauses are', () => {
    const p = keeper(30);
    for (const pause of [1, 6, 1, 40]) {
      walk(p);
      p.wait(pause * DAY).tick();
    }
    expect(p.state.passDays).toBe(26);
    expect(hasPass(p.state)).toBe(true);
  });

  it('covers every walk of the same day', () => {
    const p = keeper(30);
    walk(p);
    p.wait(HOUR);
    walk(p);
    expect(p.state.passDays).toBe(29);
  });

  it('is not used up by a tap on Start, nor by the way to the front door', () => {
    const p = keeper(30);
    walk(p, 20);
    expect(p.state.passDays).toBe(30);
  });

  it('is not used up at home, neither by the joystick nor by somebody who came to the door', () => {
    const p = keeper(30).has('ride');
    for (let day = 0; day < 5; day++) {
      p.outside();
      p.walk(BALANCE.limits.strollMetersPerDay, { mode: 'stroll' });
      p.run({ type: 'outing.end' });
      p.wait(DAY);
    }
    p.outside();
    p.run({ type: 'item.use', item: 'ride' });
    p.run({
      type: 'purify.start',
      from: { kind: 'personal', id: p.state.personal.find((x) => x.atHome)!.id },
      mode: 'steps',
    });
    p.soothe();
    p.run({ type: 'outing.end' });
    // they were outings all the same, with their campfire
    expect(p.state.trail.outings).toBe(6);
    expect(p.state.passDays).toBe(30);
    expect(hasPass(p.state)).toBe(true);
  });

  it('is used up with the joystick by a child who cannot walk much, because that is its walk', () => {
    const p = keeper(30);
    p.asParent({ type: 'safety.update', patch: { gentle: true } });
    p.outside();
    p.walk(400, { mode: 'stroll' });
    p.run({ type: 'outing.end' });
    expect(p.state.passDays).toBe(29);
  });

  it('lasts until midnight, also the last one', () => {
    const p = keeper(1);
    walk(p);
    expect(p.state.passDays).toBe(0);
    expect(hasPass(p.state)).toBe(true);
    p.wait(HOUR);
    walk(p);
    expect(hasPass(p.state)).toBe(true);
    p.wait(DAY).tick();
    expect(hasPass(p.state)).toBe(false);
  });

  it('does not end in the middle of a walk past midnight', () => {
    const p = keeper(1, '2026-10-14T20:00:00Z');
    walk(p);
    p.wait(3 * HOUR + 30 * MINUTE);
    p.outside();
    p.walk(2000);
    expect(p.state.day.dayKey).toBe('2026-10-15');
    expect(hasPass(p.state)).toBe(true);
    p.run({ type: 'outing.end' });
    p.wait(DAY).tick();
    expect(hasPass(p.state)).toBe(false);
  });

  it('is one for a walk past midnight and the next one after breakfast', () => {
    const p = keeper(30, '2026-10-14T23:50:00Z');
    walk(p, 2000);
    expect(p.state.day.dayKey).toBe('2026-10-15');
    p.wait(9 * HOUR);
    walk(p);
    expect(p.state.passDays).toBe(29);
  });

  it('is counted for a walk that nobody has ended', () => {
    const p = keeper(30);
    p.outside();
    p.walk(400);
    p.wait(3 * DAY).tick();
    expect(p.state.outing).toBeNull();
    expect(p.state.passDays).toBe(29);
    // and the day on which it was found is a new one
    expect(p.state.day.pass).toBe(false);
  });

  it('is not used up twice by somebody who flies towards yesterday', () => {
    const p = keeper(30, '2026-10-14T01:00:00Z');
    walk(p);
    p.tz = -10 * 60;
    p.wait(8 * HOUR);
    walk(p);
    expect(p.state.passDays).toBe(29);
  });
});

describe('a purchase and a refund', () => {
  it('help at once, and the walk of today is the first day', () => {
    const p = new Play().outside();
    p.run({ type: 'sys.purchase', offer: 'pass', orderId: 'a' });
    expect(hasPass(p.state)).toBe(true);
    p.walk(400);
    p.run({ type: 'outing.end' });
    expect(p.state.passDays).toBe(29);
  });

  it('take back what is left, and nothing of another pass', () => {
    const p = keeper(60);
    walk(p);
    p.run({ type: 'sys.revoke', grants: PASS, reason: 'refund' });
    expect(p.state.passDays).toBe(29);
    expect(hasPass(p.state)).toBe(true);
    p.run({ type: 'sys.revoke', grants: PASS, reason: 'refund' });
    expect(p.state.passDays).toBe(0);
    expect(hasPass(p.state)).toBe(false);
  });
});

describe('a pass from before, when it ended on a date', () => {
  const old = (daysLeft: number): PlayerState => {
    const p = new Play();
    p.tick();
    const save = JSON.parse(JSON.stringify(p.state));
    delete save.passDays;
    delete save.day.pass;
    return { ...save, schema: 1, passUntil: save.updatedAt + daysLeft * DAY };
  };

  it('keeps the days that were left when the family played last, rounded up', () => {
    const next = migrate(old(11.2), toy);
    expect(next).toMatchObject({ schema: SCHEMA_VERSION, passDays: 12, day: { pass: false } });
    expect(next).not.toHaveProperty('passUntil');
    expect(brokenPromises(next, toy, next.updatedAt)).toEqual([]);
    expect(migrate(next, toy)).toEqual(next);
  });

  it('gives nothing to a pass that was over, or that never was', () => {
    expect(migrate(old(-3), toy).passDays).toBe(0);
    expect(migrate({ ...old(0), ...{ passUntil: 0 } }, toy).passDays).toBe(0);
    expect(hasPass(migrate(old(-3), toy))).toBe(false);
  });
});
