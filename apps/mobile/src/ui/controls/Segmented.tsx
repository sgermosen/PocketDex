import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { feel } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW, SPACE, TOUCH } from '../theme/tokens.ts';

export interface Choice<Id extends string> {
  id: Id;
  label: string;
  icon?: IconName;
}
export interface SegmentedProps<Id extends string> {
  choices: readonly Choice<Id>[];
  value: Id;
  onChange: (id: Id) => void;
  label: string;
  testID?: string;
}

/** Two to four choices next to each other. A vinyl tile slides below the chosen one. */
export function Segmented<Id extends string>({ choices, value, onChange, label, testID }: SegmentedProps<Id>) {
  const { accent, calm } = useTheme();
  const [width, setWidth] = useState(0);
  const chosen = Math.max(
    0,
    choices.findIndex((choice) => choice.id === value),
  );
  const at = useSharedValue(chosen);
  useEffect(() => {
    at.value = glide(chosen, calm, 'pop');
  }, [chosen, calm, at]);
  const part = Math.max(0, (width - 12) / choices.length);
  const tile = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * part }] }));

  return (
    <View
      testID={testID}
      style={styles.slot}
      accessibilityRole="tablist"
      accessibilityLabel={label}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {part ? (
        <Animated.View
          style={[
            styles.tile,
            {
              width: part,
              backgroundColor: accent.face,
              borderColor: accent.rim,
              boxShadow: `inset 0px 3px 0px ${accent.light}, inset 0px -4px 0px ${accent.shade}, ${SHADOW.low}`,
            },
            tile,
          ]}
        />
      ) : null}
      {choices.map((choice, i) => (
        <Pressable
          key={choice.id}
          accessibilityRole="tab"
          accessibilityLabel={choice.label}
          aria-selected={i === chosen}
          onPress={() => {
            if (i === chosen) return;
            feel.tab();
            onChange(choice.id);
          }}
          style={styles.choice}
        >
          {choice.icon ? <Icon name={choice.icon} size={28} color={i === chosen ? accent.on : colours.ink} /> : null}
          <Words
            kind="label"
            lines={1}
            align="center"
            color={i === chosen ? accent.on : colours.ink}
            style={styles.label}
          >
            {choice.label}
          </Words>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    padding: 4,
    borderRadius: 24,
    borderWidth: 2,
    // solid colours and a hard edge: with a soft shadow that lets something through, browsers left black lines here while the tile was sliding
    borderColor: mix(colours.paperDeep, colours.ink, 0.18),
    backgroundColor: colours.paperDeep,
    boxShadow: `inset 0px 3px 0px ${mix(colours.paperDeep, colours.ink, 0.09)}`,
  },
  tile: { position: 'absolute', top: 4, bottom: 4, left: 4, borderRadius: 19, borderWidth: 2 },
  choice: {
    flex: 1,
    minHeight: TOUCH - 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.tiny,
    paddingVertical: SPACE.tiny,
  },
  label: { maxWidth: '100%' },
});
