/** Globe 7. Album numbers 241-280. The street on a snow day. */
import type { RealmDef } from '@game/core';
import { family, guardian, inRealm, legend, single } from '../define.ts';

export const species = inRealm('snowdrift-lane', 241, [
  // ------------------------------------------------------------ school is cancelled
  ...family({ element: 'shine', mood: 'jumpy', seal: 'star', treat: 'apple-slice', ring: 0, build: 'zippy' }, [
    {
      id: 'spoonpillo', name: 'Spoonpillo', tint: ['#d99a55', '#e2678c'],
      moment: 'Born the night a spoon slept under the pillow and the pyjamas were worn inside out, because that makes it snow.',
      mischief: 'Gets up every ten minutes, looks out of the window and reports: "Still green."',
      gift: 'Hopes with you, so loudly that the clouds turn round.',
      wish: ['frost', '"Still green. Still green. Still gr... WHITE!"'],
      askTogether: 'What do you hope for so much that you cannot sleep?',
      trick: ['stars', 'Big Wish'],
    },
    {
      id: 'yaybell', name: 'Yaybell', tint: ['#e3a92f', '#c8443c'], seal: 'infinity', daypart: 'dawn',
      moment: 'Born at breakfast, from the words "No school today!" A whole street cheered, and one grown-up said: "Oh."',
      mischief: 'Rings for break. After break it rings for break.',
      gift: 'Hands you a whole empty day and says: "Here. This one is yours."',
      wish: ['play', 'Ding! Break is over. Ding! Time for the next break.'],
      askTogether: 'What is the best thing you could hear at breakfast?',
      trick: ['fireworks', 'Long Break'],
    },
    {
      id: 'snowmnibus', name: 'Snowmnibus', tint: ['#eaf2fb', '#f4b22e'], mood: 'sleepy', build: 'sturdy',
      moment: 'Born the day even the school bus stayed in bed, with a white duvet pulled up to its windows.',
      mischief: 'Snores with its windscreen wipers. Squeak, flop. Squeak, flop.',
      gift: 'Takes the long way past all the good hills, and waits until the last boot has been found.',
      wish: ['splash', 'Squeak, flop! At last the wipers have something to wipe.'],
      askTogether: 'Which seat do you always want on the bus, and why?',
      trick: ['snowfall', 'Shake the Duvet'],
    },
  ]),

  // ------------------------------------------------------------ one mitten
  ...family({ element: 'frost', mood: 'silly', seal: 'heart', treat: 'cinnamon-star', ring: 0, build: 'balanced' }, [
    {
      id: 'mittsing', name: 'Mittsing', tint: ['#d8433f', '#fff3e2'], mood: 'gloomy',
      moment: 'Born on a fence post, where somebody kind had put the lost mitten so that it could be found again.',
      mischief: 'Asks every hand in the street: "Excuse me, are you the other one?"',
      gift: 'Warms one hand very well and tells the other one all about it.',
      wish: ['dream', 'Somewhere the other mitten is dreaming of it, too.'],
      askTogether: 'Where do you think the other mitten is right now?',
      trick: ['dance', 'Fence Wave'],
    },
    {
      id: 'mittamigo', name: 'Mittamigo', tint: ['#2f6fb5', '#e0483f'],
      moment: 'Born when two people shared one pair of mittens, and the two bare hands in the middle held each other.',
      mischief: 'Has two thumbs and puts both of them up for absolutely everything, even for bedtime.',
      gift: 'Keeps two hands warm at once, a big one and a small one.',
      wish: ['play', 'Both thumbs are wrestling each other. Both are winning!'],
      askTogether: 'Whose hand do you like to hold when it is cold?',
      trick: ['hearts', 'Two Thumbs Up'], needs: { item: 'lone-mitten' },
    },
    {
      id: 'lostopus', name: 'Lostopus', tint: ['#c9a066', '#3aa79b'], mood: 'curious', ring: 1,
      moment: 'Born in the lost property basket at school, under twenty left gloves, one shoe and half a sandwich.',
      mischief: 'Tries on everything at once and asks you to hold the shoe.',
      gift: 'Finds what you lost, and something you had not even missed yet.',
      wish: ['pebble', 'A pebble in the shoe! So that is why somebody took it off.'],
      askTogether: 'How can somebody go home with only one shoe? Tell me the story!',
      trick: ['juggle', 'Eight Gloves'],
    },
  ]),

  // ------------------------------------------------------------ the kitchen tray
  ...family({ element: 'play', mood: 'jumpy', seal: 'zigzag', treat: 'cocoa-drop', ring: 1, build: 'zippy' }, [
    {
      id: 'traytor', name: 'Traytor', tint: ['#2f8a6b', '#f3a7a1'],
      moment: 'Born from the good kitchen tray that went down the hill and came home with a dent and a big grin.',
      mischief: 'Slips out of the kitchen as soon as it smells snow, with the cups still on it.',
      gift: 'Carries breakfast in the morning and you in the afternoon.',
      wish: ['frost', 'It can smell snow. Everybody, hold on to your cups!'],
      askTogether: 'What else in our kitchen could be a sledge?',
      trick: ['spin', 'Downhill Twirl'],
    },
    {
      id: 'sledward', name: 'Sledward', tint: ['#a86b3c', '#c9403a'], seal: 'wave',
      moment: 'Born on the fastest run of the day. First the sledge arrived, then the grown-up, and last of all the hat.',
      mischief: 'Waits for you at the bottom and asks, very politely, where you have been.',
      gift: 'Knows every bump by name and introduces you on the way down.',
      wish: ['breeze', 'And here comes your hat. How very kind of the wind!'],
      askTogether: 'What was the fastest thing you were ever on?',
      trick: ['backflip', 'Off Without You'], needs: { when: 'walked1km' },
    },
    {
      id: 'tobogganza', name: 'Tobogganza', tint: ['#e2593c', '#ffd05a'], seal: 'circle', daypart: 'day',
      moment: 'Born at lunchtime, when the dentist, the postwoman and a man in a tie went down the hill on one sledge.',
      mischief: 'Always lands in the same bush. The bush is no longer surprised.',
      gift: 'Puts the same face on everybody: eyes shut, mouth wide open.',
      wish: ['tune', 'On the way down everybody sings the same song: Aaaaah!'],
      askTogether: 'Who would you put at the very front of our sledge, and why?',
      trick: ['petals', 'Hello Again, Bush'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ waiting for the kettle
  ...family({ element: 'shine', mood: 'shy', seal: 'drop', treat: 'honey-toast', ring: 0, build: 'bright' }, [
    {
      id: 'notyettle', name: 'Notyettle', tint: ['#9fd6c8', '#c9743f'],
      moment: 'Born while two dads, one toddler and a cat stared at a kettle, and it did nothing at all.',
      mischief: 'Says "Nearly!" and goes quiet again. It has been nearly ready since breakfast.',
      gift: 'Whistles when it is ready, not a second earlier, and lets you do the same.',
      wish: ['bloom', 'Flowers do not open any faster when you stare, either.'],
      askTogether: 'What shall we talk about until the water boils?',
      trick: ['puff', 'Nearly, Nearly, Now'],
    },
    {
      id: 'spoutfit', name: 'Spoutfit', tint: ['#3f6fb0', '#f2c14e'], seal: 'wave',
      moment: 'Born the morning somebody ran out with the tea cosy on their head, and the teapot got the bobble hat.',
      mischief: 'Asks every guest whether the hat suits it. There is only one right answer.',
      gift: 'Pours so grandly that plain water feels like a party.',
      wish: ['play', 'You wear the tea cosy, it wears your hat. So who pours?'],
      askTogether: 'Which hat would suit you best: a crown, a saucepan or a tea cosy?',
      trick: ['splash', 'Grand Pour'],
    },
    {
      id: 'samovarm', name: 'Samovarm', tint: ['#d8453a', '#3f6fb0'], mood: 'curious',
      moment: 'Born when tea for two became tea for the whole staircase, and for the man who had come to read the meter.',
      mischief: 'Always has one more cup. The man who came to read the meter lives here now.',
      gift: 'Has a cup for everybody and a story for every cup.',
      wish: ['sweet', 'Now there is cake, too. The meter man will never go home.'],
      askTogether: 'Who do we often say hello to, but do not really know?',
      trick: ['bubbles', 'One More Cup'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ the long goodbye
  ...family({ element: 'cozy', mood: 'gloomy', seal: 'infinity', treat: 'rice-ball', ring: 1, daypart: 'dusk', build: 'sturdy' }, [
    {
      id: 'coatinue', name: 'Coatinue', tint: ['#5d7f4e', '#d8c6ae'], rarity: 'uncommon',
      moment: 'Born on a sofa, when somebody slapped both knees, said "Right, we really must go", and nobody got up.',
      mischief: 'Puts itself on, tells one more story and takes itself off again.',
      gift: 'Is always ready to leave and always glad to stay.',
      wish: ['tune', '"Right, we really must go." After this song. And the next.'],
      askTogether: 'How long does it take our family to say goodbye?',
      trick: ['shrink', 'Sit Down Again'],
    },
    {
      id: 'goosebye', name: 'Goosebye', tint: ['#8a5a83', '#f2a65a'], seal: 'spiral', rarity: 'rare',
      moment: 'Born in a hot hallway, where seven people in winter coats had been saying goodbye for forty minutes.',
      mischief: 'Has to tell you one last thing. It has had one last thing since half past four.',
      gift: 'Packs you a box of leftovers that is bigger than the dinner was.',
      wish: ['breeze', 'Open the door! Seven winter coats would like some air.'],
      askTogether: 'What do people in our family say when they leave?',
      trick: ['spin', 'Doorway Waltz'], needs: { when: 'together' },
    },
    {
      id: 'byelong', name: 'Byelong', tint: ['#f2e3c2', '#3c6e8f'], seal: 'wave', rarity: 'epic', ring: 2,
      moment: 'Born at a window, from a hand that waved until the car was gone, and then a little longer.',
      mischief: 'Waves at every car that goes by, just to be on the safe side.',
      gift: 'Goes with you as far as the corner, even if it is only with its eyes.',
      wish: ['shine', 'With a light behind it, you can see it wave from the corner.'],
      askTogether: 'Who waves to you when you leave?',
      trick: ['notes', 'Goodbye Honk'], needs: { hearts: 4, item: 'lone-mitten' },
    },
  ]),

  // ------------------------------------------------------------ the snowman
  ...family({ element: 'frost', mood: 'grumpy', seal: 'circle', treat: 'blueberry', ring: 0, build: 'sturdy' }, [
    {
      id: 'snowkay', name: 'Snowkay', tint: ['#8db255', '#f2f7ee'], mood: 'silly',
      moment: 'Born the day nine children shared three handfuls of snow, so the snowman was mostly lawn.',
      mischief: 'Falls apart, says "Snow-kay!" and puts itself back together. Differently.',
      gift: 'Makes a whole winter out of three handfuls.',
      wish: ['bloom', 'If you are mostly lawn, daisies make the best buttons.'],
      askTogether: 'What could a snowman have for a nose if there is no carrot?',
      trick: ['sneeze', 'Grass Sneeze'],
    },
    {
      id: 'snowrious', name: 'Snowrious', tint: ['#eaf3fb', '#2f3a56'],
      moment: 'Born when everybody agreed on the carrot and nobody on the hat, so the snowman had to wear all four.',
      mischief: 'Does not laugh. Not even when a pigeon sits down on the top hat.',
      gift: 'Takes you completely seriously, even when it is about an invisible horse.',
      wish: ['tune', 'No, it is not dancing. Only its four hats are.'],
      askTogether: 'Can you keep a straight face while I try to make you laugh?',
      trick: ['wink', 'Secret Smile'], needs: { item: 'lone-mitten' },
    },
    {
      id: 'stubberg', name: 'Stubberg', tint: ['#98a1ab', '#e8743b'], seal: 'triangle', ring: 1,
      moment: 'Born behind the supermarket, from the last grey heap of snow. It was still there when the ice-cream van came.',
      mischief: 'Refuses to melt. It has plans for the summer.',
      gift: 'Is still there when all the others have gone. You can lean on it. Bring gloves.',
      wish: ['splash', 'Drop by drop, it is going to the seaside. Not melting. Going.'],
      askTogether: 'What are you really stubborn about?',
      trick: ['shrink', 'Not Melting'],
    },
  ]),

  // ------------------------------------------------------------ "in my day the snow came up to here"
  ...family({ element: 'play', mood: 'silly', seal: 'spiral', treat: 'popcorn', ring: 2, build: 'bright' }, [
    {
      id: 'smallegend', name: 'Smallegend', tint: ['#e0524a', '#f6f3ea'], rarity: 'uncommon',
      moment: 'Born at dinner, when Grandpa said that in his day the snow came up to HERE, and pointed at his knee.',
      mischief: 'Rounds everything up. Two peas on a plate are "a whole field".',
      gift: 'Makes even a very small day worth telling.',
      wish: ['pebble', 'One pebble on the path? "And then we crossed a mountain!"'],
      askTogether: 'What is true about you, but sounds made up?',
      trick: ['grow', 'Knee High'],
    },
    {
      id: 'yarnstick', name: 'Yarnstick', tint: ['#2f9a8c', '#e0524a'], seal: 'zigzag', rarity: 'rare',
      moment: 'Born one second later, when his brother said "Knee? Ears!" and climbed on a chair to show everybody.',
      mischief: 'Knits one more metre onto the story whenever somebody says "Really?"',
      gift: 'Tells it so well that you feel the snow in your socks.',
      wish: ['cozy', 'It told the story so well that we all need dry socks.'],
      askTogether: 'What is the wildest weather you were ever out in?',
      trick: ['grow', 'Ear High'],
    },
    {
      id: 'tallegend', name: 'Tallegend', tint: ['#a8463a', '#f0b94a'], rarity: 'epic', mood: 'sleepy',
      moment: 'Born when their big sister put down the soup and said: "Chimney. I dug you both out with this ladle."',
      mischief: 'Nods off at the best part, wakes up and says: "And every word of it is true."',
      gift: 'Tells you at the end which part was really true: they laughed all winter.',
      wish: ['frost', '"You call this snow? In my day we had this in our soup."'],
      askTogether: 'Can you tell me about today, but make it ten times bigger?',
      trick: ['grow', 'Chimney High'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ drawing on a cold window
  ...family({ element: 'shine', mood: 'shy', seal: 'triangle', treat: 'mint-leaf', ring: 0, build: 'bright' }, [
    {
      id: 'windoodle', name: 'Windoodle', tint: ['#a9cfe0', '#4d6f8f'],
      moment: 'Born on a cold window, from one warm breath, one finger and a cat with five legs.',
      mischief: 'Disappears when you want to show it to somebody. Comes back when they are gone.',
      gift: 'Turns up again every time the soup boils, and still has five legs.',
      wish: ['play', 'With five legs, this cat is a wonderful goalkeeper.'],
      askTogether: 'If you breathed on a window now, what would you draw for me?',
      trick: ['rainbow', 'Five-Legged Cat'],
    },
    {
      id: 'panepal', name: 'Panepal', tint: ['#b84a6b', '#bfe3ee'], mood: 'curious',
      moment: 'Born the next day, when somebody on the other side of the glass drew a hat on the cat.',
      mischief: 'Draws a moustache on the window and waits for somebody outside to fit behind it.',
      gift: 'Finds a friend behind every window, even in a bus that is going the other way.',
      wish: ['sweet', 'A cocoa moustache! That one fits without a window.'],
      askTogether: 'Which window in the world would you like to look out of right now?',
      trick: ['peekaboo', 'Moustache for You'], needs: { when: 'night' },
    },
  ]),

  // ------------------------------------------------------------ ice-cold feet
  ...family({ element: 'cozy', mood: 'silly', seal: 'moon', treat: 'warm-milk', ring: 0, daypart: 'night', build: 'balanced' }, [
    {
      id: 'toesicle', name: 'Toesicle', tint: ['#ffb545', '#2f9fa0'],
      moment: 'Born at the warm end of the bed, when two ice-cold feet came to visit somebody’s legs.',
      mischief: 'Walks up your back on tiptoe and asks whether you are asleep. Not any more.',
      gift: 'Thaws in one minute, once it has found its person.',
      wish: ['shine', 'Look, a patch of sun on the floor. All ten toes fit in!'],
      askTogether: 'Who has the coldest feet in our family? Shall we check?',
      trick: ['dance', 'Tiptoe Tap'],
    },
    {
      id: 'slosheep', name: 'Slosheep', tint: ['#f6ead6', '#b5483f'], mood: 'sleepy',
      moment: 'Born the very next evening, when the owner of the warm legs came to bed with a hot-water bottle.',
      mischief: 'Counts sheep. There is only one. It starts again.',
      gift: 'Gurgles quietly, so that you always know where the warm end of the bed is.',
      wish: ['dream', 'One sheep... one sheep... one sheep... zzz.'],
      askTogether: 'What could we count instead of sheep?',
      trick: ['bubbles', 'Gurgle Baa'],
    },
  ]),

  // ------------------------------------------------------------ dressed for the snow
  ...family({ element: 'play', mood: 'jumpy', seal: 'zigzag', treat: 'jam-sandwich', ring: 0, build: 'sturdy' }, [
    {
      id: 'zipsqueak', name: 'Zipsqueak', tint: ['#1fa6a0', '#ffd23f'],
      moment: 'Born when the snowsuit was finally zipped up to the chin, and somebody inside said: "My nose itches."',
      mischief: 'Cannot reach its own nose. Please scratch it. A bit higher. No, to the left.',
      gift: 'Opens in two seconds when it really matters.',
      wish: ['breeze', 'Oh, a breeze! A bit higher. Now to the left. Ahhh.'],
      askTogether: 'Where does it always itch when your hands are full?',
      trick: ['sparks', 'Zip Zip Zip'],
    },
    {
      id: 'woolcano', name: 'Woolcano', tint: ['#a94c86', '#ff9a4d'], mood: 'grumpy',
      moment: 'Born on the coldest morning of the year, when the thick jumper was gone and somebody wore all seven thin ones.',
      mischief: 'Is boiling hot, itches in seven places and says: "I am fine."',
      gift: 'Always has one jumper too many, and it is always your size.',
      wish: ['splash', '"I am fine." Seven jumpers, seven glasses of water.'],
      askTogether: 'How many jumpers could you wear at once? Shall we find out?',
      trick: ['split', 'Seven Layers'],
    },
  ]),

  // ------------------------------------------------------------ the tissue in the washing machine
  ...family({ element: 'frost', mood: 'scared', seal: 'wave', treat: 'lemon-drop', ring: 1, build: 'zippy' }, [
    {
      id: 'tissnow', name: 'Tissnow', tint: ['#fafafa', '#3d4a66'],
      moment: 'Born in the washing machine, when one forgotten tissue made it snow on all the black trousers.',
      mischief: 'Falls into four hundred pieces and sits down on everything dark.',
      gift: 'Is there when your nose needs it, even if it has been through a lot.',
      wish: ['play', 'Four hundred pieces make a very good jigsaw. Find a corner!'],
      askTogether: 'What went through our washing machine by mistake?',
      trick: ['snowfall', 'Pocket Blizzard'],
    },
    {
      id: 'frousers', name: 'Frousers', tint: ['#4d6fa8', '#cfe8f5'], seal: 'triangle',
      moment: 'Born the moment those trousers came in from the washing line, frozen stiff, and stood in the kitchen like a visitor.',
      mischief: 'Does not dare to sit down. Says "Cold today." An hour later it says "Still cold."',
      gift: 'Walks ahead of you through the deep snow and leaves footprints that fit your feet.',
      wish: ['bloom', 'Flowers in its pocket! A real visitor. Please, do sit down.'],
      askTogether: 'Can you walk ten steps without bending your knees?',
      trick: ['backflip', 'No Bending'], needs: { when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ boots off
  ...family({ element: 'cozy', mood: 'shy', seal: 'wave', treat: 'cheese-moon', ring: 1, build: 'sturdy' }, [
    {
      id: 'bootquet', name: 'Bootquet', tint: ['#ffc62e', '#d8463f'], rarity: 'uncommon',
      moment: 'Born inside a winter boot, after a whole day in the snow, when somebody asked: "Who opened the cheese?"',
      mischief: 'Puts a flower on top and hopes that nobody will notice.',
      gift: 'Smells like a day that was worth it.',
      wish: ['breeze', 'The window is open because of the view. Not the cheese.'],
      askTogether: 'What would you like to find in your boot tomorrow morning?',
      trick: ['puff', 'Cheese Cloud'],
    },
    {
      id: 'radiabuela', name: 'Radiabuela', tint: ['#f3ead9', '#d2553f'], rarity: 'epic', mood: 'sleepy', treat: 'corn-cake', ring: 2,
      moment: 'Born at Grandma’s in the middle of winter, where everybody sat in T-shirts and she asked: "Is anybody cold?"',
      mischief: 'Feels a bit chilly, so YOU have to put on a cardigan.',
      gift: 'Dries your gloves, warms your plate and has already cut you an apple.',
      wish: ['shine', 'The sun is out! "Lovely. But take a cardigan with you."'],
      askTogether: 'What does somebody do for you that feels like a hug?',
      trick: ['glow', 'Full Heat'],
    },
  ]),

  // ------------------------------------------------------------ the first snowball
  ...family({ element: 'play', mood: 'silly', seal: 'circle', treat: 'marshmallow', ring: 1, build: 'zippy' }, [
    {
      id: 'splatrick', name: 'Splatrick', tint: ['#cbd6f7', '#ff8636'],
      moment: 'Born when the first snowball of the winter came from behind, and everybody looked at Grandma.',
      mischief: 'Looks up at the sky, whistles, holds the next snowball and points at Grandma.',
      gift: 'Gets the whole family outside in one minute, even the one in slippers.',
      wish: ['shine', 'Who threw that? The sun has melted all the clues.'],
      askTogether: 'Who in our family looks innocent and never is?',
      trick: ['peekaboo', 'Who Was That?'],
    },
    {
      id: 'snowvenir', name: 'Snowvenir', tint: ['#7db8e8', '#d6edfa'], mood: 'curious', treat: 'strawberry',
      moment: 'Born behind the frozen peas, half a year later, when somebody found the very same snowball.',
      mischief: 'Whispers from the ice-cube tray: "Is it winter yet?"',
      gift: 'Keeps one handful of winter for the day when you need it most.',
      wish: ['tune', 'Sing it a winter song. The frozen peas know the chorus.'],
      askTogether: 'If you could keep one day in the freezer, which one would it be?',
      trick: ['snowfall', 'Snow in Summer'], needs: { when: 'day' },
    },
  ]),

  // ------------------------------------------------------------ singles: already exactly right
  ...single({ element: 'shine', mood: 'curious', seal: 'infinity', treat: 'cheese-moon', ring: 1, build: 'bright' }, {
    id: 'mistacle', name: 'Mistacle', tint: ['#9a5a34', '#e7eef2'],
    moment: 'Born when somebody came in from the cold, their glasses went white, and they hugged the coat stand.',
    mischief: 'Says "How you have grown!" to lamps, coats and one very tall plant.',
    gift: 'Gives one wipe, and there you are again, down to the last eyelash.',
    wish: ['bloom', '"How you have grown!" it tells the tulip. And it is right.'],
    askTogether: 'With your eyes closed, how would you know that it is me?',
    trick: ['glow', 'All Clear'],
  }),
  ...single({ element: 'frost', mood: 'sleepy', seal: 'star', treat: 'corn-cake', ring: 0, build: 'sturdy' }, {
    id: 'angeloops', name: 'Angeloops', tint: ['#b9d3f2', '#ff7a5c'],
    moment: 'Born the second the snow angel was perfect, and somebody had to get up without touching it. Oops.',
    mischief: 'Lies down in shops, lifts and queues, and needs three people to get up again.',
    gift: 'Lies next to you in the snow and lets the sky land on your nose.',
    wish: ['sweet', 'To get it up again, you need three people. Or one pancake.'],
    askTogether: 'What do you see when you lie on your back and look up?',
    trick: ['puff', 'Backwards Flop'],
  }),
  ...single({ element: 'frost', mood: 'grumpy', seal: 'spiral', treat: 'strawberry', ring: 1, build: 'balanced' }, {
    id: 'lollipost', name: 'Lollipost', tint: ['#ff8fa9', '#3b4657'],
    moment: 'Born from the words "Do not lick the railing". Nobody had thought of it until then.',
    mischief: 'Looks like strawberry ice cream and knows what you are thinking. The answer is no.',
    gift: 'Stands beside the icy steps, so that you have something to hold on to.',
    wish: ['sweet', 'This is a real strawberry. And the answer is yes!'],
    askTogether: 'What did you only do because somebody said "Don’t"?',
    trick: ['spin', 'Strawberry Swirl'],
  }),
  ...single({ element: 'cozy', mood: 'grumpy', seal: 'moon', treat: 'warm-milk', ring: 0, build: 'zippy' }, {
    id: 'nopaw', name: 'Nopaw', tint: ['#d98a45', '#f7efe2'], rarity: 'rare',
    moment: 'Born when the cat put one paw into the snow, took it back and looked at you as if you had done it.',
    mischief: 'Wants to go out. Wants to come in. Wants to go out.',
    gift: 'Sits down on your lap and decides that you are not going anywhere.',
    wish: ['pebble', 'Not in, not out: on the big stone by the door. Perfect.'],
    askTogether: 'What does everybody else like, and you do not like at all?',
    trick: ['sneeze', 'Snowy Nose'],
  }),
  ...single({ element: 'shine', mood: 'scared', seal: 'triangle', treat: 'mango-cube', ring: 2, build: 'bright' }, {
    id: 'palmitten', name: 'Palmitten', tint: ['#3fa35b', '#ff7d5c'], rarity: 'epic',
    moment: 'Born in a town without winter, the day it snowed for one hour and everybody wore socks on their hands.',
    mischief: 'Shivers whenever somebody opens the fridge.',
    gift: 'Has a spare mitten for everybody who did not see the winter coming.',
    wish: ['tune', 'Clap with socks on your hands. It sounds like snow.'],
    askTogether: 'What could we wear on our hands if we had no gloves?',
    trick: ['confetti', 'Mitten Applause'],
  }),

  // ------------------------------------------------------------ guardian and legend
  ...guardian({ element: 'cozy', mood: 'shy', seal: 'heart', treat: 'cinnamon-star', ring: 2, build: 'sturdy' }, {
    id: 'avalaunt', name: 'Avalaunt', tint: ['#f2f7fc', '#d9486a'],
    moment: 'Born when the doorbell rang and there stood an aunt, with twelve bags and arms as wide as the door.',
    mischief: 'Stands at your door with a mountain of presents and does not dare to ring.',
    gift: 'Hugs you until your feet leave the ground, and has knitted you something.',
    wish: ['zap', 'Ding-dong! One small spark, and the bell rang by itself.'],
    askTogether: 'What do people say when they have not seen you for a year?',
    trick: ['hearts', 'The Big Hug'],
  }),
  ...legend({ element: 'frost', mood: 'scared', seal: 'star', treat: 'marshmallow', build: 'bright' }, {
    id: 'snowsolo', name: 'Snowsolo', tint: ['#9fd8ff', '#ffe08a'],
    moment: 'Born high above a school, when one small flake jumped, all alone, and a whole class ran to the window.',
    mischief: 'Falls as slowly as it can and keeps looking back to see if anybody is coming.',
    gift: 'Goes first. Then it turns round and waits for you.',
    wish: ['bloom', 'Every spring, one small flower goes first. All alone, too.'],
    askTogether: 'When did you go first, although nobody else dared?',
    trick: ['float', 'First Fall'],
  }),
]);

export const realm: RealmDef = {
  id: 'snowdrift-lane',
  order: 7,
  name: 'Snowdrift Lane',
  tagline: 'The street on a snow day',
  description: 'Every sound wears slippers, every letter box wears a hat, and behind the gold windows somebody is putting the kettle on.',
  theme: {
    sky: ['#3f7cc0', '#fde3c8'],
    ground: '#a5c3e3',
    groundAlt: '#8bacd6',
    floor: { pattern: 'drifts', colours: ['#c6daf0', '#a9c4e4', '#e4eefa'] },
    path: '#fffaf0',
    water: '#4fb3c4',
    accent: '#f5a623',
    fog: '#dce8f5',
    particles: 'snow',
    music: 'snowdrift-lane',
  },
  elements: ['frost', 'cozy', 'shine', 'play'],
  rule: 'snowfall',
  unlockAfter: 'echo-attic',
  guardian: 'avalaunt',
  wellName: 'Soup Pot Well',
  intro: [
    { speaker: 'nana', face: 'calm', text: 'Shhh. Hear that? Nothing at all. That is how a snow day begins.' },
    { speaker: 'wick', face: 'worried', text: 'But where is the snow? The street is swept! Somebody has even folded up the snowman!' },
    { speaker: 'hurry', face: 'grumpy', text: 'Cleared by five a.m.! Snow only melts, and then everybody is sad. No snow, no sad. Next!' },
    { speaker: 'nana', face: 'laughing', text: 'My dear boy, this is a SNOW globe. Hold on to your hats, everybody. I am going to shake it.' },
  ],
  outro: [
    { speaker: 'avalaunt', face: 'happy', text: 'I remember! I am EVERYBODY’S aunt! Come here, all of you. You too, you with the grey coat and the cold hands!' },
    { speaker: 'hurry', face: 'surprised', text: 'A hug? No time! It is already... Frozen. All six watches. Then I am not even... late?' },
    { speaker: 'wick', face: 'surprised', text: 'He forgot to say "Must dash!" And look at his footprints: he stood here for a whole long time.' },
    { speaker: 'nana', face: 'calm', text: 'He was seven, it was a snow day, and he lost a friend who only ever said "tock". Come. His tracks lead to the library.' },
  ],
  stages: [
    {
      id: 'sl-01', title: 'Listen to the Snow', kind: 'walk',
      goals: [{ kind: 'walk', meters: 800 }],
      bonus: [{ kind: 'purify', count: 2 }, { kind: 'together', count: 1 }],
      intro: [{ speaker: 'wick', face: 'surprised', text: 'Snow eats every noise. I can hear my own flame! It goes fff. I always thought it was more of a roar.' }],
      rewards: [{ type: 'buttons', amount: 110 }, { type: 'item', id: 'cinnamon-star', qty: 3 }],
    },
    {
      id: 'sl-02', title: 'Knock on Every Heap', kind: 'purify',
      goals: [{ kind: 'purify', count: 3 }],
      bonus: [{ kind: 'feeling', count: 2 }, { kind: 'softspot', count: 3 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'Here they hide in the snow until you are close. Say hello to every heap. Some heaps are just heaps.' }],
      rewards: [{ type: 'thread', amount: 110 }, { type: 'item', id: 'cocoa-drop', qty: 3 }],
    },
    {
      id: 'sl-03', title: 'The Soup Pot Well', kind: 'well',
      goals: [{ kind: 'well', count: 3 }],
      bonus: [{ kind: 'walk', meters: 1500 }, { kind: 'feed', count: 3 }],
      intro: [
        { speaker: 'wick', face: 'surprised', text: 'A well that smells of soup! Who cooked it?' },
        { speaker: 'nana', face: 'laughing', text: 'Everybody who walks past puts one carrot in. Nobody has ever seen the bottom.' },
      ],
      rewards: [{ type: 'item', id: 'seed-bright', qty: 1 }, { type: 'buttons', amount: 110 }],
    },
    {
      id: 'sl-04', title: 'Snow Goes in a Folder', kind: 'match',
      goals: [{ kind: 'purify', count: 3 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 3 }, { kind: 'together', count: 2 }],
      match: { id: 'sl-04-m', name: 'Folder Cheer-Off', foes: [{ speciesId: 'traytor', level: 21 }, { speciesId: 'yaybell', level: 22 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Loose snow, lying about everywhere! Rushlings, file it! Under W, for wet!' },
        { speaker: 'rushling', face: 'worried', text: 'Next! Next! Ne... Sir, the folder is dripping.' },
      ],
      outro: [
        { speaker: 'hurry', face: 'surprised', text: 'Who put a snowman into my calendar? On a Monday? Must dash!' },
        { speaker: 'wick', face: 'laughing', text: 'He forgot his shovel! It is tiny, and there is a duck on it.' },
        { speaker: 'nana', face: 'calm', text: 'That was his when he was five. So he kept it. All these years.' },
      ],
      rewards: [{ type: 'buttons', amount: 150 }, { type: 'thread', amount: 130 }, { type: 'item', id: 'lone-mitten', qty: 1 }],
    },
    {
      id: 'sl-05', title: 'Something Warm Inside', kind: 'care',
      goals: [{ kind: 'feed', count: 4 }, { kind: 'levelup', count: 2 }],
      bonus: [{ kind: 'hearts', count: 1 }, { kind: 'walk', meters: 1400 }],
      intro: [
        { speaker: 'wick', face: 'worried', text: 'Can a flame have cold feet? I am asking for a friend. The friend is me.' },
        { speaker: 'nana', face: 'calm', text: 'Do keep that single mitten, dear. Some friends need exactly one for their Glow-Up.' },
      ],
      rewards: [{ type: 'item', id: 'picnic-blanket', qty: 1 }, { type: 'thread', amount: 130 }],
    },
    {
      id: 'sl-06', title: 'The Long Way Up', kind: 'walk',
      goals: [{ kind: 'walk', meters: 1900 }, { kind: 'purify', count: 4 }],
      bonus: [{ kind: 'well', count: 3 }, { kind: 'ribbon', count: 2, seal: 'zigzag' }],
      intro: [{ speaker: 'nana', face: 'laughing', text: 'On the way there, everybody wants to pull the sledge. On the way home, everybody wants to sit on it.' }],
      outro: [{ speaker: 'wick', face: 'happy', text: 'A snowsuit! It takes ten minutes to put on. Have you been to the toilet? I am only asking.' }],
      rewards: [{ type: 'item', id: 'wind-chime', qty: 1 }, { type: 'cosmetic', id: 'outfit-snowsuit' }],
    },
    {
      id: 'sl-07', title: 'Behind the Gold Windows', kind: 'album',
      goals: [{ kind: 'discover', count: 2 }, { kind: 'purify', count: 3 }],
      bonus: [{ kind: 'purify', count: 2, ring: 2 }, { kind: 'ribbon', count: 2, seal: 'infinity' }],
      intro: [{ speaker: 'wick', face: 'happy', text: 'Every gold window is somebody’s kitchen. That one has pancakes. I am not looking. I am only glowing.' }],
      rewards: [{ type: 'item', id: 'looking-glass', qty: 1 }, { type: 'thread', amount: 160 }],
    },
    {
      id: 'sl-08', title: 'The Twenty-Minute Winter', kind: 'match',
      goals: [{ kind: 'walk', meters: 1000 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'purify', count: 3 }, { kind: 'levelup', count: 2 }],
      match: {
        id: 'sl-08-m', name: 'Winter Cheer-Off',
        foes: [{ speciesId: 'tissnow', level: 24 }, { speciesId: 'snowkay', level: 24 }, { speciesId: 'sledward', level: 25 }],
      },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Winter now takes twenty minutes! Ten for snow, nine for cold, one for fun! Go, go, go!' },
        { speaker: 'wick', face: 'worried', text: 'One minute? I need longer than that to find the end of my scarf!' },
      ],
      outro: [
        { speaker: 'rushling', face: 'happy', text: 'Sir, we have used up the fun. May we have another minute?' },
        { speaker: 'hurry', face: 'surprised', text: 'Two of my watches are frozen! Only four left! Must dash, while I still know how late I am!' },
      ],
      rewards: [{ type: 'buttons', amount: 190 }, { type: 'item', id: 'seed-bright', qty: 1 }],
    },
    {
      id: 'sl-09', title: 'Up to the Knee, Up to the Ears', kind: 'care',
      goals: [{ kind: 'glowup', count: 1 }],
      bonus: [{ kind: 'walk', meters: 1800 }, { kind: 'feed', count: 5 }],
      intro: [{ speaker: 'nana', face: 'proud', text: 'A small moment grows when you tell it again. Ask any grandpa about the snow in his day.' }],
      rewards: [{ type: 'thread', amount: 210 }, { type: 'item', id: 'lone-mitten', qty: 2 }, { type: 'item', id: 'story-lamp', qty: 1 }],
    },
    {
      id: 'sl-10', title: 'One-Way Hill', kind: 'match',
      goals: [{ kind: 'purify', count: 4 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 4 }, { kind: 'hearts', count: 2 }],
      match: {
        id: 'sl-10-m', name: 'Hilltop Cheer-Off',
        foes: [{ speciesId: 'frousers', level: 26 }, { speciesId: 'spoutfit', level: 26 }, { speciesId: 'tobogganza', level: 27 }],
      },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'This hill is now one-way! Down only! Walking up takes far too long!' },
        { speaker: 'wick', face: 'surprised', text: 'But walking up is when you tell each other things.' },
      ],
      outro: [
        { speaker: 'hurry', face: 'worried', text: 'Four watches frozen! I do not even know how late I am! Do you know how that feels?' },
        { speaker: 'wick', face: 'happy', text: 'Quiet? Nice? A bit like a snow day?' },
        { speaker: 'hurry', face: 'sad', text: 'Must... dash. In a moment.' },
      ],
      rewards: [{ type: 'buttons', amount: 210 }, { type: 'item', id: 'silver-thimble', qty: 1 }],
    },
    {
      id: 'sl-11', title: 'One Bag Each', kind: 'together',
      goals: [{ kind: 'together', count: 4 }, { kind: 'walk', meters: 1200 }],
      bonus: [{ kind: 'purify', count: 5 }, { kind: 'hearts', count: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'She always brings twelve bags and never lets anybody help. So do not ask. Just take one.' }],
      rewards: [{ type: 'item', id: 'firefly-jar', qty: 3 }, { type: 'buttons', amount: 210 }],
    },
    {
      id: 'sl-12', title: 'The Aunt at the Door', kind: 'guardian',
      goals: [{ kind: 'walk', meters: 1700 }, { kind: 'match', count: 1 }, { kind: 'purify', count: 1, speciesId: 'avalaunt' }],
      bonus: [{ kind: 'softspot', count: 5 }, { kind: 'together', count: 3 }],
      match: {
        id: 'sl-12-m', name: 'Avalaunt', guardian: true,
        foes: [{ speciesId: 'stubberg', level: 26 }, { speciesId: 'goosebye', level: 26 }, { speciesId: 'avalaunt', level: 27, toughness: 1.7 }],
      },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Three hugs per person! And one for the dog! She needs an hour for one doorstep! I had to use Mist. A lot of Mist.' },
        { speaker: 'avalaunt', face: 'sad', text: 'I have so many presents with me, and I do not know who they are for. Perhaps I had better not ring.' },
        { speaker: 'wick', face: 'worried', text: 'She does not dare to ring. HER! Quick, everybody, louder than a doorbell!' },
      ],
      outro: [{ speaker: 'avalaunt', face: 'calm', text: 'Oh, my dears, your hands are like ice. Come here. Closer. I think I know that nose...' }],
      rewards: [{ type: 'cosmetic', id: 'lantern-snowglobe' }, { type: 'buttons', amount: 440 }, { type: 'item', id: 'seed-grand', qty: 1 }],
      bonusRewards: [{ type: 'thread', amount: 290 }, { type: 'item', id: 'sun-bottle', qty: 1 }],
    },
  ],
  props: [
    { id: 'mitten-tree', on: 'green', weight: 10, size: [3, 5.5] },
    { id: 'too-big-snowball', on: 'green', weight: 6, size: [1.2, 2.2] },
    { id: 'snow-fort', on: 'green', weight: 5, size: [1.6, 2.6] },
    { id: 'scarf-bollard', on: 'pavement', weight: 6, size: [0.8, 1.3] },
    { id: 'gold-lantern-post', on: 'pavement', weight: 6, size: [3, 4.5] },
    { id: 'puzzled-ice-duck', on: 'water', weight: 4, size: [0.8, 1.5] },
    { id: 'hat-chimney', on: 'roof', weight: 5, size: [0.9, 1.7] },
    { id: 'gold-window-house', on: 'edge', weight: 5, size: [3.5, 7] },
  ],
};
