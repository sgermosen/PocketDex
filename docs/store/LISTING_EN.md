# Store listing · English

Every box is ready to paste. Limits, sources and words that are never used: [README](README.md). After each change: `npx tsx docs/store/check.ts`.

**Languages:** App Store _English (U.S.)_ as the main language. Google Play _English (United States)_ as the default language.

## Name

App Store: name, 30 characters.

```text apple.name
Mirabrilla: Family Walks
```

App Store: subtitle, 30 characters. Second choice: _Walks that make you both laugh_.

```text apple.subtitle
AR adventure, hand in hand
```

Google Play: title, 30 characters.

```text google.title
Mirabrilla: Family Walks
```

## Short texts

Google Play: short description, 80 characters.

```text google.short
Walk together, meet funny little creatures, laugh, and be home for dinner.
```

App Store: promotional text, 170 characters. The only text that can change without a review: use it for festivals.

```text apple.promotional
Behind the washing machine, after eleven weeks alone with its thoughts: Sockrates. Put on your shoes and meet the neighbours. This game also tells you when to go home.
```

App Store: keywords, 100 bytes. Words of the name and the subtitle are found anyway.

```text apple.keywords
outdoor,creatures,collect,explore,steps,nature,park,pet,grandma,dad,mom,together,cute,story,feelings
```

## Description

Both stores, 4000 characters. Plain text. The first three lines are what most people read.

```text both.description
Snoozle was born on a Monday at 7:02, between the first alarm and "five more minutes". It is probably pressing somebody's snooze button in your street right now. Shall we go and look?

Mirabrilla is a walking game for one big hand, one small hand and one phone. Your own streets become a magic globe, full of little creatures called Brumigos. Each one was born from a tiny moment of family life: a lost sock, a crooked photo, a biscuit tin that never has biscuits in it.

The Mist has made them forget where they come from. You notice how they feel, give them what they need, tie a ribbon of light around them, and... look, it shines!

HOW A WALK GOES
• Two thumbs on the screen, one big, one small. That wakes the lantern.
• You walk. Slowly is fine. Eyes on the street, not on the phone.
• Somebody giggles in the Mist. You stand still and ask each other: how does it feel? What does it need? (Hot cocoa needs a marshmallow. Obviously.)
• You draw the ribbon together: two fingers, one light.
• After about 25 minutes the sun in the game goes down, the campfire burns, and the biggest button says: Home.

WHAT YOU WILL FIND
• More than 360 Brumigos: Sockrates, who asks "But what IS a left foot?" until everybody is late, or the lamp that everyone finds ugly and nobody is allowed to throw away
• Eight magic globes over the same streets: a living room turned inside out, a harbour in a puddle, a kitchen kingdom at 7 a.m.
• Twelve festivals. All of them come back every year
• A garden for your new friends, and dream seeds that open while you walk
• Cheer-Offs: friendly contests in which nobody gets hurt and the tired team simply sits down
• Augmented reality on phones that support it. Without it, nothing is missing

RAIN, FEVER, TIRED LEGS
Stroll from the sofa. For everybody who cannot walk far there is a gentle setting that makes this count.

WHAT GROWN-UPS ASK US
• Ads? None. No tracking companies either.
• Strangers? No chat, no public profiles, no map with other players. Friends need the yes of a grown-up in both families.
• Our position? It stays on your phone. The map is loaded as one large region, so we never know which street is yours.
• Screen time? You set the minutes and the quiet hours. No streaks, no countdowns, and a pause costs nothing.
• Money? The whole adventure can be played without paying. Optional extras are switched off until a grown-up turns them on, have a monthly limit, are never random and never make a Brumigo stronger.
• Who checks all this? Everybody can. The source code is public.

You can start right away without an account. A family account keeps your album safe and brings several phones together.

Please never play while driving, riding or crossing a street. Look up at every corner. The Brumigos will wait. They are good at it.
```

## What is new

Google Play: notes of the first release, 500 characters. The App Store has no such field for a first version.

```text google.release
Hello! This is the very first Mirabrilla. Eight globes are waiting, the lantern is lit, and Wick is only a little bit nervous.

If something wobbles, write to us. The address is on this page. Tell us also what made you laugh: we collect that.
```

Pattern for a small update, both stores. Only write what is true for this version.

```text both.update.small
Small things with good manners: the map appears sooner, the campfire is calmer on older phones, and Wick no longer trips over long names.

Thank you for writing to us. Every Brumigo is still exactly where you left it.
```

Pattern for a festival, both stores.

```text both.update.festival
Together Days have begun: four new Brumigos for big hugs and blurry photos. Snapshut blinks in every picture. Allofuss hangs crooked. Grandear shows you the ceiling. Hugloo asks first.

No time this year? They come back every year.
```

## Things for sale

Both stores: `product id | name (30) | description (45)`. Prices and types: [README](README.md#5-products).

```text both.products
family_outfit_dragon | Dragon Onesie | With a tail that knocks over cups.
family_outfit_bee | Bumblebee Suit | Technically it should not be able to fly.
family_lantern_toast | Toaster Lantern | Glows. Then: ding!
family_pack_cloud | Cloud Backpack | Weighs less than nothing.
keeper_pass_30 | Keeper Pass, 30 days | Ten more Light, golden pages. Never renews.
cloud_rides_5 | Rainy-Day Pack | 5 Cloud Rides and 2 Lantern Keys
supporter_pack | Friend of the Project | A hat, a ribbon and a globe, with our thanks.
```

## In-app event

App Store: name (30), short text (50), long text (120). Badge _Special Event_. Other festivals follow the same pattern.

```text apple.event
Together Days
Four new friends for big hugs and blurry photos
Meet Snapshut, Allofuss, Grandear and Hugloo on your walks. No time this year? They come back every year.
```

## Lines on the pictures

One line per picture, in the order of [PICTURES.md](PICTURES.md). At most 45 characters.

```text both.captions
Born from one lost sock
Your own streets, inside a magic globe
The biggest button says Home
How does it feel? Ask each other.
One ribbon, two fingers: one big, one small
In your real kitchen, if you like
Twelve festivals. They all come back.
You set the minutes, not the game
```

## Lines in the video

One line per scene of the [storyboard](PICTURES.md#3-video-25-seconds). At most 30 characters.

```text both.overlays
Who is in there?
It lives on your street.
Notice how it feels.
Give it what it needs.
Tie the ribbon together.
Look... it shines!
Some follow you home.
Good night, phone.
```
