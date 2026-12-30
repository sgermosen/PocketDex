/** Sound with expo-audio. Obeys the silent switch, plays along with other apps, stops in the background. */

import type { AudioPlayer } from 'expo-audio';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { AppState, Platform } from 'react-native';
import type { AssetSource, AudioService } from '../../contracts/services.ts';
import * as builtIn from '../../generated/assets.ts';
import type { Voice } from '../shared/mixer.ts';
import { createMixer } from '../shared/mixer.ts';

/** Written by tools/bundle-assets.mjs from build/assets/audio/index.json. Older asset builds do not have it. */
const SOUND_INFO = (builtIn as { SOUND_INFO?: Record<string, { gainDb?: number }> }).SOUND_INFO ?? {};

/**
 * The browser of an iPhone plays every sound of a page with its full voice, whatever it is told. What is meant to be hardly heard would drown the
 * music there, so it is left out. The app itself is never like that.
 */
function knowsOnlyFull(): boolean {
  if (Platform.OS !== 'web') return false;
  const one = new Audio();
  one.volume = 0.5;
  return one.volume !== 0.5;
}
const HARDLY_HEARD = 0.1;

function openVoice(source: AssetSource, loop: boolean, onlyFull: boolean): Voice {
  // status events are not used, so they may be rare
  const player: AudioPlayer = createAudioPlayer(source, { updateInterval: 5_000 });
  player.loop = loop;
  player.shouldCorrectPitch = false;
  let released = false;
  /** A player that lost its file must not take the game with it. */
  const safely = (run: () => void): void => {
    if (released) return;
    try {
      run();
    } catch (error) {
      console.warn('Sound problem', error);
    }
  };
  let speed = 1;
  return {
    play: () => safely(() => player.play()),
    pause: () => safely(() => player.pause()),
    rewind: () => safely(() => void player.seekTo(0).catch(() => undefined)),
    volume: (value) =>
      safely(() => {
        player.volume = value;
        if (onlyFull) player.muted = value < HARDLY_HEARD;
      }),
    rate: (value) => {
      if (value === speed) return;
      speed = value;
      safely(() => player.setPlaybackRate(Math.min(2, Math.max(0.5, value))));
    },
    playing: () => !released && player.playing,
    release: () => {
      safely(() => {
        player.pause();
        player.remove();
      });
      released = true;
    },
  };
}

export function createAudio(sounds: (id: string) => AssetSource[]): AudioService {
  setAudioModeAsync({
    playsInSilentMode: false,
    interruptionMode: 'mixWithOthers',
    shouldPlayInBackground: false,
    allowsRecording: false,
    shouldRouteThroughEarpiece: false,
  }).catch((error) => console.warn('The sound settings of the phone could not be changed', error));

  const onlyFull = knowsOnlyFull();
  const mixer = createMixer({
    open: (source, loop) => openVoice(source, loop, onlyFull),
    sounds,
    gain: (id) => Math.min(1, 10 ** ((SOUND_INFO[id]?.gainDb ?? 0) / 20)),
    now: Date.now,
    random: Math.random,
  });
  // 'inactive' is the app switcher or a call banner on iOS: only a real return starts the music again
  AppState.addEventListener('change', (state) => {
    if (state === 'active') mixer.resume();
    else if (state === 'background') mixer.pause();
  });
  return mixer;
}
