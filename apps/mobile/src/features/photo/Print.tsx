import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import { Button, Card, colours, GrownUpLine, SHADOW, SPACE, useText, useTheme, Words } from '../../ui/index.ts';

/** The finished picture as white paper, a little turned, as if somebody had just laid it on the table. */
export function Print({ uri, tall }: { uri: string; tall: number }) {
  const t = useText();
  const { calm } = useTheme();
  const [free, setFree] = useState({ width: 0, height: 0 });
  // a turned piece of paper needs a little more room than a straight one, and a large one more than a small one
  const lean = Math.sin((TURN * Math.PI) / 180);
  const [wide, high] = [free.width - 2 * SPACE.normal, free.height - 2 * SPACE.medium];
  const width = Math.floor(Math.min(wide / (1 + lean * tall), high / (tall + lean)) - 2 * PAPER);
  return (
    <View
      style={styles.table}
      pointerEvents="none"
      onLayout={({ nativeEvent: { layout } }) => setFree({ width: layout.width, height: layout.height })}
    >
      {width > 0 ? (
        <Animated.View
          entering={calm ? FadeIn.duration(200) : ZoomIn.springify().damping(15).stiffness(190)}
          style={styles.turned}
        >
          <View style={styles.paper} accessible accessibilityRole="image" accessibilityLabel={t('photo.print.ready')}>
            {/* it is thrown away when they go on, so nothing may remember it */}
            <Image source={{ uri }} cachePolicy="none" style={{ width, height: width * tall }} testID="photo-print" />
          </View>
        </Animated.View>
      ) : null}
      {calm ? null : <Flash />}
    </View>
  );
}
const PAPER = 11;
/** Degrees. */
const TURN = 2.5;

/** The light of the camera. It is gone at once, and only there when nobody has asked for calm. */
function Flash() {
  const [on, setOn] = useState(true);
  return on ? (
    <Animated.View
      style={styles.flash}
      exiting={FadeOut.duration(320)}
      onLayout={() => setTimeout(() => setOn(false), 60)}
    />
  ) : null;
}

export interface PrintActionsProps {
  /** Which button is at work. */
  working: 'keep' | 'show' | null;
  /** The phone did not take it. */
  refused: boolean;
  onAnother: () => void;
  onKeep: () => void;
  onShow: () => void;
}
/** What can be done with it. Going on is the big one: most pictures are made for the fun of it. */
export function PrintActions({ working, refused, onAnother, onKeep, onShow }: PrintActionsProps) {
  const t = useText();
  const { width, fontScale } = useWindowDimensions();
  // large letters on a small phone: these two are for grown-ups, and the words say it all
  const tight = width < 360 && fontScale > 1.15;
  return (
    <>
      {refused ? (
        <Card style={styles.refused}>
          <Words kind="body" align="center" accessibilityLiveRegion="polite">
            {t('photo.print.notKept')}
          </Words>
          <Button
            label={t('photo.print.settings')}
            icon="sign-phone"
            kind="quiet"
            onPress={() => services.device.openSettings()}
          />
        </Card>
      ) : (
        <GrownUpLine text={t('photo.print.onlyHere')} />
      )}
      <View style={styles.two}>
        <Button
          label={t('photo.print.keep')}
          {...(tight ? {} : { icon: 'sign-download' })}
          kind="secondary"
          busy={working === 'keep'}
          onPress={onKeep}
          style={styles.half}
          testID="photo-keep"
        />
        <Button
          label={t('photo.print.show')}
          {...(tight ? {} : { icon: 'sign-share' })}
          kind="secondary"
          busy={working === 'show'}
          onPress={onShow}
          style={styles.half}
          testID="photo-show"
        />
      </View>
      <Button
        label={t('photo.print.another')}
        icon="camera"
        size="big"
        wide
        onPress={onAnother}
        testID="photo-another"
      />
    </>
  );
}

const styles = StyleSheet.create({
  table: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  turned: { transform: [{ rotate: `${-TURN}deg` }] },
  paper: {
    padding: PAPER,
    borderRadius: 4,
    backgroundColor: colours.paperLight,
    boxShadow: `${SHADOW.float}, 0px 1px 0px 1px rgba(161,122,72,0.35)`,
  },
  flash: { position: 'absolute', top: -900, right: -900, bottom: -900, left: -900, backgroundColor: '#ffffff' },
  refused: { alignItems: 'center', gap: SPACE.tiny, paddingVertical: SPACE.medium },
  two: { flexDirection: 'row', gap: SPACE.small },
  half: { flex: 1, alignSelf: 'stretch' },
});
