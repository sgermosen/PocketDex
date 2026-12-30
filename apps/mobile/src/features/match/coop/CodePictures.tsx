import { useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import {
  Card,
  colours,
  feel,
  Icon,
  Live,
  Page,
  ROUND,
  SHADOW,
  SPACE,
  say,
  Toy,
  toyColour,
  useText,
  useTheme,
  Words,
} from '../../../ui/index.ts';
import { LOW } from '../measures.ts';
import { useAloud } from '../use-ease.ts';
import type { Sign } from './signs.ts';
import { CODE_LENGTH, PAD, SIGNS, signsOf } from './signs.ts';

/** A plate with one picture, and its letter below: whoever reads can also call out letters. */
function SignPlate({ sign, size, letter = true }: { sign: Sign | undefined; size: number; letter?: boolean }) {
  const { calm } = useTheme();
  return (
    <View style={styles.sign}>
      <View style={[styles.plate, { width: size, height: size, borderRadius: size / 2 }, !sign && styles.empty]}>
        {sign ? (
          <>
            <View style={[styles.rim, { borderRadius: size / 2 }]} />
            <Animated.View entering={calm ? FadeIn.duration(140) : ZoomIn.springify().damping(12).stiffness(320)}>
              <Icon name={SIGNS[sign]} size={Math.round(size * 0.64)} />
            </Animated.View>
          </>
        ) : null}
      </View>
      {letter ? (
        <Words kind="strong" align="center" maxFontSizeMultiplier={1.15} aria-hidden>
          {sign}
        </Words>
      ) : null}
    </View>
  );
}

export const spokenSigns = (code: string, t: ReturnType<typeof useText>): string =>
  signsOf(code)
    .map((sign) => t(`together.sign.${sign}`))
    .join(', ');

/** The four pictures of a table. A touch says them, as often as somebody wants. */
export function CodePictures({ code, size }: { code: string; size: number }) {
  const t = useText();
  const { language } = useTheme();
  const names = spokenSigns(code, t);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('together.table.code')}: ${names}`}
      accessibilityHint={t('together.table.sayCode')}
      onPress={() => {
        feel.tap();
        say({ text: names, language });
      }}
      style={styles.code}
      testID="table-code"
    >
      <View style={styles.row}>
        {signsOf(code).map((sign, i) => (
          <SignPlate key={i} sign={sign} size={size} />
        ))}
        <View style={styles.speaks}>
          <Icon name="sign-sound" size={18} color={colours.ink} />
        </View>
      </View>
    </Pressable>
  );
}

/** Four plates before anybody has laid the table: that is what this is about. */
export function EmptyPlates({ size }: { size: number }) {
  return (
    <View style={[styles.row, styles.waiting]} aria-hidden>
      {Array.from({ length: CODE_LENGTH }, (_, i) => (
        <SignPlate key={i} sign={undefined} size={size} letter={false} />
      ))}
    </View>
  );
}

/** Four of the pictures on a small tray: says what is meant to somebody who cannot read. */
export function FourSigns({ size }: { size: number }) {
  return (
    <View style={[styles.tray, { width: size }]}>
      {(['S', 'P', '7', 'R'] as const).map((sign) => (
        <Icon key={sign} name={SIGNS[sign]} size={Math.floor(size / 2) - 2} />
      ))}
    </View>
  );
}

const COLUMNS = 5;
const GAP = SPACE.tiny + 2;
/** Children touch everything twice. The same picture so soon after itself was one touch; whoever means it twice needs longer. */
const TWICE_MS = 280;

/** Four places above, all pictures below. The fourth one knocks at the door by itself: there is nothing to type and nothing to send. */
export function SignPad({
  knocks,
  refused,
  line,
  onCode,
  onBack,
}: {
  /** The code is on its way. */
  knocks: boolean;
  /** Why the last one did not open the door, and which try it was: the places empty themselves for every one. */
  refused: { text: string; times: number } | null;
  /** Said instead of the question, when there is no line. */
  line: string | null;
  onCode(code: string): void;
  onBack(): void;
}) {
  const t = useText();
  const { width, height } = useWindowDimensions();
  const { accent, calm } = useTheme();
  const [signs, setSigns] = useState<readonly Sign[]>([]);
  const times = refused?.times ?? 0;
  const [emptied, setEmptied] = useState(times);
  if (emptied !== times) {
    setEmptied(times);
    setSigns([]);
  }
  const low = height < LOW;
  const room = Math.min(width, 460) - SPACE.normal * 2;
  const key = { width: Math.floor((room - GAP * (COLUMNS - 1)) / COLUMNS), height: low ? 51 : 74 };
  const colour = toyColour('secondary', accent);
  const words = line ?? (signs.length === 0 && refused ? refused.text : knocks ? t('together.pad.knocks') : null);
  useAloud(words ?? t('together.pad.ask'));

  const last = useRef<{ sign: Sign; at: number } | null>(null);
  const touch = (sign: Sign): void => {
    if (knocks || signs.length >= CODE_LENGTH) return;
    const at = performance.now();
    if (last.current?.sign === sign && at - last.current.at < TWICE_MS) return;
    last.current = { sign, at };
    const next = [...signs, sign];
    setSigns(next);
    if (next.length === CODE_LENGTH) onCode(next.join(''));
  };
  const laid = signs.map((sign) => t(`together.sign.${sign}`)).join(', ');
  return (
    <Page title={t('together.title')} onBack={onBack} testID="sign-pad">
      <Card style={[styles.slots, low && styles.lowSlots]}>
        <Live
          style={styles.four}
          accessible
          accessibilityLabel={laid || t('together.pad.ask')}
          says={laid || null}
          how="assertive"
          testID="sign-slots"
        >
          {Array.from({ length: CODE_LENGTH }, (_, i) => (
            <SignPlate key={i} sign={signs[i]} size={low ? 44 : 64} letter={false} />
          ))}
        </Live>
        <Live says={words ?? t('together.pad.ask')}>
          <Animated.View key={words} entering={FadeIn.duration(calm ? 0 : 180)}>
            <Words kind="strong" align="center" testID="pad-says">
              {words ?? t('together.pad.ask')}
            </Words>
          </Animated.View>
        </Live>
      </Card>
      <View style={[styles.pad, { width: room }]}>
        {PAD.map((sign) => (
          <Toy
            key={sign}
            label={`${t(`together.sign.${sign}`)}, ${sign}`}
            colour={colour}
            round={ROUND.medium}
            thick={5}
            disabled={knocks}
            onPress={() => touch(sign)}
            style={[styles.key, key, styles.seen]}
            testID={`sign-${sign}`}
          >
            <Icon name={SIGNS[sign]} size={low ? 27 : 40} />
            <Words kind="label" lines={1} maxFontSizeMultiplier={1.1} style={styles.letter}>
              {sign}
            </Words>
          </Toy>
        ))}
        <Toy
          label={t('together.pad.back')}
          colour={toyColour('primary', accent)}
          round={ROUND.medium}
          thick={5}
          disabled={knocks || signs.length === 0}
          feeling="back"
          onPress={() => setSigns(signs.slice(0, -1))}
          style={[styles.key, { width: key.width * 2 + GAP, height: key.height }]}
          testID="sign-back"
        >
          <Icon name="sign-undo" size={30} />
        </Toy>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  sign: { alignItems: 'center', gap: 1 },
  plate: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.toy,
  },
  empty: { borderStyle: 'dashed', borderWidth: 3, borderColor: colours.stitch, boxShadow: 'none' },
  rim: {
    position: 'absolute',
    top: 4,
    right: 4,
    bottom: 4,
    left: 4,
    borderWidth: 1.5,
    borderColor: colours.paperDeep,
  },
  code: { alignItems: 'center' },
  row: { flexDirection: 'row', gap: SPACE.small },
  // beside the last letter, and clear of the seam on the smallest table
  speaks: { position: 'absolute', right: -6, bottom: 2 },
  waiting: { justifyContent: 'center' },
  tray: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 4 },
  slots: { gap: SPACE.small },
  lowSlots: { padding: SPACE.small, gap: SPACE.tiny },
  four: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.medium },
  pad: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'center', gap: GAP },
  key: { minWidth: 0 },
  // it only rests for a moment while somebody opens the door
  seen: { opacity: 1 },
  letter: { marginTop: -2 },
});
