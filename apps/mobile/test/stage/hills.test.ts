import { content } from '@game/content';
import { expect, it } from 'vitest';
import { hills } from '../../src/stage/clay/hills.ts';

/** So far a finger may turn the camera of a small stage. */
const TURN = 40;

it('no hill stands between the camera and the stage, however far away the camera is', () => {
  for (const realm of content.realms) {
    const { positions } = hills(realm.theme, realm.id, 9.5).document('hills').meshes[0]!.parts[0]!;
    let nearest = 180;
    for (let i = 0; i < positions.length; i += 3)
      nearest = Math.min(nearest, Math.abs((Math.atan2(positions[i]!, positions[i + 2]!) * 180) / Math.PI));
    expect(nearest, realm.id).toBeGreaterThan(TURN + 10);
  }
});
