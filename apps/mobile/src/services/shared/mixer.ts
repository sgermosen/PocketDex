/**
 * The mixing desk: music that fades from one place to the next, a second layer for encounters, a small pool of effect
 * players, and music that steps back when something important sounds. Plays nothing itself, so that it can be tested.
 */

import type { GlobeMusicId, MusicId, SoundId } from '@game/sound-factory/ids';
import { GLOBE_MUSIC_IDS, STEP_SOUND_IDS, wonderOf } from '@game/sound-factory/ids';
import type { AssetSource, AudioService } from '../../contracts/services.ts';
import type { Timers } from './timing.ts';
import { realTimers } from './timing.ts';

export interface Voice {
  play(): void;
  pause(): void;
  /** From the beginning. */
  rewind(): void;
  volume(value: number): void;
  /** Changes speed and pitch together, like a tape. */
  rate(value: number): void;
  playing(): boolean;
  release(): void;
}
export interface MixerDeps {
  open(source: AssetSource, loop: boolean): Voice;
  sounds(id: string): AssetSource[];
  /** Volume that puts this sound into its place, from the sound factory. 1 when it is not known. */
  gain(id: string): number;
  now(): number;
  random(): number;
  timers?: Timers;
}
export interface Mixer extends AudioService {
  /** The app went to the background or a call came in. */
  pause(): void;
  resume(): void;
}

const FADE_MS = 1_200;
const FRAME_MS = 50;
/** Music steps back to this share while one of these sounds, for this long. */
const DUCK = { to: 0.35, ms: 2_600 };
const BIG_SOUNDS: ReadonlySet<string> = new Set<SoundId>([
  ...(['true-colours', 'new-page', 'level-up', 'glow-up-burst', 'pot-hatch', 'match-won'] as const),
  ...(['handshake-done', 'sunset-bell', 'goal-reached', 'wick-wakes', 'reward'] as const),
]);
/** Players are not free, least of all on Android. */
const MAX_VOICES = 14;
const SAME_SOUND = { most: 3, gapMs: 35 };

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
const isGlobe = (id: MusicId): id is GlobeMusicId => (GLOBE_MUSIC_IDS as readonly string[]).includes(id);
const isStep = (id: string): boolean => (STEP_SOUND_IDS as readonly string[]).includes(id);

interface Deck {
  id: MusicId;
  base: Voice;
  layer: Voice | null;
  level: number;
  target: number;
  wonder: number;
  wonderTarget: number;
}
interface Effect {
  voice: Voice;
  source: AssetSource;
  usedAt: number;
}
interface Loop {
  voice: Voice;
  id: string;
  volume: number;
  /** 0-1: how far it has come back after a silence that was not its own. */
  back: number;
}

export function createMixer(deps: MixerDeps): Mixer {
  const timers = deps.timers ?? realTimers;
  let volumes = { music: 0.7, sounds: 1 };
  let unlocked = false;
  let paused = false;
  let wanted: { id: MusicId | null; wonder: number } = { id: null, wonder: 0 };
  let decks: Deck[] = [];
  let duckUntil = 0;
  let duck = 1;
  let frame: unknown = null;
  let effects: Effect[] = [];
  const loops = new Set<Loop>();
  const lastPlayed = new Map<string, { at: number; variation: number }>();

  const musicVolume = (d: Deck): number => clamp(d.level * volumes.music * duck);
  function applyMusic(d: Deck): void {
    d.base.volume(musicVolume(d) * deps.gain(d.id));
    if (d.layer && isGlobe(d.id)) d.layer.volume(musicVolume(d) * d.wonder * deps.gain(wonderOf(d.id)));
  }

  // ---------------------------------------------------------------- fades

  const toward = (value: number, target: number, ms: number): number => {
    const step = FRAME_MS / ms;
    return Math.abs(target - value) <= step ? target : value + Math.sign(target - value) * step;
  };
  function run(): void {
    if (frame === null && !paused) frame = timers.set(tick, FRAME_MS);
  }
  function tick(): void {
    frame = null;
    const duckTarget = deps.now() < duckUntil ? DUCK.to : 1;
    duck = toward(duck, duckTarget, duckTarget < duck ? 250 : 900);
    let busy = duck !== 1;
    for (const d of decks) {
      d.level = toward(d.level, d.target, FADE_MS);
      d.wonder = toward(d.wonder, d.wonderTarget, FADE_MS);
      applyMusic(d);
      busy ||= d.level !== d.target || d.wonder !== d.wonderTarget;
      // a silent layer only costs battery; the next encounter starts both together again
      if (d.layer && d.wonder === 0 && d.wonderTarget === 0) {
        d.layer.release();
        d.layer = null;
      }
    }
    const silent = decks.filter((d) => d.level === 0 && d.target === 0);
    for (const d of silent) close(d);
    if (silent.length) decks = decks.filter((d) => !silent.includes(d));
    for (const l of loops) {
      if (l.back === 1) continue;
      l.back = toward(l.back, 1, FADE_MS);
      applyLoop(l);
      busy ||= l.back < 1;
    }
    if (busy) run();
  }
  function close(d: Deck): void {
    d.base.release();
    d.layer?.release();
  }

  // ---------------------------------------------------------------- music

  /** Families who play without music do not pay for it with their battery. */
  function playMusic(d: Deck): void {
    const on = !paused && volumes.music > 0;
    for (const voice of [d.base, d.layer]) {
      if (!voice || voice.playing() === on) continue;
      if (on) voice.play();
      else voice.pause();
    }
  }
  function startDeck(id: MusicId, wonder: number): void {
    const source = deps.sounds(id)[0];
    if (!source) return;
    const second = wonder > 0 && isGlobe(id) ? deps.sounds(wonderOf(id))[0] : undefined;
    const deck: Deck = {
      id,
      base: deps.open(source, true),
      layer: second ? deps.open(second, true) : null,
      level: 0,
      target: 1,
      wonder: second ? wonder : 0,
      wonderTarget: second ? wonder : 0,
    };
    applyMusic(deck);
    playMusic(deck);
    decks.push(deck);
  }

  /** Brings the decks in line with what was asked for last. */
  function arrange(): void {
    if (!unlocked || paused) return;
    const { id, wonder } = wanted;
    const current = decks.find((d) => d.target === 1);
    const fits = current && current.id === id && (wonder === 0 || current.layer !== null || !isGlobe(current.id));
    if (fits) {
      current.wonderTarget = current.layer ? wonder : 0;
    } else {
      // both layers have to start in the same moment, so an encounter gets a new deck and the old one fades away
      for (const d of decks) d.target = 0;
      if (id) startDeck(id, wonder);
      // quick changes of place must not pile up players
      while (decks.length > 2) close(decks.shift()!);
    }
    run();
  }

  // ---------------------------------------------------------------- loops

  /** What nobody can hear rests: it only costs battery. */
  const loopsPlay = (): boolean => unlocked && !paused && volumes.sounds > 0;
  function applyLoop(l: Loop): void {
    l.voice.volume(clamp(l.volume * l.back * volumes.sounds * deps.gain(l.id)));
  }
  /** After the first tap, a call or a change in the settings a loop comes back softly. */
  function playLoop(l: Loop): void {
    if (!loopsPlay()) return l.voice.pause();
    if (l.voice.playing()) return;
    l.back = 0;
    applyLoop(l);
    l.voice.play();
    run();
  }

  // ---------------------------------------------------------------- effects

  function pickVariation(id: string, count: number, step: number | undefined): number {
    if (step !== undefined && isStep(id)) return Math.min(count - 1, Math.max(0, Math.floor(step)));
    if (count < 2) return 0;
    const last = lastPlayed.get(id)?.variation;
    const pick = Math.floor(deps.random() * (last === undefined ? count : count - 1));
    return last !== undefined && pick >= last ? pick + 1 : pick;
  }
  const same = (a: AssetSource, b: AssetSource): boolean =>
    a === b || (typeof a === 'object' && typeof b === 'object' && a.uri === b.uri);

  function effectVoice(source: AssetSource): Voice | null {
    const own = effects.filter((e) => same(e.source, source));
    const free = own.find((e) => !e.voice.playing());
    if (free) {
      free.usedAt = deps.now();
      free.voice.rewind();
      return free.voice;
    }
    if (own.length >= SAME_SOUND.most) return null;
    if (effects.length >= MAX_VOICES) {
      const idle = effects.filter((e) => !e.voice.playing()).sort((a, b) => a.usedAt - b.usedAt)[0];
      if (!idle) return null;
      idle.voice.release();
      effects = effects.filter((e) => e !== idle);
    }
    const entry = { voice: deps.open(source, false), source, usedAt: deps.now() };
    effects.push(entry);
    return entry.voice;
  }

  return {
    unlock() {
      if (unlocked) return;
      unlocked = true;
      for (const l of loops) playLoop(l);
      arrange();
    },
    music(id, options) {
      wanted = { id, wonder: clamp(options?.wonder ?? 0) };
      arrange();
    },
    play(id, options = {}) {
      const at = deps.now();
      if (!unlocked || paused || volumes.sounds === 0) return;
      // ten buttons in one frame sound like one
      if (at - (lastPlayed.get(id)?.at ?? -Infinity) < SAME_SOUND.gapMs) return;
      const all = deps.sounds(id);
      if (!all.length) return;
      const variation = pickVariation(id, all.length, options.step);
      const voice = effectVoice(all[variation]!);
      if (!voice) return;
      lastPlayed.set(id, { at, variation });
      voice.volume(clamp((options.volume ?? 1) * volumes.sounds * deps.gain(id)));
      voice.rate(options.rate ?? 1);
      voice.play();
      if (BIG_SOUNDS.has(id)) {
        duckUntil = at + DUCK.ms;
        run();
      }
    },
    loop(id, options = {}) {
      const source = deps.sounds(id)[0];
      if (!source) return { set: () => undefined, stop: () => undefined };
      const entry: Loop = { voice: deps.open(source, true), id, volume: options.volume ?? 1, back: 1 };
      loops.add(entry);
      applyLoop(entry);
      entry.voice.rate(options.rate ?? 1);
      if (loopsPlay()) entry.voice.play();
      return {
        set(change) {
          if (!loops.has(entry)) return;
          if (change.volume !== undefined) {
            entry.volume = change.volume;
            applyLoop(entry);
          }
          if (change.rate !== undefined) entry.voice.rate(change.rate);
        },
        stop() {
          if (loops.delete(entry)) entry.voice.release();
        },
      };
    },
    setVolumes(next) {
      volumes = { music: clamp(next.music), sounds: clamp(next.sounds) };
      for (const d of decks) {
        applyMusic(d);
        playMusic(d);
      }
      for (const l of loops) {
        applyLoop(l);
        playLoop(l);
      }
    },
    pause() {
      if (paused) return;
      paused = true;
      if (frame !== null) timers.clear(frame);
      frame = null;
      for (const d of decks) playMusic(d);
      for (const l of loops) playLoop(l);
    },
    resume() {
      // also repairs music that the system has stopped, for example during a call
      paused = false;
      for (const d of decks) playMusic(d);
      for (const l of loops) playLoop(l);
      arrange();
    },
  };
}
