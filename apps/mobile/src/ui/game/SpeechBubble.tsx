import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours, vinyl } from '../theme/colours.ts';
import { Ink } from '../theme/theme.tsx';
import { ROUND, SHADOW, SPACE, seam } from '../theme/tokens.ts';

export interface SpeechBubbleProps {
  /** Name of the speaker on a small felt tag. */
  name?: string | undefined;
  /** Colour of the speaker. */
  tint?: string;
  /** Where the speaker stands: the tail points there. */
  side?: 'left' | 'right';
  /** beside = the speaker sits next to the bubble; none = a thought or a note without a speaker. */
  tail?: 'up' | 'down' | 'beside' | 'none';
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** The edge of the bubble lies at y = 24.7 of this drawing. */
const TAIL = 'M6 24.7C12 17 11 8 5 3C19 6 32 14 37 24.7';

const tailPlace = (tail: NonNullable<SpeechBubbleProps['tail']>, side: 'left' | 'right'): ViewStyle => {
  if (tail === 'beside')
    return side === 'left'
      ? { left: -33, top: 18, transform: [{ rotate: '-90deg' }] }
      : { right: -33, top: 18, transform: [{ rotate: '90deg' }] };
  const along = side === 'left' ? { left: 42 } : { right: 42 };
  return tail === 'down' ? { ...along, bottom: -26, transform: [{ scaleY: -1 }] } : { ...along, top: -26 };
};

/** A patch of paper with a sewn edge and a tail. */
export function SpeechBubble({
  name,
  tint = colours.honey,
  side = 'left',
  tail = 'up',
  style,
  children,
}: SpeechBubbleProps) {
  const tag = vinyl(tint);
  const place = tailPlace(tail, side);
  return (
    <View style={[styles.bubble, style]}>
      <View style={seam(mix(tint, colours.paper, 0.45), 6, ROUND.large)} />
      {tail === 'none' ? null : (
        <Svg width={44} height={30} viewBox="0 0 44 30" style={[styles.tail, place]} aria-hidden>
          <G transform={side === 'left' ? [1, 0, 0, 1, 0, 0] : [-1, 0, 0, 1, 44, 0]}>
            {/* first the paper over the edge of the bubble, then the two sides that run into that edge */}
            <Path d={`${TAIL}V29H6Z`} fill={colours.paperLight} />
            <Path
              d={TAIL}
              fill="none"
              stroke={colours.paperEdge}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </G>
        </Svg>
      )}
      {name ? (
        <View
          style={[
            styles.name,
            side === 'left' ? { right: 18 } : { left: 18 },
            { backgroundColor: tag.face, borderColor: tag.rim, boxShadow: `inset 0px 2px 0px ${tag.light}` },
          ]}
        >
          <Words kind="label" color={tag.on} lines={1}>
            {name}
          </Words>
        </View>
      ) : null}
      <Ink value={colours.ink}>{children}</Ink>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    padding: SPACE.normal,
    backgroundColor: colours.paperLight,
    borderRadius: ROUND.large,
    borderWidth: 2.5,
    borderColor: colours.paperEdge,
    boxShadow: SHADOW.float,
  },
  tail: { position: 'absolute' },
  name: {
    position: 'absolute',
    top: -17,
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: SPACE.medium,
    borderRadius: 11,
    borderWidth: 2,
  },
});
