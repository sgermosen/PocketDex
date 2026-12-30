import type { AvatarLook } from '@game/core';
import { useEffect } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { feel } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import { useSize } from '../surfaces/use-size.ts';
import { useText } from '../text/useText.ts';
import { Words } from '../text/Words.tsx';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW, SPACE } from '../theme/tokens.ts';
import { TYPE } from '../theme/type.ts';
import { say } from '../voice.ts';
import { KeeperMedallion } from './KeeperMedallion.tsx';
import { GAP, rowIn, WIDEST } from './people-row.ts';

/** Members of the family and friends alike: everything that has a face and a name. */
export interface PersonToPick {
  playerId: string;
  /** As it is stored. The picker writes it in the language of this phone. */
  nickname: string;
  avatar: AvatarLook;
}
export interface PeoplePickerProps {
  people: readonly PersonToPick[];
  /** Nobody yet: null. */
  value: string | null;
  onChange(playerId: string): void;
  /** The question that is answered here, for screen readers: "For whom?" */
  label: string;
  testID?: string;
}

/** Faces to choose from. Nobody has to read, and whoever is the only one is chosen at once. */
export function PeoplePicker({ people, value, onChange, label, testID }: PeoplePickerProps) {
  const screen = useWindowDimensions();
  const [{ width: own }, row] = useSize();
  // the first guess is right for a picker that lies directly on a page, so nothing jumps there
  const width = Math.min(own || screen.width - 2 * SPACE.normal, WIDEST);
  const { across, size } = rowIn(width, Math.min(screen.fontScale, TYPE.label.grow));
  // half a point less: the width comes in whole points, and the last face may never fall into the next row
  const place = Math.floor((width - 0.5 - (across - 1) * GAP) / across);

  const only = people.length === 1 ? people[0]!.playerId : null;
  useEffect(() => {
    if (only !== null && only !== value) onChange(only);
  }, [only, value, onChange]);

  return (
    <View {...row} testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.people}>
      {people.map((person) => (
        <Face
          key={person.playerId}
          person={person}
          chosen={person.playerId === value}
          size={size}
          width={place}
          onPress={() => onChange(person.playerId)}
          {...(testID ? { testID: `${testID}-${person.playerId}` } : {})}
        />
      ))}
    </View>
  );
}

interface FaceProps {
  person: PersonToPick;
  chosen: boolean;
  size: number;
  width: number;
  onPress(): void;
  testID?: string;
}
function Face({ person, chosen, size, width, onPress, testID }: FaceProps) {
  const t = useText();
  const { accent, calm, readAloud, language } = useTheme();
  const name = t.nickname(person.nickname);
  const up = useSharedValue(chosen ? 1 : 0);
  const down = useSharedValue(0);
  useEffect(() => {
    up.value = glide(chosen ? 1 : 0, calm, 'pop');
  }, [chosen, calm, up]);
  const head = useAnimatedStyle(() => ({
    transform: [{ translateY: -4 * up.value }, { scale: 1 + 0.05 * up.value - 0.05 * down.value }],
  }));
  const ring = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, up.value)) }));
  const check = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, up.value * 2)),
    transform: [{ scale: Math.max(0, up.value) }],
  }));
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityLabel={name}
      aria-checked={chosen}
      onPressIn={() => {
        down.value = glide(1, calm, 'press');
      }}
      onPressOut={() => {
        down.value = glide(0, calm, 'pop');
      }}
      onPress={() => {
        feel.tap();
        if (readAloud) say({ text: name, language });
        onPress();
      }}
      style={[styles.face, { width }]}
    >
      <Animated.View style={[{ width: size, height: size }, head]} aria-hidden>
        <KeeperMedallion avatar={person.avatar} size={size} label={name} />
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: size / 2,
              borderWidth: Math.round(size * 0.08),
              borderColor: accent.face,
              boxShadow: `0px 0px 0px 2px ${accent.rim}`,
            },
            ring,
          ]}
        />
        <Animated.View style={[styles.check, { backgroundColor: accent.face, borderColor: accent.rim }, check]}>
          <Icon name="sign-check" size={20} color={accent.on} />
        </Animated.View>
      </Animated.View>
      <Words kind="label" align="center" lines={2} style={styles.name}>
        {name}
      </Words>
    </Pressable>
  );
}

const CHECK = 34;
const styles = StyleSheet.create({
  people: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignSelf: 'stretch',
    columnGap: GAP,
    rowGap: SPACE.medium,
  },
  face: { alignItems: 'center', gap: SPACE.small, paddingTop: SPACE.tiny },
  check: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: CHECK,
    height: CHECK,
    borderRadius: CHECK / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: SHADOW.low,
  },
  name: { alignSelf: 'stretch' },
});
