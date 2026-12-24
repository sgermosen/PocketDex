import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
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
  /** none = a thought or a note without a speaker. */
  tail?: 'up' | 'down' | 'none';
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** A patch of paper with a sewn edge and a tail. */
export function SpeechBubble({ name, tint = colours.honey, side = 'left', tail = 'up', style, children }: SpeechBubbleProps) {
  const tag = vinyl(tint);
  const place = side === 'left' ? { left: 46 } : { right: 46 };
  return (
    <View style={[styles.bubble, style]}>
      <View style={seam(mix(tint, colours.paper, 0.45), 6, ROUND.large)} />
      {tail === 'none' ? null : (
        <Svg width={36} height={24} viewBox="0 0 36 24" style={[styles.tail, place, tail === 'up' ? { top: -20 } : { bottom: -20, transform: [{ scaleY: -1 }] }]} aria-hidden>
          <Path d={side === 'left' ? 'M4 21C8 14 8 7 3 2C16 5 27 12 31 21' : 'M32 21C28 14 28 7 33 2C20 5 9 12 5 21'} fill={colours.paperLight} stroke={colours.paperEdge} strokeWidth={2.5} strokeLinejoin="round" />
          <Path d={side === 'left' ? 'M5 21.4H30' : 'M6 21.4H31'} stroke={colours.paperLight} strokeWidth={5} />
        </Svg>
      )}
      {name ? (
        <View style={[styles.name, side === 'left' ? { right: 18 } : { left: 18 }, { backgroundColor: tag.face, borderColor: tag.rim, boxShadow: `inset 0px 2px 0px ${tag.light}` }]}>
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
  bubble: { padding: SPACE.normal, backgroundColor: colours.paperLight, borderRadius: ROUND.large, borderWidth: 2.5, borderColor: colours.paperEdge, boxShadow: SHADOW.float },
  tail: { position: 'absolute' },
  name: { position: 'absolute', top: -17, minHeight: 32, justifyContent: 'center', paddingHorizontal: SPACE.medium, borderRadius: 11, borderWidth: 2 },
});
