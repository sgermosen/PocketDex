import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { arc, leaf, oval, poly } from '../../ui/icons/draw.ts';
import type { IconName } from '../../ui/index.ts';
import { Icon, mix, SPACE, Words } from '../../ui/index.ts';
import { useCrowded } from '../../ui/text/crowded.ts';
import { readableUnder } from '../../ui/theme/colour-math.ts';
import { EVEN } from './even.ts';
import { PAPER } from './on-paper.ts';
import type { Inks } from './prints/print.ts';

/** The one sentence of a festival, on a printed ribbon below its picture. */
export function Ribbon({ text, inks, large }: { text: string; inks: Inks; large: boolean }) {
  const back = mix(inks.key, inks.second, 0.42);
  return (
    <View style={styles.ribbon}>
      <Tail colour={back} fold={mix(inks.key, '#000000', 0.45)} />
      <Tail colour={back} fold={mix(inks.key, '#000000', 0.45)} right />
      <View style={[styles.face, { backgroundColor: inks.key }]}>
        <View style={[styles.line, { borderColor: inks.second }]} />
        <Words
          {...EVEN}
          kind={large ? 'heading' : 'strong'}
          align="center"
          color="cream"
          accessibilityRole="text"
          style={[EVEN.style, large && styles.spoken]}
        >
          {text}
        </Words>
      </View>
    </View>
  );
}

function Tail({ colour, fold, right = false }: { colour: string; fold: string; right?: boolean }) {
  return (
    <View style={[styles.tail, right ? styles.right : styles.left]} aria-hidden>
      <Svg width="100%" height="100%" viewBox="0 0 26 40" preserveAspectRatio="none">
        <Path d="M26 0H0L9 20L0 40H26Z" fill={colour} />
      </Svg>
      <View style={[styles.fold, { borderTopColor: fold }]} />
    </View>
  );
}

/** Letters of the dates, and the stamp beside them. */
const PRINTED = {
  narrow: { letters: { fontSize: 17, lineHeight: 23 }, stamp: 96 },
  normal: { letters: { fontSize: 20, lineHeight: 26 }, stamp: 112 },
  wide: { letters: { fontSize: 28, lineHeight: 35 }, stamp: 136 },
} as const;
/** The longest day of the year in its longest language may be smaller than the others. */
const LEAST = 0.72;

export interface DatesProps {
  /** One line for each day. */
  text: string;
  /** What stands on the stamp. */
  again?: string;
  inks: Inks;
  room: keyof typeof PRINTED;
}
/** When the festival is, between two rules, and beside it the stamp that takes the hurry out of it. */
export function Dates({ text, again, inks, room }: DatesProps) {
  const crowded = useCrowded();
  const { letters, stamp } = PRINTED[crowded ? 'normal' : room];
  return (
    <View style={[styles.dates, crowded && styles.below, (crowded || !again) && styles.high]}>
      <View
        style={[styles.when, crowded && styles.whole]}
        accessible
        accessibilityRole="text"
        accessibilityLabel={text.replaceAll('\n', ' ')}
      >
        <Rule colour={inks.key} />
        <View>
          {text.split('\n').map((line) => (
            <Words
              key={line}
              kind="heading"
              align="center"
              color={inks.key}
              lines={1}
              minimumFontScale={LEAST}
              accessibilityRole="text"
              style={letters}
            >
              {line}
            </Words>
          ))}
        </View>
        <Rule colour={inks.key} below />
      </View>
      {again ? <Stamp text={again} colour={readableUnder(inks.third, PAPER, 4.8)} size={stamp} /> : null}
    </View>
  );
}

/** One thick and one thin line, as printers do it. */
const Rule = ({ colour, below = false }: { colour: string; below?: boolean }) => (
  <View style={[styles.rule, { borderColor: colour }, below ? styles.under : styles.over]} />
);

/** An arrow that goes round and round, and in it the words. */
function Stamp({ text, colour, size }: { text: string; colour: string; size: number }) {
  return (
    <View
      style={[styles.stamp, { width: size, height: size }]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={text}
    >
      <Svg width={size} height={size} viewBox="0 0 120 120" style={StyleSheet.absoluteFill} aria-hidden>
        <Path d={oval(60, 60, 57.4)} fill="none" stroke={colour} strokeWidth={2} />
        <Path d={arc(60, 60, 49.5, -48, 270)} fill="none" stroke={colour} strokeWidth={5.4} />
        <Path
          d={poly(
            [
              [57, -0.5],
              [77, 11.5],
              [57, 24],
            ],
            2,
          )}
          fill={colour}
          stroke={PAPER}
          strokeWidth={2.4}
        />
      </Svg>
      <Words
        kind="label"
        align="center"
        color={colour}
        maxFontSizeMultiplier={1.1}
        style={{ width: size * 0.68, fontSize: size * 0.125, lineHeight: size * 0.148 }}
      >
        {text}
      </Words>
    </View>
  );
}

/** Two lines that run towards something small in the middle: a picture, or the button that reads aloud. */
export function Divider({
  width,
  inks,
  icon,
  children,
}: {
  width: number;
  inks: Inks;
  icon?: IconName;
  children?: React.ReactNode;
}) {
  const middle = children ? 56 : 36;
  const long = Math.min(150, (width - middle) / 2 - SPACE.medium);
  return (
    <View style={styles.divider}>
      <Flourish long={long} inks={inks} />
      {children ?? (icon ? <Icon name={icon} size={middle} /> : null)}
      <View style={styles.mirrored}>
        <Flourish long={long} inks={inks} />
      </View>
    </View>
  );
}

const Flourish = ({ long, inks }: { long: number; inks: Inks }) => (
  <Svg width={long} height={16} viewBox={`0 0 ${long} 16`} aria-hidden>
    <Path d={leaf(0, 8, long - 26, 8, 1.8)} fill={inks.key} />
    <Path
      d={poly(
        [
          [long - 25, 8],
          [long - 17, 2.4],
          [long - 9, 8],
          [long - 17, 13.6],
        ],
        1,
      )}
      fill={inks.second}
      stroke={inks.key}
      strokeWidth={1.6}
    />
    <Path d={oval(long - 3, 8, 2.2)} fill={inks.key} />
  </Svg>
);

/** So far the ribbon hangs out at both sides, and so far its ends lie lower. */
const OUT = 15;
const LOWER = 8;
const styles = StyleSheet.create({
  ribbon: { alignSelf: 'center', maxWidth: '100%', paddingHorizontal: OUT, paddingBottom: LOWER },
  face: { paddingHorizontal: SPACE.normal, paddingVertical: SPACE.small + 1, borderRadius: 2 },
  spoken: { fontSize: 22, lineHeight: 29 },
  line: {
    position: 'absolute',
    top: 3,
    right: 3,
    bottom: 3,
    left: 3,
    borderWidth: 1.4,
    borderRadius: 1,
    pointerEvents: 'none',
  },
  tail: { position: 'absolute', top: LOWER, bottom: 0, width: OUT + 11 },
  left: { left: 0 },
  right: { right: 0, transform: [{ scaleX: -1 }] },
  fold: {
    position: 'absolute',
    left: OUT,
    bottom: 0,
    borderTopWidth: LOWER,
    borderLeftWidth: 11,
    borderLeftColor: 'transparent',
  },
  dates: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  // large letters need the whole width
  below: { flexDirection: 'column', gap: SPACE.medium },
  // without the stamp beside it, the rule would touch the ribbon
  high: { marginTop: SPACE.medium },
  when: { flexShrink: 1, flexGrow: 1, maxWidth: 420, gap: 6 },
  whole: { alignSelf: 'stretch' },
  rule: { height: 6 },
  over: { borderTopWidth: 3, borderBottomWidth: 1 },
  under: { borderTopWidth: 1, borderBottomWidth: 3 },
  stamp: { alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] },
  divider: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.medium },
  mirrored: { transform: [{ scaleX: -1 }] },
});
