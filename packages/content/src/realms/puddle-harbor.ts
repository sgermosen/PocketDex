/** Globe 3. Album numbers 81-120. High water brings splash and breeze, low water brings pebble and tune. */
import type { RealmDef } from '@game/core';
import { family, guardian, inRealm, legend, single } from '../define.ts';

export const species = inRealm('puddle-harbor', 81, [
  // ------------------------------------------------------------ jumping in puddles
  ...family({ element: 'splash', mood: 'jumpy', seal: 'drop', treat: 'strawberry', ring: 0, build: 'zippy' }, [
    {
      id: 'plippet', name: 'Plippet', tint: ['#46bcd6', '#ef5b4c'],
      moment: 'Born in a puddle, one second after somebody said: "Not in your new shoes."',
      mischief: 'Jumps into itself and shouts: "Watch me! Did you watch? Watch again!"',
      gift: 'Turns bad weather into a reason to go outside.',
      askTogether: 'Which sound does a really good puddle make?',
      trick: ['splash', 'Little Plip'],
    },
    {
      id: 'squelchior', name: 'Squelchior', tint: ['#23808f', '#e2483d'], mood: 'silly',
      moment: 'Born when the puddle turned out to be deeper than the boots.',
      mischief: 'Says "squelch" with every step, and loudest of all in the library.',
      gift: 'Wrings out your socks first, and then your bad mood.',
      askTogether: 'When were you last soaking wet, and was it worth it?',
      trick: ['dance', 'Squelch Waltz'],
    },
    {
      id: 'splajesty', name: 'Splajesty', tint: ['#2f6fc0', '#f4fbff'], ring: 1,
      moment: 'Born the day a grown-up looked left, looked right, and jumped in too.',
      mischief: 'Takes such a long run-up that it has to start in the next street.',
      gift: 'Lets grown-ups be six years old again, for exactly one jump.',
      askTogether: 'What should grown-ups do much more often?',
      trick: ['splash', 'Royal Splash'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ are we there yet?
  ...family({ element: 'breeze', mood: 'curious', seal: 'zigzag', treat: 'popcorn', ring: 0, build: 'zippy' }, [
    {
      id: 'yetyet', name: 'Yetyet', tint: ['#ff8f3f', '#fff2dd'],
      moment: 'Born at the first traffic light, two minutes from home: "Are we there yet?"',
      mischief: 'Asks again at the next lamp post, and the next, and once more in the bath.',
      gift: 'Finds something worth seeing on the most boring bit of the way.',
      askTogether: 'What was the longest walk of your life?',
      trick: ['spin', 'Which Way?'],
    },
    {
      id: 'muchlonger', name: 'Muchlonger', tint: ['#ffc93f', '#3f7fd0'], mood: 'gloomy', ring: 1,
      moment: 'Born in a traffic jam, after the last grape, the last song and the last good idea.',
      mischief: 'Answers "How much longer?" with "Yes."',
      gift: 'Knows a game for each kilometre, even for the grey ones.',
      askTogether: 'Which game makes a long way shorter?',
      trick: ['grow', 'Even Longer'],
    },
    {
      id: 'seahoy', name: 'Seahoy', tint: ['#e63f3a', '#ffcf55'], mood: 'jumpy', ring: 2,
      moment: 'Born on the last hill: "The sea! I saw it first!" The bus driver, who sees it first every day, said nothing.',
      mischief: 'Shouts "The sea!" at puddles, sinks and glasses of water.',
      gift: 'Lifts you up, so that you really are the first to see it.',
      askTogether: 'What made you shout "Look!" today?',
      trick: ['fireworks', 'There It Is!'], needs: { hearts: 4, when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ sandcastle against tide
  ...family({ element: 'pebble', mood: 'scared', seal: 'triangle', treat: 'honey-toast', ring: 1, build: 'sturdy' }, [
    {
      id: 'castlump', name: 'Castlump', tint: ['#2c6db0', '#f1b893'], rarity: 'uncommon',
      moment: 'Born under a bucket that was lifted very, very slowly. Half of the castle stayed inside.',
      mischief: 'Says it is a palace. Everybody is too polite to say "bucket".',
      gift: 'Falls over, gets up, and puts a seashell on top.',
      askTogether: 'What turned out quite different from your plan?',
      trick: ['shrink', 'Small Landslide'],
    },
    {
      id: 'moatilda', name: 'Moatilda', tint: ['#3a9fd8', '#e8a680'], rarity: 'rare', mood: 'grumpy',
      moment: 'Born ten minutes before the sea arrived, when four people dug with one spade, two spoons and a flip-flop.',
      mischief: 'Shouts "Wider! Wider!" from the top tower and never touches the spade.',
      gift: 'Keeps the waves away until you have finished your sentence.',
      askTogether: 'What is so precious that you would dig a moat around it?',
      trick: ['bubbles', 'Moat Bath'], needs: { when: 'together' },
    },
    {
      id: 'castleaway', name: 'Castleaway', tint: ['#dcb7a6', '#2c6db0'], rarity: 'epic', mood: 'gloomy', ring: 2,
      moment: 'Born when the tide took the castle with it, and somebody waved instead of crying.',
      mischief: 'Leaves without a word and sends very wet postcards.',
      gift: 'Shows you that something can be gone and still be yours.',
      askTogether: 'What is gone now, but still makes you smile?',
      trick: ['float', 'Cast Off'], needs: { hearts: 4, item: 'river-pearl' },
    },
  ]),

  // ------------------------------------------------------------ songs in the car
  ...family({ element: 'tune', mood: 'silly', seal: 'wave', treat: 'lemon-drop', ring: 0, build: 'bright' }, [
    {
      id: 'hummit', name: 'Hummit', tint: ['#f7a6b6', '#d8a23c'], mood: 'shy',
      moment: 'Born on a Monday, when one person hummed on the bus. By Friday, the whole bus was humming.',
      mischief: 'Moves into your ear and pays no rent.',
      gift: 'Hums along when you are alone, so that you are two.',
      askTogether: 'Which song is stuck in your head?',
      trick: ['notes', 'Stuck Tune'],
    },
    {
      id: 'crabaret', name: 'Crabaret', tint: ['#8c3a66', '#ffd27a'],
      moment: 'Born after the twenty-third "Again!", when a grown-up secretly began to like the song.',
      mischief: 'Presses "again" with its big claw. The button has given up.',
      gift: 'Finds the one song that nobody in the car minds.',
      askTogether: 'What do you like that nobody would ever guess?',
      trick: ['dance', 'Claw Can-Can'],
    },
    {
      id: 'chorustacean', name: 'Chorustacean', tint: ['#35a98a', '#efb93c'], ring: 1,
      moment: 'Born at a red light, windows open, when the car in the next lane joined in the chorus.',
      mischief: 'Sings four voices at once, and three of them are guessing.',
      gift: 'Has a part for everybody, even for people who only know "la la la".',
      askTogether: 'What can we do while we wait at a red light?',
      trick: ['confetti', 'Windows Down!'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ one pair of swimming shorts and its long day
  ...family({ element: 'splash', mood: 'scared', seal: 'zigzag', treat: 'blueberry', ring: 1, build: 'balanced' }, [
    {
      id: 'brrmuda', name: 'Brrmuda', tint: ['#2fb3a4', '#ffe169'], rarity: 'uncommon',
      moment: 'Born in the sea, at the exact moment when the cold water reached the swimming shorts.',
      mischief: 'Shouts "It is lovely once you are in!" through chattering teeth.',
      gift: 'Goes in first and screams for both of you.',
      askTogether: 'How do you get into cold water: all at once, or toe by toe?',
      trick: ['snowfall', 'Goosebumps'],
    },
    {
      id: 'modestowel', name: 'Modestowel', tint: ['#f59fb0', '#fffaf3'], rarity: 'rare', mood: 'shy',
      moment: 'Born behind a beach towel, where a grown-up was changing on one leg and the wind wanted to help.',
      mischief: 'Hides behind itself and asks if anybody is looking.',
      gift: 'Holds up a wall of towel for you and looks the other way.',
      askTogether: 'What can you do while standing on one leg?',
      trick: ['peekaboo', 'Do Not Look'],
    },
    {
      id: 'soggabond', name: 'Soggabond', tint: ['#6f7f42', '#f2a24a'], rarity: 'epic', mood: 'grumpy', seal: 'wave', ring: 2, build: 'sturdy',
      moment: 'Born in the swimming bag that stood in the hall from one Thursday to the next.',
      mischief: 'Opens its zip one centimetre, and the family moves to the kitchen.',
      gift: 'Hangs itself out in the sun until it smells of holidays again.',
      askTogether: 'What is the smelliest thing in our home right now?',
      trick: ['puff', 'Breath of Thursday'], needs: { hearts: 4, when: 'day' },
    },
  ]),

  // ------------------------------------------------------------ sand in everything
  ...family({ element: 'pebble', mood: 'sleepy', seal: 'circle', treat: 'cheese-moon', ring: 0, build: 'sturdy' }, [
    {
      id: 'grittle', name: 'Grittle', tint: ['#f3d797', '#7fb85a'], mood: 'silly',
      moment: 'Born in a cheese sandwich that should not have crunched.',
      mischief: 'Gets into the crisps, the book, the left ear and the clean bed.',
      gift: 'Keeps one grain of every good day in the corner of your pocket.',
      askTogether: 'What is the oddest place where you ever found sand?',
      trick: ['split', 'Crunch'],
    },
    {
      id: 'sandalune', name: 'Sandalune', tint: ['#e8403c', '#ffeeb0'], seal: 'moon',
      moment: 'Born long after summer, when somebody turned a sandal over and a small beach fell out.',
      mischief: 'Leaves a dune in every room. The other shoe has seen nothing.',
      gift: 'Gives you back one minute of summer on a grey Tuesday.',
      askTogether: 'What was the best day of last summer?',
      trick: ['snowfall', 'Warm Sand Rain'],
    },
    {
      id: 'dunevan', name: 'Dunevan', tint: ['#f0785c', '#f6e0ab'], ring: 1,
      moment: 'Born in the back of the car, in the year when everybody gave up vacuuming and called it a beach.',
      mischief: 'Has swallowed the car key. It is somewhere in the third dune.',
      gift: 'Takes the beach along, so wherever it parks, you have arrived.',
      askTogether: 'What is at the very bottom of our bag? Guess first, then look!',
      trick: ['juggle', 'Where Is the Key?'],
    },
  ]),

  // ------------------------------------------------------------ the call from the beach
  ...family({ element: 'tune', mood: 'curious', seal: 'moon', treat: 'mango-cube', ring: 0, build: 'bright' }, [
    {
      id: 'helloyster', name: 'Helloyster', tint: ['#938fb8', '#ffe8ef'],
      moment: 'Born from a small hand, a seashell and the words: "It is for you."',
      mischief: 'Rings during dinner. It is the moon again, and it has the wrong number.',
      gift: 'Puts you through to dinosaurs, clouds and great-grandmothers.',
      askTogether: 'If a seashell rang right now, who should be calling?',
      trick: ['wink', 'It Is for You'],
    },
    {
      id: 'clamute', name: 'Clamute', tint: ['#f0983a', '#a88fe0'], mood: 'shy', ring: 1,
      moment: 'Born at the end of Auntie’s best story, when the whole screen shouted: "You are on mute!"',
      mischief: 'Talks for ten minutes without a sound, then asks: "And what do you think?"',
      gift: 'Hears you, even when no sound comes out.',
      askTogether: 'What did you want to say today that nobody heard?',
      trick: ['bubbles', 'Silent Speech'],
    },
    {
      id: 'farawave', name: 'Farawave', tint: ['#2aa7b0', '#ffe0ae'], mood: 'gloomy', seal: 'heart', ring: 2,
      moment: 'Born from a phone that was held out to the waves, for a person who could not be there.',
      mischief: 'Answers everything three seconds late. It has a long way to come.',
      gift: 'Carries your voice over the water to the one you are thinking of.',
      askTogether: 'Who would love to be here with us right now?',
      trick: ['hearts', 'Can You Hear It?'], needs: { hearts: 4, item: 'river-pearl' },
    },
  ]),

  // ------------------------------------------------------------ the bath duck
  ...family({ element: 'splash', mood: 'sleepy', seal: 'circle', treat: 'marshmallow', ring: 0, build: 'sturdy' }, [
    {
      id: 'rubberta', name: 'Rubberta', tint: ['#ffd12e', '#ff7f32'], daypart: 'dusk',
      moment: 'Born in an empty bathtub, where somebody still sat and said: "I am not finished swimming."',
      mischief: 'Lies under the bath mat until somebody serious steps on it. Squeak!',
      gift: 'Always floats the right way up. On bad days it shows you how.',
      askTogether: 'What is your favourite thing that floats?',
      trick: ['bubbles', 'Foam Beard'],
    },
    {
      id: 'armaduck', name: 'Armaduck', tint: ['#f0a91f', '#28558f'], mood: 'scared', ring: 1, daypart: 'day',
      moment: 'Born the day the bath duck first saw the sea and asked who had left the tap on.',
      mischief: 'Calls itself a fleet. There is only one of it.',
      gift: 'Swims ahead of you into everything that is big and new.',
      askTogether: 'What was much bigger than you had expected?',
      trick: ['splash', 'Fleet of One'], needs: { hearts: 3, item: 'river-pearl' },
    },
  ]),

  // ------------------------------------------------------------ paper boats
  ...family({ element: 'breeze', mood: 'scared', seal: 'triangle', treat: 'apple-slice', ring: 0, build: 'zippy' }, [
    {
      id: 'skippaper', name: 'Skippaper', tint: ['#fbf3e0', '#6795da'],
      moment: 'Born from a shopping list that was folded into a boat. Nobody remembered the milk.',
      mischief: 'Refuses to touch water. It has seen what water does to paper.',
      gift: 'Takes your worries on board, and for that it even goes into the water.',
      askTogether: 'Which worry would you send away on a boat?',
      trick: ['float', 'Off It Sails'],
    },
    {
      id: 'origamiral', name: 'Origamiral', tint: ['#bdbab2', '#b8322f'], mood: 'curious', ring: 1,
      moment: 'Born when the whole newspaper went to sea, and grandma had only read the weather.',
      mischief: 'Searches the harbour for its ship. It is wearing it as a hat.',
      gift: 'Folds bad news into something that floats.',
      askTogether: 'What do we always look for, although it is right there?',
      trick: ['spin', 'Hat, Boat, Hat'],
    },
  ]),

  // ------------------------------------------------------------ the hole at the beach, never deeper than the knees
  ...family({ element: 'pebble', mood: 'grumpy', seal: 'circle', treat: 'cocoa-drop', ring: 0, build: 'balanced' }, [
    {
      id: 'spadoodle', name: 'Spadoodle', tint: ['#e4413d', '#ffd968'],
      moment: 'Born from two spades that were exactly the same, except that one of them was red.',
      mischief: 'Digs only where somebody has just spread a towel.',
      gift: 'Counts to twenty and then really hands over the red one.',
      askTogether: 'Which colour do you always want, and why?',
      trick: ['sparks', 'Dig, Dig, Dig'],
    },
    {
      id: 'holedini', name: 'Holedini', tint: ['#e8c887', '#33264f'], mood: 'curious', ring: 1,
      moment: 'Born when a grown-up said "Let me help for a minute". Two hours later, only the grown-up was still digging.',
      mischief: 'Disappears every night and calls it magic. It is the tide.',
      gift: 'Stops digging at your knees and lets the sea come up by itself. Ta-da!',
      askTogether: 'If we dug right through the world, who would wave at us?',
      trick: ['shrink', 'Gone by Morning'], needs: { hearts: 3, when: 'night' },
    },
  ]),

  // ------------------------------------------------------------ the bucket with a hole
  ...family({ element: 'splash', mood: 'shy', seal: 'drop', treat: 'rice-ball', ring: 1, build: 'balanced' }, [
    {
      id: 'leakaboo', name: 'Leakaboo', tint: ['#4ba3e3', '#ffffff'],
      moment: 'Born halfway between the sea and the sandcastle, when the bucket was suddenly light.',
      mischief: 'Runs all the way from the sea, arrives with three drops and whispers: "Ta-da."',
      gift: 'Draws a wet line on the path, so that you always find the way back.',
      askTogether: 'What has a hole in it, and you love it anyway?',
      trick: ['peekaboo', 'Hello, Hole'],
    },
    {
      id: 'pailgrim', name: 'Pailgrim', tint: ['#9c6d45', '#86bf5e'], mood: 'sleepy', ring: 2,
      moment: 'Born on the thirtieth walk with the bucket, because the hole in the sand was still thirsty.',
      mischief: 'Carries the sea up the beach, bucket by bucket. The sea keeps taking it back.',
      gift: 'Knows that nobody has to carry more than one bucket at a time.',
      askTogether: 'Which way could your feet walk all by themselves?',
      trick: ['petals', 'Flower Path'], needs: { hearts: 3, when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ umbrella against wind
  ...family({ element: 'breeze', mood: 'scared', seal: 'moon', treat: 'warm-milk', ring: 1, build: 'bright' }, [
    {
      id: 'paragusto', name: 'Paragusto', tint: ['#7a5fcf', '#ffd45f'],
      moment: 'Born when the wind turned an umbrella inside out, and everybody laughed except the person under it.',
      mischief: 'Opens in shops, on buses and once inside a very small car.',
      gift: 'Fills up with rain and invites the sparrows to a bath.',
      askTogether: 'What helps you when everybody is laughing and you are not?',
      trick: ['backflip', 'Inside Out'],
    },
    {
      id: 'umbrellope', name: 'Umbrellope', tint: ['#e4538c', '#fff3dc'], mood: 'jumpy',
      moment: 'Born the day the big beach umbrella ran off with the wind, and five strangers ran after it.',
      mischief: 'Leaps over picnics, sandcastles and a grandma who goes on reading.',
      gift: 'Gives shade to everybody who ran after it.',
      askTogether: 'What would you run after as fast as you can?',
      trick: ['rainbow', 'Shade for All'], needs: { hearts: 3, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ carrying everything
  ...family({ element: 'pebble', mood: 'curious', seal: 'heart', treat: 'corn-cake', ring: 1, build: 'sturdy' }, [
    {
      id: 'portakid', name: 'Portakid', tint: ['#f6f0e4', '#c9743f'],
      moment: 'Born from the words "I carry it myself!" Fifty steps later, somebody big carried both.',
      mischief: 'Packs a stick, three stones and half a biscuit, "for the way".',
      gift: 'Carries the smallest thing in the world as if it were gold.',
      askTogether: 'What is the heaviest thing you have ever carried?',
      trick: ['grow', 'So Strong'],
    },
    {
      id: 'cargoat', name: 'Cargoat', tint: ['#858c99', '#ffa63f'], mood: 'grumpy', ring: 2,
      moment: 'Born on the way to the beach, when one grown-up carried everything at once. Going twice is for beginners.',
      mischief: 'Says "I have got it" and loses a towel every ten steps.',
      gift: 'Takes the heaviest bag and never says how heavy it is.',
      askTogether: 'What could we leave at home next time?',
      trick: ['juggle', 'One Trip Only'],
    },
  ]),

  // ------------------------------------------------------------ singles: already exactly right
  ...single({ element: 'breeze', mood: 'grumpy', seal: 'triangle', treat: 'jam-sandwich', ring: 0, daypart: 'day', build: 'zippy' }, {
    id: 'critigull', name: 'Critigull', tint: ['#f5f8fa', '#f4b233'],
    moment: 'Born the second a grown-up waved a chip in the air to make a point. The point was never made.',
    mischief: 'Gives your lunch two stars and eats it anyway.',
    gift: 'Shouts right across the harbour what is good about you.',
    askTogether: 'What deserves five stars today?',
    trick: ['stars', 'Five Stars'],
  }),
  ...single({ element: 'pebble', mood: 'gloomy', seal: 'heart', treat: 'cinnamon-star', ring: 1, daypart: 'dusk', build: 'sturdy' }, {
    id: 'stayfish', name: 'Stayfish', tint: ['#ff9a35', '#2e8c86'], rarity: 'rare',
    moment: 'Born at the words "Time to go", when a small person lay down in the sand and became as heavy as a piano.',
    mischief: 'Says "I live here now" and has already put up a letterbox.',
    gift: 'Says goodbye properly: to this wave, and this one, and this one.',
    askTogether: 'Which place is the hardest to leave?',
    trick: ['spin', 'Slow Cartwheel'],
  }),
  ...single({ element: 'tune', mood: 'silly', seal: 'wave', treat: 'mint-leaf', ring: 1, build: 'bright' }, {
    id: 'foghankie', name: 'Foghankie', tint: ['#3f74c8', '#dba63c'],
    moment: 'Born the day grandpa blew his nose at the harbour, and two ships answered.',
    mischief: 'Honks into the quietest moment, then folds itself up as if nothing had happened.',
    gift: 'Always has one dry corner left for you.',
    askTogether: 'Who makes the loudest noise in our family, and how?',
    trick: ['sneeze', 'Two Ships Answer'],
  }),
  ...single({ element: 'breeze', mood: 'sleepy', seal: 'zigzag', treat: 'popcorn', ring: 2, build: 'zippy' }, {
    id: 'wheezebra', name: 'Wheezebra', tint: ['#eef1f8', '#353a63'], rarity: 'epic',
    moment: 'Born after four hundred breaths, when a grown-up saw stars and the zebra still had no legs.',
    mischief: 'Pulls out its own plug and flies through the room with a very silly noise.',
    gift: 'Breathes in and out with you until nobody is dizzy any more.',
    askTogether: 'What is worth getting completely out of breath for?',
    trick: ['puff', 'Very Silly Noise'],
  }),
  ...single({ element: 'tune', mood: 'jumpy', seal: 'moon', treat: 'cinnamon-star', ring: 1, build: 'bright' }, {
    id: 'ringadinghy', name: 'Ringadinghy', tint: ['#3a8f63', '#e8b34a'], rarity: 'rare',
    moment: 'Born in a rowing boat that only went in circles: one rowed, one sang, and one looked after the biscuits.',
    mischief: 'Keeps asking a duck for the way. It is always the same duck.',
    gift: 'Takes you round and round, until you are exactly where you want to be: here.',
    askTogether: 'In our boat, who would row, who would steer and who would sing?',
    trick: ['notes', 'Row, Row, Round'],
  }),

  // ------------------------------------------------------------ guardian and legend
  ...guardian({ element: 'splash', mood: 'sleepy', seal: 'moon', treat: 'cheese-moon', ring: 2, build: 'sturdy' }, {
    id: 'bootswain', name: 'Bootswain', tint: ['#f5b921', '#3f6d9c'],
    moment: 'Born from an old boot on a fishing line. The story grew each summer, until there was a whale in it.',
    mischief: 'Blows the horn for departure every five minutes and never leaves.',
    gift: 'Makes the harbour wait until the smallest one has found both shoes.',
    askTogether: 'Who do we always wait for, and why?',
    trick: ['splash', 'Captain’s Fountain'],
  }),
  ...legend({ element: 'tune', mood: 'shy', seal: 'wave', treat: 'mango-cube', daypart: 'dusk', build: 'bright' }, {
    id: 'tidelia', name: 'Tidelia', tint: ['#2fb5a3', '#ff7f63'],
    moment: 'Born far from any beach, when somebody handed you a shell and said: "Listen." And there was the whole sea.',
    mischief: 'Whispers so quietly that the harbour has to hold its breath.',
    gift: 'Puts the sea to your ear, in the middle of town, in the middle of a Monday.',
    askTogether: 'Which sound would you like to keep for ever?',
    trick: ['glow', 'The Whole Sea'],
  }),
]);

export const realm: RealmDef = {
  id: 'puddle-harbor',
  order: 3,
  name: 'Puddle Harbor',
  tagline: 'The largest puddle in the world',
  description: 'Paper boats at the pier, lighthouses that used to be rubber boots, and seagulls with an opinion about everything.',
  theme: {
    sky: ['#2f78a8', '#ffe1b6'],
    ground: '#4fb0c0',
    groundAlt: '#3b97a9',
    floor: { pattern: 'sand', colours: ['#dfc18f', '#cbab7b', '#b4cdb4'] },
    path: '#fdf1d3',
    water: '#23548f',
    accent: '#ec5233',
    fog: '#d0ebf0',
    particles: 'bubbles',
    music: 'puddle-harbor',
  },
  elements: ['splash', 'breeze', 'tune', 'pebble'],
  rule: 'tide',
  unlockAfter: 'backyard-wilds',
  guardian: 'bootswain',
  wellName: 'Message Bottle Well',
  intro: [
    { speaker: 'nana', face: 'calm', text: 'This was a small puddle once. Then somebody jumped in, and somebody else brought a boat.' },
    { speaker: 'wick', face: 'surprised', text: 'Boats! Boots! Seagulls! But why is the sea reading a timetable?' },
    { speaker: 'hurry', face: 'grumpy', text: 'The sea always came too early! Not any more! High water at nine! Low water at ten! Sharp!' },
    { speaker: 'nana', face: 'calm', text: 'The poor sea. It used to come and go as it liked. Put your boots on. The captain needs us.' },
  ],
  outro: [
    { speaker: 'bootswain', face: 'happy', text: 'I remember! The tide goes out, and it always comes back. Once it brought me this little flag.' },
    { speaker: 'hurry', face: 'surprised', text: 'My flag? From my sandcastle? The sea came before I was finished! There is never enough ti... Must dash!' },
    { speaker: 'wick', face: 'laughing', text: 'He forgot his shoes! And look, his footprints go right THROUGH the puddle!' },
    { speaker: 'nana', face: 'proud', text: 'He was six that day, and very cross with the sea. Come along. The next globe smells of toast.' },
  ],
  stages: [
    {
      id: 'ph-01', title: 'Boots On', kind: 'walk',
      goals: [{ kind: 'walk', meters: 700 }],
      bonus: [{ kind: 'purify', count: 2 }, { kind: 'together', count: 1 }],
      intro: [{ speaker: 'wick', face: 'worried', text: 'That is a lot of water for one small flame. Hold me high, please, and splash gently!' }],
      rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'apple-slice', qty: 3 }],
    },
    {
      id: 'ph-02', title: 'High Water, Low Water', kind: 'purify',
      goals: [{ kind: 'purify', count: 3 }],
      bonus: [{ kind: 'feeling', count: 2 }, { kind: 'softspot', count: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'High water brings splashes and breezes. Low water brings pebbles and songs. Every hour has its guests.' }],
      rewards: [{ type: 'thread', amount: 80 }, { type: 'item', id: 'mango-cube', qty: 3 }],
    },
    {
      id: 'ph-03', title: 'One Jump Each', kind: 'match',
      goals: [{ kind: 'purify', count: 2 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 2 }, { kind: 'together', count: 2 }],
      match: { id: 'ph-03-m', name: 'Puddle Cheer-Off', foes: [{ speciesId: 'plippet', level: 9 }, { speciesId: 'yetyet', level: 9 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Queue here for the puddle! One jump each! No splashing! Rushlings, blow the whistle!' },
        { speaker: 'wick', face: 'surprised', text: 'One jump each? That is not how puddles work. Time for a Cheer-Off!' },
      ],
      outro: [
        { speaker: 'hurry', face: 'surprised', text: 'All of them at once? Without a number? And now my trousers are... Must dash!' },
        { speaker: 'wick', face: 'laughing', text: 'He dropped his whistle in the puddle. Now the puddle goes peep!' },
      ],
      rewards: [{ type: 'buttons', amount: 110 }, { type: 'thread', amount: 100 }],
    },
    {
      id: 'ph-04', title: 'Wishes in a Bottle', kind: 'well',
      goals: [{ kind: 'well', count: 3 }],
      bonus: [{ kind: 'walk', meters: 1200 }, { kind: 'feed', count: 3 }],
      rewards: [{ type: 'item', id: 'seed-bright', qty: 1 }, { type: 'buttons', amount: 80 }],
      outro: [{ speaker: 'wick', face: 'laughing', text: 'I wished for less wind. A seagull read it and gave it three stars. Out of a hundred.' }],
    },
    {
      id: 'ph-05', title: 'Something Crunches', kind: 'care',
      goals: [{ kind: 'feed', count: 4 }, { kind: 'levelup', count: 2 }],
      bonus: [{ kind: 'hearts', count: 1 }, { kind: 'walk', meters: 1400 }],
      intro: [{ speaker: 'nana', face: 'laughing', text: 'Sand in the sandwiches? Then it was a good day. Who wants the half with the shell?' }],
      outro: [{ speaker: 'wick', face: 'surprised', text: 'A pearl! Nana says it is a raindrop that decided to stay. Some friends need one for their Glow-Up.' }],
      rewards: [{ type: 'item', id: 'river-pearl', qty: 1 }, { type: 'thread', amount: 100 }],
    },
    {
      id: 'ph-06', title: 'To the End of the Pier', kind: 'walk',
      goals: [{ kind: 'walk', meters: 1700 }, { kind: 'purify', count: 4 }],
      bonus: [{ kind: 'well', count: 3 }, { kind: 'ribbon', count: 2, seal: 'moon' }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'The pier is as long as your longest story. Tell it on the way. Slowly, please.' }],
      outro: [{ speaker: 'wick', face: 'happy', text: 'That hat suits you, Captain! The ducks are waiting for orders.' }],
      rewards: [{ type: 'item', id: 'wind-chime', qty: 1 }, { type: 'cosmetic', id: 'hat-captain' }],
    },
    {
      id: 'ph-07', title: 'Who Lives Under the Pier?', kind: 'album',
      goals: [{ kind: 'discover', count: 4 }],
      bonus: [{ kind: 'purify', count: 1, ring: 2 }, { kind: 'feeling', count: 3 }],
      intro: [{ speaker: 'wick', face: 'surprised', text: 'At low water you can look under the pier. Somebody is waving. With a claw!' }],
      rewards: [{ type: 'item', id: 'looking-glass', qty: 1 }, { type: 'buttons', amount: 100 }],
    },
    {
      id: 'ph-08', title: 'Ten Minutes per Castle', kind: 'match',
      goals: [{ kind: 'walk', meters: 900 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'purify', count: 3 }, { kind: 'levelup', count: 2 }],
      match: { id: 'ph-08-m', name: 'Sandcastle Cheer-Off', foes: [{ speciesId: 'spadoodle', level: 10 }, { speciesId: 'grittle', level: 11 }, { speciesId: 'castlump', level: 11 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Ten minutes per castle! Faster! Finish it before the sea... I mean: next! Next!' },
        { speaker: 'wick', face: 'worried', text: 'Did you see his face? He really wants that castle to be finished.' },
      ],
      outro: [{ speaker: 'nana', face: 'calm', text: 'When he was small, there was always a little red flag on top of his castles.' }],
      rewards: [{ type: 'buttons', amount: 140 }, { type: 'item', id: 'seed-bright', qty: 1 }],
    },
    {
      id: 'ph-09', title: 'The Same Jump, but Bigger', kind: 'care',
      goals: [{ kind: 'glowup', count: 1 }],
      bonus: [{ kind: 'walk', meters: 1800 }, { kind: 'feed', count: 5 }],
      intro: [{ speaker: 'nana', face: 'proud', text: 'Nobody grows up in one go. It is the same small jump, again and again, until it is a big one.' }],
      rewards: [{ type: 'item', id: 'river-pearl', qty: 2 }, { type: 'thread', amount: 160 }],
    },
    {
      id: 'ph-10', title: 'Nineteen Verses', kind: 'match',
      goals: [{ kind: 'walk', meters: 1000 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 3 }, { kind: 'purify', count: 2, element: 'tune' }],
      match: { id: 'ph-10-m', name: 'Shanty Cheer-Off', foes: [{ speciesId: 'hummit', level: 12 }, { speciesId: 'muchlonger', level: 12 }, { speciesId: 'crabaret', level: 13 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Nineteen verses? For one song? One verse is enough! La! Finished! Next!' },
        { speaker: 'rushling', face: 'happy', text: 'Next! Next! Next! ...What happens in verse two?' },
      ],
      outro: [{ speaker: 'wick', face: 'laughing', text: 'The Rushlings have folded themselves into paper boats. They are at verse eleven!' }],
      rewards: [{ type: 'buttons', amount: 160 }, { type: 'item', id: 'story-lamp', qty: 1 }],
    },
    {
      id: 'ph-11', title: 'Two People in Step', kind: 'together',
      goals: [{ kind: 'together', count: 3 }, { kind: 'walk', meters: 1000 }],
      bonus: [{ kind: 'purify', count: 4 }, { kind: 'hearts', count: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'The captain does not listen to shouting. But he always hears two people who walk in step.' }],
      rewards: [{ type: 'item', id: 'firefly-jar', qty: 3 }, { type: 'buttons', amount: 180 }],
    },
    {
      id: 'ph-12', title: 'The Captain in the Boot', kind: 'guardian',
      goals: [{ kind: 'walk', meters: 1500 }, { kind: 'match', count: 1 }, { kind: 'purify', count: 1, speciesId: 'bootswain' }],
      bonus: [{ kind: 'softspot', count: 4 }, { kind: 'together', count: 2 }],
      match: {
        id: 'ph-12-m', name: 'Bootswain', guardian: true,
        foes: [{ speciesId: 'skippaper', level: 13 }, { speciesId: 'squelchior', level: 13 }, { speciesId: 'bootswain', level: 14, toughness: 2.2 }],
      },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: '"What is the hurry?" he kept asking. I AM the Hurry! So: Mist! Now the tide is on time!' },
        { speaker: 'bootswain', face: 'sad', text: 'I blow the horn, and blow it again... and I cannot remember who we are waiting for.' },
        { speaker: 'wick', face: 'worried', text: 'Then he is waiting for US! All together now: loud, warm, and a little bit wet!' },
      ],
      outro: [{ speaker: 'bootswain', face: 'calm', text: 'That tickled, right down to the toe of my boot. Come closer. I think I know this song...' }],
      rewards: [{ type: 'cosmetic', id: 'lantern-lighthouse' }, { type: 'buttons', amount: 350 }, { type: 'item', id: 'seed-grand', qty: 1 }],
      bonusRewards: [{ type: 'thread', amount: 240 }, { type: 'item', id: 'sun-bottle', qty: 1 }],
    },
  ],
  props: [
    { id: 'umbrella-tree', on: 'green', weight: 10, size: [3, 5] },
    { id: 'bucket-house', on: 'green', weight: 7, size: [1.8, 3.2] },
    { id: 'puddle-plug', on: 'pavement', weight: 6, size: [0.8, 1.5] },
    { id: 'tide-board', on: 'pavement', weight: 4, size: [1.4, 2] },
    { id: 'paper-fleet', on: 'water', weight: 7, size: [1.6, 2.8] },
    { id: 'bell-buoy', on: 'water', weight: 4, size: [1.4, 2.4] },
    { id: 'sock-mast', on: 'roof', weight: 3, size: [2, 3.2] },
    { id: 'boot-lighthouse', on: 'edge', weight: 6, size: [4, 7] },
  ],
};
