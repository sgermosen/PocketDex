import type { Species } from '@game/core';
import { Image } from 'expo-image';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { creatureDrawing } from '../../ui/icons/creature.ts';
import { Drawn, usePicture } from '../../ui/index.ts';

/** Somebody made of jelly or glass is pale in one print, with a face in it. After so many on top of each other it is as dark as everybody. */
const TIMES = 4;

/** A Brumigo without the round ground of a sticker. Whoever was not met yet is a shadow, printed with the ink of the poster. */
export function Figure({ species, size, met, ink }: { species: Species; size: number; met: boolean; ink: string }) {
  const source = usePicture(species.id);
  const drawing = useMemo(() => creatureDrawing(species, met ? 'friend' : 'shape'), [species, met]);
  if (!source) return <Drawn drawing={drawing} size={size} />;
  const box = { width: size, height: size };
  if (met) return <Image source={source} style={box} contentFit="contain" aria-hidden />;
  return (
    <View style={box} aria-hidden>
      {Array.from({ length: TIMES }, (_, i) => (
        <Image key={i} source={source} style={StyleSheet.absoluteFill} contentFit="contain" tintColor={ink} />
      ))}
    </View>
  );
}
