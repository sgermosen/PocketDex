/** Globe 1. Album numbers 1-40. The reference for every other globe file. */
import type { RealmDef } from '@game/core';
import { family, guardian, inRealm, legend, single } from '../define.ts';

export const species = inRealm('cozy-hollow', 1, [
  // ------------------------------------------------------------ the blanket fort (first friend)
  ...family({ element: 'cozy', mood: 'shy', seal: 'circle', treat: 'honey-toast', ring: 0, build: 'sturdy' }, [
    {
      id: 'fortling', name: 'Fortling', tint: ['#2f8f98', '#f6b04a'],
      moment: 'Born under two chairs and a blanket, when somebody whispered: "Nobody can find us here."',
      mischief: 'Builds itself around anything that sits still, including the cat.',
      gift: 'Makes a room out of any corner. There is always space for one more.',
      askTogether: 'What would you take into your blanket fort?',
      trick: ['peekaboo', 'Knock Knock'],
    },
    {
      id: 'blanketeer', name: 'Blanketeer', tint: ['#c8473f', '#f7e3c0'],
      moment: 'Born when the fort needed a guard, and the guard needed a cape.',
      mischief: 'Demands a password. It has forgotten the password.',
      gift: 'Stands at the door and lets every kind person in.',
      askTogether: 'What is a good password that only we know?',
      trick: ['spin', 'Cape Whirl'], needs: { hearts: 2, thread: 120 },
    },
    {
      id: 'cushtellan', name: 'Cushtellan', tint: ['#7a5fb0', '#ffd277'],
      moment: 'Born the night the whole family slept in the fort, even the grown-up who said "only five minutes".',
      mischief: 'Collects every cushion in the house and calls it a kingdom.',
      gift: 'Holds up the roof all night so that nobody has to wake up.',
      askTogether: 'Where is the strangest place you ever slept?',
      trick: ['grow', 'Tower Up'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ the odd sock
  ...family({ element: 'cozy', mood: 'curious', seal: 'wave', treat: 'cheese-moon', ring: 0, build: 'zippy' }, [
    {
      id: 'soxolo', name: 'Soxolo', tint: ['#e4574c', '#3c5fa8'],
      moment: 'Born the morning one sock of the pair decided to see the world.',
      mischief: 'Hides one sock of every pair and pretends to be surprised.',
      gift: 'Warms your left foot, then your right foot, then asks to swap.',
      askTogether: 'What is the funniest thing you ever lost?',
      trick: ['spin', 'Sock Slide'],
    },
    {
      id: 'sockrates', name: 'Sockrates', tint: ['#efe2c4', '#d8543f'],
      moment: 'Born behind the washing machine, after eleven weeks alone with its thoughts.',
      mischief: 'Asks "But what IS a left foot?" until everybody is late.',
      gift: 'Listens to your question and gives you a better one back.',
      askTogether: 'Which question can nobody in our family answer?',
      trick: ['wink', 'Deep Thought'],
    },
    {
      id: 'pairadise', name: 'Pairadise', tint: ['#e4574c', '#3c5fa8'],
      moment: 'Born when two lost socks met again at the bottom of the basket.',
      mischief: 'Ties all the socks in the drawer together so that nobody is ever apart.',
      gift: 'Rolls two people into one warm ball.',
      askTogether: 'Who are you always happy to see again?',
      trick: ['hearts', 'Together Again'], needs: { when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ cocoa
  ...family({ element: 'sweet', mood: 'gloomy', seal: 'drop', treat: 'marshmallow', ring: 0, build: 'sturdy' }, [
    {
      id: 'mallowink', name: 'Mallowink', tint: ['#fff3e2', '#e39a35'],
      moment: 'Born when the last marshmallow in the bag was cut in half to be fair.',
      mischief: 'Falls asleep in every cup and slowly disappears.',
      gift: 'Always leaves you the bigger half.',
      askTogether: 'What do you like to share, and what is hard to share?',
      trick: ['float', 'Soft Landing'],
    },
    {
      id: 'cocoamoo', name: 'Cocoamoo', tint: ['#fbf1e6', '#7a4632'],
      moment: 'Born on a day when everybody came home wet and nobody wanted to talk yet.',
      mischief: 'Moos sadly until the milk boils over.',
      gift: 'Stays warm exactly as long as you need to tell the story.',
      askTogether: 'What makes you feel better after a bad day?',
      trick: ['puff', 'Steam Moo'],
    },
    {
      id: 'cocoamoose', name: 'Cocoamoose', tint: ['#8a5136', '#fff0df'],
      moment: 'Born when there were so many visitors that cocoa was made in the biggest pot.',
      mischief: 'Gets its antlers stuck in the kitchen lamp. Every time.',
      gift: 'Carries a cup for everyone and never spills a drop. Almost never.',
      askTogether: 'Who should we invite for cocoa?',
      trick: ['snowfall', 'Marshmallow Weather'],
    },
  ]),

  // ------------------------------------------------------------ five more minutes (first friend)
  ...family({ element: 'dream', mood: 'sleepy', seal: 'wave', treat: 'warm-milk', ring: 0, daypart: 'dawn', build: 'bright' }, [
    {
      id: 'snoozle', name: 'Snoozle', tint: ['#8f9ade', '#f2b84b'],
      moment: 'Born on a Monday at 7:02, between the first alarm and "five more minutes".',
      mischief: 'Presses the snooze button of clocks that are not even yours.',
      gift: 'Hums until the morning feels less sharp.',
      askTogether: 'What is your best trick to wake up well?',
      trick: ['shrink', 'Curl Up'],
    },
    {
      id: 'duvetta', name: 'Duvetta', tint: ['#f3f0fb', '#b58bd6'],
      moment: 'Born when somebody dragged the whole duvet to breakfast and wore it like a queen.',
      mischief: 'Refuses to leave the bed, and refuses to let the bed leave.',
      gift: 'Wraps you up so well that you become a warm roll with a face.',
      askTogether: 'What would you do on a day in pyjamas?',
      trick: ['dance', 'Royal Entrance'],
    },
    {
      id: 'grandoze', name: 'Grandoze', tint: ['#5b67b8', '#ffd98a'],
      moment: 'Born when the person who only wanted to close their eyes for a moment snored through the whole film.',
      mischief: 'Says "I am not asleep" in its sleep.',
      gift: 'Keeps the dream going until you find your way back to it.',
      askTogether: 'Who snores best in our family?',
      trick: ['bubbles', 'Snore Balloon'], needs: { hearts: 4, when: 'night' },
    },
  ]),

  // ------------------------------------------------------------ under the bed
  ...family({ element: 'dream', mood: 'scared', seal: 'zigzag', treat: 'blueberry', ring: 1, daypart: 'night', build: 'zippy' }, [
    {
      id: 'undabed', name: 'Undabed', tint: ['#4b4f86', '#ffe27a'],
      moment: 'Born under a bed, one evening when a foot suddenly pulled itself back up.',
      mischief: 'Collects slippers, because slippers are less scary than feet.',
      gift: 'Looks under the bed before you, and gives a thumbs up.',
      askTogether: 'What helps you when it is dark?',
      trick: ['peekaboo', 'Two Eyes'],
    },
    {
      id: 'creakle', name: 'Creakle', tint: ['#a8754a', '#7fd0c4'],
      moment: 'Born from the third stair, the one that always tells on you.',
      mischief: 'Creaks loudest when you carry a biscuit.',
      gift: 'Says "It is only me" so that every noise has a name.',
      askTogether: 'Which noises does our home make at night?',
      trick: ['notes', 'Creaky Song'],
    },
    {
      id: 'boogentle', name: 'Boogentle', tint: ['#f0935f', '#e9bd84'],
      moment: 'Born when a child told the thing in the wardrobe: "You can stay, but you have to be nice."',
      mischief: 'Says "Boo", then "Sorry, was that too loud?"',
      gift: 'Sits next to your bed and is afraid with you, until nobody is.',
      askTogether: 'What were you afraid of when you were little?',
      trick: ['grow', 'Gentle Boo'], needs: { hearts: 4, item: 'moon-button' },
    },
  ]),

  // ------------------------------------------------------------ pancakes
  ...family({ element: 'sweet', mood: 'silly', seal: 'circle', treat: 'strawberry', ring: 1, daypart: 'dawn', build: 'zippy' }, [
    {
      id: 'flaplet', name: 'Flaplet', tint: ['#f0bd6d', '#ffe9b8'],
      moment: 'Born from the first pancake, the one that never looks right.',
      mischief: 'Sticks to the ceiling to get a better view.',
      gift: 'Reminds you that the odd ones taste best.',
      askTogether: 'What did not work the first time, but works now?',
      trick: ['backflip', 'First Flip'],
    },
    {
      id: 'flipjack', name: 'Flipjack', tint: ['#d98f3e', '#d9483b'],
      moment: 'Born when somebody said "Watch this!" and it nearly worked.',
      mischief: 'Flips hats, homework and once a very surprised hamster.',
      gift: 'Lands butter side up and shares the applause.',
      askTogether: 'What can you do that makes people clap?',
      trick: ['backflip', 'Double Flip'],
    },
    {
      id: 'stackaroo', name: 'Pancaroo', tint: ['#e5a24c', '#a8522f'],
      moment: 'Born on a Sunday when everyone wanted "just one more" and nobody was counting.',
      mischief: 'Hops off with the breakfast in its pouch.',
      gift: 'Has a pancake in its pocket for exactly this kind of emergency.',
      askTogether: 'What is the best breakfast in the world?',
      trick: ['juggle', 'Pancake Rain'],
    },
  ]),

  // ------------------------------------------------------------ pillows (first friend)
  ...family({ element: 'play', mood: 'jumpy', seal: 'zigzag', treat: 'popcorn', ring: 0, build: 'balanced' }, [
    {
      id: 'plumpo', name: 'Plumpo', tint: ['#ff8a5c', '#fff4e3'],
      moment: 'Born in the quiet second before somebody shouted: "Pillows ready?"',
      mischief: 'Throws itself. It cannot wait for its turn.',
      gift: 'Turns any bad mood into feathers.',
      askTogether: 'Who starts the pillow parties at our home?',
      trick: ['puff', 'Feather Cloud'],
    },
    {
      id: 'pillowallop', name: 'Pillowallop', tint: ['#4a90c9', '#ffdf73'],
      moment: 'Born when the smallest one won, because everybody else was laughing too hard.',
      mischief: 'Practises its big swing next to the good vase.',
      gift: 'Teaches you to laugh with your whole belly.',
      askTogether: 'When did you last laugh until it hurt?',
      trick: ['confetti', 'Feather Storm'],
    },
    {
      id: 'plumpion', name: 'Plumpion', tint: ['#d24a63', '#ffd45e'],
      moment: 'Born when the last feather came down and two people fell asleep in the middle of it.',
      mischief: 'Wears a golden belt and asks everyone to feel its stuffing.',
      gift: 'Gives its trophy to whoever needs it most today.',
      askTogether: 'Who in our family deserves a trophy, and what for?',
      trick: ['fireworks', 'Victory Fluff'],
    },
  ]),

  // ------------------------------------------------------------ the biscuit tin
  ...family({ element: 'cozy', mood: 'silly', seal: 'circle', treat: 'cinnamon-star', ring: 1 }, [
    {
      id: 'tinpostor', name: 'Tinpostor', tint: ['#2e5fa3', '#f0c14b'],
      moment: 'Born when a hopeful hand opened the biscuit tin and found only buttons and thread.',
      mischief: 'Rattles like biscuits. It is never biscuits.',
      gift: 'Has exactly the button you lost in spring.',
      askTogether: 'What did you hope for and get something else instead?',
      trick: ['peekaboo', 'Not Biscuits'],
    },
    {
      id: 'sewprise', name: 'Sewprise', tint: ['#d94f6b', '#5fb6a8'],
      moment: 'Born when a hole in a favourite pair of trousers became a rocket-shaped patch.',
      mischief: 'Sews pockets where there is no room for pockets.',
      gift: 'Mends it so that you like it better than before.',
      askTogether: 'What have we repaired together?',
      trick: ['stars', 'Magic Stitch'],
    },
  ]),

  // ------------------------------------------------------------ the missing piece
  ...family({ element: 'play', mood: 'curious', seal: 'drop', treat: 'apple-slice', ring: 0 }, [
    {
      id: 'pieceful', name: 'Pieceful', tint: ['#5cb88a', '#f7d774'],
      moment: 'Born on a rainy Sunday, when piece number 500 of 500 was gone.',
      mischief: 'Hides under the carpet and enjoys being talked about.',
      gift: 'Shows up at the right moment and fits.',
      askTogether: 'What are you still missing to be happy today?',
      trick: ['wink', 'Perfect Fit'],
    },
    {
      id: 'jigsawyer', name: 'Jigsawyer', tint: ['#3f7fc4', '#f39c4a'],
      moment: 'Born when everyone wanted to place the last piece, so four hands placed it together.',
      mischief: 'Takes puzzles apart "to check something".',
      gift: 'Sees how things belong together, even people.',
      askTogether: 'What are we good at as a team?',
      trick: ['split', 'Take Apart'], needs: { when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ the night light
  ...family({ element: 'dream', mood: 'scared', seal: 'heart', treat: 'warm-milk', ring: 1, daypart: 'dusk', build: 'bright' }, [
    {
      id: 'lampkin', name: 'Lampkin', tint: ['#ffcf6b', '#7c6bc0'],
      moment: 'Born from the words: "Can you leave the light on? Just a little?"',
      mischief: 'Switches itself on at 3 a.m. to check that everybody is still there.',
      gift: 'Makes the dark one step smaller.',
      askTogether: 'What is your favourite light at home?',
      trick: ['glow', 'Little Glow'],
    },
    {
      id: 'lampadour', name: 'Lampadour', tint: ['#e8b04a', '#8f9be6'],
      moment: 'Born from the lamp everyone finds ugly and nobody is allowed to throw away.',
      mischief: 'Spends an hour on its lampshade and then turns the light off.',
      gift: 'Makes everyone look good, especially when they are tired.',
      askTogether: 'Which old thing at home has the best story?',
      trick: ['glow', 'Grand Shade'],
    },
  ]),

  // ------------------------------------------------------------ barefoot at night
  ...family({ element: 'play', mood: 'grumpy', seal: 'zigzag', treat: 'jam-sandwich', ring: 1, build: 'sturdy' }, [
    {
      id: 'blockle', name: 'Blockturnal', tint: ['#f2c14e', '#3a78b5'],
      moment: 'Born on the bedroom floor, one second before a bare foot found it.',
      mischief: 'Waits in the dark. Always with a corner pointing up.',
      gift: 'Can become a house, a boat or a birthday cake.',
      askTogether: 'What is the best thing you ever built?',
      trick: ['spin', 'Corner Turn'],
    },
    {
      id: 'ouchitect', name: 'Ouchitect', tint: ['#d9573f', '#f4d9a6'],
      moment: 'Born when a grown-up hopped on one leg, said nothing at all, and then helped to build the tower.',
      mischief: 'Builds only where people walk.',
      gift: 'Plans a tower so good that nobody wants to tidy it up.',
      askTogether: 'If you could build any room for us, what would be inside?',
      trick: ['stars', 'Seeing Stars'],
    },
  ]),

  // ------------------------------------------------------------ the blanket roll
  ...family({ element: 'cozy', mood: 'sleepy', seal: 'heart', treat: 'corn-cake', ring: 0, daypart: 'night' }, [
    {
      id: 'blankito', name: 'Blankito', tint: ['#e8c9a0', '#6aa889'],
      moment: 'Born when somebody was rolled into a blanket and nobody knew where the feet were.',
      mischief: 'Rolls down the stairs and calls it transport.',
      gift: 'Leaves one side open, in case you want to come in.',
      askTogether: 'What is the cosiest spot at home?',
      trick: ['shrink', 'Roll Up'],
    },
    {
      id: 'bedgehog', name: 'Bedgehog', tint: ['#9b7bc9', '#f6e4c8'],
      moment: 'Born when the smallest person in the big bed took up the most space.',
      mischief: 'Lies across the bed like the letter X.',
      gift: 'Warms your side, then moves over. A little.',
      askTogether: 'How much of the bed do you need? Show me!',
      trick: ['grow', 'Star Fish'],
    },
  ]),

  // ------------------------------------------------------------ the midnight snack
  ...family({ element: 'sweet', mood: 'shy', seal: 'drop', treat: 'cocoa-drop', ring: 2, daypart: 'night', build: 'bright' }, [
    {
      id: 'nibblin', name: 'Nibblin', tint: ['#c98a4b', '#fff0cf'],
      moment: 'Born from the one biscuit that was "only broken" and so did not count.',
      mischief: 'Takes one bite of everything, very neatly.',
      gift: 'Knows where the good ones are and shows you.',
      askTogether: 'Which snack tastes best when two people share it?',
      trick: ['wink', 'Tiny Bite'],
    },
    {
      id: 'midnibble', name: 'Midnibble', tint: ['#3e4f8f', '#ffe9a3'],
      moment: 'Born when two people met at the fridge at midnight and both said they only wanted some water.',
      mischief: 'Opens the fridge just to look at the light.',
      gift: 'Turns a sleepless night into a small picnic.',
      askTogether: 'What would be in your midnight picnic?',
      trick: ['glow', 'Fridge Light'],
    },
  ]),

  // ------------------------------------------------------------ singles: already exactly right
  ...single({ element: 'play', mood: 'grumpy', seal: 'wave', treat: 'rice-ball', ring: 0 }, {
    id: 'couchameleon', name: 'Couchameleon', tint: ['#b5654a', '#8fbf6a'],
    moment: 'Born between the sofa cushions, next to a coin, a crumb and the remote control.',
    mischief: 'Looks exactly like the sofa until you sit on it.',
    gift: 'Gives back what you lost. Not today, but some day.',
    askTogether: 'What do you think is under our sofa?',
    trick: ['rainbow', 'Now You See Me'],
  }),
  ...single({ element: 'play', mood: 'gloomy', seal: 'heart', treat: 'honey-toast', ring: 1, build: 'sturdy' }, {
    id: 'hugworn', name: 'Hugworn', tint: ['#e2a3a8', '#7fa7d1'], rarity: 'rare',
    moment: 'Born from the soft toy that went everywhere, until it was hugged completely flat.',
    mischief: 'Loses an ear and listens to you with the other one.',
    gift: 'Remembers every story you ever told it. Even the one about the spoon.',
    askTogether: 'Who was your very first soft friend?',
    trick: ['hearts', 'Flat Hug'],
  }),
  ...single({ element: 'dream', mood: 'sleepy', seal: 'circle', treat: 'mint-leaf', ring: 0, build: 'zippy' }, {
    id: 'yawnder', name: 'Yawnder', tint: ['#86d3c6', '#7d86d8'], rarity: 'common',
    moment: 'Born from one yawn that travelled around the whole table.',
    mischief: 'Jumps from face to face. You are doing it now, are you not?',
    gift: 'Tells you kindly that it is bedtime.',
    askTogether: 'Can you yawn without making me yawn?',
    trick: ['grow', 'Wide Yawn'],
  }),
  ...single({ element: 'dream', mood: 'jumpy', seal: 'wave', treat: 'lemon-drop', ring: 1, daypart: 'dusk' }, {
    id: 'tuckatoo', name: 'Tuckatoo', tint: ['#f7f2e8', '#f2954a'],
    moment: 'Born from "Tuck me in again, but properly this time."',
    mischief: 'Tucks in everything: spoons, shoes, the neighbour’s dog.',
    gift: 'Folds the blanket under your feet so that no cold gets in.',
    askTogether: 'What belongs to a perfect bedtime?',
    trick: ['petals', 'Tuck and Fold'],
  }),
  ...single({ element: 'sweet', mood: 'grumpy', seal: 'circle', treat: 'cinnamon-star', ring: 2, daypart: 'dawn', build: 'sturdy' }, {
    id: 'cinnamonk', name: 'Cinnamonk', tint: ['#5b8fb0', '#f3d9b0'], rarity: 'rare',
    moment: 'Born from the smell that wakes up the whole house, one nose after the other.',
    mischief: 'Says "patience" and then eats the middle first.',
    gift: 'Breathes in slowly, breathes out cinnamon.',
    askTogether: 'Which smell means "home" to you?',
    trick: ['puff', 'Warm Breath'],
  }),

  // ------------------------------------------------------------ guardian and legend
  ...guardian({ element: 'cozy', mood: 'gloomy', seal: 'heart', treat: 'honey-toast', ring: 2, build: 'sturdy' }, {
    id: 'quiltimoth', name: 'Quiltimoth', tint: ['#c65b7c', '#5a8fc2'],
    moment: 'Born when all the T-shirts that had become too small were sewn into one big quilt.',
    mischief: 'Folds its wings and forgets every name that was sewn inside.',
    gift: 'Spreads its wings over the bed, and every patch tells a year.',
    askTogether: 'Which old piece of clothing do you remember best?',
    trick: ['float', 'Patchwork Wings'],
  }),
  ...legend({ element: 'dream', mood: 'sleepy', seal: 'wave', treat: 'warm-milk', daypart: 'night', build: 'bright' }, {
    id: 'hushabye', name: 'Hushabye', tint: ['#b57f55', '#ffe9a8'],
    moment: 'Born from the very first lullaby. Nobody remembers the words, everybody remembers the voice.',
    mischief: 'Hums half a song and falls asleep before the end.',
    gift: 'Yawns, and new stars come out.',
    askTogether: 'Which song did somebody sing to you?',
    trick: ['stars', 'First Lullaby'],
  }),
]);

export const realm: RealmDef = {
  id: 'cozy-hollow',
  order: 1,
  name: 'Cozy Hollow',
  tagline: 'The inside-out living room',
  description: 'Hills are cushions, trees are floor lamps, and the river is a striped scarf that somebody never finished.',
  theme: {
    sky: ['#4d5aa8', '#ffc58f'],
    ground: '#e9b98a',
    groundAlt: '#d99c78',
    path: '#f8e6c8',
    water: '#7fb6d9',
    accent: '#e4574c',
    fog: '#f3c9a6',
    particles: 'fireflies',
    music: 'cozy-hollow',
  },
  elements: ['cozy', 'dream', 'play', 'sweet'],
  rule: 'none',
  guardian: 'quiltimoth',
  wellName: 'Teapot Well',
  intro: [
    { speaker: 'nana', face: 'calm', text: 'This is the Hollow. Every cosy evening you ever had is in here somewhere.' },
    { speaker: 'wick', face: 'worried', text: 'It is so foggy! And why is every alarm clock ringing?' },
    { speaker: 'hurry', face: 'grumpy', text: 'Five minutes ago! It is already five minutes ago! No time for cosy!' },
    { speaker: 'nana', face: 'calm', text: 'That was my grandson. He drinks his soup standing up. Shall we go for a walk?' },
  ],
  outro: [
    { speaker: 'quiltimoth', face: 'happy', text: 'I remember. This patch is the first day of school. This one is the day it snowed.' },
    { speaker: 'hurry', face: 'surprised', text: 'My blue pyjamas? You... kept my blue pyjamas? I... No time! Must dash!' },
    { speaker: 'wick', face: 'laughing', text: 'He forgot an alarm clock. It says: nap time!' },
    { speaker: 'nana', face: 'proud', text: 'One globe is bright again. I think I hear a garden in the next one.' },
  ],
  stages: [
    {
      id: 'ch-01', title: 'First Steps', kind: 'walk',
      goals: [{ kind: 'walk', meters: 200 }],
      bonus: [{ kind: 'purify', count: 1 }, { kind: 'together', count: 1 }],
      intro: [{ speaker: 'wick', face: 'happy', text: 'My flame grows when we walk. Slow is fine. Slow is lovely!' }],
      rewards: [{ type: 'buttons', amount: 60 }, { type: 'item', id: 'honey-toast', qty: 3 }],
    },
    {
      id: 'ch-02', title: 'Two Hellos', kind: 'purify',
      goals: [{ kind: 'purify', count: 2 }],
      bonus: [{ kind: 'feeling', count: 1 }, { kind: 'softspot', count: 1 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'Look at the face first. Then you know what somebody needs.' }],
      rewards: [{ type: 'thread', amount: 60 }, { type: 'item', id: 'marshmallow', qty: 3 }],
    },
    {
      id: 'ch-03', title: 'The Teapot Well', kind: 'well',
      goals: [{ kind: 'well', count: 2 }],
      bonus: [{ kind: 'walk', meters: 600 }, { kind: 'feed', count: 2 }],
      rewards: [{ type: 'item', id: 'seed-small', qty: 1 }, { type: 'buttons', amount: 60 }],
      outro: [{ speaker: 'wick', face: 'surprised', text: 'A dream seed! It opens when it has walked enough. With your feet!' }],
    },
    {
      id: 'ch-04', title: 'Pyjama Pals', kind: 'match',
      goals: [{ kind: 'purify', count: 2 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 2 }, { kind: 'together', count: 2 }],
      match: { id: 'ch-04-m', name: 'Pyjama Cheer-Off', foes: [{ speciesId: 'plumpo', level: 2 }, { speciesId: 'flaplet', level: 2 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Pyjamas at this hour? Rushlings! Show them how we rush!' },
        { speaker: 'wick', face: 'happy', text: 'A Cheer-Off! We cheer until everybody has to sit down and smile.' },
      ],
      outro: [{ speaker: 'hurry', face: 'surprised', text: 'They are... sitting? On the floor? Without a meeting? Must dash!' }],
      rewards: [{ type: 'buttons', amount: 90 }, { type: 'thread', amount: 80 }],
    },
    {
      id: 'ch-05', title: 'Something for the Heart', kind: 'care',
      goals: [{ kind: 'feed', count: 3 }, { kind: 'levelup', count: 1 }],
      bonus: [{ kind: 'hearts', count: 1 }, { kind: 'walk', meters: 800 }],
      rewards: [{ type: 'item', id: 'picnic-blanket', qty: 1 }, { type: 'thread', amount: 80 }],
    },
    {
      id: 'ch-06', title: 'The Long Scarf', kind: 'walk',
      goals: [{ kind: 'walk', meters: 1500 }, { kind: 'purify', count: 3 }],
      bonus: [{ kind: 'well', count: 3 }, { kind: 'ribbon', count: 2, seal: 'wave' }],
      intro: [{ speaker: 'nana', face: 'laughing', text: 'I started that scarf in 1987. Do tell me if you find the end.' }],
      rewards: [{ type: 'item', id: 'wind-chime', qty: 1 }, { type: 'cosmetic', id: 'hat-bobble' }],
    },
    {
      id: 'ch-07', title: 'Who Is Under There?', kind: 'purify',
      goals: [{ kind: 'purify', count: 2, element: 'dream' }, { kind: 'feeling', count: 2 }],
      bonus: [{ kind: 'purify', count: 1, mood: 'scared' }, { kind: 'together', count: 1 }],
      intro: [{ speaker: 'wick', face: 'worried', text: 'Something is under the big bed. I am NOT scared. You go first.' }],
      rewards: [{ type: 'item', id: 'moon-button', qty: 1 }, { type: 'buttons', amount: 80 }],
    },
    {
      id: 'ch-08', title: 'Growing Up a Little', kind: 'care',
      goals: [{ kind: 'glowup', count: 1 }],
      bonus: [{ kind: 'walk', meters: 1200 }, { kind: 'feed', count: 4 }],
      intro: [{ speaker: 'nana', face: 'proud', text: 'Hearts and a bit of thread. Then a small moment becomes a bigger one.' }],
      rewards: [{ type: 'thread', amount: 150 }, { type: 'item', id: 'story-lamp', qty: 1 }],
    },
    {
      id: 'ch-09', title: 'Rushlings on the Rug', kind: 'match',
      goals: [{ kind: 'walk', meters: 800 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'purify', count: 3 }, { kind: 'levelup', count: 2 }],
      match: { id: 'ch-09-m', name: 'Rug Cheer-Off', foes: [{ speciesId: 'blockle', level: 5 }, { speciesId: 'creakle', level: 5 }, { speciesId: 'flipjack', level: 6 }] },
      intro: [{ speaker: 'hurry', face: 'grumpy', text: 'This rug is now a motorway! Left lane for running, right lane for running faster!' }],
      outro: [{ speaker: 'wick', face: 'laughing', text: 'The Rushlings are playing "the floor is lava"! He is not going to like it.' }],
      rewards: [{ type: 'buttons', amount: 120 }, { type: 'item', id: 'seed-bright', qty: 1 }],
    },
    {
      id: 'ch-10', title: 'A Page Full of Friends', kind: 'album',
      goals: [{ kind: 'discover', count: 4 }],
      bonus: [{ kind: 'purify', count: 1, ring: 2 }, { kind: 'ribbon', count: 2, seal: 'heart' }],
      rewards: [{ type: 'item', id: 'looking-glass', qty: 1 }, { type: 'thread', amount: 120 }],
    },
    {
      id: 'ch-11', title: 'Everybody Under One Blanket', kind: 'together',
      goals: [{ kind: 'together', count: 3 }, { kind: 'walk', meters: 1000 }],
      bonus: [{ kind: 'purify', count: 4 }, { kind: 'hearts', count: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'She will not listen to one voice. She is made of a whole family.' }],
      rewards: [{ type: 'item', id: 'firefly-jar', qty: 3 }, { type: 'buttons', amount: 150 }],
    },
    {
      id: 'ch-12', title: 'The Forgotten Quilt', kind: 'guardian',
      goals: [{ kind: 'walk', meters: 1200 }, { kind: 'match', count: 1 }, { kind: 'purify', count: 1, speciesId: 'quiltimoth' }],
      bonus: [{ kind: 'softspot', count: 4 }, { kind: 'together', count: 2 }],
      match: {
        id: 'ch-12-m', name: 'Quiltimoth', guardian: true,
        foes: [{ speciesId: 'tinpostor', level: 7 }, { speciesId: 'duvetta', level: 7 }, { speciesId: 'quiltimoth', level: 9, toughness: 2 }],
      },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Old T-shirts! Useless! I have covered the whole thing in Mist. Very efficient.' },
        { speaker: 'quiltimoth', face: 'sad', text: 'So many patches... and I do not know a single one.' },
        { speaker: 'wick', face: 'worried', text: 'She has forgotten everybody. Come on. Loud and gentle, both at once!' },
      ],
      outro: [{ speaker: 'quiltimoth', face: 'calm', text: 'That was kind. Come closer. I think I remember this one...' }],
      rewards: [{ type: 'cosmetic', id: 'lantern-quilt' }, { type: 'buttons', amount: 300 }, { type: 'item', id: 'seed-grand', qty: 1 }],
      bonusRewards: [{ type: 'thread', amount: 200 }, { type: 'item', id: 'sun-bottle', qty: 1 }],
    },
  ],
  props: [
    { id: 'floor-lamp-tree', on: 'green', weight: 10, size: [3, 5.5] },
    { id: 'cushion-pile', on: 'green', weight: 8, size: [1.4, 2.8] },
    { id: 'coat-stand', on: 'green', weight: 5, size: [2.6, 4] },
    { id: 'yarn-ball', on: 'pavement', weight: 6, size: [0.7, 1.4] },
    { id: 'book-stack', on: 'pavement', weight: 6, size: [0.8, 1.6] },
    { id: 'big-slipper', on: 'green', weight: 3, size: [1.2, 1.9] },
    { id: 'teacup-boat', on: 'water', weight: 4, size: [1.5, 2.6] },
    { id: 'armchair-rock', on: 'edge', weight: 5, size: [3, 6] },
  ],
};
