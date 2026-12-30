/** A friend that somebody has met is in a save on a phone, and in the backup of a family. Both know its id and nothing else. */
import { describe, expect, it } from 'vitest';
import released from '../released-ids.json';
import { goneIds, idsOf, rawContent } from '../src/index.ts';
import type { Break } from './support/break.ts';
import { structuredCopy } from './support/break.ts';

const changes = (change: Break): string[] => {
  const raw = structuredCopy(rawContent);
  change(raw);
  return goneIds(raw, idsOf(rawContent)).map((p) => `${p.where}: ${p.message}`);
};

describe('what people have already', () => {
  it('is all there in this version', () => {
    expect(goneIds(rawContent, released)).toEqual([]);
  });

  it('may get another name, and new things may come', () => {
    const [friend] = rawContent.species;
    const more = { ...friend!, id: 'somebody-new' };
    const quest = { ...rawContent.quests[0]!, id: 'something-new' };
    expect(
      changes((raw) => {
        raw.species[0]!.name = 'Newname';
        raw.species.push(more);
        raw.quests.unshift(quest);
      }),
    ).toEqual([]);
  });

  it('keeps its id, whatever it is', () => {
    const gone = (kind: string, id: string) =>
      `${kind} ${id}: is gone, but people have it. A name may change, an id never does`;
    const { species, items, cosmetics, offers, quests, events } = rawContent;
    expect(
      changes((raw) => {
        raw.species[7]!.id = 'renamed';
        raw.items.pop();
        raw.cosmetics.shift();
        raw.offers[0]!.id = 'renamed';
        raw.quests.pop();
        raw.events[0]!.quests[1]!.id = 'renamed';
        raw.events[1]!.id = 'renamed';
      }),
    ).toEqual([
      gone('creature', species[7]!.id),
      gone('item', items.at(-1)!.id),
      gone('cosmetic', cosmetics[0]!.id),
      gone('offer', offers[0]!.id),
      gone('quest', quests.at(-1)!.id),
      gone('quest', events[0]!.quests[1]!.id),
      gone('festival', events[1]!.id),
    ]);
  });

  it('stands on a certain stage of a globe: none may come, go or change places', () => {
    const [one, two, three, four] = rawContent.realms;
    const found = changes((raw) => {
      const [a, b, c, d] = raw.realms;
      a!.stages.splice(3, 0, { ...a!.stages[2]!, id: 'one-more' });
      b!.stages.splice(3, 1);
      c!.stages.reverse();
      d!.id = 'renamed';
    });
    expect(found.map((line) => line.split(':')[0])).toEqual([one, two, three, four].map((r) => `globe ${r!.id}`));
  });
});
