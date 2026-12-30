/** Festival 11. Album numbers 361-364. */
import type { EventDef } from '@game/core';
import { family, inFestival, legend, single } from '../define.ts';

export const species = inFestival('kind-masks', 361, [
  // ------------------------------------------------------------ the tomato
  ...family({ element: 'play', mood: 'scared', seal: 'triangle', treat: 'popcorn', ring: 0, build: 'balanced' }, [
    {
      id: 'costumato', name: 'Costumato', tint: ['#e2352c', '#4fa347'], rarity: 'uncommon',
      moment: 'Born at bedtime, from the words: "By the way, tomorrow I have to be a tomato."',
      mischief: 'Needs green felt at ten at night, when every shop is closed.',
      gift: 'Proves that a red sheet, two cushions and somebody who loves you make one good tomato.',
      wish: ['shine', 'There is still a light on. Somebody loves this tomato.'],
      askTogether: 'If you had to be a vegetable tomorrow, which one would you be?',
      trick: ['spin', 'Front Only, Please'],
    },
    {
      id: 'tomanorak', name: 'Tomanorak', tint: ['#28599e', '#f0483a'], rarity: 'epic', mood: 'grumpy', seal: 'zigzag', treat: 'cocoa-drop', ring: 1, build: 'sturdy',
      moment: 'Born on a cold evening, when the tomato had to wear its winter coat and everybody asked: "What are you?"',
      mischief: 'Explains at every door: "I am not a sofa. I am a tomato in an anorak."',
      gift: 'Lets you be somebody else for one evening and brings you home as yourself.',
      wish: ['bloom', 'Have you ever seen a sofa with a flower on its head?'],
      askTogether: 'If nobody could recognise you for one day, what would you do?',
      trick: ['peekaboo', 'Coat Off, Ta-Da!'], needs: { hearts: 3, thread: 200, when: 'walked1km' },
    },
  ]),
  // ------------------------------------------------------------ soup
  ...single({ element: 'cozy', mood: 'sleepy', seal: 'spiral', treat: 'cinnamon-star', ring: 1, build: 'bright' }, {
    id: 'ladleship', name: 'Ladleship', tint: ['#ee8a27', '#f4e6c8'], rarity: 'rare',
    moment: 'Born on the fourth day of pumpkin soup, when somebody asked very politely for something else.',
    mischief: 'Comes back every evening under a new name. Tonight she is "Golden Surprise".',
    gift: 'Gets better every day. So do people, she says.',
    wish: ['dream', 'Let it dream. Tomorrow it would like to be called pizza.'],
    askTogether: 'What would you call a soup that is made of everything we like?',
    trick: ['puff', 'Soup Again!'],
  }),
  // ------------------------------------------------------------ remembering
  ...legend({ element: 'bloom', mood: 'gloomy', seal: 'heart', treat: 'mint-leaf', ring: 0, build: 'bright' }, {
    id: 'rememberet', name: 'Rememberet', tint: ['#35594a', '#ffab1f'],
    moment: 'Born when somebody small put on Grandpa’s old hat, and everybody laughed and cried a little at once.',
    mischief: 'Slides down over your eyes and smells of peppermint and garden shed.',
    gift: 'Tells the old stories again, and for a moment everybody is at the table.',
    wish: ['tune', 'Hum Grandpa’s song. The hat still knows the second verse.'],
    askTogether: 'What do you do exactly like somebody you love?',
    trick: ['petals', 'Marigold Path'],
  }),
]);

export const festival: EventDef = {
  id: 'kind-masks',
  name: 'Night of Kind Masks',
  tagline: 'Be anybody you like. Just be home for soup.',
  description: 'The postwoman is a cat, the cat is a tiger, and somebody is a tomato. There are marigolds by the door, soup on the stove and stories about the people we miss.',
  window: { start: '10-20', end: '11-03' },
  theme: { icon: 'mask', sky: ['#17474f', '#f8992c'], accent: '#8a56c9', particles: 'petals' },
  species: species.map((s) => s.id),
  spawnShare: 0.3,
  quests: [
    { id: 'km-1', tier: 'event', order: 1, eventId: 'kind-masks', title: 'But Put a Coat On', text: 'Go for a walk. Yes, over the costume. Yes, with a hat.', objective: { kind: 'walk', meters: 800 }, rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'popcorn', qty: 3 }] },
    { id: 'km-2', tier: 'event', order: 2, eventId: 'kind-masks', title: 'Behind the Mask', text: 'Find the soft spot 3 times. Everybody has one under the costume.', objective: { kind: 'softspot', count: 3 }, rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'silver-thimble', qty: 1 }] },
    { id: 'km-3', tier: 'event', order: 3, eventId: 'kind-masks', title: 'Do You Remember...', text: 'Do 3 things together. Begin with an old story about somebody you love.', objective: { kind: 'together', count: 3 }, rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'memory-lantern', qty: 1 }] },
    { id: 'km-4', tier: 'event', order: 4, eventId: 'kind-masks', title: 'Needle, Thread, Ten at Night', text: 'Let your Brumigos grow 3 levels. Stitch by stitch, it turns into a tomato.', objective: { kind: 'levelup', count: 3 }, rewards: [{ type: 'buttons', amount: 120 }, { type: 'cosmetic', id: 'hat-kind-mask' }] },
    { id: 'km-5', tier: 'event', order: 5, eventId: 'kind-masks', title: 'The Good Old Hat', text: 'Help 5 festival Brumigos. Somebody has hung a hat by the door.', objective: { kind: 'purify', count: 5, eventId: 'kind-masks' }, rewards: [{ type: 'buttons', amount: 200 }, { type: 'meet', speciesId: 'rememberet' }] },
  ],
  bonus: { thread: 1.5 },
};
