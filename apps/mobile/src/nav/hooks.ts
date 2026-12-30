import type { MusicId } from '@game/sound-factory/ids';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { ScreenId } from '../contracts/nav.ts';
import { awake } from './bright.ts';
import type { LeaveGuard } from './create.ts';
import { HOME, hasArrived, hidesStage } from './create.ts';
import { secret } from './hide.ts';
import { jukebox } from './music.ts';
import { nav, navStore } from './nav.ts';
import { readFrom } from './reading.ts';
import { floor, front } from './stack.ts';

/** The screen around a component. */
export const ScreenContext = createContext<{ key: number; front: boolean }>({ key: 0, front: true });

/** Which screen is on top. For components of the shell; a screen knows its own name. */
export const useCurrentScreen = (): ScreenId => useStore(navStore, ({ stack }) => front(stack)?.id ?? HOME);
export const useStageHidden = (): boolean => useStore(navStore, hidesStage);

/** false while another screen or a sheet lies above this one. Screens that are not seen at all sleep by themselves. */
export const useInFront = (): boolean => useContext(ScreenContext).front;

/** true as soon as another full screen takes the place of this one. A sheet above it does not count: whoever closes that one has never been away. */
export function useLeft(): boolean {
  const { key } = useContext(ScreenContext);
  return useStore(navStore, ({ stack }) => floor(stack)?.key !== key);
}

/** true = the screen has come in and stands still. A place in the window can only be measured now: a moment ago it was still on its way. */
export function useArrived(): boolean {
  const { key } = useContext(ScreenContext);
  return useStore(navStore, (state) => hasArrived(state, key));
}

/**
 * Asks before the screen is left with "back", for example in the middle of a Cheer-Off. true = it may be left.
 *   useLeaveGuard(() => ask({ title: t('match.leave'), no: true }));
 * null = no question now. nav.reset() never asks.
 */
export function useLeaveGuard(guard: LeaveGuard | null): void {
  const { key } = useContext(ScreenContext);
  const latest = useRef(guard);
  latest.current = guard;
  const on = guard !== null;
  useEffect(() => {
    if (on) return nav.guard(key, () => latest.current?.() ?? true);
  }, [key, on]);
}

/**
 * For a page that lies behind another one of the same screen: the way back of the phone does what its round button does, instead of closing
 * everything. null = that page is drawn by somebody else now, who says it. A sheet that is pulled down closes all the same: that hand wants to be
 * done with all of it.
 */
export function useWayBack(back: (() => void) | null): void {
  const { key } = useContext(ScreenContext);
  const latest = useRef(back);
  latest.current = back;
  const on = back !== null;
  useEffect(() => {
    if (on) return nav.inside(key, () => latest.current?.());
  }, [key, on]);
}

/** The music of this screen, for as long as it is seen. wonder 0-1 mixes in the second layer of a globe theme. */
export function useMusic(id: MusicId | null, wonder = 0): void {
  const wish = useRef<ReturnType<typeof jukebox.wish> | null>(null);
  useEffect(() => {
    if (!id) return;
    wish.current = jukebox.wish(id);
    return () => {
      wish.current?.end();
      wish.current = null;
    };
  }, [id]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another piece of music starts without the second layer
  useEffect(() => wish.current?.wonder(wonder), [wonder, id]);
}

/** The phone stays bright as long as this screen is seen. For every screen where people look without touching. */
export function useAwake(on = true): void {
  useEffect(() => {
    if (!on) return;
    const wish = awake.wish();
    return () => wish.end();
  }, [on]);
}

/**
 * As long as it is on nobody can take a picture of this page, and an Android phone shows an empty one in its list of open apps. Only for the place of
 * a globe: no picture of any other page may ever be refused.
 * true = the phone has done it. Draw what is secret only then: if (useHidden(shown)) …
 */
export function useHidden(on: boolean): boolean {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!on) return;
    const wish = secret.wish();
    let waiting = true;
    void wish.done.then(() => {
      if (waiting) setDone(true);
    });
    return () => {
      waiting = false;
      setDone(false);
      wish.end();
    };
  }, [on]);
  return on && done;
}

/**
 * For a page of the grown-ups from which another phone reads a code: finding it, opening the game there and holding it in front of this one takes
 * longer than their rooms stay open. The question "Is a grown-up still here?" waits, and comes when somebody goes on to another page.
 */
export function useUndisturbed(on: boolean): void {
  useEffect(() => (on ? readFrom() : undefined), [on]);
}
