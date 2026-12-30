/**
 * Every tunable number of the game in one place.
 * Changing a number here is a safe, small task: run `npm run simulate` and `npm test` afterwards.
 */
import type { AgeBand, Rarity, Ring } from './ids.ts';

const perRarity = <T>(common: T, uncommon: T, rare: T, epic: T, legendary: T): Record<Rarity, T> => ({
  common,
  uncommon,
  rare,
  epic,
  legendary,
});

export const BALANCE = {
  reach: {
    /** You can touch creatures and wells inside this circle. */
    interactM: 45,
    /** You see them on the map inside this circle. */
    sightM: 190,
    minGlobeM: 200,
    defaultGlobeM: 800,
    /** Hard product rule: a world is never larger than this. */
    maxGlobeM: 2000,
    /** Ring borders as a share of the globe radius. */
    ringEdges: [0.35, 0.7] as const,
  },

  movement: {
    /** Fixes worse than this are ignored. */
    maxAccuracyM: 35,
    /** Smallest believable step between two fixes. */
    minStepM: 4,
    /** Above this speed (km/h, averaged) creatures hide: "you are hurrying!". */
    hurryKmh: 13,
    calmKmh: 9,
    hurryWindowS: 20,
    /** Longest gap between two fixes that still counts as walking. */
    maxGapS: 45,
    /** Step length by age band, metres. */
    strideM: { little: 0.42, kid: 0.55, tween: 0.64, adult: 0.74 } satisfies Record<AgeBand, number>,
    strollSpeedMs: 2.2,
    /** Stand still to play: encounters open only below this speed. A small child at a stroll makes 2.5 km/h. */
    playBelowKmh: 1.5,
    /** A family with a child on foot. Only for telling distances. */
    familyPaceMPerMin: 50,
  },

  light: {
    start: 12,
    cap: 20,
    /** Extra room in the lantern every 5 keeper levels. */
    capPer5Levels: 2,
    passCapBonus: 10,
    metersPerLight: 100,
    /** For two people who set out together. Nothing is given for a new day: Light comes from walking and from each other. */
    handshake: 6,
    cost: perRarity(1, 1, 2, 2, 3),
  },

  spawn: {
    spacingM: 70,
    windowMin: 30,
    activeShare: 0.42,
    /** Relative weight of each rarity per ring. */
    weights: {
      0: perRarity(72, 22, 5.5, 0.5, 0),
      1: perRarity(55, 30, 12.5, 2.5, 0),
      2: perRarity(40, 32, 20, 8, 0),
    } satisfies Record<Ring, Record<Rarity, number>>,
    /** Extra weight of a globe's legend per ring once its guardian is free. */
    legendAfterClear: { 0: 0, 1: 0.3, 2: 1 } satisfies Record<Ring, number>,
    /** Weight of a creature outside its home time of day. */
    offHoursFactor: 0.2,
    /** Globe rules. */
    echoFactor: 2,
    tideFactor: 2,
    moonlightFactor: 1.7,
    carnivalPrismatic: 2,
    /** Weight of a creature outside its home ring. */
    awayFactor: 0.25,
    /** Second and third forms are rarer in the wild. */
    stageFactor: { 1: 1, 2: 0.12, 3: 0.02 },
    regionCellM: 5000,
    regionStars: 3,
    regionStarFactor: 4,
    prismaticChance: 1 / 60,
    sizeChance: { tiny: 0.12, big: 0.12 },
    /** Metres until the first walk-by of a new player: the first friend is just around the corner. */
    firstWalkByM: 60,
    walkByEveryM: 150,
    walkByMinutes: 12,
    /** The first visitor that a chime calls does not have far to go. */
    chimeFirstM: 40,
    /** Personal creatures around the player. The gifts of a stage do not count. */
    maxPersonal: 6,
    /** So many of these places can be taken by creatures that wait. The rest stays free for new faces. */
    maxWaiting: 4,
    trailM: 150,
    /** Nobody gets here by playing: 150 m of walking bring every trail to its end. */
    maxTrails: 12,
    /** Trails, stage gifts and called visitors stay this long. In plain words: resting costs nothing. */
    waitDays: 3650,
    /** Way to the legend of a free globe, a gift of a finished family quest. */
    legendTrailM: 800,
  },

  well: {
    spacingM: 260,
    activeShare: 0.7,
    cooldownMin: 360,
    firstWalkWellM: 220,
    walkWellEveryM: 450,
    walkWellMinutes: 20,
    treats: 2,
    buttons: [8, 16] as const,
    seedChance: 0.12,
    seedWeights: perRarity(6, 3, 1, 1, 0),
    extraChance: 0.1,
  },

  purify: {
    mist: perRarity(100, 130, 170, 220, 300),
    rounds: perRarity(4, 4, 3, 3, 4),
    charmPower: 40,
    soft: 2,
    prickly: 0.5,
    perKeeperLevel: 0.6,
    perMasteryLevel: 4,
    gamePower: 50,
    minGameScore: 0.2,
    treatPower: 15,
    favouriteTreatPower: 45,
    /** A buddy whose element is a soft spot helps this much each round. */
    buddyPower: 10,
    /** Naming the feeling right on the first try clears this much. */
    feelingPower: 20,
    /** Feelings to choose from. */
    feelingChoices: 3,
    /** Smaller Mist for the youngest helper mode, more charms for explorers. */
    helper: {
      little: { mist: 0.7, charms: 3, tolerance: 1.5 },
      classic: { mist: 1, charms: 3, tolerance: 1 },
      explorer: { mist: 1.1, charms: 5, tolerance: 0.8 },
    },
    /** How well the ribbon follows the line only changes the sparkle, never the reward. */
    grades: { great: 0.65, perfect: 0.88 },
    /** Half the width of the line that a finger may use, in a 1 x 1 box. */
    ribbonWidth: 0.085,
    /**
     * Share of the line that must be covered, and how close the finger must stay. Below it the ribbon is simply drawn
     * again. The shaky line of a small child stays above 0.7, another shape below 0.65.
     */
    ribbonCover: 0.8,
    ribbonClose: 0.65,
    /** Going round twice is fine, filling the whole glass with paint is not a ribbon. */
    ribbonInk: 2.5,
    /** A finger that moves less than this rests. Slow drawing counts the same as quick drawing. */
    ribbonStep: 0.02,
    /** A freed guardian has already remembered half of itself during the Cheer-Off. */
    guardianMist: 0.5,
    /** Who leaves an encounter early never finds it completely clear. */
    leaveMist: 0.05,
  },

  mastery: { pointsPerSoft: 2, pointsPerUse: 1, thresholds: [10, 30, 70, 140, 260] },

  creature: {
    maxLevel: 30,
    statPerLevel: 0.055,
    /**
     * A straight line, so that a team of three stays close to the guests of the Cheer-Offs in all eight globes. With a
     * curve the first globes were far too easy and the last levels out of reach. One outing pays for about one level.
     */
    levelThread: (level: number): number => 20 + 30 * (level - 1),
    /** The main thing that a normal week is spent on. About a fifth of the income is left for wishes. */
    levelButtons: (level: number): number => 30 + 42 * (level - 1),
    /**
     * Love points needed for each full heart. A first friend that is fed and taken along has the second one in the
     * second outing, and with it the first Glow-Up.
     */
    hearts: [60, 300, 520, 780, 1100],
    lovePer100mBuddy: 6,
    loveFeed: 12,
    loveFavourite: 25,
    feedPerDay: 3,
    loveTalk: 20,
    loveMatch: 10,
    releaseThread: perRarity(12, 20, 40, 80, 150),
    releasePerLevel: 4,
    teamSize: 3,
    /** Keeper level 1 allows level 7, every further one two more. */
    levelLimitBase: 5,
    levelLimitPerKeeper: 2,
    /** Level when it joins: 1 + 2 per ring + 1 per 3 keeper levels. */
    joinPerRing: 2,
    joinPerKeeperLevels: 3,
    /** Friendship it brings along, for every soft spot and for the right feeling. */
    joinLove: 10,
    starter: { level: 3, love: 60 },
    hatched: { level: 3, love: 40, prismaticFactor: 1.5 },
  },

  xp: {
    purify: perRarity(60, 100, 180, 320, 600),
    newPage: 150,
    duet: 30,
    feeling: 10,
    softSpot: 15,
    per100m: 12,
    stage: 200,
    guardian: 1000,
    glowUp: 250,
    hatch: 200,
    talk: 40,
    well: 20,
    forLevel: (level: number): number => Math.round(120 * level ** 1.45),
    maxLevel: 40,
  },

  reward: {
    purifyButtons: perRarity(12, 18, 30, 55, 120),
    purifyThread: perRarity(18, 25, 40, 70, 150),
    newPageButtons: 25,
    walkGoalButtons: [30, 50, 90],
    talkButtons: 10,
    talksPerDay: 5,
    campfireButtons: 40,
    campfireTogetherButtons: 25,
    levelButtons: 60,
    /** For every third quest of one's own. */
    buttonCard: { buttons: 40, thread: 40 },
    /** For three stars, when the stage names nothing better. */
    stageBonusThread: 60,
    /** Thank-you for helping with somebody else's Cheer-Off. */
    helpedButtons: 30,
    /** Instead of a dream pot when the garden is full. */
    potOverflowButtons: 100,
  },

  start: { buttons: 50, thread: 40 },

  quests: {
    /** Walking goals fit the legs. The family quest is the same for everybody. */
    walkFactor: { little: 0.5, kid: 0.8, tween: 1, adult: 1.2 } satisfies Record<AgeBand, number>,
    walkStepM: 50,
    /** Quests of one's own that fill a button card. */
    stitchesPerCard: 3,
    /** Brumigos of a normal outing. A quest is only offered when one outing is likely to be enough. */
    metPerOuting: 6,
    /** Matching Brumigos expected in one outing for each one that is asked for. */
    fairOdds: 0.9,
    /** Part of the goal of a family quest after which a phone hears again what the others did: at most twenty times. */
    familyStep: 0.05,
  },

  garden: { startPots: 1, maxPots: 4, meters: { common: 800, uncommon: 1500, rare: 2500, epic: 4000 } },

  /** Walking goals in metres per age band. Three of them are one round, wherever the days begin and end. */
  walkGoals: {
    little: [300, 700, 1200],
    kid: [600, 1300, 2200],
    tween: [800, 1800, 3000],
    adult: [1000, 2200, 4000],
  } satisfies Record<AgeBand, [number, number, number]>,

  limits: {
    /** New faces a day without walking. Cloud Rides count too: money buys a choice, not one more. */
    strollPurifyPerDay: 6,
    strollMetersPerDay: 600,
    /** With the gentle setting the joystick counts fully up to this distance. */
    gentleMetersPerDay: 3000,
    /** Without it, joystick metres count half for light and not at all for goals, pots and stages. */
    strollLightShare: 0.5,
    togetherPerDay: 5,
    tradesPerDay: 5,
    /** Own offers that still wait for somebody. */
    tradesOpen: 5,
    /** So long an offer lies on the table, and once more so long a question for the grown-ups about it. */
    tradeDays: 7,
    /** How often a player may lay somebody before the same person within a day. Whoever shows another one needs a new table. */
    tradeAsksPerDay: 20,
    /** One of them to the same person. */
    giftsPerDay: 5,
    /** Friends of one player. Requests to which this player has said yes count as well. */
    friendsMax: 60,
    /** Own requests that still wait for somebody. A child asks people it knows, not everybody. */
    friendRequestsOpen: 5,
    /** How often a player may ask the same person in a week. A no stays a no for a while. */
    friendAsksPerWeek: 3,
    /** Fastest movement that counts, metres per second. */
    maxSpeedMs: 4.2,
    campfiresPerDay: 3,
    /** Rainy-day shortcuts (Cloud Rides and Lantern Keys together) that can be used in one day. */
    shortcutsPerDay: 2,
    /** Visitors to choose from when a Cloud Ride is used. They are shown before. */
    rideGuests: 3,
    /** An outing without a sign of life ends by itself, campfire included. */
    forgottenOutingHours: 3,
    /** After this long only the day of a meeting is kept, not the hour at which a child was playing. */
    exactTimesDays: 90,
    globeMovesPerDay: 3,
    questSwapsPerDay: 3,
    /** Days whose seeds a player has at the same time: yesterday, today, and nine days ahead for a holiday without network. */
    seedDays: 11,
    /** Long walks are counted in steps of this size, so that a phone in a pocket gets the same as one in the hand. */
    walkStepM: 50,
    /** Largest single number in a list of rewards. */
    grantMax: 100_000,
    flags: 2000,
    /** Smallest outing that earns the campfire thank-you. */
    campfireMinMeters: 150,
    /** Largest distance the rules accept per day. */
    metersPerDay: 25000,
    defaultDailyMinutes: 60,
    defaultOutingMinutes: 25,
    outingExtendMinutes: 15,
    duskWarningMinutes: 5,
    /** The real sun, not the light of the walk: "soon it gets dark" is said so long before it goes down. Said, never enforced. */
    duskMinutes: 20,
    /** A walk is not over when the lantern sleeps: people still have to walk home. */
    wayHomeMinutes: 15,
    /** Below this share, and not charging, the rest of the battery is for calling. It counts as rested again from the second number on. */
    batterySleepy: 0.15,
    batteryRested: 0.2,
    quietFrom: 20 * 60,
    quietTo: 7 * 60,
    /** Default family cap once a grown-up turns purchases on, and the hard ceiling for everyone. */
    monthlyCapCents: 1000,
    monthlyCeilingCents: 3000,
    /** Numbers for our own team are about so many families at least: with fewer they tell about somebody whom we know, not about the game. */
    smallGroup: 5,
  },

  /** What the server believes when a phone sends its commands. Honest players never notice these numbers. */
  trust: {
    /** Commands in one sync request. */
    batch: 500,
    /** A phone's clock may run ahead of the server by this much. */
    futureMs: 2 * 60_000,
    /** So long, and a day more, the server remembers which commands have arrived. Older ones count when they cannot have been played before. */
    maxAgeMs: 7 * 24 * 60 * 60_000,
    /**
     * Claimed walking or playing time may be this much longer than the time that really passed. As long as futureMs,
     * so that a phone that corrects its clock loses nothing.
     */
    toleranceMs: 2 * 60_000,
    /** Longest walk that arrives as one command, because the phone was in a pocket. */
    pocketMs: 90 * 60_000,
    /** Nobody meets creatures faster than one per encounterMs, averaged over encounterBurst encounters. */
    encounterMs: 6_000,
    encounterBurst: 8,
    /** Actions of all Cheer-Offs in one sync request. */
    matchActions: 3_000,
    commandsPerDay: 8_000,
    purifiedPerDay: 200,
    wellsPerDay: 120,
    /** Nobody plays so long on one day, not even on a holiday with rain. A sign for a person who looks, never a limit. */
    longDayMs: 20 * 60 * 60_000,
    /** The nightly look goes back so many days, because a phone without a network brings a day later. */
    longDayLooksBack: 8,
    /** From so many families with an open log-in on one phone on. Grandma has two or three. */
    familiesPerPhone: 4,
  },

  /** Most that a guest can bring into an account. Far above honest play; everything else is cut off. */
  guestLimits: {
    level: 40,
    buttons: 100_000,
    thread: 100_000,
    creatures: 10_000,
    itemEach: 200,
    /** Cloud Rides are sold for money and a Lantern Key saves a walk, so a guest only brings as many as can be free. */
    shortcutsEach: 5,
    seeds: 40,
    outings: 2_000,
  },

  /**
   * Bounds for what the admin console changes in the running game: a slip of the finger must not break the economy.
   * `min` and `max` hold for the multipliers, `calm` is the part of them that was played through with the simulator,
   * `bonus` holds for festivals.
   */
  live: { min: 0.25, max: 4, calm: [0.5, 2], bonus: { min: 0.5, max: 3 } },

  /**
   * The most that one person of the support team gives to a player alone: items together, and buttons, thread, Light and
   * experience each for itself. What came within so many hours counts as one gift, whoever of the team it was.
   */
  support: { items: 10, amount: 500, hours: 24 },

  match: {
    /** Courage = heart x level factor x this. */
    courage: 1.6,
    /** Share of the glow that one cheer moves. */
    cheer: 0.42,
    special: 2.3,
    sparkleForSpecial: 3,
    /** Best tap adds this share. */
    timingBonus: 0.5,
    soft: 2,
    prickly: 0.5,
    /** Best share of a gust that a perfect hug takes away. */
    guardBest: 0.65,
    /** A child with a little rhythm wins eight times out of ten against equals. */
    foePower: 0.76,
    /**
     * Toughness of a guest counts fully for its courage and with this exponent for its gusts. Four of five guardians
     * are won at the first try, all other Cheer-Offs nearly always.
     */
    toughGlow: 0.5,
    /**
     * Every try leaves the others a little more moved, so that nobody is stuck at a Cheer-Off for ever. It never touches
     * a first try. With 0.1 one four-year-old in forty needed six tries at the last guardian, with 0.15 nobody needs five.
     */
    easierPerTry: 0.15,
    easiest: 0.5,
    whirlEvery: 3,
    whirlPower: 1.6,
    snackHeal: 0.4,
    snacks: 2,
    /** The livelier one starts with this much sparkle. */
    firstSparkle: 1,
    heartsBonus: 0.03,
    /** Every extra family member makes the foes this much more patient. */
    laneToughness: 0.8,
    /** Players at one table. */
    maxLanes: 4,
    maxTurns: 200,
    /** Moves that the rules accept as one Cheer-Off. */
    maxActions: 600,
    /**
     * The ring that asks for a tap, in milliseconds: how long it takes to close, also in calm mode. A tap has full
     * marks within fullMs around the right moment, on both sides, and no marks from zeroMs on. The youngest get more
     * room, see purify.helper. Screens and fingers are always a little late: lateMs is taken off first.
     */
    ring: { closeMs: 1500, calmCloseMs: 2200, lateMs: 40, fullMs: 45, zeroMs: 450 },
    /**
     * What big buttons and screen readers get instead of a tap: a little better than the 0.5 of an average child.
     * Nobody has to have quick fingers.
     */
    steadyTiming: 0.7,
    /**
     * Wick's advice: how much each guest with a soft spot for a friend counts for it, and each grumble against it. More
     * than 0.2 is bad advice, because a small friend is tired before its soft spots help: with 0.35 Wick sent sweet
     * friends of level 13 against guests of level 27, and one child tried 22 times.
     */
    advice: { soft: 0.2, prickly: 0.15 },
  },
} as const;

/** Age bands that count as children for safety rules. */
export const KID_BANDS: readonly AgeBand[] = ['little', 'kid', 'tween'];
