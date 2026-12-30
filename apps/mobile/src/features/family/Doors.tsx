import type { GiftInfo } from '@game/core';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Screens } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { createLoaded } from '../../state/loaded.ts';
import { useLoaded } from '../../state/use-loaded.ts';
import type { IconName } from '../../ui/index.ts';
import { IconButton, READING_WIDTH, SPACE, useText, useTheme, Words } from '../../ui/index.ts';
import { lineOf, wholeWords, wishedLetters } from './table.ts';

const parcels = createLoaded<readonly GiftInfo[]>([], () => services.net.call('GET /v1/gifts'));

const DOORS = [
  { id: 'gift', screen: 'gifts', icon: 'gift' },
  { id: 'trade', screen: 'trades', icon: 'trade' },
  { id: 'cheer', screen: 'coop', icon: 'stage-together' },
  { id: 'friends', screen: 'friends', icon: 'friends' },
] as const satisfies ReadonlyArray<{ id: string; screen: keyof Screens; icon: IconName }>;

/** What people do together from here: four pictures, the gift first. Whatever nobody has built yet has no door. */
export function Doors() {
  const t = useText();
  const { value, state } = useLoaded(parcels, 'gift');
  // whatever goes wrong with the post is no news for a kitchen table
  const waiting = state === 'ready' ? value.length : 0;
  const { width, fontScale } = useWindowDimensions();
  const { bigButtons } = useTheme();
  const doors = DOORS.filter(({ screen }) => nav.has(screen)).map((door) => ({
    ...door,
    label: t(`family.door.${door.id}`),
  }));
  // all words below the pictures have the same size, and none of them is torn apart
  const column = Math.min(READING_WIDTH, width - 2 * SPACE.normal) / Math.max(1, doors.length) - SPACE.hair;
  const letters = wholeWords(
    doors.map(({ label }) => label),
    column,
    wishedLetters(fontScale),
  );
  const usual = width < 360 ? 58 : width > 700 ? 84 : 64;
  // as much larger as its neighbour allows
  const size = bigButtons ? Math.max(usual, Math.min(usual + 16, Math.floor(column) - 2)) : usual;
  return (
    <View style={styles.row} testID="doors">
      {doors.map(({ id, screen, icon, label }) => (
        <View key={id} style={styles.door}>
          <IconButton
            icon={icon}
            label={label}
            size={size}
            {...(id === 'gift' && waiting ? { badge: waiting } : {})}
            onPress={() => nav.push(screen)}
            testID={`door-${id}`}
          />
          <Words
            kind="label"
            align="center"
            lines={2}
            maxFontSizeMultiplier={1}
            style={{ fontSize: letters, lineHeight: lineOf(letters) }}
            aria-hidden
          >
            {label}
          </Words>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.hair },
  door: { flexGrow: 1, flexBasis: 0, alignItems: 'center', gap: SPACE.hair },
});
