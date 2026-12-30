import type { Clock, Creature, ItemDef, Species } from '@game/core';
import { heartProgress } from '@game/core';
import type { ComponentRef } from 'react';
import { useMemo, useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useGame } from '../../state/index.ts';
import type { Spot } from '../../ui/index.ts';
import {
  colours,
  feel,
  Heard,
  Icon,
  iconOr,
  Plate,
  SHADOW,
  Shelf,
  SPACE,
  TOUCH,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { TreatInBag } from './care.ts';
import { eatenToday, TREATS_A_DAY, treatsFor } from './care.ts';
import type { Carry } from './carry.tsx';

/** What the task and small thumbs ask for. On low phones the friend needs the rest. */
const PLATE = 64;

export interface TreatsProps {
  creature: Creature;
  species: Species;
  clock: Clock;
  carry: Carry;
  /** A phone on which every point counts: one row, and words only when there is nothing to touch. */
  low: boolean;
  /** Is this spot close enough to the mouth? */
  reaches: (at: Spot) => boolean;
  /** false = it was not taken, and goes back to the shelf. */
  onFeed: (item: ItemDef, from?: Spot) => boolean;
  /** Somebody offers one more although three were eaten. It is still nice to be asked. */
  onFull: () => void;
}

/** What is in the bag and tastes good, and three little plates that tell how much of it was eaten today. */
export function Treats({ creature, species, clock, carry, low, reaches, onFeed, onFull }: TreatsProps) {
  const t = useText();
  const bag = useGame((g) => g.player.bag);
  const content = useGame((g) => g.content);
  const treats = useMemo(() => treatsFor({ bag }, species, content), [bag, species, content]);
  const eaten = eatenToday(creature, clock);
  const full = eaten >= TREATS_A_DAY;
  const loved = heartProgress(creature.love) >= 1;
  const plate = low ? TOUCH : PLATE;
  // the last one of a kind is gone, the next kind moves up, and the second touch of a quick finger would give that one as well
  const movesUp = useRef(false);
  const feed: TreatsProps['onFeed'] = (item, from) => {
    if (movesUp.current) return false;
    const taken = onFeed(item, from);
    if (taken && treats.find((treat) => treat.item.id === item.id)?.count === 1) {
      movesUp.current = true;
      setTimeout(() => {
        movesUp.current = false;
      }, MOVES_UP_MS);
    }
    return taken;
  };

  const line = full
    ? t('creature.treats.full')
    : treats.length === 0
      ? t('creature.treats.none')
      : t(loved ? 'creature.treats.allHearts' : 'creature.treats.title');
  /** Pictures say it as well: an empty bag is filled at the well. */
  const empty = treats.length === 0 && !full;
  // large letters need the whole width, a shelf of pictures does not
  const { fontScale } = useWindowDimensions();
  const flat = low && (fontScale < 1.3 || !(full || empty));
  const words = (
    <Heard text={line} onHear={full ? onFull : undefined} style={styles.words}>
      <View style={styles.said}>
        {empty ? <Icon name="stage-well" size={low ? 44 : 56} /> : null}
        <Words
          kind={low && empty ? 'label' : 'strong'}
          style={styles.words}
          accessibilityLiveRegion="polite"
          testID="treats-line"
        >
          {line}
        </Words>
      </View>
    </Heard>
  );
  const shelf = (
    <View style={[styles.shelf, full && styles.resting]} aria-hidden={full} pointerEvents={full ? 'none' : 'auto'}>
      <Shelf
        items={treats}
        keyOf={({ item }) => item.id}
        plate={plate}
        label={t('creature.treats.title')}
        role="list"
        testID="treats"
        draw={(treat) => (
          <Treat treat={treat} size={plate} resting={full} carry={carry} reaches={reaches} onFeed={feed} />
        )}
      />
    </View>
  );
  // with an empty bag three empty plates would only take the room of the words
  const plates = empty && eaten === 0 ? null : <Eaten count={eaten} upright={flat} />;
  if (flat)
    return (
      <View style={[styles.row, styles.flat, { minHeight: plate + SPACE.small }]}>
        {plates}
        {full || empty ? words : shelf}
      </View>
    );
  return (
    <>
      <View style={styles.row}>
        {words}
        {plates}
      </View>
      {treats.length === 0 ? null : full ? (
        <Pressable
          accessible={false}
          focusable={false}
          onPress={() => {
            feel.tap();
            onFull();
          }}
          testID="treats-resting"
        >
          {shelf}
        </Pressable>
      ) : (
        shelf
      )}
    </>
  );
}

const MOVES_UP_MS = 400;

interface TreatProps extends Pick<TreatsProps, 'carry' | 'reaches' | 'onFeed'> {
  treat: TreatInBag;
  size: number;
  resting: boolean;
}
/** One treat on the shelf. A touch gives it, and so does pulling it up to the mouth: sideways the shelf moves instead. */
function Treat({ treat: { item, count, favourite }, size, resting, carry, reaches, onFeed }: TreatProps) {
  const t = useText();
  const box = useRef<ComponentRef<typeof View>>(null);
  const home = useRef<Spot>({ x: 0, y: 0 });
  /** The browser sends a click after a drag as well: what was carried has been answered already. */
  const carried = useRef(false);
  const where = (then: (at: Spot) => void): void =>
    box.current?.measureInWindow((x, y, w, h) => {
      home.current = { x: x + w / 2, y: y + h / 2 };
      then(home.current);
    });
  const drag = usePanGesture({
    runOnJS: true,
    enabled: !resting,
    activeOffsetY: -12,
    failOffsetX: [-14, 14],
    onBegin: () => {
      carried.current = false;
      where(() => undefined);
    },
    onActivate: ({ absoluteX, absoluteY }) => {
      carried.current = true;
      carry.lift(item, { x: absoluteX, y: absoluteY });
    },
    onUpdate: ({ absoluteX, absoluteY }) => carry.move({ x: absoluteX, y: absoluteY }),
    onDeactivate: ({ absoluteX, absoluteY, canceled }) => {
      // when the phone takes the finger away, nobody has given it
      if (canceled || !reaches({ x: absoluteX, y: absoluteY }) || !onFeed(item)) carry.putBack(home.current);
    },
  });
  const name = { name: item.name, count };
  return (
    <GestureDetector gesture={drag} touchAction="pan-x">
      <View ref={box} collapsable={false}>
        <Plate
          label={t(favourite ? 'creature.treats.favourite' : 'creature.treats.plate', name)}
          role="button"
          feeling={null}
          onPress={() => {
            if (!carried.current) where((at) => void onFeed(item, at));
          }}
          style={{ height: size }}
          testID={`treat-${item.id}`}
        >
          <View style={carry.held && carry.item?.id === item.id && styles.taken}>
            <Icon name={iconOr(item.icon, 'treats')} size={size - 20} />
          </View>
          <View style={styles.count}>
            <Words kind="number" lines={1} maxFontSizeMultiplier={1.1} style={styles.number}>
              {count > 99 ? '99+' : count}
            </Words>
          </View>
          {favourite ? (
            <View style={styles.favourite}>
              <Icon name="heart" size={22} />
            </View>
          ) : null}
        </Plate>
      </View>
    </GestureDetector>
  );
}

/** Three little plates. What it has eaten today leaves crumbs and a small tick, never colour alone. */
function Eaten({ count, upright }: { count: number; upright: boolean }) {
  const t = useText();
  const { calm } = useTheme();
  return (
    <View
      style={[styles.plates, upright && styles.upright]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('creature.treats.eaten', { have: count, need: TREATS_A_DAY })}
      testID="eaten"
    >
      {Array.from({ length: TREATS_A_DAY }, (_, i) => (
        <View key={i} style={[styles.dish, upright && styles.small]}>
          <View style={styles.rim} />
          {i < count ? (
            <Animated.View
              style={styles.eaten}
              entering={calm ? FadeIn.duration(150) : ZoomIn.springify().damping(12).stiffness(320)}
            >
              <Icon name="sign-check" size={upright ? 12 : 17} color={colours.cream} />
            </Animated.View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  // the friend above needs these points more than the paper does
  flat: { marginVertical: -7 },
  words: { flex: 1 },
  said: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  shelf: { flexGrow: 1, flexShrink: 1 },
  resting: { opacity: 0.45 },
  taken: { opacity: 0.3 },
  count: {
    position: 'absolute',
    right: 3,
    bottom: 1,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colours.paperLight,
  },
  number: { fontSize: 15, lineHeight: 18 },
  favourite: { position: 'absolute', left: -5, top: -6 },
  plates: { flexDirection: 'row', gap: 5 },
  upright: { flexDirection: 'column', gap: 2 },
  dish: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fffefb',
    borderWidth: 2,
    borderColor: colours.paperEdge,
    boxShadow: SHADOW.low,
  },
  small: { width: 20, height: 20, borderRadius: 10 },
  rim: { ...StyleSheet.absoluteFill, margin: 3, borderRadius: 12, borderWidth: 1.5, borderColor: colours.paperDeep },
  eaten: {
    ...StyleSheet.absoluteFill,
    margin: -2,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.good,
  },
});
