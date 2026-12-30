/**
 * Small builders so that an author only writes what is special about a creature. Album numbers, evolution
 * links, stats and thread costs are filled in here.
 */
import type {
  Daypart,
  ElementId,
  GlowUp,
  MoodId,
  Rarity,
  Ring,
  SealId,
  Species,
  TrickId,
} from '@game/core';

/** Where its strength lies. sturdy = much heart, bright = much glow, zippy = quick. */
export type Build = 'sturdy' | 'bright' | 'zippy' | 'balanced';

/** The texts and looks of one form. See docs/STORY_BIBLE.md, section 4. */
export interface FormDraft {
  id: string;
  name: string;
  moment: string;
  mischief: string;
  gift: string;
  askTogether: string;
  trick: [id: TrickId, name: string];
  tint: [main: string, accent: string];
  rarity?: Rarity;
  /** Overrides of the family defaults. */
  mood?: MoodId;
  seal?: SealId;
  element?: ElementId;
  treat?: string;
  ring?: Ring;
  daypart?: Daypart;
  build?: Build;
  /** Its own soft spot, and why. Not its element, not what that needs anyway, and not what that grumbles at. */
  wish?: [needs: ElementId, because: string];
  /** What the previous form needs to become this one. Defaults: 2 hearts, then 4 hearts. */
  needs?: { hearts?: number; thread?: number; item?: string; when?: GlowUp['when'] };
}

export interface FamilyTraits {
  element: ElementId;
  mood: MoodId;
  seal: SealId;
  /** Favourite treat, an item id from items.ts. */
  treat: string;
  ring?: Ring;
  daypart?: Daypart;
  build?: Build;
}

export type SpeciesDraft = Omit<Species, 'no' | 'realm' | 'eventId'>;

const SHARES: Record<Build, [heart: number, glow: number, zip: number]> = {
  sturdy: [0.43, 0.32, 0.25],
  bright: [0.31, 0.43, 0.26],
  zippy: [0.3, 0.31, 0.39],
  balanced: [0.34, 0.34, 0.32],
};
const RARITY_TOTAL: Record<Rarity, number> = { common: 150, uncommon: 180, rare: 215, epic: 250, legendary: 300 };

const stats = (rarity: Rarity, stage: 1 | 2 | 3, build: Build): Species['stats'] => {
  const total = RARITY_TOTAL[rarity] + (stage - 1) * 45;
  const [h, g, z] = SHARES[build];
  const fit = (v: number): number => Math.max(20, Math.min(120, Math.round(v * total)));
  return { heart: fit(h), glow: fit(g), zip: fit(z) };
};

const make = (
  t: FamilyTraits,
  f: FormDraft,
  line: string,
  stage: 1 | 2 | 3,
  rarity: Rarity,
  role?: Species['role'],
): SpeciesDraft => ({
  id: f.id,
  name: f.name,
  element: f.element ?? t.element,
  mood: f.mood ?? t.mood,
  seal: f.seal ?? t.seal,
  rarity,
  line,
  stage,
  ...(f.wish ? { softSpot: { needs: f.wish[0], because: f.wish[1] } } : {}),
  treat: f.treat ?? t.treat,
  ring: f.ring ?? t.ring ?? 0,
  ...(f.daypart ?? t.daypart ? { daypart: (f.daypart ?? t.daypart)! } : {}),
  ...(role ? { role } : {}),
  moment: f.moment,
  mischief: f.mischief,
  gift: f.gift,
  askTogether: f.askTogether,
  trick: { id: f.trick[0], name: f.trick[1] },
  stats: stats(rarity, stage, f.build ?? t.build ?? 'balanced'),
  tint: f.tint,
});

/** Two or three forms of the same moment growing up. */
export function family(traits: FamilyTraits, forms: [FormDraft, FormDraft] | [FormDraft, FormDraft, FormDraft]): SpeciesDraft[] {
  const defaults: Rarity[] = forms.length === 3 ? ['common', 'uncommon', 'rare'] : ['common', 'rare'];
  const line = forms[0].id;
  const out = forms.map((f, i) => make(traits, f, line, (i + 1) as 1 | 2 | 3, f.rarity ?? defaults[i]!));
  forms.forEach((f, i) => {
    if (i === 0) return;
    const n = f.needs ?? {};
    out[i - 1]!.glowUp = {
      to: f.id,
      hearts: n.hearts ?? (i === 1 ? 2 : 4),
      thread: n.thread ?? (i === 1 ? 120 : 320),
      ...(n.item ? { item: n.item } : {}),
      ...(n.when ? { when: n.when } : {}),
    };
  });
  return out;
}

/** A creature without Glow-Up: already exactly right. */
export const single = (traits: FamilyTraits, form: FormDraft): SpeciesDraft[] => [
  make(traits, form, form.id, 1, form.rarity ?? 'uncommon'),
];

/** The friend that Count Hurry covered with Mist. Met only after its Cheer-Off. */
export const guardian = (traits: FamilyTraits, form: FormDraft): SpeciesDraft[] => [
  make(traits, form, form.id, 1, form.rarity ?? 'epic', 'guardian'),
];

/** Walks the edge of the globe once the guardian is free. */
export const legend = (traits: FamilyTraits, form: FormDraft): SpeciesDraft[] => [
  make({ ring: 2, ...traits }, form, form.id, 1, 'legendary'),
];

/** Adds album numbers and the globe. */
export const inRealm = (realm: string, firstNo: number, drafts: SpeciesDraft[]): Species[] =>
  drafts.map((d, i) => ({ ...d, no: firstNo + i, realm }));

/** Adds album numbers and the festival. */
export const inFestival = (eventId: string, firstNo: number, drafts: SpeciesDraft[]): Species[] =>
  drafts.map((d, i) => ({ ...d, no: firstNo + i, realm: 'festival', eventId }));
