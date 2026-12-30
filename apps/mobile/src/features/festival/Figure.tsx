import type { Species } from '@game/core';
import { Image } from 'expo-image';
import { useMemo } from 'react';
import { creatureDrawing } from '../../ui/icons/creature.ts';
import { Drawn, usePicture } from '../../ui/index.ts';

/** A Brumigo without the round ground of a sticker. Whoever was not met yet is a shadow, printed with the ink of the poster. */
export function Figure({ species, size, met, ink }: { species: Species; size: number; met: boolean; ink: string }) {
  const source = usePicture(species.id);
  const drawing = useMemo(() => creatureDrawing(species, met ? 'friend' : 'shape'), [species, met]);
  if (!source) return <Drawn drawing={drawing} size={size} />;
  return (
    <Image
      source={source}
      style={{ width: size, height: size }}
      contentFit="contain"
      aria-hidden
      {...(met ? {} : { tintColor: ink })}
    />
  );
}
