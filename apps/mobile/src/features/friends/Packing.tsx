/** What goes into a parcel: one of twelve pictures, and something tasty from the bag. */
import type { EmoteId, ItemId } from '@game/core';
import { EMOTES } from '@game/core';
import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import {
  colours,
  Icon,
  iconOr,
  Plate,
  READING_WIDTH,
  SPACE,
  Speaker,
  say,
  TOUCH,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { treatsOf } from './gifts.ts';

/** Four side by side on every phone, and larger ones on a tablet. */
const ACROSS = 4;
const GAP = 8;
/** What title, box, word and button need above and below the pictures. */
const AROUND = 430;
/** On a low phone many pictures get smaller, so that all of them are seen at once: nobody chooses what lies below the edge. */
function usePlace(count: number): number {
  const { width, height } = useWindowDimensions();
  const { bigButtons } = useTheme();
  const room = Math.min(READING_WIDTH, width - 2 * SPACE.normal);
  const wide = Math.floor((room - (ACROSS - 1) * GAP) / ACROSS);
  const high = Math.floor((height - AROUND) / Math.ceil(count / ACROSS));
  return bigButtons ? wide : Math.min(wide, Math.max(TOUCH, high));
}

/** All that can be said: there is no chat. Every picture has its own voice. */
export function Pictures({ value, onChange }: { value: EmoteId | null; onChange(emote: EmoteId): void }) {
  const t = useText();
  const { readAloud, language } = useTheme();
  const place = usePlace(EMOTES.length);
  const choose = (id: EmoteId): void => {
    services.audio.unlock();
    services.audio.play(`emote-${id}`);
    services.haptics.play('light');
    if (readAloud) say({ text: t(`common.emote.${id}`), language });
    onChange(id);
  };
  return (
    <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={t('gifts.picture')}>
      {EMOTES.map((id) => (
        <Plate
          key={id}
          label={t(`common.emote.${id}`)}
          selected={id === value}
          tick={id === value}
          feeling={null}
          onPress={() => choose(id)}
          style={[styles.plate, { width: place, height: place }]}
          testID={`emote-${id}`}
        >
          <Icon name={`emote-${id}`} size={Math.round(place * 0.7)} />
        </Plate>
      ))}
    </View>
  );
}

/** Whatever tasty is in the bag. A second touch puts it back. */
export function Treats({ value, onChange }: { value: ItemId | null; onChange(item: ItemId | null): void }) {
  const t = useText();
  const { readAloud, language } = useTheme();
  const content = useGame((g) => g.content);
  const bag = useGame((g) => g.player.bag);
  const treats = useMemo(() => treatsOf(content, bag), [content, bag]);
  const place = usePlace(treats.length);
  if (!treats.length) return <Speaker text={t('gifts.noTreats')} />;
  return (
    <View style={styles.grid} accessibilityLabel={t('gifts.treat')}>
      {treats.map(({ item, count }) => (
        <View key={item.id}>
          <Plate
            role="checkbox"
            label={t('gifts.treatCount', { treat: item.name, count })}
            selected={item.id === value}
            tick={item.id === value}
            onPress={() => {
              const chosen = item.id !== value;
              if (chosen && readAloud) say({ text: item.name, language });
              onChange(chosen ? item.id : null);
            }}
            style={[styles.plate, { width: place, height: place }]}
            testID={`treat-${item.id}`}
          >
            <Icon name={iconOr(item.icon)} size={Math.round(place * 0.66)} />
          </Plate>
          {count > 1 ? (
            <View style={styles.count} aria-hidden>
              <Words kind="label" lines={1} color={colours.ink} maxFontSizeMultiplier={1.1} style={styles.number}>
                {count > 99 ? '99+' : t.number(count)}
              </Words>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignSelf: 'center',
    maxWidth: READING_WIDTH,
    gap: GAP,
  },
  plate: { flexGrow: 0 },
  // the same sticker as in the bag, on the edge, so that it never covers what is tasty. The tick has the corner above
  count: {
    position: 'absolute',
    right: -5,
    bottom: -7,
    pointerEvents: 'none',
    minWidth: 24,
    height: 24,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colours.paperLight,
    backgroundColor: colours.honey,
  },
  // a line that is as high as its box may become a dot on a phone (ui/text/shrink.ts)
  number: { lineHeight: 17 },
});
