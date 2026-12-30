/** The exact form of every command that a phone may send. Whether it is allowed right now is decided by the rules. */
import type { Command, SafetySettings } from '@game/core';
import {
  AGE_BANDS,
  AIDS,
  BALANCE,
  BODY_SIZES,
  COSMETIC_SLOTS,
  ELEMENTS,
  HAIR_COLORS,
  HAIR_STYLES,
  MOODS,
  SKIN_TONES,
  WALK_MODES,
} from '@game/core';
import { z } from 'zod';

export type ClientCommand = Exclude<Command, { type: `sys.${string}` }>;
type ClientType = ClientCommand['type'];
type Of<T extends ClientType> = Extract<ClientCommand, { type: T }>;

/** Id of content or of something inside the state. */
const id = z.string().min(1).max(80);
const count = z.number().int().min(0).max(1_000_000_000);
const keysOf = <T extends object>(table: T) =>
  z.enum(Object.keys(table) as [keyof T & string, ...Array<keyof T & string>]);

export const avatarSchema = z.strictObject({
  body: z.enum(BODY_SIZES),
  skin: keysOf(SKIN_TONES),
  hair: z.enum(HAIR_STYLES),
  hairColor: keysOf(HAIR_COLORS),
  aid: z.enum(AIDS),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
});

/** Values are clamped by the rules; here only the form counts. */
export const safetySchema = z.strictObject({
  radiusM: z.number(),
  quietFrom: z.number(),
  quietTo: z.number(),
  dailyMinutes: z.number(),
  outingMinutes: z.number(),
  modes: z.strictObject({ gps: z.boolean(), steps: z.boolean(), stroll: z.boolean() }),
  requireHandshake: z.boolean(),
  gentle: z.boolean(),
  purchases: z.enum(['off', 'on']),
  monthlyCapCents: z.number(),
  trading: z.enum(['family', 'approved', 'off']),
}) satisfies z.ZodType<SafetySettings>;

const ring = z.union([z.literal(0), z.literal(1), z.literal(2)]);
const mode = z.enum(WALK_MODES);
const lane = z
  .number()
  .int()
  .min(0)
  .max(BALANCE.match.maxLanes - 1);
const hearts = z.number().int().min(0).max(BALANCE.creature.hearts.length);
const timing = z.number();
const matchAction = z.discriminatedUnion('do', [
  z.strictObject({ lane, do: z.literal('cheer'), timing }),
  z.strictObject({ lane, do: z.literal('special'), timing }),
  z.strictObject({ lane, do: z.literal('swap'), to: z.number().int().min(0).max(5) }),
  z.strictObject({ lane, do: z.literal('snack') }),
  z.strictObject({ lane, do: z.literal('guard'), timing }),
]);

const object = <T extends ClientType, S extends z.ZodRawShape>(type: T, shape: S) =>
  z.strictObject({ type: z.literal(type), ...shape });

export const commandSchemas = {
  tick: object('tick', { activeMs: z.number() }),
  'outing.start': object('outing.start', { together: z.boolean() }),
  'outing.end': object('outing.end', {}),
  'outing.extend': object('outing.extend', {}),
  walk: object('walk', { meters: z.number(), ms: z.number(), mode, ring }),
  'globe.place': object('globe.place', { flavour: count }),
  'purify.start': object('purify.start', {
    from: z.discriminatedUnion('kind', [
      z.strictObject({ kind: z.literal('wild'), slot: count, window: count, ring }),
      z.strictObject({ kind: z.literal('personal'), id }),
    ]),
    mode,
  }),
  'purify.feeling': object('purify.feeling', { guess: z.enum(MOODS) }),
  'purify.round': object('purify.round', { charm: z.enum(ELEMENTS), treat: id.optional(), score: z.number() }),
  'purify.seal': object('purify.seal', { quality: z.number(), duet: z.boolean().optional() }),
  'purify.leave': object('purify.leave', {}),
  'well.open': object('well.open', {
    at: z.discriminatedUnion('kind', [
      z.strictObject({ kind: z.literal('map'), slot: count }),
      z.strictObject({ kind: z.literal('walkby') }),
    ]),
  }),
  'creature.buddy': object('creature.buddy', { uid: id.nullable() }),
  'creature.team': object('creature.team', { uids: z.array(id).max(10) }),
  'creature.feed': object('creature.feed', { uid: id, item: id }),
  'creature.level': object('creature.level', { uid: id }),
  'creature.glowup': object('creature.glowup', { uid: id, together: z.boolean().optional() }),
  'creature.release': object('creature.release', { uids: z.array(id).max(500) }),
  'creature.rename': object('creature.rename', { uid: id, nickname: z.string().max(100) }),
  'creature.favourite': object('creature.favourite', { uid: id, on: z.boolean() }),
  'pot.plant': object('pot.plant', { pot: count, item: id.optional(), seedId: id.optional() }),
  'pot.open': object('pot.open', { pot: count }),
  'item.use': object('item.use', { item: id, guest: id.optional() }),
  'quest.claim': object('quest.claim', { id }),
  'quest.swap': object('quest.swap', { id }),
  'stage.bonus': object('stage.bonus', { stage: id }),
  'realm.select': object('realm.select', { realm: id }),
  'realm.introSeen': object('realm.introSeen', { realm: id }),
  'match.finish': object('match.finish', {
    stage: id,
    seed: z.number().int().min(0).max(0xffffffff),
    actions: z.array(matchAction).max(BALANCE.match.maxActions),
    hearts: z.array(hearts).max(BALANCE.creature.teamSize).optional(),
  }),
  talk: object('talk', { speciesId: id }),
  'shop.buy': object('shop.buy', { offer: id }),
  'wardrobe.equip': object('wardrobe.equip', { slot: z.enum(COSMETIC_SLOTS), id: id.nullable() }),
  'profile.update': object('profile.update', {
    patch: z.strictObject({
      nickname: z.string().max(60).optional(),
      avatar: avatarSchema.optional(),
      locale: z.string().max(10).optional(),
      helper: z.enum(['little', 'classic', 'explorer']).optional(),
      ageBand: z.enum(AGE_BANDS).optional(),
    }),
  }),
  'starter.choose': object('starter.choose', { speciesId: id }),
  flag: object('flag', { key: z.string().max(80), value: z.number() }),
  'safety.update': object('safety.update', { patch: safetySchema.partial() }),
} satisfies { [T in ClientType]: z.ZodType<Of<T>> };

/** Compile-time alarm: names a command here when core gave it a new field that this file does not know. */
type Forgotten = {
  [T in ClientType]: Exclude<keyof Of<T>, keyof z.infer<(typeof commandSchemas)[T]>> extends never ? never : T;
}[ClientType];
const nothingForgotten: [Forgotten] extends [never] ? true : Forgotten = true;
void nothingForgotten;

type SystemType = Exclude<Command['type'], ClientType>;
const SYSTEM: Readonly<Record<SystemType, true>> = {
  'sys.match': true,
  'sys.family': true,
  'sys.seeds': true,
  'sys.grant': true,
  'sys.trade': true,
  'sys.purchase': true,
  'sys.revoke': true,
};
/** What a phone has typed there reaches people who read it: only our own words, so that nobody can write to them. */
export const systemName = (type: string): string => (Object.hasOwn(SYSTEM, type) ? type : 'sys.unknown');

export type ReadCommand = { ok: true; cmd: ClientCommand } | { ok: false; why: 'unknown' | 'system' | 'malformed' };

/** Never throws, so that one bad command does not hold back the others of a request. */
export function readCommand(value: unknown): ReadCommand {
  const type = (value as { type?: unknown } | null)?.type;
  if (typeof type !== 'string') return { ok: false, why: 'malformed' };
  if (type.startsWith('sys.')) return { ok: false, why: 'system' };
  if (!Object.hasOwn(commandSchemas, type)) return { ok: false, why: 'unknown' };
  const parsed = commandSchemas[type as ClientType].safeParse(value);
  return parsed.success ? { ok: true, cmd: parsed.data as ClientCommand } : { ok: false, why: 'malformed' };
}
