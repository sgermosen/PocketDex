/**
 * Names of everything the sound factory makes. The app imports this file, so it must never import any audio code.
 * Adding a sound: write its id here and its recipe in src/effects or src/music. The tests tell you what is missing.
 */

/** One theme per globe. The names are the globe ids of @game/content. */
export const GLOBE_MUSIC_IDS = [
  'cozy-hollow',
  'backyard-wilds',
  'puddle-harbor',
  'crumb-kingdom',
  'hullabaloo-fair',
  'echo-attic',
  'snowdrift-lane',
  'dreamlight-library',
] as const;
export type GlobeMusicId = (typeof GLOBE_MUSIC_IDS)[number];

/** Same tempo, same length and same harmony as the globe theme. Start both together and fade this one in and out. */
export const WONDER_MUSIC_IDS = [
  'cozy-hollow-wonder',
  'backyard-wilds-wonder',
  'puddle-harbor-wonder',
  'crumb-kingdom-wonder',
  'hullabaloo-fair-wonder',
  'echo-attic-wonder',
  'snowdrift-lane-wonder',
  'dreamlight-library-wonder',
] as const;
export type WonderMusicId = (typeof WONDER_MUSIC_IDS)[number];

export const PLACE_MUSIC_IDS = [
  'main-theme',
  'garden',
  'album',
  'cheer-off',
  'guardian',
  'campfire',
  'festival',
  'lullaby',
] as const;

/** Everything in this list loops without a gap. */
export const MUSIC_IDS = [...GLOBE_MUSIC_IDS, ...WONDER_MUSIC_IDS, ...PLACE_MUSIC_IDS] as const;
export type MusicId = (typeof MUSIC_IDS)[number];

/** The extra layer of a globe theme. */
export const wonderOf = (globe: GlobeMusicId): WonderMusicId => `${globe}-wonder`;

export const SOUND_GROUPS = {
  interface: [
    'ui-tap',
    'ui-back',
    'ui-open',
    'ui-close',
    'ui-toggle-on',
    'ui-toggle-off',
    'ui-tab',
    'ui-success',
    /** "Not now", never "wrong". */
    'ui-soft-no',
    'reward',
    'buttons-in-jar',
    'thread-gained',
    'level-up',
    'page-turn',
    'sticker-press',
    /** The first sound of the game: the flame in the lantern catches. */
    'wick-wakes',
    /** One tiny crackly syllable per speech bubble. */
    'wick-talks',
  ],
  walking: [
    'light-gained',
    'goal-reached',
    'creature-near',
    'well-near',
    'well-gives',
    'wind-chime',
    'lantern-gate',
    'sunset-bell',
    'campfire-crackle',
    'footstep-grass',
    'footstep-path',
    'footstep-wood',
    'footstep-snow',
    'footstep-puddle',
  ],
  encounter: [
    'mist-loop',
    'mist-thins',
    'mist-clears',
    'feeling-right',
    'feeling-hint',
    'charm-cozy',
    'charm-splash',
    'charm-bloom',
    'charm-breeze',
    'charm-pebble',
    'charm-frost',
    'charm-zap',
    'charm-tune',
    'charm-sweet',
    'charm-dream',
    'charm-shine',
    'charm-play',
    'soft-spot',
    'grumble',
    /** Loop on one pitch: raise the playback rate from 1 to 1.5 while the ribbon grows. */
    'ribbon-draw',
    'ribbon-nice',
    'ribbon-great',
    'ribbon-perfect',
    'true-colours',
    'new-page',
    'slips-away',
    'comes-back',
  ],
  'mini-game': [
    'breath-in',
    'breath-out',
    'rub-warm',
    'peek-out',
    'peek-hide',
    'lantern-lit',
    'lantern-wrong',
    'bubble-pop',
    'bubble-sneeze',
    /** The ring missed the feet: a soft pat, no blame. */
    'tap-soft',
    'tap-good',
    'tap-great',
    'copy-move-1',
    'copy-move-2',
    'copy-move-3',
    'copy-move-4',
    'lullaby-sway',
  ],
  voice: [
    'voice-grumpy',
    'voice-gloomy',
    'voice-shy',
    'voice-scared',
    'voice-silly',
    'voice-jumpy',
    'voice-curious',
    'voice-sleepy',
    /** Any creature once the Mist is gone. */
    'voice-happy',
  ],
  garden: ['feed-munch', 'heart-up', 'pot-plant', 'pot-ready', 'pot-hatch', 'glow-up-build', 'glow-up-burst'],
  'cheer-off': [
    'cheer-soft',
    'cheer-nice',
    'cheer-great',
    'cheer-perfect',
    'cheer-special',
    'gust-incoming',
    'hug-the-wind',
    'cheer-swap',
    'cheer-snack',
    'foe-tired',
    'match-won',
    'match-not-yet',
  ],
  together: [
    /** Two beats, loops while both thumbs are on the screen. */
    'handshake-heartbeat',
    'handshake-done',
    'duet-joined',
    'gift',
    'trade-done',
    'emote-hi',
    'emote-heart',
    'emote-laugh',
    'emote-wow',
    'emote-lets-go',
    'emote-wait',
    'emote-thanks',
    'emote-hug',
    'emote-dance',
    'emote-snack',
    'emote-home',
    'emote-cheer',
  ],
  weather: ['weather-wind', 'weather-rain', 'weather-birds', 'weather-crickets', 'weather-snow'],
} as const;
export type SoundGroup = keyof typeof SOUND_GROUPS;
export type SoundId = (typeof SOUND_GROUPS)[SoundGroup][number];
export const SOUND_IDS: readonly SoundId[] = Object.values(SOUND_GROUPS).flat();

export type AudioId = MusicId | SoundId;

/**
 * The variations of these sounds are the steps of a rising scale: choose them by position (the first lantern plays the
 * first variation). The variations of all other sounds mean the same thing: choose one at random, not twice in a row.
 */
export const STEP_SOUND_IDS = ['lantern-lit', 'light-gained'] as const satisfies readonly SoundId[];

/** One line of build/assets/audio/index.json, which is an array of these. */
export interface AudioEntry {
  id: AudioId;
  /** File name next to index.json. The first variation. */
  file: string;
  /** Length of the longest variation. */
  seconds: number;
  /** Loop points in seconds on the player's clock, or null for a sound that plays once. */
  loop: { start: number; end: number } | null;
  group: SoundGroup | 'music';
  /** All files of this sound, `file` included. */
  variations: string[];
  /** Playback gain that puts the sound in its place in the mix. Never above 0: volume = 10 ** (gainDb / 20). */
  gainDb: number;
  /** Music only, for things that bob in time. With six beats per bar bob twice per bar: the beats are eighths. */
  bpm?: number;
  beatsPerBar?: number;
}
