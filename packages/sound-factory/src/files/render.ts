/** From an id to finished samples: which recipe, how loud in the file, how loud in the game. */
import type { Mono } from '../dsp/basics.ts';
import { decibels, gain, scale } from '../dsp/basics.ts';
import { limit } from '../dsp/dynamics.ts';
import { loudestMoment, truePeakOf } from '../dsp/loudness.ts';
import { Random } from '../dsp/random.ts';
import { EFFECTS } from '../effects/index.ts';
import type { AudioId, MusicId, SoundGroup, SoundId } from '../ids.ts';
import { MUSIC_IDS, SOUND_GROUPS, WONDER_MUSIC_IDS } from '../ids.ts';
import { exactBpm, renderLayer } from '../mix/mixer.ts';
import { MUSIC } from '../music/index.ts';

export interface Rendering {
  /** The channels of every variation. */
  sounds: Mono[][];
  loop: boolean;
  /** Encoder quality, see encode.ts. */
  quality: number;
  /** Playback gain that puts the file into its place in the game. */
  gainDb: number;
  bpm?: number;
  beatsPerBar?: number;
}

/** Bytes go where people listen: to the themes and to short sounds. */
const QUALITY = { theme: 0.62, wonder: 0.45, effect: 0.85, background: 0.65 };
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
    sounds: [[left, right]],
    loop: true,
    quality: QUALITY[layer],
    gainDb: layer === 'wonder' ? WONDER_GAIN : 0,
    bpm: exactBpm(piece),
    beatsPerBar: piece.beatsPerBar,
  };
}

function renderEffect(id: SoundId): Rendering {
  const effect = EFFECTS[id];
  const loop = effect.loop ?? false;
  const sounds = Array.from({ length: effect.variations }, (_, variation) => {
    const sound = effect.render(new Random(`${id}/${variation}`), variation);
    scale(sound, gain(EFFECT_PEAK - decibels(truePeakOf(sound))));
    const loudest = loudestMoment(sound);
    if (loudest < effect.level) {
      // too spiky to become loud enough: hold the spikes back
      scale(sound, gain(effect.level - loudest));
      limit({ left: sound, right: sound.slice() }, EFFECT_PEAK, loop);
    }
    return sound;
  });
  // the app has one volume for a sound, so all its variations have to be equally loud in their files
  const levels = sounds.map(loudestMoment);
  const common = Math.min(...levels);
  sounds.forEach((sound, i) => scale(sound, gain(common - levels[i]!)));
  return {
    sounds: sounds.map((sound) => [sound]),
    loop,
    quality: effect.quality ?? (loop ? QUALITY.background : QUALITY.effect),
    gainDb: Math.min(0, Math.round((effect.level - common) * 10) / 10),
  };
}

export const render = (id: AudioId): Rendering => (isMusic(id) ? renderMusic(id) : renderEffect(id));
