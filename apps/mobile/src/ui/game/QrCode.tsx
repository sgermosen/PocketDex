import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { colours } from '../theme/colours.ts';
import { ROUND, SHADOW, SPACE, seam } from '../theme/tokens.ts';
import { qrShape } from './qr-path.ts';

export interface QrCodeProps {
  /**
   * An invitation, a pairing code, the signs of a friend, or the place of a globe (`encodeShare`). A place is only
   * shown in the rooms of the grown-ups and never saved as a picture. Never a name.
   */
  value: string;
  size?: number;
  label: string;
}

/** A code as a sewn patch. Dark ink on white with the quiet border that scanners need. */
export const QrCode = memo(function QrCode({ value, size = 240, label }: QrCodeProps) {
  const { size: n, modules, eyes } = useMemo(() => qrShape(value), [value]);
  return (
    <View style={styles.patch} accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={seam(colours.stitch, 6, ROUND.large)} />
      <Svg width={size} height={size} viewBox={`-4 -4 ${n + 8} ${n + 8}`} aria-hidden>
        <Rect x={-4} y={-4} width={n + 8} height={n + 8} rx={3} fill="#ffffff" />
        <Path d={modules} fill={colours.ink} />
        {eyes.map(({ x, y }) => (
          <Path
            key={`${x}-${y}`}
            fillRule="evenodd"
            fill={colours.ink}
            d={`M${x + 2} ${y}h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2zM${x + 2} ${y + 1}a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-3a1 1 0 0 0-1-1zM${x + 2.8} ${y + 2}h1.4a.8 .8 0 0 1 .8 .8v1.4a.8 .8 0 0 1-.8 .8h-1.4a.8 .8 0 0 1-.8-.8v-1.4a.8 .8 0 0 1 .8-.8z`}
          />
        ))}
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  patch: {
    alignSelf: 'center',
    padding: SPACE.medium,
    borderRadius: ROUND.large,
    borderWidth: 2.5,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.toy,
  },
});
