/** Everything that fits into the backpack. Icons are drawn by the app from `icon`. */
import type { ElementId, ItemDef } from '@game/core';
import { ELEMENTS } from '@game/core';

const treat = (id: string, name: string, plural: string, description: string, rarity: ItemDef['rarity'] = 'common'): ItemDef => ({
  id,
  name,
  plural,
  description,
  kind: 'treat',
  rarity,
  effect: { type: 'treat', power: 15 },
  icon: id,
});

/** Favourite treats. Every Brumigo has exactly one it cannot resist. */
export const TREATS: ItemDef[] = [
  treat('marshmallow', 'Marshmallow', 'Marshmallows', 'Soft, white, and gone in one bite.'),
  treat('honey-toast', 'Honey Toast', 'Honey Toasts', 'Falls on the honey side. Always.'),
  treat('blueberry', 'Blueberry', 'Blueberries', 'Turns every tongue blue.'),
  treat('popcorn', 'Popcorn', 'Popcorn', 'The noisy kind of snack.'),
  treat('warm-milk', 'Warm Milk', 'Cups of Warm Milk', 'Best with both hands around the cup.'),
  treat('lemon-drop', 'Lemon Drop', 'Lemon Drops', 'Makes the funniest faces.'),
  treat('apple-slice', 'Apple Slice', 'Apple Slices', 'Cut like little boats.'),
  treat('cinnamon-star', 'Cinnamon Star', 'Cinnamon Stars', 'Smells like somebody is home.'),
  treat('mint-leaf', 'Mint Leaf', 'Mint Leaves', 'Breathe in. Brrr!'),
  treat('jam-sandwich', 'Jam Sandwich', 'Jam Sandwiches', 'With the crust cut off, of course.'),
  treat('rice-ball', 'Rice Ball', 'Rice Balls', 'Round, warm, made by hand.'),
  treat('mango-cube', 'Mango Cube', 'Mango Cubes', 'Sunshine you can chew.'),
  treat('strawberry', 'Strawberry', 'Strawberries', 'The first one of the year.'),
  treat('cheese-moon', 'Cheese Moon', 'Cheese Moons', 'Somebody has already taken a bite.'),
  treat('corn-cake', 'Corn Cake', 'Corn Cakes', 'Golden, and just like at grandma’s.'),
  treat('cocoa-drop', 'Cocoa Drop', 'Cocoa Drops', 'For emergencies.'),
];

const CHIME_NAMES: Record<ElementId, string> = {
  cozy: 'Woolly Chime',
  splash: 'Seashell Chime',
  bloom: 'Acorn Chime',
  breeze: 'Feather Chime',
  pebble: 'Pebble Chime',
  frost: 'Icicle Chime',
  zap: 'Copper Chime',
  tune: 'Teaspoon Chime',
  sweet: 'Sugar Chime',
  dream: 'Moon Chime',
  shine: 'Mirror Chime',
  play: 'Bottle-Cap Chime',
};

export const items: ItemDef[] = [
  ...TREATS,

  // Light
  { id: 'firefly-jar', name: 'Firefly Jar', plural: 'Firefly Jars', description: 'Five friendly fireflies hop into your lantern. +5 Light.', kind: 'light', rarity: 'common', effect: { type: 'light', amount: 5 }, icon: 'firefly-jar', dailyCap: 3 },
  { id: 'sun-bottle', name: 'Bottled Sunbeam', plural: 'Bottled Sunbeams', description: 'Bottled last summer. +12 Light.', kind: 'light', rarity: 'rare', effect: { type: 'light', amount: 12 }, icon: 'sun-bottle', dailyCap: 1 },

  // Chimes: call Brumigos while you walk
  { id: 'wind-chime', name: 'Wind Chime', plural: 'Wind Chimes', description: 'Someone new hears it every 90 metres, for half an hour. Keep walking!', kind: 'chime', rarity: 'uncommon', effect: { type: 'chime', minutes: 30, everyMeters: 90 }, icon: 'wind-chime' },
  ...ELEMENTS.map(
    (element): ItemDef => ({
      id: `chime-${element}`,
      name: CHIME_NAMES[element],
      plural: `${CHIME_NAMES[element]}s`,
      description: `Its sound is loved by ${element} Brumigos. Works while you walk, for half an hour.`,
      kind: 'chime',
      rarity: 'rare',
      effect: { type: 'chime', minutes: 30, everyMeters: 100, element },
      icon: `chime-${element}`,
    }),
  ),

  // Mystery seeds are found on walks and never sold
  { id: 'seed-small', name: 'Little Dream Seed', plural: 'Little Dream Seeds', description: 'Plant it, walk 800 metres, say hello.', kind: 'seed', rarity: 'common', effect: { type: 'seed', pool: 'little-dreams', meters: 800 }, icon: 'seed-small' },
  { id: 'seed-bright', name: 'Bright Dream Seed', plural: 'Bright Dream Seeds', description: 'It hums a little. Opens after 1.5 kilometres.', kind: 'seed', rarity: 'uncommon', effect: { type: 'seed', pool: 'bright-dreams', meters: 1500 }, icon: 'seed-bright' },
  { id: 'seed-grand', name: 'Grand Dream Seed', plural: 'Grand Dream Seeds', description: 'Warm to the touch. Opens after 2.5 kilometres.', kind: 'seed', rarity: 'rare', effect: { type: 'seed', pool: 'grand-dreams', meters: 2500 }, icon: 'seed-grand' },

  // Boosts
  { id: 'picnic-blanket', name: 'Picnic Blanket', plural: 'Picnic Blankets', description: 'Friendship grows twice as fast for 30 minutes.', kind: 'boost', rarity: 'uncommon', effect: { type: 'boost', stat: 'hearts', multiplier: 2, minutes: 30 }, icon: 'picnic-blanket', dailyCap: 2 },
  { id: 'story-lamp', name: 'Story Lamp', plural: 'Story Lamps', description: 'You learn twice as much for 30 minutes.', kind: 'boost', rarity: 'uncommon', effect: { type: 'boost', stat: 'xp', multiplier: 2, minutes: 30 }, icon: 'story-lamp', dailyCap: 2 },
  { id: 'silver-thimble', name: 'Silver Thimble', plural: 'Silver Thimbles', description: 'Twice as much thread for 30 minutes.', kind: 'boost', rarity: 'uncommon', effect: { type: 'boost', stat: 'thread', multiplier: 2, minutes: 30 }, icon: 'silver-thimble', dailyCap: 2 },

  // Keepsakes for special Glow-Ups, one from every globe
  { id: 'moon-button', name: 'Moon Button', plural: 'Moon Buttons', description: 'From a coat that has been to many bedtimes.', kind: 'glowup', rarity: 'rare', effect: { type: 'glowup' }, icon: 'moon-button' },
  { id: 'acorn-crown', name: 'Acorn Crown', plural: 'Acorn Crowns', description: 'Whoever wears it is king until lunch.', kind: 'glowup', rarity: 'rare', effect: { type: 'glowup' }, icon: 'acorn-crown' },
  { id: 'river-pearl', name: 'River Pearl', plural: 'River Pearls', description: 'A raindrop that decided to stay.', kind: 'glowup', rarity: 'rare', effect: { type: 'glowup' }, icon: 'river-pearl' },
  { id: 'birthday-candle', name: 'Birthday Candle', plural: 'Birthday Candles', description: 'Still smells of wishes.', kind: 'glowup', rarity: 'rare', effect: { type: 'glowup' }, icon: 'birthday-candle' },
  { id: 'paper-ticket', name: 'Golden Ticket Stub', plural: 'Golden Ticket Stubs', description: 'Admit two. One big, one small.', kind: 'glowup', rarity: 'rare', effect: { type: 'glowup' }, icon: 'paper-ticket' },
  { id: 'tuning-fork', name: 'Tuning Fork', plural: 'Tuning Forks', description: 'Remembers the first note.', kind: 'glowup', rarity: 'rare', effect: { type: 'glowup' }, icon: 'tuning-fork' },
  { id: 'lone-mitten', name: 'Lone Mitten', plural: 'Lone Mittens', description: 'Its twin is on an adventure.', kind: 'glowup', rarity: 'rare', effect: { type: 'glowup' }, icon: 'lone-mitten' },
  { id: 'star-bookmark', name: 'Star Bookmark', plural: 'Star Bookmarks', description: 'Marks the best page.', kind: 'glowup', rarity: 'rare', effect: { type: 'glowup' }, icon: 'star-bookmark' },

  // Helpers
  { id: 'looking-glass', name: 'Looking Glass', plural: 'Looking Glasses', description: 'See Brumigos from much farther away for 15 minutes.', kind: 'finder', rarity: 'uncommon', effect: { type: 'finder', radiusM: 340, minutes: 15 }, icon: 'looking-glass' },
  { id: 'memory-lantern', name: 'Memory Lantern', plural: 'Memory Lanterns', description: 'Calls a festival Brumigo you have not met yet, whatever the season.', kind: 'memory', rarity: 'rare', effect: { type: 'memory' }, icon: 'memory-lantern', dailyCap: 2 },

  // For days when you cannot go out. One ride a week is free.
  { id: 'cloud-ride', name: 'Cloud Ride', plural: 'Cloud Rides', description: 'A Brumigo from the edge of the globe floats over to visit you.', kind: 'ride', rarity: 'rare', effect: { type: 'ride', ring: 2 }, icon: 'cloud-ride', dailyCap: 2 },
  { id: 'lantern-key', name: 'Lantern Key', plural: 'Lantern Keys', description: 'Opens the walking goal of your current stage. For rainy weeks.', kind: 'gate', rarity: 'rare', effect: { type: 'gate' }, icon: 'lantern-key', dailyCap: 1 },
];
