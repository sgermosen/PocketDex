/** Scratch: what keeps the browser busy while the settings are open. */
import type { Game } from './support/game.ts';
import { test } from './support/game.ts';

test.use({ actionTimeout: 9_000 });
async function busy(game: Game, name: string): Promise<void> {
  const cdp = await game.page.context().newCDPSession(game.page);
  await cdp.send('Performance.enable');
  const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const before = await read();
  const frames = await game.page.evaluate(async () => {
    let n = 0;
    const end = performance.now() + 3000;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      n++;
    }
    return n;
  });
  const after = await read();
  const d = (key: string) => (after[key]! - before[key]!).toFixed(2);
  const changing = await game.page.evaluate(async () => {
    const seen = new Map<string, number>();
    const watch = new MutationObserver((list) => {
      for (const { target } of list) {
        const el = target as HTMLElement;
        const id = el.closest?.('[data-testid]')?.getAttribute('data-testid') ?? el.tagName;
        seen.set(id, (seen.get(id) ?? 0) + 1);
      }
    });
    watch.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['style', 'd', 'transform'] });
    await new Promise((r) => setTimeout(r, 1500));
    watch.disconnect();
    return [...seen].map(([id, n]) => `${id}:${n}`).join(' ');
  });
  const shot = Date.now();
  await game.page.screenshot();
  console.log(`? ${name}: ${Math.round(frames / 3)} frames/s, script ${d('ScriptDuration')} layout ${d('LayoutDuration')} style ${d('RecalcStyleDuration')} task ${d('TaskDuration')} picture ${Date.now() - shot} ms, changing ${changing}`);
}

/** How long one picture takes, and which kind of decoration costs it. */
async function costs(game: Game, name: string): Promise<void> {
  const shot = async (): Promise<number> => {
    const from = Date.now();
    await game.page.screenshot();
    return Date.now() - from;
  };
  const line = [`${name}: as it is ${await shot()} ${await shot()}`];
  for (const [what, css] of [
    ['no shadows', '* { box-shadow: none !important }'],
    ['no gradients', '* { background-image: none !important }'],
    ['no filters', '* { filter: none !important; backdrop-filter: none !important; mask-image: none !important; -webkit-mask-image: none !important }'],
    ['no svg', 'svg { display: none !important }'],
    ['no animation', '* { animation: none !important; transition: none !important }'],
    ['no layers', '* { will-change: auto !important }'],
  ] as const) {
    const style = await game.page.addStyleTag({ content: css });
    line.push(`${what} ${await shot()} ${await shot()}`);
    await style.evaluate((tag) => (tag as HTMLElement).remove());
  }
  console.log(`? ${line.join(', ')}`);
}
test('what is busy', async ({ game }) => {
  test.setTimeout(280_000);
  await game.open({ age: 'kid' });
  await game.settled(1500);
  await busy(game, 'globe');
  await costs(game, 'globe');
  await game.do((g) => g.nav.push('settings'));
  await game.at('settings');
  await game.settled(1000);
  await busy(game, 'settings');
  await costs(game, 'settings');
  await game.do((g) => g.nav.back());
  await game.do((g) => g.nav.push('quests'));
  await game.settled(1000);
  await busy(game, 'quests');
  await costs(game, 'quests');
  await game.do((g) => g.nav.push('credits'));
  await game.settled(1000);
  await busy(game, 'credits');
  await costs(game, 'credits');
});
