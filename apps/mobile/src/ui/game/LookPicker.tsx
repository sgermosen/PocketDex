import type { AvatarLook } from '@game/core';
import type { TextKey } from '@game/i18n';
import type { ComponentRef } from 'react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { toyColour } from '../controls/Button.tsx';
import { Toy } from '../controls/Toy.tsx';
import { feel } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import { keeperDrawing } from '../icons/keeper.ts';
import { lookDrawing } from '../icons/look.ts';
import { Card } from '../surfaces/Card.tsx';
import { useText } from '../text/useText.ts';
import { mix } from '../theme/colour-math.ts';
import { colours, vinyl } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW, SPACE, TOUCH } from '../theme/tokens.ts';
import type { LookChoice, LookPart } from './look.ts';
import { LOOK_CHOICES, LOOK_PARTS } from './look.ts';
import { Drawn } from './Portrait.tsx';

export interface LookPickerProps {
  look: AvatarLook;
  onChange(look: AvatarLook): void;
}

/** Every choice has its name there, a test looks after it. */
type LookText = Extract<TextKey, `onboarding.look.${string}`>;

/** Space between the card and what lies on it, and between two tabs. On the narrowest phone six tabs need every point. */
const roomFor = (width: number): { edge: number; gap: number } =>
  width < 330 ? { edge: 8, gap: 3 } : { edge: SPACE.normal, gap: SPACE.small };
/** Three heights that can be told apart at a glance. */
const BODY: Record<AvatarLook['body'], number> = { small: 0.62, medium: 0.79, tall: 0.96 };

/**
 * Makes a keeper: a card with six small tabs, and one row of pictures for the open one. Every picture is the keeper itself with that
 * one thing changed, so nobody has to read. It holds no state but the open tab.
 */
export function LookPicker({ look, onChange }: LookPickerProps) {
  const t = useText();
  const { accent, bigButtons } = useTheme();
  const [part, setPart] = useState<LookPart>('skin');
  const [width, setWidth] = useState(0);
  const { edge, gap } = roomFor(width);
  const tab = Math.min(TOUCH, Math.floor((width - edge * 2 - gap * (LOOK_PARTS.length - 1)) / LOOK_PARTS.length));
  const size = bigButtons ? 76 : 64;

  return (
    <Card stitched={false} style={styles.card} testID="look-picker">
      <View
        style={[styles.tabs, { paddingHorizontal: edge }]}
        accessibilityRole="tablist"
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {width > 0
          ? LOOK_PARTS.map((one) => (
              <Toy
                key={one}
                label={t(`onboarding.look.parts.${one}`)}
                role="tab"
                state={{ selected: one === part }}
                held={one === part}
                colour={one === part ? accent : toyColour('secondary', accent)}
                round={Math.round(tab * 0.32)}
                thick={5}
                feeling="tab"
                onPress={() => setPart(one)}
                style={{ width: tab, minWidth: tab, height: tab + 5, minHeight: tab + 5 }}
                testID={`look-${one}`}
              >
                <Picture part={one} look={look} size={Math.round(tab * 0.72)} />
              </Toy>
            ))
          : null}
      </View>
      <Shelf key={part} part={part} look={look} size={size} edge={edge} onChange={onChange} />
    </Card>
  );
}

/** The own colour on a tab of the same colour would be gone: every picture lies on a small patch of paper. */
function Picture({ part, look, size }: { part: LookPart; look: AvatarLook; size: number }) {
  const drawing = useMemo(() => lookDrawing(part, look), [part, look]);
  return (
    <View style={[styles.patch, { width: size, height: size, borderRadius: size * 0.36 }]}>
      <Drawn drawing={drawing} size={Math.round(size * 0.86)} />
    </View>
  );
}

function Shelf({ part, look, size, edge, onChange }: LookPickerProps & { part: LookPart; size: number; edge: number }) {
  const t = useText();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const choices: ReadonlyArray<LookChoice> = LOOK_CHOICES[part];
  const chosen = choices.findIndex(({ value }) => value === look[part]);
  const all = choices.length * (size + SPACE.small) - SPACE.small + edge * 2;

  // what is chosen can be seen when the shelf opens and when the dice have rolled
  const place = Math.max(0, edge + chosen * (size + SPACE.small) - (width - size) / 2);
  const opened = useRef(false);
  useEffect(() => {
    if (!width) return;
    list.current?.scrollTo({ x: place, animated: opened.current });
    opened.current = true;
  }, [place, width]);

  const partName = t(`onboarding.look.parts.${part}`);
  return (
    <ScrollView
      ref={list}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityRole="radiogroup"
      accessibilityLabel={partName}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      // a short shelf stands in the middle, a long one runs out of the picture: there is more
      contentContainerStyle={[
        styles.shelf,
        { paddingHorizontal: edge },
        width > all && { minWidth: width, justifyContent: 'center' },
      ]}
    >
      {choices.map(({ id, value }) => (
        <Choice
          key={id}
          part={part}
          look={{ ...look, [part]: value }}
          size={size}
          label={`${partName}: ${t(`onboarding.look.${part}.${id}` as LookText)}`}
          selected={value === look[part]}
          onPress={() => onChange({ ...look, [part]: value })}
          testID={`look-${part}-${id}`}
        />
      ))}
    </ScrollView>
  );
}

interface ChoiceProps {
  part: LookPart;
  /** The keeper with this choice. */
  look: AvatarLook;
  size: number;
  label: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
}
function Choice({ part, look, size, label, selected, onPress, testID }: ChoiceProps) {
  const { accent, calm } = useTheme();
  const up = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    up.value = glide(selected ? 1 : 0, calm, 'pop');
  }, [selected, calm, up]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: -3 * up.value }, { scale: 1 + up.value * 0.05 }] }));
  return (
    <AnimatedPressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected }}
      onPress={() => {
        feel.tap();
        onPress();
      }}
      style={[
        styles.choice,
        { width: size, height: size, borderRadius: size * 0.34 },
        selected && {
          borderColor: accent.rim,
          borderWidth: 4,
          backgroundColor: mix(accent.face, colours.paperLight, 0.72),
        },
        move,
      ]}
      testID={testID}
    >
      <Face part={part} look={look} size={size - 12} />
      {selected ? (
        <View style={[styles.check, { backgroundColor: accent.face, borderColor: accent.rim }]}>
          <Icon name="sign-check" size={13} color={accent.on} />
        </View>
      ) : null}
    </AnimatedPressable>
  );
}
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The things themselves are clearer than a tiny face with them. */
const THINGS = { 'hearing-aid': 'hearing-aid', wheelchair: 'wheelchair', glasses: 'glasses' } as const;

const Face = memo(
  function Face({ part, look, size }: Pick<ChoiceProps, 'part' | 'look' | 'size'>) {
    if (part === 'color') {
      const toy = vinyl(look.color);
      return (
        <View
          style={{
            width: size - 8,
            height: size - 8,
            borderRadius: size,
            borderWidth: 2,
            borderColor: toy.rim,
            backgroundColor: toy.face,
            boxShadow: `inset 0px 3px 0px ${toy.light}, inset 0px -4px 0px ${toy.shade}`,
          }}
        />
      );
    }
    if (part === 'aid' && look.aid !== 'none') return <Icon name={THINGS[look.aid]} size={size - 4} />;
    // nobody could tell the colours apart on a bald head or below a scarf
    const shown =
      part === 'hairColor' && (look.hair === 'bald' || look.hair === 'headscarf') ? { hair: 'waves' as const } : null;
    return (
      <View style={styles.face}>
        <Drawn drawing={keeperDrawing({ ...look, ...shown })} size={part === 'body' ? size * BODY[look.body] : size} />
      </View>
    );
  },
  (a, b) => a.part === b.part && a.size === b.size && JSON.stringify(a.look) === JSON.stringify(b.look),
);

const styles = StyleSheet.create({
  // the row of choices runs under the edge of the card: there is more
  card: { padding: 0, paddingVertical: SPACE.small, gap: SPACE.tiny, overflow: 'hidden' },
  tabs: { flexDirection: 'row', justifyContent: 'space-between', minHeight: 49 },
  patch: { alignItems: 'center', justifyContent: 'center', backgroundColor: colours.paperLight },
  shelf: { gap: SPACE.small, paddingTop: 9, paddingBottom: 6 },
  choice: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  face: { flex: 1, justifyContent: 'flex-end' },
  check: {
    position: 'absolute',
    right: -5,
    top: -5,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
