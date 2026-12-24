/**
 * `npm run album -- [--language=es]`: a small static website with the whole album, from the same data as the game.
 * For the project page, for talks and for choosing favourites on the sofa. Output: build/album/<language>.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rawContentIn, translations } from '@game/content';
import type { GameContent, Species } from '@game/core';
import { SOFT_SPOTS } from '@game/core';
import { createTranslator } from '@game/i18n';

const root = fileURLToPath(new URL('../../', import.meta.url));
const language = process.argv.find((a) => a.startsWith('--language='))?.slice(11) ?? 'en';
if (language !== 'en' && !translations[language]) throw new Error(`No texts for "${language}"`);
const out = `${root}build/album/${language}`;
const stickers = `${root}build/assets/creatures`;
const words = JSON.parse(readFileSync(new URL('./words.json', import.meta.url), 'utf8'))[language] as Record<
  string,
  string
>;

const raw = rawContentIn(language);
const t = createTranslator(language);
const items = new Map(raw.items.map((i) => [i.id, i.name]));
const next = new Map(raw.species.flatMap((s) => (s.glowUp ? [[s.glowUp.to, s.id] as const] : [])));

const entry = (s: Species) => ({
  no: s.no,
  id: s.id,
  name: s.name,
  element: s.element,
  elementName: t(`common.element.${s.element}`),
  mood: t(`common.mood.${s.mood}`),
  rarity: t(`common.rarity.${s.rarity}`),
  ribbon: t(`common.ribbon.${s.seal}`),
  needs: SOFT_SPOTS[s.element].map((spot) => ({ element: spot.needs, name: t(`common.element.${spot.needs}`) })),
  treat: items.get(s.treat) ?? s.treat,
  when: s.daypart ? t(`common.daypart.${s.daypart}`) : '',
  role: s.role === 'guardian' ? 'guardian' : s.rarity === 'legendary' ? 'legend' : '',
  stage: s.stage,
  from: next.get(s.id) ?? '',
  to: s.glowUp?.to ?? '',
  moment: s.moment,
  mischief: s.mischief,
  gift: s.gift,
  ask: s.askTogether,
  trick: s.trick.name,
  tint: s.tint,
  picture: existsSync(`${stickers}/${s.id}.webp`),
});

type Theme = GameContent['realms'][number]['theme'];
const look = (theme: Partial<Theme>) => ({
  sky: theme.sky ?? ['#28306b', '#f2a65a'],
  accent: theme.accent ?? '#f2a65a',
});
const album = {
  language,
  words,
  counts: { creatures: raw.species.length, globes: raw.realms.length, festivals: raw.events.length },
  chapters: [
    ...raw.realms.map((r) => ({
      id: r.id,
      name: r.name,
      tagline: r.tagline,
      text: r.description,
      ...look(r.theme),
      creatures: raw.species.filter((s) => s.realm === r.id).map(entry),
    })),
    ...raw.events.map((e) => ({
      id: e.id,
      name: e.name,
      tagline: e.tagline,
      text: e.description,
      festival: true,
      ...look(e.theme),
      creatures: raw.species.filter((s) => s.eventId === e.id).map(entry),
    })),
  ],
};

mkdirSync(`${out}/stickers`, { recursive: true });
let copied = 0;
for (const s of raw.species) {
  if (!existsSync(`${stickers}/${s.id}.webp`)) continue;
  copyFileSync(`${stickers}/${s.id}.webp`, `${out}/stickers/${s.id}.webp`);
  copied++;
}
writeFileSync(`${out}/album.json`, JSON.stringify(album));
const page = readFileSync(new URL('./page.html', import.meta.url), 'utf8').replace(
  /\{\{(\w+)\}\}/g,
  (_, key: string) => words[key] ?? key,
);
writeFileSync(`${out}/index.html`, page);
console.log(`${out}: ${raw.species.length} creatures, ${copied} stickers`);
