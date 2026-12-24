import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MUSIC_IDS } from '../src/ids.ts';
import type { Piece } from '../src/mix/piece.ts';
import { MUSIC } from '../src/music/index.ts';
import { textScore } from '../src/score/print.ts';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const metre = ({ beatsPerBar }: Piece): string => `${beatsPerBar}/${beatsPerBar === 6 ? 8 : 4}`;

describe('the README', () => {
  it('knows every piece with its title, key and tempo', () => {
    for (const id of MUSIC_IDS) {
      const { piece, layer } = MUSIC[id];
      if (layer === 'theme')
        expect(readme).toContain(`| \`${id}\` | ${piece.title} | ${piece.key} | ${metre(piece)}, ${piece.bpm} |`);
    }
  });

  it('shows the main theme as it is played today', () => {
    // out of date? npm run score -w @game/sound-factory -- main-theme --parts musicBox,flute,violins,clarinet,bass
    const parts = ['musicBox', 'flute', 'violins', 'clarinet', 'bass'];
    const shown = /<!-- main-theme -->\n```text\n([\s\S]*?)\n```\n<!-- \/main-theme -->/.exec(readme)?.[1];
    expect(shown).toBe(textScore(MUSIC['main-theme'].piece, { parts }));
  });
});
