/** Globe 5. Album numbers 161-200. */
import type { RealmDef } from '@game/core';
import { family, guardian, inRealm, legend, single } from '../define.ts';

export const species = inRealm('hullabaloo-fair', 161, [
  // ------------------------------------------------------------ the first ride without helper wheels
  ...family({ element: 'play', mood: 'scared', seal: 'circle', treat: 'mango-cube', ring: 0, build: 'zippy' }, [
    {
      id: 'twobble', name: 'Twobble', tint: ['#fff0d2', '#e8503a'],
      moment: 'Born the day the two little helper wheels came off and the whole world leaned to the left.',
      mischief: 'Falls over while standing still, then checks who was looking.',
      gift: 'Falls over first, so that you can see how easy it is to get up again.',
      askTogether: 'What would you like to learn, even if you wobble at first?',
      trick: ['dance', 'Big Wobble'],
    },
    {
      id: 'letgorilla', name: 'Letgorilla', tint: ['#84a873', '#ff9a5c'],
      moment: 'Born from the words "Yes, I am still holding you!", shouted from the far end of the street.',
      mischief: 'Promises that it is holding on, and waves with both arms.',
      gift: 'Runs along behind you with open arms, long after you need it.',
      askTogether: 'What can you do today that you could not do last year?',
      trick: ['wink', 'Still Holding'], needs: { when: 'day' },
    },
    {
      id: 'pedalican', name: 'Pedalican', tint: ['#2a9d9a', '#ffc24a'], mood: 'curious', ring: 1,
      moment: 'Born when a small bicycle rode around the corner and did not look back. Somebody big waved anyway.',
      mischief: 'Rings its bell at parked cars, ducks and people who have already jumped aside.',
      gift: 'Rides ahead, looks around the corner, and comes back to tell you what is there.',
      askTogether: 'What do you think is waiting around the next corner?',
      trick: ['float', 'Ring, Ring, Glide'], needs: { hearts: 4, when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ the cardboard robot
  ...family({ element: 'zap', mood: 'curious', seal: 'zigzag', treat: 'honey-toast', ring: 0, build: 'sturdy' }, [
    {
      id: 'cardbeep', name: 'Cardbeep', tint: ['#5cc6cb', '#ffc53d'],
      moment: 'Born from one shoebox, one biscuit tin, a whole roll of tape and the word "Beep".',
      mischief: 'Is asked to tidy up, blinks twice and says: "Does not compute."',
      gift: 'Understands you perfectly, even on days when you only want to say "Beep".',
      askTogether: 'If we built a robot, which job should it do first?',
      trick: ['sparks', 'Beep Beep Boop'],
    },
    {
      id: 'robstacle', name: 'Robstacle', tint: ['#f2b53a', '#5cc6cb'], mood: 'grumpy',
      moment: 'Born at the school gate, when the robot wanted a goodbye hug and its arms did not bend.',
      mischief: 'Stands in the hall with both arms out and lets nobody past without a hug, a wave or a bow.',
      gift: 'Hugs you with all eight corners.',
      askTogether: 'How does a robot hug? Can you show me?',
      trick: ['hearts', 'Square Hug'],
    },
    {
      id: 'stayborg', name: 'Stayborg', tint: ['#86cfcd', '#f3c65e'], mood: 'sleepy', ring: 1,
      moment: 'Born on recycling day, when the old robot was carried out and, ten minutes later, carried back in.',
      mischief: 'Climbs out of the recycling at night, lies down in the hall and beeps in its sleep.',
      gift: 'Knows that nothing you made yourself is ever rubbish.',
      askTogether: 'What always comes back, however often we tidy it away?',
      trick: ['spin', 'There and Back'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ the school play
  ...family({ element: 'shine', mood: 'shy', seal: 'star', treat: 'lemon-drop', ring: 0, build: 'bright' }, [
    {
      id: 'dramatree', name: 'Dramatree', tint: ['#5a9e4b', '#c98f52'], rarity: 'uncommon',
      moment: 'Born at the school play, when the third tree from the left saw its grandma and waved.',
      mischief: 'Stands perfectly still, then whispers: "Did you see me standing still?"',
      gift: 'Finds you in any crowd and waves with its smallest twig.',
      askTogether: 'If you stood on a stage, who would you look for first?',
      trick: ['petals', 'Secret Wave'],
    },
    {
      id: 'blankespeare', name: 'Blankespeare', tint: ['#d9d24f', '#fdfaf0'], rarity: 'rare', mood: 'scared', ring: 1,
      moment: 'Born in the long silence after "O mighty king, I...", when the whole front row moved its lips.',
      mischief: 'Steps into the light, opens its mouth, and thinks about lunch.',
      gift: 'Whispers the word you are looking for, exactly when you need it.',
      askTogether: 'What do you do when everybody is looking at you?',
      trick: ['shrink', 'Stage Fright'],
    },
    {
      id: 'flopera', name: 'Flopera', tint: ['#b3263a', '#f3c14e'], rarity: 'epic', mood: 'gloomy', ring: 2,
      moment: 'Born the night the moon fell over, the cat walked on, and everybody agreed it was the best show ever.',
      mischief: 'Loses one piece of scenery per song and bows as if it was planned.',
      gift: 'Turns the thing that went wrong into the part people still talk about.',
      askTogether: 'If we put on a show in our living room, what would it be about?',
      trick: ['confetti', 'Grand Finale'], needs: { hearts: 4, item: 'paper-ticket' },
    },
  ]),

  // ------------------------------------------------------------ the drum
  ...family({ element: 'tune', mood: 'jumpy', seal: 'wave', treat: 'corn-cake', ring: 0 }, [
    {
      id: 'potatatam', name: 'Potatatam', tint: ['#9fb0bf', '#d98c45'],
      moment: 'Born on the kitchen floor from one pot, two spoons and no plan.',
      mischief: 'Waits until somebody picks up the phone. Then comes the big solo.',
      gift: 'Hears a beat in everything: the stairs, the rain, the washing machine.',
      askTogether: 'What in our kitchen makes the best sound?',
      trick: ['notes', 'Pot Solo'],
    },
    {
      id: 'tantadrum', name: 'Tantadrum', tint: ['#e23d3d', '#35b5a8'], daypart: 'dawn',
      moment: 'Born on a birthday, when an aunt handed over a very big drum, smiled, and drove home.',
      mischief: 'Practises at six in the morning, while the beat is still fresh.',
      gift: 'Lets you drum out everything that is too big for words.',
      askTogether: 'What is the loudest present you ever got or gave?',
      trick: ['puff', 'Boom!'],
    },
    {
      id: 'rumpustra', name: 'Rumpustra', tint: ['#e0a93a', '#7d4fb0'], mood: 'silly', ring: 1,
      moment: 'Born when the neighbour came to complain about the noise and stayed to play the saucepan lids.',
      mischief: 'Marches through every room in a long line and comes back longer.',
      gift: 'Always marches exactly as fast as the smallest feet.',
      askTogether: 'If our family were a band, who would play what?',
      trick: ['dance', 'Living Room Parade'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ the board game that always ends in trouble
  ...family({ element: 'play', mood: 'grumpy', seal: 'triangle', treat: 'cheese-moon', ring: 0 }, [
    {
      id: 'rerollo', name: 'Rerollo', tint: ['#f3e3c3', '#d93a3a'],
      moment: 'Born under the big cupboard, when an arm came out with the dice and a voice said: "It was a six!"',
      mischief: 'Falls off the table on purpose. That did not count! That one did not count either!',
      gift: 'Gives you another try and does not ask why you need one.',
      askTogether: 'When did you wish for a second try?',
      trick: ['backflip', 'Roll Again'],
    },
    {
      id: 'paragraffe', name: 'Paragraffe', tint: ['#f0c96a', '#3f8f7f'], ring: 1,
      moment: 'Born the day somebody finally read the rules, after six years, and we had all been playing it wrong.',
      mischief: 'Reads the rules aloud in twenty-three languages before anybody may start.',
      gift: 'Knows every rule, and also knows when it is kinder to forget one.',
      askTogether: 'Which rule would you change for one day?',
      trick: ['grow', 'Small Print'],
    },
    {
      id: 'boardquake', name: 'Boardquake', tint: ['#2f8f83', '#e2503f'], ring: 1,
      moment: 'Born two moves before the end, when the board "just fell" off the table.',
      mischief: 'Shakes whenever it is losing and says: "That must have been a bus."',
      gift: 'Picks up all the pieces and asks: "Same colours as before?"',
      askTogether: 'Which game do we love, even though it always ends in trouble?',
      trick: ['split', 'Table Quake'],
    },
  ]),

  // ------------------------------------------------------------ the kitchen disco
  ...family({ element: 'shine', mood: 'silly', seal: 'spiral', treat: 'popcorn', ring: 0, build: 'bright' }, [
    {
      id: 'mopolka', name: 'Mopolka', tint: ['#ffd23f', '#7cc8ea'], rarity: 'uncommon',
      moment: 'Born when somebody was sent to mop the kitchen floor and asked the mop to dance.',
      mischief: 'Dances the floor clean, and then dances it dirty again, because it was so nice.',
      gift: 'Makes every boring job exactly three songs long.',
      askTogether: 'Which song makes your feet move, even in the kitchen?',
      trick: ['bubbles', 'Soapsuds Swirl'],
    },
    {
      id: 'discolander', name: 'Discolander', tint: ['#b9c3cf', '#ffb36b'], rarity: 'rare', ring: 1, daypart: 'dusk',
      moment: 'Born when somebody put a torch under the colander, and the whole ceiling began to dance.',
      mischief: 'Lets the spaghetti wait, because the light is so good right now.',
      gift: 'Sprinkles stars on every wall, and the plainest wall gets the most.',
      askTogether: 'Can you dance like spaghetti? And like a fridge?',
      trick: ['stars', 'Ceiling Stars'],
    },
    {
      id: 'tiptoegether', name: 'Tiptoegether', tint: ['#34407f', '#f7b6c6'], rarity: 'epic', mood: 'sleepy', seal: 'heart', ring: 2, daypart: 'dusk',
      moment: 'Born during the slow song, when somebody small danced standing on somebody’s big feet.',
      mischief: 'Asks for one more slow song whenever somebody says "bed".',
      gift: 'Keeps a place on its feet for you, even when you are nearly too tall.',
      askTogether: 'Whose feet have you danced on, or who has danced on yours?',
      trick: ['hearts', 'Slow Song'], needs: { hearts: 4, item: 'paper-ticket' },
    },
  ]),

  // ------------------------------------------------------------ karaoke
  ...family({ element: 'tune', mood: 'shy', seal: 'star', treat: 'strawberry', ring: 1, build: 'bright' }, [
    {
      id: 'hairoke', name: 'Hairoke', tint: ['#a9e3cc', '#f48fb1'], rarity: 'uncommon',
      moment: 'Born in front of the bathroom mirror, with a hairbrush for a microphone and a towel for long hair.',
      mischief: 'Gives a very long concert while the whole family hops from foot to foot outside the door.',
      gift: 'Tells the mirror how wonderful you are, until you both believe it.',
      askTogether: 'Which face do you only make in the mirror? Can you show me?',
      trick: ['spin', 'Towel Toss'],
    },
    {
      id: 'fantenor', name: 'Fantenor', tint: ['#5fc7c9', '#ffe27a'], rarity: 'rare', mood: 'silly',
      moment: 'Born on a hot afternoon, when somebody sang into the fan and a robot sang back.',
      mischief: 'Turns its head from left to right, so that everybody gets one word of the song.',
      gift: 'Makes even a small voice sound like a very important robot.',
      askTogether: 'Where does your voice sound funniest: in a bucket, in a tunnel, in the bath?',
      trick: ['notes', 'Breezy Aria'], needs: { when: 'together' },
    },
    {
      id: 'microphoenix', name: 'Microphoenix', tint: ['#ff7a2e', '#dfe4ea'], rarity: 'epic', mood: 'jumpy', ring: 2,
      moment: 'Born when the grown-up who "never sings" took the microphone for one song and kept it until midnight.',
      mischief: 'Says "This is really my last song" and rises again. And again.',
      gift: 'Hands you the microphone and hums the quiet part, so that you can shine.',
      askTogether: 'Who says "I cannot sing" and then sings the loudest?',
      trick: ['fireworks', 'Really the Last Song'], needs: { hearts: 4, item: 'paper-ticket' },
    },
  ]),

  // ------------------------------------------------------------ the claw machine
  ...family({ element: 'zap', mood: 'gloomy', seal: 'drop', treat: 'marshmallow', ring: 1, build: 'zippy' }, [
    {
      id: 'clawmost', name: 'Clawmost', tint: ['#8b98ab', '#ffcf33'],
      moment: 'Born in the one whole second when the claw really, really held the little unicorn.',
      mischief: 'Lifts your keys, your hat and your sandwich, and drops each one right beside you.',
      gift: 'Knows when it is time to say: "Never mind. Let us eat something."',
      askTogether: 'If the claw could reach anything in the world, what should it bring us?',
      trick: ['juggle', 'Nearly'],
    },
    {
      id: 'conicorn', name: 'Conicorn', tint: ['#ff7f32', '#fff4e0'],
      moment: 'Born on the ninth try, when the claw went for the unicorn and came up with a plush traffic cone.',
      mischief: 'Says it is a unicorn. To be fair, it does have a point.',
      gift: 'Is the prize nobody wished for and nobody would ever give back.',
      askTogether: 'Which strange thing of yours would you never give away?',
      trick: ['rainbow', 'A Good Point'],
    },
  ]),

  // ------------------------------------------------------------ two people, one costume, too many legs
  ...family({ element: 'play', mood: 'jumpy', seal: 'triangle', treat: 'rice-ball', ring: 1, build: 'zippy' }, [
    {
      id: 'threelegant', name: 'Threelegant', tint: ['#2fa7a0', '#ff6f61'],
      moment: 'Born at sports day, when two dads had three legs and four opinions.',
      mischief: 'Falls over very elegantly and blames the middle leg.',
      gift: 'Counts "one, two" until you both mean the same foot.',
      askTogether: 'What is harder with two people, and what is easier?',
      trick: ['spin', 'Three-Leg Waltz'],
    },
    {
      id: 'halfalion', name: 'Halfalion', tint: ['#ffc23a', '#c2377a'], mood: 'sleepy', seal: 'wave', ring: 2, build: 'sturdy',
      moment: 'Born inside a lion for two, when the front half wanted to dance and the back half wanted a snack.',
      mischief: 'Says hello at the front while its back is still in the other room.',
      gift: 'Always thanks the back half first. Without it there would be no lion.',
      askTogether: 'Would you rather be the front or the back of a lion?',
      trick: ['split', 'Two Halves'], needs: { when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ magic tricks that nearly work
  ...family({ element: 'shine', mood: 'curious', seal: 'moon', treat: 'blueberry', ring: 1, build: 'zippy' }, [
    {
      id: 'nosewhere', name: 'Nosewhere', tint: ['#e5433b', '#ffd9a0'],
      moment: 'Born when an uncle said "I have got your nose!" and somebody small ran to the mirror to check.',
      mischief: 'Follows the smell of fresh waffles down three streets and forgets which face it belongs to.',
      gift: 'Always finds its way back to the middle of your face.',
      askTogether: 'If your nose went for a walk, what would it like to smell first?',
      trick: ['peekaboo', 'Got Your Nose'],
    },
    {
      id: 'hatishoo', name: 'Hatishoo', tint: ['#2a2f63', '#f6c7d4'], mood: 'shy', ring: 2,
      moment: 'Born when the rabbit sneezed inside the hat, and the whole audience pretended not to hear.',
      mischief: 'Sneezes out whatever is inside: a spoon, a slipper, half of yesterday’s lunch.',
      gift: 'Gasps at your trick every time, even though it knows how it works.',
      askTogether: 'Do you like to know how a trick works, or would you rather wonder?',
      trick: ['sneeze', 'Atishoo!'],
    },
  ]),

  // ------------------------------------------------------------ the toy with the button
  ...family({ element: 'zap', mood: 'jumpy', seal: 'zigzag', treat: 'cocoa-drop', ring: 0, build: 'bright' }, [
    {
      id: 'pushalala', name: 'Pushalala', tint: ['#ffd02e', '#7a55c7'],
      moment: 'Born when somebody pressed the yellow button for the sixtieth time and the little car sang: "Let’s go!"',
      mischief: 'Knows only one song. Luckily it is very short. Unluckily it is very loud.',
      gift: 'Is just as happy the hundredth time as the first.',
      askTogether: 'Which button would you love to press, just to see what happens?',
      trick: ['sparks', 'Press Me'],
    },
    {
      id: 'gigglitch', name: 'Gigglitch', tint: ['#2f6fd0', '#ff5d5d'], mood: 'sleepy', daypart: 'night',
      moment: 'Born at night, when a toy at the bottom of the box said "Let’s go!" and nobody had touched it.',
      mischief: 'Says "Turn left!" in the dark, very slowly, because its batteries are nearly empty.',
      gift: 'Gets slower and slower in the evening, until you are both ready to park.',
      askTogether: 'If one of your toys could talk at night, what would it say?',
      trick: ['glow', 'Low Battery'], needs: { when: 'night' },
    },
  ]),

  // ------------------------------------------------------------ bumper cars
  ...family({ element: 'zap', mood: 'silly', seal: 'circle', treat: 'jam-sandwich', ring: 0, build: 'zippy' }, [
    {
      id: 'bumpardon', name: 'Bumpardon', tint: ['#2f8f5b', '#ffe9bd'],
      moment: 'Born when the politest person in the family got into a bumper car and said "Pardon!" forty-one times.',
      mischief: 'Bumps into you, lifts its hat, backs up politely, and does it again.',
      gift: 'Makes bumping into somebody feel like saying hello.',
      askTogether: 'Who would you be happy to bump into today?',
      trick: ['backflip', 'Bump and Bow'],
    },
    {
      id: 'jamboreep', name: 'Jamboreep', tint: ['#ff5c7a', '#37c2c9'], mood: 'jumpy', ring: 1,
      moment: 'Born when the bumper cars were switched off, and six cousins drove on with their mouths: "Brrrm! Boing!"',
      mischief: 'Blocks the hallway and shouts "After you!" until nobody can move.',
      gift: 'Needs no battery and no track. One good "Brrrm" is enough, and you are on your way.',
      askTogether: 'Which noises can you make with your mouth? A car? A drum? A door?',
      trick: ['confetti', 'Happy Honking'], needs: { when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ the dress-up box
  ...family({ element: 'play', mood: 'shy', seal: 'star', treat: 'cinnamon-star', ring: 0 }, [
    {
      id: 'tutuboot', name: 'Tutuboot', tint: ['#5fb35f', '#ff9ecb'],
      moment: 'Born on a perfectly normal Tuesday, when somebody went shopping in a tutu, rubber boots and a dragon tail.',
      mischief: 'Has worn the same costume for two weeks. In bed. In the bath. At the dentist.',
      gift: 'Lets you be a dragon on the outside while you are shy on the inside.',
      askTogether: 'Who would you like to be for one whole Tuesday?',
      trick: ['splash', 'Rubber Boot Ballet'],
    },
    {
      id: 'boalero', name: 'Boalero', tint: ['#f2559a', '#f4c95d'], mood: 'grumpy', seal: 'spiral', ring: 1,
      moment: 'Born the evening grandpa came to dinner in the pink feather boa and only said: "What? It is Thursday."',
      mischief: 'Drops pink feathers into the soup and calls it decoration.',
      gift: 'Makes everybody at the table feel a little fabulous.',
      askTogether: 'What should we all wear to dinner tomorrow?',
      trick: ['petals', 'Feather Flourish'],
    },
  ]),

  // ------------------------------------------------------------ one of a kind
  ...single({ element: 'tune', mood: 'shy', seal: 'triangle', treat: 'blueberry', ring: 1 }, {
    id: 'waitingale', name: 'Waitingale', tint: ['#5c7fae', '#d9dee6'], rarity: 'rare',
    moment: 'Born in the school concert, from the child with the triangle, who waited eleven minutes for one ting.',
    mischief: 'Counts very quietly, all day long, and jumps when you say "now".',
    gift: 'Waits with you as long as it takes, and then: ting!',
    askTogether: 'If we are both quiet now, how many sounds can we hear?',
    trick: ['notes', 'One Ting'],
  }),
  ...single({ element: 'zap', mood: 'curious', seal: 'wave', treat: 'mint-leaf', ring: 0, build: 'zippy' }, {
    id: 'tallmost', name: 'Tallmost', tint: ['#8fdcbb', '#ff7a52'],
    moment: 'Born at the big ride, one finger below the line that says: "You must be this tall."',
    mischief: 'Lies down beside the sign and says: "There. Long enough."',
    gift: 'Keeps your place in the queue until next summer. Then you will both be tall enough.',
    askTogether: 'What do you want to do as soon as you are big enough?',
    trick: ['grow', 'One More Finger'],
  }),
  ...single({ element: 'play', mood: 'sleepy', seal: 'moon', treat: 'warm-milk', ring: 0, build: 'sturdy' }, {
    id: 'halloon', name: 'Halloon', tint: ['#b7a9d6', '#f59ac0'],
    moment: 'Born three days after the party, when a tired balloon floated down the dark hall at face height.',
    mischief: 'Comes around the corner very slowly. It only wants to say good night.',
    gift: 'Stays when the party is over, until it is all right that it is over.',
    askTogether: 'What do you do when a lovely day is over?',
    trick: ['float', 'Slow Drift'],
  }),
  ...single({ element: 'shine', mood: 'scared', seal: 'star', treat: 'marshmallow', ring: 2, daypart: 'dusk', build: 'bright' }, {
    id: 'fizzper', name: 'Fizzper', tint: ['#27357a', '#ffb68a'], rarity: 'epic',
    moment: 'Born under a big coat, when the fireworks were beautiful and much too loud.',
    mischief: 'Puts earmuffs on everything: the doorbell, the blender and your uncle.',
    gift: 'Goes off without a sound, so that small ears can enjoy the big colours too.',
    askTogether: 'Which sounds are too loud for you, and which ones do you love?',
    trick: ['fireworks', 'Quiet Bang'],
  }),
  ...single({ element: 'shine', mood: 'scared', seal: 'drop', treat: 'mango-cube', ring: 2 }, {
    id: 'tiglitter', name: 'Tiglitter', tint: ['#f58a2c', '#ffe28a'], rarity: 'rare',
    moment: 'Born in the bath, when the painted tiger went down the drain but its glitter stayed until spring.',
    mischief: 'Leaves half a tiger on your pillow and sparkles in the butter.',
    gift: 'Twinkles at you from the sofa, long after the party, to say: that was fun.',
    askTogether: 'If your face could be painted right now, what would you be?',
    trick: ['snowfall', 'Forever Glitter'],
  }),

  // ------------------------------------------------------------ the guardian and the legend
  ...guardian({ element: 'tune', mood: 'gloomy', seal: 'spiral', treat: 'apple-slice', ring: 2, build: 'sturdy' }, {
    id: 'carouselle', name: 'Carouselle', tint: ['#fbeed3', '#2b9c98'],
    moment: 'Born the day a child leaned down to the carousel horse and asked: "Where would YOU like to go?"',
    mischief: 'Gallops in circles with a packed suitcase and never gets any closer to the sea.',
    gift: 'Carries you past the same waving person forty times, and it is lovely every time.',
    askTogether: 'If you had a whole day off, where would we go?',
    trick: ['rainbow', 'Day Off Gallop'],
  }),
  ...legend({ element: 'tune', mood: 'curious', seal: 'star', treat: 'popcorn', daypart: 'dusk', build: 'bright' }, {
    id: 'encora', name: 'Encora', tint: ['#ffcf4a', '#7d3fb5'],
    moment: 'Born after the very last bow, when one small voice shouted "Again!" and then everybody did.',
    mischief: 'Bows, says goodbye, and peeks out from behind the curtain seven more times.',
    gift: 'Laughs at your joke as if it were brand new, even the ninth time.',
    askTogether: 'What do you always want to do "just one more time"?',
    trick: ['confetti', 'One More Time'],
  }),
]);

export const realm: RealmDef = {
  id: 'hullabaloo-fair',
  order: 5,
  name: 'Hullabaloo Fair',
  tagline: 'The fair that always goes round once more',
  description: 'Carousel hills, popcorn clouds, a mountain you can slide down, and a queue in front of all of it.',
  theme: {
    sky: ['#35206e', '#ff9560'],
    ground: '#b3486a',
    groundAlt: '#983a5a',
    floor: { pattern: 'tent', colours: ['#b3486a', '#e08f8c'] },
    path: '#ffe7b0',
    water: '#3f9fd8',
    accent: '#17ad99',
    fog: '#ffb8a0',
    particles: 'confetti',
    music: 'hullabaloo-fair',
  },
  elements: ['play', 'zap', 'tune', 'shine'],
  rule: 'carnival',
  unlockAfter: 'crumb-kingdom',
  guardian: 'carouselle',
  wellName: 'Lemonade Well',
  intro: [
    { speaker: 'nana', face: 'happy', text: 'The Hullabaloo Fair! First you hear it, then you smell it, and then you run.' },
    { speaker: 'wick', face: 'surprised', text: 'But nobody is running. They are all standing in line. Even the popcorn!' },
    { speaker: 'hurry', face: 'proud', text: 'Order at last! A queue for the rides, a queue for the music, a queue for the queue! Next!' },
    { speaker: 'nana', face: 'calm', text: 'He once waited a whole day at this fair, for one round on a white horse. Come. Let us find her.' },
  ],
  outro: [
    { speaker: 'carouselle', face: 'happy', text: 'I remember! Round and round, and each time somebody waved as if I had been gone for a year.' },
    { speaker: 'hurry', face: 'surprised', text: 'One round? For me? I was seven, and I stood in that queue until the lights went out. I... Must dash!' },
    { speaker: 'wick', face: 'laughing', text: 'He went round TWICE and shouted "Wheee"! Then he ran off and lost an old ticket.' },
    { speaker: 'nana', face: 'calm', text: 'Admit two: one big, one small. We never got our turn that day. The other half must be up in the attic.' },
  ],
  stages: [
    {
      id: 'hf-01', title: 'A Queue for Everything', kind: 'walk',
      goals: [{ kind: 'walk', meters: 800 }],
      bonus: [{ kind: 'purify', count: 2 }, { kind: 'together', count: 1 }],
      intro: [{ speaker: 'wick', face: 'surprised', text: 'I asked what they are queueing for. Nobody knows! They saw a queue, so they stood in it.' }],
      rewards: [{ type: 'buttons', amount: 100 }, { type: 'item', id: 'popcorn', qty: 3 }],
    },
    {
      id: 'hf-02', title: 'The Third Tree from the Left', kind: 'purify',
      goals: [{ kind: 'purify', count: 3 }],
      bonus: [{ kind: 'feeling', count: 2 }, { kind: 'softspot', count: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'Somebody over there is waving at us, very secretly. Wave back. But secretly!' }],
      rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'lemon-drop', qty: 3 }],
    },
    {
      id: 'hf-03', title: 'Lemonade for Two', kind: 'well',
      goals: [{ kind: 'well', count: 3 }],
      bonus: [{ kind: 'walk', meters: 1500 }, { kind: 'feed', count: 3 }],
      rewards: [{ type: 'item', id: 'seed-bright', qty: 1 }, { type: 'buttons', amount: 100 }],
      outro: [{ speaker: 'wick', face: 'happy', text: 'One glass, two straws! Nana says that is not a mistake. That is the recipe.' }],
    },
    {
      id: 'hf-04', title: 'The Kitchen Disco', kind: 'match',
      goals: [{ kind: 'purify', count: 1, element: 'shine' }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 3 }, { kind: 'together', count: 2 }],
      match: { id: 'hf-04-m', name: 'Kitchen Disco Cheer-Off', foes: [{ speciesId: 'mopolka', level: 15 }, { speciesId: 'potatatam', level: 15 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Dancing with a mop? Not without a number! One dancer at a time! Next, please!' },
        { speaker: 'wick', face: 'happy', text: 'One at a time? But then who turns you round? This calls for a Cheer-Off!' },
      ],
      outro: [
        { speaker: 'hurry', face: 'surprised', text: 'My foot! It is tapping! Who allowed my foot to... No time! Must dash!' },
        { speaker: 'wick', face: 'laughing', text: 'He ran for the exit. There is a queue at the exit. He made it himself!' },
      ],
      rewards: [{ type: 'buttons', amount: 130 }, { type: 'thread', amount: 120 }],
    },
    {
      id: 'hf-05', title: 'Two Hands in One Popcorn', kind: 'care',
      goals: [{ kind: 'feed', count: 4 }, { kind: 'levelup', count: 2 }],
      bonus: [{ kind: 'hearts', count: 1 }, { kind: 'walk', meters: 1600 }],
      intro: [{ speaker: 'nana', face: 'laughing', text: 'Nobody can sing, dance and queue on an empty stomach. One bag of popcorn, two hands. That is the rule.' }],
      outro: [{ speaker: 'wick', face: 'surprised', text: 'A golden ticket stub, right at the bottom! "One big, one small." Some friends need one for their Glow-Up.' }],
      rewards: [{ type: 'item', id: 'paper-ticket', qty: 1 }, { type: 'thread', amount: 120 }],
    },
    {
      id: 'hf-06', title: 'Up the Helter-Skelter', kind: 'walk',
      goals: [{ kind: 'walk', meters: 1800 }, { kind: 'purify', count: 4 }],
      bonus: [{ kind: 'well', count: 4 }, { kind: 'ribbon', count: 2, seal: 'star' }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'A helter-skelter is a staircase with a reward. Take your time. The slide will still be there.' }],
      outro: [{ speaker: 'wick', face: 'happy', text: 'Ladies, gentlemen and popcorn! Make way for the new ringmaster!' }],
      rewards: [{ type: 'item', id: 'wind-chime', qty: 1 }, { type: 'cosmetic', id: 'hat-ringmaster' }],
    },
    {
      id: 'hf-07', title: 'Bumpers and Pardons', kind: 'match',
      goals: [{ kind: 'walk', meters: 900 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'purify', count: 3 }, { kind: 'levelup', count: 2 }],
      match: { id: 'hf-07-m', name: 'Bumper Car Cheer-Off', foes: [{ speciesId: 'bumpardon', level: 17 }, { speciesId: 'pushalala', level: 17 }, { speciesId: 'conicorn', level: 18 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Bumper cars? One behind the other, please! And no bumping! Next, next, next!' },
        { speaker: 'rushling', face: 'happy', text: 'Next! Next! Next! ...May I bump? Just once? Just softly?' },
      ],
      outro: [{ speaker: 'wick', face: 'laughing', text: 'The Rushling bumped into Count Hurry, said "Pardon!" and did it again. He nearly smiled!' }],
      rewards: [{ type: 'buttons', amount: 170 }, { type: 'item', id: 'seed-bright', qty: 1 }],
    },
    {
      id: 'hf-08', title: 'New Faces, Painted Faces', kind: 'album',
      goals: [{ kind: 'discover', count: 3 }],
      bonus: [{ kind: 'purify', count: 1, ring: 2 }, { kind: 'feeling', count: 3 }],
      intro: [{ speaker: 'wick', face: 'surprised', text: 'That tiger over there said hello to me. And that hat sneezed! Look twice, please!' }],
      rewards: [{ type: 'item', id: 'looking-glass', qty: 1 }, { type: 'thread', amount: 160 }],
    },
    {
      id: 'hf-09', title: 'I Spy in the Queue', kind: 'together',
      goals: [{ kind: 'together', count: 3 }, { kind: 'walk', meters: 1000 }],
      bonus: [{ kind: 'purify', count: 2, mood: 'shy' }, { kind: 'hearts', count: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'The best talks of my life were in queues. Stand next to somebody you like and begin with: I spy...' }],
      rewards: [{ type: 'item', id: 'paper-ticket', qty: 2 }, { type: 'buttons', amount: 180 }],
    },
    {
      id: 'hf-10', title: 'Two Moves Before the End', kind: 'match',
      goals: [{ kind: 'purify', count: 2, element: 'play' }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 3 }, { kind: 'walk', meters: 2000 }],
      match: { id: 'hf-10-m', name: 'Board Game Cheer-Off', foes: [{ speciesId: 'rerollo', level: 19 }, { speciesId: 'paragraffe', level: 19 }, { speciesId: 'boardquake', level: 20 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'A board game? How long does that take? Two hours? I declare myself the winner! Next!' },
        { speaker: 'nana', face: 'calm', text: 'He always jumped up two moves before the end. I think he could not bear that it was nearly over.' },
      ],
      outro: [
        { speaker: 'hurry', face: 'surprised', text: 'Over already? I was just beginning to... Nonsense! No time! Must dash!' },
        { speaker: 'wick', face: 'laughing', text: 'He took the little red pawn with him. He thinks that nobody saw it.' },
      ],
      rewards: [{ type: 'buttons', amount: 190 }, { type: 'item', id: 'story-lamp', qty: 1 }],
    },
    {
      id: 'hf-11', title: 'Grown a Little Louder', kind: 'care',
      goals: [{ kind: 'glowup', count: 1 }, { kind: 'walk', meters: 900 }],
      bonus: [{ kind: 'levelup', count: 3 }, { kind: 'ribbon', count: 3 }],
      intro: [{ speaker: 'nana', face: 'proud', text: 'First somebody sings in the bathroom. Then in the kitchen. And one day the whole street claps.' }],
      outro: [
        { speaker: 'wick', face: 'laughing', text: 'Somebody in the queue hummed. Somebody danced. Now the whole queue is dancing! Nana calls it a parade!' },
        { speaker: 'rushling', face: 'happy', text: 'Next, next, left, right! Next, next, left, right!' },
      ],
      rewards: [{ type: 'item', id: 'firefly-jar', qty: 3 }, { type: 'buttons', amount: 200 }],
    },
    {
      id: 'hf-12', title: 'A Day Off for Carouselle', kind: 'guardian',
      goals: [{ kind: 'walk', meters: 1700 }, { kind: 'match', count: 1 }, { kind: 'purify', count: 1, speciesId: 'carouselle' }],
      bonus: [{ kind: 'softspot', count: 5 }, { kind: 'together', count: 3 }],
      match: {
        id: 'hf-12-m', name: 'Carouselle', guardian: true,
        foes: [{ speciesId: 'halfalion', level: 20 }, { speciesId: 'jamboreep', level: 21 }, { speciesId: 'carouselle', level: 22, toughness: 1.9 }],
      },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'That horse runs all day and never arrives! So: Mist! And the longest queue of them all!' },
        { speaker: 'carouselle', face: 'sad', text: 'Forty rounds a day past the same place... and I cannot remember who used to wave there.' },
        { speaker: 'wick', face: 'worried', text: 'Her suitcase is packed, and she does not know where to go. Come on! Loud, gentle and all together!' },
      ],
      outro: [{ speaker: 'carouselle', face: 'calm', text: 'What a round! Come closer. No, not one at a time. All of you. I think I know this wave...' }],
      rewards: [{ type: 'cosmetic', id: 'lantern-carousel' }, { type: 'buttons', amount: 450 }, { type: 'item', id: 'seed-grand', qty: 1 }],
      bonusRewards: [{ type: 'thread', amount: 300 }, { type: 'item', id: 'sun-bottle', qty: 1 }],
    },
  ],
  props: [
    { id: 'popcorn-tree', on: 'green', weight: 10, size: [3, 5.5] },
    { id: 'sugar-cloud-bush', on: 'green', weight: 8, size: [1.3, 2.6] },
    { id: 'striped-tent', on: 'green', weight: 5, size: [2.6, 4.2] },
    { id: 'little-carousel', on: 'green', weight: 3, size: [2.4, 3.8] },
    { id: 'bulb-garland-post', on: 'pavement', weight: 6, size: [2.4, 3.4] },
    { id: 'queue-rope', on: 'pavement', weight: 6, size: [0.9, 1.3] },
    { id: 'swan-boat', on: 'water', weight: 4, size: [1.6, 2.8] },
    { id: 'helter-skelter', on: 'edge', weight: 5, size: [5, 8] },
  ],
};
