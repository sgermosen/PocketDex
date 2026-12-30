import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { astrayOf } from '../../src/stage/camera/seen.ts';
import { aheadOf, poseOf } from '../../src/stage/camera/shots.ts';
import type { V3 } from '../../src/stage/math.ts';

const STAGE = join(import.meta.dirname, '../../src/stage');
/**
 * The Android half of the engine only remembers a new place for these, and uses it when some property of theirs changes: the camera stood still
 * on the whole walk, and in the meeting it looked from where the globe had left it. The iPhone and the browser move them at once, so no picture of
 * theirs can show it.
 */
const DEAF = ['ViroCamera', 'ViroOrbitCamera', 'ViroOmniLight', 'ViroSpotLight', 'ViroSpatialSound', 'ViroSoundField'];
const tags = globSync('**/*.tsx', { cwd: STAGE }).flatMap((file) =>
  [...readFileSync(join(STAGE, file), 'utf8').matchAll(/<(Viro\w+)([^<]*?)\/?>/g)].map(([, name = '', given = '']) => ({
    file,
    name,
    given,
  })),
);

describe('what the frame loop moves', () => {
  it('is never a camera, a light or a sound: whoever wants to move one moves the node around it', () => {
    const wrong = tags.filter(({ name, given }) => DEAF.includes(name) && /\bref=/.test(given));
    expect(wrong.map(({ file, name }) => `${file}: <${name} ref>`)).toEqual([]);
  });

  it('carries the camera of the stage', () => {
    const root = readFileSync(join(STAGE, 'Root.tsx'), 'utf8');
    expect(root).toMatch(/<ViroNode ref=\{camera\}>\s*<ViroCamera active fieldOfView=\{fov\} \/>\s*<\/ViroNode>/);
    expect(tags.filter(({ name }) => name === 'ViroCamera')).toHaveLength(1);
  });
});

describe('asking the engine where its camera stands', () => {
  const screen = { width: 411, height: 914 };
  const shot = (yaw: number, pitch: number, distance: number) =>
    poseOf({ target: [0, 0.5, 0], yaw, pitch, distance, fov: 36 }, screen);
  const seenFrom = (pose: { position: V3; rotation: V3 }) => ({
    position: pose.position,
    forward: aheadOf(pose.rotation),
  });

  it('knows which way a camera looks: at its target', () => {
    for (const [yaw, pitch] of [
      [0, 9],
      [70, 32],
      [-140, 50],
    ] as const) {
      const { position, rotation } = shot(yaw, pitch, 4);
      const ahead = aheadOf(rotation);
      const there = position.map((part, i) => part + ahead[i]! * 4);
      expect(there[0]).toBeCloseTo(0, 6);
      expect(there[1]).toBeCloseTo(0.5, 6);
      expect(there[2]).toBeCloseTo(0, 6);
    }
  });

  it('finds the camera that has listened in its place, and the one that has not far away', () => {
    const home = shot(0, 9, 4);
    const listened = astrayOf(home, seenFrom(home));
    expect(listened.metres).toBeCloseTo(0, 6);
    expect(listened.degrees).toBeCloseTo(0, 3);
    // the meeting as the first Android app drew it: the camera was still where one looks at the whole globe from
    const globe = astrayOf(home, seenFrom(shot(70, 32, 4)));
    expect(globe.metres).toBeGreaterThan(3);
    expect(globe.degrees).toBeGreaterThan(60);
    // only turned
    expect(astrayOf(home, { position: home.position, forward: [0, 0, -1] }).degrees).toBeCloseTo(9, 3);
  });
});
