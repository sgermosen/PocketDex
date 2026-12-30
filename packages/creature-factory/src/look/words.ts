import type { Arguments } from './arguments.ts';
import * as arg from './arguments.ts';

/** Everything a recipe can say besides kit parts, paints, finishes, eyes and mouths, which describe themselves. */
export interface Word {
  about: string;
  args: Arguments;
  example: Record<string, unknown>;
}

const { maybe } = arg;
const detail: Arguments = {
  nu: maybe.number('segments around; only when a silhouette shows corners'),
  nv: maybe.number('segments along'),
  q: maybe.number('detail of this part, 1 = normal'),
};
const outlineOptions: Arguments = {
  radius: maybe.number('corner radius of rect and diamond'),
  pinch: maybe.number('cushion: how far the sides are pulled in'),
  points: maybe.number('star, gear, burst: number of points'),
  inner: maybe.number('star, gear, burst, plus: inner radius compared to the outer'),
  blunt: maybe.number('star, gear, burst: rounding of the points'),
  belly: maybe.number('leaf: negative = widest at the tip'),
  petals: maybe.number('flower, shell: number of lobes'),
  notch: maybe.number('flower: depth between the petals'),
  mid: maybe.number('diamond: height of the wide part'),
  puffs: maybe.number('cloud: number of puffs'),
  seed: maybe.number('cloud, scrap, fluff: another number gives another form'),
  knobs: maybe.numbers('puzzle: [top, right, bottom, left], 1 = knob, -1 = hole for one, 0 = straight'),
};

export const SHAPE_WORDS: Record<string, Word> = {
  ball: {
    about: 'Ball, egg, pebble, soft box. Grows around its middle.',
    args: {
      r: arg.size(0.5, 'radius, or [x, y, z]'),
      sq: maybe.size('squareness: 2 = ball, 3 = pebble, 5 = soft box; or [seen from above, seen from the side]'),
      half: maybe.flag('only the front half: muzzles, pads, bellies that lie on another part'),
      ...detail,
    },
    example: { shape: 'ball', r: [0.5, 0.42, 0.46], sq: 3 },
  },
  fluff: {
    about: 'Ball of soft round bumps in one skin: cream, moss, lint, cloud, pom-pom.',
    args: {
      r: arg.size(0.3, 'radius, or [x, y, z]'),
      bumps: maybe.number('how many bumps'),
      amp: maybe.number('height of the bumps, 0.2 = soft, 0.4 = cauliflower'),
      width: maybe.number('width of a bump'),
      seed: maybe.number('another number gives another form'),
      ...detail,
    },
    example: { shape: 'fluff', r: [0.4, 0.24, 0.34], bumps: 16, amp: 0.26 },
  },
  lathe: {
    about:
      'Anything round that a potter could turn: bodies, cups, bottles, hats, bells, lamps. The best shape for bodies.',
    args: {
      prof: maybe.points('outline of the right half from bottom to top: [[radius, height, corner rounding], ...]'),
      smooth: maybe.flag('one flowing curve through all points instead of rounded corners'),
      round: maybe.number('corner rounding for points without their own'),
      sec: maybe.size('seen from above: 2 = round, 5 = soft square; or [bottom, top]'),
      stretch: maybe.size('[width, depth] factors: [1, 0.7] = flat like a jacket'),
      flute: maybe.data(
        'ribs: {"n": 12, "a": 0.05, "from": 0, "to": 1, "twist": 0}; "a" is the depth, "crest": true for a wavy rim',
      ),
      closed: maybe.flag('the profile is a closed ring: tyres, hollow hoops'),
      ...detail,
    },
    example: {
      shape: 'lathe',
      prof: [
        [0, 0],
        [0.42, 0, 0.16],
        [0.5, 0.5, 0.3],
        [0.36, 0.98, 0.3],
        [0, 1.02],
      ],
    },
  },
  tube: {
    about: 'Follows a path: arms, tails, horns, handles, ropes, bananas, snail necks.',
    args: {
      path: maybe.points('points [x, y, z] on the way'),
      r: arg.size(0.1, 'radius, or a list from start to end'),
      asp: maybe.numbers('[width, thickness] of the section: [1.6, 0.5] = a strap'),
      sec: maybe.number('squareness of the section'),
      caps: maybe.numbers('roundness of both ends: 1 = half ball, 0 = flat'),
      up: maybe.data(
        'direction of the thickness [x, y, z] for flat tubes, or "out" for coils and ribbons that curl: a flat side looks out of every curl',
      ),
      coils: maybe.number('number of turns if the path is a coil'),
      flute: maybe.data('ribs, as for lathe'),
      ...detail,
    },
    example: {
      shape: 'tube',
      path: [
        [0, 0, 0],
        [0.2, 0.3, 0],
        [0.1, 0.6, 0.1],
      ],
      r: [0.12, 0.1, 0.05],
    },
  },
  ring: {
    about: 'Torus lying flat: collars, brims, tyres, lifebuoys, rolls of a sleeping bag.',
    args: {
      R: arg.size(0.4, 'radius, or [x, z]'),
      r: arg.number(0.08, 'thickness'),
      asp: maybe.numbers('[outwards, upwards] factors of the thickness'),
      sec: maybe.number('squareness of the section'),
      plan: maybe.number('seen from above: 2 = oval, 8 = almost a rectangle'),
      flute: maybe.data('ribs, as for lathe'),
      ...detail,
    },
    example: { shape: 'ring', R: 0.42, r: 0.1, at: [0, 0.3, 0] },
  },
  slab: {
    about:
      'Cookie cut from an outline, standing up and facing the viewer: badges, wings, books, bread, stars, clock faces.',
    args: {
      out: maybe.data('name of an outline, or your own corners [[x, y], ...] between -0.5 and 0.5'),
      size: arg.numbers([1, 1], '[width, height]'),
      depth: arg.number(0.2, 'thickness'),
      bevel: arg.number(0.05, 'rounding of the edge; generous rounding looks expensive'),
      puff: maybe.size('how much the faces swell, or [front, back]: pillows, cushions, cookies'),
      half: maybe.flag('without a back: for plates that lie on something'),
      rings: maybe.number('more rows inside the face, for deformed or printed slabs'),
      ...outlineOptions,
      ...detail,
    },
    example: { shape: 'slab', out: 'heart', size: [0.6, 0.55], depth: 0.2, bevel: 0.08, puff: 0.05 },
  },
  cutout: {
    about:
      'A slab for outlines with necks and undercuts, which a slab would fill up: puzzle pieces, keys, hooks. The point [0, 0] must lie inside.',
    args: {
      out: maybe.data('name of an outline, or your own corners [[x, y], ...] between -0.5 and 0.5'),
      size: arg.numbers([1, 1], '[width, height]'),
      depth: arg.number(0.2, 'thickness'),
      bevel: arg.number(0.04, 'rounding of the edge; less than the radius of the narrowest hole'),
      half: maybe.flag('without a back: for plates that lie on something'),
      ...outlineOptions,
      ...detail,
    },
    example: { shape: 'cutout', out: 'puzzle', knobs: [1, 1, -1, -1], size: [0.9, 0.9], depth: 0.2 },
  },
  loop: {
    about: 'Tube along an outline: piping, picture frames, rims of windows, hoops, seams of pillows.',
    args: {
      out: maybe.data('name of an outline or your own corners'),
      size: arg.numbers([1, 1], '[width, height]'),
      r: arg.number(0.03, 'thickness'),
      asp: maybe.numbers('[outwards, forwards] factors of the thickness'),
      ...outlineOptions,
      ...detail,
    },
    example: { shape: 'loop', out: 'rect', radius: 0.1, size: [0.7, 0.6], r: 0.035 },
  },
  sheet: {
    about: 'Cloth that hangs down from its upper edge: capes, curtains, aprons, blankets, flags, ribbons.',
    args: {
      w: arg.size(0.6, 'width, or [top, bottom]'),
      len: arg.number(0.6, 'length'),
      t: maybe.number('thickness'),
      folds: maybe.numbers('[how many, depth, shift]'),
      wrap: maybe.number('radius of the body it lies around; 0 = flat'),
      kick: maybe.number('how far the hem swings out'),
      hem: maybe.number('depth of a scalloped hem'),
      hemN: maybe.number('number of scallops'),
      flare: maybe.number('curve of the widening'),
      round: maybe.number('corner radius at the hem'),
      push: maybe.numbers('extra distances from top to hem, to clear what is behind'),
      ...detail,
    },
    example: { shape: 'sheet', w: [0.4, 0.8], len: 0.6, folds: [4, 0.03], kick: 0.2, at: [0, 0.8, -0.4] },
  },
  scatter: {
    about: 'Sprinkles copies of one part over the skin of another.',
    args: {
      item: maybe.data('the part to copy; it stands on the skin with +y'),
      n: arg.number(20, 'how many'),
      host: arg.choice('body', [], 'id of the part that carries them'),
      cs: maybe.colors('colours in turns'),
      u: maybe.numbers('[from, to] around: 0.5 = front, 0 and 1 = back'),
      v: maybe.numbers('[from, to] along: 0 = bottom, 1 = top'),
      vary: maybe.number('how different the sizes are, 0..1'),
      sink: maybe.number('how deep they sit in the skin'),
      seed: maybe.number('another number gives other places'),
    },
    example: { shape: 'scatter', n: 24, v: [0.6, 0.95], cs: ['b', 'c'], item: { shape: 'ball', r: 0.03 } },
  },
  row: {
    about: 'Copies of one part along a line on the skin: stitches, studs, buttons, beads, teeth.',
    args: {
      item: maybe.data('the part to copy; +y away from the skin, +z along the line'),
      n: arg.number(12, 'how many'),
      path: maybe.points('points [u, v] of the line on the host'),
      closed: maybe.flag('the line closes to a ring'),
      host: arg.choice('body', [], 'id of the part that carries them'),
      cs: maybe.colors('colours in turns'),
      sink: maybe.number('how deep they sit in the skin'),
    },
    example: {
      shape: 'row',
      n: 5,
      path: [
        [0.5, 0.2],
        [0.5, 0.42],
      ],
      item: { shape: 'ball', r: 0.03, c: 'b' },
    },
  },
};

export const SURFACE: Arguments = {
  c: maybe.fade('colour, or a fade [low, high, from, to]'),
  mat: maybe.finish('finish; the one of the recipe or "vinyl" when left out'),
  paint: maybe.paint('list of paint layers, the last one on top'),
  bands: maybe.bands('crisp rings: [[from, to, colour], ...] along the part'),
  side: maybe.color('slabs: colour of the edge: crust, pages of a book, wood below paint'),
  rough: maybe.number('0 = mirror, 1 = chalk, instead of the value of the finish'),
  glow: maybe.number('0..1, shines by itself'),
  glowAt: maybe.numbers('[from, to] heights that glow'),
  alpha: maybe.number('see-through, only for "glass" and "gel"'),
  relief: maybe.number('strength of knit, cloth, wood, stone and flock, 1 = normal'),
  valley: maybe.number('darkness between ribs and folds, 1 = normal'),
  ao: maybe.number('strength of the soft contact shadows, 1 = normal'),
  density: maybe.number(
    'sharpness of the paint: 1.5 = half as many pixels again for a finely painted part, 0.6 = fewer for a plain one, which leaves more to all others',
  ),
};

export const PLACE: Arguments = {
  id: maybe.text('name, so that other parts, poses and relatives can refer to it'),
  on: maybe.data('socket: a name, or {"at": "ear", "p": "id of the host", "az": 90, "el": 58, "sink": 0.03}'),
  at: maybe.numbers('[x, y, z]; with "on" measured from the socket, +y away from the skin'),
  rot: maybe.numbers('[nod, turn, roll] in degrees'),
  scale: maybe.size('number or [x, y, z]'),
  mirror: maybe.flag('builds a second one on the other side of its group; the ids become idR and idL'),
  bone: maybe.text(
    '"head", "body", "root" (stands still, like feet), "ground" (rugs, puddles) or the id of a moving part; the end of a "chain" of 2 is "tail_1"',
  ),
  move: maybe.move('[kind, amount, times per second, phase, axis], see "Movement"'),
  joint: maybe.flag('can be posed and turned, but does not move by itself'),
  pivot: maybe.numbers('point it turns around, measured in the part'),
  cheer: maybe.numbers('extra turn [x, y, z] in degrees while happy'),
  droop: maybe.numbers('extra turn while misted'),
  loose: maybe.flag('floats on purpose; silences the warning'),
  soft: maybe.flag('bends with the body instead of riding stiffly on it: shirts, belly patches, belts'),
  chain: maybe.number('number of joints along a long part: tails, capes, ribbons'),
  wave: maybe.move('movement of a chain'),
  deform: maybe.data('list of deformers, see "Deformers"'),
  parts: maybe.parts('group: children are placed relative to this node'),
  gone: maybe.flag('with "extends": removes the part'),
};

export const FACE: Arguments = {
  on: maybe.data('id of the part that carries the face ("body" when left out), or a list'),
  x: maybe.number('middle of the face, for creatures that look to the side'),
  y: maybe.number('height of the eyes; measured on the head when left out'),
  gap: maybe.number('distance between the eyes'),
  eyes: maybe.number('1 = one single eye, at "x"'),
  wink: maybe.number('one eye stays closed: -1 = the left one in the picture, 1 = the right one'),
  roll: maybe.number('turns the whole face in degrees'),
  yaw: maybe.number('the face is pressed on from the side, in degrees'),
  pitch: maybe.number('the face is pressed on from above'),
  eye: maybe.data('kind of eye or {"kind", "size", "iris", ...}, see "Eyes"'),
  skin: maybe.color(
    'colour of the lids and of the shade around closed eyes; when left out, that of the part on which each eye lies',
  ),
  tongue: maybe.color('colour of the tongue, lips and sound bars'),
  mouth: maybe.data('kind of mouth, false for beaks and snouts that bring their own'),
  happy: maybe.text('mouth while happy, "open" when left out'),
  sad: maybe.text('mouth while misted, "frown" when left out'),
  calm: maybe.text('mouth while asleep, "tiny" when left out'),
  mouthX: maybe.number('moves the mouth sideways'),
  mouthY: maybe.number('height of the mouth, measured from the eyes'),
  mouthSize: maybe.number('half width of the mouth'),
  mouthRoll: maybe.number('degrees'),
  line: maybe.number('width of the mouth line, measured in half mouths; 0.14 when left out'),
  blush: maybe.data('colour of the cheeks, false for none'),
  blushX: maybe.number('distance of the cheeks from the middle'),
  blushY: maybe.number('height of the cheeks, measured from the eyes'),
  blushSize: maybe.number('radius of the cheeks'),
  blushKind: arg.choice('soft', ['soft', 'lines', 'freckles'], 'soft, lines, or freckles'),
};

export const EYE: Arguments = {
  kind: maybe.text('one of the kinds below'),
  size: maybe.number('radius; about 0.13 for a head that is one unit wide'),
  iris: maybe.color('colour of the iris, or of a button'),
  ink: maybe.color('colour of the pupil; a very dark tone of the creature looks best'),
  glow: maybe.color('light in the lower half of the eye'),
  chalk: maybe.color('lines of closed eyes and brows on a dark painted place; a dark part gets light ones by itself'),
  dy: maybe.number('the right eye sits higher by this much'),
  odd: maybe.number('size of the right eye compared to the left one'),
  roll: maybe.number('turns the eyes in degrees'),
  dome: maybe.number('how far the eyes bulge'),
  hug: maybe.number('how closely they follow the skin, 0..1'),
  shape: maybe.data(
    'changes to the kind, for example {"lid": 0.3}. {"brow": false}: no painted brows in any mood, for creatures with brows that you built; the kit part "brows" does it by itself',
  ),
};

export const STICKER: Arguments = {
  on: maybe.text('id of the part it is glued to, "body" when left out'),
  at: maybe.numbers('[x, y] seen from the front'),
  size: maybe.numbers('[width, height]'),
  c: maybe.color('background; without it only the paint is visible'),
  paint: maybe.paint('list of paint layers'),
  yaw: maybe.number('pressed on from the side, in degrees'),
  pitch: maybe.number('pressed on from above'),
  roll: maybe.number('degrees'),
  lift: maybe.number('distance from the skin'),
  res: maybe.number('segments'),
  hug: maybe.number('how closely it follows the skin'),
};

export const LIFE: Arguments = {
  breath: maybe.number('strength of breathing, 1 = normal; 0 for stone and metal'),
  sway: maybe.number('strength of swaying'),
  hop: maybe.number('height of the happy hop, 0.34 = normal'),
  speed: maybe.number('0.8 = heavy and calm, 1.2 = nervous'),
  float: maybe.number(
    'hovers instead of standing: nothing of it ever gets nearer to the ground than this, except what is on the bone "ground"; it swings by 0.4 of it',
  ),
};

export const LOOK: Arguments = {
  id: maybe.text('species id, the same as the file name'),
  name: maybe.text('working title'),
  memory: maybe.text('the idea in one sentence, for people'),
  extends: maybe.text('id of the recipe this one starts from'),
  pal: maybe.data('palette: letters and colours'),
  mat: maybe.finish('finish of all parts without their own'),
  parts: maybe.data('the body first, then everything it wears'),
  face: maybe.data('the face'),
  faces: maybe.data('list of more faces for things with several characters'),
  stickers: maybe.data('list of flat pictures on the skin'),
  spine: maybe.numbers('[from, to] heights between which the body bends; found by itself'),
  pose: maybe.data('resting position: {"head": [nod, turn, tilt], "armR": [x, y, z]}'),
  life: maybe.data('character of the motion'),
  detail: maybe.number(
    'the factory finds the finest that fits; 1 or less = no finer than this, more than 1 = so many times the usual triangles, only for the few things that people stand in front of, like wells',
  ),
  yaw: maybe.number('turn in the portrait, -18 = normal'),
  portrait: maybe.data('another moment for the sticker of the album: {"clip": "happy", "at": 0.3, "face": "happy"}'),
  height: maybe.number('height in metres, when rarity and stage give the wrong one'),
  meant: maybe.texts(
    'warnings that you have looked at and want like that, word for word and without the advice behind them: ["beak covers 40 % of the eye"]; they come back when a number changes by more than a quarter',
  ),
};

export const DEFORMER_WORDS: Record<string, { about: string; args: string; example: unknown[] }> = {
  bend: {
    about: 'bends the part over its height; axis "z" = sideways, "x" = forwards',
    args: 'degrees, axis, from 0..1, to 0..1',
    example: ['bend', 25, 'z'],
  },
  taper: { about: 'makes the upper end smaller or larger', args: 'factor or [x, z], power', example: ['taper', 0.7] },
  bulge: {
    about: 'swells or pinches it around a height',
    args: 'amount, height 0..1, width 0..1',
    example: ['bulge', 0.15, 0.4, 0.4],
  },
  twist: { about: 'turns the upper end against the lower one', args: 'degrees', example: ['twist', 30] },
  lump: {
    about: 'makes it organic: stones, dough, hand-made things',
    args: 'amount, frequency, seed',
    example: ['lump', 0.04, 2.2, 7],
  },
  crumple: {
    about: 'straight folds all over: crumpled paper, foil, hewn stone, ice',
    args: 'height, how many, seed, roundness of the folds',
    example: ['crumple', 0.06, 14, 3, 0.05],
  },
  crinkle: {
    about: 'flat facets with sharp folds between them: a ball of crumpled paper, a cut stone',
    args: 'height of the folds, how many corners, seed, share 0..1',
    example: ['crinkle', 0.14, 70, 3],
  },
  sit: {
    about: 'flattens the underside so that it sits on the ground',
    args: 'height 0..1, softness',
    example: ['sit', 0.15],
  },
  lean: { about: 'pushes the upper part sideways and forwards', args: 'x, z, power', example: ['lean', 0.1, 0.05] },
  curl: {
    about: 'curls a flat part along its height towards the viewer; negative = away',
    args: 'radius',
    example: ['curl', 0.5],
  },
  wrap: { about: 'bends a flat part around a pole', args: 'radius', example: ['wrap', 0.6] },
  wave: { about: 'ripples a flat part', args: 'height, number of waves, phase, axis', example: ['wave', 0.03, 2] },
  dent: {
    about: 'pushes the front in inside an ellipse: seats, screens, bowls',
    args: '[x, y], [radius x, radius y], depth',
    example: ['dent', [0, 0.1], [0.3, 0.2], 0.08],
  },
  drip: {
    about: 'lets the lower rim run down in uneven tongues: icing, candle wax, slime',
    args: 'length, how many, seed',
    example: ['drip', 0.14, 7, 3],
  },
  scale: { about: 'stretches it', args: 'factor or [x, y, z]', example: ['scale', [1, 1.2, 0.8]] },
};

export const OUTLINE_WORDS: Record<string, string> = {
  circle: 'circle or ellipse',
  rect: 'rectangle with round corners ("radius")',
  cushion: 'pillow with four pulled corners ("pinch")',
  heart: 'heart',
  star: 'star ("points", "inner", "blunt")',
  leaf: 'leaf or eye shape ("belly")',
  drop: 'drop, tip at the top',
  flower: 'flower ("petals", "notch")',
  fluke: 'tail of a whale, root at the bottom',
  wing: 'round insect wing, root at the bottom',
  diamond: 'kite or gem ("mid", "radius")',
  shield: 'coat of arms',
  cloud: 'cloud ("puffs", "seed")',
  spark: 'spark with four points',
  petal: 'petal with a small notch, root at the bottom',
  egg: 'egg, wide end at the bottom',
  pear: 'pear or bell',
  ray: 'pointed ray or thorn, root at the bottom',
  plate: 'back plate of a dinosaur, root at the bottom',
  feather: 'feather with two cuts, for long narrow parts',
  shell: 'scallop ("petals")',
  gear: 'cog wheel ("points", "inner")',
  burst: 'bottle cap, seal, sun ("points", "inner")',
  arch: 'door or window with a round top',
  bread: 'slice of bread',
  fish: 'fish that swims to the left',
  bolt: 'lightning',
  arrow: 'arrow that points up',
  plus: 'cross ("inner")',
  bubble: 'speech bubble',
  tag: 'price tag',
  mitten: 'mitten, thumb on the right',
  butterfly: 'right pair of butterfly wings, root on the left',
  bat: 'right wing of a bat or dragon, root on the left',
  house: 'house with a gable',
  scrap: 'torn piece of paper, pebble, puddle ("seed")',
  puzzle: 'jigsaw piece ("knobs"), for "cutout"; pieces of one size fit together 0.6 of it apart',
  moon: 'crescent, only as a paint icon; use the kit part "moon" for a solid one',
};

export const MOVE_WORDS: Record<string, { about: string; example: unknown[] }> = {
  sway: {
    about: 'swings softly and lags behind when the body moves; for ears, antennas, tails',
    example: ['sway', 8, 0.5],
  },
  dangle: { about: 'hangs and swings with every step; for bells, tassels, keys', example: ['dangle', 10, 0.6] },
  wag: { about: 'wags in fits, faster when happy; for tails', example: ['wag', 18, 2.2] },
  flap: { about: 'beats evenly; for wings', example: ['flap', 16, 1.4] },
  spin: { about: 'turns round and round; for propellers, wheels, reels, keys', example: ['spin', 0, 0.3, 0, 2] },
  bob: { about: 'floats up and down by "amount" units; for things that hover', example: ['bob', 0.03, 0.4] },
  pulse: { about: 'grows and shrinks by a share; for hearts, lights, jelly', example: ['pulse', 0.05, 0.5] },
  hopper: { about: 'is thrown up a little when the body jumps; for lids and loose hats', example: ['hopper', 0.6] },
  flicker: { about: 'burns; for flames', example: ['flicker', 0.12] },
};
