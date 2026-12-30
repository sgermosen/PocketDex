/** The ears of `e2e/everybody.spec.ts`: a machine that never says no is worse than none, so here it hears bad pages. */
import { describe, expect, it } from 'vitest';
import { hardToHear } from '../../e2e/support/hearing.ts';

const GOOD = `- button "Back"
- heading "Friends" [level=1]
- button "Dozibel":
  - img "Dozibel":
    - img
- tablist "Shelves":
  - tab "Treats" [selected]
  - tab "Hats"
- text: Show this to somebody you know.`;

describe('somebody who only hears the page', () => {
  it('follows a page with a title, names and groups', () => {
    expect(hardToHear(GOOD)).toEqual([]);
  });
  it.each([
    ['no title', GOOD.replace('heading "Friends" [level=1]', 'text: Friends'), /no heading/],
    ['words before the title', `- text: Hello\n${GOOD}`, /before anybody knows where they are: - text: Hello/],
    [
      'the title of a card in place of the title of the page',
      `- radiogroup "Ways":\n  - heading "Steps" [level=1]`,
      /before anybody knows/,
    ],
    [
      'a title that only a card has',
      `- button "Close"\n- button "Steps":\n  - heading "Steps" [level=1]`,
      /no heading/,
    ],
    [
      'a crowd of buttons first',
      `${[1, 2, 3, 4].map((i) => `- button "Door ${i}"`).join('\n')}\n${GOOD}`,
      /5 buttons come/,
    ],
    ['a button without a name', `${GOOD}\n- button`, /a button without a name/],
    ['a button with an empty name', `${GOOD}\n- button [disabled]`, /a button without a name/],
    ['a picture without a name', `${GOOD}\n- img`, /a picture without a name/],
    ['a question mark in place of a name', `${GOOD}\n- img "?"`, /no name that a voice can say/],
    ['a code that is spelt in headings', `${GOOD}\n- heading "A" [level=1]`, /a single letter is a heading/],
    ['two buttons with one name', `${GOOD}\n- button "Yes"\n- button "Yes"`, /two controls in a row are called "Yes"/],
    ['a choice about nothing', `${GOOD}\n- radiogroup:\n  - radio "Plumpo"`, /does not say what it is about/],
  ])('stumbles over %s', (_, page, what) => {
    expect(hardToHear(page).join('\n')).toMatch(what);
  });
});
