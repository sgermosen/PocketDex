import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { feel, glide, Portrait, useTheme } from '../../ui/index.ts';
import type { Friend } from './friends.ts';
import type { Box } from './places.ts';
import { EDGE, familyPhoto } from './places.ts';

/** Above and below the stickers. */
const AIR = 6;

export interface PaintedProps {
  /** What is free for them. */
  room: Box & { top: number };
  /** The ones that everybody sees first: the buddy, the team, the newest. */
  friends: readonly Friend[];
  /** The one that we look at. */
  star: Friend | null;
  onFriend(uid: string): void;
  /** A touch beside everybody. */
  onGround(): void;
}

/** The meadow on phones without the 3D picture: a family photo made of stickers. A touch brings one of them to the front, as in the real garden. */
export function Painted({ room, friends, star, onFriend, onGround }: PaintedProps) {
  const free = { width: room.width - 2 * EDGE, height: room.height - room.top - 2 * AIR };
  const seats = familyPhoto(star ? 1 : friends.length, free);
  const big = star ? Math.max(0, Math.min(room.width > 500 ? 320 : 208, free.height, free.width)) : 0;
  return (
    <>
      {star ? (
        // the round button and the way back of the phone do the same and have a name, so nobody hears it twice
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onGround}
          accessible={false}
          focusable={false}
          aria-hidden
          testID="painted-ground"
        />
      ) : null}
      <View style={[styles.meadow, { top: room.top + AIR, ...free }]} pointerEvents="box-none">
        {star ? (
          <Sticker friend={star} size={big} x={free.width / 2} y={free.height / 2} turn={0} onPress={onFriend} />
        ) : (
          friends.map((friend, i) => (
            <Sticker key={friend.creature.uid} friend={friend} {...seats[i]!} onPress={onFriend} />
          ))
        )}
      </View>
    </>
  );
}

interface StickerProps {
  friend: Friend;
  size: number;
  x: number;
  y: number;
  turn: number;
  onPress(uid: string): void;
}
function Sticker({ friend, size, x, y, turn, onPress }: StickerProps) {
  const { calm } = useTheme();
  const down = useSharedValue(0);
  const move = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn}deg` }, { scale: 1 - 0.06 * down.value }],
  }));
  const { creature, species, name } = friend;
  if (size < 20) return null;
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPressIn={() => {
        down.value = glide(1, calm, 'press');
      }}
      onPressOut={() => {
        down.value = glide(0, calm, 'pop');
      }}
      onPress={() => {
        feel.tap();
        onPress(creature.uid);
      }}
      style={[styles.sticker, { left: x - size / 2, top: y - size / 2, width: size, height: size }, move]}
      testID={`painted-${creature.uid}`}
    >
      <Portrait species={species} size={size} prismatic={creature.prismatic} nickname={creature.nickname} />
    </AnimatedPressable>
  );
}
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const styles = StyleSheet.create({
  meadow: { position: 'absolute', left: EDGE },
  sticker: { position: 'absolute' },
});
