/** The page with the map: look for the place, choose the size, and put the globe down. Or, when it stands already, what else can be done with it. */
import type { LatLng } from '@game/core';
import { BALANCE } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { useStore } from 'zustand';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useDevice, useGame } from '../../state/index.ts';
import { Button, IconButton, Page, SPACE, useText, useTheme, Words } from '../../ui/index.ts';
import type { GlassProps } from './Glass.tsx';
import { LANDS_MS } from './Glass.tsx';
import { HowFar } from './HowFar.tsx';
import { MapCard } from './MapCard.tsx';
import { OwnTag, useRoomFor } from './parts.tsx';
import { isFarAway, isSameGlobe, ownEdge } from './placing.ts';
import type { Place } from './put.ts';
import type { StandingProps } from './Standing.tsx';
import { JustPlaced, Standing } from './Standing.tsx';
import type { Squares } from './squares.ts';

/** Points that everything above and below the map takes. The map gets the rest, and it never moves when the words around it change. */
const AROUND = { low: 264, high: 385, wayBack: 64, rules: 44 } as const;
const [LEAST, MOST] = [240, 700];

export interface MapPageProps extends Place, StandingProps {
  squares: Squares;
  /** now, already = the globe has been put down here. */
  stands: GlassProps['stands'];
  /** The other phones of the family have to be told. */
  moved: boolean;
  onPlace(place: Place): Promise<void>;
  /** Back to where the globe stands now. */
  onLeave(): void;
}

export function MapPage({ squares, stands, moved, onPlace, onLeave, ...start }: MapPageProps) {
  const t = useText();
  const { calm } = useTheme();
  const { height, low, largeLetters } = useRoomFor();
  const [ground, setGround] = useState(start.center);
  const [center, setCenter] = useState<LatLng>(start.center);
  const [chosenM, setRadiusM] = useState(start.radiusM);
  const put = stands !== 'no';
  /** What stands is what was put down, also when a finger was still on the bead. */
  const radiusM = put ? start.radiusM : chosenM;
  const [busy, setBusy] = useState(false);
  const globe = useDevice((d) => d.globe);
  const [hadOne] = useState(globe !== null);
  const region = useDevice((d) => d.region);
  const streets = useStore(squares.store, (s) => s.streets);
  const name = t.nickname(useGame((g) => g.player.profile.nickname));
  const allowedM = useGame((g) => g.player.safety.radiusM);
  const endsAt = ownEdge(radiusM, allowedM);
  const own = useMemo(
    () =>
      endsAt === null
        ? null
        : { share: endsAt / radiusM, label: t('placeGlobe.map.own', { name, distance: t.distance(endsAt) }) },
    [endsAt, radiusM, name, t],
  );
  /** Also when the globe is still small enough for this player: the slider would push the map away otherwise. */
  const hasRules = allowedM < BALANCE.reach.maxGlobeM && nav.has('safety');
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
  /** A low phone has no room for them above the map. Large letters would cover the map, so for them somebody scrolls. */
  const words = !low || (largeLetters && !put) ? 'above' : put ? 'below' : 'on the map';
  const sentence = (
    <Words align="center" color="soft" accessibilityLiveRegion="polite" testID="place-say">
      {say}
    </Words>
  );
  const below = words === 'below' ? sentence : null;
  const around = low ? AROUND.low : AROUND.high + (hadOne ? AROUND.wayBack : 0) + (hasRules ? AROUND.rules : 0);
  const wayBack = { label: t('placeGlobe.map.leave'), icon: 'sign-undo', disabled: busy, onPress: onLeave } as const;

  return (
    <Page
      title={title}
      ground="paper"
      onBack={nav.back}
      footer={
        put ? (
          <Button
            label={t('placeGlobe.stands.go')}
            icon="globe"
            size={low ? 'normal' : 'big'}
            wide
            onPress={() => nav.reset('globe')}
            testID="place-go"
          />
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
        {words === 'above' ? <View style={styles.say}>{sentence}</View> : null}
        <MapCard
          key={`${ground.lat} ${ground.lng}`}
          height={Math.min(MOST, Math.max(LEAST, height - around))}
          note={words === 'on the map' ? say : null}
          ground={ground}
          radiusM={radiusM}
          squares={squares}
          busy={busy}
          old={put || same ? null : globe}
          own={own}
          searching={!put && !same}
          stands={stands}
          meadow={put && region === 'missing'}
          onRest={setCenter}
          onRadius={setRadiusM}
        />
        {own && largeLetters ? <OwnTag size={1.2}>{own.label}</OwnTag> : null}
        {put ? null : <HowFar radiusM={radiusM} busy={busy} onRadius={setRadiusM} />}
        {own && hasRules && !put && (same || !low) ? (
          <Button
            label={t('placeGlobe.map.rules', { name: name.replaceAll(' ', '\u00a0') })}
            icon="safety"
            kind="quiet"
            wide
            style={styles.rules}
            onPress={() => nav.push('safety')}
            testID="place-rules"
          />
        ) : null}
        {moved ? null : below}
        {put ? <JustPlaced moved={moved} onShow={start.onShow} /> : same ? <Standing {...start} /> : null}
        {moved ? below : null}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { gap: SPACE.medium },
  /** Three lines, also when it is only one: the map below it stays where it is. */
  say: { minHeight: 69, justifyContent: 'center' },
  grow: { flex: 1 },
  put: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small },
  /** With the longest name of all it is still one line on most phones. */
  rules: { marginHorizontal: -SPACE.small },
});
