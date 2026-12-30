/** Is a page easy to follow for somebody who only hears it? Reads what Playwright's ariaSnapshot() says, one line for each stop of the finger. */

const CONTROL = /^\s*- '?(button|link|switch|checkbox|radio|tab|slider|menuitem|textbox)\b(?: "((?:[^"\\]|\\.)*)")?/;
/** Read as a whole: a phone says nothing of what lies inside. */
const WHOLE = /^\s*- '?(img|button|link|checkbox|radio|tab|switch) "/;
/** The way back and the other small signs in the header stand before the title, also in the picture. */
const BEFORE_THE_TITLE = 3;

const depthOf = (line: string): number => line.search(/\S/);
function insideOfAnother(lines: readonly string[], at: number): boolean {
  let depth = depthOf(lines[at]!);
  for (let i = at - 1; i >= 0 && depth > 0; i--) {
    if (depthOf(lines[i]!) >= depth) continue;
    depth = depthOf(lines[i]!);
    if (WHOLE.test(lines[i]!)) return true;
  }
  return false;
}

/** What is wrong, in plain words. Pure. */
export function hardToHear(text: string): string[] {
  const lines = text.split('\n').filter((line) => line.trim());
  const wrong: string[] = [];
  // the heading on a card that is one big button belongs to the card
  const title = lines.findIndex((line, i) => /^\s*- '?heading "/.test(line) && !insideOfAnother(lines, i));
  if (title < 0) wrong.push('nothing says where I am: there is no heading');
  else {
    const first = lines.slice(0, title).filter((line) => !/^\s*- '?button "/.test(line));
    if (first.length) wrong.push(`something is said before anybody knows where they are: ${first[0]!.trim()}`);
    else if (title > BEFORE_THE_TITLE) wrong.push(`${title} buttons come before the first heading`);
  }
  let before: string | undefined;
  /** How far in the last line with a name stands. */
  let inside = Number.POSITIVE_INFINITY;
  for (const line of lines) {
    const depth = depthOf(line);
    if (depth <= inside) inside = WHOLE.test(line) ? depth : Number.POSITIVE_INFINITY;
    if (depth > inside) continue;
    if (/^\s*- (img|image)\s*:?$/.test(line)) wrong.push('a picture without a name');
    if (/^\s*- (radiogroup|tablist)\s*:?$/.test(line)) wrong.push('a choice that does not say what it is about');
    const [, named] = /^\s*- '?\w+ "((?:[^"\\]|\\.)*)"/.exec(line) ?? [];
    if (named !== undefined && !/[\p{L}\p{N}]/u.test(named)) wrong.push(`"${named}" is no name that a voice can say`);
    // whoever jumps from heading to heading meets each letter of a code
    if (/^\s*- '?heading "[^"]"/.test(line)) wrong.push('a single letter is a heading');
    const control = CONTROL.exec(line);
    if (!control) continue;
    const [, role, name] = control;
    if (!name) wrong.push(`a ${role} without a name`);
    else if (name === before) wrong.push(`two controls in a row are called "${name}"`);
    before = name;
  }
  return wrong;
}
