/** Who plays, the first friend, and the rules that a grown-up sets. */

import { BALANCE, KID_BANDS } from '../balance.ts';
import type { CommandOf } from '../commands.ts';
import { addCreature, markAlbum } from '../creature.ts';
import type { Engine } from '../engine.ts';
import { fail } from '../errors.ts';
import { isFlagKey, ONBOARDED_FLAG, STARTER_FLAG } from '../flags.ts';
import type { AgeBand } from '../ids.ts';
import { AGE_BANDS } from '../ids.ts';
import { dressedAs } from '../look.ts';
import { isNickname } from '../nicknames.ts';
import { clampSafety, defaultSafety, HELPERS, helperFor, isLocale } from '../player.ts';
import { refitWalks } from '../quests.ts';
import type { SafetySettings } from '../state.ts';
import { finite } from './guards.ts';

export function profileUpdate(g: Engine, cmd: CommandOf<'profile.update'>): void {
  const p = g.s.profile;
  const { nickname, avatar, locale, helper, ageBand } = cmd.patch;
  if (nickname !== undefined) {
    if (!isNickname(nickname)) fail('invalid', 'Choose one of the offered names');
    p.nickname = nickname;
  }
  if (avatar !== undefined) {
    const look = dressedAs(p.avatar, avatar);
    if (!look) return fail('invalid', 'Choose one of the offered looks');
    p.avatar = look;
  }
  if (locale !== undefined) {
    if (!isLocale(locale)) fail('invalid', 'Unknown language');
    p.locale = locale;
  }
  if (ageBand !== undefined && ageBand !== p.ageBand) changeAge(g, ageBand);
  if (helper !== undefined) {
    if (!HELPERS.includes(helper)) fail('invalid', 'Unknown helper mode');
    p.helper = helper;
  }
}

function changeAge(g: Engine, ageBand: AgeBand): void {
  const { s } = g;
  // a guest device may choose until the introduction is over; later only a grown-up can
  const starting = s.guest && !s.flags[ONBOARDED_FLAG];
  if (!g.ctx.parent && !starting) fail('parentOnly', 'Ask your grown-up');
  if (!AGE_BANDS.includes(ageBand)) fail('invalid', 'Unknown age');
  s.profile.ageBand = ageBand;
  s.profile.helper = helperFor(ageBand);
  s.safety = starting ? defaultSafety(ageBand) : safetyForAge(s.safety, ageBand);
  refitWalks(g.c, s);
}

/** Settings of another age. What a grown-up has chosen stays, and nothing gets looser by itself. */
function safetyForAge(old: SafetySettings, ageBand: AgeBand): SafetySettings {
  const usual = defaultSafety(ageBand);
  const kid = KID_BANDS.includes(ageBand);
  const { quietFrom, quietTo } = kid && old.quietFrom === old.quietTo ? usual : old;
  return {
    ...old,
    quietFrom,
    quietTo,
    radiusM: Math.min(old.radiusM, usual.radiusM),
    dailyMinutes: kid ? old.dailyMinutes || usual.dailyMinutes : usual.dailyMinutes,
    modes: { ...old.modes, gps: false },
    requireHandshake: old.requireHandshake || usual.requireHandshake,
    trading: old.trading === 'off' ? 'off' : usual.trading,
  };
}

export function starterChoose(g: Engine, cmd: CommandOf<'starter.choose'>): void {
  const { s, c } = g;
  if (s.flags[STARTER_FLAG]) fail('alreadyClaimed', 'You already have your first friend');
  if (!c.starters.includes(cmd.speciesId)) fail('invalid', 'Not one of the first friends');
  s.flags[STARTER_FLAG] = g.now;
  const { level, love } = BALANCE.creature.starter;
  const { id: speciesId } = g.species(cmd.speciesId);
  const creature = addCreature(s, {
    speciesId,
    origin: 'starter',
    realm: s.realm,
    now: g.now,
    level,
    love,
    bound: true,
  });
  s.buddy = creature.uid;
  const isNew = markAlbum(s, speciesId, g.now, false);
  g.emit({ type: 'creature.joined', creature: { ...creature }, isNew, reason: 'starter' });
}

/** Free markers for tips and seen dialogs. Reserved names belong to the rules. */
export function setFlag(g: Engine, cmd: CommandOf<'flag'>): void {
  const { flags } = g.s;
  const { key } = cmd;
  const value = finite(cmd.value, 'value');
  if (typeof key !== 'string' || !isFlagKey(key)) fail('forbidden', 'Reserved marker');
  // the end of the introduction also ends the free choice of the age
  if (key === ONBOARDED_FLAG && flags[key] && value <= 0) fail('forbidden', 'The introduction is over');
  if (flags[key] === undefined && Object.keys(flags).length >= BALANCE.limits.flags)
    fail('invalid', 'Too many markers');
  flags[key] = value;
}

export function safetyUpdate(g: Engine, cmd: CommandOf<'safety.update'>): void {
  if (!g.ctx.parent) fail('parentOnly', 'Ask your grown-up');
  const { s } = g;
  for (const key of ['radiusM', 'quietFrom', 'quietTo', 'dailyMinutes', 'outingMinutes', 'monthlyCapCents'] as const) {
    if (cmd.patch[key] !== undefined) finite(cmd.patch[key], key);
  }
  const merged = clampSafety({ ...s.safety, ...cmd.patch, modes: { ...s.safety.modes, ...cmd.patch.modes } });
  // the live map is for grown-ups only: store rules and our own promise
  if (s.profile.ageBand !== 'adult') merged.modes.gps = false;
  // tapping "Grown-up" at the start is no proof; an account with a confirmed address is a much better one
  if (merged.modes.gps && !s.safety.modes.gps && !g.ctx.confirmed) {
    fail('forbidden', 'The live map needs a family account with a confirmed address');
  }
  if (!merged.modes.steps && !merged.modes.gps) merged.modes.stroll = true;
  s.safety = merged;
}
