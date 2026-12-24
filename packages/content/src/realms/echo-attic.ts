/** Globe 6. Album numbers 201-240. The attic answers: help one friend, and more of the same element come to listen. */
import type { RealmDef } from '@game/core';
import { family, guardian, inRealm, legend, single } from '../define.ts';

export const species = inRealm('echo-attic', 201, [
  // ------------------------------------------------------------ the mixtape
  ...family({ element: 'tune', mood: 'silly', seal: 'infinity', treat: 'jam-sandwich', ring: 0, build: 'zippy' }, [
    {
      id: 'recordito', name: 'Recordito', tint: ['#ff8a6b', '#4a3a5c'], mood: 'jumpy',
      moment: 'Born by the radio, with one finger on "record". Nobody moved, nobody breathed. Then the dog sang along.',
      mischief: 'Shushes everybody who makes a sound. The fridge has been shushed twice.',
      gift: 'Plays the song exactly the way you remember it: with the dog.',
      askTogether: 'If we recorded our breakfast, what would you hear?',
      trick: ['notes', 'Press Play'],
    },
    {
      id: 'mixtapir', name: 'Mixtapir', tint: ['#5f4a8c', '#f4c23f'], seal: 'spiral', build: 'sturdy',
      moment: 'Born when the tape hung out like a long brown tongue, and only a pencil could wind it back in.',
      mischief: 'Eats the tape at the best part and hums the rest with its mouth full.',
      gift: 'Puts songs in such an order that they say what you do not dare to say.',
      askTogether: 'Which three songs would you put on a tape for me?',
      trick: ['spin', 'Pencil Rescue'],
    },
    {
      id: 'singawrong', name: 'Singawrong', tint: ['#2b9c8f', '#ffb45e'], ring: 1, build: 'bright',
      moment: 'Born the day the old tape turned up again, and the whole family still knew all the wrong words.',
      mischief: 'Sings the wrong words so proudly that the tape begins to doubt itself.',
      gift: 'Proves that a song is only really yours when you all sing it wrong together.',
      askTogether: 'Which song do we always sing wrong?',
      trick: ['dance', 'Full Volume'], needs: { item: 'tuning-fork' },
    },
  ]),

  // ------------------------------------------------------------ one voice, two ends
  ...family({ element: 'tune', mood: 'shy', seal: 'spiral', treat: 'rice-ball', ring: 0, build: 'bright' }, [
    {
      id: 'tincanto', name: 'Tincanto', tint: ['#c7d1d9', '#d9453f'], mood: 'curious', seal: 'wave',
      moment: 'Born from two tins and a string: "Can you hear me?" "Yes. I am sitting next to you."',
      mischief: 'Says "over" after every sentence and then talks for another hour. Over.',
      gift: 'Makes any two people neighbours. All it needs is a bit of string.',
      askTogether: 'What would you whisper into a tin can right now?',
      trick: ['split', 'Two Ends'],
    },
    {
      id: 'dialong', name: 'Dialong', tint: ['#8e3050', '#f2e2c0'], daypart: 'dusk',
      moment: 'Born the night the phone cord went down the hall, under the door and into the wardrobe, whispering.',
      mischief: '"You hang up first." "No, you." "No, you." It can do this for three hours.',
      gift: 'Stretches exactly as far as the one person who understands you.',
      askTogether: 'Who could you talk to for three hours?',
      trick: ['shrink', 'Boing Back'], needs: { item: 'tuning-fork' },
    },
    {
      id: 'beepsake', name: 'Beepsake', tint: ['#6f93b5', '#ff5c48'], mood: 'gloomy', seal: 'heart', treat: 'honey-toast', ring: 1, build: 'sturdy',
      moment: 'Born from the one message that nobody ever deletes: "It is only me. Nothing important. Bye. Bye-bye. Bye."',
      mischief: 'Calls "We are not at home!" in six voices as soon as you knock.',
      gift: 'Keeps a voice you love and plays it as often as you like.',
      askTogether: 'Whose voice would you know out of a thousand?',
      trick: ['glow', 'After the Beep'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ player two
  ...family({ element: 'zap', mood: 'jumpy', seal: 'zigzag', treat: 'popcorn', ring: 0, build: 'zippy' }, [
    {
      id: 'pufftridge', name: 'Pufftridge', tint: ['#a9a5ba', '#e8564d'], build: 'balanced',
      moment: 'Born when a game would not start, so somebody blew into it like a mouth organ. Nobody knows why that helps.',
      mischief: 'Blows into everything that does not work: the toaster, the lift, your homework.',
      gift: 'Takes one deep breath with you. Then you both try again.',
      askTogether: 'What do you do when something just will not work?',
      trick: ['puff', 'One Good Puff'],
    },
    {
      id: 'unpluggle', name: 'Unpluggle', tint: ['#6a63a6', '#7fe0c0'],
      moment: 'Born when the smallest one got a controller too. It was not plugged in. Nobody said a word.',
      mischief: 'Jumps, shouts and wins every game that it is not playing.',
      gift: 'Always finds one more controller, and this time it works.',
      askTogether: 'Which game could you teach me today?',
      trick: ['juggle', 'All the Buttons'],
    },
    {
      id: 'highscorpion', name: 'Highscorpion', tint: ['#2c2f5e', '#ff5f57'], mood: 'grumpy', seal: 'star', ring: 1,
      moment: 'Born the day the cable was plugged in for real, and the smallest one beat everybody, even the uncle who practises.',
      mischief: 'Never loses. It was the controller, or the sun, or you walked past the screen.',
      gift: 'Gives you the good controller and takes the sticky one.',
      askTogether: 'What could you beat me at today?',
      trick: ['fireworks', 'High Score'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ packing
  ...family({ element: 'pebble', mood: 'scared', seal: 'wave', treat: 'mango-cube', ring: 1, build: 'sturdy' }, [
    {
      id: 'satchling', name: 'Satchling', tint: ['#d99a58', '#6db5aa'], rarity: 'uncommon', build: 'zippy',
      moment: 'Born the first time somebody packed all alone for one night at Grandpa’s: five teddies, no toothbrush.',
      mischief: 'Has been standing at the door, ready to go, since Tuesday. The trip is on Saturday.',
      gift: 'Smells of home, wherever you sleep tonight.',
      askTogether: 'What has to come along when you sleep somewhere else?',
      trick: ['peekaboo', 'Teddy Number Six'],
    },
    {
      id: 'packodile', name: 'Packodile', tint: ['#4f8a55', '#f0c861'], rarity: 'rare', mood: 'grumpy', seal: 'zigzag',
      moment: 'Born under three people who sat on one suitcase until it closed. A pyjama sleeve still waves goodbye.',
      mischief: 'Swallows the passports first, then asks where the passports are.',
      gift: 'Comes home with a stone, a ticket and a story for each of you.',
      askTogether: 'What is the best thing you ever brought home?',
      trick: ['shrink', 'Squeeze Shut'],
    },
    {
      id: 'emigrandpa', name: 'Emigrandpa', tint: ['#7b4a33', '#dcb45f'], rarity: 'epic', mood: 'gloomy', treat: 'corn-cake', ring: 2,
      moment: 'Born in the trunk that crossed the sea with two shirts, one address and all the recipes.',
      mischief: 'Mixes two languages and laughs before the joke is finished.',
      gift: 'Shows you that one heart can be at home in two places.',
      askTogether: 'Which places belong to our family?',
      trick: ['splash', 'Ocean Crossing'], needs: { hearts: 4, when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ the wobbly tooth
  ...family({ element: 'pebble', mood: 'scared', seal: 'drop', treat: 'apple-slice', ring: 0, build: 'sturdy' }, [
    {
      id: 'wobblodon', name: 'Wobblodon', tint: ['#fff3dc', '#e6515c'], build: 'zippy',
      moment: 'Born from a tooth that wobbled for nine days and was shown to everybody, even to the plumber.',
      mischief: 'Wobbles hardest when somebody says: "I cannot look!"',
      gift: 'Goes when it is time, and makes room for something bigger.',
      askTogether: 'How should a wobbly tooth come out: apple, string or patience?',
      trick: ['dance', 'Wobble Wobble'],
    },
    {
      id: 'spaghettooth', name: 'Spaghettooth', tint: ['#f08aa2', '#ffdc8c'], mood: 'silly', treat: 'cheese-moon', build: 'bright',
      moment: 'Born at lunch, when the new gap in the front turned out to be exactly one spaghetti wide.',
      mischief: 'Slurps noodles with its mouth closed and whistles on every S.',
      gift: 'Makes you laugh with your mouth wide open, gap and all.',
      askTogether: 'What does your silliest smile look like? Me first!',
      trick: ['splash', 'Noodle Slurp'],
    },
    {
      id: 'molarch', name: 'Molarch', tint: ['#e6e2f5', '#7656b0'], mood: 'sleepy', seal: 'moon', treat: 'mint-leaf', ring: 1,
      moment: 'Born at three in the morning, when the tooth fairy and the tooth mouse met at the same pillow.',
      mischief: 'Looks under every pillow in the house. Some of them are still in use.',
      gift: 'Keeps every small tooth in a tiny box and knows which smile it came from.',
      askTogether: 'What do you think happens to all those teeth?',
      trick: ['bubbles', 'Royal Rinse'], needs: { hearts: 4, when: 'night' },
    },
  ]),

  // ------------------------------------------------------------ letters
  ...family({ element: 'dream', mood: 'shy', seal: 'heart', treat: 'strawberry', ring: 1, build: 'bright' }, [
    {
      id: 'lemonymous', name: 'Lemonymous', tint: ['#f8efcf', '#f2c715'], rarity: 'uncommon', treat: 'lemon-drop', build: 'zippy',
      moment: 'Born from a secret letter in lemon juice. The answer came the next day: "You forgot to write something."',
      mischief: 'Holds up an empty page and whispers: "But do not tell anybody!"',
      gift: 'Shows its words as soon as somebody warm comes close.',
      askTogether: 'What would you write to me in invisible ink?',
      trick: ['glow', 'Held to the Light'],
    },
    {
      id: 'postalgia', name: 'Postalgia', tint: ['#8cb4cc', '#c93f48'], rarity: 'rare', mood: 'gloomy',
      moment: 'Born in a shoebox full of letters, found by somebody who was only looking for shoes.',
      mischief: 'Reads old letters out loud and sighs at every comma.',
      gift: 'Writes back. Even when the letter is forty years old.',
      askTogether: 'Who would be happy to get a letter from you?',
      trick: ['snowfall', 'Paper Shower'],
    },
    {
      id: 'locketale', name: 'Locketale', tint: ['#dca43c', '#3c908d'], rarity: 'epic', mood: 'silly', ring: 2, build: 'balanced',
      moment: 'Born from the story of how they met. There are two versions, and both are told at the same time.',
      mischief: 'Its two halves interrupt each other: "It rained." "It did not rain."',
      gift: 'Both halves always agree on the ending: "And then came you."',
      askTogether: 'How did the two of us meet?',
      trick: ['hearts', 'Two Versions'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ pencil marks on the door frame
  ...family({ element: 'dream', mood: 'curious', seal: 'triangle', treat: 'warm-milk', ring: 0 }, [
    {
      id: 'tiptoad', name: 'Tiptoad', tint: ['#79b768', '#8c5c3e'], build: 'zippy',
      moment: 'Born at the door frame, when somebody was being measured and two heels were a tiny bit off the floor.',
      mischief: 'Measures itself with hat, hair and a small jump.',
      gift: 'Sees that you have grown, even on days when nobody else does.',
      askTogether: 'How can you tell that you have grown?',
      trick: ['grow', 'On Tiptoe'],
    },
    {
      id: 'overgran', name: 'Overgran', tint: ['#ecc046', '#4f79b5'], mood: 'scared', seal: 'zigzag',
      moment: 'Born the day the new pencil mark was higher than Grandma’s, and Grandma told the whole street.',
      mischief: 'Is terribly afraid of heights. Especially of its own.',
      gift: 'Gets things from the top shelf for the person who used to get them for you.',
      askTogether: 'What would you do if you were three metres tall?',
      trick: ['grow', 'Hello Down There'],
    },
    {
      id: 'carrydoor', name: 'Carrydoor', tint: ['#f3ecdf', '#b9563f'], ring: 2, build: 'sturdy',
      moment: 'Born on moving day, when the sofa stayed behind and the door frame came along, because of the pencil marks.',
      mischief: 'Stands in the middle of a field and insists that you knock.',
      gift: 'Shows you how small you were, and how much of you was already there.',
      askTogether: 'Which piece of our home would you take along?',
      trick: ['spin', 'Revolving Door'], needs: { hearts: 4, when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ the box that says "later"
  ...family({ element: 'pebble', mood: 'sleepy', seal: 'moon', treat: 'mint-leaf', ring: 1, build: 'sturdy' }, [
    {
      id: 'laterpillar', name: 'Laterpillar', tint: ['#c79c67', '#8795a3'], rarity: 'uncommon',
      moment: 'Born from a box that moved house four times and always heard the same word: "Later."',
      mischief: 'Wants to be a butterfly. Later.',
      gift: 'Is never cross about waiting. It has a whole box full of time.',
      askTogether: 'What do we keep putting off until later?',
      trick: ['sneeze', 'Ten Years of Dust'],
    },
    {
      id: 'eventufly', name: 'Eventufly', tint: ['#3fb9b0', '#ffb48c'], rarity: 'epic', mood: 'curious', seal: 'star', treat: 'blueberry', ring: 2, build: 'bright',
      moment: 'Born on the rainy Sunday when the box was finally opened, and nobody left the floor until dinner.',
      mischief: 'Holds up every single thing and says: "Oh, look at this!" It takes all day.',
      gift: 'Finds a free afternoon for you, right at the bottom of the box.',
      askTogether: 'What would you love to find in an old box?',
      trick: ['float', 'Open at Last'], needs: { hearts: 3, thread: 240, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ just in case
  ...family({ element: 'zap', mood: 'grumpy', seal: 'infinity', treat: 'cinnamon-star', ring: 0, build: 'balanced' }, [
    {
      id: 'cablamari', name: 'Cablamari', tint: ['#454b5e', '#ff8b3a'],
      moment: 'Born in the box of cables that fit nothing at all and are kept "just in case".',
      mischief: 'Has a plug for every country except this one.',
      gift: 'Holds on to you with all its arms. Just in case.',
      askTogether: 'What is in our messiest drawer?',
      trick: ['juggle', 'Which One Fits?'],
    },
    {
      id: 'toldyousocket', name: 'Toldyousocket', tint: ['#f5f2ea', '#ff6d33'], seal: 'circle', ring: 1, build: 'sturdy',
      moment: 'Born the day somebody needed exactly that cable, and somebody else had been right for twenty years.',
      mischief: 'Says nothing. It just looks at you. For a very long time.',
      gift: 'Has the missing part and hands it over without one "I told you so".',
      askTogether: 'When were you right, and nobody believed you?',
      trick: ['sparks', 'Perfect Click'], needs: { hearts: 3, thread: 160 },
    },
  ]),

  // ------------------------------------------------------------ the clay present
  ...family({ element: 'pebble', mood: 'shy', seal: 'circle', treat: 'marshmallow', ring: 0, build: 'sturdy' }, [
    {
      id: 'claybe', name: 'Claybe', tint: ['#c96a4a', '#45b3ae'],
      moment: 'Born from a present made of clay. It has three legs, one hole and no name, and our keys live in it.',
      mischief: 'Asks "Guess what I am!" and is hurt by every single answer.',
      gift: 'Decides to be whatever you guessed, and is very good at it.',
      askTogether: 'What did you make for somebody, all by yourself?',
      trick: ['rainbow', 'Guess Again'],
    },
    {
      id: 'vasterpiece', name: 'Vasterpiece', tint: ['#2f9f9c', '#e2b23f'], mood: 'scared', seal: 'triangle', ring: 1, build: 'bright',
      moment: 'Born twenty years later, when the artist came home with a beard, and the clay thing still had the best shelf.',
      mischief: 'Puts a velvet rope around itself and whispers: "Please do not touch."',
      gift: 'Moves over a little, to make room for whatever you make next.',
      askTogether: 'What belongs in the museum of our family?',
      trick: ['stars', 'Opening Night'], needs: { hearts: 3, when: 'day' },
    },
  ]),

  // ------------------------------------------------------------ batteries not included
  ...family({ element: 'zap', mood: 'jumpy', seal: 'drop', treat: 'cocoa-drop', ring: 0, build: 'zippy' }, [
    {
      id: 'batterina', name: 'Batterina', tint: ['#f18fb0', '#c98a4a'], daypart: 'dawn',
      moment: 'Born on a birthday at six in the morning, when the robot needed four batteries and there was one. Maybe.',
      mischief: 'Is empty all afternoon and completely full at bedtime.',
      gift: 'Always has one last twirl left, just when you think that you are empty.',
      askTogether: 'What fills you up again when your battery is empty?',
      trick: ['spin', 'Last Twirl'],
    },
    {
      id: 'borrowatt', name: 'Borrowatt', tint: ['#4fa3d8', '#ffcf45'], mood: 'silly', seal: 'star', ring: 1, build: 'balanced',
      moment: 'Born when the clock, the torch and the doorbell each lent a battery, and it was ten past ten for a whole week.',
      mischief: 'Has borrowed from the doorbell. Visitors now have to say "ding dong" themselves.',
      gift: 'Lends you its last bit of energy and never asks for it back.',
      askTogether: 'What could you lend to somebody today?',
      trick: ['backflip', 'Ten Past Ten'], needs: { hearts: 3, thread: 160 },
    },
  ]),

  // ------------------------------------------------------------ the jumper
  ...family({ element: 'dream', mood: 'grumpy', seal: 'zigzag', treat: 'honey-toast', ring: 0, build: 'sturdy' }, [
    {
      id: 'outgrowl', name: 'Outgrowl', tint: ['#dba52c', '#7c4065'],
      moment: 'Born inside a favourite jumper that fitted yesterday and today would not go past the ears.',
      mischief: 'Growls that it has not shrunk. Not one stitch. It was YOU.',
      gift: 'Hugs you so tightly that two people have to pull you out.',
      askTogether: 'What are you just a little too big for now?',
      trick: ['peekaboo', 'Where Is My Head?'],
    },
    {
      id: 'heirloomy', name: 'Heirloomy', tint: ['#a9495d', '#82b88a'], mood: 'gloomy', seal: 'wave', treat: 'cinnamon-star', ring: 1, build: 'balanced',
      moment: 'Born when the jumper reached cousin number five, with five names in the collar and four old tissues up the sleeve.',
      mischief: 'Mentions that cousin number two never spilled anything.',
      gift: 'Still has a little warmth from everybody who wore it before you.',
      askTogether: 'Which of your things belonged to somebody else before?',
      trick: ['confetti', 'Up the Sleeve'], needs: { hearts: 3, thread: 160 },
    },
  ]),

  // ------------------------------------------------------------ the empty living room
  ...family({ element: 'tune', mood: 'scared', seal: 'circle', treat: 'corn-cake', ring: 0, build: 'bright' }, [
    {
      id: 'hellolo', name: 'Hellolo', tint: ['#dcd3ee', '#8f76c9'],
      moment: 'Born in a new home without furniture, when somebody shouted "Hello!" and the living room answered.',
      mischief: 'Repeats your last word. Word. Word.',
      gift: 'Answers when nobody else is home yet. Yet. Yet.',
      askTogether: 'Where near us could we find an echo?',
      trick: ['split', 'Lo, Lo, Lo'],
    },
    {
      id: 'housewarble', name: 'Housewarble', tint: ['#e7704b', '#ffe18c'], mood: 'jumpy', seal: 'triangle', treat: 'mango-cube', ring: 1, daypart: 'dusk',
      moment: 'Born the evening the new home was so full of people that the echo could not get a word in.',
      mischief: 'Invites all the neighbours and forgets to tell you.',
      gift: 'Fills an empty room until it sounds like yours.',
      askTogether: 'What makes a new room feel like yours?',
      trick: ['notes', 'Full House'], needs: { hearts: 3, item: 'tuning-fork' },
    },
  ]),

  // ------------------------------------------------------------ singles: already exactly right
  ...single({ element: 'tune', mood: 'grumpy', seal: 'wave', treat: 'lemon-drop', ring: 1, build: 'bright' }, {
    id: 'modemoiselle', name: 'Modemoiselle', tint: ['#d2c4a8', '#4fbf6d'], rarity: 'rare',
    moment: 'Born from the song a computer had to sing before it was let into the internet: pshhh, krrr, bee-doo, bee-doo.',
    mischief: 'Starts the whole aria again as soon as somebody lifts the phone.',
    gift: 'Makes waiting sound like an opera.',
    askTogether: 'Which machine at home sings best? Can you sing it?',
    trick: ['notes', 'Krrr Beedoo'],
  }),
  ...single({ element: 'tune', mood: 'sleepy', seal: 'moon', treat: 'warm-milk', ring: 0, daypart: 'dusk', build: 'sturdy' }, {
    id: 'anecdodo', name: 'Anecdodo', tint: ['#7d8ea8', '#e49a4a'],
    moment: 'Born at the table, when the old story came round again and everybody shouted the last line: "It was not even our dog!"',
    mischief: 'Asks "Do you know this one?", hears "Yes" and tells it anyway.',
    gift: 'Tells it once more, and this time you are in it.',
    askTogether: 'Which family story would you like to hear again?',
    trick: ['wink', 'Not Even Our Dog'],
  }),
  ...single({ element: 'zap', mood: 'sleepy', seal: 'circle', treat: 'blueberry', ring: 0 }, {
    id: 'offanon', name: 'Offanon', tint: ['#f7f0dc', '#34458a'],
    moment: 'Born from the only repair that everybody in the family can do: off, count to ten, on again.',
    mischief: 'Switches itself off in the middle of a sen...',
    gift: 'Works on bad moods as well. You only have to count to ten.',
    askTogether: 'What helps you to start again after a bad moment?',
    trick: ['glow', 'Off and On'],
  }),
  ...single({ element: 'pebble', mood: 'curious', seal: 'drop', treat: 'cheese-moon', ring: 2, daypart: 'day', build: 'sturdy' }, {
    id: 'capsoon', name: 'Capsoon', tint: ['#b87843', '#7ea34c'], rarity: 'rare',
    moment: 'Born from a time capsule: "Do not open for 100 years!" It was opened on Friday, because of the egg sandwich.',
    mischief: 'Buries the good scissors for future generations.',
    gift: 'Keeps one small thing from today until it has become a treasure.',
    askTogether: 'What would you put in a box for yourself in ten years?',
    trick: ['puff', 'Is It Time Yet?'],
  }),
  ...single({ element: 'dream', mood: 'shy', seal: 'spiral', treat: 'apple-slice', ring: 2, build: 'balanced' }, {
    id: 'waithare', name: 'Waithare', tint: ['#ead8ba', '#cc4c4c'], rarity: 'epic',
    moment: 'Born when somebody said: "Wait here, I will come and find you!" That was in 1994. It is winning.',
    mischief: 'Whispers "Cold... colder..." when you walk past its hiding place.',
    gift: 'Has all the time in the world, and room for one more behind the curtain.',
    askTogether: 'Who hides best in our family, and who always giggles?',
    trick: ['peekaboo', 'Ready or Not'],
  }),

  // ------------------------------------------------------------ guardian and legend
  ...guardian({ element: 'dream', mood: 'gloomy', seal: 'infinity', treat: 'strawberry', ring: 2, build: 'bright' }, {
    id: 'memorabelle', name: 'Memorabelle', tint: ['#6b3f5c', '#f3d9a2'],
    moment: 'Born when the last page of a photo album was turned and somebody said: "Now again, from the start."',
    mischief: 'Greets everybody by name, looks into the mirror and asks: "And you are...?"',
    gift: 'Knows everybody in the old photos, even the man with the goose.',
    askTogether: 'Who chose your name, and why that one?',
    trick: ['petals', 'From the First Page'],
  }),
  ...legend({ element: 'zap', mood: 'sleepy', seal: 'infinity', treat: 'popcorn', daypart: 'dusk', build: 'bright' }, {
    id: 'rewindle', name: 'Rewindle', tint: ['#c46f1f', '#ffe7a6'],
    moment: 'Born from twelve shaky seconds of film: three first steps, and everybody cheering behind the camera.',
    mischief: 'Plays the day backwards, so that the soup flies back into the pot.',
    gift: 'Finds the good part of your day and plays it once more.',
    askTogether: 'Which part of today would you like to see again?',
    trick: ['backflip', 'The Good Part'],
  }),
]);

export const realm: RealmDef = {
  id: 'echo-attic',
  order: 6,
  name: 'Echo Attic',
  tagline: 'Nothing is lost. It is only upstairs.',
  description: 'Cliffs are suitcases, roads are cassette tape, and the lake is full of photographs. The dust does not lie about here. It dances.',
  theme: {
    sky: ['#3b2a4f', '#f2c784'],
    ground: '#9b7698',
    groundAlt: '#845f82',
    path: '#fbecc8',
    water: '#5fb0ad',
    accent: '#f2b135',
    fog: '#e4d1ac',
    particles: 'dust',
    music: 'echo-attic',
  },
  elements: ['tune', 'zap', 'dream', 'pebble'],
  rule: 'echo',
  unlockAfter: 'hullabaloo-fair',
  guardian: 'memorabelle',
  wellName: 'Gramophone Well',
  intro: [
    { speaker: 'nana', face: 'calm', text: 'This is the attic of the whole neighbourhood. Nobody ever threw anything away. Thank goodness.' },
    { speaker: 'wick', face: 'surprised', text: 'There are labels on everything! On the boxes, on the stairs, on ME! And they all say: later.' },
    { speaker: 'hurry', face: 'proud', text: 'Old songs? Later! Old stories? Later! The whole attic, done in nine minutes! Must dash!' },
    { speaker: 'nana', face: 'calm', text: '"Later" is what people write on a box when they mean never. Come on up. And mind your head.' },
  ],
  outro: [
    { speaker: 'memorabelle', face: 'happy', text: 'Memorabelle! That is my name! And you are Wick. And you with the six watches, you are little...' },
    { speaker: 'hurry', face: 'surprised', text: 'Do not say it! Nobody has called me that since I was seven and had a small... a small what? Must dash!' },
    { speaker: 'wick', face: 'surprised', text: 'He took a photo out of his box! And he forgot to write "later" on it!' },
    { speaker: 'nana', face: 'proud', text: 'I saw it too. Now find your mittens, everybody. The next globe is very, very quiet.' },
  ],
  stages: [
    {
      id: 'ea-01', title: 'Mind Your Head', kind: 'walk',
      goals: [{ kind: 'walk', meters: 1200 }],
      bonus: [{ kind: 'purify', count: 2 }, { kind: 'together', count: 1 }],
      intro: [{ speaker: 'wick', face: 'surprised', text: 'Bonk! That was a beam. Do flames get bumps? Walk slowly, please. I need a moment.' }],
      rewards: [{ type: 'buttons', amount: 100 }, { type: 'item', id: 'jam-sandwich', qty: 3 }],
    },
    {
      id: 'ea-02', title: 'Hello, Lo, Lo', kind: 'purify',
      goals: [{ kind: 'purify', count: 3 }],
      bonus: [{ kind: 'feeling', count: 2 }, { kind: 'softspot', count: 2 }],
      intro: [
        { speaker: 'wick', face: 'laughing', text: 'Hello! ...Hello! ...Hello! Nana, this attic agrees with everything I say!' },
        { speaker: 'nana', face: 'calm', text: 'That is the echo. Help one friend who loves music, and soon more of them come to listen.' },
      ],
      rewards: [{ type: 'thread', amount: 100 }, { type: 'item', id: 'rice-ball', qty: 3 }],
    },
    {
      id: 'ea-03', title: 'Player Two', kind: 'match',
      goals: [{ kind: 'purify', count: 2 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 2 }, { kind: 'together', count: 2 }],
      match: { id: 'ea-03-m', name: 'Player Two Cheer-Off', foes: [{ speciesId: 'recordito', level: 18 }, { speciesId: 'pufftridge', level: 18 }, { speciesId: 'unpluggle', level: 19 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'A game for TWO? One player is much faster! Rushlings, put it in a box! Label: later!' },
        { speaker: 'rushling', face: 'happy', text: 'Next! Next! ...Next level?' },
        { speaker: 'wick', face: 'happy', text: 'They want to play! Quick, a Cheer-Off, before he notices!' },
      ],
      outro: [
        { speaker: 'hurry', face: 'surprised', text: 'They are taking TURNS? And everybody waits? And LAUGHS? Must dash!' },
        { speaker: 'wick', face: 'laughing', text: 'He stepped on a button on his way out. New high score! He will never know.' },
      ],
      rewards: [{ type: 'buttons', amount: 140 }, { type: 'thread', amount: 120 }],
    },
    {
      id: 'ea-04', title: 'The Gramophone Well', kind: 'well',
      goals: [{ kind: 'well', count: 3 }],
      bonus: [{ kind: 'walk', meters: 1400 }, { kind: 'feed', count: 3 }],
      rewards: [{ type: 'item', id: 'seed-bright', qty: 1 }, { type: 'buttons', amount: 100 }],
      outro: [{ speaker: 'wick', face: 'surprised', text: 'I whispered my wish, and the well sang it back. With trumpets! Now the whole attic knows.' }],
    },
    {
      id: 'ea-05', title: 'All the Wrong Words', kind: 'purify',
      goals: [{ kind: 'purify', count: 3, element: 'tune' }],
      bonus: [{ kind: 'ribbon', count: 2, seal: 'infinity' }, { kind: 'walk', meters: 1600 }],
      intro: [
        { speaker: 'nana', face: 'laughing', text: 'Nobody up here knows the right words any more. Good. Ours are better.' },
        { speaker: 'wick', face: 'surprised', text: 'And this new ribbon has no beginning and no end! Where do I start? Oh. Anywhere!' },
      ],
      outro: [{ speaker: 'wick', face: 'happy', text: 'A tuning fork! It knows only one note, but it is very sure. Some friends need one for their Glow-Up.' }],
      rewards: [{ type: 'item', id: 'tuning-fork', qty: 1 }, { type: 'thread', amount: 120 }],
    },
    {
      id: 'ea-06', title: 'Over the Suitcase Cliffs', kind: 'walk',
      goals: [{ kind: 'walk', meters: 3400 }, { kind: 'purify', count: 4 }],
      bonus: [{ kind: 'well', count: 4 }, { kind: 'purify', count: 1, ring: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'Every suitcase up here has been somewhere. Walk slowly, and they will tell you where.' }],
      outro: [{ speaker: 'wick', face: 'happy', text: 'This little one wants to come with you! It smells of trains, sea and somebody else’s sandwiches.' }],
      rewards: [{ type: 'cosmetic', id: 'pack-suitcase' }, { type: 'item', id: 'wind-chime', qty: 1 }],
    },
    {
      id: 'ea-07', title: 'Heels on the Floor', kind: 'care',
      goals: [{ kind: 'glowup', count: 1 }],
      bonus: [{ kind: 'feed', count: 5 }, { kind: 'walk', meters: 1800 }],
      intro: [{ speaker: 'nana', face: 'laughing', text: 'Time to measure who has grown! Back to the door frame, heels on the floor. Wick, I can see you.' }],
      rewards: [{ type: 'thread', amount: 200 }, { type: 'item', id: 'story-lamp', qty: 1 }],
    },
    {
      id: 'ea-08', title: 'A Box in His Own Writing', kind: 'match',
      goals: [{ kind: 'walk', meters: 1600 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'purify', count: 2, mood: 'grumpy' }, { kind: 'levelup', count: 2 }],
      match: { id: 'ea-08-m', name: 'Just-in-Case Cheer-Off', foes: [{ speciesId: 'cablamari', level: 20 }, { speciesId: 'outgrowl', level: 21 }, { speciesId: 'packodile', level: 22 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Whose box is this? It says "later" already! Very sensible! Who wrote... that is MY writing.' },
        { speaker: 'nana', face: 'calm', text: 'You were eight. You said that you would open it when you had a minute.' },
        { speaker: 'wick', face: 'worried', text: 'He has gone pale. Paler, I mean. Shall we cheer for him a bit, too?' },
      ],
      outro: [
        { speaker: 'hurry', face: 'worried', text: 'I do not have a minute! I have never had a minute! Must dash!' },
        { speaker: 'wick', face: 'happy', text: 'He forgot his label machine. So I made a label for the two of us. It says: now.' },
      ],
      rewards: [{ type: 'buttons', amount: 180 }, { type: 'item', id: 'seed-bright', qty: 1 }],
    },
    {
      id: 'ea-09', title: 'Faces in the Lake', kind: 'album',
      goals: [{ kind: 'discover', count: 6 }],
      bonus: [{ kind: 'purify', count: 1, rarity: 'rare' }, { kind: 'ribbon', count: 2, seal: 'heart' }],
      intro: [
        { speaker: 'wick', face: 'surprised', text: 'The lake is full of photos! Somebody down there has YOUR nose!' },
        { speaker: 'nana', face: 'laughing', text: 'And there is the man with the goose. He is in all our photos. Nobody knows who he is.' },
      ],
      rewards: [{ type: 'item', id: 'looking-glass', qty: 1 }, { type: 'thread', amount: 160 }],
    },
    {
      id: 'ea-10', title: 'It Is Only Me', kind: 'match',
      goals: [{ kind: 'walk', meters: 2000 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 3 }, { kind: 'purify', count: 2, element: 'zap' }],
      match: { id: 'ea-10-m', name: 'Ring-Ring Cheer-Off', foes: [{ speciesId: 'modemoiselle', level: 22 }, { speciesId: 'toldyousocket', level: 23 }, { speciesId: 'beepsake', level: 24 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'That telephone has been ringing for an hour! Who calls without a reason?' },
        { speaker: 'nana', face: 'happy', text: 'It is only me. Nothing important. Have you had your soup?' },
        { speaker: 'wick', face: 'laughing', text: 'She is calling him from over there! I can see her waving!' },
      ],
      outro: [
        { speaker: 'hurry', face: 'surprised', text: 'She did not want ANYTHING! She only wanted to hear my voice! I... I must dash.' },
        { speaker: 'wick', face: 'surprised', text: 'He forgot to hang up. Shh, listen! Count Hurry is humming!' },
      ],
      rewards: [{ type: 'item', id: 'tuning-fork', qty: 1 }, { type: 'buttons', amount: 200 }],
    },
    {
      id: 'ea-11', title: 'It Rained. It Did Not Rain.', kind: 'together',
      goals: [{ kind: 'together', count: 3 }, { kind: 'walk', meters: 2400 }],
      bonus: [{ kind: 'purify', count: 4 }, { kind: 'hearts', count: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'She collects stories. Tell each other one on the way. It may have two versions. The good ones do.' }],
      rewards: [{ type: 'item', id: 'firefly-jar', qty: 3 }, { type: 'buttons', amount: 210 }],
    },
    {
      id: 'ea-12', title: 'Every Name but Her Own', kind: 'guardian',
      goals: [{ kind: 'walk', meters: 2800 }, { kind: 'match', count: 1 }, { kind: 'purify', count: 1, speciesId: 'memorabelle' }],
      bonus: [{ kind: 'softspot', count: 4 }, { kind: 'together', count: 2 }],
      match: {
        id: 'ea-12-m', name: 'Memorabelle', guardian: true,
        foes: [{ speciesId: 'postalgia', level: 24 }, { speciesId: 'heirloomy', level: 25 }, { speciesId: 'memorabelle', level: 26, toughness: 2.5 }],
      },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: '"And how was YOUR day?" she asked. Every evening! So: Mist! Now nobody asks! Much faster!' },
        { speaker: 'memorabelle', face: 'sad', text: 'You I know. And you. And even the goose. But this page is empty. Who used to live here?' },
        { speaker: 'wick', face: 'worried', text: 'She knows every name except her own! Come on. One kind cheer for every page!' },
      ],
      outro: [{ speaker: 'memorabelle', face: 'calm', text: 'The man with the goose? He only wanted to ask the way. Then there was cake. Oh! I remember! I remember!' }],
      rewards: [{ type: 'cosmetic', id: 'lantern-radio' }, { type: 'buttons', amount: 420 }, { type: 'item', id: 'seed-grand', qty: 1 }],
      bonusRewards: [{ type: 'thread', amount: 280 }, { type: 'item', id: 'sun-bottle', qty: 1 }],
    },
  ],
  props: [
    { id: 'feather-duster-tree', on: 'green', weight: 10, size: [3, 5.2] },
    { id: 'dust-sheet-chair', on: 'green', weight: 6, size: [1.8, 3] },
    { id: 'hatbox-tower', on: 'green', weight: 7, size: [1.4, 2.8] },
    { id: 'cassette-bench', on: 'pavement', weight: 6, size: [0.8, 1.5] },
    { id: 'birdcage-lamp', on: 'pavement', weight: 5, size: [1.6, 2.6] },
    { id: 'photo-lily-pad', on: 'water', weight: 5, size: [1.4, 2.6] },
    { id: 'tv-aerial', on: 'roof', weight: 4, size: [1.2, 2.4] },
    { id: 'suitcase-cliff', on: 'edge', weight: 6, size: [3.5, 7] },
  ],
};
