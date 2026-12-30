import { useEffect, useMemo, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, StyleProp, ViewStyle } from 'react-native';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { Feeling } from '../feel.ts';
import { feel } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import { alpha, mix } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { ROUND, SHADOW, SPACE, TOUCH } from '../theme/tokens.ts';
import type { PlateRange } from './plate-width.ts';
import { EDGE, plateWidth } from './plate-width.ts';
import { scroller } from './Scroller.tsx';
import { useSize } from './use-size.ts';

export interface ShelfProps<T> {
  items: readonly T[];
  keyOf: (item: T) => string;
  chosen?: string | null;
  /** Width of one plate in points. A range: all side by side if that is possible, otherwise the next one always peeks in. */
  plate: number | PlateRange;
  draw: (item: T) => React.ReactElement;
  /** What stands here, for screen readers: "Hats". */
  label?: string;
  /** What the plates are together. A row of tabs is a 'tablist'. */
  role?: 'radiogroup' | 'tablist' | 'list';
  testID?: string;
}

/**
 * One row of plates that a finger pushes sideways. The chosen one comes to the middle, so nobody has to swipe. It belongs into the
 * `panel` of OnStage or onto a card with SPACE.normal around it: its plates run out softly at the seam of the paper. A short row
 * stands in the middle. Other things on it: give it another `key`, then it begins at the front again.
 */
export function Shelf<T>({
  items,
  keyOf,
  chosen = null,
  plate: wish,
  draw,
  label,
  role = 'radiogroup',
  testID,
}: ShelfProps<T>) {
  const { calm } = useTheme();
  const list = useRef<FlatList<T>>(null);
  // a sleeping screen has no width, but its shelf stays where it was
  const [{ width: room }, window] = useSize();
  const [at, setAt] = useState<'fits' | 'start' | 'middle' | 'end'>('fits');
  /** On its way: the second tap of a small finger would land on the neighbour. */
  const [moving, setMoving] = useState(false);
  const now = useRef(0);

  const plate = typeof wish === 'number' ? wish : plateWidth(room, items.length, SPACE.small, wish);
  const step = plate + SPACE.small;
  const length = items.length * step - SPACE.small + 2 * EDGE;
  const furthest = Math.max(0, length - room);
  const index = chosen === null ? -1 : items.findIndex((item) => keyOf(item) === chosen);
  const place = index < 0 ? null : Math.min(furthest, Math.max(0, EDGE + index * step - (room - plate) / 2));

  const see = (x: number): void => {
    now.current = x;
    setAt(furthest <= MORE ? 'fits' : x <= MORE ? 'start' : x >= furthest - MORE ? 'end' : 'middle');
  };
  const latest = useRef(see);
  latest.current = see;
  // the first time it simply lies there, later everybody sees it move
  const opened = useRef(false);
  useEffect(() => {
    if (room <= 0) return;
    if (place !== null) list.current?.scrollToOffset({ offset: place, animated: opened.current && !calm });
    if (opened.current && place !== null && Math.abs(place - now.current) > MORE) setMoving(true);
    // also when a phone was turned or unfolded: then there is more, or nothing more
    latest.current(opened.current ? now.current : (place ?? 0));
    opened.current = true;
  }, [place, room, calm]);
  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => setMoving(false), ON_ITS_WAY_MS);
    return () => clearTimeout(timer);
  }, [moving]);

  const layout = useMemo(
    () => (_: unknown, i: number) => ({ length: step, offset: EDGE + i * step, index: i }),
    [step],
  );
  return (
    <View
      {...window}
      style={styles.window}
      // a touch ends here and does not fall through to what lies below
      pointerEvents={moving ? 'box-only' : 'auto'}
      testID={testID}
      accessibilityRole={role}
      {...(label ? { accessibilityLabel: label } : {})}
    >
      <FlatList
        ref={list}
        // how wide the plates are is known only when the shelf is
        style={typeof wish !== 'number' && room <= 0 ? styles.unknown : undefined}
        horizontal
        renderScrollComponent={scroller}
        data={items}
        keyExtractor={keyOf}
        // not `gap`: what is not drawn any more leaves an empty box behind, and that one would get a gap as well
        renderItem={({ item, index: i }) => (
          <View style={{ width: plate, marginRight: i < items.length - 1 ? SPACE.small : 0 }}>{draw(item)}</View>
        )}
        getItemLayout={layout}
        // a whole drawer at once: while the 3D picture is busy the rest would come late, and a finger would push emptiness
        initialNumToRender={24}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={32}
        onScroll={({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => see(nativeEvent.contentOffset.x)}
        contentContainerStyle={styles.row}
      />
      {at === 'middle' || at === 'end' ? <View style={[styles.soft, styles.left]} /> : null}
      {at === 'middle' || at === 'start' ? <View style={[styles.soft, styles.right]} /> : null}
    </View>
  );
}

export interface PlateProps {
  /** Everything that can be seen on it in one sentence: "Sun Hat, 220 buttons". */
  label: string;
  onPress(): void;
  /** This one is being looked at, or is open. */
  selected?: boolean;
  /** A tick in the corner: it is worn, it is yours, it comes along. Never colour alone. */
  tick?: boolean;
  /** 'checkbox' where several can be chosen, 'tab' for a drawer. */
  role?: 'radio' | 'checkbox' | 'tab' | 'button';
  round?: number;
  feeling?: Feeling | null;
  /** Default: as high as what lies on it, at least one thumb. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children?: React.ReactNode;
}

/** One thing on a shelf: a plate of light paper that comes up when it is chosen. As wide as the `plate` of its shelf. */
export function Plate({
  label,
  onPress,
  selected = false,
  tick = false,
  role = 'radio',
  round = ROUND.medium + 4,
  feeling = 'tap',
  style,
  testID,
  children,
}: PlateProps) {
  const { accent, calm } = useTheme();
  const up = useSharedValue(selected ? 1 : 0);
  const down = useSharedValue(0);
  useEffect(() => {
    up.value = glide(selected ? 1 : 0, calm, 'pop');
  }, [selected, calm, up]);
  const move = useAnimatedStyle(() => ({
    transform: [{ translateY: down.value * 2 - 3 * up.value }, { scale: 1 + 0.03 * up.value - 0.03 * down.value }],
  }));
  const ring = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, up.value)) }));
  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole={role}
      accessibilityLabel={label}
      {...(role === 'button' ? {} : role === 'tab' ? { 'aria-selected': selected } : { 'aria-checked': selected })}
      onPressIn={() => {
        down.value = glide(1, calm, 'press');
      }}
      onPressOut={() => {
        down.value = glide(0, calm, 'pop');
      }}
      onPress={() => {
        if (feeling) feel[feeling]();
        onPress();
      }}
      style={[
        styles.plate,
        { borderRadius: round },
        selected && { backgroundColor: mix(accent.face, colours.paperLight, 0.8) },
        style,
        move,
      ]}
    >
      {children}
      <Animated.View style={[styles.ring, { borderRadius: round, borderColor: accent.face }, ring]} />
      {tick ? (
        <View style={[styles.tick, { backgroundColor: accent.face, borderColor: accent.rim }]}>
          <Icon name="sign-check" size={14} color={accent.on} />
        </View>
      ) : null}
    </AnimatedPressable>
  );
}
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Less than this is nothing that anybody would push for. */
const MORE = 4;
/** Until the shelf has come to rest, and the second tap of a double tap is over. */
const ON_ITS_WAY_MS = 420;
/** Room for a plate that comes up, for its tick and for its shadow. */
const AIR = 8;
const clear = alpha(colours.paper, 0);

const styles = StyleSheet.create({
  window: { marginHorizontal: -EDGE, marginVertical: SPACE.tiny - AIR },
  unknown: { opacity: 0 },
  row: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: EDGE, paddingVertical: AIR },
  soft: { position: 'absolute', top: 0, bottom: 0, width: SPACE.large, pointerEvents: 'none' },
  left: { left: 0, backgroundImage: `linear-gradient(to left, ${clear}, ${colours.paper})` },
  right: { right: 0, backgroundImage: `linear-gradient(to right, ${clear}, ${colours.paper})` },
  plate: {
    flexGrow: 1,
    minHeight: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  // over the border of the plate, so that nothing on it moves when it is chosen
  ring: { position: 'absolute', top: -2, right: -2, bottom: -4, left: -2, borderWidth: 4, pointerEvents: 'none' },
  tick: {
    position: 'absolute',
    right: -4,
    top: -5,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
