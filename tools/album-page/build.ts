/**
 * `npm run album -- [--language=es] [--packed]`: a small static website with the whole album, from the same data as the game.
 * For the project page, for talks and for choosing favourites on the sofa. Output: build/album/<language>.
 * With --packed all stickers of a chapter travel in one file: some hosts count files, and 368 are too many for them.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rawContentIn, translations } from '@game/content';
import type { GameContent, Species } from '@game/core';
import { softSpotsFor } from '@game/core';
import { createTranslator } from '@game/i18n';

const root = fileURLToPath(new URL('../../', import.meta.url));
const language = process.argv.find((a) => a.startsWith('--language='))?.slice(11) ?? 'en';
if (language !== 'en' && !translations[language]) throw new Error(`No texts for "${language}"`);
const packed = process.argv.includes('--packed');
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
  needs: softSpotsFor(s).map((element) => ({ element, name: t(`common.element.${element}`) })),
  wish: s.softSpot?.because ?? '',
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
  packed,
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

rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/stickers`, { recursive: true });
let copied = 0;
for (const { id, creatures } of album.chapters) {
  const drawn = creatures.filter((c) => c.picture).map((c) => c.id);
  copied += drawn.length;
  if (packed) {
    const pack = drawn.map((name) => [name, readFileSync(`${stickers}/${name}.webp`, 'base64')]);
    writeFileSync(`${out}/stickers/${id}.json`, JSON.stringify(Object.fromEntries(pack)));
  } else for (const name of drawn) copyFileSync(`${stickers}/${name}.webp`, `${out}/stickers/${name}.webp`);
}
writeFileSync(`${out}/album.json`, JSON.stringify(album));
const page = readFileSync(new URL('./page.html', import.meta.url), 'utf8')
  .replace('<html lang="en">', `<html lang="${language}">`)
  .replace(/\{\{(\w+)\}\}/g, (_, key: string) => words[key] ?? key);
writeFileSync(`${out}/index.html`, page);
console.log(`${out}: ${raw.species.length} creatures, ${copied} stickers`);
