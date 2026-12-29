import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { KINDS, type Kind } from './look/types.ts';
import { build } from './node/build.ts';
import { check } from './node/check.ts';
import { preview, previewGlobe } from './node/preview.ts';
import { tidyRecipe } from './node/recipes.ts';
import { writeReference } from './node/reference.ts';
import { drawVocabulary, writeVocabulary } from './node/vocabulary.ts';

const HELP = `The creature factory turns recipes (JSON) into animated 3D models.

  build                 builds everything that has changed into build/assets
    --only a,b            only these recipes
    --kind props          only creatures, props or avatar
    --jobs 3              browser pages that work at the same time
    --no-portraits        models only

  check [id,id,...]     says in a second what is wrong, without a browser; without names only what is broken

  preview <id,id,...>   draws up to 12 recipes on one sheet, from the exported files
    --card                one picture for each recipe with everything that has to be judged
    --near                the recipe between its family and its neighbours in the album
    --angles              front, left, side, back and from above
    --clips               key poses of all animations
    --out sheet.png       where to write the picture (default: build/preview/<first id>.png)
    --size 384            size of one picture in pixels
  preview --globe cozy-hollow   the finished stickers of a whole globe or festival

  vocabulary <topic> [name,name,...]   pictures of the words recipes are made of
    topics: kit, paint, finish, eyes, mouths, outlines
  vocabulary            draws all pictures in packages/content/looks/vocabulary again

  tidy <id,id,...>      writes recipes again with one part per line
  reference             writes the tables in packages/content/looks/README.md again
`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string' },
    card: { type: 'boolean', default: false },
    near: { type: 'boolean', default: false },
    globe: { type: 'string' },
    angles: { type: 'boolean', default: false },
    clips: { type: 'boolean', default: false },
    size: { type: 'string' },
    only: { type: 'string' },
    kind: { type: 'string' },
    jobs: { type: 'string' },
    'no-portraits': { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
});

const [command, ...rest] = positionals;
const split = (text: string): string[] => text.split(',').filter(Boolean);
const names = rest.flatMap(split);

function buildAll(): Promise<number> {
  const kinds = values.kind ? split(values.kind) : KINDS;
  const wrong = kinds.find((kind) => !(KINDS as readonly string[]).includes(kind));
  if (wrong) throw new Error(`There is no kind "${wrong}": choose ${KINDS.join(', ')}`);
  return build({
    ...(values.only ? { only: split(values.only) } : {}),
    kinds: kinds as Kind[],
    jobs: Math.max(1, Number(values.jobs) || Math.min(4, availableParallelism() - 1)),
    portraits: !values['no-portraits'],
  });
}

async function run(): Promise<number> {
  if (command === 'build') return buildAll();
  if (command === 'check') return check(names);
  if (command === 'preview' && values.globe) return previewGlobe(values.globe, values.out);
  if (command === 'preview' && names.length) {
    const { out, angles, clips, card, near } = values;
    const size = values.size ? Math.min(1024, Math.max(96, Number(values.size) || 384)) : undefined;
    return preview(names, { out, angles, clips, card, near, size });
  }
  if (command === 'vocabulary' && !names.length) return writeVocabulary();
  if (command === 'vocabulary') {
    const size = Math.min(512, Math.max(96, Number(values.size) || 256));
    return drawVocabulary(names[0], names.slice(1), values.out ?? 'build/preview/vocabulary.png', size);
  }
  if (command === 'tidy' && names.length) {
    for (const name of names) tidyRecipe(name);
    return 0;
  }
  if (command === 'reference') {
    writeReference();
    return 0;
  }
  console.log(HELP);
  return command && !values.help ? 1 : 0;
}

try {
  process.exitCode = (await run()) ? 1 : 0;
} catch (error) {
  console.error(`ERROR   ${(error as Error).message}`);
  process.exitCode = 1;
}
