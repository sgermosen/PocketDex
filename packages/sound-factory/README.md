# @game/sound-factory

All music and every sound of the game: composed, played and mixed by code at build time. No samples, no licences to track,
no audio files in git. You need ffmpeg (`apt install ffmpeg`, `brew install ffmpeg`, or set `FFMPEG_PATH`).

| Command, always with `-w @game/sound-factory` | What it does |
|---|---|
| `npm run build` | Makes whatever has changed, checks it and writes `build/assets/audio`. `-- --threads 2` leaves room for others, `-- --fresh` forgets the cache |
| `npm run listen -- cozy-hollow ui-tap` | Makes some sounds, with numbers and a picture of each, into `packages/sound-factory/out` |
| `npm run notes` | Reads all scores and complains about wrong notes. Takes a second, use it while composing |
| `npm run score -- main-theme` | Prints a piece as text |
| `npm run midi -- main-theme theme.mid` | Writes a piece for any music program |

## For the app

```ts
import type { MusicId, SoundId } from '@game/sound-factory/ids'; // names only, no audio code
import { SOUND_GROUPS, STEP_SOUND_IDS, wonderOf } from '@game/sound-factory/ids';
```

`build/assets/audio/index.json` is an array of `AudioEntry` (see `src/ids.ts`):

```json
{"id":"ui-tap","file":"ui-tap-1.m4a","seconds":0.12,"loop":null,"group":"interface","variations":["ui-tap-1.m4a","ui-tap-2.m4a"],"gainDb":-13.4}
```

- **Volume.** Play every sound at `10 ** (gainDb / 20)`, times the volume the player has chosen. The files are nearly full, only this
  gain puts them into their place. It is the same for all variations of a sound.
- **Variations** mean the same thing: take one at random, never the same twice in a row. Only the sounds in `STEP_SOUND_IDS` are the
  steps of a rising scale: the first lantern plays the first one.
- **Loops** play from the first to the last sample, nothing has to be cut: the edit list of the file already leaves out what the encoder
  adds. What follows a loop in its file is, bit for bit, its own beginning.
- **Two layers.** `cozy-hollow` and `cozy-hollow-wonder` have exactly the same length. Start both in the same moment, keep the second one
  silent, and fade it in when a creature is found.
- **Pitch.** Change the playback rate without correcting the pitch. Creature voices are made for 0.75 (big and slow) to 1.4 (tiny);
  `ribbon-draw` is exactly a D, so `2 ** (semitones / 12)` stays in tune. Do not change the rate of music.
- **Keys.** All music is in C, G, F or D major or their minor relatives. Whatever rings in an effect uses only D, E, G and A, which belong
  to all of these keys, so it fits over any music. The two exceptions are fanfares with full chords, `level-up` and `match-won`: lower
  the music while they play.
- **On the way.** `footstep-*` and `weather-*` are heard for an hour every day, so over a minute they stay 20 dB and more below the music.
  `apps/mobile/src/services/shared/walk-sound.ts` says which ground, which air and which hour has which one, and how loud.

## Where things are

| Folder | What is in it |
|---|---|
| `src/ids.ts` | The names. The only file that the app may import |
| `src/dsp` | Oscillators, filters, plucked strings, bells, reverb, tape, compressor, limiter, loudness. All of them can run in circles |
| `src/instruments` | More than forty instruments, each one a function from notes to sound |
| `src/score` | The language for notes, chords and accompaniments, the harmony check, text and MIDI export |
| `src/mix` | Plays a piece with human timing, balances the parts by loudness, adds the room, finishes the loop |
| `src/music` | One file per piece. Two layers for the eight globes |
| `src/effects` | One file per group of sounds. Creature voices come from `throat.ts`, a small model of a mouth |
| `src/files` | Encoder, cache, worker threads, index |
| `src/analyse.ts` | The rules that listen to every file and stop the build |

## Write a piece

```ts
const { melody } = sheet(3);                                      // three beats per bar
const chords = chart('Cadd9 | Am7 | Fmaj7 | G7sus4:2 G7:1', 3);   // one chord per bar, or with their beats
const tune = melody('E5:2 D5:1 | C5:1.5 D5:.5 G4:1 | A4:1 C5 E5 | D5:2 G4:.5 A4 |');
```

One token is one note: pitch, colon, beats. A missing length repeats the last one. `r` is a rest, `_` holds the note before it, `!` is
strong, `?` is soft. A bar that is not full stops the build. `figure`, `pad` and `bass` make accompaniments from the chords. A part
says who plays it and how loud it is next to the leading voice, everything else happens in the mix:

```ts
parts: {
  musicBox: { play: musicBox, sings: true, level: 0, room: 0.4, notes: tune },
  piano: { play: feltPiano, level: -5, notes: figure(chords, 'b 2 3 4 3 2', 3, { step: 0.5, voices: 4, low: 55, high: 74 }) },
},
```

A new piece needs its name in `src/ids.ts`, its file in `src/music` and one line in `src/music/index.ts`; TypeScript points at what is
missing. Length 45 to 90 seconds. Quote the motif somewhere (a test looks for it), change its key only to C, G, F or D.

## Add a sound

1. Add its name to a group in `src/ids.ts`.
2. Write the recipe in the file of that group in `src/effects`: how many variations, how loud (loudest 125 ms in LUFS; music plays at
   -18, a tap at -27, a fanfare at -15, rain at -34), and a function that puts sounds on a `Canvas`.
3. `npm run listen -w @game/sound-factory -- my-sound` and look at the picture, better still: listen.

A loop takes its length from `loopSeconds`. Use the `random` you are given, never `Math.random`: the same source has to give the same file.

Weather is there to be forgotten. Low noise that grows for seconds and goes again is a car that passes by, and whoever walks along a street has
to hear the real ones: a test allows no `weather-*` to swell by more than 8 dB below 1000 Hz. Let two or three voices breathe, each for itself,
and never all of them together.

## What the build listens to

Nobody can listen to 260 files after every change, so `src/analyse.ts` does. It fails the build for wrong notes, clipping, clicks, steps
at a loop point, silence at the start or in the middle, an offset, sharpness between 2 and 5 kHz, a balance far from warm film music, parts
that vanish on a single loudspeaker, a level that does not fit, two layers of different length, edit lists that Android would ignore,
missing files, and a folder of more than 14 MB. When the folder gets too large, change `QUALITY` in `src/files/render.ts`.

What numbers cannot tell is whether a melody is beautiful. Please listen, and change what you do not like.

## The music

| Id | Title | Key | Metre and beats per minute | Leading voices |
|---|---|---|---|---|
| `main-theme` | Look, it shines | C major | 3/4, 100 | music box, flute, violins |
| `cozy-hollow` | Five more minutes | F major | 4/4, 76 | felt piano, clarinet |
| `backyard-wilds` | The way is this way | G major | 4/4, 104 | ocarina, clarinet, marimba |
| `puddle-harbor` | As deep as a boot | D major with a C from the sea | 6/8, 216 | concertina, whistling |
| `crumb-kingdom` | Breakfast for a king | C major | 4/4, 112 | marimba, clarinet, plates |
| `hullabaloo-fair` | Once more round | F major, mostly D minor | 3/4, 160 | fairground organ, bells |
| `echo-attic` | Side B | E minor and G major | 4/4, 72 | kalimba and electric piano on tape |
| `snowdrift-lane` | First footprints | C major, looking at F | 4/4, 72 | piano, celesta |
| `dreamlight-library` | One more chapter | D major with its head in the stars | 4/4, 76 | celesta, flute, clockwork |
| `garden` | What grows between friends | C major | 4/4, 84 | kalimba, ocarina, ukulele |
| `album` | Pressed flowers | G major | 3/4, 92 | piano, music box |
| `cheer-off` | You can do it, you too | D major | 4/4, 126 | recorder, whistling, hand claps |
| `guardian` | Older than the hills | D minor, home in F major | 4/4, 96 | violins, choir, timpani |
| `campfire` | One more marshmallow | G major | 4/4, 76 | humming, whistling, guitar |
| `festival` | Lanterns in every window | G major | 4/4, 118 | flute, violins, bells |
| `lullaby` | The game goes to sleep first | F major | 3/4, 63 | music box, humming |

## The main theme

For whoever wants to continue: this is the melody that all other pieces remember. Its first four notes, G A E D, sing
"Mi-ra-bril-la": a small step, a leap up to the light, a step back. The form is A A' B A: eight bars that ask, the same with more
courage, a walk down the stairs of an old house, and home. The two short notes always stand at the end of the bar before; the loop
begins with the long one. Melody, second voice, bass and chords, in the language above. All eleven instruments: `npm run score -w @game/sound-factory -- main-theme`, or as a MIDI file with `npm run midi`.

<!-- main-theme -->
```text
"Look, it shines", C major, 3 beats per bar, 100 beats per minute, 32 bars

bar 1
chords   | Cadd9 | Am7 | Fmaj7 | G7sus4:2 G7:1 |
musicBox | E6:2 D6:1 | C6:1.5 D6:.5 G5:1 | A5:1 C6:1 E6:1 | D6:2 G5:.5 A5:.5 |

bar 5
chords   | C/E | Am7 | Dm7:2 G7:1 | C69 |
musicBox | E6:2 D6:.5 E6:.5 | G6:1.5 E6:.5 C6:1 | D6:1 E6:.5 D6:.5 B5:1 | C6:2 G5:.5 A5:.5 |

bar 9
chords   | Cadd9 | Am7 | Fmaj9 | G7 |
musicBox | r:1 G5:.5? C6:.5? E6:.5? r:.5 | r:3 | r:1 A5:.5? C6:.5? E6:.5? r:.5 | r:3 |
flute    | E5:2 D5:1 | C5:1.5 D5:.5 G4:1 | A4:1 C5:1 G5:1 | F5:1.5 E5:.5 D5:1 |
clarinet | r:3 | r:1 C5:1 A4:1 | A4:2 G4:1 | G4:2 F4:1 |
bass     | C2:2 r:1 | A2:2 E2:1 | F2:2 r:1 | G2:2 D2:1 |

bar 13
chords   | C/E | Am7 | Dm7:2 G7:1 | C69 |
musicBox | r:1 C6:.5? E6:.5? G6:.5? r:.5 | r:3 | r:3 | r:1 G5:.5? C6:.5? D6:.5? G6:.5? |
flute    | E5:1.5 G5:.5 C6:1 | B5:1 A5:1 E5:1 | F5:1 E5:.5 D5:.5 B4:1 | C5:3 |
clarinet | G4:3 | C5:2 G4:1 | A4:1 F4:1 F4:1 | E4:3 |
bass     | E2:2 r:1 | A2:2 E2:1 | D2:2 r:1 | C2:2 G2:1 |

bar 17
chords   | Fmaj7 | Em7 | Dm7 | Cmaj7 |
musicBox | r:3 | r:1 G5:.5? B5:.5? D6:.5? r:.5 | r:3 | r:1 G5:.5? B5:.5? E6:.5? r:.5 |
violins  | A5:1.5 G5:.5 E5:1 | G5:1.5 E5:.5 B4:1 | F5:1.5 E5:.5 A4:1 | E5:2 D5:.5 C5:.5 |
clarinet | C5:3 | B4:2 G4:1 | A4:2 F4:1 | G4:3 |
bass     | F2:2 r:1 | E2:2 B2:1 | D2:2 r:1 | C2:2 G2:1 |

bar 21
chords   | Fmaj7 | Fm6 | C/G | G7sus4:2 G7:1 |
musicBox | r:3 | r:1 C6:.5? D6:.5? F6:.5? r:.5 | r:3 | r:2 G5:.5 A5:.5 |
violins  | C5:1 E5:1 A5:1 | Ab5:2 G5:1 | G5:1 E5:1 D5:1 | C5:1 D5:1 r:1 |
clarinet | A4:2 C5:1 | D5:2 C5:1 | G4:3 | A4:2 F4:1 |
bass     | F2:2 r:1 | F2:2 C2:1 | G2:2 r:1 | G2:2 D2:1 |

bar 25
chords   | Cadd9 | Am7 | Fmaj7 | G7 |
musicBox | E6:2 D6:1 | C6:1.5 D6:.5 G5:1 | A5:1 C6:1 E6:1 | D6:1.5 E6:.5 F6:1 |
flute    | E5:2 D5:1 | C5:1.5 D5:.5 G4:1 | A4:1 C5:1 E5:1 | D5:1.5 E5:.5 F5:1 |
clarinet | r:3 | r:1 C5:1 A4:1 | A4:2 G4:1 | G4:2 B4:1 |
bass     | C2:2 r:1 | A2:2 E2:1 | F2:2 r:1 | G2:2 D2:1 |

bar 29
chords   | C/E | Fmaj7 | Dm7:1 G7:2 | C69 |
musicBox | G6:1.5 E6:.5 C6:1 | A6:1.5 G6:.5 E6:1 | D6:1 E6:.5 D6:.5 B5:1 | C6:2 G5:.5 A5:.5 |
flute    | G5:1.5 E5:.5 C5:1 | A5:1.5 G5:.5 E5:1 | D5:1 E5:.5 D5:.5 B4:1 | r:3 |
clarinet | C5:3 | C5:2 A4:1 | A4:1 F4:2 | E4:3 |
bass     | E2:2 r:1 | F2:2 C2:1 | D2:2 r:1 | r:3 |
```
<!-- /main-theme -->
