/** Small things to do. Walking distances are for a ten-year-old; the engine fits them to the player's age. */
import type { Grant, Objective, QuestDef } from '@game/core';

const q = (id: string, tier: QuestDef['tier'], title: string, text: string, objective: Objective, rewards: Grant[]): QuestDef => ({ id, tier, title, text, objective, rewards });
const buttons = (amount: number): Grant => ({ type: 'buttons', amount });
const thread = (amount: number): Grant => ({ type: 'thread', amount });
const item = (id: string, qty = 1): Grant => ({ type: 'item', id, qty });

export const quests: QuestDef[] = [
  // --- walk
  q('walk-round-the-block', 'walk', 'Round the Block', 'Once around the block. Greet your own front door.', { kind: 'walk', meters: 600 }, [buttons(40), item('firefly-jar')]),
  q('walk-long-way-home', 'walk', 'The Long Way Home', 'Go home, but take the long way.', { kind: 'walk', meters: 1000 }, [buttons(60), item('wind-chime')]),
  q('walk-snail-tour', 'walk', 'Snail Tour', 'A small walk at snail speed. No hurry at all.', { kind: 'walk', meters: 500 }, [buttons(35), thread(20)]),
  q('walk-lamp-posts', 'walk', 'Counting Lamp Posts', 'Go for a walk. How many lamp posts?', { kind: 'walk', meters: 800 }, [buttons(50), thread(25)]),
  q('walk-two-wells', 'walk', 'Thirsty Shoes', 'Visit 2 wishing wells.', { kind: 'well', count: 2 }, [buttons(45), item('seed-small')]),
  q('walk-well-keeper', 'walk', 'Well Keeper', 'Visit 3 wishing wells.', { kind: 'well', count: 3 }, [buttons(60), item('looking-glass')]),
  q('walk-postman', 'walk', 'Like the Postman', 'A good long round, like a postman with a full bag.', { kind: 'walk', meters: 1200 }, [buttons(70), item('seed-small')]),

  // --- clear the Mist
  q('clear-three', 'purify', 'Three Hellos', 'Help 3 Brumigos remember.', { kind: 'purify', count: 3 }, [buttons(45), thread(30)]),
  q('clear-cozy', 'purify', 'Something Warm', 'Help 1 Cozy Brumigo.', { kind: 'purify', count: 1, element: 'cozy' }, [buttons(35), item('marshmallow', 2)]),
  q('clear-play', 'purify', 'Playtime', 'Help 1 Play Brumigo.', { kind: 'purify', count: 1, element: 'play' }, [buttons(35), item('popcorn', 2)]),
  q('clear-sleepy', 'purify', 'Good Night, Mist', 'Help a sleepy Brumigo.', { kind: 'purify', count: 1, mood: 'sleepy' }, [buttons(40), item('warm-milk', 2)]),
  q('clear-shy', 'purify', 'Soft Voice', 'Help a shy Brumigo.', { kind: 'purify', count: 1, mood: 'shy' }, [buttons(40), item('blueberry', 2)]),
  q('clear-grumpy', 'purify', 'Deep Breath', 'Help a grumpy Brumigo.', { kind: 'purify', count: 1, mood: 'grumpy' }, [buttons(40), item('honey-toast', 2)]),
  q('clear-meadow', 'purify', 'Past the Porch', 'Help 2 Brumigos away from home.', { kind: 'purify', count: 2, ring: 1 }, [buttons(55), thread(35)]),
  q('clear-edge', 'purify', 'Edge of the Globe', 'Help 1 Brumigo near the edge.', { kind: 'purify', count: 1, ring: 2 }, [buttons(65), item('seed-bright')]),
  q('clear-soft', 'purify', 'What Does It Need?', 'Find the soft spot 3 times.', { kind: 'softspot', count: 3 }, [buttons(50), thread(30)]),
  q('clear-feelings', 'purify', 'Feelings Detective', 'Name 3 feelings at the first try.', { kind: 'feeling', count: 3 }, [buttons(50), item('story-lamp')]),
  q('clear-circle', 'purify', 'Round and Round', 'Draw 2 circle ribbons.', { kind: 'ribbon', count: 2, seal: 'circle' }, [buttons(45), thread(30)]),
  q('clear-heart', 'purify', 'Heart Ribbon', 'Draw a heart ribbon.', { kind: 'ribbon', count: 1, seal: 'heart' }, [buttons(45), thread(30)]),
  q('clear-new', 'purify', 'A New Page', 'Fill 1 new album page.', { kind: 'discover', count: 1 }, [buttons(55), thread(30)]),
  q('clear-uncommon', 'purify', 'Not Every Day', 'Help an uncommon Brumigo, or a rarer one.', { kind: 'purify', count: 1, rarity: 'uncommon' }, [buttons(55), thread(35)]),

  // --- care
  q('care-feed-three', 'care', 'Snack Time', 'Give 3 treats.', { kind: 'feed', count: 3 }, [buttons(35), thread(25)]),
  q('care-feed-five', 'care', 'Full Table', 'Give 5 treats.', { kind: 'feed', count: 5 }, [buttons(50), item('picnic-blanket')]),
  q('care-heart', 'care', 'One More Heart', 'Fill 1 heart.', { kind: 'hearts', count: 1 }, [buttons(45), thread(30)]),
  q('care-level-two', 'care', 'A Little Brighter', 'Let your Brumigos grow 2 levels.', { kind: 'levelup', count: 2 }, [buttons(45), item('cinnamon-star', 2)]),
  q('care-level-four', 'care', 'Much Brighter', 'Let your Brumigos grow 4 levels.', { kind: 'levelup', count: 4 }, [buttons(65), item('silver-thimble')]),
  q('care-hatch', 'care', 'Good Morning, Seed', 'Open 1 dream seed.', { kind: 'hatch', count: 1 }, [buttons(60), thread(40)]),
  q('care-treats-apple', 'care', 'Picnic for Friends', 'Give 4 treats.', { kind: 'feed', count: 4 }, [buttons(42), item('apple-slice', 3)]),

  // --- together
  q('together-once', 'together', 'Two Is More', 'Do one thing together: a handshake, a duet ribbon or a talk.', { kind: 'together', count: 1 }, [thread(35)]),
  q('together-twice', 'together', 'Good Team', 'Do 2 things together.', { kind: 'together', count: 2 }, [thread(45), item('marshmallow', 2)]),
  q('together-three', 'together', 'Best Team', 'Do 3 things together.', { kind: 'together', count: 3 }, [thread(60), item('seed-small')]),

  // --- one jar for the whole family, however long it takes. So never something that can run out, like empty pages of an album
  q('family-ten-hellos', 'family', 'A Street Full of Friends', 'As a family, help 20 Brumigos.', { kind: 'purify', count: 20 }, [buttons(150), item('seed-bright'), item('lantern-key')]),
  q('family-six-k', 'family', 'Family Footprints', 'As a family, walk 6 kilometres.', { kind: 'walk', meters: 6000 }, [buttons(150), item('seed-grand'), thread(80)]),
  q('family-wells', 'family', 'Make a Wish', 'As a family, visit 10 wishing wells.', { kind: 'well', count: 10 }, [buttons(140), item('memory-lantern')]),
  q('family-talks', 'family', 'Tell Me More', 'As a family, do 8 things together.', { kind: 'together', count: 8 }, [buttons(140), item('seed-bright'), thread(80)]),
  q('family-soft', 'family', 'We Know What You Need', 'As a family, find 15 soft spots.', { kind: 'softspot', count: 15 }, [buttons(150), item('sun-bottle'), thread(80)]),
  q('family-treats', 'family', 'The Big Picnic', 'As a family, give 20 treats.', { kind: 'feed', count: 20 }, [buttons(140), item('picnic-blanket', 2), item('seed-bright')]),
  q('family-rare', 'family', 'Unusual Guests', 'As a family, help 6 uncommon Brumigos, or rarer ones.', { kind: 'purify', count: 6, rarity: 'uncommon' }, [buttons(160), item('seed-grand')]),
  q('family-ribbons', 'family', 'Tied Together', 'As a family, draw 18 ribbons.', { kind: 'ribbon', count: 18 }, [buttons(150), item('looking-glass', 2), thread(80)]),
];
