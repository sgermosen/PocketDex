/**
 * Everything that is asked before the camera opens, in its order. This is the only place that knows whether the real room may open now. On the
 * day of an eclipse it stays closed: docs/legal/SAFETY_CONCEPT.md, section 4.
 */
import type { Permission } from '../../contracts/services.ts';

export interface EntranceTools {
  /** The moon covers the sun: nobody shall hold up a phone and look past it. */
  sunIsCovered(): boolean;
  /** What the feet do. calm = everybody has stood still for some seconds. */
  feet(): { calm: boolean; tooFast: boolean };
  /** One small line that says why not now. */
  note(why: 'eclipse' | 'stand' | 'fast' | 'broken'): void;
  camera: { status(): Promise<Permission>; request(): Promise<Permission> };
  /** Why we would like to look through the camera. There is no "no" here: the phone asks right afterwards, and it takes the answer. */
  explainCamera(): Promise<void>;
  /** The camera was refused some time ago: does somebody want to change that? */
  offerSettings(): Promise<boolean>;
  openSettings(): void;
  /** One yes of a grown-up for this one thing. The door of the grown-ups is closed again behind it. */
  askGrownUp(): Promise<boolean>;
  /** Only on Android: Google's service shows the room, and the family has to know that. null = there is no such service. */
  google: null | {
    known(): Promise<boolean>;
    /** Shows Google's sentence to the grown-up. */
    explain(): Promise<boolean>;
    remember(): Promise<void>;
  };
  /** The two safety sentences, said aloud to those who cannot read. */
  safety(): Promise<boolean>;
}

export function createEntrance(tools: EntranceTools) {
  /** Asked before everything else, and once more at the end: it may begin while somebody reads. */
  function pause(): boolean {
    const covered = tools.sunIsCovered();
    if (covered) tools.note('eclipse');
    return covered;
  }

  function standing(): boolean {
    const { calm, tooFast } = tools.feet();
    if (tooFast) tools.note('fast');
    else if (!calm) tools.note('stand');
    return calm && !tooFast;
  }

  async function camera(): Promise<boolean> {
    const status = await tools.camera.status();
    if (status === 'granted') return true;
    if (status === 'unasked') {
      await tools.explainCamera();
      // whatever finger closed the explanation: Apple wants the question of the phone to follow. Whoever says no there is not asked again now
      return (await tools.camera.request()) === 'granted';
    }
    if (status === 'denied') {
      if ((await tools.offerSettings()) && (await tools.askGrownUp())) tools.openSettings();
    } else tools.note('broken');
    return false;
  }

  async function google(): Promise<boolean> {
    if (!tools.google || (await tools.google.known())) return true;
    if (!(await tools.askGrownUp()) || !(await tools.google.explain())) return false;
    await tools.google.remember();
    return true;
  }

  return {
    /** true = the camera may open now. Asked every time: a yes of yesterday does not see the stairs of today. */
    async enter(): Promise<boolean> {
      if (pause() || !standing()) return false;
      if (!(await camera())) return false;
      if (!(await google())) return false;
      if (!(await tools.safety())) return false;
      // reading takes a while, and children read while they walk
      return !pause() && standing();
    },
  };
}
export type Entrance = ReturnType<typeof createEntrance>;
