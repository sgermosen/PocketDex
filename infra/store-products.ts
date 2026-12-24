/**
 * The products that have to be created at Apple and Google, made from packages/content/src/offers.ts.
 *
 *   npx tsx infra/store-products.ts           prints the table
 *   npx tsx infra/store-products.ts --write   puts it into docs/DEPLOYMENT.md
 *   npx tsx infra/store-products.ts --check   fails when the table in docs/DEPLOYMENT.md is old
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { rawContentIn } from '@game/content';
import { storeProductId } from '@game/core';

const family = (language: 'en' | 'es') => rawContentIn(language).offers.filter((o) => o.section === 'family');
const spanish = new Map(family('es').map((o) => [o.id, o.name]));

const rows = family('en').map(({ id, name, price, grants }) => {
  if (price.currency !== 'real') throw new Error(`"${id}" is in the family store but costs no money`);
  // everything can be bought again, for the next person in the family, so nothing is "non-consumable"
  const apple = grants.some((g) => g.type === 'pass') ? 'Non-renewing subscription' : 'Consumable';
  return [`\`${storeProductId(id)}\``, (price.cents / 100).toFixed(2), apple, name, spanish.get(id) ?? name];
});
const header = ['Product ID', 'USD', 'Type at Apple', 'Name (English)', 'Name (Spanish)'];
// aligned, the way the formatter leaves the document behind
const widths = header.map((_, column) => Math.max(...[header, ...rows].map((cells) => cells[column]!.length)));
const line = (cells: string[]): string => `| ${cells.map((cell, i) => cell.padEnd(widths[i]!)).join(' | ')} |`;
const table = [header, widths.map((width) => '-'.repeat(width)), ...rows].map(line).join('\n');

const file = new URL('../docs/DEPLOYMENT.md', import.meta.url);
const block = `<!-- products:start -->\n${table}\n<!-- products:end -->`;
const mode = process.argv[2];
if (mode === '--write' || mode === '--check') {
  const before = readFileSync(file, 'utf8');
  const after = before.replace(/<!-- products:start -->[\s\S]*<!-- products:end -->/, () => block);
  if (!after.includes(block)) throw new Error('docs/DEPLOYMENT.md has no place for the table');
  if (mode === '--write') writeFileSync(file, after);
  else if (after !== before)
    throw new Error('The table in docs/DEPLOYMENT.md is old: npx tsx infra/store-products.ts --write');
} else {
  console.log(table);
}
