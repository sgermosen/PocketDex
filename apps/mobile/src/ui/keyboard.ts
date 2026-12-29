/**
 * Whoever types has to see the field and the next step. A page, a sheet and a question make room for the keyboard by themselves,
 * and only the one in which somebody types: nothing may move because a keyboard from somewhere else is just closing.
 */
import type { ComponentRef, RefObject } from 'react';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { KeyboardEvent, LayoutChangeEvent, ScrollView, View } from 'react-native';
import { AppState, Keyboard, Platform } from 'react-native';
import { create } from 'zustand';
import type { KeyboardFrame } from './keyboard-room.ts';
import { coveredBy, scrollNeeded } from './keyboard-room.ts';
import { useTheme } from './theme/theme.tsx';
import { SPACE } from './theme/tokens.ts';

interface Place {
  keyboard: KeyboardFrame | null;
  floor: number;
  width: number;
}
const usePlace = create<Place>(() => ({ keyboard: null, floor: 0, width: 0 }));

/** onLayout of the root of the app: how far down we draw. */
export const measureFloor = ({ nativeEvent: { layout } }: LayoutChangeEvent): void =>
  usePlace.setState({ floor: layout.height, width: layout.width });

let listening = false;
function listen(): void {
  if (listening) return;
  listening = true;
  const came = ({ endCoordinates }: KeyboardEvent): void => usePlace.setState({ keyboard: endCoordinates });
  const went = (): void => usePlace.setState({ keyboard: null });
  Keyboard.addListener('keyboardDidShow', came);
  Keyboard.addListener('keyboardDidHide', went);
  if (Platform.OS === 'ios') {
    // iOS says it before the keyboard moves, so we are there at the same time
    Keyboard.addListener('keyboardWillShow', came);
    Keyboard.addListener('keyboardWillChangeFrame', came);
    Keyboard.addListener('keyboardWillHide', went);
  }
  // an app that was put away in the middle of a word does not always hear that the keyboard has gone
  AppState.addEventListener('change', (state) => {
    if (state === 'active' && !Keyboard.isVisible()) went();
  });
}

/** Points at the lower edge of the screen that the keyboard hides right now, safe edge included. 0 = there is none. */
export function useKeyboard(): number {
  useEffect(listen, []);
  return usePlace(({ keyboard, floor, width }) => coveredBy(keyboard, { floor, width }));
}

/** For tests in the browser, where no keyboard ever opens. */
export function pretendKeyboard(height: number): void {
  const { floor, width } = usePlace.getState();
  usePlace.setState({ keyboard: height > 0 ? { screenY: floor - height, width, height } : null });
}

type Field = ComponentRef<typeof View>;
export interface Typing {
  /** Somebody types here: from now on the frame makes room. */
  started: () => void;
  /** Scrolls until the whole field can be seen. */
  reveal: (field: Field) => void;
}
const TypingContext = createContext<Typing | null>(null);
export const TypingProvider = TypingContext.Provider;
export const useTyping = (): Typing | null => useContext(TypingContext);

/** For frames. covered = points to keep free at the lower edge, 0 while nobody types in this one. */
export function useKeyboardRoom(): { covered: number; started: () => void } {
  const around = useTyping();
  const points = useKeyboard();
  const [mine, setMine] = useState(false);
  useEffect(() => {
    if (points === 0) setMine(false);
  }, [points]);
  const started = useCallback(() => {
    setMine(true);
    around?.started();
  }, [around]);
  return { covered: mine ? points : 0, started };
}

/** Between the field and the edges of what can be seen. */
const AIR = 12;
interface ScrollPlace {
  /** A view of exactly the size of the ScrollView. */
  window: RefObject<Field | null>;
  list: RefObject<ComponentRef<typeof ScrollView> | null>;
  /** How far it is scrolled now. */
  at: () => number;
  /** Points at the top of the window that belong to the clock of the phone or the HUD. */
  hidden?: number;
}
/** For frames that scroll. */
export function useReveal({ window, list, at, hidden = 0 }: ScrollPlace): (field: Field) => void {
  const { calm } = useTheme();
  return useCallback(
    (field) =>
      window.current?.measureInWindow((_x, top, _width, height) =>
        field.measureInWindow((_left, y, _wide, own) => {
          const free = { top: top + hidden + AIR, bottom: top + height - AIR };
          const points = scrollNeeded({ top: y, height: own }, free);
          if (points !== 0) list.current?.scrollTo({ y: Math.max(0, at() + points), animated: !calm });
        }),
      ),
    [window, list, at, hidden, calm],
  );
}
