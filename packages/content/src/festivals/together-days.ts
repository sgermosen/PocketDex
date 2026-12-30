/** Festival 5. Album numbers 337-340. */
import type { EventDef } from '@game/core';
import { family, inFestival, legend, single } from '../define.ts';

export const species = inFestival('together-days', 337, [
  // ------------------------------------------------------------ the family photo
  ...family({ element: 'play', mood: 'silly', seal: 'circle', treat: 'cheese-moon', ring: 0, build: 'bright' }, [
    {
      id: 'snapshut', name: 'Snapshut', tint: ['#f2715a', '#57c4c4'], rarity: 'uncommon',
      moment: 'Born when one half of the family said "cheese", the other half said "potato", and everybody blinked.',
      mischief: 'Counts to three and closes its eyes at two and a half.',
      gift: 'Waits one second longer, because the best picture is the laugh after the picture.',
      wish: ['breeze', 'The wind did our hair. Who will notice the closed eyes?'],
      askTogether: 'What should we shout instead of "cheese"?',
      trick: ['sparks', 'Flash!'],
    },
    {
      id: 'allofuss', name: 'Allofuss', tint: ['#2fb9ae', '#8e3b62'], rarity: 'epic', mood: 'sleepy', seal: 'infinity',
      moment: 'Born from the crooked photo with a thumb in the corner. It is the only one with all of us.',
      mischief: 'Hangs itself crooked again as soon as somebody has put it straight.',
      gift: 'Keeps one small frame empty, for whoever comes next.',
      wish: ['cozy', 'Lean your head on my shoulder. See? The picture is straight.'],
      askTogether: 'Who belongs in our picture?',
      trick: ['confetti', 'Everybody In!'], needs: { hearts: 3, thread: 200, when: 'together' },
    },
  ]),
  // ------------------------------------------------------------ somebody far away
  ...single({ element: 'tune', mood: 'curious', seal: 'wave', treat: 'corn-cake', ring: 2, build: 'sturdy' }, {
    id: 'grandear', name: 'Grandear', tint: ['#8c86c7', '#f3c06b'], rarity: 'rare',
    moment: 'Born the Sunday Grandpa put the video call to his ear, and we told a giant ear all about school.',
    mischief: 'Asks "Can you hear me?" eleven times and then shows you the ceiling.',
    gift: 'Listens to the whole dinosaur story and then asks for it again.',
    wish: ['shine', 'What a lovely lamp, Grandpa! Now show us your face.'],
    askTogether: 'Who far away would you like to call today?',
    trick: ['notes', 'All Ears'],
  }),
  // ------------------------------------------------------------ the big hug
  ...legend({ element: 'cozy', mood: 'shy', seal: 'heart', treat: 'cinnamon-star', ring: 0, build: 'sturdy' }, {
    id: 'hugloo', name: 'Hugloo', tint: ['#cf5b45', '#f6dfb8'],
    moment: 'Born in the middle of a hug with everybody in it, where the smallest one sees only jumpers.',
    mischief: 'Gets its sleeves in a knot and forgets which arm belongs to whom.',
    gift: 'Asks first. Then it hugs, and it is never the first to let go.',
    wish: ['zap', 'So many jumpers in one hug. Careful, it crackles!'],
    askTogether: 'How do you like your hugs: long, short, tight, or just a wave?',
    trick: ['hearts', 'Sleeves on Deck'],
  }),
]);

export const festival: EventDef = {
  id: 'together-days',
  name: 'Together Days',
  tagline: 'Whoever belongs to you belongs here',
  description: 'Long tables, old stories and one more photo, please. Two weeks for grandparents, little brothers, aunties, neighbours and everybody else you call family.',
  window: { start: '05-08', end: '05-22' },
  theme: { icon: 'photo', sky: ['#f2866a', '#ffe1b3'], accent: '#d8583f', particles: 'bubbles' },
  species: species.map((s) => s.id),
  spawnShare: 0.3,
  quests: [
    { id: 'td-1', tier: 'event', order: 1, eventId: 'together-days', title: 'Everybody In, Please!', text: 'Do 2 things together. Somebody will blink. That is fine.', objective: { kind: 'together', count: 2 }, rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'cheese-moon', qty: 3 }] },
    { id: 'td-2', tier: 'event', order: 2, eventId: 'together-days', title: 'The Slowest One Leads', text: 'Go for a slow walk. There is time for every snail.', objective: { kind: 'walk', meters: 600 }, rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'picnic-blanket', qty: 1 }] },
    { id: 'td-3', tier: 'event', order: 3, eventId: 'together-days', title: 'Eat, Eat!', text: 'Give 6 treats. Nobody goes home hungry.', objective: { kind: 'feed', count: 6 }, rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'corn-cake', qty: 4 }] },
    { id: 'td-4', tier: 'event', order: 4, eventId: 'together-days', title: 'One Size Fits All of Us', text: 'Fill 2 hearts. They stretch.', objective: { kind: 'hearts', count: 2 }, rewards: [{ type: 'buttons', amount: 120 }, { type: 'cosmetic', id: 'outfit-jumper' }] },
    { id: 'td-5', tier: 'event', order: 5, eventId: 'together-days', title: 'In the Middle of the Hug', text: 'Help 4 festival Brumigos. Then come in, it is warm.', objective: { kind: 'purify', count: 4, eventId: 'together-days' }, rewards: [{ type: 'buttons', amount: 200 }, { type: 'meet', speciesId: 'hugloo' }] },
  ],
  bonus: { hearts: 1.5 },
};
