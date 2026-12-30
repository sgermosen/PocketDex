import type { CosmeticDef, CosmeticSlot } from '@game/core';
import { Image } from 'expo-image';
import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePicture } from '../bridge.ts';
import { cosmeticDrawing } from '../icons/cosmetics.ts';
import { colours } from '../theme/colours.ts';
import { SHADOW } from '../theme/tokens.ts';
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

/** Bows and footprints float, everything else lies on a table. */
const FLOATS: ReadonlySet<CosmeticSlot> = new Set(['ribbon', 'trail']);
/** Of the round picture. */
const RIM = 4;

/** The same in a round window that floats over the 3D picture, for what cannot be seen on the keeper: footprints, glass. */
export const CosmeticMedallion = ({ cosmetic, size }: { cosmetic: CosmeticDef; size: number }) => (
  <View style={[styles.medallion, { width: size, height: size, borderRadius: size / 2 }]}>
    {FLOATS.has(cosmetic.slot) ? null : (
      <View style={[StyleSheet.absoluteFill, styles.window, { borderRadius: size / 2 - RIM }]}>
        <View style={styles.table} />
      </View>
    )}
    <View>
      <CosmeticPicture cosmetic={cosmetic} size={Math.round(size * 0.74)} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  medallion: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    borderWidth: RIM,
    borderColor: colours.paper,
    boxShadow: SHADOW.float,
  },
  window: { overflow: 'hidden', justifyContent: 'flex-end' },
  // the things in the pictures stand on their lower edge
  table: { height: '30%', backgroundColor: colours.paperDeep, borderTopWidth: 2, borderTopColor: colours.paperEdge },
});
