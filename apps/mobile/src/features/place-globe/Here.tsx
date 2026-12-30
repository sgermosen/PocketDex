/** Asks this phone once where it is. First says why, so that the question of the phone surprises nobody. */
import type { LatLng } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Permission } from '../../contracts/services.ts';
import { services } from '../../services/index.ts';
import { sleep } from '../../services/shared/timing.ts';
import { Button, Card, colours, Icon, Loading, SPACE, useText, Words } from '../../ui/index.ts';
import { Leaf, useRoomFor } from './parts.tsx';

/** Indoors a phone can look for minutes. Nobody waits that long for something that a list knows as well. */
const PATIENCE_MS = 15_000;

/**
 * refused = the answer was "no". denied = the same, and only the settings of the phone can change it. lost = this phone does not know where it is.
 */
export type NotHere = 'refused' | 'denied' | 'lost';
/** What a permission means when it has not led to a place. After a first "no" Android says "not asked": it would ask once more. */
const BECAUSE: Readonly<Record<Permission, NotHere>> = {
  unasked: 'refused',
  denied: 'denied',
  unavailable: 'lost',
  granted: 'lost',
};

export interface HereProps {
  onFound(center: LatLng): void;
  onNothing(because: NotHere): void;
  onTown(): void;
}

export function Here({ onFound, onNothing, onTown }: HereProps) {
  const t = useText();
  const { low } = useRoomFor();
  const [looking, setLooking] = useState(false);
  /** Whoever has gone back in the meantime does not want to know any more. */
  const here = useRef(true);
  const answers = useRef({ onFound, onNothing });
  answers.current = { onFound, onNothing };

  const look = async (permission: Promise<Permission>): Promise<void> => {
    setLooking(true);
    const allowed = await permission.catch((): Permission => 'unavailable');
    const found =
      allowed === 'granted'
        ? await Promise.race([services.location.once(), sleep(PATIENCE_MS).then(() => null)])
        : null;
    if (!here.current) return;
    if (found) answers.current.onFound(found);
    else answers.current.onNothing(BECAUSE[allowed]);
  };
  const start = useRef(look);
  start.current = look;
  useEffect(() => {
    here.current = true;
    // whoever has said yes or no before is not asked again
    void services.location.status().then((permission) => {
      if (here.current && permission !== 'unasked') void start.current(Promise.resolve(permission));
    });
    return () => {
      here.current = false;
    };
  }, []);

  return (
    <Leaf
      title={t('placeGlobe.here.title')}
      {...(looking ? {} : { icon: 'live-map' as const })}
      middle
      footer={
        looking ? (
          <Button label={t('placeGlobe.first.town')} icon="sign-search" kind="quiet" wide onPress={onTown} />
        ) : (
          <>
            <Button
              label={t('placeGlobe.here.look')}
              icon="sign-compass"
              size="big"
              wide
              onPress={() => void look(services.location.request())}
              testID="place-look"
            />
            <Button label={t('placeGlobe.first.town')} icon="sign-search" kind="quiet" wide onPress={onTown} />
          </>
        )
      }
      testID="place-ask"
    >
      {looking ? (
        <>
          <Loading text={t('placeGlobe.here.looking')} size={120} />
          <Words align="center" color="soft">
            {t('placeGlobe.here.window')}
          </Words>
        </>
      ) : null}
      <Card look="felt" colour={colours.navy} style={styles.promise}>
        <Icon name="sign-lock" size={26} color={colours.navy} />
        <View style={styles.words}>
          <Words kind="strong">{t('placeGlobe.here.once')}</Words>
          {looking && low ? null : <Words color="soft">{t('placeGlobe.here.stays')}</Words>}
        </View>
      </Card>
    </Leaf>
  );
}

const styles = StyleSheet.create({
  promise: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.medium },
  words: { flex: 1, gap: SPACE.tiny },
});
