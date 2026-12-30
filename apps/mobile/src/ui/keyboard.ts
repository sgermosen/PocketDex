/**
 * Whoever types has to see the field and the next step. A page, a sheet and a question make room for the keyboard by themselves,
 * and only the one in which somebody types: nothing may move because a keyboard from somewhere else is just closing.
 */
import type { ComponentRef, RefObject } from 'react';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ScrollView, View } from 'react-native';
import { AppState, Keyboard, Platform } from 'react-native';
import { create } from 'zustand';
import type { KeyboardFrame } from './keyboard-room.ts';
import { coveredBy, scrollNeeded } from './keyboard-room.ts';
import type { Sized } from './surfaces/use-size.ts';
import { useSize } from './surfaces/use-size.ts';
import { useTheme } from './theme/theme.tsx';
import { SPACE } from './theme/tokens.ts';

interface Place {
  keyboard: KeyboardFrame | null;
  floor: number;
  width: number;
}
const usePlace = create<Place>(() => ({ keyboard: null, floor: 0, width: 0 }));
const pointsOf = ({ keyboard, floor, width }: Place): number => coveredBy(keyboard, { floor, width });

/** For a view as large as the app: how far down we draw. */
export function useFloor(): Sized {
  const [{ width, height }, view] = useSize();
  useLayoutEffect(() => {
    if (height) usePlace.setState({ floor: height, width });
  }, [width, height]);
  return view;
}

let listening = false;
function listen(): void {
  if (listening) return;
  listening = true;
  const came = (event: KeyboardEvent): void => {
    // iOS tells how it moves, and what we make smaller moves along with it. Android comes when it is there and says 0
    Keyboard.scheduleLayoutAnimation(event);
    usePlace.setState({ keyboard: event.endCoordinates });
  };
  const went = (event?: KeyboardEvent): void => {
    if (event) Keyboard.scheduleLayoutAnimation(event);
    usePlace.setState({ keyboard: null });
  };
  if (Platform.OS === 'ios') {
    Keyboard.addListener('keyboardWillShow', came);
    Keyboard.addListener('keyboardWillChangeFrame', came);
    Keyboard.addListener('keyboardWillHide', went);
  } else {
    // sent again when suggestions or pictures make it higher
    Keyboard.addListener('keyboardDidShow', came);
    Keyboard.addListener('keyboardDidHide', went);
  }
  // an app that was put away in the middle of a word does not always hear that the keyboard has gone
  AppState.addEventListener('change', (state) => {
    if (state === 'active' && !Keyboard.isVisible()) went();
  });
}

/** Points at the lower edge of the screen that the keyboard hides right now, the safe edge included. 0 = there is none. */
export function useKeyboard(): number {
  useEffect(listen, []);
  return usePlace(pointsOf);
}

/** For tests in the browser, where no keyboard ever opens. */
export function pretendKeyboard(height: number): void {
  const { floor, width } = usePlace.getState();
  usePlace.setState({ keyboard: height > 0 ? { screenY: floor - height, width, height } : null });
}

type Box = ComponentRef<typeof View>;
/** What a frame is for the fields that lie in it. */
export interface Typing {
  /** Somebody types in this field now: the frame makes room and keeps the whole field in view. */
  here: (field: Box) => void;
  over: (field: Box) => void;
}
const TypingContext = createContext<Typing | null>(null);
export const TypingProvider = TypingContext.Provider;
export const useTyping = (): Typing | null => useContext(TypingContext);

/** For page, sheet and question: the points to keep free at the lower edge, 0 while nobody types in this one. */
export function useRoomToType(): { covered: number; typing: Typing } {
  const around = useTyping();
  const points = useKeyboard();
  const [mine, setMine] = useState(false);
  const field = useRef<Box | null>(null);
  const typing = useMemo(
    (): Typing => ({
      here(box) {
        field.current = box;
        setMine(true);
        around?.here(box);
      },
      over(box) {
        if (field.current === box) field.current = null;
        // the room stays until the keyboard has gone: the next field is often only a touch away
        if (pointsOf(usePlace.getState()) === 0) setMine(false);
        around?.over(box);
      },
    }),
    [around],
  );
  // the back button of Android closes the keyboard and leaves the field awake: the next touch brings it back
  useEffect(() => {
    if (points === 0 && !field.current) setMine(false);
  }, [points]);
  // a screen that falls asleep does not hear when the keyboard goes
  useEffect(() => () => setMine(false), []);
  return { covered: mine ? points : 0, typing };
}

/** Scrolls the page or sheet around it just so far that this can be seen: what somebody has opened the page for. Ask when it has its place. */
export function useIntoView(): (box: Box | null) => void {
  const around = useTyping();
  return useCallback(
    (box) => {
      if (!box) return;
      around?.here(box);
      around?.over(box);
    },
    [around],
  );
}

/** Between the field and the edges of what can be seen: as wide as the soft edge of a long text. */
const AIR = SPACE.large;
export interface InView {
  typing: Typing;
  /** A view of exactly the size of the ScrollView. */
  frame: RefObject<Box | null>;
  list: RefObject<ComponentRef<typeof ScrollView> | null>;
  /** The window or what lies in it has another size now: the field shall still be seen. */
  keep: () => void;
  /** Somebody types in a field of this frame now. */
  isTyping: () => boolean;
  /** The field needs every line of the window: nothing may lie over its edges. */
  crowded: boolean;
}
/** For what scrolls in a frame. hidden = points at the top that belong to the clock of the phone or to the HUD. */
export function useFieldInView(hidden: number): InView {
  const { calm } = useTheme();
  const around = useTyping();
  const field = useRef<Box | null>(null);
  const frame = useRef<Box | null>(null);
  const list = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const [crowded, setCrowded] = useState(false);
  const keep = useCallback((): void => {
    // all at the same moment: the page may still be on its way to the last field
    const own = field.current?.getBoundingClientRect();
    const window = frame.current?.getBoundingClientRect();
    const paper = list.current?.getInnerViewRef()?.getBoundingClientRect();
    if (!own || !window || !paper) return;
    setCrowded(own.height + 2 * AIR > window.height - hidden);
    const way = scrollNeeded(own, { top: window.top + hidden, bottom: window.bottom }, AIR);
    // a browser breaks the movement off with the next letter
    const animated = !calm && Platform.OS !== 'web';
    if (way !== 0) list.current?.scrollTo({ y: Math.max(0, window.top - paper.top + way), animated });
  }, [hidden, calm]);
  const latest = useRef(keep);
  latest.current = keep;
  const typing = useMemo(
    (): Typing => ({
      here(box) {
        field.current = box;
        around?.here(box);
        latest.current();
      },
      over(box) {
        if (field.current === box) field.current = null;
        setCrowded(false);
        around?.over(box);
      },
    }),
    [around],
  );
  const isTyping = useCallback(() => field.current !== null, []);
  return { typing, frame, list, keep, isTyping, crowded };
}
