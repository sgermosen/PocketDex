/** Festival 4. Album numbers 333-336. */
import type { EventDef } from '@game/core';
import { family, inFestival, legend, single } from '../define.ts';

export const species = inFestival('seed-and-spark', 333, [
  // ------------------------------------------------------------ the bean on the windowsill
  ...family({ element: 'bloom', mood: 'shy', seal: 'drop', treat: 'mint-leaf', ring: 0 }, [
    {
      id: 'beanwhile', name: 'Beanwhile', tint: ['#86c04d', '#ff9db0'],
      moment: 'Born in a yoghurt pot on the windowsill, after the ninth "Is it growing yet?" of the morning.',
      mischief: 'Grows only when nobody is looking. It checks first.',
      gift: 'Waits until you have nearly forgotten it, and then: a leaf!',
      wish: ['play', 'Shut your eyes and count to ten. No peeking, it is growing!'],
      askTogether: 'What is hardest to wait for?',
      trick: ['peekaboo', 'Is Anybody Looking?'],
    },
    {
      id: 'beanormous', name: 'Beanormous', tint: ['#2f8f4e', '#c08be6'], mood: 'curious', build: 'sturdy',
      moment: 'Born the day the beanstalk reached the balcony upstairs and a bowl of soup came back down.',
      mischief: 'Looks into every kitchen on its way up and asks what is for dinner.',
      gift: 'Carries salt up, sugar down and gossip in both directions.',
      wish: ['sweet', 'On Monday the sugar went down. On Tuesday a cake came up.'],
      askTogether: 'Who are our neighbours, and what could we bring them?',
      trick: ['grow', 'Going Up!'], needs: { when: 'day' },
    },
  ]),
  // ------------------------------------------------------------ mending
  ...single({ element: 'zap', mood: 'grumpy', seal: 'zigzag', treat: 'honey-toast', ring: 1, build: 'zippy' }, {
    id: 'wobbolt', name: 'Wobbolt', tint: ['#f0b83f', '#e0634f'],
    moment: 'Born the minute the toaster worked again, and there was still one screw on the table.',
    mischief: 'Rolls off the table and says: "I am not left over. You forgot me."',
    gift: 'Turns up years later, exactly when something wobbles.',
    wish: ['play', 'Musical chairs! And it knows which one is going to wobble.'],
    askTogether: 'What did you take apart just to see what was inside?',
    trick: ['spin', 'Righty Tighty'],
  }),
  // ------------------------------------------------------------ saving
  ...legend({ element: 'pebble', mood: 'gloomy', seal: 'star', treat: 'warm-milk', ring: 0, build: 'bright' }, {
    id: 'mendelion', name: 'Mendelion', tint: ['#4fa3a5', '#ffc83d'],
    moment: 'Born when the best cup broke and was glued together again. It leaked, so it became a flowerpot.',
    mischief: 'Says that the cracks are a pattern. Very modern. Then it turns them to the wall.',
    gift: 'Grows its best flower right out of the crack.',
    wish: ['shine', 'Turn it round to the sun. The crack is its best side.'],
    askTogether: 'What is broken at home, and what could it become?',
    trick: ['petals', 'Blow and Wish'],
  }),
]);

export const festival: EventDef = {
  id: 'seed-and-spark',
  name: 'Seed and Spark',
  tagline: 'Plant it, mend it, give it another go',
  description: 'There is a pot on every windowsill, and the toolbox is open. Three weeks for things that are not ready yet, and for things that are not broken for ever.',
  window: { start: '04-10', end: '04-30' },
  theme: { icon: 'sprout', sky: ['#4fa88f', '#ffe9a6'], accent: '#6fbf4b', particles: 'petals' },
  species: species.map((s) => s.id),
  spawnShare: 0.3,
  quests: [
    { id: 'ss-1', tier: 'event', order: 1, eventId: 'seed-and-spark', title: 'Who Planted You?', text: 'Go for a walk and find a plant that nobody planted.', objective: { kind: 'walk', meters: 700 }, rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'seed-small', qty: 1 }] },
    { id: 'ss-2', tier: 'event', order: 2, eventId: 'seed-and-spark', title: 'Crumbs for the Compost', text: 'Give 5 treats. The worms say thank you.', objective: { kind: 'feed', count: 5 }, rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'silver-thimble', qty: 1 }] },
    { id: 'ss-3', tier: 'event', order: 3, eventId: 'seed-and-spark', title: 'Not Yet. Not Yet. Now!', text: 'Open 1 dream seed. It grows while you walk and talk.', objective: { kind: 'hatch', count: 1 }, rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'seed-bright', qty: 1 }] },
    { id: 'ss-4', tier: 'event', order: 4, eventId: 'seed-and-spark', title: 'Good as New, Nearly', text: 'Let your Brumigos grow 3 levels. One turn of the screw at a time.', objective: { kind: 'levelup', count: 3 }, rewards: [{ type: 'buttons', amount: 120 }, { type: 'cosmetic', id: 'hat-sprout' }] },
    { id: 'ss-5', tier: 'event', order: 5, eventId: 'seed-and-spark', title: 'The Cup That Leaked', text: 'Help 5 festival Brumigos. Then bring a little water.', objective: { kind: 'purify', count: 5, eventId: 'seed-and-spark' }, rewards: [{ type: 'buttons', amount: 200 }, { type: 'meet', speciesId: 'mendelion' }] },
  ],
  bonus: { thread: 1.5 },
};
