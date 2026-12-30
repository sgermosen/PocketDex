/** The page with the map: look for the place, choose the size, and put the globe down. Or, when it stands already, what else can be done with it. */
import type { LatLng } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { useStore } from 'zustand';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useDevice, useGame } from '../../state/index.ts';
import {
  Button,
  Card,
  colours,
  Icon,
  IconButton,
  Page,
  Row,
  Rows,
  SPACE,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { GlassProps } from './Glass.tsx';
import { LANDS_MS } from './Glass.tsx';
import { HowFar } from './HowFar.tsx';
import { MapCard } from './MapCard.tsx';
import { useRoomFor } from './parts.tsx';
import { isFarAway, isSameGlobe, ownEdge } from './placing.ts';
import type { Place } from './put.ts';
import type { Squares } from './squares.ts';

/** Points that everything above and below the map takes. The map gets the rest, and it never moves when the words around it change. */
const AROUND = { low: 280, high: 385, wayBack: 64 } as const;
const [LEAST, MOST] = [240, 700];

export interface MapPageProps extends Place {
  squares: Squares;
  /** now, already = the globe has been put down here. */
  stands: GlassProps['stands'];
  /** The other phones of the family have to be told. */
  moved: boolean;
  onPlace(place: Place): Promise<void>;
  /** Back to where the globe stands now. */
  onLeave(): void;
  onElsewhere(): void;
  onShow(): void;
  onCopy(): void;
  onAway(): void;
}

export function MapPage({ squares, stands, moved, onPlace, onLeave, ...page }: MapPageProps) {
  const t = useText();
  const { calm } = useTheme();
  const { height, low } = useRoomFor();
  const [ground, setGround] = useState(page.center);
  const [center, setCenter] = useState<LatLng>(page.center);
  const [radiusM, setRadiusM] = useState(page.radiusM);
  const [busy, setBusy] = useState(false);
  const globe = useDevice((d) => d.globe);
  const [hadOne] = useState(globe !== null);
  const region = useDevice((d) => d.region);
  const streets = useStore(squares.store, (s) => s.streets);
  const endsAt = ownEdge(
    radiusM,
    useGame((g) => g.player.safety.radiusM),
  );
  const put = stands !== 'no';
  const same = globe !== null && isSameGlobe(globe, { center, radiusM });

  // the flat ground is only flat for a while
  useEffect(() => {
    if (isFarAway(ground, center)) setGround(center);
  }, [ground, center]);

  const title = t(put ? 'placeGlobe.stands.title' : 'placeGlobe.title');
  /** Once: not again for another language, or for somebody who comes back from another screen. */
  const heard = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the globe that comes down calls for this
  useEffect(() => {
    if (stands !== 'now' || heard.current) return;
    const timer = setTimeout(
      () => {
        heard.current = true;
        services.audio.play('wind-chime');
        services.haptics.play('success');
        AccessibilityInfo.announceForAccessibility(title);
      },
      calm ? 0 : LANDS_MS,
    );
    return () => clearTimeout(timer);
  }, [stands]);

  const place = async (): Promise<void> => {
    setBusy(true);
    await onPlace({ center, radiusM });
    setBusy(false);
  };
  const say = put
    ? region === 'missing'
      ? t(streets === 'none' ? 'placeGlobe.stands.none' : 'placeGlobe.stands.meadow')
      : t(region === 'ready' ? 'placeGlobe.stands.text' : 'placeGlobe.map.coming')
    : t(same ? 'placeGlobe.map.stands' : 'placeGlobe.map.find');
  const others = put && moved;
  const wayBack = { label: t('placeGlobe.map.leave'), icon: 'sign-undo', disabled: busy, onPress: onLeave } as const;

  return (
    <Page
      title={title}
      ground="paper"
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
              onPress={page.onShow}
              testID="place-show"
            />
          </>
        ) : same ? null : (
          <>
            <View style={styles.put}>
              {low && globe ? <IconButton {...wayBack} testID="place-leave" /> : null}
              <Button
                label={t('placeGlobe.map.place')}
                icon="place-globe"
                size={low ? 'normal' : 'big'}
                wide
                busy={busy}
                onPress={() => void place()}
                style={styles.grow}
                testID="place-it"
              />
            </View>
            {!low && globe ? <Button {...wayBack} kind="quiet" wide testID="place-leave" /> : null}
          </>
        )
      }
      testID="place-page"
    >
      <View style={styles.page}>
        {low ? null : (
          <View style={styles.say}>
            <Words align="center" color="soft" accessibilityLiveRegion="polite" testID="place-say">
              {say}
            </Words>
          </View>
        )}
        <MapCard
          key={`${ground.lat} ${ground.lng}`}
          height={Math.min(
            MOST,
            Math.max(LEAST, height - (low ? AROUND.low : AROUND.high + (hadOne ? AROUND.wayBack : 0))),
          )}
          note={low && !put ? say : null}
          ground={ground}
          radiusM={radiusM}
          squares={squares}
          old={put || same ? null : globe}
          own={endsAt === null ? null : endsAt / radiusM}
          stands={stands}
          onRest={setCenter}
          onRadius={setRadiusM}
        />
        {put ? null : <HowFar radiusM={radiusM} onRadius={setRadiusM} />}
        {low && put && !(others && region === 'ready') ? (
          <Words align="center" color="soft" testID="place-say">
            {say}
          </Words>
        ) : null}
        {others ? (
          <Card look="felt" colour={colours.navy} style={styles.others} testID="place-others">
            <Icon name="phone-pair" size={34} />
            <Words style={styles.grow}>{t('placeGlobe.stands.others')}</Words>
          </Card>
        ) : null}
        {same && !put ? (
          <Rows>
            <Row title={t('placeGlobe.map.show')} icon="sign-code" onPress={page.onShow} testID="place-show" />
            <Row title={t('placeGlobe.first.copy')} icon="phone-pair" onPress={page.onCopy} testID="place-copy" />
            <Row
              title={t('placeGlobe.map.elsewhere')}
              icon="sign-place"
              onPress={page.onElsewhere}
              testID="place-elsewhere"
            />
            <Row title={t('placeGlobe.away.button')} icon="sign-trash" onPress={page.onAway} testID="place-away" />
          </Rows>
        ) : null}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { gap: SPACE.medium },
  /** Three lines, also when it is only one: the map below it stays where it is. */
  say: { minHeight: 69, justifyContent: 'center' },
  others: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  grow: { flex: 1 },
  put: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small },
});
