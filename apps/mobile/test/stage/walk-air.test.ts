/** The air of a walk: hills far away stand out from the ground, and a meeting keeps the warm air of its globe. */
import { rawContent } from '@game/content';
import { describe, expect, it } from 'vitest';
import { outdoors } from '../../src/stage/look/moods.ts';

const blueOverRed = (hex: string): number =>
  Number.parseInt(hex.slice(5, 7), 16) - Number.parseInt(hex.slice(1, 3), 16);
const theme = rawContent.realms.find((r) => r.id === 'cozy-hollow')!.theme;

describe('the fog', () => {
  it('is cooler and thinner out in the streets than around a meeting', () => {
    for (const daylight of [1, 0.5, 0]) {
      const walk = outdoors(theme, daylight, { id: 'walk' });
      const meeting = outdoors(theme, daylight, { id: 'meeting', near: 20, far: 60 });
      expect(blueOverRed(walk.fog.color)).toBeGreaterThan(blueOverRed(meeting.fog.color));
      expect(walk.fog.most).toBeLessThan(0.9);
      expect(meeting.fog.most).toBe(1);
    }
  });
});

describe('the light of the evening', () => {
  const lightOn = (id: string): string =>
    outdoors(rawContent.realms.find((r) => r.id === id)!.theme, 0, { id }).key.color;
  it('is less golden where the ground is snow or ink, because gold on blue is sand', () => {
    for (const cold of ['snowdrift-lane', 'dreamlight-library'])
      for (const warm of ['cozy-hollow', 'puddle-harbor'])
        expect(blueOverRed(lightOn(cold)), cold).toBeGreaterThan(blueOverRed(lightOn(warm)) + 30);
  });
});
