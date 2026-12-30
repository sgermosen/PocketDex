/** How screens talk to the stage. */
import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type { StageApi, StageScene } from '../contracts/stage.ts';
import { roomStore } from './ar/room.ts';
import { rig } from './camera/rig.ts';
import type { Margins } from './camera/shots.ts';
import { NO_MARGINS } from './camera/shots.ts';
import { director } from './director.ts';
import { loop } from './loop.ts';
import { forgetPicture, takePicture } from './picture';

export interface StageOptions {
  /**
   * Points at the edges that are covered by buttons and panels. The camera puts its subject into the middle of what is left.
   * Without it the whole screen counts.
   */
  covers?: Partial<Margins>;
}

/** The scene that belongs to this screen. The newest screen decides; when it goes, the one below is shown again. null = no wish. */
export function useStage(scene: StageScene | null, options: StageOptions = {}): void {
  const wish = useRef<ReturnType<typeof director.wish> | null>(null);
  const { top = 0, bottom = 0, left = 0, right = 0 } = options.covers ?? {};
  // screens write their scene as an object literal: only a real change may reach the stage
  const text = scene ? JSON.stringify(scene) : null;
  useEffect(() => {
    const margins: Margins = top || bottom || left || right ? { top, bottom, left, right } : NO_MARGINS;
    if (!text) {
      wish.current?.end();
      wish.current = null;
      return;
    }
    const next = JSON.parse(text) as StageScene;
    if (wish.current) wish.current.change(next, margins);
    else wish.current = director.wish(next, margins);
  }, [text, top, bottom, left, right]);
  useEffect(
    () => () => {
      wish.current?.end();
      wish.current = null;
    },
    [],
  );
}

/** The globe of the family, on the screen or on the table: these are the streets around the home, and a picture can leave the phone. */
const showsTheStreets = (): boolean =>
  roomStore.getState().mode?.mode === 'tabletop' || director.store.getState().scene.kind === 'globe';

/** A friend whose model never arrives must not keep the photo for ever. */
export const WHOLE_MS = 4_000;
/** A picture is of everybody, and not of a curtain that is still opening. `ready` is true earlier, because buttons need not wait for that. */
async function whole(): Promise<void> {
  const isWhole = (): boolean => director.complete() && director.store.getState().phase === 'open';
  for (let waited = 0; !isWhole() && waited < WHOLE_MS; waited += 100)
    await new Promise((goOn) => setTimeout(goOn, 100));
}

export const stageApi: StageApi = {
  cue: director.cue,
  onTap: director.onTap,
  ready: director.ready,
  snapshot: async () => {
    await whole();
    return showsTheStreets() ? null : takePicture();
  },
  forgetPicture,
};
export const useStageApi = (): StageApi => stageApi;

/**
 * true = this phone cannot show the 3D picture, a painted sky is there instead. A screen whose subject would be missing
 * draws it then, for example with <Portrait>. Everything has to work without a touch on the picture anyway.
 */
export const useStageMissing = (): boolean => useStore(director.store, (state) => state.absent);

/** true while the picture is turned by a finger: a button that belongs to a place in it would lie beside that place. */
export function useTurned(): boolean {
  const [turned, setTurned] = useState(false);
  const missing = useStageMissing();
  useEffect(() => {
    let last: boolean | null = null;
    return loop.onFrame(() => {
      if (rig.turned === last) return;
      last = rig.turned;
      setTurned(last);
    });
  }, []);
  return turned && !missing;
}
