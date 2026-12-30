/** Scratch: how much the globe from outside costs. Deleted when T-180 is finished. */
import { expect, test } from './support/game.ts';

test('little world: what the globe from outside costs', async ({ game }) => {
  test.setTimeout(400_000);
  await game.page.setViewportSize({ width: 390, height: 844 });
  await game.open({ age: 'kid', stage: true });
  await game.page.evaluate(() => {
    const count = { triangles: 0, calls: 0 };
    Object.assign(globalThis, { counted: count });
    const gl = WebGL2RenderingContext.prototype;
    const { drawElements, drawArrays, drawElementsInstanced, drawArraysInstanced } = gl;
    gl.drawElements = function (mode, n, type, at) {
      count.calls++;
      if (mode === this.TRIANGLES) count.triangles += n / 3;
      return drawElements.call(this, mode, n, type, at);
    };
    gl.drawArrays = function (mode, first, n) {
      count.calls++;
      if (mode === this.TRIANGLES) count.triangles += n / 3;
      return drawArrays.call(this, mode, first, n);
    };
    gl.drawElementsInstanced = function (mode, n, type, at, many) {
      count.calls++;
      if (mode === this.TRIANGLES) count.triangles += (n / 3) * many;
      return drawElementsInstanced.call(this, mode, n, type, at, many);
    };
    gl.drawArraysInstanced = function (mode, first, n, many) {
      count.calls++;
      if (mode === this.TRIANGLES) count.triangles += (n / 3) * many;
      return drawArraysInstanced.call(this, mode, first, n, many);
    };
  });
  for (const level of ['low', 'normal', 'high'] as const) {
    const ready = await game.do(async (g, level) => {
      g.quality(level);
      g.scene({ kind: 'globe', view: 'overview' });
      return g.stage(90_000, 2);
    }, level);
    const told = await game.page.evaluate(async () => {
      const { counted } = globalThis as unknown as { counted: { triangles: number; calls: number } };
      const from = { ...counted };
      const start = performance.now();
      let frames = 0;
      while (performance.now() - start < 12_000) {
        await new Promise((done) => requestAnimationFrame(done));
        frames++;
      }
      const seconds = (performance.now() - start) / 1000;
      return {
        perSecond: Math.round((frames / seconds) * 100) / 100,
        frames,
        triangles: Math.round((counted.triangles - from.triangles) / frames),
        calls: Math.round((counted.calls - from.calls) / frames),
      };
    });
    console.log(`SPEED ${level} ready=${ready} ${JSON.stringify(told)}`);
    await game.picture(`before-${level}`, { languages: ['en'] });
  }
  expect(true).toBe(true);
});
