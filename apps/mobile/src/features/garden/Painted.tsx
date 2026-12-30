import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { feel, glide, Portrait, useText, useTheme } from '../../ui/index.ts';
import type { Friend } from './friends.ts';
import type { Box } from './places.ts';
import { familyPhoto } from './places.ts';

export interface PaintedProps {
  /** What is free for them. */
  room: Box & { left: number };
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
  const t = useText();
  const seats = familyPhoto(star ? 1 : friends.length, room);
  const big = star ? Math.max(0, Math.min(room.width > 500 ? 320 : 208, room.height - 12, room.width)) : 0;
  return (
    <>
      {star ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onGround}
          accessibilityRole="button"
          accessibilityLabel={t('garden.back')}
          testID="painted-ground"
        />
      ) : null}
      <View
        style={[styles.meadow, { left: room.left, width: room.width, height: room.height }]}
        pointerEvents="box-none"
      >
        {star ? (
          <Sticker friend={star} size={big} x={room.width / 2} y={room.height / 2} turn={0} onPress={onFriend} />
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
  meadow: { position: 'absolute', top: 0 },
  sticker: { position: 'absolute' },
});
