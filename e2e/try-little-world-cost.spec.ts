/** Scratch: which part of the picture takes how long. Deleted when T-180 is finished. */
import { test } from './support/game.ts';

test('little world: what every part of the picture costs', async ({ game }) => {
  test.setTimeout(400_000);
  await game.page.setViewportSize({ width: 390, height: 844 });
  await game.page.addInitScript(() => {
    const seen = { on: false, rows: [] as Array<[string, number]>, frame: 0 };
    Object.assign(globalThis, { seen });
    const gl = WebGL2RenderingContext.prototype;
    const names = new WeakMap<object, string>();
    let next = 0;
    const nameOf = (thing: object | null): string => {
      if (!thing) return '-';
      if (!names.has(thing)) names.set(thing, String(next++));
      return names.get(thing)!;
    };
    let target = '-';
    let program: WebGLProgram | null = null;
    const words = new WeakMap<object, string>();
    const { bindFramebuffer, useProgram, linkProgram } = gl;
    gl.bindFramebuffer = function (kind, buffer) {
      target = nameOf(buffer);
      return bindFramebuffer.call(this, kind, buffer);
    };
    gl.useProgram = function (one) {
      program = one;
      return useProgram.call(this, one);
    };
    gl.linkProgram = function (one) {
      const text = (this.getAttachedShaders(one) ?? []).map((shader) => this.getShaderSource(shader) ?? '').join('\n');
      const marks = [
        ['stage_window', 'glass'],
        ['stage_ribbon', 'ribbon'],
        ['stage_flicker', 'lamp'],
        ['stage_sky_top', 'sky'],
        ['stage_hole', 'hole'],
        ['stage_mist', 'mist'],
        ['stage_fog', 'fog'],
        ['shadow', 'shadow'],
        ['roughness', 'pbr'],
        ['blur', 'blur'],
        ['bloom', 'bloom'],
        ['tone', 'tone'],
      ].filter(([word]) => text.includes(word!));
      words.set(one, `${marks.map(([, name]) => name).join('+')} ${text.length}`);
      return linkProgram.call(this, one);
    };
    const pixel = new Uint8Array(4);
    const helpers = new WeakMap<object, WebGLFramebuffer>();
    // reading one point of a small picture of our own waits until everything before it is painted
    const sync = (context: WebGL2RenderingContext): void => {
      const reads = context.getParameter(context.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;
      let helper = helpers.get(context);
      if (!helper) {
        const box = context.createRenderbuffer();
        const old = context.getParameter(context.RENDERBUFFER_BINDING) as WebGLRenderbuffer | null;
        context.bindRenderbuffer(context.RENDERBUFFER, box);
        context.renderbufferStorage(context.RENDERBUFFER, context.RGBA8, 4, 4);
        context.bindRenderbuffer(context.RENDERBUFFER, old);
        helper = context.createFramebuffer();
        bindFramebuffer.call(context, context.READ_FRAMEBUFFER, helper);
        context.framebufferRenderbuffer(
          context.READ_FRAMEBUFFER,
          context.COLOR_ATTACHMENT0,
          context.RENDERBUFFER,
          box,
        );
        helpers.set(context, helper);
      }
      bindFramebuffer.call(context, context.READ_FRAMEBUFFER, helper);
      context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, pixel);
      bindFramebuffer.call(context, context.READ_FRAMEBUFFER, reads);
    };
    const timed = (context: WebGL2RenderingContext, kind: string, n: number, draw: () => void): void => {
      if (!seen.on) {
        draw();
        return;
      }
      sync(context);
      const start = performance.now();
      draw();
      sync(context);
      seen.rows.push([
        `to ${target} | ${program ? words.get(program) : '?'} | ${kind} ${Math.round(n)}`,
        performance.now() - start,
      ]);
    };
    const { drawElements, drawArrays, drawElementsInstanced, drawArraysInstanced } = gl;
    gl.drawElements = function (mode, n, type, at) {
      timed(this, 'elements', n / 3, () => drawElements.call(this, mode, n, type, at));
    };
    gl.drawArrays = function (mode, first, n) {
      timed(this, 'arrays', n / 3, () => drawArrays.call(this, mode, first, n));
    };
    gl.drawElementsInstanced = function (mode, n, type, at, many) {
      timed(this, `instanced x${many}`, n / 3, () => drawElementsInstanced.call(this, mode, n, type, at, many));
    };
    gl.drawArraysInstanced = function (mode, first, n, many) {
      timed(this, `arrays x${many}`, n / 3, () => drawArraysInstanced.call(this, mode, first, n, many));
    };
  });
  await game.open({ age: 'kid', stage: true });
  for (const level of ['normal', 'low'] as const) {
    const ready = await game.do(async (g, level) => {
      g.quality(level);
      g.scene({ kind: 'globe', view: 'overview' });
      return g.stage(90_000, 1);
    }, level);
    const told = await game.page.evaluate(async () => {
      const { seen } = globalThis as unknown as { seen: { on: boolean; rows: Array<[string, number]> } };
      const middle = (all: number[]): number => all.sort((a, b) => a - b)[Math.floor(all.length / 2)]!;
      const pictures: Array<Map<string, number>> = [];
      const totals: number[] = [];
      seen.on = true;
      for (let i = 0; i < 9; i++) {
        seen.rows = [];
        await new Promise((done) => requestAnimationFrame(done));
        const sums = new Map<string, number>();
        for (const [name, ms] of seen.rows) sums.set(name, (sums.get(name) ?? 0) + ms);
        // the first one is still in the middle of a picture
        if (!i || !seen.rows.length) continue;
        pictures.push(sums);
        totals.push(seen.rows.reduce((sum, [, ms]) => sum + ms, 0));
      }
      seen.on = false;
      const names = [...new Set(pictures.flatMap((sums) => [...sums.keys()]))];
      const all = names.map((name) => ({ name, ms: middle(pictures.map((sums) => sums.get(name) ?? 0)) }));
      return { total: middle(totals), all: all.sort((a, b) => b.ms - a.ms), draws: seen.rows.length };
    });
    const part = (word: string): string =>
      told.all.filter(({ name }) => name.includes(word)).reduce((sum, { ms }) => sum + ms, 0).toFixed(0);
    console.log(`COST ${level} ready=${ready} ${told.total.toFixed(0)} ms per picture, ${told.draws} draws, shadow pass ${part('to 3')}`);
    for (const { name, ms } of told.all.slice(0, 26)) console.log(`COST ${ms.toFixed(1).padStart(7)} ms  ${name}`);
  }
});
