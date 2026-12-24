/** What a person cannot see on a picture: names for screen readers, headings, contrast and overflow. */

/** Runs inside the page. */
function lookAround() {
  const problems = [];
  const visible = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });

  const headings = [...document.querySelectorAll('h1')].filter(visible).length;
  if (headings !== 1) problems.push(`${headings} main headings instead of one`);
  const { scrollWidth, clientWidth } = document.documentElement;
  if (scrollWidth > clientWidth) problems.push(`the page is ${scrollWidth - clientWidth} px too wide`);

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
  const modal = document.querySelector('dialog[open]');
  const seen = new Set();
  for (const element of (modal ?? document.body).querySelectorAll('*')) {
    const own = [...element.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    if (!own || !visible(element) || element.closest(':disabled, [data-off], .visually-hidden, svg')) continue;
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
    if (/^\s*- (button|link|textbox|searchbox|combobox|checkbox|switch|radio|tab|spinbutton|img|dialog)( \[.*\])?:?$/.test(line))
      problems.push(`something without a name: ${line.trim()}`);
  }
  return problems;
}

module.exports = { inspectPage };
