/** Everything a family does with the friends it already has. */

import { BALANCE } from '../balance.ts';
import type { CommandOf } from '../commands.ts';
import { glowUpCheck, levelCost, levelLimit, markAlbum } from '../creature.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
import { cleanPetName } from '../nicknames.ts';
import { owned } from './guards.ts';

const C = BALANCE.creature;

export function creatureBuddy(g: Engine, cmd: CommandOf<'creature.buddy'>): void {
  if (cmd.uid !== null) owned(g, cmd.uid);
  g.s.buddy = cmd.uid;
}

export function creatureTeam(g: Engine, cmd: CommandOf<'creature.team'>): void {
  const uids = [...new Set(cmd.uids)];
  if (uids.length > C.teamSize) fail('invalid', 'A team has three friends');
  for (const uid of uids) owned(g, uid);
  g.s.team = uids;
}

export function creatureFeed(g: Engine, cmd: CommandOf<'creature.feed'>): void {
  const c = owned(g, cmd.uid);
  if (g.item(cmd.item).kind !== 'treat') fail('invalid', 'Only treats can be offered');
  const today = g.s.day.dayKey;
  const fed = c.fedDay === today ? (c.fedCount ?? 0) : 0;
  if (fed >= C.feedPerDay) fail('dailyCap', 'It is full and happy');
  g.take(cmd.item);
  c.fedDay = today;
  c.fedCount = fed + 1;
  const favourite = g.species(c.speciesId).treat === cmd.item;
  g.emit({ type: 'fed', uid: c.uid, item: cmd.item, favourite });
  g.love(c.uid, favourite ? C.loveFavourite : C.loveFeed);
}

export function creatureLevel(g: Engine, cmd: CommandOf<'creature.level'>): void {
  const c = owned(g, cmd.uid);
  if (c.level >= C.maxLevel) fail('lifetimeCap', 'It cannot shine any brighter');
  if (c.level >= levelLimit(g.s.level)) fail('locked', 'Reach a higher keeper level first');
  const cost = levelCost(c.level);
  g.wallet('thread', -cost.thread, 'level');
  g.wallet('buttons', -cost.buttons, 'level');
  c.level++;
  g.emit({ type: 'creature.level', uid: c.uid, level: c.level });
}

export function creatureGlowUp(g: Engine, cmd: CommandOf<'creature.glowup'>): void {
  const { s, c } = g;
  const creature = owned(g, cmd.uid);
  const check = glowUpCheck(s, creature, c, g.ctx, !!cmd.together);
  need(check, 'invalid', 'It is already exactly right');
  if (!check.ready || c.live.disabledSpecies.includes(check.glowUp.to)) fail('notReady', 'Not yet');
  const from = creature.speciesId;
  g.wallet('thread', -check.glowUp.thread, 'glowup');
  if (check.glowUp.item) g.take(check.glowUp.item);
  creature.speciesId = g.species(check.glowUp.to).id;
  creature.sinceGlowUp = 0;
  s.stats.glowUps++;
  g.xp(BALANCE.xp.glowUp);
  const isNew = markAlbum(s, creature.speciesId, g.now, creature.prismatic);
  if (isNew) g.earn('buttons', BALANCE.reward.newPageButtons, 'newPage');
  g.emit({ type: 'glowup', uid: creature.uid, from, to: creature.speciesId, isNew });
  if (!cmd.together) return;
  s.stats.together++;
  g.emit({ type: 'together', what: 'glowup' });
}

export function creatureRelease(g: Engine, cmd: CommandOf<'creature.release'>): void {
  const { s } = g;
  const uids = [...new Set(cmd.uids)];
  if (!uids.length) fail('invalid', 'Choose at least one');
  let thread = 0;
  for (const uid of uids) {
    const c = owned(g, uid);
    if (c.favourite || s.buddy === uid || s.team.includes(uid)) fail('forbidden', 'It is too close to your heart');
    thread += C.releaseThread[g.species(c.speciesId).rarity] + (c.level - 1) * C.releasePerLevel;
    delete s.creatures[uid];
  }
  if (!Object.keys(s.creatures).length) fail('forbidden', 'Someone has to stay with you');
  g.wallet('thread', thread, 'release');
  g.emit({ type: 'released', count: uids.length, thread });
}

export function creatureRename(g: Engine, cmd: CommandOf<'creature.rename'>): void {
  const c = owned(g, cmd.uid);
  const name = cleanPetName(cmd.nickname);
  if (name === null) fail('invalid', 'Up to 14 letters');
  if (name) c.nickname = name;
  else delete c.nickname;
}

export function creatureFavourite(g: Engine, cmd: CommandOf<'creature.favourite'>): void {
  owned(g, cmd.uid).favourite = !!cmd.on;
}

/** Talking is always welcome; only the first few talks of a day are rewarded. */
export function talk(g: Engine, cmd: CommandOf<'talk'>): void {
  const { s } = g;
  const entry = Object.hasOwn(s.album, cmd.speciesId) ? s.album[cmd.speciesId] : undefined;
  if (!entry?.purified) return fail('notFound', 'You have not met this one yet');
  if (entry.talked) fail('alreadyClaimed', 'You already talked about this one');
  entry.talked = true;
  s.stats.together++;
  if (s.outing) s.outing.talks++;
  if (s.day.talks < BALANCE.reward.talksPerDay) {
    g.earn('buttons', BALANCE.reward.talkButtons, 'talk');
    g.xp(BALANCE.xp.talk);
    const mine = Object.values(s.creatures).filter((c) => c.speciesId === cmd.speciesId);
    if (mine.length) g.love(mine.reduce((a, b) => (a.metAt >= b.metAt ? a : b)).uid, C.loveTalk);
  }
  s.day.talks++;
  g.emit({ type: 'together', what: 'talk' });
}
