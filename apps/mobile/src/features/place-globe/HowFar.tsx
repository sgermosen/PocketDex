/** The size of the globe: said in metres and in minutes, moved with a bead, and with a word about a player for whom it ends earlier. */
import { BALANCE } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Row, Rows, Slider, SPACE, useText, Words } from '../../ui/index.ts';
import { useRoomFor } from './parts.tsx';
import { minutesToEdge, ownEdge, sizeNear, stepOfSize } from './placing.ts';

const { minGlobeM, maxGlobeM } = BALANCE.reach;

export interface HowFarProps {
  radiusM: number;
  onRadius(radiusM: number): void;
}
export function HowFar({ radiusM, onRadius }: HowFarProps) {
  const t = useText();
  const { low } = useRoomFor();
  const endsAt = ownEdge(
    radiusM,
    useGame((g) => g.player.safety.radiusM),
  );
  const name = useGame((g) => g.player.profile.nickname);
  const said = (metres: number): string =>
    t('placeGlobe.map.reach', { distance: t.distance(metres), count: minutesToEdge(metres) });
  return (
    <View style={styles.all}>
      <Words kind={low ? 'label' : 'strong'} align="center" testID="place-reach">
        {said(radiusM)}
      </Words>
      <Slider
        value={radiusM}
        min={minGlobeM}
        max={maxGlobeM}
        step={stepOfSize(radiusM)}
        label={t('placeGlobe.map.size')}
        spoken={said}
        less="sign-minus"
        more="sign-plus"
        onChange={(metres) => onRadius(sizeNear(metres))}
        testID="place-size"
      />
      {endsAt === null ? null : (
        <Rows>
          <Row
            title={t('placeGlobe.map.own', { name: t.nickname(name), distance: t.distance(endsAt) })}
            text={t('placeGlobe.map.ownText')}
            icon="safety"
            onPress={nav.has('safety') ? () => nav.push('safety') : undefined}
            testID="place-own"
          />
        </Rows>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ all: { gap: SPACE.tiny } });
