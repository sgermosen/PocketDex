/** Festival 10. Album numbers 357-360. */
import type { EventDef } from '@game/core';
import { family, inFestival, legend, single } from '../define.ts';

export const species = inFestival('harvest-thanks', 357, [
  // ------------------------------------------------------------ what do we say?
  ...family({ element: 'bloom', mood: 'silly', seal: 'circle', treat: 'strawberry', ring: 0, build: 'zippy' }, [
    {
      id: 'pleasket', name: 'Pleasket', tint: ['#dcae72', '#d5283f'], rarity: 'uncommon',
      moment: 'Born at the market, from a free cherry. "And what do we say?" asked a grown-up. The answer was: "More!"',
      mischief: 'Holds itself out at every stall and looks very, very empty.',
      gift: 'Asks for you when you are too shy to ask. It even says please.',
      wish: ['sweet', 'And what do we say? "More!" And what else? "More, please!"'],
      askTogether: 'Which words work like magic at our home?',
      trick: ['juggle', 'More, More, More'],
    },
    {
      id: 'thanket', name: 'Thanket', tint: ['#7b4a86', '#f08c2c'], rarity: 'epic', mood: 'curious', seal: 'heart', treat: 'rice-ball', ring: 1, build: 'sturdy',
      moment: 'Born the day a thank-you came all by itself, and a grown-up had to sit down for a moment.',
      mischief: 'Thanks everybody for everything: the bus, the rain, the sock, the other sock.',
      gift: 'Finds the small thing you did today that nobody noticed, and says thank you for it.',
      wish: ['cozy', 'Two warm socks answer: "You are welcome." "You are welcome."'],
      askTogether: 'Who would be really surprised to get a thank-you from us?',
      trick: ['stars', 'Thank You, Other Sock'], needs: { hearts: 3, thread: 200 },
    },
  ]),
  // ------------------------------------------------------------ the round moon
  ...single({ element: 'shine', mood: 'shy', seal: 'moon', treat: 'cheese-moon', ring: 1, daypart: 'dusk', build: 'bright' }, {
    id: 'moondesto', name: 'Moondesto', tint: ['#ffe58c', '#c9573f'], rarity: 'rare',
    moment: 'Born when the biggest moon of the year rose over the roofs and was a tiny white dot in every photo.',
    mischief: 'Hides from every phone behind a chimney that is much too thin for it.',
    gift: 'Is still there when the phone is back in the pocket, and ten times as big.',
    wish: ['splash', 'In the photo it is a dot. In a puddle it is the whole moon.'],
    askTogether: 'What have you seen that does not fit into a photo?',
    trick: ['shrink', 'Tiny White Dot'],
  }),
  // ------------------------------------------------------------ full tables
  ...legend({ element: 'pebble', mood: 'gloomy', seal: 'infinity', treat: 'corn-cake', ring: 0, build: 'sturdy' }, {
    id: 'casserondo', name: 'Casserondo', tint: ['#23868a', '#f6d9a3'],
    moment: 'Born from the dish that goes back and forth between two doors and has never once come home empty.',
    mischief: 'Rings at both doors, because nobody knows any more whose dish it is. Not even the dish.',
    gift: 'Goes away full and comes back full, just like the moon.',
    wish: ['play', 'There, back, there, back: it is ping-pong with a casserole.'],
    askTogether: 'What would you put into the dish before we take it back?',
    trick: ['split', 'Half for Next Door'],
  }),
]);

export const festival: EventDef = {
  id: 'harvest-thanks',
  name: 'Harvest of Thanks',
  tagline: 'No dish goes home empty',
  description: 'The moon is as round as a plate, and every plate is full. Two weeks for saying thank you: with a note, with a pie, or by washing up without being asked.',
  window: { start: '09-12', end: '09-28' },
  theme: { icon: 'full-moon', sky: ['#74375a', '#f7b54e'], accent: '#d9822b', particles: 'leaves' },
  species: species.map((s) => s.id),
  spawnShare: 0.3,
  quests: [
    { id: 'ht-1', tier: 'event', order: 1, eventId: 'harvest-thanks', title: 'What Do We Say?', text: 'Help 2 festival Brumigos. One of them will say: "More!"', objective: { kind: 'purify', count: 2, eventId: 'harvest-thanks' }, rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'strawberry', qty: 3 }] },
    { id: 'ht-2', tier: 'event', order: 2, eventId: 'harvest-thanks', title: 'The Children’s Table', text: 'Give 6 treats. The small table is always the loudest.', objective: { kind: 'feed', count: 6 }, rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'seed-small', qty: 1 }] },
    { id: 'ht-3', tier: 'event', order: 3, eventId: 'harvest-thanks', title: 'Thank You for the Lovely... Er', text: 'Open 1 dream seed. Then say thank you, whatever it is.', objective: { kind: 'hatch', count: 1 }, rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'picnic-blanket', qty: 1 }] },
    { id: 'ht-4', tier: 'event', order: 4, eventId: 'harvest-thanks', title: 'Take the Dish Back', text: 'Go for a walk. Bring somebody something. It may be small.', objective: { kind: 'walk', meters: 1000 }, rewards: [{ type: 'buttons', amount: 120 }, { type: 'cosmetic', id: 'hat-leaf-wreath' }] },
    { id: 'ht-5', tier: 'event', order: 5, eventId: 'harvest-thanks', title: 'Something Warm on the Stairs', text: 'Help 5 festival Brumigos. It smells of pie, and it is coming closer.', objective: { kind: 'purify', count: 5, eventId: 'harvest-thanks' }, rewards: [{ type: 'buttons', amount: 200 }, { type: 'meet', speciesId: 'casserondo' }] },
  ],
  bonus: { buttons: 1.5 },
};
