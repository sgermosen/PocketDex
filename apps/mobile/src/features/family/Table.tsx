import { useId } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import {
  colours,
  feel,
  glide,
  KeeperMedallion,
  mix,
  SHADOW,
  SPRING,
  say,
  useText,
  useTheme,
  vinyl,
  Words,
} from '../../ui/index.ts';
import type { NameCards, Seat, Sitting, TableLayout } from './table.ts';
import { CHAIR_ABOVE, inLines, lineOf, NAME_OVER, NAME_PADDING } from './table.ts';

export interface TableProps {
  people: readonly Sitting[];
  layout: TableLayout;
  names: NameCards;
  width: number;
  /** What stands in the middle, already in its size. */
  jar: React.ReactNode;
}

/** The kitchen table from above, with everybody around it. Places that nobody has taken are friendly chairs. */
export function Table({ people, layout, names, width, jar }: TableProps) {
  const t = useText();
  return (
    <View style={{ width, height: layout.height }} testID="table">
      <TableTop {...layout.top} />
      {layout.seats.slice(people.length).map((seat, i) => (
        <Chair key={i} seat={seat} colour={CUSHIONS[i % CUSHIONS.length]!} />
      ))}
      <View style={[styles.jar, { left: layout.jar.x, top: layout.jar.y }]}>{jar}</View>
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none" role="list" aria-label={t('family.people')}>
        {people.map((one, i) => (
          <Person key={one.id} one={one} seat={layout.seats[i]!} names={names} />
        ))}
      </View>
    </View>
  );
}
const CUSHIONS = [colours.sky, colours.leaf, colours.berry] as const;

// ---------------------------------------------------------------- somebody

const HOP = 13;

function Person({ one, seat, names }: { one: Sitting; seat: Seat; names: NameCards }) {
  const t = useText();
  const { calm, readAloud, language } = useTheme();
  const me = one.nickname === null;
  const name = one.nickname === null ? t('family.you') : t.nickname(one.nickname);
  const up = useSharedValue(0);
  const down = useSharedValue(0);
  const hops = useAnimatedStyle(() => ({
    transform: [{ translateY: -up.value * HOP }, { scale: 1 - down.value * 0.05 }],
  }));
  const width = Math.max(seat.size, names.width);
  return (
    <Pressable
      role="listitem"
      aria-label={name}
      testID={me ? 'me' : `member-${one.id}`}
      onPressIn={() => {
        down.value = glide(1, calm, 'press');
      }}
      onPressOut={() => {
        down.value = glide(0, calm, 'pop');
      }}
      onPress={() => {
        feel.tap();
        if (!calm) up.value = withSequence(withTiming(1, { duration: 130 }), withSpring(0, SPRING.pop));
        if (readAloud) say({ text: name, language });
      }}
      style={[styles.person, { left: seat.x - width / 2, top: seat.y - seat.size / 2 - CHAIR_ABOVE, width }]}
    >
      <Chair seat={{ ...seat, x: width / 2, y: seat.size / 2 + CHAIR_ABOVE }} colour={one.avatar.color} behind />
      <Animated.View style={[styles.face, hops]} aria-hidden>
        <KeeperMedallion avatar={one.avatar} size={seat.size} label={name} />
      </Animated.View>
      <View style={[styles.card, me && styles.mine]} aria-hidden>
        <Words
          kind="label"
          align="center"
          lines={2}
          maxFontSizeMultiplier={1}
          style={{ fontSize: names.letters, lineHeight: lineOf(names.letters) }}
        >
          {inLines(name, names)}
        </Words>
      </View>
    </Pressable>
  );
}

// ---------------------------------------------------------------- a chair

const BACK = 'M12 16Q12 5 24 6Q50 1 76 6Q88 5 88 16V56H76V24Q50 19 24 24V56H12Z';
const SEAT = 'M8 58Q8 51 16 51H84Q92 51 92 58V66Q92 73 84 73H16Q8 73 8 66Z';
const LEGS = 'M14 70H25V96Q25 99 22 99H18Q14 99 14 96ZM75 70H86V96Q86 99 82 99H78Q75 99 75 96Z';
const SLATS = 'M34 22H42V54H34ZM58 22H66V54H58Z';
const HEART = 'M50 41C45 37 41 34 41 30C41 26 47 25 50 29C53 25 59 26 59 30C59 34 55 37 50 41Z';

/** A wooden kitchen chair with a cushion in somebody's colour. `behind`: somebody sits on it, only the back looks out. */
function Chair({ seat: { x, y, size }, colour, behind = false }: { seat: Seat; colour: string; behind?: boolean }) {
  const width = size * (behind ? 1.12 : 1.06);
  const felt = vinyl(colour);
  return (
    <View
      style={[styles.chair, { left: x - width / 2, top: y - size / 2 - CHAIR_ABOVE, width, height: width }]}
      pointerEvents="none"
      aria-hidden
    >
      <Svg width={width} height={width} viewBox="0 0 100 100">
        {behind ? null : <Path d={LEGS} fill={WOOD.face} stroke={WOOD.rim} strokeWidth={2.6} strokeLinejoin="round" />}
        {behind ? null : <Path d={SLATS} fill={WOOD.shade} stroke={WOOD.rim} strokeWidth={2.2} />}
        <Path d={BACK} fill={WOOD.face} stroke={WOOD.rim} strokeWidth={2.8} strokeLinejoin="round" />
        <Path
          d="M18 15Q19 11 25 11.5Q50 7 74 11"
          fill="none"
          stroke={WOOD.light}
          strokeWidth={3}
          strokeLinecap="round"
        />
        {behind ? null : (
          <>
            <Path d={HEART} fill={felt.face} stroke={felt.rim} strokeWidth={2} />
            <Path d={SEAT} fill={felt.face} stroke={felt.rim} strokeWidth={2.6} />
            <Path
              d="M16 57H84"
              stroke={felt.light}
              strokeWidth={2.4}
              strokeDasharray="5 4.5"
              strokeLinecap="round"
              fill="none"
            />
            <Path d="M9 67Q50 73 91 67Q91 73 84 73H16Q9 73 9 67Z" fill={felt.shade} />
          </>
        )}
      </Svg>
    </View>
  );
}
const WOOD = { face: colours.wood, light: colours.woodLight, shade: colours.woodDeep, rim: '#6b3c1c' } as const;

// ---------------------------------------------------------------- the table

/** The faces lie half over the edge, so the wood reaches a little farther than their middle. */
const EDGE = 10;
const THICK = 13;
const CLOTH = 15;
const SQUARE = 26;

/** Wood with round ends, and on it a cloth with squares and a border of lace. */
function TableTop({ x, y, width, height }: TableLayout['top']) {
  const id = `cloth${useId().replace(/\W/g, '')}`;
  const [w, h] = [width + 2 * EDGE, height + 2 * EDGE];
  const round = Math.min(w, h) / 2;
  const [cw, ch] = [w - 2 * CLOTH, h - 2 * CLOTH];
  const inner = Math.min(cw, ch) / 2;
  const cloth = { x: CLOTH, y: CLOTH, width: cw, height: ch, rx: inner, ry: inner };
  // the squares begin in the middle, so that both sides are the same
  const lines = (length: number): number[] => {
    const half = Math.ceil(length / 2 / SQUARE);
    return Array.from({ length: 2 * half + 1 }, (_, i) => CLOTH + length / 2 + (i - half) * SQUARE);
  };
  return (
    <View style={[styles.top, { left: x - EDGE, top: y - EDGE, width: w, height: h + THICK }]} aria-hidden>
      <View style={[styles.shadow, { top: THICK + 4, height: h, borderRadius: round }]} />
      <Svg width={w} height={h + THICK} viewBox={`0 0 ${w} ${h + THICK}`}>
        <Defs>
          <ClipPath id={id}>
            <Rect {...cloth} />
          </ClipPath>
        </Defs>
        <Rect x={1.5} y={THICK} width={w - 3} height={h - 1.5} rx={round} ry={round} fill={colours.woodDeep} />
        <Rect x={1.5} y={1.5} width={w - 3} height={h - 3} rx={round} ry={round} fill={colours.wood} />
        <Rect
          x={5}
          y={5}
          width={w - 10}
          height={h - 10}
          rx={round - 5}
          ry={round - 5}
          fill="none"
          stroke={colours.woodLight}
          strokeWidth={3}
        />
        {/* lace: round stitches in a row, half of each below the cloth */}
        <Rect
          {...cloth}
          fill="none"
          stroke="rgba(74,42,18,0.25)"
          strokeWidth={13}
          strokeDasharray="0.1 13"
          strokeLinecap="round"
          y={CLOTH + 2.5}
        />
        <Rect
          {...cloth}
          fill="none"
          stroke={colours.paperLight}
          strokeWidth={12}
          strokeDasharray="0.1 13"
          strokeLinecap="round"
        />
        <Rect {...cloth} fill={colours.paperLight} />
        <G clipPath={`url(#${id})`} stroke={CHECK} strokeWidth={SQUARE / 2} strokeOpacity={0.62}>
          <Path
            d={lines(cw)
              .map((at) => `M${at} 0V${h}`)
              .join('')}
          />
          <Path
            d={lines(ch)
              .map((at) => `M0 ${at}H${w}`)
              .join('')}
          />
        </G>
        <Rect
          x={CLOTH + 5}
          y={CLOTH + 5}
          width={cw - 10}
          height={ch - 10}
          rx={inner - 5}
          ry={inner - 5}
          fill="none"
          stroke={colours.coral}
          strokeOpacity={0.55}
          strokeWidth={2}
          strokeDasharray="6 5"
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}
const CHECK = mix(colours.coral, colours.paperLight, 0.68);

const styles = StyleSheet.create({
  person: { position: 'absolute', alignItems: 'center', paddingTop: CHAIR_ABOVE },
  face: { zIndex: 1 },
  chair: { position: 'absolute' },
  card: {
    zIndex: 2,
    marginTop: -NAME_OVER,
    maxWidth: '100%',
    paddingHorizontal: NAME_PADDING.side - 1.5,
    paddingVertical: NAME_PADDING.edge,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  mine: { backgroundColor: '#ffe3a3', borderColor: colours.honeyDeep },
  // its middle is where the layout says
  jar: { position: 'absolute', transform: [{ translateX: '-50%' }, { translateY: '-50%' }] },
  top: { position: 'absolute' },
  shadow: { position: 'absolute', left: 0, right: 0, boxShadow: SHADOW.float },
});
