/** Festival 8. Album numbers 349-352. */
import type { EventDef } from '@game/core';
import { family, inFestival, legend, single } from '../define.ts';

export const species = inFestival('ice-pop-parade', 349, [
  // ------------------------------------------------------------ the blue one
  ...family({ element: 'frost', mood: 'curious', seal: 'drop', treat: 'blueberry', ring: 0, build: 'bright' }, [
    {
      id: 'azulolly', name: 'Azulolly', tint: ['#1c86ff', '#c9efff'],
      moment: 'Born at the ice-cream stall, when somebody looked at all twenty flavours for a very long time and said: "Blue."',
      mischief: 'Looks for its fruit in every garden. Blueberries are only blue on the outside. It has checked.',
      gift: 'Tastes exactly like its colour. Nobody has ever been able to explain how.',
      wish: ['dream', 'In its dream there was a blueberry, and it was blue inside!'],
      askTogether: 'What does blue taste like? And what does Monday taste like?',
      trick: ['glow', 'As Blue as Blue'],
    },
    {
      id: 'rainblep', name: 'Rainblep', tint: ['#ff5f8f', '#ffd23f'], mood: 'silly', seal: 'wave', treat: 'lemon-drop', build: 'zippy',
      moment: 'Born at the bathroom mirror, after the ice lollies: five tongues in five colours. Grandma’s was the longest.',
      mischief: 'Says "I only tidied up the edges" with its mouth full of somebody else’s ice lolly.',
      gift: 'Rolls out its tongue like a carpet for a queen, until even very serious people go "Blep!"',
      wish: ['tune', 'Concert in Blep major for five tongues. Grandma conducts!'],
      askTogether: 'What can your tongue do? Can it roll up? Can it touch your nose?',
      trick: ['rainbow', 'Everybody Blep!'], needs: { when: 'together' },
    },
  ]),
  // ------------------------------------------------------------ the water balloon
  ...single({ element: 'splash', mood: 'scared', seal: 'circle', treat: 'mint-leaf', ring: 1, build: 'sturdy' }, {
    id: 'wettermelon', name: 'Wettermelon', tint: ['#2c9d5b', '#ff5a63'],
    moment: 'Born from one hour of filling water balloons and one minute of throwing them.',
    mischief: 'Hides between the melons at the market. Nobody has told it that people knock on melons.',
    gift: 'Lands exactly where it is hottest: right between two people who are about to quarrel.',
    wish: ['frost', 'Some ice... psssss! It was not a quarrel. It was only hot.'],
    askTogether: 'Would you rather splash or be splashed?',
    trick: ['splash', 'Knock, Knock, Splash'],
  }),
  // ------------------------------------------------------------ melted, and still good
  ...legend({ element: 'sweet', mood: 'jumpy', seal: 'spiral', treat: 'mango-cube', ring: 0, build: 'zippy' }, {
    id: 'sipphony', name: 'Sipphony', tint: ['#ff9f2e', '#5cc6ee'],
    moment: 'Born the day everything in the cool box had melted, and somebody said: "Never mind. Who has a straw?"',
    mischief: 'Slurps the last drop like a trombone, and the whole park turns round.',
    gift: 'Has a straw for everybody and shows you how good "too late" can taste.',
    wish: ['bloom', 'Flowers for the soloist! What a last drop, what a slurp!'],
    askTogether: 'What gets better when it melts?',
    trick: ['bubbles', 'Bubbles in B Flat'],
  }),
]);

export const festival: EventDef = {
  id: 'ice-pop-parade',
  name: 'Ice Pop Parade',
  tagline: 'Melted is also a flavour',
  description: 'Everything drips, everything sticks, and nobody minds. Where it is winter right now, people eat their ice lolly with gloves on.',
  window: { start: '08-01', end: '08-18' },
  theme: { icon: 'ice-pop', sky: ['#1fb0c4', '#ffcb94'], accent: '#ff6377', particles: 'bubbles' },
  species: species.map((s) => s.id),
  spawnShare: 0.3,
  quests: [
    { id: 'pp-1', tier: 'event', order: 1, eventId: 'ice-pop-parade', title: 'The Shady Side', text: 'Go for a walk. Shade for the hot ones, sun for the cold ones.', objective: { kind: 'walk', meters: 700 }, rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'blueberry', qty: 3 }] },
    { id: 'pp-2', tier: 'event', order: 2, eventId: 'ice-pop-parade', title: 'Only the Edges', text: 'Give 5 treats. Melted ones count as well.', objective: { kind: 'feed', count: 5 }, rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'chime-frost', qty: 1 }] },
    { id: 'pp-3', tier: 'event', order: 3, eventId: 'ice-pop-parade', title: 'Nobody Stays Dry', text: 'Visit 3 wishing wells. Fill the balloons and hide behind a grown-up.', objective: { kind: 'well', count: 3 }, rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'picnic-blanket', qty: 1 }] },
    { id: 'pp-4', tier: 'event', order: 4, eventId: 'ice-pop-parade', title: 'Tongues Out!', text: 'Do 3 things together. Then compare. Who is the bluest?', objective: { kind: 'together', count: 3 }, rewards: [{ type: 'buttons', amount: 120 }, { type: 'cosmetic', id: 'pack-cooler' }] },
    { id: 'pp-5', tier: 'event', order: 5, eventId: 'ice-pop-parade', title: 'Who Has a Straw?', text: 'Help 5 festival Brumigos. Something in the cool box is humming.', objective: { kind: 'purify', count: 5, eventId: 'ice-pop-parade' }, rewards: [{ type: 'buttons', amount: 200 }, { type: 'meet', speciesId: 'sipphony' }] },
  ],
  bonus: { light: 1.25 },
};
