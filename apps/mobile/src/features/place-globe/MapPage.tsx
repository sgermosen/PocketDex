/** The page with the map: look for the place, choose the size, and put the globe down. Or, when it stands already, what else can be done with it. */
import type { LatLng } from '@game/core';
import { BALANCE } from '@game/core';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useStore } from 'zustand';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useDevice, useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Button,
  colours,
  Icon,
  IconButton,
  Page,
  READING_WIDTH,
  ROUND,
  Row,
  Rows,
  SHADOW,
  Slider,
  SPACE,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { GlassProps } from './Glass.tsx';
import { LANDS_MS } from './Glass.tsx';
import { MapView } from './MapView.tsx';
import { useRoomFor } from './parts.tsx';
import { isFarAway, isSameGlobe, minutesToEdge, ownEdge, sizeNear, stepOfSize } from './placing.ts';
import type { Place } from './put.ts';
import type { Squares } from './squares.ts';

const { minGlobeM, maxGlobeM } = BALANCE.reach;
/** A tablet shows more of the town, but nobody needs a map as wide as a table. */
const WIDEST = 860;

export interface MapPageProps extends Place {
  squares: Squares;
  /** now, already = the globe has been put down here. */
  stands: GlassProps['stands'];
  /** The other phones of the family have to be told. */
  moved: boolean;
  /** false = it does not stand there. The page has been told why. */
  onPlace(place: Place): Promise<boolean>;
  /** Back to where the globe stands now. */
  onLeave(): void;
  onElsewhere(): void;
  onShow(): void;
  onAway(): void;
}

export function MapPage({
  squares,
  stands,
  moved,
  onPlace,
  onLeave,
  onElsewhere,
  onShow,
  onAway,
  ...start
}: MapPageProps) {
  const t = useText();
  const { calm } = useTheme();
  const { low } = useRoomFor();
  const { width } = useWindowDimensions();
  const [ground, setGround] = useState(start.center);
  const [center, setCenter] = useState(start.center);
  const [radiusM, setRadiusM] = useState(start.radiusM);
  const [busy, setBusy] = useState(false);
  const globe = useDevice((d) => d.globe);
  const allowedM = useGame((g) => g.player.safety.radiusM);
  const name = useGame((g) => g.player.profile.nickname);
  const streets = useStore(squares.store, (s) => s.streets);
  const credit = useStore(squares.store, (s) => s.here[0]?.attribution ?? null);
  const region = useDevice((d) => d.region);

  const put = stands !== 'no';
  const same = globe !== null && isSameGlobe(globe, { center, radiusM });
  const endsAt = ownEdge(radiusM, allowedM);
  /** On a low phone the sentence lies on the map until somebody does what it says. */
  const [touched, setTouched] = useState(false);
  const hold = useCallback((): void => setTouched(true), []);
  const rest = useCallback((to: LatLng): void => {
    setTouched(true);
    setCenter(to);
  }, []);
  // the flat ground is only flat for a while
  useEffect(() => {
    if (isFarAway(ground, center)) setGround(center);
  }, [ground, center]);

  useEffect(() => {
    if (stands !== 'now') return;
    const timer = setTimeout(
      () => {
        services.audio.play('wind-chime');
        services.haptics.play('success');
      },
      calm ? 0 : LANDS_MS,
    );
    return () => clearTimeout(timer);
  }, [stands, calm]);

  const place = async (): Promise<void> => {
    setBusy(true);
    await onPlace({ center, radiusM });
    setBusy(false);
  };
  const extra = Math.max(0, Math.min(width - 2 * SPACE.large, WIDEST) - READING_WIDTH);
  const say = t(same ? 'placeGlobe.map.stands' : 'placeGlobe.map.find');
  const waiting = streets === 'here' ? null : t(`placeGlobe.map.${streets}`);
  const below =
    region === 'missing'
      ? t(streets === 'none' ? 'placeGlobe.stands.none' : 'placeGlobe.stands.meadow')
      : t(region === 'ready' ? 'placeGlobe.stands.text' : 'placeGlobe.map.coming');

  return (
    <Page
      title={put && low ? undefined : t('placeGlobe.title')}
      ground="paper"
      scroll={false}
      onBack={nav.back}
      footer={
        put ? (
          <>
            <Button
              label={t('placeGlobe.stands.go')}
              icon="globe"
              size={low ? 'normal' : 'big'}
              wide
              onPress={() => nav.reset('globe')}
              testID="place-go"
            />
            <Button
              label={t('placeGlobe.map.show')}
              icon="sign-code"
              kind={moved ? 'secondary' : 'quiet'}
              wide
              onPress={onShow}
              testID="place-show"
            />
          </>
        ) : same ? (
          <View style={styles.actions}>
            <Action icon="sign-code" label={t('placeGlobe.map.show')} onPress={onShow} testID="place-show" />
            <Action
              icon="sign-place"
              label={t('placeGlobe.map.elsewhere')}
              onPress={onElsewhere}
              testID="place-elsewhere"
            />
            <Action icon="sign-trash" label={t('placeGlobe.away.button')} onPress={onAway} testID="place-away" />
          </View>
        ) : (
          <>
            <Button
              label={t('placeGlobe.map.place')}
              icon="place-globe"
              size={low ? 'normal' : 'big'}
              wide
              busy={busy}
              onPress={() => void place()}
              testID="place-it"
            />
            {globe ? (
              <Button
                label={t('placeGlobe.map.leave')}
                icon="sign-undo"
                kind="quiet"
                wide
                disabled={busy}
                onPress={onLeave}
                testID="place-leave"
              />
            ) : null}
          </>
        )
      }
      testID="place-page"
    >
      <View style={[styles.page, low && styles.tight]}>
        {put || low ? null : (
          <Words align="center" color="soft" testID="place-say">
            {say}
          </Words>
        )}
        <View style={[styles.frame, { marginHorizontal: -extra / 2 }]}>
          <MapView
            key={`${ground.lat} ${ground.lng}`}
            ground={ground}
            radiusM={radiusM}
            squares={squares}
            old={put || same ? null : globe}
            own={endsAt === null ? null : endsAt / radiusM}
            stands={stands}
            onHeld={hold}
            onRest={rest}
            onRadius={setRadiusM}
          />
          {low && !put && !touched ? (
            <View style={styles.note}>
              <Icon name="pointing-hand" size={30} />
              <Words kind="label" style={styles.grow} testID="place-say">
                {say}
              </Words>
            </View>
          ) : null}
          {waiting || credit ? (
            <View style={styles.strip}>
              {waiting && !put ? (
                <Words kind="label" color="soft" style={styles.small} testID="place-streets">
                  {waiting}
                </Words>
              ) : null}
              {credit ? (
                <Words
                  kind="label"
                  color="soft"
                  style={[styles.small, styles.credit]}
                  onPress={() => (nav.has('credits') ? nav.push('credits') : undefined)}
                  testID="place-credit"
                >
                  {credit}
                </Words>
              ) : null}
            </View>
          ) : null}
        </View>
        {put ? (
          <View style={styles.words} accessibilityLiveRegion="polite">
            <Words kind="title" align="center" testID="place-stands">
              {t('placeGlobe.stands.title')}
            </Words>
            <Words align="center" color="soft">
              {below}
            </Words>
            {moved ? (
              <Words align="center" color="soft" testID="place-others">
                {t('placeGlobe.stands.others')}
              </Words>
            ) : null}
          </View>
        ) : (
          <View style={styles.size}>
            <Words kind={low ? 'label' : 'strong'} align="center" testID="place-reach">
              {t('placeGlobe.map.reach', { distance: t.distance(radiusM), count: minutesToEdge(radiusM) })}
            </Words>
            <Slider
              value={radiusM}
              min={minGlobeM}
              max={maxGlobeM}
              step={stepOfSize(radiusM)}
              label={t('placeGlobe.map.size')}
              spoken={(metres) =>
                t('placeGlobe.map.reach', { distance: t.distance(metres), count: minutesToEdge(metres) })
              }
              less="sign-minus"
              more="sign-plus"
              onChange={(metres) => setRadiusM(sizeNear(metres))}
              testID="place-size"
            />
            {endsAt === null ? null : (
              <Rows>
                <Row
                  title={t('placeGlobe.map.own', { name: t.nickname(name), distance: t.distance(endsAt) })}
                  icon="safety"
                  {...(nav.has('safety') ? { onPress: () => nav.push('safety') } : {})}
                  testID="place-own"
                />
              </Rows>
            )}
          </View>
        )}
      </View>
    </Page>
  );
}

interface ActionProps {
  icon: IconName;
  label: string;
  onPress(): void;
  testID: string;
}
const Action = (props: ActionProps) => <IconButton {...props} caption style={styles.action} />;

const styles = StyleSheet.create({
  page: { flex: 1, gap: SPACE.medium },
  tight: { gap: SPACE.small },
  frame: {
    flex: 1,
    minHeight: 140,
    borderRadius: ROUND.large,
    borderWidth: 3,
    borderBottomWidth: 6,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.toy,
    overflow: 'hidden',
  },
  note: {
    // the finger goes through it to the map
    pointerEvents: 'none',
    position: 'absolute',
    left: SPACE.small,
    right: SPACE.small,
    bottom: 30,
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
  strip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: SPACE.medium,
    paddingHorizontal: SPACE.small,
    paddingVertical: 3,
  },
  small: { fontSize: 12, lineHeight: 16 },
  credit: { marginLeft: 'auto', textAlign: 'right' },
  size: { gap: SPACE.tiny },
  words: { gap: SPACE.tiny },
  actions: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-start' },
  action: { flex: 1 },
});
