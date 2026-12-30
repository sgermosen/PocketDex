/** Globe 8, the last one. Album numbers 281-320. Its rare friends love the evening (rule: moonlight). */
import type { RealmDef } from '@game/core';
import { family, guardian, inRealm, legend, single } from '../define.ts';

export const species = inRealm('dreamlight-library', 281, [
  // ------------------------------------------------------------ one more chapter
  ...family({ element: 'dream', mood: 'silly', seal: 'drop', treat: 'apple-slice', ring: 0, build: 'sturdy' }, [
    {
      id: 'readish', name: 'Readish', tint: ['#dd3f6b', '#fff3dc'], build: 'zippy',
      moment: 'Born at the dinner table, when three more bites of radish were traded for three more pages.',
      mischief: 'Insists that pages with a big picture do not count. Pages with a small one do not count either.',
      gift: 'Makes you hungry for the next page, and even a little bit for radish.',
      askTogether: 'What would you trade for one more chapter?',
      trick: ['hearts', 'Please, Please'],
    },
    {
      id: 'pageturnip', name: 'Pageturnip', tint: ['#8e5bb0', '#fbf2dd'],
      moment: 'Born from "All right, one more chapter", said by a grown-up who had secretly checked how long it was.',
      mischief: 'Grows one page longer every time you look at the clock.',
      gift: 'Always finds one more page when you really, really need one.',
      askTogether: 'Which story was over much too soon?',
      trick: ['grow', 'Extra Long Chapter'],
    },
    {
      id: 'artichapter', name: 'Artichapter', tint: ['#5f9a5b', '#ffb24d'], mood: 'sleepy', seal: 'heart', ring: 1,
      moment: 'Born at half past eleven, when it made no sense at all to close the book ten pages before the end.',
      mischief: 'Says "only ten more pages" and has been saying so since nine o’clock.',
      gift: 'Opens leaf by leaf until you reach the heart. That part is for two.',
      askTogether: 'Which story would you give to someone you love?',
      trick: ['petals', 'Leaf by Leaf'], needs: { hearts: 4, item: 'star-bookmark' },
    },
  ]),

  // ------------------------------------------------------------ reading under the covers
  ...family({ element: 'shine', mood: 'jumpy', seal: 'triangle', treat: 'cocoa-drop', ring: 0, daypart: 'dusk', build: 'bright' }, [
    {
      id: 'covertorch', name: 'Covertorch', tint: ['#f2b632', '#3c4f9a'],
      moment: 'Born under a blanket, one minute after "Lights out!", with a torch and chapter nine.',
      mischief: 'Hears slippers in the corridor. Click. "What torch?"',
      gift: 'Makes a small round day in the middle of the night.',
      askTogether: 'What do you love to do when you should be asleep?',
      trick: ['glow', 'Secret Beam'],
    },
    {
      id: 'shineanigan', name: 'Shineanigan', tint: ['#4a5fb5', '#ffdf8a'],
      moment: 'Born when the door opened, the light was out, and two eyes were shut far too tightly.',
      mischief: 'Snores loudly to prove that it is asleep, and turns a page between two snores.',
      gift: 'Lifts a corner of the blanket for you, even if you only came in to say "Go to sleep!"',
      askTogether: 'Where is the best hiding place at home?',
      trick: ['peekaboo', 'Fast Asleep'],
    },
    {
      id: 'wattaknight', name: 'Wattaknight', tint: ['#c2703a', '#ffe9a8'], mood: 'sleepy', seal: 'zigzag', ring: 1, build: 'sturdy',
      moment: 'Born the night somebody who had always known about the torch quietly put new batteries in it.',
      mischief: 'Guards the corridor in metal slippers. Clank. Clank. Shh. Clank.',
      gift: 'Knows everything, says nothing, and leaves the door open a crack.',
      askTogether: 'What do you think I have noticed about you without saying so?',
      trick: ['sparks', 'Full Battery'], needs: { hearts: 4, when: 'night' },
    },
  ]),

  // ------------------------------------------------------------ imaginary friends
  ...family({ element: 'breeze', mood: 'shy', seal: 'wave', treat: 'jam-sandwich', ring: 0 }, [
    {
      id: 'nobodear', name: 'Nobodear', tint: ['#cfe6f5', '#e8553d'],
      moment: 'Born from the words: "Who are you talking to?" "Nobody!" And Nobody lifted its hat.',
      mischief: 'Stands right behind you. No, on the other side. No, on the OTHER other side.',
      gift: 'Always wants to play exactly the game that you want to play.',
      askTogether: 'Who do you talk to when nobody is there?',
      trick: ['peekaboo', 'Nobody Here'],
    },
    {
      id: 'somebodear', name: 'Somebodear', tint: ['#a6dcf5', '#f0a33c'],
      moment: 'Born on the bus, when the driver looked at the empty seat and said: "And good morning to you too."',
      mischief: 'Always sits on exactly the chair that your uncle is about to use.',
      gift: 'Walks on your other side when you have to go somewhere new.',
      askTogether: 'What would your invisible friend be called?',
      trick: ['float', 'Hat in the Air'],
    },
    {
      id: 'everybodear', name: 'Everybodear', tint: ['#d4dcf7', '#d9476f'], mood: 'silly', seal: 'infinity', ring: 1,
      moment: 'Born the evening Grandma said: "Mine was called Captain Soup." Two invisible friends shook hands.',
      mischief: 'Gets on the bus as three hats and asks for seventeen tickets.',
      gift: 'Sits down next to whoever is sitting alone.',
      askTogether: 'What do you say when you want to make a new friend?',
      trick: ['split', 'Everybody Here'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ the first word
  ...family({ element: 'tune', mood: 'curious', seal: 'circle', treat: 'mango-cube', ring: 0, build: 'zippy' }, [
    {
      id: 'alphacrobat', name: 'Alphacrobat', tint: ['#6a4fa3', '#f7b7c8'], seal: 'moon',
      moment: 'Born from a whole book, read aloud by somebody who cannot read yet. It was upside down.',
      mischief: 'Turns every book around and says that YOU are holding it wrong.',
      gift: 'Tells you what the pictures say. The pictures say a lot.',
      askTogether: 'What story could your shoes tell about today?',
      trick: ['backflip', 'Upside-Down Story'],
    },
    {
      id: 'syllabug', name: 'Syllabug', tint: ['#2fa58c', '#ffd15c'], mood: 'jumpy', seal: 'zigzag', treat: 'rice-ball',
      moment: 'Born at a noodle stand, when a finger followed the sign and a small voice said: "Noo... noo... NOODLES!"',
      mischief: 'Reads every sign aloud, all the way to school. Also the rude one.',
      gift: 'Claps a long word into small pieces until it fits into your mouth.',
      askTogether: 'Which word do you like just because of its sound?',
      trick: ['dance', 'Clap Clap Clap'],
    },
    {
      id: 'libroar', name: 'Libroar', tint: ['#d9783a', '#fff6e0'], ring: 1, build: 'bright',
      moment: 'Born the evening the book changed sides, and the small one read to the big one.',
      mischief: 'Roars the exciting words. Also "and". It is very proud of "and".',
      gift: 'Lends you its big voice while yours is still a little small.',
      askTogether: 'Who would you like to read a story to?',
      trick: ['confetti', 'Proud Roar'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ wishes
  ...family({ element: 'shine', mood: 'gloomy', seal: 'star', treat: 'cinnamon-star', ring: 1, daypart: 'dusk', build: 'bright' }, [
    {
      id: 'staroplane', name: 'Staroplane', tint: ['#dfe6f2', '#f4b93c'], rarity: 'uncommon',
      moment: 'Born from a wish on a shooting star that was really an aeroplane. It counted anyway.',
      mischief: 'Blinks red, green, red, and hopes that nobody looks too closely.',
      gift: 'Takes your wish on board and lands it safely.',
      askTogether: 'Which small wish could we make come true today?',
      trick: ['stars', 'Nearly a Star'],
    },
    {
      id: 'gimmestar', name: 'Gimmestar', tint: ['#ff8a5c', '#7a4fb0'], rarity: 'rare', mood: 'grumpy',
      moment: 'Born from the cleverest wish in the world: "I wish for a hundred more wishes."',
      mischief: 'Has a list. The list has a list.',
      gift: 'Helps you find out which of your hundred wishes is the real one.',
      askTogether: 'If you had three wishes, what would you do with the last one?',
      trick: ['juggle', 'A Hundred Wishes'],
    },
    {
      id: 'generostar', name: 'Generostar', tint: ['#ffd659', '#e86a7d'], rarity: 'epic', mood: 'shy', ring: 2,
      moment: 'Born when somebody had one single wish and spent it on the neighbour’s lost cat. It was back for breakfast.',
      mischief: 'Gives everything away: its scarf, its lunch, your umbrella.',
      gift: 'Gives you one point of its star and says that four are plenty.',
      askTogether: 'What can you give away and still keep?',
      trick: ['fireworks', 'One for You'], needs: { hearts: 4, item: 'star-bookmark' },
    },
  ]),

  // ------------------------------------------------------------ why?
  ...family({ element: 'breeze', mood: 'curious', seal: 'spiral', treat: 'lemon-drop', ring: 0, build: 'zippy' }, [
    {
      id: 'whyvern', name: 'Whyvern', tint: ['#d9608f', '#fff0c9'], rarity: 'uncommon',
      moment: 'Born from the thirty-first "Why?" in a row, two seconds after the answer to the thirtieth.',
      mischief: 'Breathes questions instead of fire. "But why not fire?" it asks.',
      gift: 'Waits for the answer with you, even if it takes until you are forty.',
      askTogether: 'What have you always wanted to know?',
      trick: ['puff', 'Why, Why, Why'],
    },
    {
      id: 'whatiffin', name: 'Whatiffin', tint: ['#f0c04a', '#4fa79b'], rarity: 'rare', ring: 1,
      moment: 'Born at a red traffic light, from the words: "What if cats could drive? What if they already do?"',
      mischief: 'Puts wings on everything, just to see. The toaster is still up there.',
      gift: 'Turns "That will never work" into "What if it did?"',
      askTogether: 'If animals could talk for one day, who would you ask first?',
      trick: ['rainbow', 'What If'],
    },
    {
      id: 'idunnocorn', name: 'Idunnocorn', tint: ['#f3eef9', '#b9803f'], rarity: 'epic', treat: 'popcorn', ring: 2, build: 'sturdy',
      moment: 'Born the day the big sister who knows everything said: "I do not know. Let us find out."',
      mischief: 'Shrugs at every question. It has very strong shoulders by now.',
      gift: 'Goes with you to look. That is the best part of any answer.',
      askTogether: 'What do you know that I do not know?',
      trick: ['dance', 'Big Shrug'], needs: { hearts: 4, when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ reading aloud
  ...family({ element: 'tune', mood: 'grumpy', seal: 'zigzag', treat: 'corn-cake', ring: 0, build: 'sturdy' }, [
    {
      id: 'skipgoat', name: 'Skipgoat', tint: ['#f7e6c4', '#3f74c4'],
      moment: 'Born when a tired voice skipped two pages and a small voice said: "You forgot the goat."',
      mischief: 'Eats the pages you wanted to skip, so that nobody can prove anything.',
      gift: 'Makes sure that everybody in the story gets home safely. Also the goat.',
      askTogether: 'Which part of a story must never be left out?',
      trick: ['sneeze', 'Paper Sneeze'],
    },
    {
      id: 'lullawolf', name: 'Lullawolf', tint: ['#786c8c', '#e8bb68'], mood: 'scared', seal: 'wave', treat: 'honey-toast', ring: 1, build: 'bright',
      moment: 'Born from "Do the voices!", on the evening the big bad wolf sounded exactly like Grandpa.',
      mischief: 'Huffs, puffs, and then says sorry to the house.',
      gift: 'Has a voice for every character, and a very soft one just for you.',
      askTogether: 'Whose voice can you do best?',
      trick: ['notes', 'All the Voices'],
    },
    {
      id: 'siestory', name: 'Siestory', tint: ['#8c2f3f', '#f3e3bd'], mood: 'sleepy', seal: 'triangle', treat: 'warm-milk', ring: 1,
      moment: 'Born when the reader nodded off, kept on talking, and the dragon suddenly had to pay for parking.',
      mischief: 'Drops onto your nose at page three, always pointy corner first.',
      gift: 'Goes on telling the story in your dream, from the right page.',
      askTogether: 'Who falls asleep first when we read together?',
      trick: ['snowfall', 'Falling Pages'], needs: { hearts: 4, item: 'star-bookmark' },
    },
  ]),

  // ------------------------------------------------------------ carried to bed
  ...family({ element: 'dream', mood: 'sleepy', seal: 'circle', treat: 'marshmallow', ring: 0, daypart: 'dusk', build: 'sturdy' }, [
    {
      id: 'winkatato', name: 'Winkatato', tint: ['#d9ab68', '#4f9d8a'],
      moment: 'Born on the back seat, right outside our door, when somebody was suddenly much too asleep to walk.',
      mischief: 'Snores with one eye shut. The other one checks whether you believe it.',
      gift: 'Gets heavier and heavier until you have to hold it with both arms.',
      askTogether: 'When did you last pretend to be asleep?',
      trick: ['wink', 'One Eye Open'],
    },
    {
      id: 'sackatato', name: 'Sackatato', tint: ['#9a83bf', '#e3b76f'], mood: 'silly', seal: 'heart', ring: 1,
      moment: 'Born halfway up the stairs, over a shoulder, as a sack of potatoes. The sack was giggling.',
      mischief: 'Goes floppy the moment you pick it up, and weighs as much as a sofa.',
      gift: 'Carries you, for a change. You may close your eyes.',
      askTogether: 'Where would you like to be carried to?',
      trick: ['grow', 'Sack of Giggles'], needs: { when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ family words
  ...family({ element: 'tune', mood: 'silly', seal: 'circle', treat: 'strawberry', ring: 0, build: 'zippy' }, [
    {
      id: 'hoppitopter', name: 'Hoppitopter', tint: ['#e64b3c', '#ffd84d'],
      moment: 'Born the day a small brother said "hoppitopter". Nobody in the family has used the right word since.',
      mischief: 'Takes off, hops twice, and lands in the butter.',
      gift: 'Collects all the wrong words that are better than the right ones.',
      askTogether: 'Which word did you say wrong when you were little?',
      trick: ['spin', 'Wobbly Take-Off'],
    },
    {
      id: 'vocabulorry', name: 'Vocabulorry', tint: ['#fbcb35', '#3fa58a'], ring: 1, build: 'sturdy',
      moment: 'Born at dinner, when a visitor needed a translator because the whole family was speaking Family.',
      mischief: 'Delivers a "thingy" to the "whatsit" and parks on the "you know".',
      gift: 'Brings back the words you have grown out of. They still fit.',
      askTogether: 'Which word do only we understand?',
      trick: ['confetti', 'Word Delivery'], needs: { when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ shadow puppets
  ...family({ element: 'shine', mood: 'scared', seal: 'moon', treat: 'cheese-moon', ring: 0, daypart: 'dusk' }, [
    {
      id: 'shadoggy', name: 'Shadoggy', tint: ['#8a80d8', '#ffd98a'],
      moment: 'Born on the bedroom wall, when two hands became a dog. It was meant to be an elephant.',
      mischief: 'Also plays the rabbit, the swan and the crocodile. It is always the dog.',
      gift: 'Turns the thing on the dark wall into somebody who wags.',
      askTogether: 'What can your two hands turn into?',
      trick: ['shrink', 'Wall Walk'],
    },
    {
      id: 'elephands', name: 'Elephands', tint: ['#7d9fd8', '#f0876a'], ring: 1, build: 'sturdy',
      moment: 'Born after a whole winter of practice, when everybody shouted at once: "An elephant!"',
      mischief: 'Steps closer and closer to the lamp until the whole room is elephant.',
      gift: 'Shows you how tall you are when the light is on your side.',
      askTogether: 'What did you have to practise for a long time?',
      trick: ['grow', 'Big as the Wall'],
    },
  ]),

  // ------------------------------------------------------------ space in the bath
  ...family({ element: 'breeze', mood: 'scared', seal: 'drop', treat: 'blueberry', ring: 0, build: 'bright' }, [
    {
      id: 'prunaut', name: 'Prunaut', tint: ['#7f6ad0', '#bfe9f2'],
      moment: 'Born in a bath that had gone cold, because the small person in it was thinking about where space ends.',
      mischief: 'Says that its wrinkles come from the speed of light. They come from the bath.',
      gift: 'Explains the whole universe to you with one sponge and a lot of foam.',
      askTogether: 'What do you think is behind the last star?',
      trick: ['float', 'Weightless'],
    },
    {
      id: 'soapiter', name: 'Soapiter', tint: ['#a9dff0', '#f08aa0'], mood: 'gloomy', seal: 'circle', ring: 1,
      moment: 'Born on the edge of the tub, where a grown-up with wet sleeves was asked: "And what is behind THAT?"',
      mischief: 'Leaves a ring around the tub. It says that all big planets have one.',
      gift: 'Blows you a planet of your own. It is small, but you may name it.',
      askTogether: 'What would you call your own planet?',
      trick: ['bubbles', 'New Planet'],
    },
  ]),

  // ------------------------------------------------------------ just a minute
  ...family({ element: 'dream', mood: 'gloomy', seal: 'infinity', treat: 'rice-ball', ring: 0 }, [
    {
      id: 'justaminnow', name: 'Justaminnow', tint: ['#e7c27a', '#37a6b8'],
      moment: 'Born from "Just a minute!", which was said at three o’clock. It is now nearly bedtime.',
      mischief: 'Turns the hourglass over just before the end. Every time.',
      gift: 'Gives you a real minute. It is longer than you think.',
      askTogether: 'What could we do together in exactly one minute?',
      trick: ['spin', 'One Real Minute'],
    },
    {
      id: 'nowhal', name: 'Nowhal', tint: ['#5f86c9', '#f4d27a'], mood: 'jumpy', ring: 1, build: 'zippy',
      moment: 'Born the moment a phone was put face down on the table and somebody said: "Now. Tell me everything."',
      mischief: 'Pokes every clock until it shows the only time it likes: now.',
      gift: 'Comes up exactly when you call. Not in a minute. Now.',
      askTogether: 'What do you want to tell me right now?',
      trick: ['splash', 'Right Now'], needs: { when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ maybe and promised
  ...family({ element: 'breeze', mood: 'jumpy', seal: 'zigzag', treat: 'popcorn', ring: 1, build: 'zippy' }, [
    {
      id: 'promaybe', name: 'Promaybe', tint: ['#c27d4e', '#6cbfa6'],
      moment: 'Born from "We will see." The small one heard yes. The big one had meant no.',
      mischief: 'Nods and shakes its head at the same time, until it is completely dizzy.',
      gift: 'Turns a maybe into a day with a name. Sunday, for example.',
      askTogether: 'Which "maybe" are you still waiting for?',
      trick: ['spin', 'Yes, No, Maybe'],
    },
    {
      id: 'promisunday', name: 'Promisunday', tint: ['#f7c52e', '#2f8f83'], mood: 'grumpy', seal: 'triangle', ring: 2, daypart: 'day', build: 'sturdy',
      moment: 'Born on a wet and windy Sunday, when two people went to the park anyway. It had been promised.',
      mischief: 'Stands at your bed in rubber boots at six in the morning. "You said Sunday."',
      gift: 'Points the same way in every wind, until you are both there.',
      askTogether: 'What shall we do together even if it rains?',
      trick: ['splash', 'Rain or No Rain'], needs: { when: 'day' },
    },
  ]),

  // ------------------------------------------------------------ singles: already exactly right
  ...single({ element: 'shine', mood: 'grumpy', seal: 'infinity', treat: 'corn-cake', ring: 1, build: 'bright' }, {
    id: 'squintillion', name: 'Squintillion', tint: ['#c2452f', '#d9f3ff'],
    moment: 'Born in a restaurant, when the menu was held further and further away until the arms were too short.',
    mischief: 'Reads "soap of the day" and orders two bowls.',
    gift: 'Holds the world exactly as far away as you need it.',
    askTogether: 'What can you see better than I can?',
    trick: ['wink', 'Long Look'],
  }),
  ...single({ element: 'breeze', mood: 'grumpy', seal: 'spiral', treat: 'lemon-drop', ring: 0, build: 'zippy' }, {
    id: 'windnocent', name: 'Windnocent', tint: ['#eef6fb', '#b98a4e'],
    moment: 'Born from one slammed door and four people who all said: "That was the wind!"',
    mischief: 'Goes from room to room and demands an apology. Every door slams behind it.',
    gift: 'Closes every door so gently that the baby sleeps on.',
    askTogether: 'When did you get the blame for something you did not do?',
    trick: ['puff', 'Who, Me?'],
  }),
  ...single({ element: 'tune', mood: 'sleepy', seal: 'circle', treat: 'warm-milk', ring: 0, build: 'sturdy' }, {
    id: 'monotome', name: 'Monotome', tint: ['#cdbfa5', '#8f8672'],
    moment: 'Born the night nothing else worked, and two very tired dads took turns reading the washing machine manual.',
    mischief: 'Chapter four: the lint filter. Chapter five: more about the lint filter.',
    gift: 'Is so wonderfully boring that even tomorrow’s worries fall asleep.',
    askTogether: 'What is the most boring thing you can think of?',
    trick: ['notes', 'One Single Note'],
  }),
  ...single({ element: 'dream', mood: 'gloomy', seal: 'circle', treat: 'mint-leaf', ring: 2, build: 'sturdy' }, {
    id: 'babushkoala', name: 'Babushkoala', tint: ['#9aa3ad', '#d8485a'], rarity: 'epic',
    moment: 'Born from "Tell me about when I was little." "You are little." "No. LITTLE little."',
    mischief: 'Looks everywhere for its smallest one. It was here only yesterday.',
    gift: 'Keeps every size you ever were, one inside the other, and hugs them all at once.',
    askTogether: 'What is your very first memory?',
    trick: ['shrink', 'Little Little'],
  }),
  ...single({ element: 'dream', mood: 'shy', seal: 'moon', treat: 'apple-slice', ring: 1 }, {
    id: 'goudanight', name: 'Goudanight', tint: ['#f6b93b', '#c8352e'], rarity: 'rare',
    moment: 'Born when nobody could find a bookmark, so a slice of cheese had to do.',
    mischief: 'Smells a little stronger with every chapter.',
    gift: 'Keeps your page. You can find it in the dark, with your nose.',
    askTogether: 'What could we use as a bookmark right now?',
    trick: ['sneeze', 'Smelly Bookmark'],
  }),

  // ------------------------------------------------------------ guardian and legend
  ...guardian({ element: 'dream', mood: 'grumpy', seal: 'infinity', treat: 'honey-toast', ring: 2, build: 'sturdy' }, {
    id: 'chronocle', name: 'Chronocle', tint: ['#31407f', '#f0c35a'],
    moment: 'Born at the top of the tower, out of all the hours that somebody wished would never end.',
    mischief: 'Strikes twenty-seven at breakfast and says that you are late for all of them.',
    gift: 'Stands still for you, just long enough.',
    askTogether: 'Which moment today should have been longer?',
    trick: ['stars', 'The Long Hour'],
  }),
  ...legend({ element: 'tune', mood: 'shy', seal: 'heart', treat: 'jam-sandwich', daypart: 'dusk', build: 'bright' }, {
    id: 'tock', name: 'Smalltock', tint: ['#e5484f', '#ffe2a8'],
    moment: 'Born the day a boy of seven painted a heart on a broken clock and said: "Now it is always time to play."',
    mischief: 'Says "tock" and waits for somebody to say "tick".',
    gift: 'Sits on your knee, and suddenly there is enough time.',
    askTogether: 'What shall we do today without looking at the clock?',
    trick: ['hearts', 'Tick? Tock!'],
  }),
]);

export const realm: RealmDef = {
  id: 'dreamlight-library',
  order: 8,
  name: 'Moonpage Library',
  tagline: 'The library with no roof',
  description: 'Books are canyons, bookmarks are bridges, and the moon turns like a page when somebody asks for one more.',
  theme: {
    sky: ['#141a4a', '#8a6fd1'],
    ground: '#4f5aa3',
    groundAlt: '#414a8c',
    floor: { pattern: 'stars', colours: ['#46509a', '#5f6bb8', '#7a74c8'] },
    path: '#f6ead0',
    water: '#3cc3cf',
    accent: '#ffcf5c',
    fog: '#8f94d8',
    particles: 'stars',
    music: 'dreamlight-library',
  },
  elements: ['dream', 'shine', 'tune', 'breeze'],
  rule: 'moonlight',
  unlockAfter: 'snowdrift-lane',
  guardian: 'chronocle',
  wellName: 'Inkwell',
  intro: [
    { speaker: 'nana', face: 'calm', text: 'The Moonpage Library. It has no roof, because good stories need room upwards.' },
    { speaker: 'wick', face: 'surprised', text: 'The moon has a page corner! But look, all the books are so... thin?' },
    { speaker: 'hurry', face: 'proud', text: 'Thawed! All six watches! So: once upon a time, the end! I shortened every story. Saves nine minutes a night!' },
    { speaker: 'nana', face: 'calm', text: 'Funny. When he was seven, he wanted one more chapter every night. He and his little clock.' },
  ],
  outro: [
    { speaker: 'tock', face: 'happy', text: 'Tock.' },
    { speaker: 'hurry', face: 'surprised', text: '...Tick? It is you! I ran to look for you. Then I forgot why, and only the running was left.' },
    { speaker: 'nana', face: 'happy', text: 'Take off your watches, my boy. The soup is hot, and your chair is still your chair.' },
    { speaker: 'wick', face: 'laughing', text: 'Six watches off! And then he asked for seconds. Of SOUP! Now he goes for walks with Smalltock. Slowly. Wave if you meet them!' },
    { speaker: 'nana', face: 'proud', text: 'On Sunday we used that old ticket. Admit two: one big, one small. We are still arguing about who is the small one.' },
  ],
  stages: [
    {
      id: 'dl-01', title: 'Once Upon a Walk', kind: 'walk',
      goals: [{ kind: 'walk', meters: 900 }],
      bonus: [{ kind: 'purify', count: 2 }, { kind: 'together', count: 1 }],
      intro: [{ speaker: 'wick', face: 'happy', text: 'Every story starts with a first step. I hold the light, you do the feet.' }],
      rewards: [{ type: 'buttons', amount: 130 }, { type: 'item', id: 'honey-toast', qty: 3 }],
    },
    {
      id: 'dl-02', title: 'You Forgot the Goat', kind: 'purify',
      goals: [{ kind: 'purify', count: 3 }],
      bonus: [{ kind: 'feeling', count: 2 }, { kind: 'softspot', count: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'Somebody skipped two pages. Do you hear that? That is a very offended goat.' }],
      rewards: [{ type: 'thread', amount: 130 }, { type: 'item', id: 'cinnamon-star', qty: 3 }],
    },
    {
      id: 'dl-03', title: 'Down in the Ink', kind: 'well',
      goals: [{ kind: 'well', count: 4 }],
      bonus: [{ kind: 'walk', meters: 1800 }, { kind: 'feed', count: 3 }],
      rewards: [{ type: 'item', id: 'seed-bright', qty: 1 }, { type: 'buttons', amount: 130 }],
      outro: [
        { speaker: 'narrator', face: 'calm', text: 'Something at the bottom of the well says, very quietly: "Tock."' },
        { speaker: 'wick', face: 'surprised', text: 'Did that well just say "tock"? Wells do not say "tock". Wells say "plop".' },
      ],
    },
    {
      id: 'dl-04', title: 'Story Hour in Ten Seconds', kind: 'match',
      goals: [{ kind: 'purify', count: 3 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 3 }, { kind: 'together', count: 2 }],
      match: { id: 'dl-04-m', name: 'Story Hour Cheer-Off', foes: [{ speciesId: 'skipgoat', level: 24 }, { speciesId: 'readish', level: 24 }, { speciesId: 'lullawolf', level: 25 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Sit, listen, the end! Story hour takes ten seconds now. Rushlings, hand out the endings!' },
        { speaker: 'rushling', face: 'worried', text: 'Next! Next! Ne... wait. What happened to the goat?' },
        { speaker: 'wick', face: 'happy', text: 'Let us cheer until somebody asks for one more chapter!' },
      ],
      outro: [
        { speaker: 'hurry', face: 'surprised', text: 'They want to know what happens NEXT? That is MY word! Must dash!' },
        { speaker: 'wick', face: 'laughing', text: 'He forgot his library book. It is forty years late!' },
      ],
      rewards: [{ type: 'buttons', amount: 200 }, { type: 'thread', amount: 170 }],
    },
    {
      id: 'dl-05', title: 'A Page Worth Keeping', kind: 'care',
      goals: [{ kind: 'feed', count: 4 }, { kind: 'levelup', count: 2 }],
      bonus: [{ kind: 'hearts', count: 1 }, { kind: 'walk', meters: 1600 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'Look, a drawing in his old book. A small boy, and a clock with a heart. We will keep that page.' }],
      outro: [{ speaker: 'wick', face: 'surprised', text: 'A star bookmark! It marks the best page. Some friends need one for their Glow-Up.' }],
      rewards: [{ type: 'item', id: 'star-bookmark', qty: 1 }, { type: 'thread', amount: 170 }],
    },
    {
      id: 'dl-06', title: 'Across the Bookmark Bridge', kind: 'walk',
      goals: [{ kind: 'walk', meters: 1900 }, { kind: 'purify', count: 4 }],
      bonus: [{ kind: 'well', count: 4 }, { kind: 'ribbon', count: 2, seal: 'moon' }],
      intro: [{ speaker: 'wick', face: 'worried', text: 'A ribbon over a canyon of books! I would close my eyes, but then it gets dark for both of us.' }],
      outro: [{ speaker: 'nana', face: 'proud', text: 'That robe suits you. It has twenty pockets, and all of them are for questions.' }],
      rewards: [{ type: 'cosmetic', id: 'outfit-stargazer' }, { type: 'item', id: 'wind-chime', qty: 1 }],
    },
    {
      id: 'dl-07', title: 'The Next Chapter', kind: 'care',
      goals: [{ kind: 'glowup', count: 1 }],
      bonus: [{ kind: 'feed', count: 5 }, { kind: 'walk', meters: 2000 }],
      intro: [{ speaker: 'nana', face: 'happy', text: 'Do not worry when a friend glows up. The small one is still in there, on page one.' }],
      rewards: [{ type: 'thread', amount: 320 }, { type: 'item', id: 'story-lamp', qty: 1 }],
    },
    {
      id: 'dl-08', title: 'The Fastest Reader in the World', kind: 'match',
      goals: [{ kind: 'walk', meters: 1000 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'purify', count: 4 }, { kind: 'feeling', count: 3 }],
      match: { id: 'dl-08-m', name: 'Reading Room Cheer-Off', foes: [{ speciesId: 'syllabug', level: 27 }, { speciesId: 'shineanigan', level: 27 }, { speciesId: 'pageturnip', level: 28 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Who reads fastest? Turn, turn, turn! It does not matter what it says!' },
        { speaker: 'nana', face: 'calm', text: 'He once looked at one page for a whole afternoon. There was a snail on it.' },
      ],
      outro: [
        { speaker: 'rushling', face: 'happy', text: 'We read one page. Twice! Slowly! There was a snail on it!' },
        { speaker: 'hurry', face: 'surprised', text: 'Twice? On PURPOSE? I used to... No! No time! Must dash!' },
        { speaker: 'wick', face: 'laughing', text: 'He forgot a Rushling. It is staying until the end of the chapter.' },
      ],
      rewards: [{ type: 'buttons', amount: 240 }, { type: 'item', id: 'seed-bright', qty: 1 }],
    },
    {
      id: 'dl-09', title: 'A Shelf Full of Friends', kind: 'album',
      goals: [{ kind: 'discover', count: 1 }, { kind: 'purify', count: 4 }],
      bonus: [{ kind: 'purify', count: 1, ring: 2 }, { kind: 'ribbon', count: 2, seal: 'infinity' }],
      rewards: [{ type: 'item', id: 'star-bookmark', qty: 2 }, { type: 'item', id: 'looking-glass', qty: 1 }],
      outro: [
        { speaker: 'narrator', face: 'calm', text: 'Somewhere behind the highest shelf: "Tock. Tock."' },
        { speaker: 'wick', face: 'surprised', text: 'That was not me. I go fff.' },
      ],
    },
    {
      id: 'dl-10', title: 'At the Foot of the Tower', kind: 'match',
      goals: [{ kind: 'walk', meters: 1100 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 4 }, { kind: 'levelup', count: 3 }],
      match: { id: 'dl-10-m', name: 'Tick-Tock Cheer-Off', foes: [{ speciesId: 'justaminnow', level: 28 }, { speciesId: 'promisunday', level: 29 }, { speciesId: 'nowhal', level: 29 }] },
      intro: [
        { speaker: 'hurry', face: 'worried', text: 'Not the tower! There is nothing up there! Only an old clock and... and nothing else!' },
        { speaker: 'wick', face: 'worried', text: 'His voice wobbled. I know all about wobbling. I am a flame.' },
      ],
      outro: [
        { speaker: 'hurry', face: 'sad', text: 'I lost something once. I do not remember what. I must... walk a little.' },
        { speaker: 'nana', face: 'calm', text: 'Did you see that? He walked. I have not seen him walk since he was seven.' },
      ],
      rewards: [{ type: 'buttons', amount: 280 }, { type: 'item', id: 'seed-grand', qty: 1 }],
    },
    {
      id: 'dl-11', title: 'When He Was Little', kind: 'together',
      goals: [{ kind: 'together', count: 3 }, { kind: 'walk', meters: 1100 }],
      bonus: [{ kind: 'purify', count: 5 }, { kind: 'hearts', count: 2 }],
      intro: [
        { speaker: 'nana', face: 'calm', text: 'He was seven, with a clock under his arm. It was broken, and they were never late. Not once.' },
        { speaker: 'narrator', face: 'calm', text: 'High up above the shelves, something answers: "Tock?"' },
        { speaker: 'wick', face: 'surprised', text: 'That came from the top of the tower!' },
      ],
      rewards: [{ type: 'item', id: 'firefly-jar', qty: 3 }, { type: 'buttons', amount: 280 }],
    },
    {
      id: 'dl-12', title: 'The Hour That Would Not End', kind: 'guardian',
      goals: [{ kind: 'walk', meters: 1800 }, { kind: 'match', count: 1 }, { kind: 'purify', count: 1, speciesId: 'chronocle' }],
      bonus: [{ kind: 'softspot', count: 5 }, { kind: 'together', count: 2 }],
      match: {
        id: 'dl-12-m', name: 'Chronocle', guardian: true,
        foes: [{ speciesId: 'artichapter', level: 28 }, { speciesId: 'wattaknight', level: 28 }, { speciesId: 'monotome', level: 28 }, { speciesId: 'chronocle', level: 30, toughness: 1.5 }],
      },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'One Count, three Rushlings, one enormous clock! Let us finish this! Quickly!' },
        { speaker: 'rushling', face: 'happy', text: 'Here! Here! ...Shh, just a moment. We are nearly at the end of the chapter.' },
        { speaker: 'chronocle', face: 'sad', text: 'Late. Late. Late. Was there ever a good hour? I cannot remember one.' },
        { speaker: 'wick', face: 'worried', text: 'This is the last Cheer-Off. I am not trembling. I am flickering.' },
      ],
      outro: [
        { speaker: 'chronocle', face: 'calm', text: 'Come closer. I remember now. My best hours were the ones when nobody looked at me.' },
        { speaker: 'hurry', face: 'surprised', text: 'My knees are folding! The floor is coming closer! What is happening to me?' },
        { speaker: 'wick', face: 'laughing', text: 'It is called sitting down. You are a natural.' },
        { speaker: 'narrator', face: 'calm', text: 'Behind the biggest cogwheel, something small has been waiting. You hold out your hand.' },
      ],
      rewards: [{ type: 'cosmetic', id: 'lantern-moon' }, { type: 'buttons', amount: 550 }, { type: 'item', id: 'seed-grand', qty: 1 }],
      bonusRewards: [{ type: 'thread', amount: 380 }, { type: 'item', id: 'sun-bottle', qty: 1 }],
    },
  ],
  props: [
    { id: 'page-leaf-tree', on: 'green', weight: 10, size: [3, 5.5] },
    { id: 'potted-star', on: 'green', weight: 7, size: [0.8, 1.5] },
    { id: 'rolling-library-ladder', on: 'green', weight: 5, size: [2.6, 4.2] },
    { id: 'open-book-bench', on: 'pavement', weight: 6, size: [1.2, 2] },
    { id: 'lidded-telescope', on: 'pavement', weight: 4, size: [1.4, 2.4] },
    { id: 'inkwell-boat', on: 'water', weight: 5, size: [1.6, 2.8] },
    { id: 'page-corner-moon', on: 'roof', weight: 3, size: [1, 1.8] },
    { id: 'book-canyon-wall', on: 'edge', weight: 6, size: [3.5, 7] },
  ],
};
