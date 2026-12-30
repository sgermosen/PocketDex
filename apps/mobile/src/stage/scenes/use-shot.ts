/**
 * Camera of a set: it comes in from a little farther away when the curtain opens, and follows new wishes softly. When somebody turns a
 * tablet everything on the screen has another place at once, and so has the camera.
 */
import { useEffect, useRef } from 'react';
import { useStore } from 'zustand';
import type { Limits } from '../camera/rig.ts';
import { rig, STILL } from '../camera/rig.ts';
import type { Margins, Screen, Shot } from '../camera/shots.ts';
import { fitDistance } from '../camera/shots.ts';
import { director } from '../director.ts';
import { screenStore } from '../screen.ts';
import { useCalm } from '../use-quality.ts';

export interface Frame {
  screen: Screen;
  margins: Margins;
}
export function useFrameSize(): Frame {
  const screen = useStore(screenStore);
  const margins = useStore(director.store, (state) => state.margins);
  return { screen, margins };
}
/** Distance that makes something of this size fill `share` of the free screen. */
export const useFit = (width: number, height: number, fov: number, share = 0.8): number => {
  const { screen, margins } = useFrameSize();
  return fitDistance({ width, height }, fov, screen, margins, share);
};

const COME_IN = 0.34;
const FOLLOW = 0.2;
/** Seconds for half of the way. For calm eyes the camera only ever glides. */
const GLIDE = 0.45;

export function useShot(home: Shot, limits: Limits = STILL, from: Partial<Shot> = {}): void {
  const calm = useCalm();
  const width = useStore(screenStore, (screen) => screen.width);
  const last = useRef(width);
  const wish = useRef(home);
  const open = useRef(false);
  const { target, yaw, pitch, distance, fov } = home;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the first view of the set decides where the camera starts
  useEffect(() => {
    rig.allow(limits);
    rig.jump(
      calm ? home : { ...home, yaw: home.yaw - 18, pitch: home.pitch + 8, distance: home.distance * 1.5, ...from },
    );
    const come = (): void => {
      open.current = true;
      rig.aim(wish.current, calm ? GLIDE : COME_IN);
    };
    if (director.store.getState().phase === 'open') come();
    return director.store.subscribe(({ phase }) => {
      if (phase === 'opening') come();
    });
  }, []);
  const [x, y, z] = target;
  useEffect(() => {
    wish.current = { target: [x, y, z], yaw, pitch, distance, fov };
    const turned = last.current !== width;
    last.current = width;
    if (!open.current) return;
    rig.aim(wish.current, calm ? GLIDE : FOLLOW);
    if (turned) rig.arrive();
  }, [x, y, z, yaw, pitch, distance, fov, width, calm]);
}
