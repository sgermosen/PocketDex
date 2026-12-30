/**
 * docs/ENGAGEMENT.md as tests. They fail when somebody adds luck to encounters, sells something random, counts
 * days in a row or starts a countdown. Do not repair this file to get green: talk about the charter first.
 */
import { describe, expect, it } from 'vitest';
import type { Command, GameContent, PlayerState } from '../src/index.ts';
import { AGE_BANDS, addCreature, BALANCE, DAY, execute, HOUR, lightCap, rideGuests, statsOf } from '../src/index.ts';
import { cheerOff, only, Play } from './support/play.ts';
import { toy, toyWith } from './support/toy-content.ts';

const sources = import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true });
const files = Object.keys(sources).map((path) => path.replace('../src/', ''));
/** Code without comments: comments may say what we do not do. */
const code = (file: string): string =>
  sources[`../src/${file}`]!.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const uses = (pattern: RegExp, list = files.filter((f) => f !== 'nicknames.ts')): string[] =>
  list.flatMap((f) => [...code(f).matchAll(pattern)].map((m) => `${f}: ${m[0].trim()}`));

/** Every name of a field in a value, however deep. Ids of things are not names of fields. */
function fieldsOf(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const x of value) fieldsOf(x, found);
  else if (typeof value === 'object' && value !== null) {
    for (const [k, v] of Object.entries(value)) {
      found.add(k);
      fieldsOf(v, found);
    }
  }
  return found;
}

/** Somebody in the middle of everything, so that hardly a field of the state is empty. before = what happens before the walk. */
function rich(before?: (p: Play) => void): Play {
  const p = new Play({ now: '2026-12-24T10:00:00Z' }).has('chime').has('blanket').has('seed-small');
  before?.(p);
  // with a full lantern nobody would see how much Light the way brings
  p.set((s) => void (s.light.current = 0)).outside(true);
  p.run({ type: 'item.use', item: 'chime' });
  p.run({ type: 'item.use', item: 'blanket' });
  p.run({ type: 'pot.plant', pot: 1, item: 'seed-small' });
  p.run({ type: 'sys.grant', grants: [{ type: 'seed', speciesId: 'comet', meters: 900 }], reason: 'gift' });
  p.walk(900);
  p.help('play');
  p.meet('comet');
  p.run({ type: 'purify.leave' });
  p.meet('kite');
  return p;
}

it('reads the real rules', () => {
  expect(files.length).toBeGreaterThan(35);
  expect(code('rules/encounters.ts')).toContain('purifySeal');
});

describe('E1 and E2: no luck where it matters, and money never buys strength', () => {
  it('there is no such thing as a catch rate', () => {
    expect(
      uses(/\b\w*(catch|capture|flee|escape|miss|fail|success|crit)\w*(rate|chance|odds|probability)\w*\b/gi),
    ).toEqual([]);
    expect(uses(/\b\w*(luck|jackpot|gacha|lootbox|loot|mysteryBox|pity)\w*\b/gi)).toEqual([]);
  });

  it('an encounter draws lots only for the charms and faces on the table', () => {
    const labels = [...code('rules/encounters.ts').matchAll(/\brng\(([^),]*)/g)].map((m) => m[1]);
    expect(labels.sort()).toEqual(["'charms'", "'feelings'"]);
    expect(uses(/\.(chance|weighted|int|range|next)\(/g, ['rules/encounters.ts'])).toEqual([]);
    expect(uses(/Math\.random|Date\.now|new Date\(\)/g)).toEqual([]);
  });

  it('the same choices give the same result, whoever plays and whatever the dice say', () => {
    const outcome = (id: string, luck: number): unknown => {
      const p = new Play({ id });
      p.outside();
      p.run({ type: 'creature.buddy', uid: null });
      // the dice of a meeting belong to whom one meets, so every number is another throw
      p.set((s) => void (s.rng = s.nextUid = luck));
      p.meet('kite');
      const { mood } = toy.speciesById.get('kite')!;
      p.run({ type: 'purify.feeling', guess: mood });
      const steps: number[] = [];
      while (p.state.encounter!.phase === 'soothe') {
        p.run({ type: 'purify.round', charm: p.charm('soft')!, score: 0.6 });
        steps.push(p.state.encounter!.mist);
      }
      const events = p.run({ type: 'purify.seal', quality: 0.1 });
      return {
        steps,
        purified: only(events, 'purified').length,
        wallet: only(events, 'wallet'),
        xp: only(events, 'xp'),
      };
    };
    const first = outcome('a', 100);
    for (let i = 0; i < 25; i++) expect(outcome(`somebody-${i}`, i * 77 + 103)).toEqual(first);
  });

  it('an encounter always ends well: helped, or waiting on a trail', () => {
    const p = new Play();
    p.outside();
    p.set((s) => void (s.light.current = 10));
    p.meet('meadow-legend');
    p.run({ type: 'purify.feeling', guess: p.state.encounter!.feelings[0]! });
    while (p.state.encounter) {
      p.set((s) => void (s.encounter!.mist = s.encounter!.mistMax));
      p.run({ type: 'purify.round', charm: p.state.encounter.charms[0]!, score: 0 });
    }
    expect(p.state.trails.map((t) => t.speciesId)).toEqual(['meadow-legend']);
  });

  it('whoever comes with a Cloud Ride is known before', () => {
    const p = new Play().has('ride', 2).outside();
    const promised = rideGuests(toy, p.state, p, 2);
    p.run({ type: 'item.use', item: 'ride', guest: promised[2]! });
    expect(p.state.personal.map((x) => x.speciesId)).toEqual([promised[2]]);
    const body = code('rules/items.ts');
    const ride = body.slice(body.indexOf('function ride('), body.indexOf('function memory('));
    expect(ride).toContain('rideGuests(');
    expect(ride).not.toMatch(/rng|hash|roll/);
  });

  it('what can be bought is a look, room for Light, or less rain', () => {
    // the pass and the supporter's things must not change a single number of a friend or a Cheer-Off
    const strength = (s: PlayerState, c: GameContent): unknown =>
      Object.values(s.creatures).map((x) => statsOf(c.speciesById.get(x.speciesId)!, x.level));
    const p = new Play().outside();
    const before = strength(p.state, toy);
    const { wallet, xp, level } = p.state;
    for (const o of toy.offers.filter((x) => x.price.currency === 'real'))
      p.run({ type: 'sys.purchase', offer: o.id, orderId: o.id });
    expect(strength(p.state, toy)).toEqual(before);
    expect(p.state).toMatchObject({ wallet, xp, level });
    expect(lightCap(p.state) - lightCap(new Play().state)).toBe(BALANCE.light.passCapBonus);
  });

  it('a look and the pass change nothing that a walk brings', () => {
    // what is used up, like a ride, has its own limit below
    const lasting = toy.offers.filter(
      ({ price, grants }) =>
        price.currency === 'real' && grants.every(({ type }) => type === 'cosmetic' || type === 'pass'),
    );
    expect(lasting.map(({ id }) => id)).toEqual(['gold', 'pass']);
    const walked = (offers: typeof lasting): PlayerState => {
      const p = rich((shopper) => {
        for (const { id } of offers) shopper.run({ type: 'sys.purchase', offer: id, orderId: id });
        for (const { id, slot } of toy.cosmetics)
          if (shopper.state.wardrobe.owned.includes(id)) shopper.run({ type: 'wardrobe.equip', slot, id });
      });
      p.soothe();
      p.run({ type: 'outing.end' });
      // still room in the lantern, so the Light of both can be compared
      expect(p.state.light.current).toBeLessThan(lightCap(new Play().state));
      return p.state;
    };
    const nothing = walked([]);
    const { seq, passDays, wardrobe, flags } = nothing;
    const paid = walked(lasting);
    const day = { ...paid.day, pass: false };
    // what the server gives is named after the message that brought it, and here it was another one
    const seeds = (s: PlayerState) => s.seedBox.map((seed) => ({ ...seed, id: '' }));
    expect({ ...paid, seq, passDays, wardrobe, flags, day, seedBox: seeds(paid) }).toEqual({
      ...nothing,
      seedBox: seeds(nothing),
    });
  });

  it('two shortcuts a day are the end, whatever is in the bag', () => {
    const p = new Play().has('ride', 50).has('key', 50).outside();
    let used = 0;
    for (let i = 0; i < 40; i++) {
      const item = i % 2 ? 'ride' : 'key';
      if (p.refused({ type: 'item.use', item }) !== 'accepted') continue;
      p.run({ type: 'item.use', item });
      used++;
    }
    expect(used).toBe(BALANCE.limits.shortcutsPerDay);
    expect(BALANCE.limits.shortcutsPerDay).toBeLessThanOrEqual(2);
  });
});

describe('E3 and E7: rest costs nothing, coming back earns nothing', () => {
  it('no field of the state counts days in a row or remembers an absence', () => {
    const fields = [...fieldsOf(rich().state)];
    expect(fields.length).toBeGreaterThan(100);
    const forbidden =
      /streak|consecutive|inarow|combo|missed|absen|inactive|lastlogin|lastseen|lastvisit|loginday|daysaway|energy|lives|hunger|sad|decay|countdown|deadline/i;
    expect(fields.filter((f) => forbidden.test(f))).toEqual([]);
    expect(uses(/\b\w*(streak|consecutiveDay|loginBonus|loginReward|comeBack|daysMissed)\w*\b/gi)).toEqual([]);
  });

  it('the Family Trail only ever grows', () => {
    const p = new Play();
    let last = 0;
    for (const pause of [1, 1, 3, 9, 40, 200, 1]) {
      p.wait(pause * DAY).tick();
      expect(p.state.trail.outings).toBe(last);
      p.outside();
      p.walk(200);
      p.run({ type: 'outing.end' });
      expect(p.state.trail.outings).toBe(last + 1);
      last++;
    }
  });

  it('opening the game every day for a month gives nothing', () => {
    const daily = new Play({ id: 'x' });
    const once = new Play({ id: 'x' });
    daily.tick();
    once.tick();
    for (let i = 0; i < 30; i++) daily.wait(DAY).tick();
    once.wait(30 * DAY).tick();
    for (const p of [daily, once]) p.tick();
    // only the number of the commands tells the two apart
    expect({ ...daily.state, seq: 0 }).toEqual({ ...once.state, seq: 0 });
  });

  it('two walks on one day bring the same as two walks on two days', () => {
    const twice = (pause: number) => {
      const p = new Play();
      for (let i = 0; i < 2; i++) {
        p.outside(true);
        p.walk(600);
        p.help('play');
        p.run({ type: 'outing.end' });
        p.wait(pause);
      }
      const { wallet, xp, level, light, bag, seedBox, trail, stats } = p.state;
      return { wallet, xp, level, light, bag, seedBox, stats, outings: trail.outings };
    };
    expect(twice(DAY)).toEqual(twice(HOUR));
  });

  it('starting and ending again and again without a walk brings nothing, not even fresh quests', () => {
    const p = new Play().outside(true);
    const care = () => p.state.quests.walk.find((q) => q.id === 'feed')!;
    p.has('apple', 9).run({ type: 'creature.feed', uid: p.state.buddy!, item: 'apple' });
    p.run({ type: 'quest.claim', id: 'feed' });
    const { wallet, quests } = p.state;
    for (const pause of [0, 0, HOUR, DAY, 0, 30 * DAY]) {
      p.run({ type: 'outing.end' });
      p.wait(pause).outside(true);
      expect(p.state.wallet).toEqual(wallet);
      expect(p.state.quests.walk).toEqual(quests.walk);
    }
    p.walk(BALANCE.limits.campfireMinMeters);
    p.run({ type: 'outing.end' });
    p.outside(true);
    expect(care()).toMatchObject({ claimed: false, progress: 0 });
  });

  it('after a month away every friend, every heart and every goal is as it was', () => {
    const p = rich();
    p.run({ type: 'purify.leave' });
    p.run({ type: 'outing.end' });
    const before = p.state;
    expect(before.personal.filter((x) => x.kind === 'trail')).toHaveLength(2);
    p.wait(30 * DAY).tick();
    const { seeds, updatedAt, seq, day, wallet, quests, trail } = p.state;
    // what is not named here has to be the same, also what comes new to the state
    expect(p.state).toEqual({
      ...before,
      ...{ seeds, updatedAt, seq, day },
      // what was finished in a festival is handed over
      wallet: { ...before.wallet, buttons: wallet.buttons },
      quests: { ...before.quests, weekKey: quests.weekKey, events: {} },
      trail: { ...before.trail, weekKey: trail.weekKey, thisWeek: 0 },
      // who came along for an hour is gone, who waits on a trail still waits
      personal: before.personal.filter((x) => x.expiresAt > p.now),
      walkWell: null,
    });
    expect(wallet.buttons).toBeGreaterThanOrEqual(before.wallet.buttons);
  });

  it('a pass that was paid for waits as well: only a day with a walk uses up one of its days', () => {
    const p = new Play();
    p.run({ type: 'sys.purchase', offer: 'pass', orderId: 'a' });
    p.outside().walk(400);
    p.run({ type: 'outing.end' });
    expect(p.state.passDays).toBe(29);
    for (let i = 0; i < 30; i++) p.wait(DAY).tick();
    expect(p.state.passDays).toBe(29);
  });
});

describe('E4 and E10: every outing ends, and nothing hurries anybody', () => {
  it('nothing on a shelf or a quest board has an end that somebody could count down', () => {
    expect(
      uses(
        /\b\w*(countdown|endsAt|endsIn|expiresIn|timeLeft|hoursLeft|lastChance|limitedTime|flashSale|onlyToday|discount)\w*\b/gi,
      ),
    ).toEqual([]);
    const types = code('content-types.ts');
    for (const name of ['OfferDef', 'QuestDef', 'EventDef', 'StageDef']) {
      const start = types.indexOf(`interface ${name} {`);
      expect(start, name).toBeGreaterThan(-1);
      expect(types.slice(start, types.indexOf('\n}', start)), name).not.toMatch(
        /until|expires|ends|deadline|timer|hours|minutes|seconds/i,
      );
    }
  });

  it('a festival has days, not hours, and comes back every year', () => {
    for (const e of toy.events)
      expect(e.window).toEqual({
        start: expect.stringMatching(/^\d\d-\d\d$/),
        end: expect.stringMatching(/^\d\d-\d\d$/),
      });
    const p = new Play({ now: '2026-12-24T10:00:00Z' });
    const boards: string[] = [];
    for (let year = 0; year < 3; year++) {
      p.tick();
      boards.push(...Object.keys(p.state.quests.events));
      p.now = Date.UTC(2027 + year, 11, 24, 10);
    }
    expect(boards).toEqual(['winter:2026', 'winter:2027', 'winter:2028']);
  });

  it('sunset cannot be bought away or tapped away', () => {
    const p = new Play({ now: '2026-10-14T08:00:00Z' });
    for (const { id } of toy.items) p.has(id, 9);
    p.set((s) => void (s.wallet = { buttons: 9999, thread: 9999 }));
    const attempts: Command[] = [
      ...toy.items.map(({ id }): Command => ({ type: 'item.use', item: id })),
      ...toy.offers.map(({ id }): Command => ({ type: 'shop.buy', offer: id })),
      ...toy.offers.map(({ id }): Command => ({ type: 'sys.purchase', offer: id, orderId: 'o' })),
    ];
    /** How many of them do something at all. The daylight stays as it is. */
    const tryAll = (): number =>
      attempts.filter((cmd) => {
        const r = execute(p.state, cmd, p.ctx);
        if (r.ok) expect({ ...r.state, day: r.state.day.activeMs }, JSON.stringify(cmd)).toMatchObject(daylight());
        return r.ok;
      }).length;
    const daylight = () => ({ outing: p.state.outing, safety: p.state.safety, day: p.state.day.activeMs });
    p.outside();
    p.wait(60_000).tick(60_000);
    expect(tryAll()).toBeGreaterThan(15);
    for (let i = 0; i < 80; i++) {
      p.wait(60_000);
      if (p.state.outing!.sunset) break;
      p.tick(60_000);
    }
    p.tick();
    expect(p.state.outing).toMatchObject({ sunset: true });
    expect(tryAll()).toBeGreaterThan(5);
  });
});

describe('E9: the family store', () => {
  it('begins closed, with ten dollars a month, and nobody can allow more than thirty', () => {
    for (const ageBand of AGE_BANDS) {
      const p = new Play({ profile: { ageBand } });
      expect(p.state.safety, ageBand).toMatchObject({ purchases: 'off', monthlyCapCents: 1000 });
      p.asParent({ type: 'safety.update', patch: { purchases: 'on', monthlyCapCents: 1e9 } });
      expect(p.state.safety, ageBand).toMatchObject({ purchases: 'on', monthlyCapCents: 3000 });
    }
  });
});

describe('E12: nobody is ranked, and nobody earns anything by bringing others', () => {
  const FORBIDDEN =
    /(?<!p)rank|leader|score|podium|standings|champion|contest|compet|\b(top|best)(?!ic)|referr|recruit|invit/i;
  const all = (file: string, pattern: RegExp): string[] => [...code(file).matchAll(pattern)].map((m) => m[1]!);

  it('no request to the server has to do with ranks or invitations, except the one for a second grown-up', () => {
    const routes = all('routes.ts', /'((?:GET|POST|PUT|PATCH|DELETE) \/[^']+)'/g);
    expect(routes.length).toBeGreaterThan(60);
    expect(routes.filter((route) => FORBIDDEN.test(route))).toEqual(['POST /v1/family/invite']);
  });

  it('nothing that is stored or told about a player says how good somebody is', () => {
    const fields = [...fieldsOf(rich().state), ...['state.ts', 'api.ts'].flatMap((f) => all(f, /\b(\w+)\??:/g))];
    expect(fields).toEqual(expect.arrayContaining(['wallet', 'nickname', 'giveUid']));
    // the best ribbon is forgotten with its encounter, and the console counts creatures and not children
    const harmless = ['bestScore', 'topSpecies'];
    expect(fields.filter((name) => FORBIDDEN.test(name) && !harmless.includes(name))).toEqual([]);
  });

  it('no goal is reached with friends, presents or invitations', () => {
    const types = code('content-types.ts');
    const start = types.indexOf('export type Objective =');
    const goals = [...types.slice(start, types.indexOf('export', start + 1)).matchAll(/kind: '(\w+)'/g)].map(
      (m) => m[1]!,
    );
    expect(goals).toEqual(expect.arrayContaining(['walk', 'together']));
    expect(goals.filter((goal) => FORBIDDEN.test(goal) || /friend|gift|trade|share/i.test(goal))).toEqual([]);
  });
});

describe('losing is only a word', () => {
  it('a Cheer-Off that did not work out costs nothing and offers nothing', () => {
    const p = new Play();
    p.outside();
    p.set((s) => {
      s.realms['meadow']!.stage = 2;
      s.team = [addCreature(s, { speciesId: 'cozy', origin: 'wild', realm: 'meadow', now: p.now }).uid];
      s.realms['meadow']!.stages['m-match'] = {
        goals: [100, 0],
        bonus: [],
        cleared: false,
        stars: 0,
        bonusClaimed: false,
      };
    });
    const before = p.state;
    const events = p.run({ ...cheerOff(p, 'm-match'), actions: [] });
    expect(events.map((e) => e.type)).toEqual(['match.result']);
    const { wallet, bag, creatures, light, xp } = before;
    expect(p.state).toMatchObject({ wallet, bag, creatures, light, xp });
  });
});

it('the live settings cannot make the game forget its manners', () => {
  const wild = toyWith({ multipliers: { light: 1e9, buttons: 0, xp: -5, spawn: 1e9 } });
  expect(wild.live.multipliers).toEqual({
    light: BALANCE.live.max,
    buttons: BALANCE.live.min,
    xp: BALANCE.live.min,
    spawn: BALANCE.live.max,
  });
});
