/** A scratch test of the second pair of eyes on the settings. It is deleted before the task is done. */
import { test } from './support/game.ts';

interface Node {
  id: number;
  callFrame: { functionName: string; url: string; lineNumber: number; columnNumber: number };
}
test('eyes: what the app does while a text opens', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ age: 'adult' });
  await game.page.getByTestId('hud-keeper').filter({ visible: true }).click();
  await game.at('settings');
  await game.settled();
  const cdp = await game.page.context().newCDPSession(game.page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  for (const id of ['privacy-notice', 'terms-of-use', 'before-the-first-walk', 'community-rules'] as const) {
    await cdp.send('Profiler.start');
    const times = await game.page.evaluate(async (text) => {
      const start = performance.now();
      const long: number[][] = [];
      const watch = new PerformanceObserver((list) => {
        for (const one of list.getEntries()) long.push([Math.round(one.startTime - start), Math.round(one.duration)]);
      });
      watch.observe({ type: 'longtask' });
      globalThis.__game!.nav.push('legal', { text });
      const pushed = performance.now();
      const frames: number[] = [];
      let page = 0;
      while (!document.querySelector(`[data-testid="text-${text}"] [role=heading]`)) {
        await new Promise(requestAnimationFrame);
        frames.push(Math.round(performance.now() - start));
        if (!page && document.querySelector(`[data-testid="text-${text}"]`)) page = performance.now();
      }
      const there = performance.now();
      await new Promise((resolve) => setTimeout(resolve, 60));
      watch.disconnect();
      return {
        pushed: Math.round(pushed - start),
        page: Math.round(page - start),
        heading: Math.round(there - start),
        frames: frames.length > 24 ? [...frames.slice(0, 12), '...', ...frames.slice(-12)] : frames,
        long,
      };
    }, id);
    const { profile } = await cdp.send('Profiler.stop');
    const nodes = new Map((profile.nodes as Node[]).map((node) => [node.id, node]));
    const own = new Map<string, number>();
    const deltas = profile.timeDeltas ?? [];
    for (const [i, sample] of (profile.samples ?? []).entries()) {
      const node = nodes.get(sample);
      if (!node) continue;
      const { functionName, url, lineNumber, columnNumber } = node.callFrame;
      const name = `${functionName || '(nameless)'} ${url.split('/').at(-1)?.slice(0, 24)}:${lineNumber}:${columnNumber}`;
      own.set(name, (own.get(name) ?? 0) + (deltas[i] ?? 0) / 1000);
    }
    const top = [...own].sort((a, b) => b[1] - a[1]).slice(0, 14);
    console.log(`EYES ${id}: ${JSON.stringify(times)}`);
    for (const [name, ms] of top) console.log(`EYES    ${ms.toFixed(0).padStart(5)} ms  ${name}`);
    await game.settled();
    await game.page.getByTestId(`text-${id}`).getByTestId('back').first().click();
    await game.settled(500);
  }
});
