// Lists what is still to be translated: npm run missing -w @game/i18n
import { compareTexts, TRANSLATIONS } from '../src/compare.ts';

let open = 0;
for (const [language, tree] of Object.entries(TRANSLATIONS)) {
  const { missing, extra, different } = compareTexts(tree);
  for (const key of missing) console.log(`${language}  missing    ${key}`);
  for (const key of extra) console.log(`${language}  not used   ${key}`);
  for (const key of different) console.log(`${language}  parameters ${key}`);
  open += missing.length + extra.length + different.length;
}
console.log(open ? `${open} texts need attention.` : 'Every text exists in every language.');
process.exit(open ? 1 : 0);
