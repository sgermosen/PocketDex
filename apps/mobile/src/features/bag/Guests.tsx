import type { ItemDef, SpeciesId } from '@game/core';
import { FREE_RIDE_FLAG } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  feel,
  Icon,
  Page,
  Plate,
  Portrait,
  ROUND,
  SPACE,
  say,
  Tag,
  TOUCH_BIG,
  toast,
  toSay,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { stepFor } from './use.ts';
import { readClock, useNow } from './use-now.ts';

/** On a lower phone all three and the button are seen at once. */
const LOW = 640;

/**
 * Three visitors at the edge of the globe. All of them are shown as they are, also the new ones: a ride can be bought, so it is
 * never a surprise who comes.
 */
export function Guests({ params: { item } }: { params: { item: ItemDef } }) {
  const t = useText();
  const { width, height, fontScale } = useWindowDimensions();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const { clock, look } = useNow();
  const step = useMemo(() => stepFor(player, content, item, clock), [player, content, item, clock]);
  /** They stay on their cards while the sheet slides away. */
  const seen = useRef<readonly SpeciesId[]>([]);
  if (step.do === 'choose') seen.current = step.guests;
  const guests = seen.current.flatMap((id) => content.speciesById.get(id) ?? []);
  const [wish, setWish] = useState<SpeciesId | null>(null);
  /** Side by side, or below each other where a long name would have to shrink. */
  const below = width < 360 || fontScale > 1.15 || guests.some(({ name }) => name.length > 12);
  const chosen = guests.find(({ id }) => id === wish);
  const sent = useRef(false);

  /** Whoever cannot read hears the question, and then the name of the one that was touched. */
  const { readAloud, language } = useTheme();
  const hush = useRef<() => void>(undefined);
  const speak = (...lines: string[]): void => {
    if (readAloud) hush.current = say({ text: toSay(...lines), language });
  };
  const first = useRef(() => speak(t('bag.whoComes'), t('bag.guests.touch')));
  useEffect(() => {
    first.current();
    return () => hush.current?.();
  }, []);

  const invite = (guest: SpeciesId): void => {
    if (sent.current) return;
    const state = useGame.getState();
    const now = stepFor(state.player, state.content, item, readClock());
    if (now.do !== 'choose') {
      // the bag below says why
      feel.softNo();
      return nav.back();
    }
    const result = state.run({ type: 'item.use', item: item.id, guest });
    if (!result.ok) {
      feel.softNo();
      look();
      return toast({ text: t(`common.error.${result.error}`), key: 'refused' });
    }
    sent.current = true;
    nav.reset('globe');
  };

  return (
    <Page
      title={t('bag.whoComes')}
      icon="cloud"
      onBack={nav.back}
      backSign="close"
      footer={
        <View style={styles.next}>
          {chosen ? (
            <Button
              label={t('bag.guests.invite', { name: chosen.name })}
              icon="cloud-ride"
              size="big"
              wide
              onPress={() => invite(chosen.id)}
              testID="invite"
            />
          ) : (
            <View style={styles.hint}>
              <Icon name="pointing-hand" size={36} />
              <Words kind="strong" color="soft" style={styles.shrinks}>
                {t('bag.guests.touch')}
              </Words>
            </View>
          )}
        </View>
      }
      testID="guests"
    >
      <View
        style={[styles.guests, !below && styles.row]}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('bag.whoComes')}
      >
        {guests.map((species) => {
          const friend = (player.album[species.id]?.purified ?? 0) > 0;
          const note = friend ? t('bag.guests.friend') : t('common.count.pages', { count: 1 });
          return (
            <Plate
              key={species.id}
              label={`${species.name}, ${note}`}
              selected={species.id === wish}
              round={ROUND.large}
              style={below ? styles.low : styles.high}
              onPress={() => {
                setWish(species.id);
                speak(species.name, note);
              }}
              testID={`guest-${species.id}`}
            >
              <Portrait species={species} size={!below ? 92 : height < LOW ? 56 : 70} element />
              <View style={below ? styles.beside : styles.under}>
                <Words
                  kind={below ? 'heading' : 'strong'}
                  align={below ? 'left' : 'center'}
                  lines={1}
                  style={styles.name}
                >
                  {species.name}
                </Words>
                <View style={[styles.note, !below && styles.noteUnder]}>
                  <Icon name={friend ? 'heart' : 'tab-album'} size={24} />
                  <Words kind="label" align={below ? 'left' : 'center'} lines={2} style={styles.shrinks}>
                    {note}
                  </Words>
                </View>
              </View>
            </Plate>
          );
        })}
      </View>
      {player.flags[FREE_RIDE_FLAG] ? (
        <View style={styles.free}>
          <Tag icon="gift" label={t('bag.guests.free')} />
        </View>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  guests: { gap: SPACE.small, paddingTop: SPACE.small },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  // not `flex`: a phone that is turned makes a low card of it, and the plate has a flexGrow of its own
  high: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    justifyContent: 'flex-start',
    gap: SPACE.small,
    paddingVertical: SPACE.medium,
    paddingHorizontal: SPACE.tiny,
  },
  low: {
    flexDirection: 'row',
    gap: SPACE.normal,
    paddingVertical: 6,
    paddingHorizontal: SPACE.medium,
  },
  beside: { flex: 1, gap: SPACE.hair },
  under: { alignSelf: 'stretch', gap: SPACE.tiny },
  name: { alignSelf: 'stretch' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  noteUnder: { flexDirection: 'column', gap: SPACE.hair },
  shrinks: { flexShrink: 1 },
  free: { flexDirection: 'row', justifyContent: 'center' },
  hint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  // the sheet does not jump when somebody is chosen
  next: { minHeight: TOUCH_BIG, justifyContent: 'center' },
});
