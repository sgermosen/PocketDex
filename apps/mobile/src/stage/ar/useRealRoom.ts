/** The one door into the real room. Screens say who should be seen there; everything that has to be asked first happens in here. */
import { sunIsCovered } from '@game/core';
import { createTranslator } from '@game/i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { ArMode } from '../../contracts/stage.ts';
import { askOnce, openOutside, useInFront } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { watchForeground } from '../../state/foreground.ts';
import { useDevice, useGame, useWorld } from '../../state/index.ts';
import { ask, readerIsOn, say, tell, toast, toSay } from '../../ui/index.ts';
import { useStageMissing } from '../hooks.ts';
import type { EntranceTools } from './entrance.ts';
import { createEntrance } from './entrance.ts';
import type { ClosedBy, RoomHint } from './room.ts';
import { room, roomStore } from './room.ts';

/** Google's notice was read on this phone. */
const GOOGLE_KNOWN = 'ar.google';
const LOOK_AT_THE_SUN_MS = 5_000;
const GOOGLE_PRIVACY = 'https://policies.google.com/privacy';
/** The next grown-up reads it again: something went wrong with Google's service. */
export const forgetGoogle = (): Promise<void> => services.local.remove(GOOGLE_KNOWN);

const words = () => createTranslator(useDevice.getState().locale);

/** Says in one line why the room is closed, or why it does not open. A finger that closes it needs no line. */
export function noteWhy(why: ClosedBy | 'stand'): void {
  if (why === 'left') return;
  const t = words();
  const key = 'ar';
  if (why === 'eclipse') toast({ key, text: t('common.error.eclipse'), icon: 'eclipse-glasses' });
  else if (why === 'fast') toast({ key, text: t('ar.fast'), icon: 'stand-still' });
  else if (why === 'broken') toast({ key, text: toSay(t('ar.broken.title'), t('ar.broken.words')), icon: 'room' });
  else toast({ key, text: t('ar.stand'), icon: 'stand-still' });
}

/** The safety sentences are for the youngest too, and they cannot read. The dialog itself speaks only when the family has asked for it. */
async function safety(): Promise<boolean> {
  const t = words();
  const { locale, settings } = useDevice.getState();
  const [title, text] = [t('ar.safety.title'), t('ar.safety.words')];
  const little = useGame.getState().player.profile.ageBand === 'little';
  const stop =
    little && !settings.readAloud && !readerIsOn() ? say({ text: toSay(title, text), language: locale }) : null;
  const clear = await ask({
    title,
    text,
    icon: 'look-up',
    yes: { label: t('ar.safety.ready'), icon: 'sign-check' },
    no: true,
  });
  stop?.();
  return clear;
}

const sunIsCoveredNow = (): boolean => sunIsCovered(services.clock.now());

const entrance = createEntrance({
  sunIsCovered: sunIsCoveredNow,
  feet: () => useWorld.getState(),
  note: noteWhy,
  // looked up at call time: tests put other services there
  camera: { status: () => services.camera.status(), request: () => services.camera.request() },
  explainCamera() {
    const t = words();
    return tell({
      title: t('ar.camera.title'),
      text: t('ar.camera.words'),
      icon: 'camera',
      yes: { label: t('common.button.continue'), icon: 'sign-next' },
    });
  },
  offerSettings() {
    const t = words();
    return ask({
      title: t('ar.camera.offTitle'),
      text: t('ar.camera.offWords'),
      icon: 'camera',
      yes: { label: t('common.button.settings'), icon: 'settings' },
      no: true,
    });
  },
  openSettings: () => services.device.openSettings(),
  askGrownUp: askOnce,
  get google(): EntranceTools['google'] {
    if (services.device.platform !== 'android') return null;
    return {
      known: async () => (await services.local.get<boolean>(GOOGLE_KNOWN)) === true,
      explain() {
        const t = words();
        return ask({
          title: t('ar.google.title'),
          text: `${t('ar.google.words')}\n\n${t('ar.google.install')}`,
          grownUp: true,
          link: { label: t('ar.google.link'), onPress: () => void openOutside(GOOGLE_PRIVACY) },
          yes: { label: t('common.button.continue') },
          no: true,
        });
      },
      remember: () => services.local.set(GOOGLE_KNOWN, true),
    };
  },
  safety,
});

/** Can this phone show friends in the real room at all? false until it has answered, and wherever the 3D picture is missing. */
export function useRoomSupport(): boolean {
  const missing = useStageMissing();
  const [full, setFull] = useState(false);
  useEffect(() => {
    let wanted = true;
    services.device
      .arSupport()
      .then((support) => wanted && setFull(support === 'full'))
      .catch(() => undefined);
    return () => {
      wanted = false;
    };
  }, []);
  return full && !missing;
}

export interface RealRoom {
  /** Show the button that leads there. A phone that cannot do it never hears about it. */
  can: boolean;
  open: boolean;
  /** Everybody has found a place in it. Until then the phone still looks for a floor. */
  there: boolean;
  /** What Wick says now. <RoomSigns> shows it. */
  hint: RoomHint | null;
  /** Belongs behind a touch, always. Asks everything that has to be asked; false = it stays with the picture. */
  enter(): Promise<boolean>;
  leave(): void;
}

/**
 * Shows an ArMode in the real room instead of the picture. The scene of useStage stays: whoever closes the camera sees the same state again.
 * It closes by itself when the screen goes, another page lies above, `mode` is null, the app goes to the background, or somebody walks.
 */
export function useRealRoom(mode: ArMode | null): RealRoom {
  const support = useRoomSupport();
  const inFront = useInFront();
  const allowed = useDevice((device) => device.settings.arEncounters);
  // the switch is about walks. A photo at home is always the wish of somebody
  const can = support && mode !== null && (mode.mode !== 'encounter' || allowed);
  const [mine, setMine] = useState(false);
  const closed = useStore(roomStore, (view) => view.state === 'closed');
  const open = mine && !closed;
  const hint = useStore(roomStore, (view) => view.hint);
  const found = useStore(roomStore, (view) => view.spot !== null);

  const latest = useRef({ mode, may: can && inFront, alive: true });
  latest.current = { mode, may: can && inFront, alive: latest.current.alive };
  const asking = useRef<Promise<boolean> | null>(null);

  const enter = useCallback((): Promise<boolean> => {
    // small fingers touch twice
    asking.current ??= (async () => {
      if (!latest.current.may) return false;
      try {
        if (!(await entrance.enter())) return false;
      } catch {
        // a phone that does not answer is a phone that cannot do it now
        noteWhy('broken');
        return false;
      }
      const { mode: now, may, alive } = latest.current;
      if (!may || !alive || !now) return false;
      setMine(true);
      room.open(now);
      return true;
    })().finally(() => {
      asking.current = null;
    });
    return asking.current;
  }, []);
  const leave = useCallback((): void => room.close(), []);

  // only a real change may reach the room: screens write their mode as an object literal
  const text = mode && JSON.stringify(mode);
  const goesOn = can && inFront;
  useEffect(() => {
    if (!open) return;
    if (!text || !goesOn) room.close();
    else room.change(JSON.parse(text) as ArMode);
  }, [open, text, goesOn]);
  useEffect(() => {
    if (!open) return;
    const unwatch = watchForeground((there) => {
      if (there) return;
      // Google's own question lies above the app like another app, and nobody tells us that it was answered with no. A camera that has never
      // looked is all we know, so the next time a grown-up is there again
      if (!roomStore.getState().awake) void forgetGoogle();
      room.close();
    });
    return () => {
      unwatch();
      // the screen goes, or the room has been closed already
      room.close();
    };
  }, [open]);
  // it begins at a minute that nobody in the room is thinking of
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => {
      if (sunIsCoveredNow()) room.close('eclipse');
    }, LOOK_AT_THE_SUN_MS);
    return () => clearInterval(timer);
  }, [open]);
  useEffect(() => {
    latest.current.alive = true;
    return () => {
      latest.current.alive = false;
    };
  }, []);

  // somebody else, or the room itself, has closed it
  const closedBy = useStore(roomStore, (view) => view.closedBy);
  useEffect(() => {
    if (!mine || !closed) return;
    setMine(false);
    if (closedBy) noteWhy(closedBy);
  }, [mine, closed, closedBy]);

  return { can, open, there: open && found, hint: open ? hint : null, enter, leave };
}
