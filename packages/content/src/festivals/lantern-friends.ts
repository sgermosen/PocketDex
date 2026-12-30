/** Festival 2. Album numbers 325-328. */
import type { EventDef } from '@game/core';
import { family, inFestival, legend, single } from '../define.ts';

export const species = inFestival('lantern-friends', 325, [
  // ------------------------------------------------------------ the friendship note
  ...family({ element: 'shine', mood: 'scared', seal: 'heart', treat: 'rice-ball', ring: 0, build: 'bright' }, [
    {
      id: 'crumplet', name: 'Crumplet', tint: ['#f5ecd9', '#f0788c'],
      moment: 'Born in the paper bin, as the fourth try of a very short note: "Do you want to be my friend?"',
      mischief: 'Smooths itself flat, reads itself, turns pink and crumples up again.',
      gift: 'Makes you brave enough to hand it over, wrinkles and all.',
      wish: ['breeze', 'Fold the note into a paper plane, and it delivers itself.'],
      askTogether: 'How do you ask somebody to be your friend?',
      trick: ['shrink', 'Crumple Up'],
    },
    {
      id: 'glowrinkle', name: 'Glowrinkle', tint: ['#ffb648', '#e0483e'], mood: 'silly', ring: 1, daypart: 'dusk',
      moment: 'Born the evening the answer came: "Yes! I thought you would never ask." The note became a lantern.',
      mischief: 'Reads the answer out loud to the whole street. Twice. With feeling.',
      gift: 'Shines brightest where it was crumpled most.',
      wish: ['tune', 'Twice out loud? The third time, the whole street sings it!'],
      askTogether: 'What is the nicest thing a friend ever said to you?',
      trick: ['float', 'Up and Aglow'], needs: { when: 'together' },
    },
  ]),
  // ------------------------------------------------------------ the quarrel
  ...single({ element: 'cozy', mood: 'grumpy', seal: 'circle', treat: 'lemon-drop', ring: 1, build: 'sturdy' }, {
    id: 'sorrito', name: 'Sorrito', tint: ['#e7c389', '#5f9e57'],
    moment: 'Born from a sorry, wrapped in three excuses, two sighs and one "But you started it!"',
    mischief: 'Says sorry to the floor, to the door and to the fridge. To everybody but you.',
    gift: 'Unrolls until only the small warm word in the middle is left.',
    wish: ['bloom', 'Flowers say sorry, too. And without any "but"!'],
    askTogether: 'How can you say sorry without any words?',
    trick: ['puff', 'Let Off Steam'],
  }),
  // ------------------------------------------------------------ making up
  ...legend({ element: 'frost', mood: 'gloomy', seal: 'infinity', treat: 'apple-slice', ring: 1, build: 'sturdy' }, {
    id: 'sitabit', name: 'Sitabit', tint: ['#8fc3e6', '#ff9f45'],
    moment: 'Born on a cold bench, when somebody who was still cross moved over. Only a little. It was enough.',
    mischief: 'Sits in the sun with frost on its knees and says that it prefers to be alone.',
    gift: 'Has room for two friends and two lanterns. The quarrel has to stand.',
    wish: ['play', 'A seesaw only works when the other one sits down, too.'],
    askTogether: 'Where is our best place for a good talk?',
    trick: ['snowfall', 'First Thaw'],
  }),
]);

export const festival: EventDef = {
  id: 'lantern-friends',
  name: 'Lantern Friends',
  tagline: 'For old friends, new friends and friends who are not talking right now',
  description: 'Paper lanterns sway between the houses, and every pocket hides a folded note. Three weeks for asking, for answering, and for being the one who says sorry first.',
  window: { start: '02-01', end: '02-21' },
  theme: { icon: 'lantern', sky: ['#3a2a66', '#ff9a6b'], accent: '#ffb648', particles: 'fireflies' },
  species: species.map((s) => s.id),
  spawnShare: 0.3,
  quests: [
    { id: 'lf-1', tier: 'event', order: 1, eventId: 'lantern-friends', title: 'A Very Short Note', text: 'Draw 2 heart ribbons. A heart says most of it.', objective: { kind: 'ribbon', count: 2, seal: 'heart' }, rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'rice-ball', qty: 3 }] },
    { id: 'lf-2', tier: 'event', order: 2, eventId: 'lantern-friends', title: 'Carry It Over Yourself', text: 'Go for a walk. The best notes travel on foot.', objective: { kind: 'walk', meters: 800 }, rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'firefly-jar', qty: 2 }] },
    { id: 'lf-3', tier: 'event', order: 3, eventId: 'lantern-friends', title: 'What Does the Other One Need?', text: 'Find the soft spot 3 times. It is fine to ask.', objective: { kind: 'softspot', count: 3 }, rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'story-lamp', qty: 1 }] },
    { id: 'lf-4', tier: 'event', order: 4, eventId: 'lantern-friends', title: 'You First. No, You.', text: 'Do 4 things together. Somebody has to begin.', objective: { kind: 'together', count: 4 }, rewards: [{ type: 'buttons', amount: 120 }, { type: 'cosmetic', id: 'lantern-paper' }] },
    { id: 'lf-5', tier: 'event', order: 5, eventId: 'lantern-friends', title: 'Room on the Bench', text: 'Help 5 festival Brumigos. Then sit down for a bit.', objective: { kind: 'purify', count: 5, eventId: 'lantern-friends' }, rewards: [{ type: 'buttons', amount: 200 }, { type: 'meet', speciesId: 'sitabit' }] },
  ],
  bonus: { hearts: 1.5 },
};
