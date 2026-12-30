/** The map in its frame: the streets, the glass, and always the line that says who has made this map. */
import type { LatLng } from '@game/core';
import { useCallback, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useStore } from 'zustand';
import { nav } from '../../nav/index.ts';
import { colours, Icon, mix, READING_WIDTH, ROUND, SHADOW, SPACE, useText, Words } from '../../ui/index.ts';
import { PALER } from './Glass.tsx';
import type { MapViewProps } from './MapView.tsx';
import { MapView } from './MapView.tsx';
import { GROUND } from './painter.ts';

/** A tablet shows more of the town, but nobody needs a map as wide as a table. */
const WIDEST = 860;
/**
 * Less than this: what is still missing and who has made the map do not fit beside each other. Both lines have their room all the time,
 * otherwise the map would jump whenever streets are missing.
 */
const ONE_LINE = 480;

export interface MapCardProps extends Omit<MapViewProps, 'onHeld' | 'noted'> {
  height: number;
  /** What to do. It lies on the map until somebody does it. */
  note: string | null;
}

export function MapCard({ height, note, onRest, ...map }: MapCardProps) {
  const t = useText();
  const { width } = useWindowDimensions();
  const streets = useStore(map.squares.store, (s) => s.streets);
  const credit = useStore(map.squares.store, (s) => s.credit);
  const [touched, setTouched] = useState(false);
  const hold = useCallback((): void => setTouched(true), []);
  const rest = useCallback(
    (center: LatLng): void => {
      setTouched(true);
      onRest(center);
    },
    [onRest],
  );
  const waiting = streets === 'here' || map.stands !== 'no' ? null : t(`placeGlobe.map.${streets}`);
  const wider = Math.max(0, Math.min(width - 2 * SPACE.large, WIDEST) - READING_WIDTH);
  const noted = note !== null && !touched;
  const small = width < ONE_LINE ? styles.small : styles.fromAfar;
  return (
    <View style={[styles.frame, { height, marginHorizontal: -wider / 2 }]}>
      <View style={styles.map}>
        <MapView {...map} noted={noted} own={noted ? null : map.own} onHeld={hold} onRest={rest} />
        {noted ? (
          <View style={styles.note}>
            <Icon name="pointing-hand" size={30} />
            <Words kind="label" style={styles.grow} testID="place-say">
              {note}
            </Words>
          </View>
        ) : null}
      </View>
      <View style={[styles.strip, { minHeight: width < ONE_LINE ? 38 : 26 }, !waiting && !credit && styles.empty]}>
        <View style={styles.lines}>
          {waiting ? (
            <Words kind="label" color="soft" style={small} testID="place-streets">
              {waiting}
            </Words>
          ) : null}
          {credit ? (
            <Words
              kind="label"
              color="soft"
              style={[small, styles.credit]}
              onPress={() => (nav.has('credits') ? nav.push('credits') : undefined)}
              testID="place-credit"
            >
              {credit}
            </Words>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: ROUND.large,
    borderWidth: 3,
    borderBottomWidth: 6,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.toy,
    overflow: 'hidden',
  },
  map: { flex: 1 },
  note: {
    // the finger goes through it to the map
    pointerEvents: 'none',
    position: 'absolute',
    left: SPACE.small,
    right: SPACE.small,
    bottom: SPACE.small,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.small,
    paddingVertical: 6,
    paddingHorizontal: SPACE.small,
    borderRadius: ROUND.small,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.float,
  },
  grow: { flex: 1 },
  // a phone puts lines that wrap into the middle of a height that is given, never of a smallest one
  strip: { justifyContent: 'center', paddingHorizontal: SPACE.small, paddingVertical: 3 },
  lines: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: SPACE.medium },
  /** Nothing to say: one sheet of paper with the ground above it. */
  empty: { backgroundColor: mix(GROUND, colours.paperLight, PALER) },
  small: { fontSize: 12, lineHeight: 16 },
  fromAfar: { fontSize: 14, lineHeight: 20 },
  credit: { marginLeft: 'auto', textAlign: 'right' },
});
