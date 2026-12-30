/** Shows the question of the grown-up gate over everything else. Mounted once by Root.tsx. */

import { languageOf } from '@game/i18n';
import type { ComponentRef } from 'react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Text } from 'react-native';
import { BackHandler, Keyboard, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDevice } from '../../state/index.ts';
import { Button } from '../../ui/controls/Button.tsx';
import { Toy } from '../../ui/controls/Toy.tsx';
import { feel } from '../../ui/feel.ts';
import { Icon } from '../../ui/icons/Icon.tsx';
import { useReadFrom } from '../../ui/reader.ts';
import { FirstMoments } from '../../ui/surfaces/FirstMoments.tsx';
import { ScrollWindow } from '../../ui/surfaces/ScrollWindow.tsx';
import { Live } from '../../ui/text/Live.tsx';
import { useText } from '../../ui/text/useText.ts';
import { Words } from '../../ui/text/Words.tsx';
import { colours, vinyl } from '../../ui/theme/colours.ts';
import { Ink, ThemeProvider, useTheme } from '../../ui/theme/theme.tsx';
import { ROUND, SHADOW, SPACE } from '../../ui/theme/tokens.ts';
import type { OpenQuestion } from './gate.ts';
import { grownUpGate } from './gate.ts';
import { numberWord } from './number-words.ts';

/** 29 x 19 = 551: no answer is longer. */
const DIGITS = 3;
const ROWS = ['123', '456', '789'];
/** Below this height, or with letters so large that it is worth no more, the picture stands beside the title. */
const ROOMY = 640;
/**
 * The whole question with a reason of three lines needs so much height, and so much more with letters twice as large: only the words grow, the keys do
 * not. With less the picture goes and the rest moves closer together, because one line of a reason says nothing.
 */
const NEEDS = { usual: 560, larger: 240 };
/** A small phone that also keeps an edge for its clock and its buttons: here the keys are as high as a thumb of a grown-up needs, and no higher. */
const LOW = 530;
const PAPER_KEY = { ...vinyl(colours.paperLight), lip: colours.paperEdge, rim: '#b9a27a' };

export function GrownUpQuestion() {
  const question = useSyncExternalStore(grownUpGate.onChange, grownUpGate.current, grownUpGate.current);
  const { calmMotion } = useDevice((d) => d.settings);
  const language = useDevice((d) => d.locale);
  if (!question) return null;
  return (
    <ThemeProvider grownUp language={language} calmMotion={calmMotion}>
      <Sheet question={question} />
    </ThemeProvider>
  );
}

function Sheet({ question }: { question: OpenQuestion }) {
  const t = useText();
  const { calm, language } = useTheme();
  const { height, fontScale } = useWindowDimensions();
  const [typed, setTyped] = useState('');
  const title = useRef<ComponentRef<typeof Text>>(null);
  useReadFrom(title);
  const insets = useSafeAreaInsets();
  const free = height - insets.top - insets.bottom;
  const tight = free / fontScale < ROOMY;
  const cramped = free < NEEDS.usual + NEEDS.larger * (fontScale - 1);
  /** A long title or "diecisiete × veinticuatro" would take a second line from the reason, and leave its picture alone in a corner. Now they shrink a little. */
  const line = tight || cramped ? { lines: 1 } : {};
  const around = cramped ? SPACE.small : SPACE.normal;
  const resting = useResting(question.restUntil);
  const nudge = useSharedValue(0);
  const shaken = useAnimatedStyle(() => ({ transform: [{ translateX: nudge.value }] }));

  // the question may come in the middle of a word, and its keys need the place of the keyboard
  useEffect(() => Keyboard.dismiss(), []);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      grownUpGate.cancel();
      return true;
    });
    return () => back.remove();
  }, []);
  // the numbers change after a wrong answer, so what was typed is worth nothing
  useEffect(() => {
    setTyped('');
    if (question.round === 0) return;
    const move = (to: number) => withTiming(to, { duration: 55 });
    if (!calm) nudge.value = withSequence(move(-9), move(8), move(-6), move(4), move(0));
  }, [question.round, calm, nudge]);

  /** What stands in the place of the answer after a wrong one. While the keys rest, it says why they are pale. */
  const note = resting
    ? t('common.network.loading')
    : question.round > 0 && !typed
      ? t('common.button.tryAgain')
      : null;
  const sum = question.factors.map((n) => numberWord(n, languageOf(language))).join(' × ');
  /** An ear hears the numbers and its own answer in one go: a phone reads nothing else that lies in there. */
  const heard = [sum, note ?? typed].filter(Boolean).join('. ');
  /** After a wrong answer the numbers are others, and whoever listens is on the keys by then. */
  const news = note && !resting ? `${note}. ${sum}` : (note ?? (typed || null));
  const press = (key: string): void => setTyped((old) => (old.length < DIGITS ? old + key : old).replace(/^0+/, ''));
  function check(): void {
    if (grownUpGate.answer(Number(typed))) feel.success();
    else feel.softNo();
  }

  return (
    <View
      style={[StyleSheet.absoluteFill, styles.front]}
      accessibilityViewIsModal
      aria-modal
      testID="grown-up-question"
    >
      <Animated.View
        entering={FadeIn.duration(160)}
        exiting={FadeOut.duration(120)}
        style={[StyleSheet.absoluteFill, styles.veil]}
      />
      <View style={[styles.middle, { paddingTop: insets.top + around, paddingBottom: insets.bottom + around }]}>
        <Animated.View
          style={[
            styles.card,
            tight && styles.cardTight,
            cramped && styles.cardCramped,
            { maxHeight: free - 2 * around },
            shaken,
          ]}
        >
          <Ink value={colours.ink}>
            {/* only the words scroll, on a small phone with large letters: the keys and the way out are always there */}
            <ScrollWindow
              style={styles.window}
              contentStyle={[styles.words, cramped && styles.wordsCramped]}
              soft={{ above: true, below: true }}
            >
              <View style={[styles.head, tight && styles.headTight]}>
                {cramped ? null : <Icon name="grown-up-gate" size={tight ? 28 : 56} />}
                <Words ref={title} kind="heading" align="center" style={styles.title} {...line}>
                  {t('common.button.askGrownUp')}
                </Words>
              </View>
              {question.reason ? (
                <Words align="center" color="soft">
                  {question.reason}
                </Words>
              ) : null}
            </ScrollWindow>
            <View style={[styles.sum, cramped && styles.sumCramped]} accessible accessibilityLabel={heard}>
              <Words kind={tight ? 'heading' : 'title'} align="center" testID="grown-up-sum" {...line}>
                {sum}
              </Words>
              <Live
                style={[styles.answer, cramped && styles.answerCramped]}
                says={news}
                {...(news ? { accessibilityLabel: news } : {})}
                how="assertive"
              >
                {note ? (
                  <Words align="center" color="soft" testID="grown-up-again">
                    {note}
                  </Words>
                ) : (
                  <Words kind={cramped ? 'heading' : 'title'} align="center" testID="grown-up-answer">
                    {typed || ' '}
                  </Words>
                )}
              </Live>
            </View>
            <View
              style={[styles.keys, cramped && styles.keysCramped, resting && styles.resting]}
              pointerEvents={resting ? 'none' : 'auto'}
            >
              {ROWS.map((row) => (
                <View key={row} style={styles.row}>
                  {[...row].map((key) => (
                    <Key key={key} label={key} tight={tight} onPress={() => press(key)} />
                  ))}
                </View>
              ))}
              <View style={styles.row}>
                <Key
                  label={t('common.button.remove')}
                  sign="sign-back"
                  tight={tight}
                  onPress={() => setTyped((old) => old.slice(0, -1))}
                />
                <Key label="0" tight={tight} onPress={() => press('0')} />
                <Key
                  label={t('common.button.ok')}
                  sign="sign-check"
                  strong
                  tight={tight}
                  disabled={!typed}
                  onPress={check}
                />
              </View>
            </View>
            {/* with a sign: children come here, too, and most of them cannot read the word */}
            <Button
              label={t('common.button.cancel')}
              icon="sign-close"
              kind="quiet"
              feeling="back"
              onPress={() => grownUpGate.cancel()}
              testID="grown-up-cancel"
            />
          </Ink>
        </Animated.View>
      </View>
      {/* it may come in the middle of a word, or under the second tap of a quick finger */}
      <FirstMoments />
    </View>
  );
}

interface KeyProps {
  label: string;
  sign?: 'sign-back' | 'sign-check';
  strong?: boolean;
  /** A little lower, on small phones. */
  tight: boolean;
  disabled?: boolean;
  onPress(): void;
}
function Key({ label, sign, strong = false, tight, disabled = false, onPress }: KeyProps) {
  const { accent } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const low = height - insets.top - insets.bottom < LOW;
  return (
    <Toy
      label={label}
      onPress={onPress}
      colour={strong ? accent : PAPER_KEY}
      round={ROUND.medium}
      thick={4}
      feeling="step"
      disabled={disabled}
      style={[styles.key, tight && styles.keyTight, low && styles.keyLow]}
      testID={`grown-up-key-${sign ?? label}`}
    >
      {sign ? <Icon name={sign} size={26} /> : <Words kind="title">{label}</Words>}
    </Toy>
  );
}

/** true while the keys rest. Without a number: nobody should wait for a countdown. */
function useResting(until: number): boolean {
  const [, wake] = useState(0);
  const left = until - Date.now();
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => wake((n) => n + 1), left + 50);
    return () => clearTimeout(timer);
  }, [left]);
  return left > 0;
}

const styles = StyleSheet.create({
  front: { zIndex: 1000 },
  veil: { backgroundColor: colours.veil },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACE.normal },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colours.paper,
    borderRadius: ROUND.large,
    borderWidth: 2,
    borderColor: colours.paperEdge,
    boxShadow: SHADOW.float,
    padding: SPACE.normal,
    gap: SPACE.small,
  },
  cardTight: { paddingVertical: SPACE.small },
  // the buttons have room of their own around their signs: what goes here is a whole line of the reason
  cardCramped: { gap: SPACE.tiny },
  window: { flexShrink: 1 },
  words: { alignItems: 'center', gap: SPACE.small },
  wordsCramped: { gap: SPACE.tiny },
  // as wide as the card and no wider: only then a long title knows that it has to shrink
  head: { alignSelf: 'stretch', alignItems: 'center', gap: SPACE.small },
  headTight: { flexDirection: 'row', justifyContent: 'center' },
  title: { flexShrink: 1 },
  sum: { alignSelf: 'stretch', alignItems: 'center', gap: SPACE.small, paddingVertical: SPACE.tiny },
  answer: {
    minWidth: 148,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: SPACE.normal,
    borderRadius: ROUND.small,
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.pressedIn,
  },
  sumCramped: { gap: SPACE.tiny, paddingVertical: 0 },
  answerCramped: { minHeight: 40 },
  keys: { alignSelf: 'stretch', gap: SPACE.small },
  keysCramped: { gap: SPACE.tiny },
  resting: { opacity: 0.35 },
  row: { flexDirection: 'row', gap: SPACE.small },
  key: { flex: 1, height: 56 },
  keyTight: { height: 52, minHeight: 52 },
  keyLow: { height: 48, minHeight: 48 },
});
