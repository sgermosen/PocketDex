/** A Brumigo on stage. While its model is still on the way a friendly egg stands there. */

import type { SizeClass, Species } from '@game/core';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect } from 'react';
import type { Clip, StageCreature } from '../../contracts/stage.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import { findModel, useModel } from '../files/models.ts';
import type { Presence } from './Body.tsx';
import { Body } from './Body.tsx';
import { egg } from './egg.ts';
import { Made } from './Model.tsx';

const SIZES: Record<SizeClass, number> = { tiny: 0.72, normal: 1, big: 1.32 };
/** Until a model says how long its clips are. */
export const USUAL_CLIPS: Record<Clip, number> = {
  idle: 3,
  happy: 1.6,
  misted: 3,
  trick: 2,
  walk: 1,
  sleep: 4,
  talk: 2,
  wave: 1.6,
};
const EGG_HEIGHT = 0.5;
const USUAL_HEIGHT = 0.5;

export function speciesOf(id: string): Species | undefined {
  return useGame.getState().content.species.find((species) => species.id === id);
}
/** Height in metres when it stands in a real room. */
export function trueHeight(creature: StageCreature): number {
  return (findModel(creature.speciesId)?.height ?? USUAL_HEIGHT) * SIZES[creature.size ?? 'normal'];
}

export function Creature({ creature, material, ...presence }: Presence & { creature: StageCreature }) {
  const { speciesId, prismatic } = creature;
  const found = useModel(speciesId);
  // the pack of a later globe may still be on its way
  useEffect(() => {
    if (found) return;
    const species = speciesOf(speciesId);
    if (species) services.assets.ensure(species.eventId ?? species.realm).catch(() => undefined);
  }, [found, speciesId]);
  return (
    <Body
      {...presence}
      name={speciesId}
      source={found?.source ?? null}
      clips={found?.clips ?? USUAL_CLIPS}
      skin={material ?? (prismatic ? 'prismatic' : 'creature')}
      tint={speciesOf(speciesId)?.tint}
      placeholder={
        <ViroNode scale={[1 / EGG_HEIGHT, 1 / EGG_HEIGHT, 1 / EGG_HEIGHT]}>
          <Made name="egg" build={egg} material="veiled" />
        </ViroNode>
      }
    />
  );
}
