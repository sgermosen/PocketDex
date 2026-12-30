/** Globe 6. Album numbers 201-240. The attic answers: help one friend, and more of the same element come to listen. */
import type { RealmDef } from '@game/core';
import { family, guardian, inRealm, legend, single } from '../define.ts';

export const species = inRealm('echo-attic', 201, [
  // ------------------------------------------------------------ the mixtape
  ...family({ element: 'tune', mood: 'silly', seal: 'infinity', treat: 'jam-sandwich', ring: 0, build: 'zippy' }, [
    {
      id: 'recordito', name: 'Recordito', tint: ['#ff8a6b', '#6b4430'], mood: 'jumpy',
      moment: 'Born by the radio, with one finger on "record". Nobody moved, nobody breathed. Then the dog sang along.',
      mischief: 'Shushes everybody who makes a sound. The fridge has been shushed twice.',
      gift: 'Plays the song exactly the way you remember it: with the dog.',
      askTogether: 'If we recorded our breakfast, what would you hear?',
      trick: ['notes', 'Press Play'],
    },
    {
      id: 'mixtapir', name: 'Mixtapir', tint: ['#7c4c9e', '#ff8a6b'], seal: 'spiral', build: 'sturdy',
      moment: 'Born when the tape hung out like a long golden tongue, and only a pencil could wind it back in.',
      mischief: 'Eats the tape at the best part and hums the rest with its mouth full.',
      gift: 'Finds a song for everything that you do not dare to say.',
      askTogether: 'Which three songs would you put on a tape for me?',
      trick: ['spin', 'Pencil Rescue'],
    },
    {
      id: 'wrongalong', name: 'Wrongalong', tint: ['#f2b632', '#6b3f2c'], ring: 1, build: 'bright',
      moment: 'Born the day the old tape turned up again, and the whole family still knew all the wrong words.',
      mischief: 'Sings the wrong words so proudly that the tape begins to doubt itself.',
      gift: 'Proves that a song is only really yours when you all sing it wrong together.',
      askTogether: 'Which song do we always sing wrong?',
      trick: ['dance', 'La La Something'], needs: { item: 'tuning-fork' },
    },
  ]),

  // ------------------------------------------------------------ one voice, two ends
  ...family({ element: 'tune', mood: 'shy', seal: 'spiral', treat: 'rice-ball', ring: 0, build: 'bright' }, [
    {
      id: 'tincanto', name: 'Tincanto', tint: ['#c7d1d9', '#d9453f'], mood: 'curious', seal: 'wave',
      moment: 'Born from two tins and a string: "Can you hear me?" "Yes. I am sitting next to you."',
      mischief: 'Says "over" after every sentence and then talks for another hour. Over.',
      gift: 'Makes any two people neighbours. All it needs is a bit of string.',
      askTogether: 'If I held the other tin, what would you whisper to me?',
      trick: ['split', 'Over and Out'],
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
      id: 'answerling', name: 'Answerling', tint: ['#6f93b5', '#ff5c48'], mood: 'gloomy', seal: 'heart', treat: 'honey-toast', ring: 1, build: 'sturdy',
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
      id: 'pufftridge', name: 'Pufftridge', tint: ['#6257d6', '#ff9d93'], build: 'balanced',
      moment: 'Born when a game would not start, so somebody blew into it like a mouth organ. Nobody knows why that helps.',
      mischief: 'Blows into everything that does not work: the remote control, the lift, your homework.',
      gift: 'Takes one deep breath with you. Then you both try again.',
      askTogether: 'What do you try first when something will not work?',
      trick: ['puff', 'One Good Puff'],
    },
    {
      id: 'unpluggle', name: 'Unpluggle', tint: ['#62cdb2', '#6257d6'],
      moment: 'Born when the smallest one got a controller too. It was not plugged in. Nobody said a word.',
      mischief: 'Jumps, shouts and wins every game that it is not playing.',
      gift: 'Always finds one more controller, and this time it works.',
      askTogether: 'Which game could you teach me today?',
      trick: ['juggle', 'All the Buttons'],
    },
    {
      id: 'highscorpion', name: 'Highscorpion', tint: ['#2c2f5e', '#ff5f57'], mood: 'grumpy', seal: 'star', ring: 1,
      moment: 'Born the day the cable was plugged in for real, and the smallest one beat everybody, even the uncle who practises.',
      mischief: 'Never loses. It was the controller. Or the sun. Or you were breathing.',
      gift: 'Gives you the good controller and takes the sticky one.',
      askTogether: 'What could you beat me at today?',
      trick: ['fireworks', 'High Score'], needs: { hearts: 4, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ packing
  ...family({ element: 'pebble', mood: 'scared', seal: 'wave', treat: 'mango-cube', ring: 1, build: 'sturdy' }, [
    {
      id: 'satchling', name: 'Satchling', tint: ['#4fae9f', '#d99a58'], rarity: 'uncommon', build: 'zippy',
      moment: 'Born the first time somebody packed all alone for one night at Grandpa’s: five teddies, no toothbrush.',
      mischief: 'Has been ready at the door since Tuesday. The trip is on Saturday.',
      gift: 'Smells of home, wherever you sleep tonight.',
      askTogether: 'What has to come along when you sleep somewhere else?',
      trick: ['peekaboo', 'Teddy Number Six'],
    },
    {
      id: 'packodile', name: 'Packodile', tint: ['#b8642c', '#f3c64f'], rarity: 'rare', mood: 'grumpy', seal: 'zigzag',
      moment: 'Born under three people who sat on one suitcase until it closed. A pyjama sleeve still waves goodbye.',
      mischief: 'Swallows the passports first, then asks where the passports are.',
      gift: 'Comes home with a stone, a ticket and a story for each of you.',
      askTogether: 'What would you bring me from the other side of the world?',
      trick: ['shrink', 'Sit on the Lid'],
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
      id: 'danglodon', name: 'Danglodon', tint: ['#fff3dc', '#e6515c'], build: 'zippy',
      moment: 'Born from a tooth that wobbled for nine days and was shown to everybody, even to the plumber.',
      mischief: 'Dangles a little lower whenever somebody says: "I cannot look!"',
      gift: 'Goes when it is time, and makes room for something bigger.',
      askTogether: 'How should a wobbly tooth come out: apple, string or patience?',
      trick: ['dance', 'Hanging by a Thread'],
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
      moment: 'Born the night the tooth fairy and the tooth mouse met at the same pillow and had to toss a coin.',
      mischief: 'Looks under every pillow in the house. Some of them are still in use.',
      gift: 'Keeps every small tooth in a tiny box and knows which smile it came from.',
      askTogether: 'What do you think happens to all those teeth?',
      trick: ['bubbles', 'Rinse and Reign'], needs: { hearts: 4, when: 'night' },
    },
  ]),

  // ------------------------------------------------------------ letters
  ...family({ element: 'dream', mood: 'shy', seal: 'heart', treat: 'strawberry', ring: 1, build: 'bright' }, [
    {
      id: 'inkvisible', name: 'Inkvisible', tint: ['#f6e5b0', '#f2c715'], rarity: 'uncommon', treat: 'lemon-drop', build: 'zippy',
      moment: 'Born from a secret letter in lemon juice. The answer came the next day: "You forgot to write something."',
      mischief: 'Holds up an empty page and asks whether you need glasses.',
      gift: 'Shows its words as soon as somebody warm comes close.',
      askTogether: 'What is really there, even though nobody can see it?',
      trick: ['glow', 'Held to the Light'],
    },
    {
      id: 'postalgia', name: 'Postalgia', tint: ['#8cb4cc', '#c93f48'], rarity: 'rare', mood: 'gloomy',
      moment: 'Born in a shoebox full of letters, found by somebody who was only looking for shoes.',
      mischief: 'Reads out old postcards and sobs at "The weather is lovely."',
      gift: 'Writes back. Even when the letter is forty years old.',
      askTogether: 'Who would be happy to get a letter from you?',
      trick: ['snowfall', 'Air Mail'],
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
      id: 'tiptoad', name: 'Tiptoad', tint: ['#79b768', '#f3ecdf'], build: 'zippy',
      moment: 'Born at the door frame, when somebody was being measured and two heels were a tiny bit off the floor.',
      mischief: 'Measures itself with hat, hair and a small jump.',
      gift: 'Sees that you have grown, even on days when nobody else does.',
      askTogether: 'What can you reach today that was once too high for you?',
      trick: ['grow', 'Heels Up'],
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
      id: 'carrydoor', name: 'Carrydoor', tint: ['#f3ecdf', '#79b768'], ring: 2, build: 'sturdy',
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
      trick: ['shrink', 'Maybe Tomorrow'],
    },
    {
      id: 'eventufly', name: 'Eventufly', tint: ['#3fb9b0', '#ffb48c'], rarity: 'epic', mood: 'curious', seal: 'star', treat: 'blueberry', ring: 2, build: 'bright',
      moment: 'Born the wet afternoon somebody finally opened the box, and nobody got up from the floor until dinner.',
      mischief: 'Holds up every single thing and says: "Oh, look at this!" It takes all day.',
      gift: 'Finds a free afternoon for you, right at the bottom of the box.',
      askTogether: 'What would you love to find in an old box?',
      trick: ['float', 'Open at Last'], needs: { hearts: 3, thread: 240, when: 'together' },
    },
  ]),

  // ------------------------------------------------------------ we will need it one day
  ...family({ element: 'zap', mood: 'grumpy', seal: 'infinity', treat: 'cinnamon-star', ring: 0, build: 'balanced' }, [
    {
      id: 'cablamari', name: 'Cablamari', tint: ['#454b5e', '#ff8b3a'],
      moment: 'Born in a box of forty old cables. "Do not throw that one away! We will need it one day."',
      mischief: 'Has a plug for every country except this one.',
      gift: 'Holds on to you with all its arms. You do not have to be useful for anything.',
      askTogether: 'What do we keep because we will surely need it one day?',
      trick: ['juggle', 'Which One Fits?'],
    },
    {
      id: 'toldyousocket', name: 'Toldyousocket', tint: ['#f5f2ea', '#ff6d33'], seal: 'circle', ring: 1, build: 'sturdy',
      moment: 'Born the day "one day" finally arrived. It was a Wednesday, and we needed exactly that cable.',
      mischief: 'Keeps a cap on every socket and says nothing. It just looks at you. For a very long time.',
      gift: 'Has the missing part and hands it over without one "I told you so".',
      askTogether: 'When were you right, and nobody believed you?',
      trick: ['sparks', 'It Fits. Of Course.'], needs: { hearts: 3, thread: 160 },
    },
  ]),

  // ------------------------------------------------------------ the clay present
  ...family({ element: 'pebble', mood: 'shy', seal: 'circle', treat: 'marshmallow', ring: 0, build: 'sturdy' }, [
    {
      id: 'claybe', name: 'Claybe', tint: ['#c96a4a', '#45b3ae'],
      moment: 'Born from a present made of clay. It has three legs, one hole and no name, and our keys live in it.',
      mischief: 'Is not a hippo. Is not a teapot. Is rather hurt that you had to ask.',
      gift: 'Is happy to be whatever you need today: a key bowl, a boat, even a hippo.',
      askTogether: 'What is the oldest thing we have that you made yourself?',
      trick: ['rainbow', 'Which Way Up?'],
    },
    {
      id: 'vasterpiece', name: 'Vasterpiece', tint: ['#2f9f9c', '#e2b23f'], mood: 'scared', seal: 'triangle', ring: 1, build: 'bright',
      moment: 'Born twenty years later, when the artist came home with a beard, and the clay thing still had the best shelf.',
      mischief: 'Puts a velvet rope around itself and whispers: "Please do not touch."',
      gift: 'Moves over a little, to make room for whatever you make next.',
      askTogether: 'What belongs in the museum of our family?',
      trick: ['stars', 'Not for Sale'], needs: { hearts: 3, when: 'day' },
    },
  ]),

  // ------------------------------------------------------------ batteries not included
  ...family({ element: 'zap', mood: 'jumpy', seal: 'drop', treat: 'cocoa-drop', ring: 0, build: 'zippy' }, [
    {
      id: 'zappyjama', name: 'Zappyjama', tint: ['#9ed05a', '#e5527a'], daypart: 'dawn',
      moment: 'Born on a birthday, long before breakfast, when the robot needed four batteries and we had one. Maybe.',
      mischief: 'Is empty all afternoon and completely full at bedtime.',
      gift: 'Finds one last hop in you, just when you think that you are empty.',
      askTogether: 'What fills you up again when your battery is empty?',
      trick: ['spin', 'Once Round the Bed'],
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
      trick: ['sneeze', 'Up the Sleeve'], needs: { hearts: 3, thread: 160 },
    },
  ]),

  // ------------------------------------------------------------ the empty living room
  ...family({ element: 'tune', mood: 'scared', seal: 'circle', treat: 'corn-cake', ring: 0, build: 'bright' }, [
    {
      id: 'hellolo', name: 'Hellolo', tint: ['#c9e4e8', '#4f97a8'],
      moment: 'Born in a new home without furniture, when somebody shouted "Hello!" and the living room answered.',
      mischief: 'Repeats your last word. Word. Word.',
      gift: 'Answers when nobody else is home yet. Yet. Yet.',
      askTogether: 'Where near us could we find an echo?',
      trick: ['split', 'Lo, Lo, Lo'],
    },
    {
      id: 'housewarble', name: 'Housewarble', tint: ['#e7704b', '#ffe18c'], mood: 'jumpy', seal: 'triangle', treat: 'mango-cube', ring: 1, daypart: 'dusk',
      moment: 'Born the evening the new home was so full of people that the echo could not get a word in.',
      mischief: 'Invites all the neighbours to dinner and tells you when the doorbell rings.',
      gift: 'Fills an empty room until it sounds like yours.',
      askTogether: 'What makes a new room feel like yours?',
      trick: ['confetti', 'Raise the Roof'], needs: { hearts: 3, item: 'tuning-fork' },
    },
  ]),

  // ------------------------------------------------------------ singles: already exactly right
  ...single({ element: 'tune', mood: 'grumpy', seal: 'wave', treat: 'lemon-drop', ring: 1, build: 'bright' }, {
    id: 'modemoiselle', name: 'Modemoiselle', tint: ['#d8c7a2', '#3fc46a'], rarity: 'rare',
    moment: 'Born from the song a computer had to sing before it was let into the internet: pshhh, krrr, bee-doo, bee-doo.',
    mischief: 'Shows you a picture of a cat, one line at a time. So far: two ears.',
    gift: 'Makes waiting wonderful: first the ears, then the eyes, and at last the whole cat.',
    askTogether: 'Which one picture would you show to everybody in the world?',
    trick: ['notes', 'Krrr Beedoo'],
  }),
  ...single({ element: 'tune', mood: 'sleepy', seal: 'moon', treat: 'warm-milk', ring: 0, daypart: 'dusk', build: 'sturdy' }, {
    id: 'anecdodo', name: 'Anecdodo', tint: ['#7fa0c9', '#e49a4a'],
    moment: 'Born at the table, when the old story came round again and everybody shouted the last line: "It was not even our dog!"',
    mischief: 'Asks "Do you know this one?", hears "Yes" and tells it anyway.',
    gift: 'Tells it once more, and this time you are in it.',
    askTogether: 'Which family story would you like to hear again?',
    trick: ['wink', 'Not Even Our Dog'],
  }),
  ...single({ element: 'zap', mood: 'sleepy', seal: 'circle', treat: 'blueberry', ring: 0 }, {
    id: 'onoffrey', name: 'Onoffrey', tint: ['#f2b8b4', '#ffc933'],
    moment: 'Born from the only repair that everybody in the family can do: off, count to ten, on again.',
    mischief: 'Switches itself off in the middle of a sen...',
    gift: 'Works on bad moods, too: off, count to ten, and on again.',
    askTogether: 'If you could switch one thing off for an hour, what would it be?',
    trick: ['glow', 'Off and On'],
  }),
  ...single({ element: 'pebble', mood: 'curious', seal: 'drop', treat: 'cheese-moon', ring: 2, daypart: 'day', build: 'sturdy' }, {
    id: 'capsoon', name: 'Capsoon', tint: ['#b87843', '#7ea34c'], rarity: 'rare',
    moment: 'Born from a time capsule: "Do not open for 100 years!" It was opened on Friday, because of the egg sandwich.',
    mischief: 'Buries the good scissors for future generations.',
    gift: 'Keeps one small thing from today until it has become a treasure.',
    askTogether: 'What from today should we keep for a hundred years?',
    trick: ['puff', 'Is It Time Yet?'],
  }),
  ...single({ element: 'dream', mood: 'shy', seal: 'spiral', treat: 'apple-slice', ring: 2, build: 'balanced' }, {
    id: 'waithare', name: 'Waithare', tint: ['#f0d9ae', '#e23f45'], rarity: 'epic',
    moment: 'Born when somebody said: "Wait here, I will come and find you!" That was in 1994. It is winning.',
    mischief: 'Whispers "Cold... colder..." when you walk past its hiding place.',
    gift: 'Has all the time in the world, and room for one more behind the curtain.',
    askTogether: 'Who hides best in our family, and who always giggles?',
    trick: ['peekaboo', 'Ready or Not'],
  }),

  // ------------------------------------------------------------ guardian and legend
  ...guardian({ element: 'dream', mood: 'gloomy', seal: 'infinity', treat: 'strawberry', ring: 2, build: 'bright' }, {
    id: 'memorabelle', name: 'Memorabelle', tint: ['#1d6a6e', '#f3d9a2'],
    moment: 'Born on the sofa, over an old photo album: "And where am I?" "Not here yet. We were still waiting for you."',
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
    sky: ['#1f4a54', '#f7d28a'],
    ground: '#a0719c',
    groundAlt: '#885b85',
    floor: { pattern: 'boards', colours: ['#a0719c', '#8a5d8b', '#b088a8', '#966883'] },
    path: '#fdeec9',
    water: '#4aa39f',
    accent: '#f4b02e',
    fog: '#ecd6a6',
    particles: 'dust',
    music: 'echo-attic',
  },
  elements: ['tune', 'zap', 'dream', 'pebble'],
  rule: 'echo',
  unlockAfter: 'hullabaloo-fair',
  guardian: 'memorabelle',
  wellName: 'Gramophone Well',
  intro: [
    { speaker: 'nana', face: 'calm', text: 'The attic of the whole neighbourhood! Nobody threw anything away, so the other half of that ticket must be here.' },
    { speaker: 'wick', face: 'surprised', text: 'There are labels on everything! On the boxes, on the stairs, on ME! And they all say: later.' },
    { speaker: 'hurry', face: 'proud', text: 'Old songs? Later! Old stories? Later! The whole attic, done in nine minutes! Must dash!' },
    { speaker: 'nana', face: 'calm', text: '"Later" is what people write on a box when they mean never. Come on up. And mind your head.' },
  ],
  outro: [
    { speaker: 'memorabelle', face: 'happy', text: 'Memorabelle! That is my name! And you are Wick. And you with the six watches, you are little...' },
    { speaker: 'hurry', face: 'surprised', text: 'Do not say it! Nobody has called me that since I was seven and had a small... a small what? Must dash!' },
    { speaker: 'wick', face: 'surprised', text: 'He had a minute, Nana! He opened his box, and there was the other half of the ticket! And he did not write "later" on it!' },
    { speaker: 'nana', face: 'proud', text: 'Admit two, it says. It does not say until when. Now find your mittens, everybody. The next globe is very quiet.' },
  ],
  stages: [
    {
      id: 'ea-01', title: 'Mind Your Head', kind: 'walk',
      goals: [{ kind: 'walk', meters: 800 }],
      bonus: [{ kind: 'purify', count: 2 }, { kind: 'together', count: 1 }],
      intro: [{ speaker: 'wick', face: 'surprised', text: 'Bonk! That was a beam. Do flames get bumps? Walk slowly, please. I need a moment.' }],
      rewards: [{ type: 'buttons', amount: 100 }, { type: 'item', id: 'jam-sandwich', qty: 3 }],
    },
    {
      id: 'ea-02', title: 'Hello, Lo, Lo', kind: 'purify',
      goals: [{ kind: 'purify', count: 3 }],
      bonus: [{ kind: 'feeling', count: 2 }, { kind: 'softspot', count: 2 }],
      intro: [
        { speaker: 'wick', face: 'laughing', text: 'Hello! ...Hello! ...Hello! Nana, there are three of me up here! And all of us are very polite!' },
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
      goals: [{ kind: 'walk', meters: 1800 }, { kind: 'purify', count: 4 }],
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
      goals: [{ kind: 'walk', meters: 900 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'purify', count: 2, mood: 'grumpy' }, { kind: 'levelup', count: 2 }],
      match: { id: 'ea-08-m', name: 'Nothing Fits Cheer-Off', foes: [{ speciesId: 'cablamari', level: 20 }, { speciesId: 'outgrowl', level: 21 }, { speciesId: 'packodile', level: 22 }] },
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
      goals: [{ kind: 'discover', count: 2 }, { kind: 'purify', count: 3 }],
      bonus: [{ kind: 'purify', count: 1, rarity: 'rare' }, { kind: 'ribbon', count: 2, seal: 'heart' }],
      intro: [
        { speaker: 'wick', face: 'surprised', text: 'The lake is full of photos! Somebody down there laughs exactly like you!' },
        { speaker: 'nana', face: 'laughing', text: 'And there is the man with the goose. He is in all our photos. Nobody knows who he is.' },
      ],
      rewards: [{ type: 'item', id: 'looking-glass', qty: 1 }, { type: 'thread', amount: 160 }],
    },
    {
      id: 'ea-10', title: 'It Is Only Me', kind: 'match',
      goals: [{ kind: 'walk', meters: 1000 }, { kind: 'match', count: 1 }],
      bonus: [{ kind: 'softspot', count: 3 }, { kind: 'purify', count: 2, element: 'zap' }],
      match: { id: 'ea-10-m', name: 'Ring-Ring Cheer-Off', foes: [{ speciesId: 'modemoiselle', level: 22 }, { speciesId: 'toldyousocket', level: 23 }, { speciesId: 'answerling', level: 24 }] },
      intro: [
        { speaker: 'hurry', face: 'grumpy', text: 'That telephone has been ringing for an hour! Who calls without a reason?' },
        { speaker: 'nana', face: 'happy', text: 'It is only me. Nothing important. Have you had your soup?' },
        { speaker: 'wick', face: 'laughing', text: 'She is calling him from over there! I can see her waving!' },
      ],
      outro: [
        { speaker: 'hurry', face: 'surprised', text: 'She did not want ANYTHING! She only wanted to hear my voice! I... I must dash.' },
        { speaker: 'wick', face: 'surprised', text: 'He forgot to hang up. Shh, listen! Count Hurry is humming!' },
      ],
      rewards: [{ type: 'item', id: 'tuning-fork', qty: 2 }, { type: 'buttons', amount: 200 }],
    },
    {
      id: 'ea-11', title: 'It Rained. It Did Not Rain.', kind: 'together',
      goals: [{ kind: 'together', count: 3 }, { kind: 'walk', meters: 1100 }],
      bonus: [{ kind: 'purify', count: 4 }, { kind: 'hearts', count: 2 }],
      intro: [{ speaker: 'nana', face: 'calm', text: 'The old owl up there collects stories. Tell each other one on the way. It may have two versions. The good ones do.' }],
      rewards: [{ type: 'item', id: 'firefly-jar', qty: 3 }, { type: 'buttons', amount: 210 }],
    },
    {
      id: 'ea-12', title: 'Every Name but Her Own', kind: 'guardian',
      goals: [{ kind: 'walk', meters: 1600 }, { kind: 'match', count: 1 }, { kind: 'purify', count: 1, speciesId: 'memorabelle' }],
      bonus: [{ kind: 'softspot', count: 4 }, { kind: 'together', count: 2 }],
      match: {
        id: 'ea-12-m', name: 'Memorabelle', guardian: true,
        foes: [{ speciesId: 'postalgia', level: 24 }, { speciesId: 'heirloomy', level: 25 }, { speciesId: 'memorabelle', level: 26, toughness: 2 }],
      },
      intro: [
        { speaker: 'hurry', face: 'worried', text: 'She has a story for every single photo! So: Mist! Now her own name is gone, too. That was... not the plan. Must dash!' },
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
