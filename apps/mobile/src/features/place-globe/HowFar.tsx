/** The size of the globe: said in metres and in minutes, and moved with a bead. */
import { BALANCE } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { Slider, SPACE, useText, Words } from '../../ui/index.ts';
import { useRoomFor } from './parts.tsx';
import { minutesToEdge, sizeNear, stepOfSize } from './placing.ts';

const { minGlobeM, maxGlobeM } = BALANCE.reach;

export interface HowFarProps {
  radiusM: number;
  /** The globe is just being put down: nobody changes it any more. */
  busy: boolean;
  onRadius(radiusM: number): void;
}
export function HowFar({ radiusM, busy, onRadius }: HowFarProps) {
  const t = useText();
  const { low } = useRoomFor();
  const said = (metres: number): string =>
    t('placeGlobe.map.reach', { distance: t.distance(metres), count: minutesToEdge(metres) });
  return (
    <View style={[styles.all, busy && styles.untouched]}>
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
    </View>
  );
}

const styles = StyleSheet.create({ all: { gap: SPACE.tiny }, untouched: { pointerEvents: 'none' } });
