/** Festival 1. Album numbers 321-324. The reference for every other festival file. */
import type { EventDef } from '@game/core';
import { family, inFestival, legend, single } from '../define.ts';

export const species = inFestival('home-lights', 321, [
  ...family({ element: 'shine', mood: 'grumpy', seal: 'spiral', treat: 'cinnamon-star', ring: 0, build: 'zippy' }, [
    {
      id: 'knotlight', name: 'Knotlight', tint: ['#2f7d5b', '#ffd873'],
      moment: 'Born in a box in January, when the string of lights was put away "nice and tidy".',
      mischief: 'Ties itself into a new knot whenever you look away.',
      gift: 'Glows bulb by bulb, once somebody has been patient with it.',
      wish: ['play', 'It ties a knot, you untie it. That makes one all!'],
      askTogether: 'What is easier when we do it slowly?',
      trick: ['sparks', 'Untangle'],
    },
    {
      id: 'tanglebright', name: 'Tanglebright', tint: ['#c8403c', '#ffe9a0'], seal: 'wave',
      moment: 'Born when it was finally hung up, crooked, and everybody said: "Leave it. It is perfect."',
      mischief: 'One bulb is out. It will not say which one.',
      gift: 'Turns any balcony into a place where people look up.',
      wish: ['bloom', 'Put a flower where the bulb is out. Now it looks planned.'],
      askTogether: 'Which lights in our street do you like best?',
      trick: ['rainbow', 'All At Once'], needs: { when: 'night' },
    },
  ]),
  ...single({ element: 'breeze', mood: 'jumpy', seal: 'star', treat: 'jam-sandwich', ring: 1, daypart: 'dusk', build: 'zippy' }, {
    id: 'latecomet', name: 'Latecomet', tint: ['#4a6fd1', '#ffe08a'], rarity: 'rare',
    moment: 'Born from the guest who always comes last, with snow on the coat and a present without a name.',
    mischief: 'Texts "Almost there!" from the other side of the sky.',
    gift: 'Arrives exactly when the party needs new energy.',
    wish: ['frost', 'Snow on its coat! So it really was almost there.'],
    askTogether: 'Who is always late, and why do we love them anyway?',
    trick: ['fireworks', 'Grand Arrival'],
  }),
  ...legend({ element: 'cozy', mood: 'gloomy', seal: 'heart', treat: 'marshmallow', ring: 0, build: 'sturdy' }, {
    id: 'hearthold', name: 'Hearthold', tint: ['#8c3f35', '#ffb35c'],
    moment: 'Born from the light that stays on for whoever is still on the way.',
    mischief: 'Sets one plate too many and waits by the door.',
    gift: 'Makes room. There is always a chair and something warm.',
    wish: ['tune', 'Who is singing on the stairs? So that plate was for you!'],
    askTogether: 'Who would you like to leave a light on for?',
    trick: ['glow', 'Come In'],
  }),
]);

export const festival: EventDef = {
  id: 'home-lights',
  name: 'Festival of Home Lights',
  tagline: 'A light for everyone who is still on the way',
  description: 'Candles, balconies, windows. For three weeks the globes glow a little warmer, and somebody is always just about to arrive.',
  window: { start: '12-15', end: '01-07' },
  theme: { icon: 'candle', sky: ['#1f2a5c', '#f2a65a'], accent: '#ffcf6b', particles: 'stars' },
  species: species.map((s) => s.id),
  spawnShare: 0.3,
  quests: [
    { id: 'hl-1', tier: 'event', order: 1, eventId: 'home-lights', title: 'Light in the Window', text: 'Go for a walk and look for lights in windows.', objective: { kind: 'walk', meters: 800 }, rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'cinnamon-star', qty: 3 }] },
    { id: 'hl-2', tier: 'event', order: 2, eventId: 'home-lights', title: 'Patience, Please', text: 'Help 2 festival Brumigos.', objective: { kind: 'purify', count: 2, eventId: 'home-lights' }, rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'wind-chime', qty: 1 }] },
    { id: 'hl-3', tier: 'event', order: 3, eventId: 'home-lights', title: 'Set the Table', text: 'Give 6 treats.', objective: { kind: 'feed', count: 6 }, rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'picnic-blanket', qty: 1 }] },
    { id: 'hl-4', tier: 'event', order: 4, eventId: 'home-lights', title: 'Many Hands', text: 'Do 4 things together.', objective: { kind: 'together', count: 4 }, rewards: [{ type: 'buttons', amount: 120 }, { type: 'cosmetic', id: 'ribbon-candlelight' }] },
    { id: 'hl-5', tier: 'event', order: 5, eventId: 'home-lights', title: 'Somebody Is at the Door', text: 'Help 5 festival Brumigos. Who could it be?', objective: { kind: 'purify', count: 5, eventId: 'home-lights' }, rewards: [{ type: 'buttons', amount: 200 }, { type: 'meet', speciesId: 'hearthold' }] },
  ],
  bonus: { hearts: 1.5 },
};
