/**
 * The authored texts in other languages. English lives next to the data; every other language is a folder with
 * the same ids (es/<globe>.ts, es/<festival>.ts, es/shared.ts). A missing text falls back to English.
 */
import type { RawContent, Species, StoryBeat } from '@game/core';

export interface CreatureText {
  /** Only when the pun is lost otherwise. Names are the same everywhere by default. */
  name?: string;
  moment: string;
  mischief: string;
  gift: string;
  /** Why its own soft spot helps. Only for those who have one. */
  wish?: string;
  askTogether: string;
  /** Name of the signature trick. */
  trick: string;
}
export interface StageText {
  title: string;
  /** One line per story bubble, in the same order. */
  intro?: string[];
  outro?: string[];
  /** Name of the Cheer-Off. */
  match?: string;
}
export interface GlobeText {
  name: string;
  tagline: string;
  description: string;
  wellName: string;
  intro: string[];
  outro: string[];
  stages: Record<string, StageText>;
  creatures: Record<string, CreatureText>;
}
export interface TaskText {
  title: string;
  text: string;
}
export interface FestivalText {
  name: string;
  tagline: string;
  description: string;
  quests: Record<string, TaskText>;
  creatures: Record<string, CreatureText>;
}
export interface SharedText {
  items: Record<string, { name: string; plural: string; description: string }>;
  cosmetics: Record<string, { name: string; description: string }>;
  offers: Record<string, { name: string; description: string }>;
  quests: Record<string, TaskText>;
  seedPools: Record<string, string>;
}
export interface ContentTranslation {
  globes: Record<string, GlobeText>;
  festivals: Record<string, FestivalText>;
  shared: SharedText;
}

const beats = (source: StoryBeat[] | undefined, texts: string[] | undefined): StoryBeat[] | undefined =>
  source?.map((beat, i) => ({ ...beat, text: texts?.[i] ?? beat.text }));

const creature = (s: Species, t: CreatureText | undefined): Species =>
  t
    ? {
        ...s,
        name: t.name ?? s.name,
        moment: t.moment,
        mischief: t.mischief,
        gift: t.gift,
        askTogether: t.askTogether,
        ...(s.softSpot ? { softSpot: { ...s.softSpot, because: t.wish ?? s.softSpot.because } } : {}),
        trick: { ...s.trick, name: t.trick },
      }
    : s;

/** The same data with the texts of another language. */
export function translateContent(raw: RawContent, t: ContentTranslation): RawContent {
  const creatures = new Map<string, CreatureText>();
  for (const part of [...Object.values(t.globes), ...Object.values(t.festivals)]) {
    for (const [id, text] of Object.entries(part.creatures)) creatures.set(id, text);
  }
  return {
    ...raw,
    species: raw.species.map((s) => creature(s, creatures.get(s.id))),
    items: raw.items.map((x) => ({ ...x, ...t.shared.items[x.id] })),
    cosmetics: raw.cosmetics.map((x) => ({ ...x, ...t.shared.cosmetics[x.id] })),
    // A look in the shop has the name of the look.
    offers: raw.offers.map((x) => {
      const only = x.grants.length === 1 && x.grants[0]!.type === 'cosmetic' ? t.shared.cosmetics[x.grants[0]!.id] : undefined;
      return { ...x, ...only, ...t.shared.offers[x.id] };
    }),
    quests: raw.quests.map((x) => ({ ...x, ...t.shared.quests[x.id] })),
    seedPools: raw.seedPools.map((x) => ({ ...x, name: t.shared.seedPools[x.id] ?? x.name })),
    realms: raw.realms.map((r) => {
      const g = t.globes[r.id];
      if (!g) return r;
      return {
        ...r,
        name: g.name,
        tagline: g.tagline,
        description: g.description,
        wellName: g.wellName,
        intro: beats(r.intro, g.intro)!,
        outro: beats(r.outro, g.outro)!,
        stages: r.stages.map((stage) => {
          const s = g.stages[stage.id];
          if (!s) return stage;
          const intro = beats(stage.intro, s.intro);
          const outro = beats(stage.outro, s.outro);
          return {
            ...stage,
            title: s.title,
            ...(intro ? { intro } : {}),
            ...(outro ? { outro } : {}),
            ...(stage.match ? { match: { ...stage.match, name: s.match ?? stage.match.name } } : {}),
          };
        }),
      };
    }),
    events: raw.events.map((e) => {
      const f = t.festivals[e.id];
      if (!f) return e;
      return {
        ...e,
        name: f.name,
        tagline: f.tagline,
        description: f.description,
        quests: e.quests.map((q) => ({ ...q, ...f.quests[q.id] })),
      };
    }),
  };
}

/** What a language still lacks, as readable lines. Used by content:check. */
export function missingTexts(raw: RawContent, t: ContentTranslation): string[] {
  const out: string[] = [];
  const need = (where: string, has: boolean): void => {
    if (!has) out.push(where);
  };
  const same = (where: string, source: unknown[] | undefined, texts: unknown[] | undefined): void => {
    if ((source?.length ?? 0) !== (texts?.length ?? 0)) out.push(`${where}: ${texts?.length ?? 0} lines instead of ${source?.length ?? 0}`);
  };
  for (const s of raw.species) {
    const home = s.realm === 'festival' ? t.festivals[s.eventId!] : t.globes[s.realm];
    need(`creature ${s.id}`, !!home?.creatures[s.id]);
    need(`creature ${s.id} wish`, !s.softSpot || !!home?.creatures[s.id]?.wish);
  }
  for (const r of raw.realms) {
    const g = t.globes[r.id];
    need(`globe ${r.id}`, !!g);
    if (!g) continue;
    same(`globe ${r.id} intro`, r.intro, g.intro);
    same(`globe ${r.id} outro`, r.outro, g.outro);
    for (const stage of r.stages) {
      const s = g.stages[stage.id];
      need(`stage ${stage.id}`, !!s);
      if (!s) continue;
      same(`stage ${stage.id} intro`, stage.intro, s.intro);
      same(`stage ${stage.id} outro`, stage.outro, s.outro);
      need(`stage ${stage.id} match name`, !stage.match || !!s.match);
    }
  }
  for (const e of raw.events) {
    const f = t.festivals[e.id];
    need(`festival ${e.id}`, !!f);
    for (const q of e.quests) need(`quest ${q.id}`, !!f?.quests[q.id]);
  }
  for (const x of raw.items) need(`item ${x.id}`, !!t.shared.items[x.id]);
  for (const x of raw.cosmetics) need(`cosmetic ${x.id}`, !!t.shared.cosmetics[x.id]);
  for (const x of raw.quests) need(`quest ${x.id}`, !!t.shared.quests[x.id]);
  for (const x of raw.seedPools) need(`seed pool ${x.id}`, !!t.shared.seedPools[x.id]);
  for (const x of raw.offers) {
    const isLook = x.grants.length === 1 && x.grants[0]!.type === 'cosmetic';
    need(`offer ${x.id}`, isLook || !!t.shared.offers[x.id]);
  }
  return out;
}

/** The file of a language in which such a line has to be written: "creature fortling wish" -> "cozy-hollow.ts". */
export function fileOf(raw: RawContent, where: string): string {
  const [kind, id = ''] = where.split(/[ :]/);
  const creature = raw.species.find((s) => s.id === id);
  const home: Record<string, string | undefined> = {
    globe: id,
    festival: id,
    creature: creature?.eventId ?? creature?.realm,
    stage: raw.realms.find((r) => r.stages.some((s) => s.id === id))?.id,
    quest: raw.events.find((e) => e.quests.some((q) => q.id === id))?.id,
  };
  return `${home[kind!] ?? 'shared'}.ts`;
}
