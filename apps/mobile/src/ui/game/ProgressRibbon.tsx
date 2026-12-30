import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { useSize } from '../surfaces/use-size.ts';
import { Words } from '../text/Words.tsx';
import type { Vinyl } from '../theme/colours.ts';
import { colours, vinyl } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW, SPACE } from '../theme/tokens.ts';

export interface ProgressRibbonProps {
  /** 0-1 */
  value: number;
  /** For screen readers, for example "3 of 5". */
  label: string;
  /** Shown on the ribbon. Leave it out for children who cannot read yet. */
  text?: string;
  /** What waits at the end. */
  icon?: IconName;
  colour?: string;
  height?: number;
}

/** A satin ribbon that rolls out from its spool. */
export function ProgressRibbon({ value, label, text, icon, colour, height = 24 }: ProgressRibbonProps) {
  const { accent, calm } = useTheme();
  const c = colour ? vinyl(colour) : accent;
  const share = Math.min(1, Math.max(0, value));
  const [{ width }, box] = useSize();
  const at = useSharedValue(share);
  useEffect(() => {
    at.value = glide(share, calm, 'settle');
  }, [share, calm, at]);
  const roll = height + 6;
  const way = Math.max(0, width - roll);

  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100), text: label }}
    >
      <View {...box} style={[styles.box, { height: roll }]}>
        <View style={[styles.groove, { height, borderRadius: height / 2 }]}>
          {width ? <Band at={at} way={way} roll={roll} c={c} /> : null}
        </View>
        {width ? <Spool at={at} way={way} roll={roll} c={c} /> : null}
        {text ? (
          <View style={styles.text}>
            <View style={styles.plate}>
              <Words kind="label" lines={1} color="ink">
                {text}
              </Words>
            </View>
          </View>
        ) : null}
      </View>
      {icon ? <Icon name={icon} size={height + 14} /> : null}
    </View>
  );
}

interface RollProps {
  at: SharedValue<number>;
  way: number;
  roll: number;
  c: Vinyl;
}
// both are made when the width is known: a style that moves keeps the numbers of its first picture for a moment, and the spool would jump
/** The whole ribbon is moved behind a window: no layout work while it runs. */
function Band({ at, way, roll, c }: RollProps) {
  const band = useAnimatedStyle(() => ({ transform: [{ translateX: (at.value - 1) * way }] }));
  return (
    <Animated.View
      style={[
        styles.band,
        {
          width: way + roll / 2,
          backgroundColor: c.face,
          boxShadow: `inset 0px 3px 0px ${c.light}, inset 0px -3px 0px ${c.shade}`,
        },
        band,
      ]}
    >
      <View style={[styles.thread, { borderColor: c.on }]} />
    </Animated.View>
  );
}
function Spool({ at, way, roll, c }: RollProps) {
  const spool = useAnimatedStyle(() => ({
    transform: [{ translateX: at.value * way }, { rotate: `${at.value * 720}deg` }],
  }));
  return (
    <Animated.View
      style={[
        styles.spool,
        { width: roll, height: roll, borderRadius: roll / 2, backgroundColor: c.face, borderColor: c.rim },
        spool,
      ]}
    >
      <View style={[styles.core, { backgroundColor: c.light, borderColor: c.rim }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small, alignSelf: 'stretch' },
  box: { flex: 1, justifyContent: 'center' },
  groove: {
    overflow: 'hidden',
    backgroundColor: colours.paperDeep,
    borderWidth: 2,
    borderColor: 'rgba(43,37,64,0.2)',
    boxShadow: SHADOW.pressedIn,
  },
  band: { position: 'absolute', top: 0, bottom: 0, left: 0, justifyContent: 'center' },
  thread: { height: 0, marginLeft: 6, borderTopWidth: 1.5, borderStyle: 'dashed', opacity: 0.45 },
  spool: {
    position: 'absolute',
    left: 0,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: SHADOW.low,
  },
  core: { width: '46%', height: '46%', borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed' },
  // higher than the ribbon: in a box that is as high as its line, a phone makes large letters smaller and smaller until only a dot is left
  text: { ...StyleSheet.absoluteFill, top: -12, bottom: -12, alignItems: 'center', justifyContent: 'center' },
  plate: { paddingHorizontal: 8, borderRadius: 9, backgroundColor: 'rgba(255,253,246,0.88)' },
});
