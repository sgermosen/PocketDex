/** The town out of a list that lies in this phone. For everybody who does not want to say where they are, and for phones that do not know it. */
import type { LatLng } from '@game/core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { services } from '../../services/index.ts';
import type { TownList } from '../../services/towns/index.ts';
import { loadTowns } from '../../services/towns/index.ts';
import { watchForeground } from '../../state/foreground.ts';
import { useDevice } from '../../state/index.ts';
import {
  Button,
  Card,
  colours,
  EmptyState,
  Icon,
  Row,
  Rows,
  SPACE,
  TextField,
  useText,
  Words,
} from '../../ui/index.ts';
import type { NotHere } from './Here.tsx';
import { OverTheStreets } from './OverTheStreets.tsx';
import { Leaf, useRoomFor } from './parts.tsx';

export interface FindTownProps {
  /** Why somebody is here. asked = by choice. */
  because: 'asked' | NotHere;
  onChosen(center: LatLng): void;
  /** The grown-up has opened the lock in the settings of the phone. */
  onAllowed(): void;
}

export function FindTown({ because, onChosen, onAllowed }: FindTownProps) {
  const t = useText();
  const { low, high } = useRoomFor();
  const locale = useDevice((d) => d.locale);
  const [list, setList] = useState<TownList | 'reading' | 'stuck'>('reading');
  // what somebody types here is a hint about a home: it stays in this component and goes with it
  const [typed, setTyped] = useState('');
  const read = useCallback((): void => {
    setList('reading');
    void loadTowns().then(setList, () => setList('stuck'));
  }, []);
  useEffect(read, [read]);
  const towns = useMemo(() => (typeof list === 'string' ? [] : list.search(typed, locale)), [list, typed, locale]);
  const nothing = typeof list !== 'string' && typed.trim().length > 2 && towns.length === 0;

  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!away) return;
    return watchForeground((back) => {
      if (back)
        void services.location.status().then((permission) => {
          if (permission === 'granted') onAllowed();
        });
    });
  }, [away, onAllowed]);

  return (
    <Leaf
      title={t('placeGlobe.town.title')}
      {...(because === 'asked'
        ? {}
        : because === 'lost'
          ? { heading: t('placeGlobe.town.lost'), text: t('placeGlobe.town.lostText') }
          : { heading: t('placeGlobe.town.denied'), text: t('placeGlobe.town.deniedText') })}
      testID="place-find"
    >
      <TextField
        label={t('placeGlobe.town.field')}
        icon="sign-search"
        value={typed}
        onChangeText={setTyped}
        hint={t('placeGlobe.town.quiet')}
        autoCapitalize="words"
        autoComplete="off"
        // a phone knows "book" better than "Nuuk"
        autoCorrect={false}
        autoFocus={because === 'asked'}
        maxLength={60}
        returnKeyType="search"
        testID="place-typed"
      />
      {list === 'stuck' ? (
        <EmptyState
          icon="wick-hurt"
          title={t('common.error.unknown')}
          action={{ label: t('common.button.tryAgain'), icon: 'sign-again', onPress: read }}
        />
      ) : towns.length ? (
        <Rows>
          {towns.map(({ name, country, near, center }) => (
            <Row
              key={`${name}|${country}|${near ?? ''}|${center.lat}`}
              title={name}
              text={near ? t('placeGlobe.town.near', { country, town: near }) : country}
              icon="sign-place"
              onPress={() => onChosen(center)}
            />
          ))}
        </Rows>
      ) : nothing ? (
        <Card look="felt" colour={colours.navy} style={styles.nothing}>
          <Icon name="sign-place" size={26} color={colours.navy} />
          <View style={styles.words}>
            <Words kind="strong">{t('placeGlobe.town.nothing')}</Words>
            <Words color="soft">{t('placeGlobe.town.nothingText')}</Words>
          </View>
        </Card>
      ) : because === 'denied' && !typed ? (
        <Button
          label={t('placeGlobe.town.settings')}
          icon="sign-unlock"
          kind="quiet"
          onPress={() => {
            setAway(true);
            services.device.openSettings();
          }}
          testID="place-settings"
        />
      ) : null}
      {towns.length || nothing || list === 'stuck' ? null : (
        // the towns take its place, and below the keys of the phone nobody misses it
        <View style={styles.picture}>
          <OverTheStreets width={high ? 440 : low ? 190 : 280} />
        </View>
      )}
    </Leaf>
  );
}

const styles = StyleSheet.create({
  nothing: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.medium },
  words: { flex: 1, gap: SPACE.tiny },
  picture: { alignItems: 'center', paddingTop: SPACE.normal },
});
