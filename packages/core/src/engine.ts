/** Shared helpers for the command handlers: money, items, xp, events and quest progress. */
import type { ElementId, ItemId, Ring, SpeciesId } from './ids.ts';
import type { BoostStat, GameContent, Grant, ItemDef, Species } from './content-types.ts';
import type { Ctx, GameEvent } from './commands.ts';
import type { PersonalSpawn, PlayerState, SpawnKind } from './state.ts';
import { BALANCE } from './balance.ts';
import { addCreature, heartsOf, markAlbum } from './creature.ts';
import { fail, need } from './errors.ts';
import { gainFrom, targetOf } from './objectives.ts';
import { lightCap, xpToNext } from './player.ts';
import { questDone } from './quests.ts';
import { Rng, hash32 } from './rng.ts';
import { stageProgress } from './saga.ts';
import { DAY } from './time.ts';

export class Engine {
  /** Draft of the player. Handlers change it freely. */
  readonly s: PlayerState;
  readonly c: GameContent;
  readonly ctx: Ctx;
  readonly events: GameEvent[] = [];

  constructor(state: PlayerState, ctx: Ctx) {
    this.s = state;
    this.c = ctx.content;
    this.ctx = ctx;
  }

  get now(): number {
    return this.ctx.now;
  }

  // -------------------------------------------------------------- randomness and lookups

  /** A new generator for one decision. Both sides draw the same numbers in the same order. */
  rng(label: string): Rng {
    return new Rng(hash32(this.s.id, this.s.rng++, label));
  }

  species(id: SpeciesId): Species {
    const s = this.c.speciesById.get(id);
    need(s, 'notFound', `Unknown species ${id}`);
    return s;
  }

  item(id: ItemId): ItemDef {
    const i = this.c.itemById.get(id);
    need(i, 'notFound', `Unknown item ${id}`);
    return i;
  }

  // -------------------------------------------------------------- events and goals

  /** Records a fact and moves every goal that cares about it. */
  emit(e: GameEvent): void {
    this.events.push(e);
    this.advance(e);
  }

  private advance(e: GameEvent): void {
    const s = this.s;
    for (const q of [...s.quests.daily, ...s.quests.weekly, ...Object.values(s.quests.events).flat()]) {
      if (q.claimed) continue;
      const gain = gainFrom(q.objective, e, s, this.c);
      if (gain <= 0) continue;
      const before = questDone(q);
      const target = targetOf(q.objective);
      q.progress = Math.min(target, q.progress + gain);
      this.events.push({ type: 'quest.progress', id: q.id, progress: q.progress, target });
      if (!before && questDone(q)) this.events.push({ type: 'quest.done', id: q.id });
    }
    this.advanceStages(e);
  }

  private advanceStages(e: GameEvent): void {
    const realm = this.c.realmById.get(this.s.realm);
    const progress = this.s.realms[this.s.realm];
    if (!realm || !progress) return;
    for (let i = 0; i <= progress.stage && i < realm.stages.length; i++) {
      const def = realm.stages[i]!;
      const p = stageProgress(progress, def);
      let moved = false;
      const push = (list: typeof def.goals, values: number[]): void => {
        list.forEach((o, k) => {
          const target = targetOf(o);
          const gain = (values[k] ?? 0) < target ? gainFrom(o, e, this.s, this.c) : 0;
          if (gain > 0) {
            values[k] = Math.min(target, (values[k] ?? 0) + gain);
            moved = true;
          }
        });
      };
      if (!p.cleared) push(def.goals, p.goals);
      if (def.bonus && p.stars < 3) push(def.bonus, p.bonus);
      if (moved) {
        this.events.push({ type: 'stage.progress', stage: def.id });
        this.settleStage(i);
      }
    }
  }

  /** Clears a stage when all goals are met and hands out stars. */
  settleStage(index: number): void {
    const s = this.s;
    const realm = this.c.realmById.get(s.realm)!;
    const progress = s.realms[s.realm]!;
    const def = realm.stages[index]!;
    const p = stageProgress(progress, def);
    if (!p.cleared && index === progress.stage && def.goals.every((o, k) => (p.goals[k] ?? 0) >= targetOf(o))) {
      p.cleared = true;
      progress.stage = index + 1;
      this.events.push({ type: 'stage.cleared', stage: def.id, realm: realm.id, grants: def.rewards });
      this.grant(def.rewards, `stage:${def.id}`);
      this.xp(def.kind === 'guardian' ? BALANCE.xp.guardian : BALANCE.xp.stage);
      if (progress.stage >= realm.stages.length && !progress.cleared) this.clearRealm();
    }
    if (p.cleared) {
      const bonus = def.bonus ?? [];
      const stars = (1 + bonus.filter((o, k) => (p.bonus[k] ?? 0) >= targetOf(o)).length) as 1 | 2 | 3;
      // stages without bonus goals give all stars at once
      const total = (bonus.length === 0 ? 3 : bonus.length === 1 && stars === 2 ? 3 : stars) as 1 | 2 | 3;
      if (total > p.stars) {
        p.stars = total;
        this.events.push({ type: 'stage.star', stage: def.id, stars: total });
      }
    }
  }

  private clearRealm(): void {
    const s = this.s;
    const progress = s.realms[s.realm]!;
    progress.cleared = true;
    progress.clearedAt = this.now;
    const next = this.c.realms.find((r) => r.unlockAfter === s.realm);
    if (next) (s.realms[next.id] ??= { unlocked: false, stage: 0, stages: {}, cleared: false, introSeen: false }).unlocked = true;
    this.events.push({ type: 'realm.cleared', realm: s.realm, ...(next ? { next: next.id } : {}) });
  }

  // -------------------------------------------------------------- wallet, bag, light, xp

  boost(stat: BoostStat): number {
    let m = 1;
    for (const b of this.s.boosts) if (b.stat === stat && b.until > this.now) m = Math.max(m, b.multiplier);
    const live = this.c.live.multipliers;
    if (stat === 'light') m *= live.light;
    if (stat === 'xp') m *= live.xp;
    return m;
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
    const m = currency === 'thread' ? this.boost('thread') : this.c.live.multipliers.buttons;
    this.wallet(currency, amount * m, reason);
  }

  give(id: ItemId, qty: number): void {
    this.item(id);
    this.s.bag[id] = (this.s.bag[id] ?? 0) + qty;
    this.events.push({ type: 'item', id, qty });
  }

  take(id: ItemId, qty = 1): void {
    const have = this.s.bag[id] ?? 0;
    if (have < qty) fail('notEnoughItems', `Not enough ${id}`);
    if (have === qty) delete this.s.bag[id];
    else this.s.bag[id] = have - qty;
    this.events.push({ type: 'item', id, qty: -qty });
  }

  /** Counts a use against a daily cap. */
  useDaily(key: string, cap: number | undefined): void {
    if (cap === undefined) return;
    const used = this.s.day.uses[key] ?? 0;
    if (used >= cap) fail('dailyCap', 'That is enough for today');
    this.s.day.uses[key] = used + 1;
  }

  light(amount: number, reason: Extract<GameEvent, { type: 'light' }>['reason']): void {
    const cap = lightCap(this.s, this.now);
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
      const grants: Grant[] = [
        { type: 'buttons', amount: BALANCE.reward.levelButtons },
        ...this.c.cosmetics
          .filter((x) => x.source === 'level' && x.unlockLevel === s.level)
          .map((x): Grant => ({ type: 'cosmetic', id: x.id })),
      ];
      this.events.push({ type: 'level.up', level: s.level, grants });
      this.grant(grants, `level:${s.level}`);
    }
  }

  // -------------------------------------------------------------- friendship

  love(uid: string, amount: number): void {
    const c = this.s.creatures[uid];
    if (!c) return;
    const before = heartsOf(c.love);
    const gain = Math.round(amount * this.boost('hearts'));
    c.love = Math.min(BALANCE.creature.hearts[BALANCE.creature.hearts.length - 1]!, c.love + gain);
    const hearts = heartsOf(c.love);
    this.emit({ type: 'love', uid, amount: gain, hearts, heartUp: hearts > before });
  }

  // -------------------------------------------------------------- rewards

  /** Applies any list of rewards. `bound` marks creatures that came from the store. */
  grant(grants: readonly Grant[], reason: string, bound = false): void {
    for (const g of grants) {
      switch (g.type) {
        case 'item':
          this.give(g.id, g.qty);
          break;
        case 'buttons':
          this.wallet('buttons', g.amount, reason);
          break;
        case 'thread':
          this.wallet('thread', g.amount, reason);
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
          const creature = addCreature(this.s, {
            speciesId: this.species(g.speciesId).id,
            origin: 'gift',
            realm: this.s.realm,
            now: this.now,
            bound,
          });
          const isNew = markAlbum(this.s, g.speciesId, this.now, false);
          this.emit({ type: 'creature.joined', creature: { ...creature }, isNew, reason });
          break;
        }
        case 'meet':
          this.personal({ speciesId: this.species(g.speciesId).id, kind: 'stage', ring: 2, minutes: BALANCE.spawn.meetDays * 24 * 60 });
          break;
        case 'seed':
          this.s.seedBox.push({
            id: `s${(this.s.nextUid++).toString(36)}`,
            speciesId: this.species(g.speciesId).id,
            meters: g.meters,
            ...(bound ? { bound: true } : {}),
          });
          break;
        case 'pot':
          if (this.s.pots.length < BALANCE.garden.maxPots) this.s.pots.push({ id: this.s.pots.length + 1, seed: null });
          else this.wallet('buttons', 100, reason);
          break;
        case 'pass':
          this.s.passUntil = Math.max(this.s.passUntil, this.now) + g.days * DAY;
          break;
      }
    }
  }

  // -------------------------------------------------------------- personal spawns

  personal(spec: {
    speciesId: SpeciesId;
    kind: SpawnKind;
    ring: Ring;
    minutes: number;
    prismatic?: boolean;
    size?: PersonalSpawn['size'];
    mistShare?: number;
    stageId?: string;
  }): PersonalSpawn {
    const s = this.s;
    const waiting = s.personal.filter((p) => p.kind !== 'stage');
    if (spec.kind !== 'stage' && waiting.length >= BALANCE.spawn.maxPersonal) {
      const oldest = waiting.reduce((a, b) => (a.bornAt <= b.bornAt ? a : b));
      s.personal = s.personal.filter((p) => p.id !== oldest.id);
    }
    const n = s.nextUid++;
    const spawn: PersonalSpawn = {
      id: `p${n.toString(36)}`,
      speciesId: spec.speciesId,
      kind: spec.kind,
      ring: spec.ring,
      prismatic: spec.prismatic ?? false,
      size: spec.size ?? 'normal',
      placeSeed: hash32(s.id, 'place', n),
      bornAt: this.now,
      expiresAt: this.now + spec.minutes * 60_000,
      ...(spec.mistShare !== undefined ? { mistShare: spec.mistShare } : {}),
      ...(spec.stageId ? { stageId: spec.stageId } : {}),
    };
    s.personal.push(spawn);
    this.events.push({ type: 'personal.spawn', id: spawn.id, speciesId: spawn.speciesId, kind: spawn.kind });
    return spawn;
  }

  /** Mastery points of a charm; announces a new level. */
  practise(element: ElementId, points: number): void {
    const t = BALANCE.mastery.thresholds;
    const levelOf = (p: number): number => t.filter((x) => p >= x).length;
    const before = levelOf(this.s.charms[element]);
    this.s.charms[element] += points;
    const after = levelOf(this.s.charms[element]);
    if (after > before) this.events.push({ type: 'charm.mastery', element, level: after });
  }
}

export const masteryLevel = (points: number): number => BALANCE.mastery.thresholds.filter((x) => points >= x).length;
