/** Shared helpers for the command handlers: money, items, xp, events and quest progress. */

import { BALANCE } from './balance.ts';
import { activeEvents } from './calendar.ts';
import type { Ctx, GameEvent } from './commands.ts';
import type {
  BoostStat,
  EventDef,
  GameContent,
  Grant,
  ItemDef,
  Objective,
  RealmDef,
  Species,
} from './content-types.ts';
import { addCreature, heartsOf, markAlbum, maxLove } from './creature.ts';
import { fail, need } from './errors.ts';
import type { ElementId, ItemId, RealmId, Ring, SpeciesId } from './ids.ts';
import { caresAbout, gainFrom, targetOf } from './objectives.ts';
import { lightCap, newRealmProgress, xpToNext } from './player.ts';
import { allQuests, questDone } from './quests.ts';
import { hash32, Rng } from './rng.ts';
import { albumFull, stageProgress } from './saga.ts';
import type { PersonalSpawn, PlayerState, SpawnKind } from './state.ts';
import type { Clock } from './time.ts';
import { DAY, dayKey, MINUTE } from './time.ts';

export const masteryLevel = (points: number): number => BALANCE.mastery.thresholds.filter((x) => points >= x).length;

/** Creatures that stay until the player has time for them, unlike those that just pass by. */
export const isWaiting = (p: PersonalSpawn): boolean => p.expiresAt - p.bornAt > DAY;

export class Engine {
  /** Draft of the player. Handlers change it freely. */
  readonly s: PlayerState;
  readonly c: GameContent;
  readonly ctx: Ctx;
  readonly events: GameEvent[] = [];
  private festivals: EventDef[] | null = null;

  constructor(state: PlayerState, ctx: Ctx) {
    this.s = state;
    this.c = ctx.content;
    this.ctx = ctx;
  }

  get now(): number {
    return this.ctx.now;
  }

  /**
   * The clock that the family had in front of them. It is later than now() when the clock of the phone was ahead. Who waits on the map
   * and who comes along follows it, so that everybody whom they met is still there when the time has been put right. Everything that
   * is counted or given once a day follows now().
   */
  get seen(): Clock {
    const { now, tz, shownAt = now } = this.ctx;
    return { now: Math.max(now, shownAt), tz };
  }

  /**
   * May somebody stand here who only comes on certain days? A clock that was ahead is believed as far as the family had seeds:
   * those guests would really have been met then. Nobody brings the guests of a festival out of another season.
   */
  get isNearDay(): boolean {
    return this.seen.now === this.now || Object.hasOwn(this.s.seeds, dayKey(this.seen));
  }

  // -------------------------------------------------------------- randomness and lookups

  /**
   * A new generator for one decision. Both sides draw the same numbers in the same order. With `of` the dice belong to
   * one thing or one meeting, whatever has happened before it.
   */
  rng(label: string, of?: string): Rng {
    return new Rng(hash32(this.s.id, of ?? this.s.rng++, label));
  }

  /**
   * Phone and server count names and dice for themselves and have to come to the same ones. What only one of them knows
   * yet must not take a number from everybody who comes after it: it counts from `first` on.
   */
  as<T>(first: number, run: () => T): T {
    const { nextUid, rng } = this.s;
    this.s.nextUid = this.s.rng = first;
    const result = run();
    Object.assign(this.s, { nextUid, rng });
    return result;
  }

  /**
   * The number behind the letter of an id. A Brumigo keeps it as a visitor, in the meeting, on a trail and as a friend, so
   * a meeting that one side refuses changes nobody else's name.
   */
  numberOf(id: string): number {
    return /^[a-z][0-9a-z]{1,10}$/.test(id) ? Number.parseInt(id.slice(1), 36) : this.s.nextUid++;
  }

  species(id: SpeciesId): Species {
    const s = this.c.speciesById.get(id);
    need(s, 'notFound', 'Unknown Brumigo');
    return s;
  }

  item(id: ItemId): ItemDef {
    const i = this.c.itemById.get(id);
    need(i, 'notFound', 'Unknown item');
    return i;
  }

  // -------------------------------------------------------------- events and goals

  /** Records a fact and moves every goal that cares about it. Stages belong to the globe that is placed, or to `realm`. */
  emit(e: GameEvent, realm: RealmId = this.s.realm): void {
    this.events.push(e);
    this.advance(e, realm);
  }

  /** Moves quests and stages without telling anybody about the fact itself. */
  advance(e: GameEvent, realm: RealmId = this.s.realm): void {
    for (const q of allQuests(this.s)) {
      if (q.claimed || !caresAbout(q.objective, e)) continue;
      const gain = gainFrom(q.objective, e, this.s, this.c);
      if (gain <= 0) continue;
      const before = questDone(q);
      const target = targetOf(q.objective);
      q.progress = Math.min(target, q.progress + gain);
      this.events.push({ type: 'quest.progress', id: q.id, progress: q.progress, target });
      if (!before && questDone(q)) this.events.push({ type: 'quest.done', id: q.id });
    }
    this.advanceStages(e, realm);
  }

  private advanceStages(e: GameEvent, realmId: RealmId): void {
    const realm = this.c.realmById.get(realmId);
    const progress = this.s.realms[realmId];
    if (!realm || !progress) return;
    const push = (list: readonly Objective[], values: number[]): boolean => {
      let moved = false;
      list.forEach((o, k) => {
        const target = targetOf(o);
        const have = values[k] ?? 0;
        if (have >= target) return;
        const full = o.kind === 'discover' && albumFull(this.s, this.c, o.realm ?? realm.id);
        const next = full ? target : Math.min(target, have + gainFrom(o, e, this.s, this.c));
        if (next === have) return;
        values[k] = next;
        moved = true;
      });
      return moved;
    };
    // the last stage is fixed before the loop: one fact never counts for a stage that it has just opened
    const open = Math.min(progress.stage, realm.stages.length - 1);
    for (let i = 0; i <= open; i++) {
      const def = realm.stages[i]!;
      if (![...def.goals, ...(def.bonus ?? [])].some((o) => caresAbout(o, e))) continue;
      const known = progress.stages[def.id];
      if (known?.cleared && (known.stars === 3 || !def.bonus)) continue;
      const p = known ?? stageProgress(progress, def);
      const goals = !p.cleared && push(def.goals, p.goals);
      const bonus = !!def.bonus && push(def.bonus, p.bonus);
      if (!goals && !bonus) continue;
      this.events.push({ type: 'stage.progress', stage: def.id });
      this.settleStage(realm, i);
    }
  }

  /** Clears a stage when all goals are met and hands out stars. */
  settleStage(realm: RealmDef, index: number): void {
    const progress = this.s.realms[realm.id]!;
    const def = realm.stages[index]!;
    const p = stageProgress(progress, def);
    if (!p.cleared && index === progress.stage && def.goals.every((o, k) => (p.goals[k] ?? 0) >= targetOf(o))) {
      p.cleared = true;
      progress.stage = index + 1;
      this.events.push({ type: 'stage.cleared', stage: def.id, realm: realm.id, grants: def.rewards });
      this.grant(def.rewards, `stage:${def.id}`);
      this.xp(def.kind === 'guardian' ? BALANCE.xp.guardian : BALANCE.xp.stage);
      if (progress.stage >= realm.stages.length && !progress.cleared) this.clearRealm(realm.id);
    }
    if (!p.cleared) return;
    const bonus = def.bonus ?? [];
    const met = bonus.filter((o, k) => (p.bonus[k] ?? 0) >= targetOf(o)).length;
    // a stage with fewer than two bonus goals gives the missing stars as well
    const stars = met === bonus.length ? 3 : ((1 + met) as 1 | 2);
    if (stars <= p.stars) return;
    p.stars = stars;
    this.events.push({ type: 'stage.star', stage: def.id, stars });
  }

  private clearRealm(realm: RealmId): void {
    const { realms } = this.s;
    realms[realm]!.cleared = true;
    realms[realm]!.clearedAt = this.now;
    const next = this.c.realms.filter((r) => r.unlockAfter === realm);
    for (const r of next) {
      realms[r.id] ??= newRealmProgress(false);
      realms[r.id]!.unlocked = true;
    }
    this.events.push({ type: 'realm.cleared', realm, ...(next[0] ? { next: next[0].id } : {}) });
  }

  // -------------------------------------------------------------- wallet, bag, light, xp

  /** Everything that multiplies: the best running item, festivals and the live settings. */
  boost(stat: BoostStat | 'buttons'): number {
    let item = 1;
    for (const b of this.s.boosts) if (b.stat === stat && b.until > this.now) item = Math.max(item, b.multiplier);
    this.festivals ??= activeEvents(this.c, this.ctx);
    const festival = this.festivals.reduce((best, e) => Math.max(best, e.bonus?.[stat] ?? 1), 1);
    const live: Partial<Record<BoostStat | 'buttons', number>> = this.c.live.multipliers;
    return item * festival * (live[stat] ?? 1);
  }

  /** Earned (positive) or spent (negative) coins. Buttons and thread can never be bought. */
  wallet(currency: 'buttons' | 'thread', amount: number, reason: string): void {
    const delta = Math.round(amount);
    if (!delta) return;
    if (delta < 0 && this.s.wallet[currency] + delta < 0) fail('notEnoughMoney', `Not enough ${currency}`);
    this.s.wallet[currency] += delta;
    this.events.push({ type: 'wallet', currency, amount: delta, reason });
  }

  earn(currency: 'buttons' | 'thread', amount: number, reason: string): void {
    this.wallet(currency, amount * this.boost(currency), reason);
  }

  give(id: ItemId, qty: number): void {
    this.s.bag[id] = (this.s.bag[id] ?? 0) + qty;
    this.events.push({ type: 'item', id, qty });
  }

  take(id: ItemId, qty = 1): void {
    const have = this.s.bag[id] ?? 0;
    if (have < qty) fail('notEnoughItems', 'Not enough of this in your bag');
    if (have === qty) delete this.s.bag[id];
    else this.s.bag[id] = have - qty;
    this.events.push({ type: 'item', id, qty: -qty });
  }

  /** Is there something left of a daily allowance? Counts the use when there is. */
  allowed(key: string, cap: number): boolean {
    const used = this.s.day.uses[key] ?? 0;
    if (used >= cap) return false;
    this.s.day.uses[key] = used + 1;
    return true;
  }

  /** The same as a rule: refuses when the allowance is used up. */
  useDaily(key: string, cap: number | undefined): void {
    if (cap !== undefined && !this.allowed(key, cap)) fail('dailyCap', 'That is enough for today');
  }

  light(amount: number, reason: Extract<GameEvent, { type: 'light' }>['reason']): void {
    const cap = lightCap(this.s);
    const before = this.s.light.current;
    const after = Math.max(0, amount > 0 ? Math.max(before, Math.min(cap, before + amount)) : before + amount);
    if (after === before) return;
    this.s.light.current = after;
    this.events.push({ type: 'light', amount: after - before, reason });
  }

  xp(amount: number): void {
    const gain = Math.round(amount * this.boost('xp'));
    if (gain <= 0) return;
    const s = this.s;
    s.xp += gain;
    this.events.push({ type: 'xp', amount: gain });
    while (s.level < BALANCE.xp.maxLevel && s.xp >= xpToNext(s.level)) {
      s.xp -= xpToNext(s.level);
      s.level++;
      const looks = this.c.cosmetics.filter((x) => x.source === 'level' && x.unlockLevel === s.level);
      const grants: Grant[] = [
        { type: 'buttons', amount: BALANCE.reward.levelButtons },
        ...looks.map((x): Grant => ({ type: 'cosmetic', id: x.id })),
      ];
      this.events.push({ type: 'level.up', level: s.level, grants });
      this.grant(grants, `level:${s.level}`);
    }
  }

  // -------------------------------------------------------------- friendship

  love(uid: string, amount: number): void {
    const c = this.s.creatures[uid];
    if (!c) return;
    const before = c.love;
    c.love = Math.min(maxLove(), before + Math.round(amount * this.boost('hearts')));
    if (c.love === before) return;
    const hearts = heartsOf(c.love);
    this.emit({ type: 'love', uid, amount: c.love - before, hearts, heartUp: hearts > heartsOf(before) });
  }

  /** Mastery points of a charm; announces a new level. */
  practise(element: ElementId, points: number): void {
    const before = masteryLevel(this.s.charms[element]);
    this.s.charms[element] += points;
    const level = masteryLevel(this.s.charms[element]);
    if (level > before) this.events.push({ type: 'charm.mastery', element, level });
  }

  // -------------------------------------------------------------- rewards

  /**
   * Applies any list of rewards. `bound` marks creatures that came from the store or out of the save of a guest.
   * What this version does not know is refused. `earned`: it is kept under its name instead, as a look is, and an update brings it to light.
   */
  grant(grants: readonly Grant[], reason: string, bound = false, earned = false): void {
    const whose = (id: SpeciesId): SpeciesId => (earned ? id : this.species(id).id);
    for (const g of grants) {
      switch (g.type) {
        case 'item':
          if (!earned) this.item(g.id);
          this.give(g.id, g.qty);
          break;
        case 'buttons':
        case 'thread':
          this.wallet(g.type, g.amount, reason);
          break;
        case 'light':
          this.light(g.amount, 'grant');
          break;
        case 'xp':
          this.xp(g.amount);
          break;
        case 'cosmetic':
          if (!this.s.wardrobe.owned.includes(g.id)) {
            this.s.wardrobe.owned.push(g.id);
            this.events.push({ type: 'cosmetic', id: g.id });
          }
          break;
        case 'creature': {
          const speciesId = whose(g.speciesId);
          const creature = addCreature(this.s, {
            speciesId,
            origin: 'gift',
            realm: this.s.realm,
            now: this.now,
            bound,
          });
          const isNew = markAlbum(this.s, speciesId, this.now, false);
          this.emit({ type: 'creature.joined', creature: { ...creature }, isNew, reason });
          break;
        }
        case 'meet':
          this.personal({
            speciesId: whose(g.speciesId),
            kind: 'stage',
            ring: 2,
            stay: 'waiting',
            bound: bound || undefined,
          });
          break;
        case 'seed':
          this.s.seedBox.push({
            id: `s${(this.s.nextUid++).toString(36)}`,
            speciesId: whose(g.speciesId),
            meters: g.meters,
            ...(bound ? { bound: true } : {}),
          });
          break;
        case 'pot':
          if (this.s.pots.length < BALANCE.garden.maxPots) this.s.pots.push({ id: this.s.pots.length + 1, seed: null });
          else this.wallet('buttons', BALANCE.reward.potOverflowButtons, reason);
          break;
        case 'pass':
          this.s.passDays += g.days;
          break;
      }
    }
  }

  // -------------------------------------------------------------- personal spawns

  /** Is there a place next to the player for somebody who wants to wait? */
  hasWaitingRoom(): boolean {
    return this.s.personal.filter((p) => p.kind !== 'stage' && isWaiting(p)).length < BALANCE.spawn.maxWaiting;
  }

  /**
   * Places a creature next to the player. Those who pass by make room for others, those who wait never have to.
   * Returns null when there is no room. Gifts of a stage always find a place.
   */
  personal(spec: {
    speciesId: SpeciesId;
    kind: SpawnKind;
    ring: Ring;
    /** passing = some minutes, waiting = as long as it takes. */
    stay: 'passing' | 'waiting';
    prismatic?: boolean;
    size?: PersonalSpawn['size'];
    mistShare?: number;
    stageId?: string;
    atHome?: true;
    bound?: true | undefined;
    /** For somebody who was here before. */
    number?: number;
  }): PersonalSpawn | null {
    const s = this.s;
    const waits = spec.stay === 'waiting';
    if (spec.kind !== 'stage') {
      if (waits && !this.hasWaitingRoom()) return null;
      const here = s.personal.filter((p) => p.kind !== 'stage');
      if (here.length >= BALANCE.spawn.maxPersonal) {
        const passing = here.filter((p) => !isWaiting(p));
        if (!passing.length) return null;
        const oldest = passing.reduce((a, b) => (a.bornAt <= b.bornAt ? a : b));
        s.personal = s.personal.filter((p) => p.id !== oldest.id);
      }
    }
    const n = spec.number ?? s.nextUid++;
    const spawn: PersonalSpawn = {
      id: `p${n.toString(36)}`,
      speciesId: spec.speciesId,
      kind: spec.kind,
      ring: spec.ring,
      prismatic: spec.prismatic ?? false,
      size: spec.size ?? 'normal',
      placeSeed: hash32(s.id, 'place', n),
      bornAt: this.now,
      expiresAt: this.now + (waits ? BALANCE.spawn.waitDays * DAY : BALANCE.spawn.walkByMinutes * MINUTE),
      ...(spec.mistShare !== undefined ? { mistShare: spec.mistShare } : {}),
      ...(spec.stageId ? { stageId: spec.stageId } : {}),
      ...(spec.atHome ? { atHome: true } : {}),
      ...(spec.bound ? { bound: true } : {}),
    };
    s.personal.push(spawn);
    this.events.push({ type: 'personal.spawn', id: spawn.id, speciesId: spawn.speciesId, kind: spawn.kind });
    return spawn;
  }
}
