/** Globe 2. Album numbers 41-80. The garden from an ant's point of view, on a windy day. */
import type { RealmDef } from '@game/core';
import { family, guardian, inRealm, legend, single } from '../define.ts';

export const species = inRealm('backyard-wilds', 41, [
  // ------------------------------------------------------------ skipping stones
  ...family({ element: 'pebble', mood: 'sleepy', seal: 'circle', treat: 'rice-ball', ring: 0, build: 'sturdy' }, [
    {
      id: 'pebblob', name: 'Pebblob', tint: ['#8f9aa3', '#dfeef2'],
      moment: 'Born at the edge of a pond, from the first stone that was meant to skip. It said: plop.',
      mischief: 'Does nothing all day, and does it exactly where you wanted to sit.',
      gift: 'Sits next to you. That is all it does, and some days that is everything.',
      askTogether: 'Where is your favourite place to do nothing?',
      trick: ['splash', 'Plop'],
    },
    {
      id: 'triplop', name: 'Triplop', tint: ['#4f7f8c', '#ffd36b'], mood: 'jumpy', build: 'zippy',
      moment: 'Born when a stone jumped three times across the water, or seven, if grandpa does the counting.',
      mischief: 'Jumps best when nobody is looking, and then asks who counted.',
      gift: 'Jumps once for every good thing in your day. It needs a very long pond.',
      askTogether: 'Who can hop longer on one leg, you or me?',
      trick: ['backflip', 'Triple Skip'],
    },
    {
      id: 'keepstone', name: 'Keepstone', tint: ['#5a6fa5', '#f0e2c6'], mood: 'shy', ring: 1,
      moment: 'Born from the perfect skipping stone, the one that was too good to throw.',
      mischief: 'Hides in a trouser pocket on washing day. Now the machine sounds like a helicopter.',
      gift: 'Lives in your coat pocket and is always exactly as warm as your hand.',
      askTogether: 'What do you always have to pick up when you see it?',
      trick: ['glow', 'Pocket Warmth'], needs: { hearts: 4, when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ laundry in the wind
  ...family({ element: 'breeze', mood: 'jumpy', seal: 'zigzag', treat: 'popcorn', ring: 0, build: 'zippy' }, [
    {
      id: 'quacklip', name: 'Quacklip', tint: ['#d9a766', '#e2574c'],
      moment: 'Born when somebody with a peg on each ear and one on the nose opened the door to the postman.',
      mischief: 'Sits on your nose until you talk like a duck.',
      gift: 'Holds on tight, so that nothing you love blows away.',
      askTogether: 'How do you sound when you hold your nose?',
      trick: ['notes', 'Quack and Snap'],
    },
    {
      id: 'shirtwheel', name: 'Shirtwheel', tint: ['#4f9bd9', '#fff6e6'],
      moment: 'Born on a windy washing day, when a wet shirt went right round the line and hugged the neighbour.',
      mischief: 'Waves both sleeves at strangers until somebody waves back.',
      gift: 'Dries your tears with the clean sleeve. Never with the other one.',
      askTogether: 'Who in our street always waves back?',
      trick: ['spin', 'Round the Line'], needs: { when: 'day' },
    },
    {
      id: 'linenoceros', name: 'Linenoceros', tint: ['#f4f1e6', '#7fb2e5'], mood: 'silly', build: 'sturdy',
      moment: 'Born when two people tried to fold a fitted sheet, gave up, and were found inside it, laughing.',
      mischief: 'Charges across the lawn like a rhinoceros and lands on you like a bed sheet.',
      gift: 'Tucks you in at night, and the whole bed smells of wind and sun.',
      askTogether: 'What can we only do when there are two of us?',
      trick: ['float', 'Big Billow'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ the first strawberry
  ...family({ element: 'bloom', mood: 'shy', seal: 'heart', treat: 'warm-milk', ring: 0, build: 'bright' }, [
    {
      id: 'shyberry', name: 'Shyberry', tint: ['#ffd9cf', '#8cc46a'],
      moment: 'Born from a pale strawberry that the whole family came to stare at, until it went red.',
      mischief: 'Hides behind one small leaf and believes that you cannot see the rest.',
      gift: 'Goes red together with you, so that you are not the only one.',
      askTogether: 'What makes you go red?',
      trick: ['peekaboo', 'Red Face'],
    },
    {
      id: 'earlyberry', name: 'Earlyberry', tint: ['#3c5a9e', '#e23d4b'], mood: 'grumpy', daypart: 'dawn',
      moment: 'Born the morning the first strawberry was ripe at last. The blackbird had been up earlier.',
      mischief: 'Gets up at five and tells everybody how early it is.',
      gift: 'Wakes you for the one quiet minute when the whole garden is yours.',
      askTogether: 'What is the first thing you hear in the morning?',
      trick: ['notes', 'Blackbird Song'],
    },
    {
      id: 'strawbelly', name: 'Strawbelly', tint: ['#eec173', '#e8404f'], mood: 'silly',
      moment: 'Born when four people picked strawberries all morning and brought home an empty basket.',
      mischief: 'Says that it was the blackbird. Its bib says something else.',
      gift: 'Has saved the last strawberry for you, behind its back. It is only a little bit bitten.',
      askTogether: 'Which food never makes it all the way home with us?',
      trick: ['juggle', 'Berry Juggle'],
    },
  ]),

  // ------------------------------------------------------------ watering day
  ...family({ element: 'splash', mood: 'silly', seal: 'drop', treat: 'apple-slice', ring: 0, build: 'zippy' }, [
    {
      id: 'knozzle', name: 'Knozzle', tint: ['#2fa36b', '#e8b93f'],
      moment: 'Born inside the garden hose, while somebody looked in to find out why no water was coming out.',
      mischief: 'Dances like a wild snake as soon as the tap is on. Then everybody dances.',
      gift: 'Makes a small rainbow for anyone who holds still.',
      askTogether: 'How long can you stand completely still? Shall we try?',
      trick: ['sneeze', 'Surprise Shower'],
    },
    {
      id: 'wateringo', name: 'Wateringo', tint: ['#ff8fb0', '#2aa7a0'], mood: 'curious', build: 'balanced',
      moment: 'Born the day the smallest gardener watered the tomatoes, both shoes and a sleeping uncle.',
      mischief: 'Waters your feet and checks every morning if you have grown.',
      gift: 'Knows who needs one drop and who needs the whole can.',
      askTogether: 'What do you think makes people grow?',
      trick: ['dance', 'One-Leg Dance'],
    },
    {
      id: 'pouradox', name: 'Pouradox', tint: ['#7f93b8', '#ffd24d'], mood: 'gloomy', ring: 1, build: 'bright',
      moment: 'Born the minute all forty flower pots had been watered by hand, and it began to rain.',
      mischief: 'Waits until the car is clean, the picnic is ready and the washing is out.',
      gift: 'Does your watering for you. Now you can lie in the grass. It is only a bit wet.',
      askTogether: 'If you could order the weather for tomorrow, what would it be?',
      trick: ['rainbow', 'Sorry Rainbow'],
    },
  ]),

  // ------------------------------------------------------------ the plant that everyone forgot
  ...family({ element: 'bloom', mood: 'gloomy', seal: 'drop', treat: 'lemon-drop', ring: 1, build: 'sturdy' }, [
    {
      id: 'thirstle', name: 'Thirstle', tint: ['#b9683f', '#d8c38a'], mood: 'grumpy', seal: 'zigzag', ring: 0,
      moment: 'Born on a balcony, in the one pot that nobody watered, because everybody thought somebody else had.',
      mischief: 'Is so dry that it crackles when it is cross. It is often cross.',
      gift: 'Proves that you can have a prickly day and still bloom.',
      askTogether: 'Who remembers the things that everyone else forgets?',
      trick: ['puff', 'Dusty Cough'],
    },
    {
      id: 'swoonflower', name: 'Swoonflower', tint: ['#6fae5c', '#ff8a78'],
      moment: 'Born when a thirsty plant lay down like an opera singer, got one glass of water and stood up again.',
      mischief: 'Faints. Opens one eye to see if you are looking. Faints again.',
      gift: 'Gets up again every single time, and pulls you up too.',
      askTogether: 'Who is the best actor in our family?',
      trick: ['wink', 'Grand Faint'],
    },
    {
      id: 'geraniumph', name: 'Geraniumph', tint: ['#e5422c', '#3c7a48'], ring: 2,
      moment: 'Born from the geranium that had survived two house moves, three cats and a football.',
      mischief: 'Shows every new plant its scars. The story of the second cat takes all afternoon.',
      gift: 'Says "It will be fine", and you believe it, because it should know.',
      askTogether: 'Who or what is the toughest in our home?',
      trick: ['stars', 'Still Standing'], needs: { hearts: 4, item: 'acorn-crown' },
    },
  ]),

  // ------------------------------------------------------------ the paddling pool that leaks
  ...family({ element: 'splash', mood: 'sleepy', seal: 'circle', treat: 'mango-cube', ring: 1, build: 'sturdy' }, [
    {
      id: 'floppool', name: 'Floppool', tint: ['#45c3cf', '#ffe169'], rarity: 'uncommon',
      moment: 'Born overnight, when the paddling pool went flat, the lawn became a lake, and a frog moved in.',
      mischief: 'Goes flat while you are talking. Pffff. It says that it is still listening.',
      gift: 'Lies in the grass with you until you both have air again.',
      askTogether: 'What keeps disappearing in our home, little by little?',
      trick: ['shrink', 'Gone Flat'],
    },
    {
      id: 'patchlantic', name: 'Patchlantic', tint: ['#2f6fd0', '#ff8a5c'], rarity: 'rare', mood: 'shy',
      moment: 'Born under the eleventh patch, when the paddling pool was more patch than pool.',
      mischief: 'Tries to cover all eleven patches with its hands. It has two hands.',
      gift: 'Shows you every patch. Each one says: we want to keep you.',
      askTogether: 'If a paddling pool were an ocean, who would live in it?',
      trick: ['splash', 'Wave Hello'],
    },
    {
      id: 'poolligator', name: 'Poolligator', tint: ['#4fb06d', '#ffc24a'], rarity: 'epic', ring: 2,
      moment: 'Born when two mums, one grandpa, three cousins and a blow-up alligator got into the pool, and the water got out.',
      mischief: 'Holds its own tail in its mouth to keep the water in. One yawn, and the pool is empty.',
      gift: 'Carries you across the pool on its back, very slowly, like a ferry.',
      askTogether: 'What is much too big for our home, and you want it anyway?',
      trick: ['bubbles', 'Long Soak'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ the kite in the tree
  ...family({ element: 'breeze', mood: 'scared', seal: 'triangle', treat: 'jam-sandwich', ring: 2, build: 'zippy' }, [
    {
      id: 'stuckite', name: 'Stuckite', tint: ['#e8503a', '#3b6fc4'], rarity: 'uncommon', ring: 1,
      moment: 'Born in the top of the tallest tree, where a kite has been sitting since Sunday.',
      mischief: 'Says that it is not stuck. It is enjoying the view. With its eyes shut.',
      gift: 'Flies just high enough for you to still hold its hand.',
      askTogether: 'Where is the highest place you have ever been?',
      trick: ['float', 'Careful Flight'],
    },
    {
      id: 'ladderador', name: 'Ladderador', tint: ['#e0b04a', '#4a9a8f'], rarity: 'rare', mood: 'jumpy', build: 'sturdy',
      moment: 'Born under the tree, when one neighbour climbed up to the kite, one held the ladder and nine gave advice.',
      mischief: 'Wags its whole body when you put a foot on it. Nobody can climb a ladder that wags.',
      gift: 'Stands perfectly still for you. For a ladder that wags, that is love.',
      askTogether: 'Who helps you when something is really stuck?',
      trick: ['grow', 'One Step Higher'], needs: { when: 'together' },
    },
    {
      id: 'branchive', name: 'Branchive', tint: ['#6d8f3c', '#8a5a36'], rarity: 'epic', build: 'sturdy',
      moment: 'Born the day after a storm, when three summers lay under the old tree: a ball, a kite and one left shoe.',
      mischief: 'Is afraid to let go of anything. It has had the postman’s hat since spring.',
      gift: 'Keeps one branch free for you, at exactly the right height.',
      askTogether: 'What have we lost outside that is still out there somewhere?',
      trick: ['confetti', 'Shake the Tree'], needs: { hearts: 4, item: 'acorn-crown' },
    },
  ]),

  // ------------------------------------------------------------ the mud kitchen
  ...family({ element: 'pebble', mood: 'silly', seal: 'wave', treat: 'corn-cake', ring: 0, build: 'balanced' }, [
    {
      id: 'mudumpling', name: 'Mudumpling', tint: ['#e2b464', '#d63f3a'],
      moment: 'Born in the mud kitchen, when a grown-up tried the soup, said "Mmm!" and was given a second helping.',
      mischief: 'Comes out of the bath clean. That lasts about four seconds.',
      gift: 'Cooks for you on grey, wet days. You only have to say "Mmm!"',
      askTogether: 'What did you once eat, just to be kind?',
      trick: ['splash', 'Mud Splat'],
    },
    {
      id: 'mudame', name: 'Mudame', tint: ['#3d6fa8', '#ee6f93'], mood: 'grumpy',
      moment: 'Born when a guest ordered pizza in the mud kitchen, and the cook said: "We have mud."',
      mischief: 'Reads out the menu: mud soup, mud mask and the surprise. The surprise is mud.',
      gift: 'Always has a table for you. It is a tree stump, and it is the best table in town.',
      askTogether: 'What would be on the menu in your restaurant?',
      trick: ['puff', 'Soup of the Day'], needs: { item: 'acorn-crown' },
    },
  ]),

  // ------------------------------------------------------------ dandelion wishes
  ...family({ element: 'breeze', mood: 'scared', seal: 'circle', treat: 'cinnamon-star', ring: 1, build: 'bright' }, [
    {
      id: 'wishoosh', name: 'Wishoosh', tint: ['#f3f6ff', '#c98d5a'],
      moment: 'Born from one big puff: somebody blew too hard, and all the wishes landed in auntie’s tea.',
      mischief: 'Holds its hair with both hands and asks you to breathe the other way.',
      gift: 'Carries your wish to the neighbours, in case they need one.',
      askTogether: 'Which of your wishes has already come true?',
      trick: ['sneeze', 'Wish Sneeze'],
    },
    {
      id: 'dandelawn', name: 'Dandelawn', tint: ['#57a844', '#ffd02e'], mood: 'gloomy', seal: 'zigzag',
      moment: 'Born a year later, when the neighbour’s perfect lawn had a hundred yellow dots and nobody had seen a thing.',
      mischief: 'Trims itself with nail scissors every morning and counts the yellow dots. There is always one more.',
      gift: 'Leaves one corner wild, for bees and for bare feet.',
      askTogether: 'What is messy and beautiful at the same time?',
      trick: ['petals', 'A Hundred Dots'],
    },
  ]),

  // ------------------------------------------------------------ zucchini season
  ...family({ element: 'bloom', mood: 'curious', seal: 'wave', treat: 'cheese-moon', ring: 1, build: 'sturdy' }, [
    {
      id: 'zucchinini', name: 'Zucchinini', tint: ['#ffab2e', '#7dbb4c'],
      moment: 'Born the day the very first zucchini was picked, weighed, measured and photographed like a baby.',
      mischief: 'Tells everyone in the street that it grew all by itself.',
      gift: 'Claps for everything you do for the first time, however small it is.',
      askTogether: 'What did you do all by yourself this week?',
      trick: ['sparks', 'Baby Photo'],
    },
    {
      id: 'zuccolosso', name: 'Zuccolosso', tint: ['#2e6b3a', '#ef6f8c'], mood: 'gloomy',
      moment: 'Born after zucchini soup, zucchini cake and zucchini ice cream, when the neighbours pretended to be out.',
      mischief: 'Rings the bell, lies down on the mat and pretends to be a present.',
      gift: 'Feeds the whole street, and then the street next to it.',
      askTogether: 'What do we have far too much of, and who would like some?',
      trick: ['split', 'Some for Everyone'], needs: { when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ the snail race
  ...family({ element: 'splash', mood: 'curious', seal: 'wave', treat: 'strawberry', ring: 1, build: 'sturdy' }, [
    {
      id: 'escargogo', name: 'Escargogo', tint: ['#c4d94a', '#3fa7a0'],
      moment: 'Born at the start of a snail race, when somebody shouted "Go!" and nothing happened.',
      mischief: 'Turns round after ten centimetres, because it forgot to say goodbye.',
      gift: 'Shows you everything that can only be seen slowly.',
      askTogether: 'What is the smallest thing you saw today?',
      trick: ['spin', 'Hold On Tight!'],
    },
    {
      id: 'slimousine', name: 'Slimousine', tint: ['#3a3350', '#d8e6ee'], mood: 'sleepy', daypart: 'dusk',
      moment: 'Born at bedtime, when the winning snail crossed the line and everybody cheered in pyjamas.',
      mischief: 'Rolls out its own silver carpet and waves at the crowd. There is no crowd.',
      gift: 'Has room for everybody, and nobody ever has to run.',
      askTogether: 'Which way home is the longest and the nicest?',
      trick: ['fireworks', 'Photo Finish'], needs: { when: 'night' },
    },
  ]),

  // ------------------------------------------------------------ the tent in the garden
  ...family({ element: 'breeze', mood: 'scared', seal: 'triangle', treat: 'marshmallow', ring: 2, daypart: 'dusk', build: 'balanced' }, [
    {
      id: 'tentimid', name: 'Tentimid', tint: ['#ff9f45', '#3d4d8c'],
      moment: 'Born the night the family camped in the garden. By eleven o’clock the tent was sleeping alone.',
      mischief: 'Asks "What was that?" after every noise, including its own zip.',
      gift: 'Zips up so that the dark stays outside and the whispers stay in.',
      askTogether: 'Where outside would you like to spend a whole night?',
      trick: ['glow', 'Torch Inside'],
    },
    {
      id: 'tentrum', name: 'Tentrum', tint: ['#e04a2c', '#8fc85a'], mood: 'grumpy', daypart: 'dawn', build: 'zippy',
      moment: 'Born the morning the tent had to go back into the little bag it came out of.',
      mischief: 'Lets you push in three corners and pops out at the fourth.',
      gift: 'Keeps everybody dry, as long as nobody mentions the bag.',
      askTogether: 'What helps when you are so cross that you could pop?',
      trick: ['grow', 'Pop Open'], needs: { when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ the cherry stone
  ...family({ element: 'bloom', mood: 'silly', seal: 'heart', treat: 'cocoa-drop', ring: 2, build: 'zippy' }, [
    {
      id: 'pitooey', name: 'Pitooey', tint: ['#d62f49', '#74ad47'], rarity: 'uncommon',
      moment: 'Born the day grandma won the cherry-stone spitting contest by the length of a garden table.',
      mischief: 'Puffs up its cheeks, looks at you, and waits for you to laugh first.',
      gift: 'Remembers exactly where it landed. Something is going to grow there.',
      askTogether: 'Which silly contest would you win?',
      trick: ['confetti', 'World Record'],
    },
    {
      id: 'cherishade', name: 'Cherishade', tint: ['#f7b6c9', '#7a4a3a'], rarity: 'epic', mood: 'sleepy', build: 'bright',
      moment: 'Born ten summers later, when a tree stood exactly where the winning cherry stone had landed.',
      mischief: 'Drops cherries on people who only wanted a short nap.',
      gift: 'Keeps a cool round shadow for everybody who used to be small.',
      askTogether: 'What could we plant today for somebody in ten years?',
      trick: ['snowfall', 'Cherry Snow'], needs: { hearts: 5, thread: 240 },
    },
  ]),

  // ------------------------------------------------------------ singles: already exactly right
  ...single({ element: 'bloom', mood: 'jumpy', seal: 'triangle', treat: 'honey-toast', ring: 0, build: 'zippy' }, {
    id: 'carrotango', name: 'Carrotango', tint: ['#ff8a2a', '#3fa35a'],
    moment: 'Born when a carrot with two legs came out of the ground, got a name, and could not be eaten any more.',
    mischief: 'Dances out of the salad one minute before dinner.',
    gift: 'Dances with you, even if you have two left feet. It has two orange ones.',
    askTogether: 'What was once too funny or too pretty to eat?',
    trick: ['dance', 'Carrot Tango'],
  }),
  ...single({ element: 'pebble', mood: 'silly', seal: 'circle', treat: 'apple-slice', ring: 1, build: 'bright' }, {
    id: 'compozart', name: 'Compozart', tint: ['#efe06a', '#5fa06a'], rarity: 'rare',
    moment: 'Born under the lid of the compost bin, which only the bravest person in the family ever lifts.',
    mischief: 'Conducts its smells like an orchestra. The old cabbage has a solo.',
    gift: 'Takes the leftovers of a bad day and makes good, warm earth out of them.',
    askTogether: 'If old cabbage played in a band, how would it sound?',
    trick: ['puff', 'Smell Concert'],
  }),
  ...single({ element: 'pebble', mood: 'shy', seal: 'triangle', treat: 'jam-sandwich', ring: 0 }, {
    id: 'gnomotion', name: 'Gnomotion', tint: ['#c93a34', '#6fa0c9'],
    moment: 'Born when the garden gnome stood somewhere else every morning, always with the same innocent face.',
    mischief: 'Moves only when you blink, always a little closer to the cake.',
    gift: 'Guards your garden all night, even if your garden is one flower pot.',
    askTogether: 'What do you think our things do when nobody is looking?',
    trick: ['wink', 'Did It Move?'],
  }),
  ...single({ element: 'pebble', mood: 'jumpy', seal: 'wave', treat: 'mint-leaf', ring: 1, build: 'zippy' }, {
    id: 'wormbulance', name: 'Wormbulance', tint: ['#f0958f', '#4a7be0'], rarity: 'rare',
    moment: 'Born from a note to the teacher: "Sorry we are late. There were so many worms to save."',
    mischief: 'Races to every emergency at one metre per hour, siren on.',
    gift: 'Comes for every small emergency, because small is exactly its size.',
    askTogether: 'Who or what have we rescued together?',
    trick: ['sparks', 'Blue Light'],
  }),
  ...single({ element: 'pebble', mood: 'curious', seal: 'heart', treat: 'blueberry', ring: 2, daypart: 'dusk', build: 'bright' }, {
    id: 'mushrumour', name: 'Mushrumour', tint: ['#8a6aa6', '#f7e6c9'], rarity: 'epic',
    moment: 'Born under the hedge, one night after somebody whispered: "Please do not tell anybody."',
    mischief: 'Tells the tulips what the roses said. The roses had not said anything.',
    gift: 'Passes on only the nice things that were said about you.',
    askTogether: 'What nice thing can you say about somebody who is not here?',
    trick: ['hearts', 'Pass It On'],
  }),

  // ------------------------------------------------------------ guardian and legend
  ...guardian({ element: 'pebble', mood: 'grumpy', seal: 'triangle', treat: 'honey-toast', ring: 2, build: 'sturdy' }, {
    id: 'mossquire', name: 'Mossquire', tint: ['#6c9a3a', '#ffd23f'],
    moment: 'Born when somebody with a stick for a sword said: "Nobody steps on this dandelion."',
    mischief: 'Shouts "Halt!" at bees, at clouds and at its own snail.',
    gift: 'Rides slowly next to you and guards whatever is small. Sometimes that is you.',
    askTogether: 'Which small thing would you protect with a wooden sword?',
    trick: ['petals', 'Dandelion Salute'],
  }),
  ...legend({ element: 'splash', mood: 'shy', seal: 'drop', treat: 'mango-cube', build: 'bright' }, {
    id: 'firstdrop', name: 'Firstdrop', tint: ['#6fd0ee', '#ffe2a0'],
    moment: 'Born after a long dry summer, when somebody held out a hand and asked: "Was that a drop?"',
    mischief: 'Lands on one nose, and then keeps the whole sky waiting.',
    gift: 'Brings the smell of rain on warm stones, and the whole street runs outside.',
    askTogether: 'What can you feel on your face right now?',
    trick: ['splash', 'The Very First Rain'],
  }),
]);

export const realm: RealmDef = {
  id: 'backyard-wilds',
  order: 2,
  name: 'Backyard Wilds',
  tagline: 'The garden, as an ant sees it',
  description: 'Grass is a forest, a watering can is a waterfall, and the washing line is the longest bridge in the world.',
  theme: {
    sky: ['#2f9fe0', '#dff5c4'],
    ground: '#74b84e',
    groundAlt: '#5c9f3f',
    floor: { pattern: 'mown', colours: ['#a3bd84', '#91ad74'] },
    path: '#f8f0d4',
    water: '#45bfe3',
    accent: '#ff5d7a',
    fog: '#d8efc2',
    particles: 'petals',
    music: 'backyard-wilds',
  },
  elements: ['bloom', 'breeze', 'pebble', 'splash'],
  rule: 'windy',
  unlockAfter: 'cozy-hollow',
  guardian: 'mossquire',
  wellName: 'Rain Barrel Well',
  intro: [
    { speaker: 'nana', face: 'calm', text: 'This is the garden, the way an ant sees it. Mind your head. That is a daisy.' },
    { speaker: 'wick', face: 'worried', text: 'There is wind in here? Nobody said there would be wind! Hold the lantern with both hands!' },
    { speaker: 'hurry', face: 'grumpy', text: 'Paved! All of it! Flat, grey, straight ahead! Nothing to look at, nothing to wait for! Must dash!' },
    { speaker: 'nana', face: 'calm', text: 'My grandson. He once tried to iron the lawn. Come, let us see what grows in the gaps.' },
  ],
  outro: [
    { speaker: 'mossquire', face: 'happy', text: 'Now I remember! You do not keep a dandelion. You blow it, and then there are a hundred.' },
    { speaker: 'hurry', face: 'surprised', text: 'Flowers? In every crack? I would have to go... around them? On tiptoe? That will take all day!' },
    { speaker: 'wick', face: 'laughing', text: 'He did it! Around every single one, on tiptoe! And I stood in the wind and did not go out!' },
    { speaker: 'nana', face: 'proud', text: 'That small footprint in the old stone is his. He stood still for me once. Listen... seagulls!' },
  ],
  stages: [
    {
      id: 'bw-01', title: 'Into the Long Grass', kind: 'walk',
      goals: [{ kind: 'walk', meters: 600 }],
      bonus: [{ kind: 'purify', count: 1 }, { kind: 'together', count: 1 }],
      intro: [{ speaker: 'wick', face: 'happy', text: 'The grass is taller than a bus in here! I have counted one blade already. There are more.' }],
      rewards: [{ type: 'buttons', amount: 80 }, { type: 'item', id: 'apple-slice', qty: 3 }],
    },
    {
      id: 'bw-02', title: 'Gone with the Breeze', kind: 'purify',
      goals: [{ kind: 'purify', count: 3 }],
      bonus: [{ kind: 'feeling', count: 2 }, { kind: 'softspot', count: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'It is windy in here, so friends drift a little. If somebody is gone, look again in a while.' }],
      rewards: [{ type: 'thread', amount: 80 }, { type: 'item', id: 'strawberry', qty: 3 }],
    },
    {
      id: 'bw-03', title: 'The Rain Barrel', kind: 'well',
      goals: [{ kind: 'well', count: 3 }],
      bonus: [{ kind: 'walk', meters: 1000 }, { kind: 'feed', count: 3 }],
      rewards: [{ type: 'item', id: 'seed-small', qty: 1 }, { type: 'buttons', amount: 80 }],
      outro: [{ speaker: 'wick', face: 'surprised', text: 'I looked in, and a small flame looked out! He waved at the same time as me!' }],
    },
    {
      id: 'bw-04', title: 'Washing Day', kind: 'match',
      goals: [{ kind: 'purify', count: 2 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 3 }, { kind: 'together', count: 2 }],
      match: { id: 'bw-04-m', name: 'Washing-Line Cheer-Off', foes: [{ speciesId: 'quacklip', level: 6 }, { speciesId: 'knozzle', level: 6 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Shirts that wave! Do you know how long it takes to wave back at a whole washing line? Rushlings!' },
        { speaker: 'wick', face: 'worried', text: 'He brought even more wind. I will cheer from inside your sleeve.' },
      ],
      outro: [{ speaker: 'wick', face: 'laughing', text: 'The Rushlings are swinging on the pegs! And he left his tie on the line. It is waving.' }],
      rewards: [{ type: 'buttons', amount: 110 }, { type: 'thread', amount: 100 }],
    },
    {
      id: 'bw-05', title: 'Today We Have Mud', kind: 'care',
      goals: [{ kind: 'feed', count: 4 }, { kind: 'levelup', count: 1 }],
      bonus: [{ kind: 'hearts', count: 1 }, { kind: 'walk', meters: 1200 }],
      intro: [{ speaker: 'nana', face: 'laughing', text: 'Somebody has cooked for us. It is brown, and it moves. The right answer is "Mmm!"' }],
      outro: [{ speaker: 'wick', face: 'proud', text: 'A crown made of an acorn! I am king until lunch. After that, a friend may need it for a Glow-Up.' }],
      rewards: [{ type: 'item', id: 'acorn-crown', qty: 1 }, { type: 'thread', amount: 90 }],
    },
    {
      id: 'bw-06', title: 'The Long Way Round the Pond', kind: 'walk',
      goals: [{ kind: 'walk', meters: 1600 }, { kind: 'purify', count: 3 }],
      bonus: [{ kind: 'well', count: 3 }, { kind: 'ribbon', count: 2, seal: 'triangle' }],
      outro: [
        { speaker: 'wick', face: 'surprised', text: 'Look, an old stone under the new ones! With a very small footprint in it. Whose is it?' },
        { speaker: 'nana', face: 'calm', text: 'Somebody who once had time to stand still. Come, the pond is this way.' },
      ],
      rewards: [{ type: 'cosmetic', id: 'hat-acorn' }, { type: 'item', id: 'wind-chime', qty: 1 }],
    },
    {
      id: 'bw-07', title: 'The Great Snail Race', kind: 'match',
      goals: [{ kind: 'walk', meters: 800 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'purify', count: 3 }, { kind: 'levelup', count: 2 }],
      match: { id: 'bw-07-m', name: 'Snail Cheer-Off', foes: [{ speciesId: 'escargogo', level: 7 }, { speciesId: 'pebblob', level: 7 }, { speciesId: 'slimousine', level: 8 }] },
      intro: [
        { speaker: 'hurry', face: 'happy', text: 'A race! At last, something sensible! Ready, steady, go! ... Why is nobody going?' },
        { speaker: 'rushling', face: 'surprised', text: 'Next! Next! Ne... oh. It has little eyes on sticks.' },
      ],
      outro: [
        { speaker: 'hurry', face: 'surprised', text: 'Four hours for one metre! I had a snail once. She came last, and I clapped until... No time! Must dash!' },
        { speaker: 'wick', face: 'surprised', text: 'Did he just say he had a snail?' },
      ],
      rewards: [{ type: 'buttons', amount: 130 }, { type: 'item', id: 'seed-bright', qty: 1 }],
    },
    {
      id: 'bw-08', title: 'A Page Full of Leaves', kind: 'album',
      goals: [{ kind: 'discover', count: 4 }],
      bonus: [{ kind: 'purify', count: 1, ring: 2 }, { kind: 'ribbon', count: 2, seal: 'heart' }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'Leaves go into the heaviest book. Flowers without stems go into the egg cup. That is how we keep a summer.' }],
      rewards: [{ type: 'item', id: 'looking-glass', qty: 1 }, { type: 'thread', amount: 120 }],
    },
    {
      id: 'bw-09', title: 'Taller Than Last Week', kind: 'care',
      goals: [{ kind: 'glowup', count: 1 }],
      bonus: [{ kind: 'walk', meters: 1400 }, { kind: 'feed', count: 5 }],
      intro: [{ speaker: 'nana', face: 'proud', text: 'Nobody ever sees it happen. You look away for a moment, and then the trousers are too short.' }],
      rewards: [{ type: 'item', id: 'acorn-crown', qty: 2 }, { type: 'thread', amount: 160 }],
    },
    {
      id: 'bw-10', title: 'Exactly One Dandelion', kind: 'match',
      goals: [{ kind: 'purify', count: 2, element: 'bloom' }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'purify', count: 1, mood: 'grumpy' }, { kind: 'softspot', count: 3 }],
      match: { id: 'bw-10-m', name: 'Ladybird Cheer-Off', foes: [{ speciesId: 'thirstle', level: 8 }, { speciesId: 'gnomotion', level: 8 }, { speciesId: 'tentrum', level: 9 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'A dandelion! In MY path! There is exactly one left, and tomorrow I will pave that too. So tidy!' },
        { speaker: 'rushling', face: 'sad', text: 'Next! Next! Sorry, little flower. Next!' },
      ],
      outro: [
        { speaker: 'rushling', face: 'happy', text: 'We counted the dots on a ladybird. Seven! Can we count another one?' },
        { speaker: 'hurry', face: 'surprised', text: 'Counting dots? On your tummies? In the GRASS? Where is my ruler? No time! Must dash!' },
      ],
      rewards: [{ type: 'buttons', amount: 150 }, { type: 'item', id: 'story-lamp', qty: 1 }],
    },
    {
      id: 'bw-11', title: 'Everybody Breathe In', kind: 'together',
      goals: [{ kind: 'together', count: 3 }, { kind: 'walk', meters: 1100 }],
      bonus: [{ kind: 'purify', count: 4 }, { kind: 'hearts', count: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'Big breath in, slow breath out. That is how you blow a dandelion. It is also how you talk to a knight.' }],
      rewards: [{ type: 'item', id: 'firefly-jar', qty: 3 }, { type: 'buttons', amount: 170 }],
    },
    {
      id: 'bw-12', title: 'The Last Dandelion', kind: 'guardian',
      goals: [{ kind: 'walk', meters: 1600 }, { kind: 'match', count: 1 }, { kind: 'purify', count: 1, speciesId: 'mossquire' }],
      bonus: [{ kind: 'softspot', count: 4 }, { kind: 'together', count: 2 }],
      match: {
        id: 'bw-12-m', name: 'Mossquire', guardian: true,
        foes: [{ speciesId: 'wishoosh', level: 9 }, { speciesId: 'wormbulance', level: 9 }, { speciesId: 'mossquire', level: 10, toughness: 2.5 }],
      },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'That knight! All day long he guards one flower! One! I have wrapped him in Mist. Must dash!' },
        { speaker: 'mossquire', face: 'grumpy', text: 'Halt! Nobody passes! I am guarding... I am guarding... something small?' },
        { speaker: 'wick', face: 'proud', text: 'It is windy and I am staying. Big breath, everybody. Together!' },
      ],
      outro: [{ speaker: 'mossquire', face: 'calm', text: 'A big breath in... and out. Oh. I know this. Come closer, both of you.' }],
      rewards: [{ type: 'cosmetic', id: 'lantern-dewdrop' }, { type: 'buttons', amount: 350 }, { type: 'item', id: 'seed-grand', qty: 1 }],
      bonusRewards: [{ type: 'thread', amount: 220 }, { type: 'item', id: 'sun-bottle', qty: 1 }],
    },
  ],
  props: [
    { id: 'grass-blade-tree', on: 'green', weight: 10, size: [3.5, 6.5] },
    { id: 'daisy-parasol', on: 'green', weight: 8, size: [2, 4] },
    { id: 'flowerpot-house', on: 'green', weight: 4, size: [1.8, 3.2] },
    { id: 'washing-line-bridge', on: 'green', weight: 3, size: [3, 5] },
    { id: 'cracked-slab-sprout', on: 'pavement', weight: 7, size: [0.7, 1.3] },
    { id: 'bluebell-lamp', on: 'pavement', weight: 6, size: [1.8, 3] },
    { id: 'leaf-raft', on: 'water', weight: 4, size: [1.4, 2.6] },
    { id: 'watering-can-falls', on: 'edge', weight: 5, size: [4, 7] },
  ],
};
