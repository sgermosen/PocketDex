import { createTranslator } from '@game/i18n';
import { useEffect } from 'react';
import { BackHandler, Keyboard, Linking, Platform } from 'react-native';
import { useStore } from 'zustand';
import { grownUpGate } from '../services/grown-up/gate.ts';
import { services } from '../services/index.ts';
import { realTimers } from '../services/shared/timing.ts';
import { watchForeground, whenInFront } from '../state/foreground.ts';
import { useDevice, useWorld } from '../state/index.ts';
import { dismissGrownUpQuestions, dismissQuestion, useAsking } from '../ui/surfaces/Dialog.tsx';
import { FirstMoments } from '../ui/surfaces/FirstMoments.tsx';
import { awake } from './bright.ts';
import { createDoor } from './door.ts';
import { codeFromLink, startedWith } from './invite.ts';
import { Layer } from './Layer.tsx';
import { askGrownUp, grownUpsInside, moves, nav, navStore } from './nav.ts';
import { isRead } from './reading.ts';
import { front, isShown, leftTheRoom } from './stack.ts';

/** All open screens of one kind. App.tsx puts HUD and tab bar between the two kinds. */
export function Screens({ kind }: { kind: 'full' | 'sheet' }) {
  const stack = useStore(navStore, (state) => state.stack);
  const top = front(stack);
  return stack
    .filter((entry) => entry.sheet === (kind === 'sheet'))
    .map((entry) => <Layer key={entry.key} entry={entry} shown={isShown(stack, entry)} front={entry === top} />);
}

/**
 * A screen that has just come to the front takes no touch for a moment, neither the new one nor the one to which somebody goes back. Except where
 * thumbs are held: one that is quicker than the picture would lie on the shield, and nothing would happen until it is lifted.
 */
export function BetweenScreens() {
  const inFront = useStore(navStore, ({ stack }) => front(stack));
  // a question guards its own first moments, and with its answer the page below comes to the front again
  const asking = useAsking();
  if (asking || !inFront || (nav.define(inFront.id)?.holds && !inFront.tray)) return null;
  return <FirstMoments key={inFront.key} />;
}

/** The back button of Android phones, and the gesture that stands for it. */
export function useSystemBack(): void {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => dismissQuestion() || nav.systemBack());
    return () => listener.remove();
  }, []);
}

/** Whoever goes somewhere else has finished typing. A page under a sheet is still awake and would keep the keyboard. */
export function useEndOfTyping(): void {
  useEffect(
    () =>
      navStore.subscribe(({ stack }, before) => {
        if (front(stack)?.key !== front(before.stack)?.key) Keyboard.dismiss();
      }),
    [],
  );
}

/** Whoever walks does not touch the phone for a long time and is still there. App.tsx tells the touches. */
export function useSignsOfLife(): void {
  useEffect(() => {
    const steps = useWorld.subscribe(({ moving }) => {
      if (moving) awake.touched();
    });
    const back = watchForeground((inFront) => {
      if (inFront) awake.touched();
    });
    return () => {
      steps();
      back();
    };
  }, []);
}

/**
 * Whoever gets the phone back finds no open page of the grown-ups, and no open door either: the last one who leaves locks it. A store that is
 * listened to, and no effect of a page: hidden pages are cleaned up as well.
 */
export function useGrownUpDoor(): void {
  useEffect(() => {
    const door = createDoor({
      now: () => services.clock.now(),
      timers: realTimers,
      inside: grownUpsInside,
      isRead,
      ask() {
        const { askGrownUp: askAgain, locale } = useDevice.getState();
        return askAgain(createTranslator(locale)('shell.door.stillHere'));
      },
      close: () => useDevice.getState().closeParentArea(),
    });
    door.follow(useDevice.getState().parentUntil);
    const stop = useDevice.subscribe((now, before) => {
      if (now.parentUntil === before.parentUntil) return;
      door.follow(now.parentUntil);
      if (now.parentUntil > 0 || !grownUpsInside()) return;
      moves.dropGrownUp();
      // the questions of these pages have nobody left who may answer them: not the one at the door, and not "Remove this phone?"
      grownUpGate.cancel();
      dismissGrownUpQuestions();
    });
    const leaving = navStore.subscribe(({ stack }, before) => {
      if (leftTheRoom(before.stack, stack)) useDevice.getState().closeParentArea();
    });
    return () => {
      leaving();
      stop();
      door.follow(0);
    };
  }, []);
}

/**
 * Invitations into a family. A link can come from anybody, so a grown-up is asked first and the page shows what is about to happen. They are heard
 * during the welcome, too: that is where a new phone stands when somebody holds its camera in front of the code.
 */
export function useInvitations(): void {
  useEffect(() => {
    let on = true;
    const open = async (code: string | null): Promise<void> => {
      if (code && (await askGrownUp()) && on) nav.push('joinFamily', { code });
    };
    void Linking.getInitialURL()
      .then((url) => startedWith(url, services.local, services.clock.now()))
      .then(open);
    // whoever was away for a minute finds the rooms of the grown-ups closed. An invitation that comes in before that would be closed with them
    const listener = Linking.addEventListener(
      'url',
      ({ url }) => void whenInFront().then(() => open(codeFromLink(url))),
    );
    return () => {
      on = false;
      listener.remove();
    };
  }, []);
}
