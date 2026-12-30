import type { ComponentRef } from 'react';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import type { Course } from '../course.ts';
import { follow, quickWay, setOut, speedNow } from '../course.ts';
import { feel } from '../feel.ts';
import { Portrait } from '../game/Portrait.tsx';
import { Icon } from '../icons/Icon.tsx';
import { useKeyboard } from '../keyboard.ts';
import { sizeOf, useAskForSizes } from '../surfaces/use-size.ts';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { Ink, useTheme } from '../theme/theme.tsx';
import { SHADOW, SPACE, seam, TOUCH } from '../theme/tokens.ts';
import { readFor } from './reading.ts';
import type { NotePlace, NoteShape, WaitingToast } from './toasts.ts';
import {
  dropToast,
  noteLine,
  noteNow,
  noteShape,
  noteSpot,
  sendAway,
  stayFor,
  useGreatMoments,
  useNoteLines,
  useToasts,
} from './toasts.ts';

interface ToastsProps {
  /** Space that the HUD needs, for screens that do not say where their own top ends. */
  top?: number;
  /** A sheet lies in front: it begins further down, and there it has its title and its way back. */
  sheet?: boolean;
  /** The HUD is there. */
  hud?: boolean;
  /** A question lies over everything. */
  asking?: boolean;
  /** The screen in front tells everything by itself: news wait, answers to a touch come. */
  quiet?: boolean;
}

/** From above the edge of the screen. */
const FROM_OUTSIDE = -90;
/** Below something that can be touched: a small step up into its place, and never a flight over a button. */
const FROM_BELOW = 14;

/** The buttons at one edge of the screen, and a little air. */
const EDGE = SPACE.normal + TOUCH + SPACE.small;

/** Where large letters would push a note down onto a button: still larger than the letters of everybody else. */
const TIGHT = 1.2;

/** Mounted once by App.tsx. */
export function Toasts({ top = 0, sheet = false, hud = false, asking = false, quiet = false }: ToastsProps) {
  const insets = useSafeAreaInsets();
  const waiting = useToasts((state) => state.waiting);
  const great = useGreatMoments((moments) => Object.keys(moments).length > 0);
  const now = useToasts((state) => noteNow(state.waiting, state.seen, { asking, quiet: quiet || great }));
  const own = useNoteLines((lines) => noteLine(lines, top));
  const stage = useNoteLines((lines) => Object.keys(lines).length > 0);
  const { leftHanded } = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const typing = useKeyboard() > 0;
  const free = height - insets.top - insets.bottom;
  const place: NotePlace = { sheet, hud, stage, typing, leftHanded, width, height: free, letters: fontScale };
  const line = noteSpot(place) === 'below' ? own : 0;
  return (
    <View style={[styles.place, { top: insets.top + line + SPACE.small }]} pointerEvents="box-none">
      {now ? (
        <Note
          key={`${now.id} ${width} ${fontScale}`}
          note={now}
          others={waiting.length}
          rests={asking}
          place={place}
          way={line > 0 ? FROM_BELOW : FROM_OUTSIDE}
        />
      ) : null}
    </View>
  );
}

interface NoteProps {
  note: WaitingToast;
  others: number;
  /** Nobody can read it now: its time stands still. */
  rests: boolean;
  place: NotePlace;
  /** Where it comes from and goes to, in points from its place. */
  way: number;
}
function Note({ note, others, rests, place, way }: NoteProps) {
  const { calm, realm } = useTheme();
  const tint = note.colour ?? realm.accent;
  const here = useSharedValue(0);
  const pulled = useSharedValue(0);
  /** A finger pulls at it. Its time begins again when that one lets go: whoever pulls a note down wants to read it. */
  const [held, setHeld] = useState(false);
  /** In a browser the end of a pull is a touch as well, and comes right after it. */
  const wasPulled = useRef(false);
  const hold = (on: boolean): void => {
    setHeld(on);
    if (on) wasPulled.current = true;
    else if (wasPulled.current) setTimeout(() => (wasPulled.current = false), 100);
  };
  /** How much time there was to read these words. */
  const read = useRef({ text: note.text, ms: 0 });
  const [measured, setMeasured] = useState<{ text: string } & Partial<Record<NoteShape, number>>>({ text: note.text });
  const shape = noteShape(place, measured.text === note.text ? measured : {});
  const paper = useRef<ComponentRef<typeof View>>(null);
  const measure = (): void => {
    const { height } = sizeOf(paper.current);
    if (!height) return;
    setMeasured((old) => {
      if (old.text === note.text && old[shape] === height) return old;
      return { ...(old.text === note.text ? old : {}), text: note.text, [shape]: height };
    });
  };
  useAskForSizes(measure);
  const small = shape !== 'free';
  const aside = shape === 'toLeft' || shape === 'toRight' ? shape : null;

  const most = shape === 'least' ? 1 : shape === 'tight' || (aside && !place.sheet) ? TIGHT : null;

  const { id, text, over = false } = note;
  const leave = (): void => void sendAway(id);

  useEffect(() => {
    useToasts.setState({ seen: id });
    return () => useToasts.setState(({ seen }) => ({ seen: seen === id ? null : seen }));
  }, [id]);
  useEffect(() => {
    here.value = glide(1, calm, 'pop');
  }, [calm, here]);
  useEffect(() => {
    // one picture later: a great moment that begins right now sends the note back before anybody has seen it
    const next = requestAnimationFrame(() => AccessibilityInfo.announceForAccessibility(text));
    return () => cancelAnimationFrame(next);
  }, [text]);
  useEffect(() => {
    if (!over) return;
    const gone = (): void => dropToast(id);
    here.value = withTiming(0, { duration: 190 }, () => {
      'worklet';
      scheduleOnRN(gone);
    });
    // another screen may come before it has arrived outside
    return gone;
  }, [over, here, id]);
  useEffect(() => {
    if (rests || held || read.current.text !== text) read.current = { text, ms: 0 };
    if (rests || held) return;
    const stop = readFor(stayFor(text, others), read.current.ms, () => sendAway(id));
    return () => {
      read.current.ms = stop();
    };
  }, [rests, held, text, others, id]);

  /** Where the finger has touched the note, and which way it goes: -1 = up. */
  const from = useSharedValue(0);
  const course = useSharedValue<Course>(setOut(0));
  const moved = useSharedValue(0);
  const swipe = usePanGesture({
    activeOffsetY: [-6, 6],
    runOnJS: false,
    onBegin: (event) => {
      'worklet';
      from.value = event.absoluteY;
    },
    onActivate: (event) => {
      'worklet';
      course.value = setOut(event.absoluteY - from.value);
      moved.value = performance.now();
      scheduleOnRN(hold, true);
    },
    onUpdate: (event) => {
      'worklet';
      course.value = follow(course.value, event.translationY);
      moved.value = performance.now();
      pulled.value = event.translationY < 0 ? event.translationY : event.translationY * 0.15;
    },
    onDeactivate: (event) => {
      'worklet';
      const far = event.translationY < -18;
      // the same as for a sheet: whoever comes back quickly wants to read it, and a finger that was taken away has not let go
      const way = quickWay(course.value, speedNow(event.velocityY, moved.value), 400) || (far ? -1 : 1);
      if (way === -1 && !event.canceled) scheduleOnRN(leave);
      else pulled.value = glide(0, calm, 'pop');
    },
    onFinalize: () => {
      'worklet';
      scheduleOnRN(hold, false);
    },
  });
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(here.value, [0, 0.4], [0, 1], 'clamp'),
    transform: [{ translateY: (1 - here.value) * way + pulled.value }, { rotate: `${(1 - here.value) * -3}deg` }],
  }));

  return (
    <GestureDetector gesture={swipe}>
      <Animated.View
        style={[
          styles.note,
          aside && [styles[aside], { maxWidth: place.width - EDGE - SPACE.medium }],
          { borderColor: mix(tint, colours.paper, 0.35) },
          style,
        ]}
        // on its way out it lies in nobody's way
        pointerEvents={over ? 'none' : 'auto'}
        ref={paper}
        onLayout={measure}
      >
        <View style={seam(mix(tint, colours.paper, 0.5), 5, 24)} />
        <Pressable
          style={[styles.press, small && styles.closer, (shape === 'tight' || shape === 'least') && styles.flat]}
          accessibilityRole="button"
          accessibilityLabel={note.text}
          testID="toast"
          onPress={() => {
            if (wasPulled.current || !sendAway(id)) return;
            feel.tap();
            note.onPress?.();
          }}
        >
          <View style={[styles.patch, { backgroundColor: mix(tint, colours.paperLight, 0.7) }]}>
            {note.species ? (
              <Portrait species={note.species} size={44} bare />
            ) : (
              <Icon name={note.icon ?? 'spark'} size={36} />
            )}
          </View>
          <Ink value={colours.ink}>
            <Words
              kind={small ? 'label' : 'strong'}
              lines={6}
              {...(most ? { maxFontSizeMultiplier: most } : {})}
              style={styles.text}
            >
              {note.text}
            </Words>
          </Ink>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: SPACE.medium, right: SPACE.medium, alignItems: 'center' },
  note: {
    maxWidth: 440,
    borderRadius: 24,
    borderWidth: 2.5,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.float,
  },
  toRight: { marginLeft: EDGE - SPACE.medium },
  toLeft: { marginRight: EDGE - SPACE.medium },
  press: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    minHeight: 60,
    paddingVertical: 8,
    paddingLeft: 9,
    paddingRight: SPACE.large,
  },
  flat: { paddingVertical: 4 },
  closer: { gap: SPACE.small, paddingRight: SPACE.normal },
  patch: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  // a long word in large letters: the letters give way, not the edge of the screen
  text: { flexShrink: 1, minWidth: 0 },
});
