/**
 * Reads texts aloud with the voice of the phone (AVSpeechSynthesizer, Android TextToSpeech). The text is handed to the
 * system on the phone; the app sends nothing anywhere. Every speaker has a pitch, so that the cast sounds different.
 */
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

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
  onDone?: () => void;
}

let lines = 0;

/**
 * Says this line instead of the one before. The result stops it again, but nobody else: a screen that goes to sleep does so
 * after the next one has begun to speak.
 */
export function say({ text, who = 'narrator', language, onDone }: SpokenLine): () => void {
  const line = ++lines;
  void Speech.stop();
  const manner = MANNERS[who] ?? PLAIN;
  Speech.speak(text, {
    language: languageFor(language),
    pitch: manner.pitch,
    rate: manner.rate,
    // iOS: speak through the session of the game, so that the music goes on
    useApplicationAudioSession: true,
    ...(onDone ? { onDone, onError: onDone } : {}),
  });
  return () => {
    if (line === lines) hush();
  };
}
/** The lines of a card in one go. A headline has no full stop, but a voice needs a breath there. */
export const toSay = (...lines: Array<string | undefined>): string =>
  lines
    .filter((line) => line?.trim())
    .map((line) => (/[.!?…:]["'»”’)]?$/.test(line!) ? line : `${line}.`))
    .join(' ');
/** Whoever is speaking stops. */
export const hush = (): void => void Speech.stop();
