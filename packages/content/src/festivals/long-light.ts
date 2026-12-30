/** Festival 6. Album numbers 341-344. */
import type { EventDef } from '@game/core';
import { family, inFestival, legend, single } from '../define.ts';

export const species = inFestival('long-light', 341, [
  // ------------------------------------------------------------ the bonfire
  ...family({ element: 'breeze', mood: 'jumpy', seal: 'spiral', treat: 'marshmallow', ring: 1, build: 'zippy' }, [
    {
      id: 'puffollow', name: 'Puffollow', tint: ['#b7a7b8', '#ff8b3d'],
      moment: 'Born at the bonfire, from the smoke that changes seats every time you do.',
      mischief: 'Sits down next to you. You move. It moves. It thinks you are playing.',
      gift: 'Follows the one it likes best. You may feel honoured.',
      wish: ['tune', 'Smoke always follows the singer. Your turn, Grandpa!'],
      askTogether: 'What always happens to you and never to anybody else?',
      trick: ['sneeze', 'Smoky Sneeze'],
    },
    {
      id: 'smellover', name: 'Smellover', tint: ['#4b7f5c', '#ffb35a'], mood: 'grumpy', seal: 'wave', ring: 0, build: 'sturdy',
      moment: 'Born three days after the bonfire, from a jumper so smoky that it stood up by itself.',
      mischief: 'Climbs out of the laundry basket every night and sleeps between the clean shirts.',
      gift: 'One deep sniff, and the whole evening is back.',
      wish: ['cozy', 'The washing machine can wait. We are still cuddling.'],
      askTogether: 'What do you never want to wash, and why?',
      trick: ['bubbles', 'Almost Washed'], needs: { when: 'walked1km' },
    },
  ]),
  // ------------------------------------------------------------ late games in the street
  ...single({ element: 'zap', mood: 'sleepy', seal: 'triangle', treat: 'jam-sandwich', ring: 1, daypart: 'dusk', build: 'bright' }, {
    id: 'lamppostpone', name: 'Lamppostpone', tint: ['#34406b', '#ffe084'], rarity: 'rare',
    moment: 'Born in the street, when the rule was "Home when the lamps come on" and nobody looked up.',
    mischief: 'Holds both hands over its light and whispers: "I am not on yet."',
    gift: 'Gives you one more round. Then it lights the way home.',
    wish: ['play', 'This is the last round. And then comes the very last one.'],
    askTogether: 'Which game could you play until it gets dark?',
    trick: ['glow', 'Not On Yet'],
  }),
  // ------------------------------------------------------------ the longest and the shortest day
  ...legend({ element: 'shine', mood: 'jumpy', seal: 'circle', treat: 'mango-cube', build: 'zippy' }, {
    id: 'solstilts', name: 'Solstilts', tint: ['#ffab2e', '#2fa8a5'],
    moment: 'Born on the longest day, when the sun put on stilts because it did not want to go to bed.',
    mischief: 'Looks in at your bedroom window and says: "Bed? But it is still light!"',
    gift: 'On the shortest day it climbs down, sits by the fire and keeps you company.',
    wish: ['pebble', 'It is late, and this stone is still warm. The sun sat here.'],
    askTogether: 'What would you do with one extra hour today?',
    trick: ['juggle', 'Juggling Hours'],
  }),
]);

export const festival: EventDef = {
  id: 'long-light',
  name: 'Long Light',
  tagline: 'Long evenings here, long nights there, one fire for all',
  description: 'On one half of the world the sun will not go to bed. On the other half it leaves early. Everywhere somebody lights a fire, and somebody else moves a little closer.',
  window: { start: '06-14', end: '06-30' },
  theme: { icon: 'sun', sky: ['#d9603b', '#ffd27a'], accent: '#ff8b3d', particles: 'dust' },
  species: species.map((s) => s.id),
  spawnShare: 0.3,
  quests: [
    { id: 'll-1', tier: 'event', order: 1, eventId: 'long-light', title: 'But It Is Still Light!', text: 'Go for a walk. Pyjamas are allowed.', objective: { kind: 'walk', meters: 900 }, rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'marshmallow', qty: 3 }] },
    { id: 'll-2', tier: 'event', order: 2, eventId: 'long-light', title: 'A Bucket by the Fire', text: 'Visit 2 wishing wells. Every good fire has water next to it.', objective: { kind: 'well', count: 2 }, rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'sun-bottle', qty: 1 }] },
    { id: 'll-3', tier: 'event', order: 3, eventId: 'long-light', title: 'Once Upon a Bonfire', text: 'Do 3 things together. A good talk counts.', objective: { kind: 'together', count: 3 }, rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'story-lamp', qty: 1 }] },
    { id: 'll-4', tier: 'event', order: 4, eventId: 'long-light', title: 'Just One More Round', text: 'Help 6 Brumigos. Then it really is time to go home.', objective: { kind: 'purify', count: 6 }, rewards: [{ type: 'buttons', amount: 120 }, { type: 'cosmetic', id: 'trail-embers' }] },
    { id: 'll-5', tier: 'event', order: 5, eventId: 'long-light', title: 'Somebody Tall Is Coming', text: 'Help 5 festival Brumigos. Keep a seat free by the fire.', objective: { kind: 'purify', count: 5, eventId: 'long-light' }, rewards: [{ type: 'buttons', amount: 200 }, { type: 'meet', speciesId: 'solstilts' }] },
  ],
  bonus: { light: 1.25 },
};
