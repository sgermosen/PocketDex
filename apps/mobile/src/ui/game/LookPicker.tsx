import type { AvatarLook } from '@game/core';
import type { TextKey } from '@game/i18n';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { toyColour } from '../controls/Button.tsx';
import { Toy } from '../controls/Toy.tsx';
import { Icon } from '../icons/Icon.tsx';
import { keeperDrawing } from '../icons/keeper.ts';
import { lookDrawing } from '../icons/look.ts';
import { Plate, Shelf } from '../surfaces/Shelf.tsx';
import { useText } from '../text/useText.ts';
import { colours, vinyl } from '../theme/colours.ts';
import { useTheme } from '../theme/theme.tsx';
import { SPACE, TOUCH, TOUCH_BIG } from '../theme/tokens.ts';
import { say } from '../voice.ts';
import type { LookChoice, LookPart } from './look.ts';
import { LOOK_CHOICES, LOOK_PARTS } from './look.ts';
import { Drawn } from './Portrait.tsx';

export interface LookPickerProps {
  look: AvatarLook;
  onChange(look: AvatarLook): void;
}

/** Every choice has its name there, a test looks after it. */
type LookText = Extract<TextKey, `onboarding.look.${string}`>;

/** Narrower phones have smaller pictures, so that a good part of the next face looks in there as well. */
const NARROW = 350;
/** Three heights that can be told apart at a glance. */
const BODY: Record<AvatarLook['body'], number> = { small: 0.62, medium: 0.79, tall: 0.96 };

/**
 * Makes a keeper: six small tabs, and one shelf of pictures for the open one. Every picture is the keeper itself with that one thing
 * changed, so nobody has to read. It lies on a card or on the `panel` of OnStage, and holds no state but the open tab.
 */
export function LookPicker({ look, onChange }: LookPickerProps) {
  const t = useText();
  const { accent, bigButtons, readAloud, language } = useTheme();
  const [part, setPart] = useState<LookPart>('skin');
  const { width } = useWindowDimensions();
  const size = bigButtons ? TOUCH_BIG : width < NARROW ? 58 : 68;

  const choices: ReadonlyArray<LookChoice> = LOOK_CHOICES[part];
  const chosen = choices.find(({ value }) => value === look[part])?.id ?? null;
  const name = t(`onboarding.look.parts.${part}`);
  const hush = useRef<() => void>(undefined);
  useEffect(() => () => hush.current?.(), []);
  const speak = (text: string): void => {
    if (readAloud) hush.current = say({ text, language });
  };
  return (
    <View testID="look-picker">
      <View style={styles.tabs}>
        <Shelf
          items={LOOK_PARTS}
          keyOf={(one) => one}
          chosen={part}
          // side by side where there is room for six thumbs, otherwise the last ones are pushed into view. A little less air than on
          // other shelves, then a common phone has that room
          plate={{ least: TOUCH - SPACE.tiny, most: TOUCH }}
          role="tablist"
          label={t('onboarding.look.all')}
          draw={(one) => (
            <Toy
              label={t(`onboarding.look.parts.${one}`)}
              role="tab"
              state={{ selected: one === part }}
              held={one === part}
              colour={one === part ? accent : toyColour('secondary', accent)}
              round={18}
              thick={5}
              feeling="tab"
              onPress={() => {
                setPart(one);
                speak(t(`onboarding.look.parts.${one}`));
              }}
              style={styles.tab}
              testID={`look-${one}`}
            >
              <Picture part={one} look={look} size={Math.round(TOUCH * 0.72)} />
            </Toy>
          )}
        />
      </View>
      <Shelf
        key={part}
        items={choices}
        keyOf={({ id }) => id}
        chosen={chosen}
        // five whole ones that end at the edge would look like all there is, and nobody would look for a darker skin
        plate={{ least: size, most: size + SPACE.medium }}
        label={name}
        draw={({ id, value }) => (
          <Plate
            label={`${name}: ${t(`onboarding.look.${part}.${id}` as LookText)}`}
            selected={id === chosen}
            tick={id === chosen}
            onPress={() => {
              onChange({ ...look, [part]: value });
              speak(t(`onboarding.look.${part}.${id}` as LookText));
            }}
            style={{ height: size }}
            testID={`look-${part}-${id}`}
          >
            <Face part={part} look={{ ...look, [part]: value }} size={size - 12} />
          </Plate>
        )}
      />
    </View>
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

/** The things themselves are clearer than a tiny face with them. */
const THINGS = { 'hearing-aid': 'hearing-aid', wheelchair: 'wheelchair', glasses: 'glasses' } as const;

const Face = memo(
  function Face({ part, look, size }: { part: LookPart; look: AvatarLook; size: number }) {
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
  // the tick of a chosen plate reaches over its edge
  tabs: { marginBottom: SPACE.tiny },
  tab: { alignSelf: 'center', width: TOUCH, minWidth: TOUCH, height: TOUCH },
  patch: { alignItems: 'center', justifyContent: 'center', backgroundColor: colours.paperLight },
  face: { flex: 1, justifyContent: 'flex-end' },
});
