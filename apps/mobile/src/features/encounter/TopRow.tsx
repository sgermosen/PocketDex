import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Icon, IconButton, SPACE, TOUCH, useText, Words } from '../../ui/index.ts';

export interface TopRowProps {
  /** The way out. Not in the last beats, where nothing waits any more. */
  later: boolean;
  onLater(): void;
  /** The door into the real room. null = this phone or this family has none, or it is too late to go in. */
  door: { open: boolean; onPress(): void } | null;
  /** One lantern for each round. null = not now. */
  rounds: { round: number; rounds: number } | null;
  /** Children under seven only see the lanterns. */
  numbers: boolean;
}

/** Points. Below this four lanterns and two buttons need to move closer together. */
const NARROW = 360;

/** The upper edge. In its right corner is the door into the real room, and in there the same corner closes the camera. */
export function TopRow({ later, onLater, door, rounds, numbers }: TopRowProps) {
  const t = useText();
  const narrow = useWindowDimensions().width < NARROW;
  return (
    <View style={styles.row} pointerEvents="box-none">
      <View style={styles.corner} pointerEvents="box-none">
        {later ? (
          <IconButton
            icon="sign-back"
            label={t('encounter.leave.later')}
            feeling="back"
            onPress={onLater}
            testID="encounter-later"
          />
        ) : null}
      </View>
      {rounds ? (
        <Animated.View
          style={[styles.lanterns, narrow && styles.close]}
          entering={FadeIn.duration(300)}
          exiting={FadeOut.duration(200)}
          accessible
          accessibilityLabel={t('encounter.soothe.round', rounds)}
          testID="encounter-rounds"
        >
          {Array.from({ length: rounds.rounds }, (_, i) => (
            <Icon key={i} name={i < rounds.round ? 'light' : 'lantern-asleep'} size={narrow ? 22 : 32} />
          ))}
          {numbers ? (
            <Words kind="label" style={styles.number}>
              {t('common.progress', { have: rounds.round, need: rounds.rounds })}
            </Words>
          ) : null}
        </Animated.View>
      ) : null}
      <View style={styles.corner} pointerEvents="box-none">
        {door ? (
          <IconButton
            icon={door.open ? 'sign-close' : 'room'}
            label={t(door.open ? 'ar.button.leave' : 'ar.button.enter')}
            feeling={door.open ? 'close' : 'tap'}
            onPress={door.onPress}
            testID={door.open ? 'encounter-leave-room' : 'encounter-room'}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: TOUCH + 5 },
  corner: { width: TOUCH, height: TOUCH + 5 },
  lanterns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: SPACE.tiny,
    paddingHorizontal: SPACE.medium,
    borderRadius: 24,
    backgroundColor: 'rgba(255,253,246,0.9)',
  },
  close: { paddingHorizontal: SPACE.small },
  number: { marginLeft: SPACE.tiny },
});
