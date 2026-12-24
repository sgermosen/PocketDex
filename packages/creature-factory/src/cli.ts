import { parseArgs } from 'node:util';
import { preview } from './node/preview.ts';
import { drawVocabulary } from './node/vocabulary.ts';

const HELP = `The creature factory turns recipes (JSON) into animated 3D models.

  preview <id,id,...>   draws up to 12 recipes on one sheet, from the exported files
    --out sheet.png       where to write the picture (default: preview.png)
    --angles              front, left, side, back and from above
    --clips               key poses of all animations
    --size 384            size of one picture in pixels

  vocabulary <topic> [name,name,...]   pictures of the words recipes are made of
    topics: kit, paint, finish, eyes, mouths, outlines
`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'preview.png' },
    angles: { type: 'boolean', default: false },
    clips: { type: 'boolean', default: false },
    size: { type: 'string', default: '384' },
    help: { type: 'boolean', default: false },
  },
});

const [command, ...rest] = positionals;
const names = rest.flatMap((text) => text.split(',')).filter(Boolean);

async function run(): Promise<number> {
  if (command === 'preview' && names.length) {
    const size = Math.min(1024, Math.max(96, Number(values.size) || 384));
    return preview(names, { out: values.out, angles: values.angles, clips: values.clips, size });
  }
  if (command === 'vocabulary' && names.length) {
    const size = Math.min(512, Math.max(96, Number(values.size) || 256));
    return drawVocabulary(names[0], names.slice(1), values.out, size);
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
