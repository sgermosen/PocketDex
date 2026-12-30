import type { ComponentRef } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Text } from 'react-native';
import { Keyboard, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';
import type { ButtonKind } from '../controls/Button.tsx';
import { Button } from '../controls/Button.tsx';
import { feel } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { TypingProvider, useRoomToType } from '../keyboard.ts';
import { useReadFrom } from '../reader.ts';
import { toSay } from '../text/sentences.ts';
import { useText } from '../text/useText.ts';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { Ink, ThemeProvider, useTheme } from '../theme/theme.tsx';
import { ROUND, SHADOW, SPACE, seam } from '../theme/tokens.ts';
import { say } from '../voice.ts';
import { FirstMoments } from './FirstMoments.tsx';
import { ScrollWindow } from './ScrollWindow.tsx';

export interface Answer {
  label: string;
  /** Whoever cannot read chooses by it. Only plain questions for grown-ups do without. */
  icon?: IconName;
  kind?: ButtonKind;
}
export interface Question {
  title: string;
  text?: string;
  icon?: IconName;
  /** Own picture instead of an icon, for example a <Portrait>. */
  picture?: React.ReactNode;
  /** A <TextField> for grown-ups. Lies between the text and the answers. */
  field?: React.ReactNode;
  /** A quiet way to more words, below the text. The question stays open. */
  link?: { label: string; onPress: () => void };
  /** Default: "OK" with a tick. */
  yes?: Answer;
  /** Left out: there is only one answer. */
  no?: Answer | true;
  /** For parents: calm paper and plain words. */
  grownUp?: boolean;
}
interface Asked extends Question {
  id: number;
  settle: (yes: boolean) => void;
}

const useQuestions = create<{ waiting: Asked[] }>(() => ({ waiting: [] }));
let nextId = 1;

/** Asks something and waits for the answer. Touching the background means no. */
export const ask = (question: Question): Promise<boolean> =>
  new Promise((settle) => {
    const { waiting } = useQuestions.getState();
    // the second touch of a quick finger came before anybody could see the question. The one answer belongs to the first
    if (waiting.some(({ title, text }) => title === question.title && text === question.text)) return settle(false);
    // whoever was typing on the page behind it has stopped for now
    if (waiting.length === 0) Keyboard.dismiss();
    useQuestions.setState((state) => ({ waiting: [...state.waiting, { ...question, id: nextId++, settle }] }));
  });
/** Says something that needs one touch. */
export const tell = async (message: Omit<Question, 'no'>): Promise<void> => void (await ask(message));

/** Closes the open question with "no". true = there was one. The Android back button uses it. */
export function dismissQuestion(): boolean {
  const [open] = useQuestions.getState().waiting;
  if (!open) return false;
  answer(open, false);
  return true;
}
/** The room of the grown-ups is closed: whoever holds the phone now must not say yes to what was asked in there. */
export function dismissGrownUpQuestions(): void {
  for (const one of useQuestions.getState().waiting) if (one.grownUp) answer(one, false);
}
function answer(asked: Asked, yes: boolean): void {
  if (!useQuestions.getState().waiting.some((one) => one.id === asked.id)) return;
  useQuestions.setState((state) => ({ waiting: state.waiting.filter((one) => one.id !== asked.id) }));
  asked.settle(yes);
}

/** true while a question is open. Everything behind it is silent for screen readers then. */
export const useAsking = (): boolean => useQuestions((state) => state.waiting.length > 0);
/** The same, asked in this moment. */
export const isAsking = (): boolean => useQuestions.getState().waiting.length > 0;

/** Shows the questions one after the other. Mounted once by App.tsx. */
export function Dialogs() {
  const asked = useQuestions((state) => state.waiting[0]);
  const [shown, setShown] = useState<Asked | undefined>(asked);
  useEffect(() => {
    if (asked) setShown(asked);
  }, [asked]);
  if (!shown) return null;
  return (
    <ThemeProvider grownUp={shown.grownUp ?? false}>
      <OneDialog
        key={shown.id}
        asked={shown}
        open={asked?.id === shown.id}
        onGone={() => setShown(useQuestions.getState().waiting[0])}
      />
    </ThemeProvider>
  );
}

/** Whoever cannot read hears the question, and again after a touch. What grown-ups are asked is not said aloud. */
function useSpoken({ title, text }: Asked, open: boolean): (() => void) | undefined {
  const { grownUp, readAloud, language } = useTheme();
  const line = toSay(title, text);
  const stop = useRef<() => void>(undefined);
  const read = useCallback(() => {
    stop.current = say({ text: line, language });
  }, [line, language]);
  const byItself = readAloud && !grownUp;
  useEffect(() => {
    if (open && byItself) read();
    return () => stop.current?.();
  }, [open, byItself, read]);
  return grownUp ? undefined : read;
}

/** Points above the keyboard in which a question with a field and two answers has room. */
const ROOMY = 440;
/**
 * On a phone lower than this the words come first: with a large picture on top only half of a safety sentence would be left to read. With
 * large letters the picture goes altogether.
 */
const LOW = 640;

function OneDialog({ asked, open, onGone }: { asked: Asked; open: boolean; onGone: () => void }) {
  const { calm, grownUp, accent } = useTheme();
  const { height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { covered, typing } = useRoomToType();
  const low = height < LOW;
  const tight = covered > 0 && height - insets.top - covered < ROOMY;
  const t = useText();
  const read = useSpoken(asked, open);
  const title = useRef<ComponentRef<typeof Text>>(null);
  useReadFrom(title, open);
  const here = useSharedValue(0);
  useEffect(() => {
    here.value = open ? glide(1, calm, 'pop') : withTiming(0, { duration: 150 }, () => scheduleOnRN(onGone));
  }, [open, calm, here, onGone]);
  const veil = useAnimatedStyle(() => ({ opacity: Math.min(1, here.value) }));
  const card = useAnimatedStyle(() => ({
    opacity: interpolate(here.value, [0, 0.5], [0, 1], 'clamp'),
    transform: [{ scale: 0.8 + here.value * 0.2 }, { translateY: (1 - here.value) * 40 }],
  }));

  // the sign of every sheet: whoever cannot read knows it
  const notNow: Answer = { label: t('common.button.notNow'), ...(grownUp ? {} : { icon: 'sign-close' }) };
  const no = asked.no === true ? notNow : asked.no;
  const yes = asked.yes ?? { label: t('common.button.ok'), icon: 'sign-check' as const };
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityViewIsModal={open}
      aria-modal={open}
      testID="dialog"
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.veil, veil]}>
        {/* a short cut for hands: whoever listens to the screen has the buttons */}
        <Pressable
          style={StyleSheet.absoluteFill}
          accessible={false}
          focusable={false}
          aria-hidden
          onPress={() => {
            feel.close();
            answer(asked, false);
          }}
        />
      </Animated.View>
      <View
        style={[
          styles.middle,
          covered > 0 && { paddingTop: insets.top + SPACE.small, paddingBottom: covered + SPACE.small },
          (tight || low) && styles.middleTight,
        ]}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            styles.card,
            (tight || low) && styles.cardTight,
            { maxHeight: low ? height - insets.top - insets.bottom - SPACE.large : height * 0.86 },
            card,
          ]}
        >
          {grownUp ? null : <View style={seam(colours.stitch, 7, ROUND.huge)} />}
          <Ink value={colours.ink}>
            <TypingProvider value={typing}>
              <ScrollWindow
                style={styles.window}
                contentStyle={[styles.content, low && styles.contentLow]}
                soft={{ above: true, below: true }}
              >
                {asked.picture ??
                  (asked.icon && !(low && fontScale > 1.15) ? (
                    <View
                      style={[
                        styles.patch,
                        low && styles.patchLow,
                        {
                          backgroundColor: mix(accent.face, colours.paperLight, 0.76),
                          borderColor: mix(accent.face, colours.paper, 0.4),
                        },
                      ]}
                    >
                      <Icon name={asked.icon} size={low ? 40 : grownUp ? 44 : 72} />
                    </View>
                  ) : null)}
                <Pressable
                  style={[styles.words, low && styles.contentLow]}
                  accessible={false}
                  disabled={!read}
                  onPress={read}
                >
                  <Words ref={title} kind="title" align="center">
                    {asked.title}
                  </Words>
                  {asked.text ? (
                    <Words kind="body" align="center" color="soft">
                      {asked.text}
                    </Words>
                  ) : null}
                </Pressable>
                {asked.link ? (
                  <Button
                    label={asked.link.label}
                    {...(grownUp || tight ? {} : { icon: 'sign-next' })}
                    kind="quiet"
                    wide
                    style={styles.link}
                    onPress={asked.link.onPress}
                    testID="dialog-link"
                  />
                ) : null}
                {asked.field}
              </ScrollWindow>
            </TypingProvider>
            <View style={[styles.answers, tight && styles.beside]}>
              <Button
                label={yes.label}
                {...(yes.icon && !tight ? { icon: yes.icon } : {})}
                kind={yes.kind ?? 'primary'}
                size={grownUp || tight ? 'normal' : 'big'}
                wide
                style={tight && styles.grow}
                onPress={() => answer(asked, true)}
                testID="dialog-yes"
              />
              {no ? (
                <Button
                  label={no.label}
                  {...(no.icon && !tight ? { icon: no.icon } : {})}
                  kind={no.kind ?? 'quiet'}
                  wide
                  feeling="back"
                  onPress={() => answer(asked, false)}
                  testID="dialog-no"
                />
              ) : null}
            </View>
          </Ink>
        </Animated.View>
      </View>
      <FirstMoments />
    </View>
  );
}

const styles = StyleSheet.create({
  // a link has no face, so its letters may stand where the letters of the text stand
  link: { marginHorizontal: -SPACE.normal },
  veil: { backgroundColor: colours.veil },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACE.large },
  card: {
    flexShrink: 1,
    width: '100%',
    maxWidth: 420,
    backgroundColor: colours.paper,
    borderRadius: ROUND.huge,
    borderWidth: 3,
    borderBottomWidth: 7,
    borderColor: colours.paperEdge,
    boxShadow: SHADOW.float,
    padding: SPACE.large,
    gap: SPACE.normal,
  },
  window: { flexShrink: 1 },
  content: { alignItems: 'center', gap: SPACE.medium },
  // as wide as the card: an address without a gap in it would push the text out on both sides
  words: { alignSelf: 'stretch', gap: SPACE.medium },
  patch: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 3,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  patchLow: { width: 64, height: 64, borderRadius: 32 },
  contentLow: { gap: SPACE.small },
  answers: { gap: SPACE.small },
  // there are three lines of text left above the keyboard of a small phone: they belong to the field
  middleTight: { paddingHorizontal: SPACE.medium },
  cardTight: { padding: SPACE.normal, gap: SPACE.small },
  beside: { flexDirection: 'row-reverse' },
  grow: { flexGrow: 1, flexShrink: 1 },
});
