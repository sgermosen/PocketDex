/** Festival 9. Album numbers 353-356. */
import type { EventDef } from '@game/core';
import { family, inFestival, legend, single } from '../define.ts';

export const species = inFestival('first-day-brave', 353, [
  // ------------------------------------------------------------ the question at three o'clock
  ...family({ element: 'dream', mood: 'grumpy', seal: 'zigzag', treat: 'apple-slice', ring: 0, build: 'sturdy' }, [
    {
      id: 'nadapack', name: 'Nadapack', tint: ['#c4533a', '#f2d9a0'],
      moment: 'Born at three o’clock, from "What did you do at school today?" and the answer: "Nothing."',
      mischief: 'Says "Nothing", while glitter, two stones and one live snail fall out.',
      gift: 'Keeps everything safe until you feel like telling it.',
      wish: ['pebble', '"Nothing." And this stone? "Oh, THAT is from the moon!"'],
      askTogether: 'Can you tell me three things about today, one of them made up?',
      trick: ['sneeze', 'Glitter Sneeze'],
    },
    {
      id: 'yadapack', name: 'Yadapack', tint: ['#363b8f', '#ffc94d'], mood: 'sleepy', seal: 'moon', treat: 'warm-milk', build: 'bright',
      moment: 'Born ten seconds after the light went out, from the words: "Do you know what happened today?"',
      mischief: 'Starts with breakfast. By the ten o’clock break, the grown-up is fast asleep.',
      gift: 'Tells you everything. You only have to lie still and say "And then?"',
      wish: ['splash', 'Wait, a sip of water! We have only got as far as lunch.'],
      askTogether: 'What happened today that nobody has asked you about yet?',
      trick: ['confetti', 'And Then? And Then?'], needs: { when: 'night' },
    },
  ]),
  // ------------------------------------------------------------ new shoes
  ...single({ element: 'zap', mood: 'jumpy', seal: 'infinity', treat: 'honey-toast', ring: 1, build: 'zippy' }, {
    id: 'zippato', name: 'Zippato', tint: ['#ffd21f', '#16a39a'],
    moment: 'Born in the shoe shop, on the test run to the door and back. In new shoes you really are faster.',
    mischief: 'Takes every corner at full speed and asks: "Did you see that?" You did not see it.',
    gift: 'Always has a little room at the front, for everything you are still going to become.',
    wish: ['breeze', 'Did you see that? No, but I felt the wind!'],
    askTogether: 'What else makes you faster, apart from new shoes?',
    trick: ['sparks', 'Flashing Soles'],
  }),
  // ------------------------------------------------------------ holding hands until the gate
  ...legend({ element: 'tune', mood: 'scared', seal: 'wave', treat: 'jam-sandwich', ring: 0, build: 'sturdy' }, {
    id: 'bravigate', name: 'Bravigate', tint: ['#2f7d63', '#f0b93a'],
    moment: 'Born at the school gate, when somebody small said to somebody big: "Be brave. I will be back at three."',
    mischief: 'Lets go of your hand one corner too early, because somebody might be looking.',
    gift: 'Takes your hand again at three o’clock and keeps it all the way home.',
    wish: ['cozy', 'Your hand stays warm until three o’clock. We tested it.'],
    askTogether: 'Who is braver on a first day: the one who goes in or the one who waits outside?',
    trick: ['hearts', 'Back at Three'],
  }),
]);

export const festival: EventDef = {
  id: 'first-day-brave',
  name: 'First-Day Brave',
  tagline: 'Big shoes, big bag, small wobbly smile',
  description: 'A new school, a new job, a new street: somewhere it is always somebody’s first day. Two weeks for stiff shoes, butterflies in the belly and a hand to hold until the gate.',
  window: { start: '08-25', end: '09-08' },
  theme: { icon: 'satchel', sky: ['#79b2ea', '#fff0ad'], accent: '#e0593c', particles: 'crumbs' },
  species: species.map((s) => s.id),
  spawnShare: 0.3,
  quests: [
    { id: 'fd-1', tier: 'event', order: 1, eventId: 'first-day-brave', title: 'Butterflies in the Belly', text: 'Name 3 feelings at the first try. Butterflies are two feelings at once.', objective: { kind: 'feeling', count: 3 }, rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'apple-slice', qty: 3 }] },
    { id: 'fd-2', tier: 'event', order: 2, eventId: 'first-day-brave', title: 'Left Loop, Right Loop, Pull', text: 'Draw 4 ribbons. Double knots are for running.', objective: { kind: 'ribbon', count: 4 }, rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'story-lamp', qty: 1 }] },
    { id: 'fd-3', tier: 'event', order: 3, eventId: 'first-day-brave', title: 'New Shoes Want to See Things', text: 'Go for a walk. Your shoes do not know the way yet.', objective: { kind: 'walk', meters: 900 }, rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'firefly-jar', qty: 2 }] },
    { id: 'fd-4', tier: 'event', order: 4, eventId: 'first-day-brave', title: 'Hands Until the Gate', text: 'Do 4 things together. You may let go whenever you like.', objective: { kind: 'together', count: 4 }, rewards: [{ type: 'buttons', amount: 120 }, { type: 'cosmetic', id: 'pack-first-day' }] },
    { id: 'fd-5', tier: 'event', order: 5, eventId: 'first-day-brave', title: 'Somebody Is Waiting Outside', text: 'Help 5 festival Brumigos. Somebody big could do with a hug.', objective: { kind: 'purify', count: 5, eventId: 'first-day-brave' }, rewards: [{ type: 'buttons', amount: 200 }, { type: 'meet', speciesId: 'bravigate' }] },
  ],
  bonus: { xp: 1.5 },
};
