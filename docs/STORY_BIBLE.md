# Story bible

Everything a writer or a creature designer needs. Public names live in [`brand.json`](../brand.json), but the texts spell
them out as well. A new name means `brand.json` **and** about 150 files:
`git grep -il "mirabrilla\|brumigo" -- ':!tasks' ':!docs/journal'`. The name of the database, its user and the containers in
`infra/` stay, families never see them.

## 1. The idea in one breath

Every tiny good moment of family life, such as a blanket fort, a lost sock or "five more minutes", leaves a little
friend behind: a **Brumigo**. They live all around your home, inside magic snow globes. A grey-blue **Mist** has rolled
in, and Mist makes you forget: Brumigos forget which moment they come from, and their feelings get tangled up. You and
someone you love take a walk, find them, notice how they feel, give them what they need, tie a ribbon of light around
them, and they remember. **Mirabrilla** is what people say when that happens: *"Look... it shines!"*

- **Why children care:** each one is funny, cute and needs *you*. You are the helper, never the hunter.
- **Why grown-ups care:** each one is a joke or a memory from the grown-up side of the same moment. A child sees a
  sleepy sock; the parent sees every Monday morning of the last six years.
- **What it is not:** a monster-fighting game, a princess transformation, a copy of any existing series. Nothing is
  thrown at a creature. Nobody is hurt, owned or sold.

## 2. Cast

| Who | What | Voice |
|---|---|---|
| **You, the Keeper** | A child or a grown-up with a lantern. Any look, never named as boy or girl | Silent; chooses pictures |
| **Wick** | The small flame in your lantern. Guide and comic relief. Brave about everything except wind | Short sentences. Excited. Never bossy, never sad because you left |
| **Nana Mira** | She made the globes to keep family moments safe. Has a button jar, a sewing box and a very old bicycle | Warm, dry humour, never lectures |
| **Count Hurry** | Tall, grey, three watches on each arm. Always late. His hurry is what makes the Mist. He is Nana Mira's grown-up grandson who had no time any more | Fast, cut-off sentences: "No time! Must dash!" Ridiculous, never scary |
| **Rushlings** | Count Hurry's little helpers: paper planners with legs. Secretly want to play | "Next! Next! Next!" |
| **Smalltock** | Count Hurry's own first Brumigo, a small clock with a heart for a face, lost since he was seven. The last legendary | Says only "tock", in many moods |

**Arc.** Eight globes. In each, Count Hurry has covered one place with Mist, and its guardian has forgotten itself. World
by world we learn that he is not evil: he hurries because he believes there is never enough time. In the eighth globe
the child gives him Smalltock back. He sits down. He stays for dinner. Hurry was the villain, not a person.

**The message for grown-ups, never said aloud:** walk slower, look, answer the question.

## 3. Words we use

| In code | On screen (en) | On screen (es) | Notes |
|---|---|---|---|
| `creature`, `species` | Brumigo | Brumigo | plural Brumigos |
| `mist` | the Mist | la Bruma | silver-blue, never purple, never black |
| `purify` | clear the Mist | despejar la Bruma | the screen never says "purify", "capture" or "catch" |
| `charm` | charm | encanto | one per element |
| soft spot | soft spot | debilidad | "chocolate is my soft spot": the weakness is what it *needs* |
| `seal` | ribbon | lazo | drawn on the glass with a finger |
| `light` | Light | Luz | fills up by walking |
| `buttons` | buttons | botones | coins, from Nana's button jar. Earned only, never sold |
| `thread` | thread | hilo | to level up and glow up |
| love, hearts | hearts | corazones | friendship |
| glow-up | Glow-Up | Gran Brillo | evolution |
| `realm` | globe | globo mágico | a world, at most 2 km around home |
| well | wishing well | pozo de los deseos | |
| pot, seed | dream pot, dream seed | maceta, semilla de sueño | opens by walking |
| `match` | Cheer-Off | Duelo de Ánimos | turn-based, nobody gets hurt |
| outing | outing | paseo | handshake, daylight, sunset, campfire |
| album | album | álbum | sticker album with one page spread per globe |
| `chime` | wind chime | campanilla | calls Brumigos while you walk |

**We write British English** (colour, neighbours, trousers, biscuit), because most texts are so and some puns need it (Covertorch, Vocabulorry, Staroplane). We leave out words that an American child does not know, unless the picture explains
them. Kept on purpose: *Cozy* and *Backyard* (names of a globe and an element), *zucchini* (Zucchinini and Zuccolosso live from it), *Ice Pop* (the festival is called so, and the British word is a brand in some countries), *stove* (both sides
of the ocean say it). The store page for the USA may have other search words ([`LISTING_EN.md`](store/LISTING_EN.md)).

**Never write** words of other games ("catch the monster"), of hurry ("last chance, 3 days left") or of guilt ("it misses you").
Tests read every text with one list that knows them all, in every language: [`words.ts`](../packages/content/src/words.ts), and
[good and bad sentences](../packages/content/test/support/sentences.ts) for each of them. Two things only people can see: no place
on the map is a "stop", and no currency is called "candy".

## 4. How to write a Brumigo

Each species needs these fields (`packages/core/src/content-types.ts`):

| Field | Rule | Good | Bad |
|---|---|---|---|
| `name` | Invented, 2-3 syllables if possible, says what it is, works in English, readable in Spanish. No `-mon`, no `-ping`, no name of an existing character | Sockrates, Dozibel, Fortling, Cocoamoo | Sockmon, Fluffy, Dragonix |
| `moment` | One sentence, at most 130 characters. The exact family moment it was born from | "Born the morning one sock of the pair decided to see the world." | "It is a sock creature." |
| `mischief` | One sentence, at most 110 characters, present tense. What it does while misted. Harmless and funny | "Hides one sock of every pair and pretends to be surprised." | "Attacks people's feet." |
| `gift` | One sentence, at most 110 characters. What it does once it remembers | "Warms your left foot, then your right foot, then asks to swap." | "Gives +10 defence." |
| `askTogether` | One question, at most 90 characters, that a 6-year-old **and** a grown-up can both answer | "What is the funniest thing you ever lost?" | "Do you like socks?" |
| `trick.name` | 1-3 words | "Sock Slide" | |

**Tone test.** Read it aloud to a child: do they smile? Read it to a tired parent: do they feel *seen*? If only one of
them reacts, rewrite it. Jokes for grown-ups are always kind and always safe for a child who asks "why is that funny?".

**Copy test.** Children do what a funny creature does. Read it again and ask: what if a child of four does this today? Nobody ties laces
together, digs deeper than a knee, leans over a toaster, rolls down the stairs, sits in a freezer or a washing machine, lets go of the
handlebar, swaps lunch at school, plays with a screw or owes anybody a hug.
[A test](../packages/content/test/never-again.test.ts) remembers them, because each of them was in the game once.

**Variety test.** In every globe: at most 2 creatures share a body plan with a neighbour on the album page; at least a
third are *objects or food or weather* that came alive, at most a third look like animals, the rest are something new.
Boring, smelly, clumsy and grumpy creatures are welcome. Not everything is cute in the same way.

**Families (evolution).** The later forms are the *same moment growing up*: a crumb becomes a cookie becomes the whole
birthday table. Never just "bigger with spikes". The first form is a baby moment, the last one is a family legend.

**Inclusion.** Families have one parent, two mums, a grandpa, a foster home, a big sister. Say "your grown-up" or "someone
you love". Homes are flats, farms, caravans. Food and holidays come from many cultures. No jokes about bodies, diets,
money or who does the housework.

**Feelings.** The eight moods are `grumpy, gloomy, shy, scared, silly, jumpy, curious, sleepy`. A mood is something the
creature *has*, not something wrong with it. After the Mist it may still be shy, and that is fine.

## 5. Elements

The twelve elements are what children already know from home. The chart is in
[`chart.ts`](../packages/core/src/chart.ts), each soft spot with a reason that makes sense at age five.

| Element | Feels like | Colours | Needs (soft spots) | Grumbles at |
|---|---|---|---|---|
| cozy | blankets, soup, socks | warm terracotta, cream | sweet, frost | splash |
| splash | baths, puddles, boats | aqua, coral | play, breeze | zap |
| bloom | gardens, seeds, bugs | leaf green, pink | splash, shine | frost |
| breeze | kites, laundry, bubbles | sky blue, white | play, bloom | pebble |
| pebble | stones, sandcastles, pots | sand, moss | splash, bloom | tune |
| frost | snow, freezer, ice lollies | ice blue, mint | cozy, shine | breeze |
| zap | batteries, toasters, robots | yellow, navy | pebble, dream | bloom |
| tune | songs, pans, humming | violet, brass | breeze, pebble | sweet |
| sweet | cakes, fruit, jam | pink, caramel | frost, tune | shine |
| dream | naps, night lights, stories | indigo, lilac | cozy, tune | play |
| shine | lamps, sunbeams, polish | gold, peach | dream, zap | cozy |
| play | toys, games, costumes | red, teal | zap, sweet | dream |

## 6. The eight globes

Each globe has 40 Brumigos: 7 families of three, 6 families of two, 5 singles, 1 guardian and 1 legendary. Album numbers
run from `(order - 1) * 40 + 1` for globes 1 to 8; 321 to 368 belong to the festivals, so globe 9 starts at 369. The four listed elements get about 10 species each. All eight moods appear about 5 times.

### 1 · Cozy Hollow (`cozy-hollow`) · cozy, dream, play, sweet
- **Place:** the inside-out living room. Hills are cushions, trees are floor lamps and standing coats, the river is a
  striped scarf. Warm evening light, fireflies.
- **Moments:** blanket forts, odd socks, five more minutes, bedtime stories, cocoa, pillow fights, the good biscuit tin that
  only holds sewing things, rainy Sundays, pancakes, the warm spot in the bed, monsters under the bed who are also scared.
- **Rule:** none. **Ribbons:** circle, wave, zigzag, drop, heart.
- **Guardian:** *Quiltimoth*, a great moth whose wings are a patchwork quilt made of every family's old T-shirts.
- **Legendary:** *Hushabye*, the very first lullaby; a small bear made of night sky with a yawn that makes stars.
- **Count Hurry's crime:** he set every alarm clock in the Hollow to five minutes ago.

### 2 · Backyard Wilds (`backyard-wilds`) · bloom, breeze, pebble, splash
- **Place:** the garden from an ant's point of view. Grass is a forest, a watering can is a waterfall, washing lines are bridges.
- **Moments:** first strawberry, skipping stones, snail races, mud kitchens, dandelion wishes, laundry in the wind, the paddling
  pool that leaks, the plant everyone forgot to water that survived anyway, garden gnomes, worms rescued after rain.
- **Rule:** `windy`: creatures drift a few steps every half hour. **Ribbons:** + triangle.
- **Guardian:** *Mossquire*, a knight in moss armour on a snail, guarding the last dandelion.
- **Legendary:** *Firstdrop*, the first raindrop after a long dry summer.
- **Crime:** he paved the paths so that nobody would stop to look.

### 3 · Puddle Harbor (`puddle-harbor`) · splash, breeze, tune, pebble
- **Place:** a harbour town in the world's largest puddle: paper-boat fleets, wellington-boot lighthouses, seagulls with opinions.
- **Moments:** jumping in puddles, sand in everything, seashells you can hear, sea shanties in the car, "are we there yet?", ice-cold
  toes, the bucket with a hole, sandcastles versus tide, rubber ducks, fishing and catching a boot.
- **Rule:** `tide`: water level changes every hour and brings different creatures. **Ribbons:** + moon.
- **Guardian:** *Bootswain*, an old whale living in a giant rain boot, captain of the harbour.
- **Legendary:** *Tidelia*, the sound inside a seashell.
- **Crime:** he gave the tide a timetable.

### 4 · Crumb Kingdom (`crumb-kingdom`) · sweet, cozy, frost, zap
- **Place:** the kitchen at 7 a.m. as a kingdom: bread-loaf castles, fridge tundra, toaster volcano, a river of maple syrup.
- **Moments:** licking the spoon, burnt toast, birthday cake at midnight, the last slice nobody dares to take, grandma's "just a little
  more", tortillas, ice lollies, secret sauces, packed lunches with a note, the drawer full of sachets, cooking disasters that became
  recipes.
- **Rule:** none; more treats from wells. **Ribbons:** + spiral.
- **Guardian:** *Loafenstein*, a kind giant of sourdough who rises whenever someone sits at the table.
- **Legendary:** *Wishember*, the birthday candle that is still lit after the wish.
- **Crime:** he invented eating while standing.

### 5 · Hullabaloo Fair (`hullabaloo-fair`) · play, zap, tune, shine
- **Place:** a travelling fair at dusk: carousel hills, popcorn clouds, a helter-skelter mountain, strings of bulbs.
- **Moments:** school plays, cardboard robots, face paint, kitchen discos, magic tricks that do not work, three-legged races, karaoke,
  dress-up boxes, board games that end in arguments, the claw machine, the first bicycle ride without stabilisers.
- **Rule:** `carnival`: one lucky hour a day with twice as many sparkling colours. **Ribbons:** + star.
- **Guardian:** *Carouselle*, a carousel horse who dreams of a day off.
- **Legendary:** *Encora*, the moment after the applause when everybody shouts "again!".
- **Crime:** he put a queue in front of everything.

### 6 · Echo Attic (`echo-attic`) · tune, zap, dream, pebble
- **Place:** the attic of the whole neighbourhood: suitcase cliffs, cassette-tape roads, a lake of photographs, dust that dances.
- **Moments:** mum's old mixtapes, dad's console, dial-up sounds, letters, baby teeth in a box, the toy that waited, home videos, the
  jumper that no longer fits, stories about how your parents met, height marks on the door frame, a phone with a cord.
- **Rule:** `echo`: the last element you helped is more common for a while. **Ribbons:** + infinity.
- **Guardian:** *Memorabelle*, an owl made of photo albums who remembers everyone's name except her own.
- **Legendary:** *Rewindle*, a home video that plays the good part again.
- **Crime:** he labelled everything "later".

### 7 · Snowdrift Lane (`snowdrift-lane`) · frost, cozy, shine, play
- **Place:** the street on a snow day. Everything is quiet and gold in the windows. Snow forts, sledge hills, a very serious snowman.
- **Moments:** school is cancelled, one mitten, snow angels, soup, hot-water bottles, fogged-up glasses, drawing on a cold window, waiting
  for the kettle, lights on a balcony, visiting relatives, sledges made from a tray, grandparents who keep the heating on.
- **Rule:** `snowfall`: creatures hide in the snow until you are close. **Ribbons:** all.
- **Guardian:** *Avalaunt*, everyone's enormous, warm, unstoppable aunt, made of snow, who brings too many presents.
- **Legendary:** *Snowsolo*, the first flake, brave enough to go first.
- **Crime:** he cleared the snow before the children woke up.

### 8 · Moonpage Library (`dreamlight-library`) · dream, shine, tune, breeze
- **Place:** a library with no roof under the stars: book canyons, bookmark bridges, a moon you can turn like a page, and at the end the
  **Tick-Tock Tower**.
- **Moments:** one more chapter, reading under the covers, imaginary friends, wishes, made-up languages, "tell me about when I was
  little", shadow puppets, the question "why?", the first word you could read, thinking about space in the bath, promises.
- **Rule:** `moonlight`: rarer creatures after sunset (evening light in the game, never a reason to go out at night). **Ribbons:** all.
- **Guardian:** *Chronocle*, the great clock of the tower, made of every hour that somebody wished would last.
- **Legendary:** *Smalltock*, Count Hurry's first Brumigo.
- **Finale:** the last Cheer-Off is against Count Hurry himself with three Rushlings. He loses, sits down, and hears a small "tock".

## 7. Twelve festivals

Four Brumigos each (one family of two, one single, one legendary), album numbers 321-368. They come back every year. A
free *Memory Lantern* lets you meet the ones you missed. Themes are about sky and feelings, so they work in both
hemispheres and in every culture.

| # | Id | Dates | Festival | Heart of it | No. |
|---|---|---|---|---|---|
| 1 | `home-lights` | 15 Dec - 7 Jan | Festival of Home Lights | Candles, balconies, three star travellers, whoever arrives late | 321-324 |
| 2 | `lantern-friends` | 1 - 21 Feb | Lantern Friends | Paper lanterns, friendship notes, making up after a quarrel | 325-328 |
| 3 | `color-day` | 14 - 28 Mar | The Day of Every Colour | Day equals night, powder paint, painted hands | 329-332 |
| 4 | `seed-and-spark` | 10 - 30 Apr | Seed and Spark | Planting, saving, mending broken things | 333-336 |
| 5 | `together-days` | 8 - 22 May | Together Days | Grandparents, big hugs, photo where someone blinks | 337-340 |
| 6 | `long-light` | 14 - 30 Jun | Long Light | The longest and the shortest day, bonfires, late games in the street | 341-344 |
| 7 | `moon-journey` | 10 - 27 Jul | The Moon's Journey | Cardboard rockets, courage, looking up | 345-348 |
| 8 | `ice-pop-parade` | 1 - 18 Aug | Ice Pop Parade | Heat, water fights, melted things that still taste good | 349-352 |
| 9 | `first-day-brave` | 25 Aug - 8 Sep | First-Day Brave | New shoes, new school, holding hands until the gate | 353-356 |
| 10 | `harvest-thanks` | 12 - 28 Sep | Harvest of Thanks | Round moon, full tables, thank-you notes | 357-360 |
| 11 | `kind-masks` | 20 Oct - 3 Nov | Night of Kind Masks | Costumes, remembering those who are gone, marigolds, soup | 361-364 |
| 12 | `kindness-week` | 10 - 24 Nov | Kindness Week | Secret favours, holding the door, sharing the umbrella | 365-368 |

## 8. Story beats

`StoryBeat` lines are at most 140 characters, at most 6 lines per scene. Children skip long text: every scene must also
work if only the pictures and the first line are understood. Wick speaks most. Count Hurry appears in 3 to 4 stages per
globe and always leaves in a hurry, usually forgetting something.

## 9. Originality checklist (every creature, every pull request)

1. Designed from a **written brief** (moment + element + household object, plant or weather), never from a reference picture.
2. The silhouette cannot be named as somebody else's character by a reviewer who knows Pokémon, Teenieping, Sanrio and Pixar.
3. Name searched on the web: no existing character, toy or brand in classes 9, 28 or 41.
4. No wand, transformation, spoken spell, tarot-shaped card, ball, or trading-card frame.
5. `npm run content:check` passes. It also refuses the words that we never write (section 3), and what people would hear in the middle of a name.

Background and evidence: [`research/01-references-and-ip.md`](research/01-references-and-ip.md).
