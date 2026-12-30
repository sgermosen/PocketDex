/**
 * Checks authored data: links, numbers, lengths, words and fairness rules. Used by `npm run content:check`, by the
 * tests and by the admin console before a live change is saved.
 */
import type { Grant, ItemEffect, Objective, RawContent, Species } from '@game/core';
import { CHARACTERS, charmEffect, ELEMENTS, GROUND_PATTERNS, matchesPurify, MOODS, RARITIES, SEALS, TRICKS } from '@game/core';
import { FORBIDDEN_WORDS, forbiddenWord, heardInName, WHY_NOT } from './words.ts';

export interface ContentProblem {
  level: 'error' | 'warning';
  where: string;
  message: string;
}

const LIMITS = { name: 14, moment: 130, mischief: 110, gift: 110, askTogether: 90, trick: 24, line: 140, wish: 60 } as const;

/** How much longer than the English texts those of another language may be. */
const ROOM: Record<string, number> = { en: 1, es: 1.3 };
/** Endings and names of other franchises. */
const FOREIGN_NAME = /(mon|ping|chu|saur|zilla)$/i;

/**
 * Whoever has a full album, grown-up friends and free globes cannot do these any more. An own quest makes room for another
 * one then. The jar of the family cannot, and a festival comes back every year.
 */
export const RUNS_OUT: ReadonlySet<Objective['kind']> = new Set(['discover', 'glowup', 'match']);

/** "800 metres", "1,2 kilómetros". The way to the moon is allowed: nobody has to walk it. */
const namesDistance = (text: string): boolean => {
  const found = /(\d+(?:[.,]\d+)?)\s*(k|m)/i.exec(text);
  return !!found && !(found[2]?.toLowerCase() === 'k' && Number(found[1]?.replace(',', '.')) > 50);
};

export function validateContent(raw: RawContent, language = 'en'): ContentProblem[] {
  const room = ROOM[language] ?? 1;
  const words = language in FORBIDDEN_WORDS ? language : 'en';
  const problems: ContentProblem[] = [];
  const add = (level: ContentProblem['level'], where: string, message: string): void => void problems.push({ level, where, message });
  const error = (where: string, message: string): void => add('error', where, message);
  if (words !== language) add('warning', `language ${language}`, 'has no list of forbidden words, so its texts were compared with the English one');

  const species = new Map(raw.species.map((s) => [s.id, s]));
  const items = new Map(raw.items.map((i) => [i.id, i]));
  const cosmetics = new Set(raw.cosmetics.map((c) => c.id));
  const events = new Map(raw.events.map((e) => [e.id, e]));
  const realms = new Map(raw.realms.map((r) => [r.id, r]));

  const text = (where: string, value: string, max: number): void => {
    if (!value.trim()) error(where, 'is empty');
    const limit = Math.round(max * room);
    if (value.length > limit) error(where, `has ${value.length} characters, at most ${limit} are allowed`);
    const bad = forbiddenWord(value, words);
    if (bad) error(where, `uses "${bad.word}", which is on the list of forbidden words: it ${WHY_NOT[bad.why]}`);
  };
  /** The name of a creature, a globe or a festival: often two words in one. */
  const invented = (where: string, name: string, max: number): void => {
    text(where, name, max);
    const heard = heardInName(name, words);
    if (heard) error(where, `lets people hear "${heard}", and that ${WHY_NOT.rude}`);
  };
  const unique = (what: string, ids: string[]): void => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) error(`${what} ${id}`, 'exists twice');
      if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) error(`${what} ${id}`, 'must use lower-case letters, digits and dashes');
      // "constructor": every table in the app that is asked for it has an answer already
      else if (id in {}) error(`${what} ${id}`, 'is a word that programs use themselves');
      seen.add(id);
    }
  };
  const grants = (where: string, list: Grant[]): void => {
    for (const g of list) {
      if (g.type === 'item' && !items.has(g.id)) error(where, `gives an unknown item "${g.id}"`);
      if (g.type === 'cosmetic' && !cosmetics.has(g.id)) error(where, `gives an unknown cosmetic "${g.id}"`);
      if ((g.type === 'creature' || g.type === 'meet' || g.type === 'seed') && !species.has(g.speciesId)) error(where, `gives an unknown creature "${g.speciesId}"`);
      if ('amount' in g && g.amount <= 0) error(where, 'gives nothing');
    }
  };
  const objective = (where: string, o: Objective, realm?: string): void => {
    const known = problems.length;
    const target = o.kind === 'walk' ? o.meters : o.count;
    if (!(target > 0)) error(where, 'has no target');
    if ('realm' in o && o.realm && !realms.has(o.realm)) error(where, `asks for an unknown globe "${o.realm}"`);
    if (o.kind !== 'purify') return;
    if (o.speciesId && !species.has(o.speciesId)) error(where, `asks for an unknown creature "${o.speciesId}"`);
    if (o.eventId && !events.has(o.eventId)) error(where, `asks for an unknown festival "${o.eventId}"`);
    if (realm && o.element && !raw.species.some((s) => s.realm === realm && s.element === o.element && (s.role ?? 'wild') === 'wild')) error(where, `asks for "${o.element}", which does not live in ${realm}`);
    if (realm && o.mood && !raw.species.some((s) => s.realm === realm && s.mood === o.mood && (s.role ?? 'wild') === 'wild')) error(where, `asks for the mood "${o.mood}", which nobody in ${realm} has`);
    // each part of it may be right, and the goal could still never be reached
    if (problems.length === known && !raw.species.some((s) => (!realm || s.realm === realm) && matchesPurify(o, s, 2))) error(where, 'asks for somebody who does not exist: no creature is all of this at once');
  };

  unique('creature', raw.species.map((s) => s.id));
  unique('item', raw.items.map((i) => i.id));
  unique('cosmetic', raw.cosmetics.map((c) => c.id));
  unique('offer', raw.offers.map((o) => o.id));
  unique('globe', raw.realms.map((r) => r.id));
  unique('festival', raw.events.map((e) => e.id));
  unique('quest', [...raw.quests, ...raw.events.flatMap((e) => e.quests)].map((q) => q.id));
  unique('stage', raw.realms.flatMap((r) => r.stages.map((s) => s.id)));

  // ---------------------------------------------------------------- creatures
  const names = new Map<string, string>();
  /** Funny once, stale twice. */
  const said = new Map<string, string>();
  const onlyOnce = (at: string, what: string, words: string): void => {
    const key = `${what} ${words.trim().toLowerCase()}`;
    const other = said.get(key);
    if (other) add('warning', `${at} ${what}`, `says the same as ${other}`);
    said.set(key, at);
  };
  for (const s of raw.species) {
    const at = `creature ${s.id}`;
    invented(`${at} name`, s.name, LIMITS.name);
    text(`${at} moment`, s.moment, LIMITS.moment);
    text(`${at} mischief`, s.mischief, LIMITS.mischief);
    text(`${at} gift`, s.gift, LIMITS.gift);
    text(`${at} askTogether`, s.askTogether, LIMITS.askTogether);
    text(`${at} trick`, s.trick.name, LIMITS.trick);
    if (!s.askTogether.trim().endsWith('?') && !s.askTogether.includes('?')) error(`${at} askTogether`, 'must be a question');
    // child safety: nobody asks a child for secrets or praises keeping them
    for (const part of ['askTogether', 'gift'] as const)
      if (forbiddenWord(s[part], words, ['secrets'])) error(`${at} ${part}`, 'speaks about secrets: children should not be asked for them, talk about surprises instead');
    if (FOREIGN_NAME.test(s.name)) error(`${at} name`, 'sounds like another franchise');
    const other = names.get(s.name.toLowerCase());
    if (other) error(`${at} name`, `is already used by ${other}`);
    names.set(s.name.toLowerCase(), s.id);
    onlyOnce(at, 'askTogether', s.askTogether);
    onlyOnce(at, 'trick', s.trick.name);
    if (!ELEMENTS.includes(s.element)) error(at, `unknown element ${s.element}`);
    if (!MOODS.includes(s.mood)) error(at, `unknown mood ${s.mood}`);
    if (!SEALS.includes(s.seal)) error(at, `unknown ribbon ${s.seal}`);
    if (!RARITIES.includes(s.rarity)) error(at, `unknown rarity ${s.rarity}`);
    if (!TRICKS.includes(s.trick.id)) error(at, `unknown trick ${s.trick.id}`);
    if (items.get(s.treat)?.kind !== 'treat') error(at, `favourite treat "${s.treat}" is not a treat`);
    if (!s.eventId && !realms.has(s.realm)) error(at, `unknown globe ${s.realm}`);
    if (s.eventId && !events.has(s.eventId)) error(at, `unknown festival ${s.eventId}`);
    if (!s.tint.every((c) => /^#[0-9a-f]{6}$/i.test(c))) error(at, 'tint must be two hex colours');
    if (s.glowUp) {
      const to = species.get(s.glowUp.to);
      if (!to) error(at, `glows up into an unknown creature "${s.glowUp.to}"`);
      else {
        if (to.line !== s.line || to.stage !== s.stage + 1) error(at, `cannot glow up into ${to.id}: it is not the next form of the same family`);
        if (to.element !== s.element) add('warning', at, `changes its element when it glows up into ${to.id}`);
      }
      if (s.glowUp.hearts < 1 || s.glowUp.hearts > 5) error(at, 'Glow-Up needs 1 to 5 hearts');
      if (s.glowUp.item && items.get(s.glowUp.item)?.kind !== 'glowup') error(at, `"${s.glowUp.item}" is not a Glow-Up keepsake`);
    }
  }
  const numbers = raw.species.map((s) => s.no).sort((a, b) => a - b);
  numbers.forEach((no, i) => {
    if (i > 0 && no === numbers[i - 1]) error(`album number ${no}`, 'is used twice');
  });

  // ---------------------------------------------------------------- own soft spots
  const homes = [...raw.realms.map((r) => raw.species.filter((s) => s.realm === r.id)), raw.species.filter((s) => s.eventId)];
  for (const mine of homes) {
    const reasons = new Map<string, string>();
    const wishes = new Map<string, string>();
    for (const { id, line, element, softSpot } of mine) {
      const at = `creature ${id} own soft spot`;
      if (!softSpot) {
        error(at, 'is missing: write what would help exactly this one, and why (wish)');
        continue;
      }
      const { needs, because } = softSpot;
      // no room for longer languages: on the smallest phone each line more takes a piece of the face above it
      text(at, because, LIMITS.wish / room);
      if (!ELEMENTS.includes(needs)) error(at, `unknown element ${needs}`);
      else if (ELEMENTS.includes(element)) {
        if (needs === element) error(at, `is "${needs}", its own element`);
        else if (charmEffect(needs, element) === 'soft') error(at, `is "${needs}", which everybody who is "${element}" needs anyway`);
        else if (charmEffect(needs, element) === 'prickly') error(at, `is "${needs}", and "${element}" grumbles at that`);
      }
      const words = because.trim().toLowerCase();
      if (reasons.has(words)) error(at, `has the same reason as ${reasons.get(words)}`);
      reasons.set(words, id);
      const wish = `${line} ${needs}`;
      if (wishes.has(wish)) error(at, `is the same as that of ${wishes.get(wish)}, from the same family`);
      wishes.set(wish, id);
    }
  }

  // ---------------------------------------------------------------- globes
  for (const r of raw.realms) {
    const at = `globe ${r.id}`;
    const mine = raw.species.filter((s) => s.realm === r.id);
    const roles = (role: Species['role']): number => mine.filter((s) => s.role === role).length;
    invented(`${at} name`, r.name, 28);
    text(`${at} tagline`, r.tagline, 90);
    text(`${at} description`, r.description, 260);
    text(`${at} well`, r.wellName, 32);
    const { floor } = r.theme;
    if (!floor) error(at, 'has no ground of its own (theme.floor)');
    else if (!(floor.pattern in GROUND_PATTERNS)) error(at, `unknown ground "${floor.pattern}". There are: ${Object.keys(GROUND_PATTERNS).join(', ')}`);
    else if (floor.colours.length !== GROUND_PATTERNS[floor.pattern]) error(at, `the ground "${floor.pattern}" needs ${GROUND_PATTERNS[floor.pattern]} colours`);
    else if (floor.colours.some((c) => !/^#[0-9a-f]{6}$/i.test(c))) error(at, 'the colours of the ground must be hex colours');
    if (mine.length !== 40) error(at, `has ${mine.length} creatures instead of 40`);
    if (roles('guardian') !== 1) error(at, 'needs exactly one guardian');
    if (mine.filter((s) => s.rarity === 'legendary').length !== 1) error(at, 'needs exactly one legend');
    if (species.get(r.guardian)?.realm !== r.id) error(at, `guardian "${r.guardian}" does not live here`);
    if (r.unlockAfter && !realms.has(r.unlockAfter)) error(at, `unlocks after an unknown globe "${r.unlockAfter}"`);
    for (const e of r.elements) {
      const n = mine.filter((s) => s.element === e).length;
      if (n < 6) add('warning', at, `only ${n} creatures are "${e}"`);
    }
    for (const s of mine) if (!r.elements.includes(s.element)) error(`creature ${s.id}`, `is "${s.element}", which is not an element of ${r.id}`);
    for (const m of MOODS) {
      const n = mine.filter((s) => s.mood === m).length;
      if (n < 2) add('warning', at, `only ${n} creatures are "${m}"`);
    }
    const story = [...r.intro, ...r.outro, ...r.stages.flatMap((s) => [...(s.intro ?? []), ...(s.outro ?? [])])];
    for (const b of story) {
      text(`${at} story "${b.text.slice(0, 24)}..."`, b.text, LIMITS.line);
      if (!(CHARACTERS as readonly string[]).includes(b.speaker) && !species.has(b.speaker)) error(at, `unknown speaker "${b.speaker}"`);
    }
    if (r.stages.length !== 12) add('warning', at, `has ${r.stages.length} stages instead of 12`);
    r.stages.forEach((s, i) => {
      const here = `stage ${s.id}`;
      text(`${here} title`, s.title, 34);
      if (!s.goals.length) error(here, 'has no goals');
      if ((s.bonus?.length ?? 0) > 2) error(here, 'has more than two bonus goals');
      for (const o of [...s.goals, ...(s.bonus ?? [])]) objective(here, o, r.id);
      grants(here, [...s.rewards, ...(s.bonusRewards ?? [])]);
      if (s.match) text(`${here} Cheer-Off name`, s.match.name, 40);
      const hasMatchGoal = s.goals.some((g) => g.kind === 'match');
      if (!!s.match !== hasMatchGoal) error(here, 'a Cheer-Off needs both a match and a match goal');
      for (const f of s.match?.foes ?? []) if (!species.has(f.speciesId)) error(here, `unknown Cheer-Off guest "${f.speciesId}"`);
      if (s.match?.guardian && s.match.foes.at(-1)?.speciesId !== r.guardian) error(here, 'the guardian must be the last guest of its Cheer-Off');
      if (i === r.stages.length - 1 && s.kind !== 'guardian') error(here, 'the last stage must be the guardian stage');
    });
  }

  // ---------------------------------------------------------------- festivals
  for (const e of raw.events) {
    const at = `festival ${e.id}`;
    invented(`${at} name`, e.name, 40);
    text(`${at} tagline`, e.tagline, 80);
    text(`${at} description`, e.description, 220);
    for (const id of e.species) if (species.get(id)?.eventId !== e.id) error(at, `lists "${id}", which does not belong to it`);
    for (const s of raw.species) if (s.eventId === e.id && !e.species.includes(s.id)) error(at, `forgets its creature "${s.id}"`);
    if (e.spawnShare < 0 || e.spawnShare > 0.6) error(at, 'spawnShare must be between 0 and 0.6');
    const last = [...e.quests].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).at(-1);
    const legendary = raw.species.find((s) => s.eventId === e.id && s.rarity === 'legendary');
    if (legendary && !last?.rewards.some((g) => g.type === 'meet' && g.speciesId === legendary.id)) error(at, 'the last quest must lead to the festival legend');
  }

  // ---------------------------------------------------------------- items, offers, quests
  for (const i of raw.items) {
    text(`item ${i.id} name`, i.name, 28);
    text(`item ${i.id} plural`, i.plural, 28);
    text(`item ${i.id} description`, i.description, 120);
    if ((i.effect.type === 'ride' || i.effect.type === 'gate') && !i.dailyCap) error(`item ${i.id}`, 'replaces walking and therefore needs a dailyCap');
  }
  for (const c of raw.cosmetics) {
    text(`cosmetic ${c.id} name`, c.name, 28);
    text(`cosmetic ${c.id} description`, c.description, 90);
    if (c.source === 'level' && !c.unlockLevel) error(`cosmetic ${c.id}`, 'needs an unlockLevel');
  }
  for (const o of raw.offers) {
    const at = `offer ${o.id}`;
    text(`${at} name`, o.name, 30);
    text(`${at} description`, o.description, 160);
    grants(at, o.grants);
    const real = o.price.currency === 'real';
    if (real !== (o.section === 'family')) error(at, 'real prices belong to the family store, buttons to the other shelves');
    if (real && o.eventId) error(at, 'is sold for money and ends with a festival: nothing in the family store may run out');
    if (o.eventId && !events.has(o.eventId)) error(at, `is only sold during an unknown festival "${o.eventId}"`);
    if (real && o.grants.some((g) => g.type === 'buttons' || g.type === 'thread' || g.type === 'light' || g.type === 'xp')) error(at, 'sells progress for money');
    // what a thing does counts, whatever it calls itself
    const sells = (what: ItemEffect['type']): boolean => real && o.grants.some((g) => g.type === 'item' && items.get(g.id)?.effect.type === what);
    if (sells('seed')) error(at, 'sells a mystery seed: random content is never sold');
    if (o.shortcut && !o.dailyCap) error(at, 'replaces walking and therefore needs a dailyCap');
    if (sells('ride') && !o.shortcut) error(at, 'must be marked as shortcut');
    // a ride replaces the rain. The game does not know the weather, so a key would replace the walk on a dry day as well
    if (sells('gate')) error(at, 'sells a key, which opens a gate on a dry day as well: money never replaces a walk');
  }
  for (const q of [...raw.quests, ...raw.events.flatMap((e) => e.quests)]) {
    const at = `quest ${q.id}`;
    if (q.objective.kind === 'walk' && q.tier !== 'family' && namesDistance(q.text))
      error(at, 'names a distance, but walking goals are fitted to the age of the player');
    if ((q.tier === 'family' || q.tier === 'event') && RUNS_OUT.has(q.objective.kind)) error(at, `asks for "${q.objective.kind}", which runs out one day: nothing would ever come after it`);
    text(`${at} title`, q.title, 34);
    text(`${at} text`, q.text, 90);
    objective(at, q.objective);
    grants(at, q.rewards);
  }
  const sold = new Set(raw.offers.flatMap((o) => o.grants.flatMap((g) => (g.type === 'cosmetic' ? [g.id] : []))));
  for (const c of raw.cosmetics) if ((c.source === 'shop' || c.source === 'pass') && !sold.has(c.id)) error(`cosmetic ${c.id}`, 'is a shop item but no offer contains it');
  const looksIn = (lists: Grant[][]): Set<string> => new Set(lists.flatMap((list) => list.flatMap((g) => (g.type === 'cosmetic' ? [g.id] : []))));
  const fromStages = looksIn(raw.realms.flatMap((r) => r.stages.flatMap((s) => [s.rewards, s.bonusRewards ?? []])));
  const fromFestivals = looksIn(raw.events.flatMap((e) => e.quests.map((q) => q.rewards)));
  for (const c of raw.cosmetics) {
    if (c.source === 'stage' && !fromStages.has(c.id)) error(`cosmetic ${c.id}`, 'is a stage present but no stage gives it');
    if (c.source === 'event' && !fromFestivals.has(c.id)) error(`cosmetic ${c.id}`, 'is a festival present but no festival quest gives it');
  }
  for (const pool of raw.seedPools) {
    text(`seed pool ${pool.id} name`, pool.name, 20);
    if (!pool.species.length) error(`seed pool ${pool.id}`, 'is empty');
  }
  for (const id of raw.starters) if (species.get(id)?.stage !== 1) error(`starter ${id}`, 'must be the first form of a family');
  return problems;
}
