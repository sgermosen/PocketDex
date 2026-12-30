import type { AvatarLook, OfferedCreature } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import {
  colours,
  Drawn,
  feel,
  glide,
  Icon,
  inSentences,
  MarkedFace,
  mix,
  ROUND,
  SPACE,
  seam,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { openHand } from './hand-art.ts';
import { Somebody, useFacts } from './Somebody.tsx';
import type { Table } from './table.ts';
import { hopAt, LOWEST, tableIn } from './table.ts';

/** Somebody who sits at the table. */
export interface Seat {
  /** As people read it: "You" or the invented name of the other one. */
  name: string;
  avatar: AvatarLook;
  /** null = the hand is still empty. */
  offer: OfferedCreature | null;
  nodded: boolean;
}
export interface TwoHandsProps {
  mine: Seat;
  /** null = nobody was asked yet. */
  other: Seat | null;
  /** Both hop over to the other hand and stay there. */
  swapped?: boolean;
  /** This player has shown nobody yet: the empty hand can be touched. */
  onChoose?: (() => void) | undefined;
}

export const HOPS_MS = 1_050;
const FELT = colours.teal;

/** Two open hands over a table, the own one below. Whoever stands on them is all that there is to see: no value, no sign that says "good". */
export function TwoHands({ mine, other, swapped = false, onChoose }: TwoHandsProps) {
  const { width, fontScale } = useWindowDimensions();
  const [height, setHeight] = useState(0);
  const table = useMemo(() => tableIn(width, height, fontScale), [width, height, fontScale]);
  return (
    <View
      style={[styles.table, { width, marginHorizontal: -SPACE.normal }]}
      onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
    >
      <View style={styles.felt} aria-hidden>
        {/* large words on a low table need all of it, and a seam behind letters is hard on weak eyes */}
        {table.tight && table.build === 'low' ? null : (
          <View style={seam(mix(FELT, colours.paper, 0.4), 7, ROUND.huge)} />
        )}
      </View>
      {height > 0 ? (
        <>
          {other ? (
            <Side key={other.name} seat={other} table={table} width={width} up={false} swapped={swapped} />
          ) : null}
          <Side seat={mine} table={table} width={width} up swapped={swapped} onChoose={onChoose} />
        </>
      ) : null}
    </View>
  );
}

interface SideProps {
  seat: Seat;
  table: Table;
  width: number;
  /** The side of this player, below. Its Brumigo hops up. */
  up: boolean;
  swapped: boolean;
  onChoose?: (() => void) | undefined;
}
function Side({ seat, table, width, up, swapped, onChoose }: SideProps) {
  const t = useText();
  const { calm } = useTheme();
  const { offer, nodded, avatar, name } = seat;
  const { name: species, facts, brief, said } = useFacts(offer);
  const hand = useMemo(() => openHand(avatar), [avatar]);
  const mirrored = up ? 1 : -1;
  const low = table.build === 'low';
  const large = table.build === 'large';
  const little = low || table.tight;
  const side = low ? 'left' : 'center';

  /** It comes in from its own side of the window. */
  const here = useSharedValue(calm ? 1 : 0);
  const breath = useSharedValue(0);
  useEffect(() => {
    here.value = withDelay(calm ? 0 : up ? 120 : 260, glide(1, calm, 'settle'));
    if (calm) return;
    const move = (to: number) => withTiming(to, { duration: 1_600, easing: Easing.inOut(Easing.sin) });
    breath.value = withDelay(up ? 900 : 1_700, withRepeat(withSequence(move(1), move(0)), -1));
    return () => {
      breath.value = 0;
    };
  }, [calm, up, here, breath]);
  const arm = useAnimatedStyle(() => ({
    transform: [{ translateX: -mirrored * table.hand * (1 - here.value) }, { translateY: -3 * breath.value }],
  }));

  const over = useSharedValue(swapped ? 1 : 0);
  useEffect(() => {
    if (swapped) over.value = withTiming(1, { duration: calm ? 240 : HOPS_MS, easing: Easing.inOut(Easing.cubic) });
  }, [swapped, calm, over]);
  /** Whoever nods jumps for joy, once. */
  const joy = useSharedValue(0);
  const before = useRef(nodded);
  useEffect(() => {
    if (nodded && !before.current && !calm)
      joy.value = withSequence(
        withTiming(1, { duration: 170, easing: Easing.out(Easing.quad) }),
        glide(0, calm, 'pop'),
      );
    before.current = nodded;
  }, [nodded, calm, joy]);
  const standing = useAnimatedStyle(() => {
    const way = calm
      ? { x: mirrored * (width - table.hand) * over.value, y: -mirrored * table.row * over.value }
      : hopAt(over.value, table, width, up);
    return {
      transform: [
        { translateX: way.x - mirrored * table.hand * (1 - here.value) },
        { translateY: way.y - 3 * breath.value * (1 - over.value) - joy.value * table.sticker * 0.16 },
      ],
    };
  });

  const top = up ? table.row : 0;
  const edge = up ? { left: 0 } : { right: 0 };
  const place = {
    [up ? 'left' : 'right']: table.at.x,
    top: top + table.at.y,
    width: table.sticker,
    height: table.sticker,
  };
  return (
    <>
      <Animated.View style={[styles.free, edge, { top: top + table.above }, arm]} aria-hidden>
        <View style={up ? undefined : styles.mirror}>
          <Drawn drawing={hand} size={table.hand} />
        </View>
      </Animated.View>
      <View
        accessible
        accessibilityLabel={inSentences([name, said || t('trade.empty'), ...(nodded ? [t('trade.nodded')] : [])])}
        style={[
          styles.free,
          styles.beside,
          low && styles.low,
          { top, height: table.row, width: table.words },
          up ? { right: 0, paddingRight: SPACE.large } : { left: 0, paddingLeft: SPACE.large },
        ]}
        testID={up ? 'mine' : 'other'}
      >
        <MarkedFace avatar={avatar} size={table.face} sign={nodded ? 'sign-check' : null} />
        <View style={low ? styles.narrow : styles.wide}>
          <Words kind={large ? 'strong' : 'label'} align={side} lines={little ? 1 : 2}>
            {name}
          </Words>
          {offer && !swapped ? (
            <>
              {/* every species is one long word: in two lines it would be torn apart */}
              <Words kind={low ? 'strong' : large ? 'title' : 'heading'} align={side} lines={1}>
                {species}
              </Words>
              <Words kind={large ? 'body' : 'label'} color="soft" align={side} lines={table.tight ? 1 : 2}>
                {little ? brief : facts}
              </Words>
            </>
          ) : null}
        </View>
      </View>
      {offer ? (
        <Animated.View style={[styles.free, styles.above, place, standing]} aria-hidden>
          <Arriving key={offer.uid}>
            <Somebody offer={offer} size={table.sticker} />
          </Arriving>
        </Animated.View>
      ) : onChoose ? (
        <Animated.View style={[styles.free, place, standing]}>
          <EmptyPlace size={table.sticker} onPress={onChoose} />
        </Animated.View>
      ) : null}
    </>
  );
}

/** Whoever is laid down while somebody looks hops onto the hand. Those who were there before come in with it. */
function Arriving({ children }: { children: React.ReactNode }) {
  const { calm } = useTheme();
  const here = useSharedValue(0);
  useEffect(() => {
    here.value = glide(1, calm, 'pop');
  }, [calm, here]);
  const pop = useAnimatedStyle(() => ({
    opacity: Math.min(1, here.value * 3),
    transform: [{ translateY: -30 * (1 - here.value) }, { scale: 0.5 + 0.5 * here.value }],
  }));
  return <Animated.View style={pop}>{children}</Animated.View>;
}

/** The free place on the own hand. It does the same as the big button. */
function EmptyPlace({ size, onPress }: { size: number; onPress(): void }) {
  const t = useText();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('trade.answer')}
      onPress={() => {
        feel.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.empty,
        { width: size, height: size, borderRadius: size / 2 },
        pressed && styles.pressed,
      ]}
      testID="empty-hand"
    >
      <Icon name="sign-plus" size={Math.round(size * 0.36)} color={colours.inkSoft} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // as wide as the window, also on a tablet: an arm that begins in the middle of the table would look cut off
  table: { flexGrow: 1, minHeight: LOWEST, alignSelf: 'center', overflow: 'hidden' },
  felt: {
    position: 'absolute',
    top: 0,
    right: SPACE.normal,
    bottom: 0,
    left: SPACE.normal,
    borderRadius: ROUND.huge,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: mix(FELT, colours.paper, 0.45),
    backgroundColor: mix(FELT, colours.paperLight, 0.78),
  },
  free: { position: 'absolute' },
  // whoever hops over passes in front of both hands and stands on the other one
  above: { zIndex: 1 },
  mirror: { transform: [{ scaleX: -1 }] },
  beside: { alignItems: 'center', justifyContent: 'center', gap: SPACE.tiny, paddingHorizontal: SPACE.small },
  low: { flexDirection: 'row', gap: SPACE.small },
  narrow: { flexShrink: 1 },
  // a line that has to fit needs to know how much room there is
  wide: { alignSelf: 'stretch' },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: colours.inkFaint,
    backgroundColor: 'rgba(255,253,246,0.72)',
  },
  pressed: { transform: [{ scale: 0.95 }] },
});
