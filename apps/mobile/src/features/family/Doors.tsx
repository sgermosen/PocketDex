import type { GiftInfo } from '@game/core';
import { StyleSheet, View } from 'react-native';
import type { Screens } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { createLoaded } from '../../state/loaded.ts';
import { useLoaded } from '../../state/use-loaded.ts';
import type { IconName } from '../../ui/index.ts';
import { IconButton, SPACE, useText } from '../../ui/index.ts';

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
  return (
    <View style={styles.row} testID="doors">
      {DOORS.filter(({ screen }) => nav.has(screen)).map(({ id, screen, icon }) => (
        <IconButton
          key={id}
          icon={icon}
          label={t(`family.door.${id}`)}
          caption
          size={62}
          style={styles.door}
          {...(id === 'gift' && waiting ? { badge: waiting } : {})}
          onPress={() => nav.push(screen)}
          testID={`door-${id}`}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'flex-start', gap: SPACE.tiny },
  door: { flexGrow: 1, flexBasis: 0 },
});
