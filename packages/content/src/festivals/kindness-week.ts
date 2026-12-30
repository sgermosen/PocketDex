/** Festival 12. Album numbers 365-368. */
import type { EventDef } from '@game/core';
import { family, inFestival, legend, single } from '../define.ts';

export const species = inFestival('kindness-week', 365, [
  // ------------------------------------------------------------ quiet favours
  ...family({ element: 'breeze', mood: 'silly', seal: 'star', treat: 'marshmallow', ring: 0, build: 'zippy' }, [
    {
      id: 'caperoll', name: 'Caperoll', tint: ['#fbf6ea', '#e4503f'],
      moment: 'Born when somebody put up a new toilet roll and told nobody. To this day we do not know who it was.',
      mischief: 'Runs through the whole flat in a long white cape that gets longer and longer.',
      gift: 'Arrives exactly when a voice behind the bathroom door calls: "Hello? Anybody?"',
      wish: ['tune', 'A song for whoever changed the roll. Whose ears are red?'],
      askTogether: 'Whom could we surprise with something nice today?',
      trick: ['snowfall', 'Two-Ply Blizzard'],
    },
    {
      id: 'kindspector', name: 'Kindspector', tint: ['#b0804f', '#ffd35a'], mood: 'curious', treat: 'popcorn', ring: 1, build: 'bright',
      moment: 'Born the day the empty roll became a telescope and spotted six shopping bags and only two hands.',
      mischief: 'Stands behind a lamp post and shouts "Aha!" whenever somebody is nice.',
      gift: 'Sees which bag is about to tear, and is already holding it.',
      wish: ['splash', 'Who washed the cups? Aha! Somebody’s sleeves are wet!'],
      askTogether: 'What did somebody do for you without saying so, and how did you find out?',
      trick: ['wink', 'One Big Eye'], needs: { item: 'lone-mitten' },
    },
  ]),
  // ------------------------------------------------------------ holding the door
  ...single({ element: 'tune', mood: 'shy', seal: 'triangle', treat: 'lemon-drop', ring: 1, build: 'balanced' }, {
    id: 'ascensorry', name: 'Ascensorry', tint: ['#3fa79a', '#f29b8a'], rarity: 'rare',
    moment: 'Born in the lift, when a kind finger wanted to hold the doors for a neighbour and pressed the wrong button.',
    mischief: 'Closes so slowly that both of you have time to look sorry.',
    gift: 'Comes back down, opens wide and says: "Let us try that again."',
    wish: ['shine', 'This button lights up, and this time it is the right one!'],
    askTogether: 'When did you want to help, and it all went wrong?',
    trick: ['float', 'Wrong Floor, Sorry'],
  }),
  // ------------------------------------------------------------ sharing the umbrella
  ...legend({ element: 'splash', mood: 'sleepy', seal: 'drop', treat: 'warm-milk', ring: 1, build: 'sturdy' }, {
    id: 'shelterella', name: 'Shelterella', tint: ['#ffc52e', '#e2473d'],
    moment: 'Born under one umbrella, from two people with one wet shoulder each.',
    mischief: 'Walks extra slowly, so that the rain lasts a little longer.',
    gift: 'Leans over to the smaller one and says: "Do not worry. It is hardly raining on my side."',
    wish: ['cozy', 'One blanket for two. "Take it all, I am hardly cold!"'],
    askTogether: 'Who would fit under our umbrella if we all squeezed in?',
    trick: ['dance', 'One Big, Two Small'],
  }),
]);

export const festival: EventDef = {
  id: 'kindness-week',
  name: 'Kindness Week',
  tagline: 'Do something nice and walk away whistling',
  description: 'Somebody has swept the stairs, somebody has left biscuits on the mat, and nobody admits anything. Two weeks for good deeds without a name on them.',
  window: { start: '11-10', end: '11-24' },
  theme: { icon: 'umbrella', sky: ['#4c62a8', '#ffd9b0'], accent: '#f2545b', particles: 'rain' },
  species: species.map((s) => s.id),
  spawnShare: 0.3,
  quests: [
    { id: 'kw-1', tier: 'event', order: 1, eventId: 'kindness-week', title: 'A Wish for Somebody Else', text: 'Visit 3 wishing wells. Wish for somebody else. They will wonder.', objective: { kind: 'well', count: 3 }, rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'marshmallow', qty: 3 }] },
    { id: 'kw-2', tier: 'event', order: 2, eventId: 'kindness-week', title: 'It Was Probably the Wind', text: 'Help 6 Brumigos. If somebody asks who it was, look at the clouds.', objective: { kind: 'purify', count: 6 }, rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'chime-breeze', qty: 1 }] },
    { id: 'kw-3', tier: 'event', order: 3, eventId: 'kindness-week', title: 'Somebody Is Looking for This', text: 'Go for a walk. If you see a lost mitten, hang it on a fence.', objective: { kind: 'walk', meters: 900 }, rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'lone-mitten', qty: 1 }] },
    { id: 'kw-4', tier: 'event', order: 4, eventId: 'kindness-week', title: 'Two Under One Umbrella', text: 'Do 4 things together. Swap sides, so that it is fair for the shoulders.', objective: { kind: 'together', count: 4 }, rewards: [{ type: 'buttons', amount: 120 }, { type: 'cosmetic', id: 'ribbon-hearts' }] },
    { id: 'kw-5', tier: 'event', order: 5, eventId: 'kindness-week', title: 'It Rains, but Not on You', text: 'Help 5 festival Brumigos. Then look who is standing next to you.', objective: { kind: 'purify', count: 5, eventId: 'kindness-week' }, rewards: [{ type: 'buttons', amount: 200 }, { type: 'meet', speciesId: 'shelterella' }] },
  ],
  bonus: { hearts: 1.5 },
};
