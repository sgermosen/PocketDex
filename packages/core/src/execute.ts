/**
 * The reducer. execute(state, command, ctx) returns a new state and the facts that happened.
 * It is pure and deterministic: the app runs it instantly, the server runs it again and its result counts.
 * The rules themselves are in rules/, one file per theme.
 */

import { produce } from 'immer';
import type { Command, Ctx, GameEvent, Result } from './commands.ts';
import { isSystemCommand } from './commands.ts';
import { Engine } from './engine.ts';
import { fail, GameError } from './errors.ts';
import { rollCalendar } from './rules/calendar-roll.ts';
import * as friends from './rules/creatures.ts';
import * as mist from './rules/encounters.ts';
import * as garden from './rules/garden.ts';
import { itemUse } from './rules/items.ts';
import * as outings from './rules/outings.ts';
import * as profile from './rules/profile.ts';
import { questClaim, questSwap, sysFamily } from './rules/quest-board.ts';
import * as shop from './rules/shop.ts';
import * as stages from './rules/stages.ts';
import * as system from './rules/system.ts';
import { globePlace, walk } from './rules/walking.ts';
import { wellOpen } from './rules/wells.ts';
import type { PlayerState } from './state.ts';
import { isClock } from './time.ts';

/** Far above everything that a player can count to, with room for whatever one message brings. */
const NUMBERS_OF_THE_SERVER = 1e12;
const NUMBERS_PER_MESSAGE = 1e4;

export function execute(state: PlayerState, cmd: Command, ctx: Ctx): Result {
  if (!isClock(ctx) || (ctx.shownAt !== undefined && !isClock({ now: ctx.shownAt, tz: ctx.tz })))
    return { ok: false, error: 'invalid', message: 'This clock cannot be right' };
  let events: GameEvent[] = [];
  try {
    const next = produce(state, (draft) => {
      const engine = new Engine(draft as PlayerState, ctx);
      // What comes from somebody else may arrive while the player sleeps, or walks where no network is: it must neither
      // start the day for them nor end their outing, and the friends of that walk keep the names that the phone gave them
      if (isSystemCommand(cmd) || cmd.type === 'safety.update')
        engine.as(NUMBERS_OF_THE_SERVER + draft.seq * NUMBERS_PER_MESSAGE, () => run(engine, cmd));
      else {
        rollCalendar(engine, cmd.type === 'walk' ? cmd.ms : 0);
        run(engine, cmd);
      }
      draft.seq++;
      draft.updatedAt = ctx.now;
      // events may point at draft objects, which die with this function: detach them (they are plain data)
      events = JSON.parse(JSON.stringify(engine.events)) as GameEvent[];
    });
    return { ok: true, state: next, events };
  } catch (e) {
    if (e instanceof GameError) return { ok: false, error: e.code, message: e.message };
    // Input that no rule expected. A single broken command must neither stop the game nor the sync of a family.
    return { ok: false, error: 'unknown', message: e instanceof Error ? `${e.name}: ${e.message}` : 'Unknown problem' };
  }
}

function run(g: Engine, cmd: Command): void {
  switch (cmd.type) {
    case 'tick':
      return outings.tick(g, cmd);
    case 'outing.start':
      return outings.outingStart(g, cmd);
    case 'outing.end':
      return outings.finishOuting(g);
    case 'outing.extend':
      return outings.outingExtend(g);
    case 'walk':
      return walk(g, cmd);
    case 'globe.place':
      return globePlace(g, cmd);
    case 'purify.start':
      return mist.purifyStart(g, cmd);
    case 'purify.feeling':
      return mist.purifyFeeling(g, cmd);
    case 'purify.round':
      return mist.purifyRound(g, cmd);
    case 'purify.seal':
      return mist.purifySeal(g, cmd);
    case 'purify.leave':
      return mist.purifyLeave(g);
    case 'well.open':
      return wellOpen(g, cmd);
    case 'creature.buddy':
      return friends.creatureBuddy(g, cmd);
    case 'creature.team':
      return friends.creatureTeam(g, cmd);
    case 'creature.feed':
      return friends.creatureFeed(g, cmd);
    case 'creature.level':
      return friends.creatureLevel(g, cmd);
    case 'creature.glowup':
      return friends.creatureGlowUp(g, cmd);
    case 'creature.release':
      return friends.creatureRelease(g, cmd);
    case 'creature.rename':
      return friends.creatureRename(g, cmd);
    case 'creature.favourite':
      return friends.creatureFavourite(g, cmd);
    case 'talk':
      return friends.talk(g, cmd);
    case 'pot.plant':
      return garden.potPlant(g, cmd);
    case 'pot.open':
      return garden.potOpen(g, cmd);
    case 'item.use':
      return itemUse(g, cmd);
    case 'quest.claim':
      return questClaim(g, cmd);
    case 'quest.swap':
      return questSwap(g, cmd);
    case 'stage.bonus':
      return stages.stageBonus(g, cmd);
    case 'realm.select':
      return stages.realmSelect(g, cmd);
    case 'realm.introSeen':
      return stages.realmIntroSeen(g, cmd);
    case 'match.finish':
      return stages.matchFinish(g, cmd);
    case 'shop.buy':
      return shop.shopBuy(g, cmd);
    case 'wardrobe.equip':
      return shop.wardrobeEquip(g, cmd);
    case 'profile.update':
      return profile.profileUpdate(g, cmd);
    case 'starter.choose':
      return profile.starterChoose(g, cmd);
    case 'flag':
      return profile.setFlag(g, cmd);
    case 'safety.update':
      return profile.safetyUpdate(g, cmd);
    case 'sys.grant':
      return system.sysGrant(g, cmd);
    case 'sys.trade':
      return system.sysTrade(g, cmd);
    case 'sys.seeds':
      return system.sysSeeds(g, cmd);
    case 'sys.purchase':
      return shop.sysPurchase(g, cmd);
    case 'sys.revoke':
      return shop.sysRevoke(g, cmd);
    case 'sys.match':
      return stages.sysMatch(g, cmd);
    case 'sys.family':
      return sysFamily(g, cmd);
    default:
      return fail('unknown', `Unknown command ${String((cmd as { type?: unknown }).type)}`);
  }
}
