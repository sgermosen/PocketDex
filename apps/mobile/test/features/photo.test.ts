import type { Creature, PlayerState } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import { describe, expect, it } from 'vitest';
import { FRAMES, frameMarks } from '../../src/features/photo/frames.ts';
import type { PaintedFriend } from '../../src/features/photo/painted.ts';
import { keeperSpot, paintedLayers, spotsOf } from '../../src/features/photo/painted.ts';
import type { Sticker } from '../../src/features/photo/picture.ts';
import {
  cornerOf,
  guestsFor,
  invite,
  MOST_STICKERS,
  marksOf,
  move,
  nextPose,
  peel,
  reframe,
  reshape,
  resize,
  SIZES,
  STICKERS,
  shelfOf,
  stick,
  windowOf,
} from '../../src/features/photo/picture.ts';
import { PODIUM } from '../../src/stage/clay/podium.ts';
import type { Size } from '../../src/stage/scenes/photo-group.ts';
import { groundOf, groupOf, KEEPER } from '../../src/stage/scenes/photo-group.ts';

type Friends = Pick<PlayerState, 'creatures' | 'team' | 'buddy'>;
const player = (uids: string[], team: string[] = [], buddy: string | null = null): Friends => ({
  creatures: Object.fromEntries(uids.map((uid) => [uid, { uid, favourite: uid === 'loved' } as Creature])),
  team,
  buddy,
});

describe('who is on the picture', () => {
  it('are those who were asked for, as long as they are still here', () => {
    expect(guestsFor(['b', 'gone', 'a'], player(['a', 'b', 'c'], ['c']))).toEqual(['b', 'a']);
  });
  it('are buddy and team when nobody was asked for, or all of them are gone', () => {
    const friends = player(['a', 'b', 'c', 'd'], ['a', 'b', 'c'], 'b');
    expect(guestsFor(undefined, friends)).toEqual(['b', 'a', 'c']);
    expect(guestsFor(['gone'], friends)).toEqual(['b', 'a', 'c']);
  });
  it('are never more than three, and nobody comes twice', () => {
    expect(guestsFor(['a', 'a', 'b', 'c', 'd'], player(['a', 'b', 'c', 'd']))).toEqual(['a', 'b', 'c']);
  });
  it('is somebody, as long as there is anybody', () => {
    expect(guestsFor(undefined, player(['x', 'y'], ['gone'], 'gone'))).toEqual(['x']);
    expect(guestsFor(undefined, player([]))).toEqual([]);
  });
  it('a name that every object knows is nobody', () => {
    expect(guestsFor(['constructor'], player([]))).toEqual([]);
  });

  it('a fourth takes the place of the first', () => {
    expect(invite(['a', 'b', 'c'], 'd')).toEqual(['b', 'c', 'd']);
  });
  it('a touch sends somebody away again, but never the last one', () => {
    expect(invite(['a', 'b'], 'a')).toEqual(['b']);
    expect(invite(['b'], 'b')).toEqual(['b']);
  });
  it('the shelf begins with those on the picture, and everybody lies on it once', () => {
    const friends = player(['a', 'b', 'loved', 'c'], ['c', 'gone'], 'b');
    expect(shelfOf(friends, ['a'])).toEqual(['a', 'b', 'c', 'loved']);
  });
  it('four poses come one after the other', () => {
    const seen = ['idle'];
    for (let i = 0; i < 4; i++) seen.push(nextPose(seen[i] as 'idle'));
    expect(seen).toEqual(['idle', 'wave', 'happy', 'sleep', 'idle']);
  });
});

describe('the window', () => {
  it.each([
    ['small', 320, 226],
    ['phone', 390, 480],
    ['wide', 430, 560],
    ['tablet', 820, 760],
  ])('is as large as the free middle allows: %s', (_, width, height) => {
    const box = windowOf({ width, height });
    const tall = box.height / box.width;
    expect(tall).toBeGreaterThanOrEqual(1);
    expect(tall).toBeLessThanOrEqual(1.25);
    expect(box.x).toBeGreaterThanOrEqual(8);
    expect(box.y).toBeGreaterThanOrEqual(8);
    expect(box.x * 2 + box.width).toBeLessThanOrEqual(width + 1);
    expect(box.y * 2 + box.height).toBeLessThanOrEqual(height + 1);
    // one of the edges stands in its way
    expect(box.x <= 22 || box.y <= 10).toBe(true);
  });
  it('is nothing as long as there is no room', () => {
    expect(windowOf({ width: 0, height: 0 })).toMatchObject({ width: 0, height: 0 });
  });
});

describe('stickers', () => {
  const TALL = 1.2;
  const glue = (count: number, framed = false, tall = TALL): Sticker[] => {
    let all: Sticker[] = [];
    for (let i = 0; i < count; i++) all = stick(all, STICKERS[i % STICKERS.length]!, tall, framed);
    return all;
  };
  it('begin in the sky, and leave the faces and what lies in front of the feet for last', () => {
    const all = glue(MOST_STICKERS);
    expect(all.slice(0, 5).map((one) => cornerOf(one, TALL))).toEqual([
      'topLeft',
      'topRight',
      'top',
      'middleLeft',
      'middleRight',
    ]);
    for (const { x, y } of all) expect(Math.hypot(x - 0.5, y - TALL / 2)).toBeGreaterThan(0.33);
  });
  it.each([
    [false, 1],
    [false, 1.25],
    [true, 1],
    [true, 1.25],
  ])('do not lie on each other, in a frame: %s, %s high', (framed, tall) => {
    const all = glue(MOST_STICKERS, framed, tall);
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(SIZES[0]);
  });
  it('leave the corners to the frame when there is one', () => {
    // the hearts in the corners reach 17 hundredths into the picture
    for (const { x, y, size } of glue(2, true, 1)) {
      expect(Math.min(x, 1 - x) - size / 2).toBeGreaterThan(0.12);
      expect(y - size / 2).toBeGreaterThan(0.12);
    }
  });
  it('make room for a frame and come back when it goes, but what a child has moved stays', () => {
    const all = move(glue(3), '2', { x: -0.1, y: 0.2 }, TALL);
    const framed = reframe(all, TALL, true);
    expect(framed[0]!.x).toBeGreaterThan(all[0]!.x);
    expect(framed[1]).toEqual(all[1]);
    const back = reframe(framed, TALL, false);
    for (const [i, one] of all.entries()) {
      expect(back[i]!.x).toBeCloseTo(one.x);
      expect(back[i]!.y).toBeCloseTo(one.y);
    }
  });
  it('keep their places when the picture gets another shape', () => {
    const all = glue(MOST_STICKERS);
    const back = reshape(reshape(all, TALL, 1), 1, TALL);
    for (const [i, one] of all.entries()) expect(Math.abs(back[i]!.y - one.y)).toBeLessThan(0.02);
    expect(reshape(all, TALL, 1).map((one) => cornerOf(one, 1))).toEqual(all.map((one) => cornerOf(one, TALL)));
  });
  it('a ninth makes the oldest one go, and takes its place', () => {
    const [oldest, ...others] = glue(MOST_STICKERS);
    const all = stick([oldest!, ...others], 'heart', TALL);
    expect(all).toHaveLength(MOST_STICKERS);
    expect(all.map(({ id }) => id)).toEqual([...others.map(({ id }) => id), '9']);
    expect(cornerOf(all[7]!, TALL)).toBe('topLeft');
  });
  it('stay on the picture, however hard they are pushed', () => {
    const [one] = glue(1);
    for (const by of [
      { x: 9, y: 9 },
      { x: -9, y: -9 },
    ]) {
      const { x, y, size } = move([one!], '1', by, TALL)[0]!;
      expect(x).toBeGreaterThanOrEqual(size / 2);
      expect(x).toBeLessThanOrEqual(1 - size / 2);
      expect(y).toBeGreaterThanOrEqual(size / 2);
      expect(y).toBeLessThanOrEqual(TALL - size / 2);
    }
  });
  it('have three sizes, one after the other, and a big one in the corner stays on the picture', () => {
    let all = move(glue(1), '1', { x: -1, y: -1 }, TALL);
    const seen: number[] = [];
    for (let i = 0; i < 3; i++) {
      all = resize(all, '1', TALL);
      seen.push(all[0]!.size);
      expect(all[0]!.x).toBeGreaterThanOrEqual(all[0]!.size / 2);
    }
    expect(seen).toEqual([SIZES[1], SIZES[2], SIZES[0]]);
  });
  it('come off again', () => {
    expect(peel(glue(3), '2').map(({ id }) => id)).toEqual(['1', '3']);
  });
});

describe('what is drawn on top', () => {
  it.each(FRAMES)('the frame "%s" is drawn on both shapes, and knows no broken number', (id) => {
    for (const tall of [1, 1.25]) {
      const text = JSON.stringify(frameMarks(id, tall, '#3f9d8a'));
      expect(text).not.toMatch(/NaN|undefined|null|Infinity/);
      expect(text.length > 2).toBe(id !== 'none');
    }
  });
  it('the stickers lie on the frame', () => {
    const only = frameMarks('felt', 1, '#3f9d8a').length;
    const all = marksOf('felt', stick([], 'heart', 1), 1, '#3f9d8a');
    expect(all.length).toBeGreaterThan(only);
    expect(all[only]!.place).toBeDefined();
  });
});

describe('the painted hill', () => {
  const theme = { sky: ['#4f5fae', '#f1b980'], ground: '#e0a060', groundAlt: '#d79a6a', accent: '#e4574c' };
  const friend = (key: string, more: Partial<PaintedFriend> = {}): PaintedFriend => ({
    key,
    picture: { uri: key },
    height: 1,
    pose: 'idle',
    ...more,
  });
  const layers = (friends: PaintedFriend[], waves: number | null = null) =>
    paintedLayers(theme as never, 1.2, friends, waves === null ? null : { avatar: DEFAULT_AVATAR, waves });

  it('shows everybody once, whoever stands in front last', () => {
    const seen = layers([friend('a'), friend('b'), friend('c')]).flatMap((one) =>
      one.kind === 'image' ? [one.key] : [],
    );
    expect(seen).toEqual(['c', 'a', 'b']);
  });
  it('somebody who shimmers has lights around, right above its own picture', () => {
    const plain = layers([friend('a')]);
    const shining = layers([friend('a', { prismatic: true })]);
    expect(shining).toHaveLength(plain.length + 1);
    expect(shining.at(-2)).toMatchObject({ kind: 'image', key: 'a' });
    expect(shining.at(-1)).toMatchObject({ kind: 'marks' });
  });
  it('the keeper answers every greeting, and can be touched where its face is', () => {
    const [still, once, twice, thrice] = [0, 1, 2, 3].map((waves) => JSON.stringify(layers([friend('a')], waves)));
    expect(new Set([still, once, twice]).size).toBe(3);
    expect(thrice).toBe(still);
    for (const friends of [0, 1, 2, 3]) {
      const { x, y, size } = keeperSpot(friends, 1.2);
      expect(x).toBeGreaterThan(0.1);
      expect(y - size / 2).toBeGreaterThan(0);
    }
    expect(spotsOf([friend('a')], 1.2)[0]).toMatchObject({ x: 0.5 });
  });
});

describe('who stands where', () => {
  const SIZE: Record<string, Size> = {
    tiny: { tall: 0.8, wide: 0.8 },
    normal: { tall: 1, wide: 1 },
    big: { tall: 1.2, wide: 1.2 },
    thin: { tall: 1.2, wide: 0.84 },
    broad: { tall: 0.8, wide: 1.16 },
  };
  const names = Object.keys(SIZE);
  const groups = [
    ...names.map((a) => [a]),
    ...names.flatMap((a) => names.map((b) => [a, b])),
    ...names.flatMap((a) => names.flatMap((b) => names.map((c) => [a, b, c]))),
  ];
  /** Farther away is smaller and nearer to the middle, seen from about where the camera stands. */
  const AWAY = 5.5;
  const seen = (x: number, z: number): number => (x * AWAY) / (AWAY - z);

  it.each([false, true])('the middle third of everybody is free, with the keeper: %s', (keeper) => {
    for (const group of groups) {
      const sizes = group.map((name) => SIZE[name]!);
      const { friends, keeper: own, width } = groupOf(sizes, keeper);
      const all = [
        ...friends.map((place, i) => ({ ...place, wide: sizes[i]!.wide })),
        ...(own ? [{ ...own, wide: KEEPER.wide }] : []),
      ];
      expect(all).toHaveLength(group.length + (keeper ? 1 : 0));
      for (const back of all)
        for (const front of all) {
          if (front.at.z <= back.at.z) continue;
          const [from, to] = [-1, 1].map((side) => seen(back.at.x + (side * back.wide) / 6, back.at.z)) as [
            number,
            number,
          ];
          const [left, right] = [-1, 1].map((side) => seen(front.at.x + (side * front.wide) / 2, front.at.z)) as [
            number,
            number,
          ];
          expect(right <= from || left >= to, `${group.join()} ${JSON.stringify({ from, to, left, right })}`).toBe(
            true,
          );
        }
      for (const { at, wide } of all) expect(Math.abs(at.x) + wide / 2).toBeLessThanOrEqual(width / 2 + 1e-9);
    }
  });
  it('of three the tallest stands on the podium, and of equal ones the one who came last', () => {
    const { friends } = groupOf([SIZE.big!, SIZE.normal!, SIZE.tiny!], false);
    expect(friends.map(({ raised }) => raised)).toEqual([PODIUM.height, 0, 0]);
    const same = groupOf([SIZE.normal!, SIZE.normal!, SIZE.normal!], false);
    expect(same.friends.map(({ raised }) => raised)).toEqual([0, 0, PODIUM.height]);
    expect(same.friends[0]!.at.x).toBeLessThan(same.friends[1]!.at.x);
  });
  it('the ground is as high as the podium where it stands, and flat for everybody else', () => {
    const group = groupOf([SIZE.big!, SIZE.normal!, SIZE.tiny!], true);
    const ground = groundOf(group);
    for (const { at, raised } of [...group.friends, group.keeper!]) expect(ground(at.x, at.z)).toBeCloseTo(raised, 2);
  });
  it('the keeper alone stands in the middle', () => {
    expect(groupOf([], true).keeper?.at).toMatchObject({ x: 0, z: 0, yaw: 0 });
  });
});
