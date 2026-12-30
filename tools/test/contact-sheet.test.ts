import { rawContent } from '@game/content';
import { describe, expect, it } from 'vitest';
import { groundOf, guests, sheet } from '../contact-sheet.ts';

describe('the sheet with many Brumigos', () => {
  it('shows everybody once, in the order of the album', () => {
    const all = guests(rawContent, {});
    expect(all).toHaveLength(rawContent.species.length);
    expect(all.map((s) => s.no)).toEqual(all.map((s) => s.no).toSorted((a, b) => a - b));
  });

  it('shows one globe, one festival, or the ones that were named', () => {
    expect(guests(rawContent, { globe: 'snowdrift-lane' }).every((s) => s.realm === 'snowdrift-lane')).toBe(true);
    expect(guests(rawContent, { globe: 'color-day' })).toHaveLength(4);
    expect(guests(rawContent, { ids: ['tallmost', 'tiptoad'] }).map((s) => s.id)).toEqual(['tallmost', 'tiptoad']);
  });

  it('says who is not there', () => {
    expect(() => guests(rawContent, { globe: 'nowhere' })).toThrow('nowhere');
    expect(() => guests(rawContent, { ids: ['nobody'] })).toThrow('nobody');
  });

  it('puts them on their own ground, and a question mark where a picture is missing', () => {
    const [first, second] = guests(rawContent, { globe: 'puddle-harbor' }) as [never, never];
    const look = { size: 60, columns: 2, outline: false, nameless: false };
    const html = sheet([first, second], new Map([[(first as { id: string }).id, 'data:one']]), {
      ...look,
      ground: (s) => groundOf(rawContent, s),
    });
    expect(html).toContain(rawContent.realms.find((r) => r.id === 'puddle-harbor')?.theme.ground);
    expect(html.match(/<img/g)).toHaveLength(1);
    expect(html.match(/<b>/g)).toHaveLength(1);
    expect(sheet([first], new Map(), { ...look, ground: () => '#fff', nameless: true })).not.toContain('<figcaption>');
  });
});
