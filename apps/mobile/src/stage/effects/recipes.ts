/** What sparks, hearts and petals do. Pure data: the numbers are metres, seconds and particles for a creature one metre tall. */
import type { ElementId, TrickId } from '@game/core';
import { ELEMENT_COLOURS } from '../../ui/theme/colours.ts';
import { mixHex } from '../look/moods.ts';
import type { SpriteName } from '../look/sprites.ts';
import type { V3 } from '../math.ts';

export interface Layer {
  sprite: SpriteName;
  /** Two colours are mixed at random. 'main' and 'accent' are taken from whoever does it. */
  colors: [string, string];
  count: number;
  /** Seconds. 0 = everything at once. */
  over?: number;
  life: [number, number];
  /** Width in metres: at the beginning and at the end. */
  size: [number, number];
  /** Where they start: half widths of a box around the middle of the creature. */
  room?: V3;
  /** Same, relative to the feet = 0 and the top of the head = 1. */
  height?: number;
  /** Speed ranges in metres per second. */
  speed: [low: V3, high: V3];
  /** Bang from the middle, metres per second. */
  burst?: number;
  fall?: number;
  /** Degrees they turn while they live. */
  spin?: number;
  /** Shines (adds light) instead of covering. Only light can fade out softly; soft pictures (puff, glow) must shine. */
  shine?: boolean;
}
export type Recipe = Layer[];

const up = (low: number, high: number, aside: number): [V3, V3] => [
  [-aside, low, -aside],
  [aside, high, aside],
];
const drift = (speed: number): [V3, V3] => up(-speed, speed, speed);
const RAINBOW: Array<[string, string]> = [
  ['#ff6b6b', '#ff9f5a'],
  ['#ffd166', '#fff08a'],
  ['#5ad1a0', '#8ee6a8'],
  ['#5aa9ff', '#7cc7ff'],
  ['#b07cff', '#ff8ad8'],
];
/** One layer in every colour of the rainbow. */
const inAllColours = (layer: Omit<Layer, 'colors'>): Recipe =>
  RAINBOW.map((colors) => ({ ...layer, colors, count: Math.ceil(layer.count / RAINBOW.length) }));

export const HEARTS: Recipe = [
  {
    sprite: 'heart',
    colors: ['#ff7a9c', '#ffb3c4'],
    count: 9,
    over: 0.9,
    life: [1.1, 1.7],
    size: [0.1, 0.2],
    room: [0.28, 0.1, 0.2],
    height: 0.95,
    speed: up(0.35, 0.7, 0.14),
    spin: 14,
  },
  {
    sprite: 'spark',
    colors: ['#fff1c9', '#ffd1dd'],
    count: 6,
    over: 0.8,
    life: [0.5, 0.9],
    size: [0.12, 0.02],
    room: [0.35, 0.2, 0.2],
    height: 0.9,
    speed: up(0.1, 0.4, 0.2),
    shine: true,
  },
];
/** Soft clouds add only a little light each, otherwise many of them would end in plain white. */
const CLOUD: [string, string] = ['#6f7ea3', '#8d9ab8'];
const DUST: [string, string] = ['#8c8068', '#a39880'];
export const POOF: Recipe = [
  {
    sprite: 'puff',
    colors: CLOUD,
    count: 12,
    life: [0.45, 0.8],
    size: [0.22, 0.6],
    room: [0.2, 0.2, 0.2],
    height: 0.4,
    speed: drift(0.5),
    burst: 0.8,
    shine: true,
  },
];
export const MIST_PUFF: Recipe = [
  {
    sprite: 'puff',
    colors: ['#5c6f9e', '#7f92c0'],
    count: 18,
    over: 0.5,
    life: [0.9, 1.6],
    size: [0.3, 0.85],
    room: [0.35, 0.3, 0.35],
    height: 0.5,
    speed: up(0.05, 0.5, 0.35),
    burst: 0.5,
    shine: true,
  },
];
/** The big moment: the Mist bursts into light. */
export const TRUE_COLOURS: Recipe = [
  {
    sprite: 'spark',
    colors: ['#ffffff', '#fff0bf'],
    count: 46,
    life: [0.8, 1.7],
    size: [0.2, 0.02],
    room: [0.3, 0.4, 0.3],
    height: 0.55,
    speed: drift(0.9),
    burst: 2.4,
    fall: 0.9,
    shine: true,
  },
  {
    sprite: 'glow',
    colors: ['main', 'accent'],
    count: 30,
    life: [1, 2],
    size: [0.24, 0.05],
    room: [0.3, 0.4, 0.3],
    height: 0.55,
    speed: up(-0.2, 0.9, 0.9),
    burst: 1.7,
    fall: 0.3,
    shine: true,
  },
  {
    sprite: 'puff',
    colors: ['#5f72a0', '#8193bd'],
    count: 16,
    life: [0.7, 1.2],
    size: [0.4, 1.1],
    room: [0.3, 0.3, 0.3],
    height: 0.5,
    speed: drift(1.1),
    burst: 1.6,
    shine: true,
  },
];
/** Once more, without the Mist: it has arrived. */
export const SPARKLE: Recipe = TRUE_COLOURS.slice(0, 2);
export const CONFETTI: Recipe = inAllColours({
  sprite: 'paper',
  count: 110,
  over: 0.7,
  life: [2.2, 3.6],
  size: [0.075, 0.07],
  room: [1.1, 0.1, 0.5],
  height: 2.4,
  speed: up(-0.5, 0.6, 0.7),
  fall: 0.75,
  spin: 700,
});
/** Three seconds of snow in the globe on the table: 0.3 m tall, its glass 0.2 m wide around a middle at 0.124 m. Nothing falls through it. */
export const SNOW: Recipe = [
  {
    sprite: 'flake',
    colors: ['#ffffff', '#e6f3ff'],
    count: 70,
    over: 1.7,
    life: [1.2, 1.4],
    size: [0.05, 0.044],
    room: [0.24, 0.05, 0.24],
    height: 0.82,
    speed: [
      [-0.12, -0.34, -0.12],
      [0.12, -0.22, 0.12],
    ],
    spin: 200,
    shine: true,
  },
  {
    sprite: 'dot',
    colors: ['#ffffff', '#dcecff'],
    count: 130,
    over: 1.9,
    life: [0.9, 1.1],
    size: [0.024, 0.02],
    room: [0.37, 0.04, 0.37],
    height: 0.65,
    speed: [
      [-0.05, -0.24, -0.05],
      [0.05, -0.16, 0.05],
    ],
    shine: true,
  },
];
export const GLOW_UP: Recipe = [
  {
    sprite: 'glow',
    colors: ['#fff3cf', '#ffffff'],
    count: 60,
    over: 1.6,
    life: [0.9, 1.5],
    size: [0.05, 0.22],
    room: [0.7, 0.05, 0.7],
    height: 0,
    speed: up(0.7, 1.4, 0.05),
    shine: true,
  },
  {
    sprite: 'spark',
    colors: ['main', 'accent'],
    count: 36,
    over: 1.8,
    life: [0.6, 1.2],
    size: [0.18, 0.02],
    room: [0.55, 0.6, 0.55],
    height: 0.5,
    speed: up(0.1, 0.8, 0.1),
    shine: true,
  },
];

/** What flies around when an element is at work. */
const ELEMENT_SPRITES: Record<ElementId, SpriteName> = {
  cozy: 'heart',
  splash: 'drop',
  bloom: 'petal',
  breeze: 'leaf',
  pebble: 'crumb',
  frost: 'flake',
  zap: 'spark',
  tune: 'note',
  sweet: 'dot',
  dream: 'star',
  shine: 'spark',
  play: 'paper',
};
/** An element as light: the darker of its colours is lifted so that it can shine. */
export function elementLight(element: ElementId): { main: string; light: string; sprite: SpriteName } {
  const { main, accent } = ELEMENT_COLOURS[element];
  return {
    main: mixHex(main, '#ffffff', 0.18),
    light: mixHex(accent, '#ffffff', 0.45),
    sprite: ELEMENT_SPRITES[element],
  };
}

/** A charm glows around the creature. Nothing is thrown at anybody. */
export function charmRecipe(element: ElementId, effect: 'soft' | 'plain' | 'prickly'): Recipe {
  const { main, light, sprite } = elementLight(element);
  const much = effect === 'soft' ? 1.6 : effect === 'plain' ? 1 : 0.5;
  const colors: [string, string] = effect === 'prickly' ? ['#c9d2e6', '#eef2ff'] : [main, light];
  return [
    {
      sprite,
      colors,
      count: Math.round(22 * much),
      over: 1.3,
      life: [1, 1.7],
      size: [0.1, 0.15],
      room: [0.62, 0.05, 0.62],
      height: 0.04,
      speed: up(0.45, 0.95, 0.08),
      spin: 60,
      shine: sprite === 'spark' || sprite === 'glow',
    },
    {
      sprite: 'glow',
      colors: [light, main],
      count: Math.round(26 * much),
      over: 1.4,
      life: [0.9, 1.6],
      size: [0.2, 0.04],
      room: [0.66, 0.05, 0.66],
      height: 0.02,
      speed: up(0.35, 1.05, 0.05),
      shine: true,
    },
  ];
}

/** What a cheering friend sends out: its element, a few notes and its good mood. power 0-1. */
export function cheerRecipe(element: ElementId, power: number): Recipe {
  const { main, light, sprite } = elementLight(element);
  return [
    {
      sprite: 'note',
      colors: [main, light],
      count: 4 + Math.round(power * 6),
      over: 0.6,
      life: [0.9, 1.4],
      size: [0.11, 0.19],
      room: [0.3, 0.12, 0.2],
      height: 0.9,
      speed: up(0.35, 0.8, 0.3),
      spin: 24,
    },
    {
      sprite,
      colors: [main, light],
      count: 5 + Math.round(power * 9),
      over: 0.5,
      life: [0.8, 1.2],
      size: [0.09, 0.14],
      room: [0.35, 0.25, 0.3],
      height: 0.6,
      speed: up(0.2, 0.9, 0.5),
      burst: 0.7,
      spin: 90,
      shine: sprite === 'spark',
    },
  ];
}
/** The same cheer when it arrives: a warm wind that ruffles everybody. */
export function gustRecipe(element: ElementId, power: number): Recipe {
  const { main, light, sprite } = elementLight(element);
  return [
    {
      sprite: 'streak',
      colors: ['#ffffff', light],
      count: 6 + Math.round(power * 8),
      over: 0.35,
      life: [0.3, 0.55],
      size: [0.35, 0.6],
      room: [0.5, 0.4, 0.4],
      height: 0.55,
      speed: up(0.5, 1.4, 0.3),
      shine: true,
    },
    {
      sprite,
      colors: [main, light],
      count: 6 + Math.round(power * 12),
      life: [0.7, 1.2],
      size: [0.1, 0.07],
      room: [0.25, 0.3, 0.25],
      height: 0.5,
      speed: up(0.1, 0.9, 0.7),
      burst: 1.1,
      fall: 0.8,
      spin: 180,
      shine: sprite === 'spark',
    },
  ];
}

const stars = (count: number, colors: [string, string] = ['#fff3b0', '#ffd34d']): Layer => ({
  sprite: 'star',
  colors,
  count,
  life: [0.8, 1.4],
  size: [0.13, 0.05],
  room: [0.25, 0.25, 0.25],
  height: 0.7,
  speed: up(0.2, 1.2, 0.8),
  burst: 1,
  fall: 1.1,
  spin: 160,
});
const twinkle = (count: number): Layer => ({
  sprite: 'spark',
  colors: ['#ffffff', 'accent'],
  count,
  over: 1,
  life: [0.4, 0.8],
  size: [0.17, 0.02],
  room: [0.45, 0.5, 0.45],
  height: 0.55,
  speed: drift(0.1),
  shine: true,
});

/** The 24 tricks. The clip "trick" moves the body, these things fly around it. */
export const TRICK_EFFECTS: Record<TrickId, Recipe> = {
  spin: [
    {
      sprite: 'streak',
      colors: ['main', '#ffffff'],
      count: 14,
      over: 0.8,
      life: [0.4, 0.7],
      size: [0.2, 0.34],
      room: [0.42, 0.3, 0.42],
      height: 0.4,
      speed: up(0.1, 0.5, 0.2),
      shine: true,
    },
    twinkle(8),
  ],
  backflip: [
    {
      sprite: 'puff',
      colors: DUST,
      count: 10,
      life: [0.5, 0.8],
      size: [0.12, 0.34],
      room: [0.2, 0.02, 0.2],
      height: 0.03,
      speed: up(0, 0.2, 0.8),
      shine: true,
    },
    stars(6),
  ],
  bubbles: [
    {
      sprite: 'bubble',
      colors: ['#dff6ff', '#ffffff'],
      count: 24,
      over: 1.8,
      life: [1.6, 2.6],
      size: [0.08, 0.2],
      room: [0.3, 0.1, 0.25],
      height: 0.7,
      speed: up(0.25, 0.65, 0.25),
      shine: true,
    },
  ],
  hearts: HEARTS,
  fireworks: [
    {
      sprite: 'spark',
      colors: ['#ffd166', '#ffffff'],
      count: 34,
      life: [0.8, 1.3],
      size: [0.2, 0.02],
      height: 1.75,
      speed: drift(0.2),
      burst: 1.7,
      fall: 0.6,
      shine: true,
    },
    {
      sprite: 'glow',
      colors: ['main', 'accent'],
      count: 34,
      life: [0.9, 1.5],
      size: [0.16, 0.03],
      height: 1.75,
      speed: drift(0.3),
      burst: 1.2,
      fall: 0.6,
      shine: true,
    },
  ],
  snowfall: [
    {
      sprite: 'flake',
      colors: ['#ffffff', '#d9efff'],
      count: 40,
      over: 1.8,
      life: [1.6, 2.4],
      size: [0.1, 0.1],
      room: [0.8, 0.05, 0.5],
      height: 1.7,
      speed: up(-0.7, -0.4, 0.12),
      spin: 120,
    },
  ],
  petals: [
    {
      sprite: 'petal',
      colors: ['#ffc2d6', '#fff0f4'],
      count: 32,
      over: 1.6,
      life: [1.5, 2.4],
      size: [0.11, 0.1],
      room: [0.7, 0.1, 0.4],
      height: 1.6,
      speed: up(-0.6, -0.25, 0.3),
      spin: 260,
    },
  ],
  confetti: inAllColours({
    sprite: 'paper',
    count: 60,
    life: [1.4, 2.2],
    size: [0.06, 0.06],
    room: [0.1, 0.1, 0.1],
    height: 0.95,
    speed: up(1.2, 2.4, 0.8),
    fall: 2.4,
    spin: 620,
  }),
  notes: [
    {
      sprite: 'note',
      colors: ['#8f66d6', '#ff8fc4'],
      count: 10,
      over: 1.6,
      life: [1.2, 1.8],
      size: [0.12, 0.2],
      room: [0.35, 0.1, 0.2],
      height: 0.9,
      speed: up(0.3, 0.6, 0.25),
      spin: 24,
    },
    {
      sprite: 'note',
      colors: ['#3aa6d8', '#62cf9e'],
      count: 6,
      over: 1.6,
      life: [1.2, 1.8],
      size: [0.1, 0.16],
      room: [0.35, 0.1, 0.2],
      height: 0.8,
      speed: up(0.3, 0.6, 0.25),
      spin: -24,
    },
  ],
  stars: [stars(16), twinkle(10)],
  puff: POOF,
  split: [
    {
      sprite: 'puff',
      colors: ['main', '#8d9ab8'],
      count: 9,
      life: [0.5, 0.9],
      size: [0.14, 0.42],
      room: [0.55, 0.15, 0.1],
      height: 0.4,
      speed: up(0, 0.2, 0.6),
      shine: true,
    },
    stars(8),
  ],
  grow: [
    {
      sprite: 'ring',
      colors: ['#fff3c9', 'accent'],
      count: 3,
      over: 0.7,
      life: [0.7, 0.9],
      size: [0.5, 1.9],
      height: 0.5,
      speed: drift(0),
      shine: true,
    },
    twinkle(8),
  ],
  shrink: [
    {
      sprite: 'ring',
      colors: ['#ffffff', 'main'],
      count: 3,
      over: 0.7,
      life: [0.7, 0.9],
      size: [1.6, 0.3],
      height: 0.4,
      speed: drift(0),
      shine: true,
    },
    twinkle(8),
  ],
  rainbow: inAllColours({
    sprite: 'glow',
    count: 60,
    over: 1.4,
    life: [0.9, 1.4],
    size: [0.26, 0.12],
    room: [0.75, 0.05, 0.05],
    height: 1.15,
    speed: up(0.1, 0.4, 0.1),
    shine: true,
  }),
  float: [
    {
      sprite: 'puff',
      colors: CLOUD,
      count: 14,
      over: 1.8,
      life: [1, 1.6],
      size: [0.2, 0.5],
      room: [0.35, 0.02, 0.35],
      height: 0.02,
      speed: up(-0.05, 0.08, 0.2),
      shine: true,
    },
  ],
  dance: [
    {
      sprite: 'note',
      colors: ['accent', '#ffffff'],
      count: 8,
      over: 1.8,
      life: [1, 1.5],
      size: [0.12, 0.17],
      room: [0.4, 0.1, 0.2],
      height: 0.95,
      speed: up(0.25, 0.5, 0.2),
      spin: 30,
    },
    twinkle(8),
  ],
  wink: [
    {
      sprite: 'spark',
      colors: ['#ffffff', '#fff2b8'],
      count: 3,
      over: 0.4,
      life: [0.4, 0.6],
      size: [0.34, 0.04],
      room: [0.14, 0.05, 0.02],
      height: 0.82,
      speed: drift(0),
      spin: 40,
      shine: true,
    },
  ],
  sneeze: [
    {
      sprite: 'puff',
      colors: CLOUD,
      count: 14,
      life: [0.5, 0.9],
      size: [0.08, 0.34],
      room: [0.05, 0.05, 0.05],
      height: 0.68,
      speed: [
        [-0.4, -0.2, 0.9],
        [0.4, 0.3, 1.9],
      ],
      shine: true,
    },
    stars(4),
  ],
  juggle: inAllColours({
    sprite: 'dot',
    count: 15,
    over: 1.6,
    life: [0.9, 1.1],
    size: [0.1, 0.1],
    room: [0.3, 0.02, 0.05],
    height: 0.75,
    speed: up(1.6, 2, 0.2),
    fall: 3.9,
  }),
  peekaboo: [
    {
      sprite: 'leaf',
      colors: ['#8fcf6b', '#d6e07a'],
      count: 16,
      life: [0.8, 1.3],
      size: [0.14, 0.12],
      room: [0.2, 0.25, 0.1],
      height: 0.5,
      speed: up(0.2, 1, 0.9),
      burst: 0.8,
      fall: 1.4,
      spin: 300,
    },
  ],
  glow: [
    {
      sprite: 'glow',
      colors: ['#fff0bd', 'accent'],
      count: 12,
      over: 1.2,
      life: [1, 1.5],
      size: [0.6, 1.1],
      room: [0.1, 0.15, 0.1],
      height: 0.5,
      speed: drift(0.05),
      shine: true,
    },
    twinkle(12),
  ],
  splash: [
    {
      sprite: 'drop',
      colors: ['#6cc5f5', '#d9f4ff'],
      count: 34,
      life: [0.6, 1],
      size: [0.09, 0.05],
      room: [0.2, 0.02, 0.2],
      height: 0.05,
      speed: up(1.3, 2.4, 0.9),
      fall: 4.2,
    },
    {
      sprite: 'ring',
      colors: ['#c9f0ff', '#ffffff'],
      count: 2,
      over: 0.3,
      life: [0.6, 0.8],
      size: [0.3, 1.5],
      height: 0.05,
      speed: drift(0),
      shine: true,
    },
  ],
  sparks: [
    {
      sprite: 'spark',
      colors: ['#ffe27a', '#ffffff'],
      count: 40,
      over: 1,
      life: [0.4, 0.8],
      size: [0.18, 0.02],
      room: [0.15, 0.1, 0.15],
      height: 0.85,
      speed: up(0.6, 1.9, 1.1),
      fall: 2.2,
      shine: true,
    },
  ],
};

/** Longest time that anything of the recipe can be seen, in seconds. */
export const lasts = (recipe: Recipe): number =>
  Math.max(...recipe.map((layer) => (layer.over ?? 0) + layer.life[1])) + 0.2;
