import type { CosmeticDef } from '@game/core';
import { Image } from 'expo-image';
import { memo, useMemo, useState } from 'react';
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
  const picture = usePicture(cosmetic.id);
  // a file that cannot be opened must not leave an empty plate
  const [broken, setBroken] = useState<typeof picture>(null);
  const source = picture === broken ? null : picture;
  const drawing = useMemo(() => (source ? null : cosmeticDrawing(cosmetic)), [source, cosmetic]);
  if (!source) return <Drawn drawing={drawing!} size={size} />;
  return (
    <Image
      source={source}
      style={{ width: size, height: size }}
      contentFit="contain"
      onError={() => setBroken(picture)}
    />
  );
});
