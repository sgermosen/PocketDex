import type { CosmeticDef } from '@game/core';
import { Image } from 'expo-image';
import { memo, useMemo } from 'react';
import { usePicture } from '../bridge.ts';
import { cosmeticDrawing } from '../icons/cosmetics.ts';
import { Drawn } from './Portrait.tsx';

/** A hat, a lantern, a ribbon...: the rendered picture, or a drawn one until there is one. Decoration: the parent has the label. */
export const CosmeticPicture = memo(function CosmeticPicture({
  cosmetic,
  size = 64,
}: {
  cosmetic: CosmeticDef;
  size?: number;
}) {
  const source = usePicture(cosmetic.id);
  const drawing = useMemo(() => (source ? null : cosmeticDrawing(cosmetic)), [source, cosmetic]);
  if (!source) return <Drawn drawing={drawing!} size={size} />;
  return <Image source={source} style={{ width: size, height: size }} contentFit="contain" />;
});
