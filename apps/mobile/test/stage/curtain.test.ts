import { content } from '@game/content';
import type { RealmDef } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { StageScene } from '../../src/contracts/stage.ts';
import { asleep, campNight, lightness, miniature, outdoors } from '../../src/stage/look/moods.ts';
import { fogBehind } from '../../src/stage/scenes/curtain.ts';

const SNOOZLE = { key: 'snoozle', speciesId: 'snoozle' };
/** The dark page behind the last words of the day. */
const GOOD_NIGHT = '#141027';

const curtain = (scene: StageScene, { theme }: RealmDef): number => lightness(fogBehind(scene, theme, 'day'));
const behind = ({ fog }: { fog: { color: string } }): number => lightness(fog.color);

describe('the curtain of mist', () => {
  it.each(content.realms.map((realm) => [realm.id, realm] as const))(
    'is as light as what it hides in %s',
    (id, realm) => {
      const { theme } = realm;
      const night = { avatar: {} as never, equipped: {} };
      const sets: Array<[StageScene, { fog: { color: string } }]> = [
        [{ kind: 'globe', view: 'follow' }, outdoors(theme, 1, { id })],
        [{ kind: 'globe', view: 'overview' }, asleep(theme, { id })],
        [{ kind: 'encounter', creature: SNOOZLE, mist: 1, realm: id }, miniature(theme, id)],
        [{ kind: 'campfire', friends: [], keeper: night }, campNight(theme)],
      ];
      for (const [scene, mood] of sets) expect(Math.abs(curtain(scene, realm) - behind(mood))).toBeLessThan(0.1);
    },
  );

  it('stays dark between the good night and the globe that sleeps', () => {
    for (const realm of content.realms) {
      const light = curtain({ kind: 'globe', view: 'overview' }, realm);
      expect(light).toBeLessThan(0.2);
      expect(light).toBeGreaterThan(lightness(GOOD_NIGHT));
    }
  });
});
