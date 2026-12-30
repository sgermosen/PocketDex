/** Festival 7. Album numbers 345-348. */
import type { EventDef } from '@game/core';
import { family, inFestival, legend, single } from '../define.ts';

export const species = inFestival('moon-journey', 345, [
  // ------------------------------------------------------------ the cardboard rocket
  ...family({ element: 'play', mood: 'jumpy', seal: 'triangle', treat: 'popcorn', ring: 0 }, [
    {
      id: 'boxtimist', name: 'Boxtimist', tint: ['#c89b66', '#e5533f'], rarity: 'uncommon',
      moment: 'Born ten minutes after the big present was unpacked, when everybody was playing with the box.',
      mischief: 'Sits in the hall, says "I am a rocket" and waits for take-off.',
      gift: 'Is sure that it will work. That is already half a rocket.',
      wish: ['cozy', 'Put a cushion inside, and this rocket flies first class!'],
      askTogether: 'What can an empty box turn into?',
      trick: ['backflip', 'Test Flight'],
    },
    {
      id: 'cartonaut', name: 'Cartonaut', tint: ['#f0f3f8', '#e9573f'], rarity: 'epic', mood: 'scared', ring: 2, build: 'zippy',
      moment: 'Born at the word "zero", when the colander was a helmet and the sofa was far, far below.',
      mischief: 'Calls Earth every two minutes. Earth has to bring biscuits.',
      gift: 'Has a second seat for a grown-up. The knees go next to the ears.',
      wish: ['bloom', 'Carpet to Earth: we have found a flower. There is life here!'],
      askTogether: 'Where should our rocket land first?',
      trick: ['fireworks', 'Sofa to Moon'], needs: { hearts: 3, thread: 200, item: 'moon-button' },
    },
  ]),
  // ------------------------------------------------------------ courage
  ...single({ element: 'sweet', mood: 'scared', seal: 'zigzag', treat: 'strawberry', ring: 1, build: 'sturdy' }, {
    id: 'bravelly', name: 'Bravelly', tint: ['#a3d63c', '#9fe0e6'], rarity: 'rare',
    moment: 'Born on the ladder of the big slide, from two knees like jelly that went up anyway.',
    mischief: 'Stands at the top and lets everybody else go first. The twins, the baby, a pigeon.',
    gift: 'Wobbles next to you all the way up. Two wobbles make one brave.',
    wish: ['breeze', 'The pigeon is back. It says: only wind, and it tickles!'],
    askTogether: 'What did you do even though your knees were shaking?',
    trick: ['dance', 'Brave Wobble'],
  }),
  // ------------------------------------------------------------ looking up
  ...legend({ element: 'dream', mood: 'curious', seal: 'moon', treat: 'rice-ball', daypart: 'night', build: 'bright' }, {
    id: 'moonalong', name: 'Moonalong', tint: ['#f2e6bf', '#5560c0'],
    moment: 'Born in the back seat, when somebody looked out and said: "The moon is coming home with us!"',
    mischief: 'Follows every car at the same time and gets dizzy at roundabouts.',
    gift: 'Comes all the way home with you, whichever way you walk.',
    wish: ['shine', 'We are home. Leave the light on, the moon is still parking.'],
    askTogether: 'What does the moon see when it looks down at us?',
    trick: ['stars', 'Home With You'],
  }),
]);

export const festival: EventDef = {
  id: 'moon-journey',
  name: 'The Moon’s Journey',
  tagline: 'Every rocket starts in a living room',
  description: 'Boxes become rockets, knees shake a little, and everybody looks up. On some evenings you could almost believe that the moon is looking back.',
  window: { start: '07-10', end: '07-27' },
  theme: { icon: 'rocket', sky: ['#151b4f', '#7f74d6'], accent: '#f2e6bf', particles: 'stars' },
  species: species.map((s) => s.id),
  spawnShare: 0.3,
  quests: [
    { id: 'mj-1', tier: 'event', order: 1, eventId: 'moon-journey', title: 'A Crew for the Box', text: 'Help 2 festival Brumigos. Helmets on!', objective: { kind: 'purify', count: 2, eventId: 'moon-journey' }, rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'popcorn', qty: 3 }] },
    { id: 'mj-2', tier: 'event', order: 2, eventId: 'moon-journey', title: 'One Small Step, Then Another', text: 'Go for a walk. The moon is only 384,400 kilometres away.', objective: { kind: 'walk', meters: 1000 }, rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'moon-button', qty: 1 }] },
    { id: 'mj-3', tier: 'event', order: 3, eventId: 'moon-journey', title: 'Shaky Knees Are Welcome', text: 'Name 3 feelings at the first try. Astronauts have them too.', objective: { kind: 'feeling', count: 3 }, rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'chime-dream', qty: 1 }] },
    { id: 'mj-4', tier: 'event', order: 4, eventId: 'moon-journey', title: 'Nobody Flies Alone', text: 'Do 3 things together. Somebody has to hold the biscuits.', objective: { kind: 'together', count: 3 }, rewards: [{ type: 'buttons', amount: 120 }, { type: 'cosmetic', id: 'hat-space-helmet' }] },
    { id: 'mj-5', tier: 'event', order: 5, eventId: 'moon-journey', title: 'Look Who Came Along', text: 'Help 5 festival Brumigos. Then look out of the window.', objective: { kind: 'purify', count: 5, eventId: 'moon-journey' }, rewards: [{ type: 'buttons', amount: 200 }, { type: 'meet', speciesId: 'moonalong' }] },
  ],
  bonus: { xp: 1.5 },
};
