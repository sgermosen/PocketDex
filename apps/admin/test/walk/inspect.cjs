/** What is easily missed on a picture: names for screen readers, headings, contrast, and text without enough room. */

/** Runs inside the page. */
function lookAround() {
  // Without them, everything below would be a statement about another page.
  if (!getComputedStyle(document.documentElement).getPropertyValue('--ink')) return ['the page has no styles'];
  const problems = [];
  const visible = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });

  const headings = [...document.querySelectorAll('h1')].filter(visible).length;
  if (headings !== 1) problems.push(`${headings} main headings instead of one`);
  const { scrollWidth, clientWidth } = document.documentElement;
  if (scrollWidth > clientWidth) problems.push(`the page is ${scrollWidth - clientWidth} px too wide`);

  for (const box of document.querySelectorAll('.table-scroll')) {
    const more = box.scrollWidth - box.clientWidth;
    if (more > 1) problems.push(`the table "${box.querySelector('caption')?.textContent}" is ${more} px too wide`);
  }

  const numbers = (color) => {
    const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number);
    return color.startsWith('color(srgb') ? [r * 255, g * 255, b * 255, a] : [r, g, b, a];
  };
  const over = (top, bottom) => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3]));
  /** Everything behind the text, from the page up. Undefined on pictures and gradients, which only eyes can judge. */
  const behind = (element) => {
    const layers = [];
    for (let e = element; e; e = e.parentElement) {
      const style = getComputedStyle(e);
      if (style.backgroundImage !== 'none') return undefined;
      layers.unshift(numbers(style.backgroundColor));
    }
    return layers.reduce((under, layer) => over(layer, under), [255, 255, 255]);
  };
  const light = (color) => {
    const [r, g, b] = color.slice(0, 3).map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const shorten = (element) => `"${element.textContent.trim().slice(0, 40)}"`;
  /** Only the letters, without the empty rest of their box. */
  const lettersOf = (element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getBoundingClientRect();
  };
  /** Text that runs out of its table cell or card, or that something cuts off without an ellipsis. */
  const withoutRoom = (elements) =>
    elements.flatMap((element) => {
      if (element.matches('textarea')) return [];
      const letters = lettersOf(element);
      const outside = (box) => letters.right > box.right + 1 || letters.left < box.left - 1;
      const home = element.closest('td, th, .card, dialog');
      if (home && outside(home.getBoundingClientRect())) return [`${shorten(element)} runs out of its place`];
      for (let e = element; e && e !== document.body; e = e.parentElement) {
        const style = getComputedStyle(e);
        if (style.textOverflow === 'ellipsis' || style.overflowX === 'visible' || style.overflowX === 'auto') continue;
        if (outside(e.getBoundingClientRect())) return [`${shorten(element)} is cut off`];
      }
      return [];
    });
  /** Labels of a chart that lie on top of each other. */
  const labelsThatTouch = () =>
    [...document.querySelectorAll('svg')].flatMap((svg) => {
      const labels = [...svg.querySelectorAll('text')].filter(visible).map((text) => [text, lettersOf(text)]);
      return labels.flatMap(([a, one], i) =>
        labels
          .slice(i + 1)
          .filter(
            ([, two]) => one.left < two.right && two.left < one.right && one.top < two.bottom && two.top < one.bottom,
          )
          .map(([b]) => `${shorten(a)} and ${shorten(b)} touch in a chart`),
      );
    });

  const modal = document.querySelector('dialog[open]');
  const texts = [...(modal ?? document.body).querySelectorAll('*')].filter((element) => {
    const own = [...element.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    return own && visible(element) && !element.closest('.visually-hidden, option');
  });
  /** What people who use a screen reader or cannot tell colours apart need in order to find their way. */
  const withoutGuidance = (root) => {
    const inside = (selector) => [...root.querySelectorAll(selector)].filter(visible);
    // The titles of the navigation stand before the main heading, and dialogs start with the second level.
    let level = modal ? 1 : 0;
    const skipped = inside('h1, h2, h3, h4').filter((heading) => {
      if (heading.closest('nav')) return false;
      const before = level;
      level = Number(heading.tagName[1]);
      return level > before + 1;
    });
    const unnamed = inside('th').filter((cell) => !cell.textContent.trim());
    const homeless = texts.filter(
      (e) => !e.closest('header, nav, main, aside, footer, dialog, .skip-link, [role="status"], [role="alert"]'),
    );
    const hidden = inside('p > a').filter((link) => {
      const inSentence = link.parentElement.textContent.trim() !== link.textContent.trim();
      return inSentence && !getComputedStyle(link).textDecorationLine.includes('underline');
    });
    return [
      ...skipped.map((heading) => `the heading ${shorten(heading)} leaves out a level`),
      ...unnamed.map((cell) => `column ${cell.cellIndex + 1} of a table has no name`),
      ...homeless.map((element) => `${shorten(element)} is in no landmark`),
      ...hidden.map((link) => `only its colour shows that ${shorten(link)} is a link`),
    ];
  };
  for (const problem of [...withoutRoom(texts), ...labelsThatTouch(), ...withoutGuidance(modal ?? document.body)])
    problems.push(problem);
  const seen = new Set();
  for (const element of texts) {
    if (element.closest(':disabled, [data-off], svg')) continue;
    const under = behind(element);
    if (!under) continue;
    const style = getComputedStyle(element);
    const text = over(numbers(style.color), under);
    const [a, b] = [light(text), light(under)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    const size = Number.parseFloat(style.fontSize);
    const large = size >= 24 || (size >= 18.6 && Number(style.fontWeight) >= 700);
    const what = `${element.tagName.toLowerCase()}.${element.className}`;
    if (ratio >= (large ? 3 : 4.5) || seen.has(what)) continue;
    seen.add(what);
    problems.push(`contrast ${ratio.toFixed(2)} of "${element.textContent.trim().slice(0, 40)}" (${what})`);
  }
  return problems;
}

async function inspectPage(page) {
  const problems = await page.evaluate(lookAround);
  // The browser's own view for assistive technology: a control without a name has no text behind its role.
  const tree = await page.locator('body').ariaSnapshot();
  for (const line of tree.split('\n')) {
    if (
      /^\s*- (button|link|textbox|searchbox|combobox|checkbox|switch|radio|tab|spinbutton|img|dialog)( \[.*\])?:?$/.test(
        line,
      )
    )
      problems.push(`something without a name: ${line.trim()}`);
  }
  return problems;
}

module.exports = { inspectPage };
