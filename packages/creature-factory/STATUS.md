# Status of the creature factory

- 18:05 UTC: `npx tsx packages/creature-factory/src/cli.ts preview <id,id,...> --out sheet.png [--angles] [--clips] [--size 384]` works. Recipes live in `packages/content/looks/creatures/<id>.json`; twelve finished ones to learn from are there and in `packages/creature-factory/examples/`.

- 18:55 UTC vocabulary: 124 kit parts, 46 paints, 20 kinds of eyes, 28 mouths, 41 outlines. `npx tsx packages/creature-factory/src/cli.ts vocabulary kit --out kit.png` draws them all.
- 19:02 UTC **`packages/content/looks/README.md` is there**: the guide (sections 1 to 14, with a walk-through) and the complete generated reference of every word. The preview now runs the recipe checker: errors are red, warnings orange.
- 19:25 UTC `npm run build -w @game/creature-factory` builds models, portraits, index.json and the signed manifest.json into `build/assets`; only what has changed is built again. `node tools/bundle-assets.mjs` copies the core pack and the sounds into the app.
