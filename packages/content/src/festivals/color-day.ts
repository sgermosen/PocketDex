/** Festival 3. Album numbers 329-332. */
import type { EventDef } from '@game/core';
import { family, inFestival, legend, single } from '../define.ts';

export const species = inFestival('color-day', 329, [
  // ------------------------------------------------------------ painted hands
  ...family({ element: 'splash', mood: 'silly', seal: 'spiral', treat: 'blueberry', ring: 0, build: 'zippy' }, [
    {
      id: 'thumblot', name: 'Thumblot', tint: ['#2f74e0', '#ffd23e'],
      moment: 'Born from one blue thumb on a very white door, while everybody said: "It was not me."',
      mischief: 'Leaves a thumbprint on everything clean and then points at the baby.',
      gift: 'Says "It was me", and offers to do the other door as well, so that they match.',
      wish: ['pebble', 'Blue thumbprint on a stone, two eyes: hello, beetle!'],
      askTogether: 'When did you say "It was not me", and it was?',
      trick: ['splash', 'Splat'],
    },
    {
      id: 'handprince', name: 'Handprince', tint: ['#e23f7c', '#ffd15c'], mood: 'jumpy', seal: 'star',
      moment: 'Born the day the wall was painted white again. All of it, except for one small hand.',
      mischief: 'Wears its five fingers as a crown and gives everybody a high five. The cactus only once.',
      gift: 'Stays exactly as small as your hand was that day.',
      wish: ['bloom', 'Look, the cactus has a flower! This time we only wave.'],
      askTogether: 'What can small hands do better than big hands?',
      trick: ['split', 'Hands Everywhere'], needs: { hearts: 3 },
    },
  ]),
  // ------------------------------------------------------------ one more colour
  ...single({ element: 'pebble', mood: 'curious', seal: 'wave', treat: 'cocoa-drop', ring: 1, build: 'sturdy' }, {
    id: 'brownbow', name: 'Brownbow', tint: ['#8b5a3a', '#f0b165'], rarity: 'rare',
    moment: 'Born when somebody mixed all the colours to make the most beautiful one of all. It was brown.',
    mischief: 'Looks at your picture for a long time and says: "One more colour."',
    gift: 'Knows who else is brown: chocolate, teddy bears and the earth that every flower grows in.',
    wish: ['sweet', 'Only brown? At the bakery, that is called chocolate!'],
    askTogether: 'What is the best brown thing in the world?',
    trick: ['rainbow', 'Every Colour Inside'],
  }),
  // ------------------------------------------------------------ day equals night
  ...legend({ element: 'dream', mood: 'sleepy', seal: 'moon', treat: 'jam-sandwich', ring: 1, build: 'balanced' }, {
    id: 'noonight', name: 'Noonight', tint: ['#f9bd3c', '#2f3475'],
    moment: 'Born on the day when light and dark share the sky like one blanket, and for once nobody pulls.',
    mischief: 'One half sleeps while the other half sings. Then they swap.',
    gift: 'Keeps all the colours in the thin line where day touches night.',
    wish: ['shine', 'One half needs a night light, the other one sunglasses.'],
    askTogether: 'Who in our family is an early bird, and who is a night owl?',
    trick: ['wink', 'Half Asleep'],
  }),
]);

export const festival: EventDef = {
  id: 'color-day',
  name: 'The Day of Every Colour',
  tagline: 'Wear something old. Nobody is only watching.',
  description: 'Day and night are exactly the same size, and every colour fits in between. Powder paint flies, hands land on walls, and nobody stays clean for long.',
  window: { start: '03-14', end: '03-28' },
  theme: { icon: 'paint', sky: ['#5a8bf0', '#ffb3cf'], accent: '#ff5d8f', particles: 'confetti' },
  species: species.map((s) => s.id),
  spawnShare: 0.3,
  quests: [
    { id: 'cd-1', tier: 'event', order: 1, eventId: 'color-day', title: 'It Was Not Me', text: 'Help 2 festival Brumigos. Nobody is in trouble.', objective: { kind: 'purify', count: 2, eventId: 'color-day' }, rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'blueberry', qty: 3 }] },
    { id: 'cd-2', tier: 'event', order: 2, eventId: 'color-day', title: 'One of Every Colour', text: 'Go for a walk. Can you spot something in every colour?', objective: { kind: 'walk', meters: 1000 }, rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'looking-glass', qty: 1 }] },
    { id: 'cd-3', tier: 'event', order: 3, eventId: 'color-day', title: 'Rinse the Brushes', text: 'Visit 3 wishing wells. The water may turn green for a bit.', objective: { kind: 'well', count: 3 }, rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'chime-splash', qty: 1 }] },
    { id: 'cd-4', tier: 'event', order: 4, eventId: 'color-day', title: 'Paint on Every Finger', text: 'Draw 4 ribbons, with any finger you like.', objective: { kind: 'ribbon', count: 4 }, rewards: [{ type: 'buttons', amount: 120 }, { type: 'cosmetic', id: 'trail-paint' }] },
    { id: 'cd-5', tier: 'event', order: 5, eventId: 'color-day', title: 'Meet Me in the Middle', text: 'Help 5 festival Brumigos. Day and night are already waiting.', objective: { kind: 'purify', count: 5, eventId: 'color-day' }, rewards: [{ type: 'buttons', amount: 200 }, { type: 'meet', speciesId: 'noonight' }] },
  ],
  bonus: { buttons: 1.5 },
};
