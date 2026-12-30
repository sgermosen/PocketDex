import { readFileSync } from 'node:fs';
import { error, type Problem, warning } from '../check/problem.ts';
import type { Kind, Look } from '../look/types.ts';
import { Examiner } from './examine.ts';
import { sha256, stable } from './hash.ts';
import { completeLook, optionsFor } from './make.ts';
import { type AssetEntry, nameOf, readIndex, takeOver, tidyOutput, writeIndex, writeOutput } from './output.ts';
import { makePacks, writeManifest } from './packs.ts';
import { bundlePage, bundleProduct, PagePool } from './pages.ts';
import { OUTPUT, PUBLISHED } from './paths.ts';
import { allRecipes, type Recipe } from './recipes.ts';
import { printReport, type Reported } from './report.ts';
import { loadWorld, type World } from './species.ts';

export interface BuildOptions {
  /** Ids; everything when left out. */
  only?: readonly string[];
  kinds: readonly Kind[];
  /** Browser pages that work at the same time. */
  jobs: number;
  portraits: boolean;
}

const MOST_BYTES = 500_000;
const PORTRAIT = 512;
/** Somebody may stop a long build: what is finished is written down every few seconds. */
const NOTE_MS = 10_000;

interface Workshop {
  world: World;
  examiner: Examiner;
  pool: PagePool;
  /** Hash of the program that builds the models. */
  version: string;
  before: ReadonlyMap<string, AssetEntry>;
  /** What the phones of the families have: the last published version. Only a real release knows it. */
  published: ReadonlyMap<string, AssetEntry>;
  portraits: boolean;
}

/**
 * Builds everything that has changed since the last time. index.json remembers what each file was made from,
 * so the finished files are their own cache. A broken recipe is reported and leaves the others alone.
 */
export async function build({ only, kinds, jobs, portraits }: BuildOptions): Promise<number> {
  const started = Date.now();
  const recipes = allRecipes();
  const unknown = only?.filter((id) => !recipes.some((r) => r.id === id)) ?? [];
  if (unknown.length) throw new Error(`There is no recipe called ${unknown.join(', ')}`);
  const chosen = recipes.filter((r) => kinds.includes(r.kind) && (!only || only.includes(r.id)));
  const [world, script, product] = await Promise.all([loadWorld(), bundlePage(), bundleProduct()]);
  const [examiner, pool] = await Promise.all([Examiner.open(world), PagePool.open(jobs, script)]);
  const before = readIndex();
  const after = new Map([...before].filter(([name]) => recipes.some((r) => nameOf(r) === name)));
  const reported: Reported[] = [];
  let noted = Date.now();
  try {
    const published = readIndex(PUBLISHED);
    const shop: Workshop = { world, examiner, pool, version: sha256(product), before, published, portraits };
    // all are examined first, so that every recipe is compared with all others
    const problems = new Map(chosen.map((r) => [r, examiner.examine(r)]));
    for (const r of chosen) problems.set(r, examiner.examine(r));
    examiner.save();
    await Promise.all(
      chosen.map(async (recipe) => {
        const made = await makeOne(recipe, shop, problems.get(recipe) ?? []);
        reported.push(made);
        if (made.entry) after.set(nameOf(recipe), made.entry);
        else after.delete(nameOf(recipe));
        if (made.built) {
          console.log(`built   ${recipe.id}`);
          if (Date.now() - noted > NOTE_MS) {
            writeIndex(after.values());
            noted = Date.now();
          }
        }
      }),
    );
  } finally {
    await pool.close();
  }
  const entries = writeIndex(after.values());
  tidyOutput(entries);
  const packs = makePacks(entries, world);
  const { version } = writeManifest(packs);
  return printReport({ reported, entries, packs, version, seconds: (Date.now() - started) / 1000 });
}

async function makeOne(recipe: Recipe, shop: Workshop, found: readonly Problem[]): Promise<Reported> {
  const problems = [...found];
  const { id, kind } = recipe;
  if (problems.some((p) => p.level === 'error')) return { recipe, problems, built: false };
  try {
    const look = completeLook(recipe);
    const options = optionsFor(recipe, shop.world);
    const key = sha256(shop.version + stable([look, options]));
    const known = shop.published.get(nameOf(recipe));
    const published = known?.key === key ? takeOver(known) : undefined;
    let entry = published ?? shop.before.get(nameOf(recipe));
    let built = false;
    if (entry?.key !== key) {
      const { glb, info, warnings } = await shop.pool.run('model', look, options);
      const { height, bounds, clips, attach, triangles, joints } = info;
      const file = writeOutput(`${kind}/${id}.glb`, Buffer.from(glb, 'base64'));
      entry = { id, kind, ...file, height, bounds, clips, attach, triangles, joints, key };
      problems.push(...warnings.map(warning));
      built = true;
    }
    if (shop.portraits && (!entry.picture || (kind === 'creatures' && !entry.mist))) {
      entry = await withPictures(entry, look, shop.pool);
      built = true;
    }
    problems.push(...limits(entry));
    return { recipe, problems, built, published: !built && published !== undefined, entry };
  } catch (problem) {
    return { recipe, problems: [...problems, error((problem as Error).message)], built: false };
  }
}

async function withPictures(entry: AssetEntry, look: Look, pool: PagePool): Promise<AssetEntry> {
  const { id, kind, file } = entry;
  const glb = readFileSync(OUTPUT + file).toString('base64');
  const shot = { clip: 'wave', at: 0.62, face: 'open', yaw: look.yaw ?? -18, ...look.portrait, size: PORTRAIT };
  const { picture, mist } = await pool.run('portrait', glb, shot, kind === 'creatures');
  return {
    ...entry,
    picture: writeOutput(`${kind}/${id}.webp`, Buffer.from(picture, 'base64')),
    ...(mist ? { mist: writeOutput(`${kind}/${id}.mist.webp`, Buffer.from(mist, 'base64')) } : {}),
  };
}

/** Everything else about a finished model is known without building it, see `finished` in check.ts. */
const limits = ({ bytes }: AssetEntry): Problem[] =>
  bytes > MOST_BYTES ? [error(`${Math.round(bytes / 1000)} KB: a model may have ${MOST_BYTES / 1000} KB`)] : [];
