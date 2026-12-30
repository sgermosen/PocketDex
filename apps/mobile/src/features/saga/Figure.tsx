import { Image } from 'expo-image';
import { memo, useMemo } from 'react';
import type { CreatureLook } from '../../ui/icons/creature.ts';
import { creatureDrawing } from '../../ui/icons/creature.ts';
import type { PortraitSpecies } from '../../ui/index.ts';
import { Drawn, usePicture } from '../../ui/index.ts';

/** A Brumigo without the round ground of a sticker: it stands in a globe or beside the way. Whoever draws it has the name. */
export const Figure = memo(function Figure({
  species,
  size,
  look = 'friend',
}: {
  species: PortraitSpecies;
  size: number;
  look?: CreatureLook;
}) {
  const source = usePicture(look === 'friend' ? species.id : `${species.id}.mist`);
  const drawing = useMemo(() => (source ? null : creatureDrawing(species, look)), [source, species, look]);
  if (drawing) return <Drawn drawing={drawing} size={size} />;
  return <Image source={source!} style={{ width: size, height: size }} contentFit="contain" aria-hidden />;
});
