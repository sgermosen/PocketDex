/** From an id to finished samples: which recipe, how loud in the file, how loud in the game. */
import type { Mono } from '../dsp/basics.ts';
import { decibels, gain, SAMPLE_RATE, scale } from '../dsp/basics.ts';
import { limit } from '../dsp/dynamics.ts';
import { loudestMoment, truePeakOf } from '../dsp/loudness.ts';
import { Random } from '../dsp/random.ts';
import { EFFECTS } from '../effects/index.ts';
import type { AudioId, MusicId, SoundGroup, SoundId } from '../ids.ts';
import { MUSIC_IDS, SOUND_GROUPS, WONDER_MUSIC_IDS } from '../ids.ts';
import { renderLayer } from '../mix/mixer.ts';
import { MUSIC } from '../music/index.ts';

export interface Rendering {
  channels: Mono[];
  loop: boolean;
  /** Encoder quality, see encode.ts. */
  quality: number;
  /** Playback gain that puts the file into its place in the game. */
  gainDb: number;
  bpm?: number;
  beatsPerBar?: number;
}

/** Bytes go where people listen: to the themes and to short sounds. Background noises are quiet and may be coarse. */
const QUALITY = { theme: 0.62, wonder: 0.45, effect: 0.85, background: 0.45 };
/** The extra layer sits a little behind the theme. */
const WONDER_GAIN = -3;
/** Files are nearly full, the volume of the player does the rest: so the encoder has something to work with. */
const EFFECT_PEAK = -1.5;

export const isMusic = (id: AudioId): id is MusicId => (MUSIC_IDS as readonly string[]).includes(id);
export const isWonder = (id: AudioId): boolean => (WONDER_MUSIC_IDS as readonly string[]).includes(id);

export const groupOf = (id: AudioId): SoundGroup | 'music' =>
  isMusic(id)
    ? 'music'
    : (Object.keys(SOUND_GROUPS) as SoundGroup[]).find((group) =>
        (SOUND_GROUPS[group] as readonly string[]).includes(id),
      )!;

export const variationsOf = (id: AudioId): number => (isMusic(id) ? 1 : EFFECTS[id].variations);
export const fileName = (id: AudioId, variation: number): string =>
  variationsOf(id) === 1 ? `${id}.m4a` : `${id}-${variation + 1}.m4a`;

function renderMusic(id: MusicId): Rendering {
  const { piece, layer } = MUSIC[id];
  const { left, right } = renderLayer(piece, layer);
  return {
    channels: [left, right],
    loop: true,
    quality: QUALITY[layer],
    gainDb: layer === 'wonder' ? WONDER_GAIN : 0,
    bpm: piece.bpm,
    beatsPerBar: piece.beatsPerBar,
  };
}

function renderEffect(id: SoundId, variation: number): Rendering {
  const effect = EFFECTS[id];
  const sound = effect.render(new Random(`${id}/${variation}`), variation);
  scale(sound, gain(EFFECT_PEAK - decibels(truePeakOf(sound))));
  const loudest = loudestMoment(sound);
  if (loudest < effect.level) {
    // too spiky to become loud enough: hold the spikes back
    scale(sound, gain(effect.level - loudest));
    limit({ left: sound, right: sound.slice() }, EFFECT_PEAK, effect.loop ?? false);
  }
  return {
    channels: [sound],
    loop: effect.loop ?? false,
    quality: effect.loop ? QUALITY.background : QUALITY.effect,
    gainDb: Math.min(0, Math.round((effect.level - loudestMoment(sound)) * 10) / 10),
  };
}

export const render = (id: AudioId, variation: number): Rendering =>
  isMusic(id) ? renderMusic(id) : renderEffect(id, variation);

export const secondsOf = (rendering: Rendering): number => rendering.channels[0]!.length / SAMPLE_RATE;
