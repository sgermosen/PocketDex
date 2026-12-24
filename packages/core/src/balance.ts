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
    /** Stand still to play: encounters open only below this speed. */
    playBelowKmh: 3,
  },

  light: {
    start: 12,
    cap: 20,
    /** Extra room in the lantern every 5 keeper levels. */
    capPer5Levels: 2,
    passCapBonus: 10,
    metersPerLight: 100,
    /** A new day never starts with less than this. Not a reward for coming back: it does not add up. */
    sunrise: 6,
    handshake: 4,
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
    walkByEveryM: 150,
    walkByMinutes: 12,
    maxPersonal: 6,
    trailM: 150,
    trailHours: 24,
    meetDays: 30,
  },

  well: {
    spacingM: 260,
    activeShare: 0.7,
    cooldownMin: 360,
    walkWellEveryM: 450,
    walkWellMinutes: 20,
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
    /** Share of the line that must be covered. Below it the ribbon is simply drawn again. */
    ribbonCover: 0.8,
  },

  mastery: { pointsPerSoft: 2, pointsPerUse: 1, thresholds: [10, 30, 70, 140, 260] },

  creature: {
    maxLevel: 30,
    statPerLevel: 0.055,
    levelThread: (level: number): number => Math.round(20 * 1.14 ** (level - 1)),
    levelButtons: (level: number): number => Math.round(15 * 1.12 ** (level - 1)),
    /** Love points needed for each full heart. */
    hearts: [60, 160, 320, 560, 900],
    lovePer100mBuddy: 6,
    loveFeed: 12,
    loveFavourite: 25,
    feedPerDay: 3,
    loveTalk: 20,
    loveMatch: 10,
    releaseThread: perRarity(12, 20, 40, 80, 150),
    teamSize: 3,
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
  },

  garden: { startPots: 1, maxPots: 4, meters: { common: 800, uncommon: 1500, rare: 2500, epic: 4000 } },

  /** Daily walking goals in metres per age band: easy, good, great. */
  walkGoals: {
    little: [300, 700, 1200],
    kid: [600, 1300, 2200],
    tween: [800, 1800, 3000],
    adult: [1000, 2200, 4000],
  } satisfies Record<AgeBand, [number, number, number]>,

  limits: {
    strollPurifyPerDay: 6,
    strollMetersPerDay: 600,
    /** With the gentle setting the joystick counts fully up to this distance. */
    gentleMetersPerDay: 3000,
    /** Without it, joystick metres count half for light and not at all for goals, pots and stages. */
    strollLightShare: 0.5,
    togetherPerDay: 5,
    tradesPerDay: 5,
    giftsPerDay: 5,
    /** Fastest movement that counts, metres per second. */
    maxSpeedMs: 4.2,
    campfiresPerDay: 3,
    /** Smallest outing that earns the campfire thank-you. */
    campfireMinMeters: 150,
    /** Largest distance the server accepts per day. */
    metersPerDay: 25000,
    defaultDailyMinutes: 60,
    defaultOutingMinutes: 25,
    outingExtendMinutes: 15,
    duskWarningMinutes: 5,
    quietFrom: 20 * 60,
    quietTo: 7 * 60,
    /** Default family cap once a grown-up turns purchases on, and the hard ceiling for everyone. */
    monthlyCapCents: 1000,
    monthlyCeilingCents: 3000,
  },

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
    foePower: 0.72,
    whirlEvery: 3,
    whirlPower: 1.6,
    snackHeal: 0.4,
    snacks: 2,
    heartsBonus: 0.03,
    /** Every extra family member makes the foes this much more patient. */
    laneToughness: 0.8,
    maxTurns: 200,
  },
} as const;

/** Age bands that count as children for safety rules. */
export const KID_BANDS: readonly AgeBand[] = ['little', 'kid', 'tween'];
