import { beforeEach, describe, expect, it } from 'vitest';
import { createAwake, QUIET_MS } from '../../src/nav/awake.ts';
import { ManualTime } from '../support/time.ts';

const MINUTE = 60_000;

describe('the light of the screen', () => {
  let time: ManualTime;
  /** The clock of the phone is wrong by so much, until the server corrects it. */
  let ahead: number;
  let light: boolean[];
  let awake: ReturnType<typeof createAwake>;

  beforeEach(() => {
    time = new ManualTime();
    ahead = 0;
    light = [];
    awake = createAwake({ set: (on) => light.push(on), now: () => time.now + ahead, timers: time });
  });

  it('stays on from the first wish to the end of the last one', () => {
    const walk = awake.wish();
    const meeting = awake.wish();
    expect(light).toEqual([true]);
    walk.end();
    expect(light).toEqual([true]);
    meeting.end();
    expect(light).toEqual([true, false]);
    expect(time.waiting).toBe(0);
  });

  it('never goes off between two screens: the new one comes before the old one has gone', async () => {
    let screen = awake.wish();
    for (let i = 0; i < 6; i++) {
      await time.pass(2 * MINUTE);
      const next = awake.wish();
      await time.pass(200);
      screen.end();
      screen = next;
    }
    expect(light).toEqual([true]);
  });

  it('goes off when a screen says twice that it has gone, but not for the others', () => {
    const one = awake.wish();
    const other = awake.wish();
    one.end();
    one.end();
    expect(light).toEqual([true]);
    other.end();
    expect(light).toEqual([true, false]);
  });

  it('goes off after five minutes of silence, and comes back with a touch', async () => {
    awake.wish();
    await time.pass(QUIET_MS - 1);
    expect(light).toEqual([true]);
    await time.pass(1);
    expect(light).toEqual([true, false]);
    awake.touched();
    expect(light).toEqual([true, false, true]);
    await time.pass(QUIET_MS);
    expect(light).toEqual([true, false, true, false]);
  });

  it('counts the five minutes from the last touch', async () => {
    awake.wish();
    await time.pass(4 * MINUTE);
    awake.touched();
    await time.pass(4 * MINUTE);
    expect(light).toEqual([true]);
    await time.pass(MINUTE);
    expect(light).toEqual([true, false]);
  });

  it('stays on for a whole hour of walking without a touch', async () => {
    awake.wish();
    for (let second = 0; second < 3_600; second++) {
      time.now += 1_000;
      awake.touched();
    }
    await time.pass(0);
    expect(light).toEqual([true]);
    // the steps come many times a second: they must not leave a pile of timers behind
    expect(time.waiting).toBe(1);
  });

  it('leaves the phone alone while no screen wishes for light', async () => {
    awake.touched();
    awake.wish().end();
    awake.touched();
    await time.pass(QUIET_MS);
    expect(light).toEqual([true, false]);
    expect(time.waiting).toBe(0);
  });

  it('does not burn for hours because the clock was set back', async () => {
    ahead = 180 * MINUTE;
    awake.wish();
    await time.pass(MINUTE);
    ahead = 0;
    await time.pass(2 * QUIET_MS);
    expect(light).toEqual([true, false]);
  });
});
