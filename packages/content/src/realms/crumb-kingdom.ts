/** Globe 4. Album numbers 121-160. The kitchen at seven in the morning, as a kingdom. */
import type { RealmDef } from '@game/core';
import { family, guardian, inRealm, legend, single } from '../define.ts';

export const species = inRealm('crumb-kingdom', 121, [
  // ------------------------------------------------------------ toast
  ...family({ element: 'zap', mood: 'jumpy', seal: 'triangle', treat: 'strawberry', ring: 0, build: 'zippy' }, [
    {
      id: 'hoptoast', name: 'Hoptoast', tint: ['#e0a050', '#fff0b8'],
      moment: 'Born the second the toast jumped out of the toaster and the whole sleepy family jumped with it.',
      mischief: 'Waits in the toaster, very quietly, until everybody has stopped looking.',
      gift: 'Gets up with you, so that nobody has to get up alone.',
      askTogether: 'What makes you jump, even when you know it is coming?',
      trick: ['backflip', 'Ding!'],
    },
    {
      id: 'scorchibald', name: 'Scorchibald', tint: ['#d3923f', '#4b2f22'], mood: 'grumpy', build: 'sturdy',
      moment: 'Born over the sink, while a grown-up scraped off the black and said: "There. As good as new."',
      mischief: 'Insists that it is not burnt. It is "dark gold".',
      gift: 'Shows you how to scrape off a bad start and keep the good rest.',
      askTogether: 'What went wrong today, and what was good anyway?',
      trick: ['puff', 'Smoke Signal'],
    },
    {
      id: 'toastuvius', name: 'Toastuvius', tint: ['#cfd8dc', '#ff6b35'], build: 'bright',
      moment: 'Born on the morning thirteen cousins wanted toast and the toaster had only two slots.',
      mischief: 'Erupts every three minutes. Please bring your own plate.',
      gift: 'Throws breakfast so well that it lands in front of you, even in bed.',
      askTogether: 'How many people fit into our kitchen?',
      trick: ['fireworks', 'Crumb Eruption'], needs: { hearts: 4, when: 'day' },
    },
  ]),

  // ------------------------------------------------------------ licking the spoon
  ...family({ element: 'sweet', mood: 'curious', seal: 'spiral', treat: 'cocoa-drop', ring: 0 }, [
    {
      id: 'stirlock', name: 'Stirlock', tint: ['#b9824a', '#5a2f22'],
      moment: 'Born on a wooden spoon, somewhere between "only one lick" and lick number seven.',
      mischief: 'Licks every bowl in the kitchen and calls it an investigation.',
      gift: 'Always finds the last bit of chocolate. It is on your nose.',
      askTogether: 'What tastes best straight from the spoon?',
      trick: ['wink', 'Case Closed'],
    },
    {
      id: 'beaterix', name: 'Beaterix', tint: ['#f4a9b8', '#fde6b0'], mood: 'silly', build: 'zippy',
      moment: 'Born when two people got one beater each, and both were sure the other one had more on it.',
      mischief: 'Has two heads, and both of them shout "Not fair!" at the same time.',
      gift: 'Lets two people lick at once, until their noses touch.',
      askTogether: 'What do we both always want at the same time?',
      trick: ['spin', 'Nose to Nose'], needs: { when: 'together' },
    },
    {
      id: 'bowliver', name: 'Bowliver', tint: ['#5fb3a8', '#f7d9a0'], mood: 'gloomy', build: 'sturdy',
      moment: 'Born the day a bowl was licked so clean that somebody put it straight back into the cupboard.',
      mischief: 'Calls "More?" into its own bowl and lets the echo agree.',
      gift: 'Finds one last spoonful in every empty bowl.',
      askTogether: 'What could you never have enough of?',
      trick: ['notes', 'Bowl Echo'],
    },
  ]),

  // ------------------------------------------------------------ from "noodles with nothing" to "just a little more"
  ...family({ element: 'cozy', mood: 'grumpy', seal: 'circle', treat: 'rice-ball', ring: 0, build: 'sturdy' }, [
    {
      id: 'nothinoodle', name: 'Nothinoodle', tint: ['#f7d77c', '#8fa9d6'], seal: 'spiral',
      moment: 'Born from the words: "Noodles with nothing, please. No, not even that."',
      mischief: 'Picks every tiny green thing out of everything, even out of the salad.',
      gift: 'Is completely happy with nothing. On Sundays, with a little butter.',
      askTogether: 'Which food could you eat every single day?',
      trick: ['dance', 'No Sauce, Please'],
    },
    {
      id: 'undercarrot', name: 'Undercarrot', tint: ['#d8392b', '#f58a2c'], mood: 'shy', seal: 'drop', treat: 'corn-cake', build: 'zippy',
      moment: 'Born in the tomato sauce, as one small secret carrot. Nobody noticed. You did not hear this from me.',
      mischief: 'Wears a noodle as a moustache and says: "Carrot? What carrot?"',
      gift: 'Takes off its moustache after the last bite. Surprise: you like carrots!',
      askTogether: 'What do you like now that you did not like before?',
      trick: ['peekaboo', 'Nothing to See Here'],
    },
    {
      id: 'refillippa', name: 'Refillippa', tint: ['#efb93a', '#c9402f'], mood: 'silly',
      moment: 'Born when somebody said "Thank you, I am full" and got three more dumplings.',
      mischief: 'Points at a bird outside. When you look back, your plate is full again.',
      gift: 'Knows that "Have you eaten?" is another way to say "I love you".',
      askTogether: 'Whose cooking tastes like nobody else’s?',
      trick: ['juggle', 'Just a Little More'],
    },
  ]),

  // ------------------------------------------------------------ the fridge
  ...family({ element: 'frost', mood: 'shy', seal: 'zigzag', treat: 'lemon-drop', ring: 0 }, [
    {
      id: 'skidget', name: 'Skidget', tint: ['#bfeaf5', '#5aa9d6'], build: 'zippy',
      moment: 'Born under the fridge, from an ice cube and a foot that thought nobody was looking.',
      mischief: 'Melts exactly where you will step in your socks.',
      gift: 'Lends you its cool when your head gets hot.',
      askTogether: 'What did you once do and hope that nobody saw?',
      trick: ['splash', 'Wet Sock'],
    },
    {
      id: 'unlabella', name: 'Unlabella', tint: ['#d8d2f0', '#6f55a8'], mood: 'curious', treat: 'blueberry',
      moment: 'Born in the freezer, in the box without a label. It is soup. Or sauce. Or somebody’s birthday cake.',
      mischief: 'Peels the labels off all the other boxes, so that it is not the only one.',
      gift: 'Turns a normal Tuesday into a surprise dinner.',
      askTogether: 'Which surprise will you never forget?',
      trick: ['snowfall', 'Freezer Breeze'],
    },
    {
      id: 'fridgerald', name: 'Fridgerald', tint: ['#8fcfc0', '#f26b5b'], mood: 'gloomy', seal: 'heart', treat: 'warm-milk', build: 'sturdy',
      moment: 'Born when so many drawings hung on the fridge that nobody remembered its colour.',
      mischief: 'Will not let you near the milk until it has explained every single drawing.',
      gift: 'Keeps your very first scribble in the best place, right at the top.',
      askTogether: 'Which picture should hang on our fridge today?',
      trick: ['rainbow', 'Grand Opening'],
    },
  ]),

  // ------------------------------------------------------------ the packed lunch
  ...family({ element: 'cozy', mood: 'shy', seal: 'heart', treat: 'apple-slice', ring: 1 }, [
    {
      id: 'sandwish', name: 'Sandwish', tint: ['#f3dfb5', '#e4576c'],
      moment: 'Born in a lunch box, from the note under the sandwich: one heart, one kiss and one buttery thumb.',
      mischief: 'Reads your note first and whispers it to the apple.',
      gift: 'Travels in your bag, so that a bit of home is there at noon.',
      askTogether: 'What would you write on a note in my lunch box?',
      trick: ['hearts', 'Buttery Thumb'],
    },
    {
      id: 'swapwich', name: 'Swapwich', tint: ['#e8b54d', '#7fae5a'], mood: 'curious', seal: 'triangle',
      moment: 'Born at a picnic with the neighbours, when a cheese sandwich became two samosas and both sides thought they had won.',
      mischief: 'Swaps hats, chairs and, on Fridays, left and right.',
      gift: 'Lets you taste how it is at somebody else’s table.',
      askTogether: 'Whose dinner would you like to try, and what would you bring?',
      trick: ['split', 'Half and Half'], needs: { when: 'together' },
    },
    {
      id: 'picnicolas', name: 'Picnicolas', tint: ['#c98a4b', '#d8483f'], mood: 'jumpy', seal: 'wave', treat: 'popcorn', build: 'zippy',
      moment: 'Born when the food for the whole journey was eaten before the end of our street.',
      mischief: 'Asks "Is it time for a snack?" before the seat belt clicks.',
      gift: 'Makes a rainy car park feel like the best picnic place in the world.',
      askTogether: 'Which snack must always come along on a long journey?',
      trick: ['confetti', 'Snack O’Clock'], needs: { hearts: 4, when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ something cold on a hot day
  ...family({ element: 'frost', mood: 'scared', seal: 'drop', treat: 'mango-cube', ring: 1, build: 'bright' }, [
    {
      id: 'oopsorbet', name: 'Oopsorbet', tint: ['#ff9f3f', '#8fdcf2'],
      moment: 'Born from the last bite of an ice lolly, the one that was almost in your mouth when it fell.',
      mischief: 'Holds on to its own stick with both arms and slides off anyway.',
      gift: 'Shares its last bite with you when yours is on the pavement.',
      askTogether: 'What was the saddest thing you ever dropped?',
      trick: ['shrink', 'Slip and Plop'],
    },
    {
      id: 'drippopotamus', name: 'Drippopotamus', tint: ['#a98fe6', '#7fdccb'], mood: 'silly', daypart: 'day', build: 'sturdy',
      moment: 'Born on the hottest day, when the ice lolly reached the elbow before it reached the mouth.',
      mischief: 'Dares you to lick your own elbow. Nobody can. Go on, try.',
      gift: 'Leaves a cool puddle that is big enough for everybody’s feet.',
      askTogether: 'How do you keep cool when it is far too hot?',
      trick: ['splash', 'Puddle Flop'],
    },
    {
      id: 'scoopberg', name: 'Scoopberg', tint: ['#fbeed9', '#f48fb1'], mood: 'sleepy', seal: 'moon', treat: 'cocoa-drop', build: 'sturdy',
      moment: 'Born on the hottest night, when everybody sat on the kitchen floor with one tub and five spoons.',
      mischief: 'Digs out all the chocolate and blames the vanilla.',
      gift: 'Has a spoon for anybody who cannot sleep.',
      askTogether: 'If you could invent an ice cream flavour, what would it be?',
      trick: ['snowfall', 'Five Spoons'], needs: { hearts: 4, when: 'night' },
    },
  ]),

  // ------------------------------------------------------------ the table
  ...family({ element: 'cozy', mood: 'grumpy', seal: 'wave', treat: 'honey-toast', ring: 1, build: 'sturdy' }, [
    {
      id: 'napkindly', name: 'Napkindly', tint: ['#7f9f4a', '#f6ead2'], rarity: 'uncommon',
      moment: 'Born under the short table leg, as a folded napkin. It was only for one evening, nine years ago.',
      mischief: 'Takes a day off, and all the soup slides to one side.',
      gift: 'Keeps the whole table steady and never asks for applause.',
      askTogether: 'What did we fix "just for now" a very long time ago?',
      trick: ['sneeze', 'Nine-Year Sneeze'],
    },
    {
      id: 'tablittle', name: 'Tablittle', tint: ['#6fb7e6', '#ffd75e'], rarity: 'rare', mood: 'silly', treat: 'warm-milk', build: 'balanced',
      moment: 'Born at the children’s table, because the big one was full. It was lower, louder and much more fun.',
      mischief: 'Tells its best joke exactly when your mouth is full of milk.',
      gift: 'Keeps one very small chair free for any grown-up who would rather sit here.',
      askTogether: 'Which joke makes you laugh every single time?',
      trick: ['bubbles', 'Not While Drinking!'],
    },
    {
      id: 'sitadel', name: 'Sitadel', tint: ['#b5713f', '#a9c46a'], rarity: 'epic', mood: 'gloomy', seal: 'circle',
      moment: 'Born when twelve people sat at a table for six, on garden chairs, a stool and one suitcase.',
      mischief: 'Plays musical chairs all by itself and still loses.',
      gift: 'Squeezes everybody in until all the elbows touch. Nobody minds.',
      askTogether: 'What could we sit on if twenty people came to dinner?',
      trick: ['grow', 'Move Up a Bit!'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ before and after the first coffee
  ...family({ element: 'zap', mood: 'grumpy', seal: 'wave', treat: 'cinnamon-star', ring: 0, daypart: 'dawn' }, [
    {
      id: 'grumpresso', name: 'Grumpresso', tint: ['#9aa3a8', '#5b3a2a'], build: 'sturdy',
      moment: 'Born at 6:58 from a grown-up who could only say "Mmh" until the coffee was ready.',
      mischief: 'Answers every question with "Mmh". Even "What is your name?"',
      gift: 'Stands next to you in the morning and asks you absolutely nothing.',
      askTogether: 'How can we tell that you are not awake yet?',
      trick: ['puff', 'Mmh'],
    },
    {
      id: 'cappucheery', name: 'Cappucheery', tint: ['#f2cc9b', '#8c4a2b'], mood: 'jumpy', seal: 'heart', build: 'zippy',
      moment: 'Born after the second sip, when a grown-up looked up and said: "Good morning! How long have you been talking?"',
      mischief: 'Talks so fast that it has already answered your next question.',
      gift: 'Draws a heart in the foam for whoever looks most tired.',
      askTogether: 'What was the first nice thing today?',
      trick: ['bubbles', 'Foam Heart'], needs: { when: 'walked1km' },
    },
  ]),

  // ------------------------------------------------------------ the birthday cake
  ...family({ element: 'sweet', mood: 'shy', seal: 'triangle', treat: 'warm-milk', ring: 1, build: 'bright' }, [
    {
      id: 'slicely', name: 'Slicely', tint: ['#ffd9dc', '#e0475e'], rarity: 'uncommon',
      moment: 'Born from the last slice of cake, while everybody said: "You have it." "No, you have it."',
      mischief: 'Cuts itself in half again and again, so that it is never the last piece.',
      gift: 'Gives you a little push and whispers: "Go on, take it."',
      askTogether: 'Who should get the last slice, and why?',
      trick: ['shrink', 'Smaller and Smaller'],
    },
    {
      id: 'tiltoria', name: 'Tiltoria', tint: ['#b79be6', '#ffe08a'], rarity: 'epic', mood: 'sleepy', seal: 'moon', ring: 2, daypart: 'night',
      moment: 'Born at midnight before a birthday, when a leaning cake got one more star so that nobody would notice.',
      mischief: 'Leans to the left and says that it is the table.',
      gift: 'Reminds you that somebody stayed up late, just for you.',
      askTogether: 'Who once made you something that was crooked and wonderful?',
      trick: ['stars', 'Midnight Icing'], needs: { hearts: 3, thread: 240, item: 'birthday-candle' },
    },
  ]),

  // ------------------------------------------------------------ the brown banana
  ...family({ element: 'sweet', mood: 'sleepy', seal: 'moon', treat: 'marshmallow', ring: 0, build: 'sturdy' }, [
    {
      id: 'bananope', name: 'Bananope', tint: ['#f7cf4a', '#8a5a2b'],
      moment: 'Born in the fruit bowl, from a banana. On Monday everybody said: "Not yet." On Tuesday everybody said: "Nope."',
      mischief: 'Grows one more freckle every time you say: "I will eat it tomorrow."',
      gift: 'Gets a little sweeter every day, just by resting.',
      askTogether: 'How do you like your banana: green, yellow or with freckles?',
      trick: ['float', 'Fruit Bowl Nap'],
    },
    {
      id: 'bananagain', name: 'Bananagain', tint: ['#c98b45', '#ffe18a'], mood: 'curious', build: 'bright',
      moment: 'Born on a Sunday, when three bananas as brown as boots became the best cake of the year.',
      mischief: 'Says that this was the plan from the very beginning.',
      gift: 'Has a good idea for everything you nearly threw away.',
      askTogether: 'What could we bake together next Sunday?',
      trick: ['dance', 'Second Act'], needs: { hearts: 3, item: 'birthday-candle' },
    },
  ]),

  // ------------------------------------------------------------ the smoke alarm at three in the morning
  ...family({ element: 'zap', mood: 'scared', seal: 'zigzag', treat: 'blueberry', ring: 2, daypart: 'night', build: 'zippy' }, [
    {
      id: 'insomnibat', name: 'Insomnibat', tint: ['#a6dcc8', '#5d6a9c'], rarity: 'uncommon',
      moment: 'Born on the ceiling in the middle of the night, from one tiny "beep". Then nothing. Then "beep".',
      mischief: 'Beeps once and holds its breath, so that nobody knows which ceiling it was.',
      gift: 'Stays awake all night, so that you do not have to.',
      askTogether: 'Which tiny noise keeps you awake? Can you make it?',
      trick: ['peekaboo', 'Which Ceiling?'],
    },
    {
      id: 'falsalarma', name: 'Falsalarma', tint: ['#a6dcc8', '#3f5fa8'], rarity: 'epic', mood: 'jumpy', daypart: 'dawn', build: 'bright',
      moment: 'Born at breakfast, when the toast set off the alarm, and a stepdad, a great-grandma and a dog danced under it with tea towels.',
      mischief: 'Shouts "FIRE!" at toast, at candles and at one very red tomato.',
      gift: 'Would rather be wrong a hundred times than miss the one time that matters.',
      askTogether: 'What gave you a big fright and then turned out to be nothing?',
      trick: ['spin', 'Tea Towel Flamenco'], needs: { hearts: 3, thread: 240 },
    },
  ]),

  // ------------------------------------------------------------ leftovers
  ...family({ element: 'frost', mood: 'shy', seal: 'wave', treat: 'cheese-moon', ring: 1, build: 'sturdy' }, [
    {
      id: 'wasagna', name: 'Wasagna', tint: ['#8fbf7a', '#e8743b'],
      moment: 'Born at the back of the fridge, in the box that everybody opens, sniffs and puts back. It was lasagne once.',
      mischief: 'Says "I am still good!" and combs its green fur.',
      gift: 'Never minds when somebody else smells a bit funny.',
      askTogether: 'What smells terrible and is still great?',
      trick: ['bubbles', 'Best Before'],
    },
    {
      id: 'leftoverlord', name: 'Leftoverlord', tint: ['#c3cbd6', '#a83a5c'], mood: 'curious', seal: 'circle', build: 'balanced',
      moment: 'Born the evening six little leftovers were put on the table together and became a feast.',
      mischief: 'Invites one potato, half an egg and yesterday’s rice to a royal banquet.',
      gift: 'Proves that a little of everything is a lot.',
      askTogether: 'If you mixed two dinners together, which two would you choose?',
      trick: ['juggle', 'A Bit of Everything'], needs: { when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ the drawer full of sachets
  ...family({ element: 'zap', mood: 'jumpy', seal: 'drop', treat: 'popcorn', ring: 1, build: 'zippy' }, [
    {
      id: 'ketchuproar', name: 'Ketchuproar', tint: ['#e8432f', '#ffc94a'],
      moment: 'Born when the ketchup would not come out, would not come out, and then did. All of it. On a clean white shirt.',
      mischief: 'Says "Tear here", but will not tell you where "here" is.',
      gift: 'Has one squeeze ready for every boring potato.',
      askTogether: 'What was the biggest mess you ever made?',
      trick: ['splash', 'Tear Here'],
    },
    {
      id: 'drawlrus', name: 'Drawlrus', tint: ['#6f9a8d', '#e6b450'], mood: 'sleepy', seal: 'spiral', treat: 'mint-leaf', build: 'sturdy',
      moment: 'Born the day the kitchen drawer would not close: forty tiny ketchups, nine rubber bands and a key for nothing.',
      mischief: 'You ask for the scissors. It gives you a whistle, two corks and a candle.',
      gift: 'Has one birthday candle left on the day everybody forgot to buy some.',
      askTogether: 'Which thing in our kitchen has no name? What shall we call it?',
      trick: ['confetti', 'Somewhere in Here'], needs: { hearts: 3, item: 'birthday-candle' },
    },
  ]),

  // ------------------------------------------------------------ singles: already exactly right
  ...single({ element: 'cozy', mood: 'sleepy', seal: 'circle', treat: 'corn-cake', ring: 0 }, {
    id: 'tortillow', name: 'Tortillow', tint: ['#f2d694', '#d94f7a'],
    moment: 'Born in the warm cloth with the tortillas, when a hand went in for one and came out with three.',
    mischief: 'Folds itself around whatever is near: beans, cheese, a small cousin.',
    gift: 'Is plate, spoon and blanket in one.',
    askTogether: 'What would you like to be wrapped up in?',
    trick: ['float', 'Hot Air Tortilla'],
  }),
  ...single({ element: 'sweet', mood: 'grumpy', seal: 'spiral', treat: 'jam-sandwich', ring: 1, build: 'sturdy' }, {
    id: 'jamuscle', name: 'Jamuscle', tint: ['#c92a45', '#f6efe0'], rarity: 'rare',
    moment: 'Born from a jam jar nobody could open. The smallest one did it, and everybody said: "I loosened it."',
    mischief: 'Holds its lid on with both hands and goes strawberry red.',
    gift: 'Opens all by itself as soon as somebody asks nicely.',
    askTogether: 'Where is your strongest muscle? Show me!',
    trick: ['puff', 'Pop Goes the Lid'],
  }),
  ...single({ element: 'frost', mood: 'scared', seal: 'heart', treat: 'mint-leaf', ring: 0, build: 'sturdy' }, {
    id: 'kneezer', name: 'Kneezer', tint: ['#6fbf5a', '#dff4fb'],
    moment: 'Born from the bag of frozen peas that nobody ever cooks, because it is busy with bumped knees.',
    mischief: 'Says "Ouch!" before you do.',
    gift: 'Sits on the bump until the bump gets bored.',
    askTogether: 'Which of your bumps or scratches has the best story?',
    trick: ['snowfall', 'Cold Comfort'],
  }),
  ...single({ element: 'zap', mood: 'silly', seal: 'zigzag', treat: 'rice-ball', ring: 2, build: 'zippy' }, {
    id: 'kimcheeky', name: 'Kimcheeky', tint: ['#e2472f', '#dfe8b0'], rarity: 'rare',
    moment: 'Born one second after "It is not spicy at all", when three people ran for the milk.',
    mischief: 'Promises that it is very, very mild. Steam comes out of its ears.',
    gift: 'Warms you up from the inside, all the way down to your little toes.',
    askTogether: 'Which food made you pull the funniest face?',
    trick: ['sparks', 'Very, Very Mild'],
  }),
  ...single({ element: 'frost', mood: 'gloomy', seal: 'drop', treat: 'honey-toast', ring: 2, build: 'bright' }, {
    id: 'zesterday', name: 'Zesterday', tint: ['#f7e04b', '#9fc9d8'], rarity: 'epic',
    moment: 'Born in the fridge door, from the half lemon that somebody was going to use yesterday. And last week. And in May.',
    mischief: 'Sighs loudly whenever somebody cuts a new lemon.',
    gift: 'Makes everything it touches taste more like itself.',
    askTogether: 'When do you like to be alone, and when not?',
    trick: ['wink', 'Sour Wink'],
  }),

  // ------------------------------------------------------------ guardian and legend
  ...guardian({ element: 'cozy', mood: 'sleepy', seal: 'spiral', treat: 'cheese-moon', ring: 2, build: 'sturdy' }, {
    id: 'loafenstein', name: 'Loafenstein', tint: ['#c98a4e', '#fff3dc'],
    moment: 'Born from a small jar of dough that was fed every day, until it needed a chair of its own.',
    mischief: 'Sinks into itself with a sigh, because nobody sits down any more.',
    gift: 'Rises a little more for everybody who takes a seat.',
    askTogether: 'Who sits where at our table, and why?',
    trick: ['grow', 'Rise and Dine'],
  }),
  ...legend({ element: 'sweet', mood: 'scared', seal: 'drop', treat: 'marshmallow', build: 'bright' }, {
    id: 'wishember', name: 'Wishember', tint: ['#ff8fa8', '#ffd95a'],
    moment: 'Born from the very first birthday wish. All the flames went out, and one stayed to listen.',
    mischief: 'Knows what you wished for and nearly says it out loud.',
    gift: 'Keeps your wish warm until it is ready.',
    askTogether: 'What is the best thing about birthdays, besides the cake?',
    trick: ['glow', 'Still Lit'],
  }),
]);

export const realm: RealmDef = {
  id: 'crumb-kingdom',
  order: 4,
  name: 'Crumb Kingdom',
  tagline: 'The kitchen at seven in the morning',
  description: 'The castles are loaves, the volcano is a toaster, and the river is maple syrup, so the boats are always a little late.',
  theme: {
    sky: ['#ff9fb0', '#fff0c4'],
    ground: '#7dc99b',
    groundAlt: '#67b386',
    floor: { pattern: 'check', colours: ['#dcefdc', '#aedbbf', '#82c79f'] },
    path: '#fff6e2',
    water: '#c8741c',
    accent: '#e0433f',
    fog: '#ffe6d6',
    particles: 'crumbs',
    music: 'crumb-kingdom',
  },
  elements: ['sweet', 'cozy', 'frost', 'zap'],
  rule: 'none',
  unlockAfter: 'puddle-harbor',
  guardian: 'loafenstein',
  wellName: 'Biscuit Barrel Well',
  intro: [
    { speaker: 'nana', face: 'calm', text: 'The Crumb Kingdom! It is always seven in the morning here, and something always smells good.' },
    { speaker: 'wick', face: 'surprised', text: 'A castle made of bread! But why is everybody chewing and running at the same time?' },
    { speaker: 'hurry', face: 'grumpy', text: 'Chairs? Abolished! I have invented eating while standing! It saves... it saves... a chair! Must dash!' },
    { speaker: 'nana', face: 'calm', text: 'He used to be the last one at the table. Always one more question. Come, let us find somebody to sit with.' },
  ],
  outro: [
    { speaker: 'loafenstein', face: 'happy', text: 'You all sat down! I can feel it in my crust. And you, with the watches: how was your day?' },
    { speaker: 'hurry', face: 'surprised', text: 'My day? Nobody has asked me that since... Ha! I was not sitting! I was only tying my left shoe! Must dash!' },
    { speaker: 'wick', face: 'laughing', text: 'His left shoe is still in the river. And feel this chair. It is WARM!' },
    { speaker: 'nana', face: 'proud', text: 'One whole second. That is a start. Pack some bread, you two. I think I can hear a carousel.' },
  ],
  stages: [
    {
      id: 'ck-01', title: 'Follow Your Nose', kind: 'walk',
      goals: [{ kind: 'walk', meters: 700 }],
      bonus: [{ kind: 'purify', count: 2 }, { kind: 'together', count: 1 }],
      intro: [{ speaker: 'wick', face: 'surprised', text: 'That river is maple syrup! Do you see the duck? It has been landing since Tuesday.' }],
      rewards: [{ type: 'buttons', amount: 90 }, { type: 'item', id: 'strawberry', qty: 3 }],
    },
    {
      id: 'ck-02', title: 'Good Morning, Sort Of', kind: 'purify',
      goals: [{ kind: 'purify', count: 3 }],
      bonus: [{ kind: 'feeling', count: 2 }, { kind: 'softspot', count: 1 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'Some of them have not had breakfast yet. Say good morning, and do not expect an answer.' }],
      rewards: [{ type: 'thread', amount: 90 }, { type: 'item', id: 'cinnamon-star', qty: 3 }],
    },
    {
      id: 'ck-03', title: 'The Biscuit Barrel', kind: 'well',
      goals: [{ kind: 'well', count: 3 }],
      bonus: [{ kind: 'walk', meters: 1200 }, { kind: 'feed', count: 3 }],
      rewards: [{ type: 'item', id: 'seed-bright', qty: 1 }, { type: 'buttons', amount: 90 }],
      outro: [{ speaker: 'wick', face: 'happy', text: 'This one really has biscuits in it! I checked. Twice. I think I should check again.' }],
    },
    {
      id: 'ck-04', title: 'Toast in One Hand', kind: 'match',
      goals: [{ kind: 'purify', count: 2 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 2 }, { kind: 'together', count: 2 }],
      match: { id: 'ck-04-m', name: 'Breakfast Cheer-Off', foes: [{ speciesId: 'hoptoast', level: 12 }, { speciesId: 'grumpresso', level: 12 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'New shoes, no time! Toast in one hand, shoe in the other! THAT is breakfast! Chew faster!' },
        { speaker: 'wick', face: 'surprised', text: 'Um. He just took a bite of the shoe.' },
      ],
      outro: [
        { speaker: 'hurry', face: 'surprised', text: 'They are sitting down. With plates! And NAPKINS! I cannot watch this! Must dash!' },
        { speaker: 'wick', face: 'laughing', text: 'A dash of what? Salt?' },
      ],
      rewards: [{ type: 'buttons', amount: 120 }, { type: 'thread', amount: 110 }],
    },
    {
      id: 'ck-05', title: 'Who Has Been Eating Here?', kind: 'album',
      goals: [{ kind: 'discover', count: 4 }],
      bonus: [{ kind: 'feed', count: 4 }, { kind: 'walk', meters: 1200 }],
      intro: [{ speaker: 'stirlock', face: 'proud', text: 'Somebody has been eating here! Do not worry. I have licked all the evidence.' }],
      outro: [{ speaker: 'wick', face: 'worried', text: 'A birthday candle! They smile at you, they sing for you, and then they BLOW. Who does that?' }],
      rewards: [{ type: 'item', id: 'birthday-candle', qty: 1 }, { type: 'thread', amount: 110 }],
    },
    {
      id: 'ck-06', title: 'Down the Syrup River', kind: 'walk',
      goals: [{ kind: 'walk', meters: 1700 }, { kind: 'purify', count: 3 }],
      bonus: [{ kind: 'well', count: 3 }, { kind: 'ribbon', count: 2, seal: 'spiral' }],
      intro: [{ speaker: 'nana', face: 'laughing', text: 'Nobody rushes on this river. My grandson tried it this morning. Now the river has his left shoe.' }],
      rewards: [{ type: 'item', id: 'wind-chime', qty: 1 }, { type: 'cosmetic', id: 'hat-chef' }],
    },
    {
      id: 'ck-07', title: 'The Jam Situation', kind: 'match',
      goals: [{ kind: 'walk', meters: 900 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'purify', count: 2, element: 'sweet' }, { kind: 'levelup', count: 2 }],
      match: { id: 'ck-07-m', name: 'Jam Cheer-Off', foes: [{ speciesId: 'ketchuproar', level: 13 }, { speciesId: 'skidget', level: 13 }, { speciesId: 'jamuscle', level: 14 }] },
      intro: [{ speaker: 'rushling', face: 'surprised', text: 'Next bite! Next bite! Next... oh. Is that jam?' }],
      outro: [{ speaker: 'wick', face: 'laughing', text: 'All the Rushlings are stuck to the table. They say it is the best meeting they ever had.' }],
      rewards: [{ type: 'buttons', amount: 150 }, { type: 'item', id: 'story-lamp', qty: 1 }],
    },
    {
      id: 'ck-08', title: 'Does the Light Stay On?', kind: 'purify',
      goals: [{ kind: 'purify', count: 3, element: 'frost' }, { kind: 'feeling', count: 2 }],
      bonus: [{ kind: 'purify', count: 1, mood: 'shy' }, { kind: 'together', count: 1 }],
      intro: [{ speaker: 'wick', face: 'worried', text: 'When the fridge door is closed, is the light still on? I have to know. It could be a cousin of mine.' }],
      rewards: [{ type: 'item', id: 'chime-frost', qty: 1 }, { type: 'buttons', amount: 110 }],
    },
    {
      id: 'ck-09', title: 'Leave It in a Warm Place', kind: 'care',
      goals: [{ kind: 'glowup', count: 1 }, { kind: 'feed', count: 4 }],
      bonus: [{ kind: 'walk', meters: 1500 }, { kind: 'hearts', count: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'Dough and children grow the same way: something warm, something good, and nobody shouting "Are you done yet?"' }],
      outro: [{ speaker: 'wick', face: 'worried', text: 'More candles? Fine. Some friends need one for their Glow-Up. But nobody blows! Promise?' }],
      rewards: [{ type: 'item', id: 'birthday-candle', qty: 2 }, { type: 'thread', amount: 180 }],
    },
    {
      id: 'ck-10', title: 'Thirty Whole Seconds', kind: 'match',
      goals: [{ kind: 'walk', meters: 1000 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'purify', count: 2, element: 'zap' }, { kind: 'softspot', count: 3 }],
      match: { id: 'ck-10-m', name: 'Microwave Cheer-Off', foes: [{ speciesId: 'insomnibat', level: 15 }, { speciesId: 'swapwich', level: 15 }, { speciesId: 'toastuvius', level: 16 }] },
      intro: [{ speaker: 'hurry', face: 'grumpy', text: 'Thirty seconds in the microwave? THIRTY? In thirty seconds I can be late three times!' }],
      outro: [
        { speaker: 'wick', face: 'surprised', text: 'He forgot his sandwich! There is a note in it. It says: "Eat slowly. Love, Nana."' },
        { speaker: 'nana', face: 'calm', text: 'I pack him one every morning. One day he will read it sitting down.' },
      ],
      rewards: [{ type: 'buttons', amount: 170 }, { type: 'item', id: 'seed-bright', qty: 1 }],
    },
    {
      id: 'ck-11', title: 'Bring Your Own Chair', kind: 'together',
      goals: [{ kind: 'together', count: 3 }, { kind: 'walk', meters: 1000 }],
      bonus: [{ kind: 'purify', count: 4 }, { kind: 'hearts', count: 2 }],
      intro: [
        { speaker: 'nana', face: 'calm', text: 'He does not rise for a timer. He rises for company. So bring somebody, and bring a chair.' },
        { speaker: 'wick', face: 'proud', text: 'I brought my own! It is a thimble.' },
      ],
      rewards: [{ type: 'item', id: 'firefly-jar', qty: 3 }, { type: 'buttons', amount: 190 }],
    },
    {
      id: 'ck-12', title: 'The Bread That Would Not Rise', kind: 'guardian',
      goals: [{ kind: 'walk', meters: 1600 }, { kind: 'match', count: 1 }, { kind: 'purify', count: 1, speciesId: 'loafenstein' }],
      bonus: [{ kind: 'softspot', count: 4 }, { kind: 'together', count: 3 }],
      match: {
        id: 'ck-12-m', name: 'Loafenstein', guardian: true,
        foes: [{ speciesId: 'napkindly', level: 16 }, { speciesId: 'refillippa', level: 17 }, { speciesId: 'loafenstein', level: 18, toughness: 2 }],
      },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'Bread needs a whole DAY to rise! Who has a day? So: Mist! No chairs, no table, no waiting!' },
        { speaker: 'loafenstein', face: 'sad', text: 'I used to be taller. People used to sit.' },
        { speaker: 'wick', face: 'worried', text: 'He is as flat as a pizza! Quick, everybody, sit down! No, wait. SLOWLY, everybody, sit down!' },
      ],
      outro: [{ speaker: 'loafenstein', face: 'calm', text: 'Ah. Somebody is sitting. Do you mind if I grow a little?' }],
      rewards: [{ type: 'cosmetic', id: 'lantern-jam' }, { type: 'buttons', amount: 400 }, { type: 'item', id: 'seed-grand', qty: 1 }],
      bonusRewards: [{ type: 'thread', amount: 260 }, { type: 'item', id: 'sun-bottle', qty: 1 }],
    },
  ],
  props: [
    { id: 'broccoli-tree', on: 'green', weight: 10, size: [3, 5.5] },
    { id: 'whisk-bush', on: 'green', weight: 6, size: [1.6, 2.8] },
    { id: 'butter-boulder', on: 'green', weight: 6, size: [1.3, 2.4] },
    { id: 'salt-shaker-lamp', on: 'pavement', weight: 6, size: [1.8, 2.6] },
    { id: 'waiting-chair', on: 'pavement', weight: 4, size: [0.9, 1.4] },
    { id: 'toast-raft', on: 'water', weight: 4, size: [1.5, 2.6] },
    { id: 'loaf-castle', on: 'edge', weight: 6, size: [4, 7] },
    { id: 'toaster-volcano', on: 'edge', weight: 3, size: [4, 7] },
  ],
};
