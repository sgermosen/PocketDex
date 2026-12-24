import { readFileSync, writeFileSync } from 'node:fs';
import { updateReference } from '../look/reference.ts';
import { LOOKS } from './paths.ts';

const README = `${LOOKS}README.md`;

/** The artists' README as it should be. */
export function freshReadme(): { now: string; fresh: string } {
  const now = readFileSync(README, 'utf8');
  return { now, fresh: updateReference(now, readFileSync(`${LOOKS}creatures/flaplet.json`, 'utf8')) };
}

export function writeReference(): void {
  const { now, fresh } = freshReadme();
  if (now === fresh) console.log('The reference is up to date.');
  else {
    writeFileSync(README, fresh);
    console.log(`Written: ${README}`);
  }
}
