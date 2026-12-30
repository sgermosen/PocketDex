import type { ItemDef, SpeciesId } from '@game/core';
import { FREE_RIDE_FLAG } from '@game/core';
import { useMemo, useRef, useState } from 'react';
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
  Tag,
  TOUCH_BIG,
  toast,
  useText,
  Words,
} from '../../ui/index.ts';
import { stepFor } from './use.ts';
import { readClock, useNow } from './use-now.ts';

/**
 * Three visitors at the edge of the globe. All of them are shown as they are, also the new ones: a ride can be bought, so it is
 * never a surprise who comes.
 */
export function Guests({ params: { item } }: { params: { item: ItemDef } }) {
  const t = useText();
  const low = useWindowDimensions().width < 360;
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const { clock, look } = useNow();
  const step = useMemo(() => stepFor(player, content, item, clock), [player, content, item, clock]);
  /** They stay on their cards while the sheet slides away. */
  const seen = useRef<readonly SpeciesId[]>([]);
  if (step.do === 'choose') seen.current = step.guests;
  const guests = seen.current.flatMap((id) => content.speciesById.get(id) ?? []);
  const [wish, setWish] = useState<SpeciesId | null>(null);
  const chosen = guests.find(({ id }) => id === wish);
  const sent = useRef(false);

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
            <Words kind="strong" align="center" color="soft">
              {t('bag.guests.touch')}
            </Words>
          )}
        </View>
      }
      testID="guests"
    >
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('bag.whoComes')}>
        {guests.map((species) => {
          const friend = (player.album[species.id]?.purified ?? 0) > 0;
          const note = friend ? t('bag.guests.friend') : t('common.count.pages', { count: 1 });
          return (
            <Plate
              key={species.id}
              label={`${species.name}, ${note}`}
              selected={species.id === wish}
              round={ROUND.large}
              style={styles.guest}
              onPress={() => setWish(species.id)}
              testID={`guest-${species.id}`}
            >
              <Portrait species={species} size={low ? 74 : 92} element />
              <Words kind="strong" align="center" lines={1} style={styles.name}>
                {species.name}
              </Words>
              <View style={styles.note}>
                <Icon name={friend ? 'heart' : 'tab-album'} size={24} />
                <Words kind="label" align="center" lines={2}>
                  {note}
                </Words>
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
  row: { flexDirection: 'row', gap: SPACE.small, alignItems: 'stretch', paddingTop: SPACE.small },
  guest: {
    flex: 1,
    justifyContent: 'flex-start',
    gap: SPACE.tiny,
    paddingVertical: SPACE.medium,
    paddingHorizontal: SPACE.tiny,
  },
  name: { alignSelf: 'stretch' },
  note: { alignItems: 'center', gap: SPACE.hair },
  free: { alignItems: 'center' },
  // the sheet does not jump when somebody is chosen
  next: { minHeight: TOUCH_BIG, justifyContent: 'center' },
});
