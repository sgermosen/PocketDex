/** Light on the hero of a scene: the soft outline, the pearl skin of prismatic friends and the wrapping glow. */
import type { MaterialName } from '../look/materials.ts';
import { paint } from '../look/materials.ts';
import { sceneLight } from '../look/tone.ts';
import type { V3 } from '../math.ts';
import { ease, mix3 } from '../math.ts';
import { createRamp } from '../timeline.ts';

const QUIET: V3 = [0.16, 0.18, 0.24];

export function createHeroLight(hero: Extract<MaterialName, 'heroA' | 'heroB'>, prismatic: boolean) {
  const cover = createRamp(0);
  let glow: V3 = [1, 0.95, 0.82];
  let rim = QUIET;
  let extra: V3 = [0, 0, 0];
  let left = 0;
  return {
    /** How much of the body is made of light, 0-1. */
    cover,
    glowIn(color: string, strength = 1.5): void {
      glow = sceneLight(color).map((v) => v * strength) as V3;
    },
    /** The outline shines in this colour for a while. */
    flash(color: string, seconds: number, strength = 1.4): void {
      extra = sceneLight(color).map((v) => v * strength) as V3;
      left = seconds;
    },
    step(dt: number): void {
      left -= dt;
      const wish: V3 = left > 0 ? [QUIET[0] + extra[0], QUIET[1] + extra[1], QUIET[2] + extra[2]] : QUIET;
      rim = mix3(rim, wish, ease(0.16, dt));
      paint(hero, 'stage_rim', [...rim, prismatic ? 1 : 0]);
      paint(hero, 'stage_glow', [...glow, cover.step(dt)]);
    },
  };
}
export type HeroLight = ReturnType<typeof createHeroLight>;
