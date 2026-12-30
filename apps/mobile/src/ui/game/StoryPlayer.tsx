import type { StoryBeat } from '@game/core';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { uiServices } from '../bridge.ts';
import { IconButton } from '../controls/IconButton.tsx';
import { feel } from '../feel.ts';
import { CAST_COLOURS } from '../icons/cast.ts';
import { useReader } from '../reader.ts';
import { FirstMoments } from '../surfaces/FirstMoments.tsx';
import { useRoom } from '../surfaces/room.ts';
import { useSize } from '../surfaces/use-size.ts';
import { tellListener } from '../text/live.ts';
import { useText } from '../text/useText.ts';
import { Words } from '../text/Words.tsx';
import { colours } from '../theme/colours.ts';
import { useTheme } from '../theme/theme.tsx';
import { SPACE, TOUCH } from '../theme/tokens.ts';
import { hush, say } from '../voice.ts';
import { CharacterPortrait, isCast, MISTY, sideOf } from './CharacterPortrait.tsx';
import type { PortraitSpecies } from './Portrait.tsx';
import type { ReadOnHandle } from './ReadOn.tsx';
import { ReadOn } from './ReadOn.tsx';
import { lettersIn, revealed } from './reveal.ts';
import { SpeechBubble } from './SpeechBubble.tsx';

export interface StoryPlayerProps {
  beats: readonly StoryBeat[];
  /** Finds a Brumigo that speaks, for its name and picture: (id) => content.speciesById.get(id). */
  speciesOf?: (id: string) => PortraitSpecies | undefined;
  /** The Brumigo that is still in the Mist while this story is told: it has no colours, and "Somebody in the Mist" instead of its name. */
  misted?: string | undefined;
  /** After the last bubble. */
  onDone: () => void;
  /** Shows a way to leave early, for stories that were already read. */
  onSkip?: () => void;
  /** A new bubble is open, for example to move the camera. */
  onBeat?: (index: number) => void;
  /** How much the speaker and the bubble cover at the lower edge, for the picture behind them. A longer text needs more. */
  onHeight?: (points: number) => void;
}

/** Milliseconds between two looks at how far the words are. */
const STEP_MS = 45;
/** On a short phone the speaker leaves more room for the picture behind it. */
const FACE = { usual: 116, short: 88 };
const SHORT_PHONE = 620;

/** People of the story talk in big bubbles. Touch anywhere: first the whole text, then what is left of it, then the next bubble. */
export function StoryPlayer({ beats, speciesOf, misted, onDone, onSkip, onBeat, onHeight }: StoryPlayerProps) {
  const t = useText();
  const { calm, readAloud, language } = useTheme();
  const { height } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [letters, setLetters] = useState(0);
  /** How often a touch has shown the next part of a very long text. */
  const [parts, setParts] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  /** Points of the whole place, and the most that a speaker and its bubble have needed of it, with the edge around both. */
  const [{ height: whole }, scene] = useSize();
  const [{ height: needs }, bubble] = useSize();
  const [taken, setTaken] = useState(0);
  useLayoutEffect(() => {
    if (!needs) return;
    onHeight?.(needs);
    setTaken((old) => Math.max(old, needs));
  }, [needs, onHeight]);
  /** No button fits above the faces. */
  const full = whole > 0 && whole - taken + SPACE.normal < TOUCH + SPACE.small;
  const beat = beats[Math.min(index, beats.length - 1)];
  const text = beat?.text ?? '';
  /** Whoever listens has heard all of it already: the first double tap must not go into letters that nobody sees. */
  const listens = useReader();
  const shown = calm || listens ? text.length : revealed(text, letters);
  const complete = shown >= text.length;
  const speaker = beat?.speaker ?? 'narrator';
  const cast = isCast(speaker) ? speaker : null;
  const species = cast ? undefined : speciesOf?.(speaker);
  const inMist = speaker === misted;
  const name = cast ? t(`common.cast.${cast}`) : inMist ? t('shell.story.misted') : (species?.name ?? '');
  /** For whoever listens to a screen reader. */
  const line = `${name}. ${text}`;

  const words = useRef<ReadOnHandle>(null);

  const stop = useRef<(() => void) | null>(null);
  const read = useCallback(() => {
    const over = (): void => setSpeaking(false);
    setSpeaking(true);
    stop.current = say({ text, who: speaker, language, onDone: over, onStopped: over });
  }, [text, speaker, language]);

  const { stands } = useRoom();
  // a new bubble starts the voice; a changed setting does not start it again
  const latest = useRef({ onBeat, read, readAloud, line, stands });
  latest.current = { onBeat, read, readAloud, line, stands };
  useEffect(() => {
    setLetters(0);
    latest.current.onBeat?.(index);
    if (latest.current.readAloud) latest.current.read();
    // a finger that finds its way by listening stays on the arrow and hears the next one. No live region here: the words come letter by
    // letter, and Android would begin the sentence again with every one of them. The first bubble belongs to a screen that is read anyway
    else if (index > 0 || latest.current.stands?.()) tellListener(latest.current.line, 'assertive');
  }, [index]);
  useEffect(
    () => () => {
      stop.current?.();
      setSpeaking(false);
    },
    [],
  );
  useEffect(() => {
    if (complete) return;
    let step = 0;
    let before = performance.now();
    const timer = setInterval(() => {
      step++;
      const now = performance.now();
      const more = lettersIn(now - before);
      before = now;
      setLetters((n) => n + more);
      // Wick crackles while it talks, except when the real voice is speaking
      if (!speaking && step % 5 === 1 && (speaker === 'wick' || speaker === 'rushling'))
        uiServices()?.audio.play('wick-talks', { rate: speaker === 'wick' ? 1 : 1.35, volume: 0.6 });
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [complete, speaking, speaker]);

  if (!beat) return null;
  const tint = cast ? CAST_COLOURS[cast] : inMist ? MISTY : (species?.tint[0] ?? colours.wood);
  const side = sideOf(speaker);

  const forward = (): void => {
    if (!complete) {
      setLetters(text.length);
      return;
    }
    feel.page();
    if (words.current?.readOn()) {
      setParts((n) => n + 1);
      return;
    }
    hush();
    setSpeaking(false);
    if (index + 1 >= beats.length) return onDone();
    setIndex(index + 1);
    setLetters(0);
  };
  const leave = (): void => {
    // the screen is still there for a moment, but nobody wants to hear the rest of the sentence
    hush();
    onSkip?.();
  };

  return (
    <View {...scene} style={styles.scene} testID="story">
      {/* the whole picture turns the page; the arrow is the button for screen readers */}
      <Pressable style={StyleSheet.absoluteFill} onPress={forward} accessible={false} focusable={false} aria-hidden />
      <View {...bubble} style={styles.box} pointerEvents="box-none">
        <Animated.View
          key={`who-${speaker}`}
          entering={calm ? FadeIn : ZoomIn.springify().damping(15).stiffness(260)}
          style={[styles.speaker, { alignSelf: side === 'left' ? 'flex-start' : 'flex-end' }]}
          // small children touch the face, and the picture behind it turns the page
          pointerEvents="none"
        >
          <CharacterPortrait
            speaker={speaker}
            species={species}
            face={beat.face}
            misted={inMist}
            speaking={!complete || speaking}
            size={height < SHORT_PHONE ? FACE.short : FACE.usual}
            label={name}
          />
        </Animated.View>
        <Pressable style={styles.shrinks} onPress={forward} accessible={false}>
          <SpeechBubble name={name} tint={tint} side={side} style={styles.shrinks}>
            <ReadOn key={index} ref={words}>
              <Words kind="story" style={styles.text} accessibilityLabel={line} testID="story-words">
                {text.slice(0, shown)}
                <Words kind="story" color="transparent">
                  {text.slice(shown)}
                </Words>
              </Words>
            </ReadOn>
            <View style={styles.foot}>
              <IconButton
                icon="sign-sound"
                label={t('shell.story.readAloud')}
                onPress={read}
                feeling={null}
                testID="story-read"
              />
              {beats.length > 1 ? (
                <View style={styles.dots} aria-hidden>
                  {beats.map((one, i) => (
                    <View
                      key={`${i} ${one.text}`}
                      style={[styles.dot, { backgroundColor: i <= index ? tint : colours.paperEdge }]}
                    />
                  ))}
                </View>
              ) : null}
              <Onward ready={complete} last={index + 1 >= beats.length} onPress={forward} />
            </View>
          </SpeechBubble>
        </Pressable>
      </View>
      {/* never where a face can be: small children touch the faces, and whoever speaks next may stand on the other side */}
      {onSkip ? (
        <IconButton
          icon="sign-skip"
          label={t('common.button.skip')}
          onPress={leave}
          style={[styles.skip, full ? styles.between : styles.corner]}
          testID="story-skip"
        />
      ) : null}
      {/* children touch twice: the second touch must not take away what the first one has just shown */}
      <FirstMoments key={`${index} ${parts} ${complete}`} />
    </View>
  );
}

/** The arrow. Rocks softly when it is the reader's turn. */
function Onward({ ready, last, onPress }: { ready: boolean; last: boolean; onPress: () => void }) {
  const { calm } = useTheme();
  const t = useText();
  const sway = useSharedValue(0);
  useEffect(() => {
    sway.value =
      ready && !calm
        ? withRepeat(withSequence(withTiming(1, { duration: 520 }), withTiming(0, { duration: 520 })), -1)
        : withTiming(0);
  }, [ready, calm, sway]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: sway.value * 5 }] }));
  return (
    <Animated.View style={move}>
      <IconButton
        icon={last ? 'sign-check' : 'sign-right'}
        label={t(last ? 'common.button.done' : 'common.button.next')}
        colour={colours.honey}
        feeling={null}
        onPress={onPress}
        testID="story-next"
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1, justifyContent: 'flex-end' },
  box: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '100%',
    alignSelf: 'center',
    padding: SPACE.normal,
    paddingBottom: SPACE.large,
  },
  speaker: { marginHorizontal: 6, marginBottom: 14, zIndex: 1 },
  shrinks: { flexShrink: 1 },
  text: { minHeight: 84 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: SPACE.small },
  dots: { flexDirection: 'row', gap: 7 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  skip: { position: 'absolute' },
  corner: { top: 0, right: SPACE.normal },
  between: { top: SPACE.small, alignSelf: 'center' },
});
