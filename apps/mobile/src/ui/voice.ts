/**
 * Reads texts aloud with the voice of the phone (AVSpeechSynthesizer, Android TextToSpeech). The text is handed to the
 * system on the phone; the app sends nothing anywhere. Every speaker has a pitch, so that the cast sounds different.
 */
import * as Speech from 'expo-speech';
import { AppState, Platform } from 'react-native';
import { JOINER } from './text/hyphens.ts';

interface Manner {
  pitch: number;
  rate: number;
}
const MANNERS: Record<string, Manner> = {
  wick: { pitch: 1.45, rate: 1.02 },
  nana: { pitch: 0.96, rate: 0.88 },
  hurry: { pitch: 0.82, rate: 1.22 },
  rushling: { pitch: 1.7, rate: 1.25 },
  narrator: { pitch: 1.05, rate: 0.9 },
};
const PLAIN: Manner = { pitch: 1.15, rate: 0.92 };

/** Android builds its language from the first part only and falls back to the phone's own language for "es-ES". */
const languageFor = (tag: string): string => (Platform.OS === 'android' ? (tag.split('-')[0] ?? tag) : tag);

export interface SpokenLine {
  text: string;
  /** Speaker id: wick, nana, hurry, rushling, narrator or a species. */
  who?: string;
  language: string;
  /** It was said to its end, or this phone has no voice. */
  onDone?: () => void;
  /** Somebody has stopped it and nobody else speaks now: a mouth that moves closes. */
  onStopped?: () => void;
}

let lines = 0;

let listening = false;
/** Nobody talks on in a pocket: iOS puts the whole app to sleep there, Android would say the line to its end. */
function listen(): void {
  if (listening) return;
  listening = true;
  AppState.addEventListener('change', (state) => {
    if (state === 'background') hush();
  });
}

/**
 * Says this line instead of the one before. The result stops it again, but nobody else: a screen that goes to sleep does so
 * after the next one has begun to speak.
 */
export function say({ text, who = 'narrator', language, onDone, onStopped }: SpokenLine): () => void {
  listen();
  const line = ++lines;
  /** When another line has begun meanwhile, nobody wants to know what becomes of this one. */
  const unlessReplaced = (tell?: () => void) => (): void => {
    if (line === lines) tell?.();
  };
  void Speech.stop();
  const manner = MANNERS[who] ?? PLAIN;
  // what keeps "grown-up" in one line is for the eyes, and not every voice knows it
  Speech.speak(text.replaceAll('\u2011', '-').replaceAll(JOINER, ''), {
    language: languageFor(language),
    pitch: manner.pitch,
    rate: manner.rate,
    // iOS: speak through the session of the game, so that the music goes on
    useApplicationAudioSession: true,
    onDone: unlessReplaced(onDone),
    onError: unlessReplaced(onDone),
    onStopped: unlessReplaced(onStopped),
  });
  return unlessReplaced(hush);
}
/** Whoever is speaking stops. */
export const hush = (): void => void Speech.stop();
