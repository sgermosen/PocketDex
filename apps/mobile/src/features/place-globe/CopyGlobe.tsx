/** The same globe on two phones: one shows a code, the other one reads it. The place goes through the air of a kitchen and not through the internet. */
import { decodeShare, encodeShare } from '@game/globe';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, View } from 'react-native';
import { useAwake, useHidden, useInFront } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { ScanWindow } from '../../services/scanner/index.ts';
import { useDevice } from '../../state/index.ts';
import { ask, Button, Card, colours, feel, Icon, QrCode, SPACE, useText, Words } from '../../ui/index.ts';
import { Leaf, Patch, useRoomFor } from './parts.tsx';
import type { Place } from './put.ts';

/** The code stands here as long as somebody looks at this page, and not one moment longer. */
export function ShowCode() {
  const t = useText();
  const { width, low, high } = useRoomFor();
  const globe = useDevice((d) => d.globe);
  const inFront = useInFront();
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (!inFront) setOpen(false);
  }, [inFront]);
  useEffect(() => {
    // not only in the background: an iPhone takes the picture for its list of open apps a moment after it is "inactive"
    const look = (state: string): void => {
      if (state !== 'active') setOpen(false);
    };
    // whoever leaves in the moment in which this page opens has left before anybody was listening
    look(AppState.currentState ?? 'active');
    const watching = AppState.addEventListener('change', look);
    return () => watching.remove();
  }, []);
  const until = useDevice((d) => d.parentUntil);
  useEffect(() => {
    // now somebody is asked whether a grown-up is still here, and the phone may lie on a table
    const timer = setTimeout(() => setOpen(false), until - services.clock.now());
    return () => clearTimeout(timer);
  }, [until]);
  const shown = open && inFront && globe !== null;
  useAwake(shown);
  const hidden = useHidden(shown);
  const label = t('placeGlobe.code.label');
  /** Touched "Show it again": the button under the finger has gone, and whoever listens hears what came instead. */
  const again = useRef(false);
  useEffect(() => {
    if (hidden && again.current) AccessibilityInfo.announceForAccessibility(label);
    again.current = false;
  }, [hidden, label]);
  const side = Math.min(width - 2 * SPACE.large, low ? 216 : high ? 380 : 288);
  /** As high as the patch with the code, whatever stands here: nothing jumps. */
  const room = { minHeight: side + 2 * SPACE.medium + 5 };
  return (
    <Leaf title={t('placeGlobe.code.title')} middle testID="place-code">
      <Card look="felt" colour={colours.honey} style={styles.careful}>
        <Icon name="sign-careful" size={28} color={colours.careful} />
        <Words kind="strong" style={styles.grow}>
          {t('placeGlobe.code.careful')}
        </Words>
      </Card>
      {hidden && globe ? (
        <QrCode value={encodeShare(globe)} size={side} label={label} />
      ) : shown ? (
        // the phone draws its curtain before the window, that takes less than a blink
        <View style={room} />
      ) : (
        <View style={[styles.covered, room]}>
          <Patch icon="sign-eye-off" size={low ? 76 : 100} />
          <Words align="center" color="soft">
            {t('placeGlobe.code.covered')}
          </Words>
          <Button
            label={t('placeGlobe.code.again')}
            icon="sign-eye"
            kind="secondary"
            onPress={() => {
              again.current = true;
              setOpen(true);
            }}
            testID="place-again"
          />
        </View>
      )}
      <Words align="center" color="soft">
        {t('placeGlobe.code.how')}
      </Words>
    </Leaf>
  );
}

/** A wrong code is answered for so long, then the hint comes back. */
const SAID_MS = 6_000;

export interface ReadCodeProps {
  /** A grown-up has read the globe of another phone and wants the same one here. */
  onGlobe(globe: Place): Promise<void>;
  onWithout(): void;
}
export function ReadCode({ onGlobe, onWithout }: ReadCodeProps) {
  const t = useText();
  const [asking, setAsking] = useState(false);
  /** How often something else was read. 0 = not now. */
  const [strange, setStrange] = useState(0);
  const not = t('placeGlobe.copy.not');
  useEffect(() => {
    if (!strange) return;
    AccessibilityInfo.announceForAccessibility(not);
    const timer = setTimeout(() => setStrange(0), SAID_MS);
    return () => clearTimeout(timer);
  }, [strange, not]);

  const read = async (text: string): Promise<void> => {
    const globe = decodeShare(text);
    if (!globe) {
      feel.softNo();
      setStrange((times) => times + 1);
      return;
    }
    feel.success();
    setStrange(0);
    setAsking(true);
    const yes = await ask({
      icon: 'phone-pair',
      title: t('placeGlobe.copy.ask'),
      text: t('placeGlobe.copy.askText'),
      yes: { label: t('placeGlobe.copy.yes'), icon: 'sign-check' },
      no: true,
      grownUp: true,
    });
    if (yes) await onGlobe(globe);
    setAsking(false);
  };
  return (
    <Leaf title={t('placeGlobe.copy.title')} middle testID="place-read">
      <ScanWindow hint={strange ? not : t('placeGlobe.copy.hint')} onCode={(text) => void read(text)} paused={asking} />
      <Words align="center" color="soft">
        {t('placeGlobe.copy.where')}
      </Words>
      <Button
        label={t('placeGlobe.copy.without')}
        icon="sign-place"
        kind="quiet"
        onPress={onWithout}
        testID="place-without"
      />
    </Leaf>
  );
}

const styles = StyleSheet.create({
  careful: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.medium },
  grow: { flex: 1 },
  covered: { alignItems: 'center', justifyContent: 'center', gap: SPACE.normal },
});
