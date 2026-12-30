/**
 * Films the real app, picture by picture. Time stands still between two pictures (clock.ts), so a machine without a graphics card may draw as long
 * as it likes: in the film a second is a second. What the loudspeaker was told meanwhile is written down, and mix.ts makes the sound of it.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CDPSession, Page } from '@playwright/test';
import type { Game } from '../support/game.ts';
import { expect } from '../support/game.ts';
import { root } from '../support/ports.mjs';
import type { Dot, Heard } from './clock.ts';
import { filmClock } from './clock.ts';
import type { Shape } from './frame.ts';
import { partsOf } from './frame.ts';

/** 886 × 1920, as the App Store wants it: the band with the line above, the app below. */
export const UPRIGHT: Shape = { width: 443, height: 960, scale: 2 };
export const APP = partsOf(UPRIGHT).app;
/** A Saturday in May. Every film begins in the same second, otherwise no two of them would be the same. */
const BEGINS = Date.parse('2026-05-30T13:00:00Z');
/** While nobody films, one picture stands for so much time. The stage takes no longer step. */
const QUICK_MS = 100;

export interface Spot {
  x: number;
  y: number;
}
/** One finger, from its first touch until it lifts. Milliseconds of the shot. */
export interface Stroke {
  from: number;
  to: number;
  /** Where it is, 0 = when it comes down, 1 = when it lifts. */
  at(share: number): Spot;
  /** One big, one small. */
  radius?: number;
}
export interface Shot {
  /** Milliseconds of the page when it began. */
  begins: number;
  seconds: number;
  fps: number;
  /** Everything that the loudspeaker was told since the page was opened. */
  heard: Heard[];
  /** Of some of the pictures: the same film has the same ones. */
  prints: string[];
}

const sounds = JSON.parse(readFileSync(join(root, 'build/assets/audio/index.json'), 'utf8')) as Array<{
  seconds: number;
  variations: string[];
}>;
const LENGTHS = Object.fromEntries(
  sounds.flatMap(({ seconds, variations }) => variations.map((file) => [file.replace('.m4a', ''), seconds])),
);

/** Milliseconds before the first touch and after the last one in which the light of a finger comes and goes. */
const GLOW_MS = 220;
function lightOf({ from, to, at, radius = 30 }: Stroke, ms: number): Dot | null {
  if (ms < from - GLOW_MS || ms > to + GLOW_MS) return null;
  const before = Math.max(0, from - ms) / GLOW_MS;
  const after = Math.max(0, ms - to) / GLOW_MS;
  const share = Math.min(1, Math.max(0, (ms - from) / Math.max(1, to - from)));
  return { ...at(share), radius: radius * (1 + 0.5 * before + 0.35 * after), light: 1 - before - after };
}

export const run = (command: string, args: readonly string[]): Promise<string> =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let said = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (text) => (said += text));
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve(said) : reject(new Error(`${command} ${args.join(' ')}\n${said.slice(-3_000)}`)),
    );
  });

export interface CameraOptions {
  /** Where pictures and shots go. */
  folder: string;
  fps: number;
  /** Pixels per point. */
  scale: number;
  /** Only these shots. The others are played, but nobody films them. */
  wanted?: readonly string[];
}

export class Camera {
  readonly game: Game;
  readonly page: Page;
  readonly #options: CameraOptions;
  #hand: CDPSession | null = null;
  #touching = 0;
  #scale = 0;

  constructor(game: Game, options: CameraOptions) {
    this.game = game;
    this.page = game.page;
    this.#options = options;
  }

  /** Before the first page. What is played now only prepares the film, so its time runs by itself. */
  async prepare(): Promise<void> {
    await this.page.addInitScript(filmClock, { begins: BEGINS, lengths: LENGTHS });
  }

  /**
   * The same phone, with the 3D picture and in the best quality. From here on time stands still unless somebody lets it pass: everything that
   * happens now happens in the same moment of every run.
   */
  async open(time: string): Promise<void> {
    await this.game.do((g) => g.save());
    await this.page.evaluate(() => sessionStorage.setItem('film', 'still'));
    await this.#pixels(1);
    await this.page.goto('/');
    const there = await this.page.evaluate(
      (each) => window.film!.pass(60_000, each, () => globalThis.__game?.ready() === true),
      QUICK_MS,
    );
    expect(there, 'the app should be there').toBe(true);
    await this.game.do((g, time) => {
      g.sandbox(true);
      g.quality('high');
      void g.setTime(time);
      g.services.audio.unlock();
    }, time);
    await this.page.addStyleTag({
      content:
        '[data-testid^="harness"]{display:none!important} *{touch-action:none!important;caret-color:transparent}',
    });
  }

  /** So many seconds pass, and nobody films. */
  async pass(seconds: number, each = QUICK_MS): Promise<void> {
    await this.page.evaluate(([ms, each]) => window.film!.pass(ms, each).then(() => undefined), [
      seconds * 1000,
      each,
    ] as const);
  }
  /** Time passes until the last model is there and the camera stands still, and then so many seconds more. */
  async everybody(longer = 0): Promise<void> {
    let quiet = 0;
    for (let i = 0; i < 300 && quiet < 5; i++) {
      await this.pass(0.1);
      const here = await this.game.do((g) => ({ ready: g.state().stageReady, awaited: g.awaited().length }));
      quiet = here.ready && here.awaited === 0 ? quiet + 1 : 0;
    }
    expect(quiet, 'everybody should be on the stage').toBe(5);
    await this.pass(longer);
  }
  async #pixels(scale: number): Promise<void> {
    if (scale === this.#scale) return;
    this.#scale = scale;
    const { width, height } = APP;
    this.#hand ??= await this.page.context().newCDPSession(this.page);
    await this.#hand.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: scale,
      mobile: false,
    });
    await this.#hand.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  }

  /** false = nothing goes on by itself: a beat of the game waits until it is allowed again. What moves goes on moving. */
  async beats(run: boolean): Promise<void> {
    await this.page.evaluate((run) => window.film!.beats(run), run);
  }
  async box(id: string): Promise<{ x: number; y: number; width: number; height: number }> {
    const box = await this.page.getByTestId(id).filter({ visible: true }).first().boundingBox({ timeout: 10_000 });
    if (!box) throw new Error(`${id} is not on the screen`);
    return box;
  }
  /** The middle of something. */
  async spot(id: string): Promise<Spot> {
    const { x, y, width, height } = await this.box(id);
    return { x: x + width / 2, y: y + height / 2 };
  }

  async #touch(strokes: readonly Stroke[], ms: number): Promise<void> {
    const touchPoints = strokes.flatMap(({ from, to, at }, id) =>
      ms >= from && ms < to ? [{ ...at((ms - from) / (to - from)), id }] : [],
    );
    const more = touchPoints.length > this.#touching;
    if (!touchPoints.length && !this.#touching) return;
    const type = more ? 'touchStart' : touchPoints.length < this.#touching ? 'touchEnd' : 'touchMove';
    this.#touching = touchPoints.length;
    await this.#hand!.send('Input.dispatchTouchEvent', { type, touchPoints });
  }

  /** Fingers play without being filmed. */
  async play(strokes: readonly Stroke[], seconds: number): Promise<void> {
    for (let ms = 0; ms < seconds * 1000; ms += QUICK_MS / 2) {
      await this.#touch(strokes, ms);
      await this.pass(QUICK_MS / 2000);
    }
    await this.#touch([], 0);
  }

  /** Films. `also` = what else happens, after so many milliseconds. */
  async take(
    name: string,
    seconds: number,
    { strokes = [], also }: { strokes?: readonly Stroke[]; also?: { at: number; does(): Promise<unknown> } } = {},
  ): Promise<void> {
    const { folder, fps, scale, wanted } = this.#options;
    if (wanted && !wanted.includes(name)) {
      await this.play(strokes, seconds);
      return void (await also?.does());
    }
    const pictures = join(folder, name);
    rmSync(pictures, { recursive: true, force: true });
    mkdirSync(pictures, { recursive: true });
    await this.#pixels(scale);
    // the stage measures itself anew, and a canvas with another size is empty until it is drawn on
    await this.pass(0.1, 1000 / 30);
    const begins = await this.page.evaluate(() => window.film!.now());
    const count = Math.round(seconds * fps);
    const prints: string[] = [];
    for (let i = 0; i < count; i++) {
      const ms = (i * 1000) / fps;
      if (also && ms >= also.at && ms < also.at + 1000 / fps) await also.does();
      await this.#touch(strokes, ms);
      await this.page.evaluate(
        async ([step, dots]) => {
          const { film } = window;
          film!.dots(dots);
          await film!.step(step);
          await film!.drawn();
        },
        [1000 / fps, strokes.flatMap((one) => lightOf(one, ms) ?? [])] as const,
      );
      const { data } = await this.#hand!.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
      const picture = Buffer.from(data, 'base64');
      writeFileSync(join(pictures, `${String(i + 1).padStart(4, '0')}.jpg`), picture);
      if (i % Math.ceil(count / 4) === 0) prints.push(createHash('sha256').update(picture).digest('hex').slice(0, 12));
    }
    await this.#touch([], 0);
    await this.page.evaluate(() => window.film!.dots([]));
    await this.#pixels(1);
    const heard = await this.page.evaluate(() => window.film!.heard);
    const shot: Shot = { begins, seconds, fps, heard, prints };
    // a draft may have an odd width, and the colours of a photo are written down in another way than those of a film
    const film =
      'pad=ceil(iw/2)*2:ceil(ih/2)*2,scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709';
    await run('ffmpeg', [
      ...['-y', '-v', 'error', '-framerate', String(fps), '-i', join(pictures, '%04d.jpg'), '-vf', film],
      ...['-c:v', 'libx264', '-preset', 'fast', '-crf', '12', '-pix_fmt', 'yuv420p'],
      ...['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'],
      join(folder, `${name}.mp4`),
    ]);
    writeFileSync(join(folder, `${name}.json`), JSON.stringify(shot));
    console.log(`  ${name}: ${count} pictures, ${prints.join(' ')}`);
    expect(this.game.trouble, 'nothing may go wrong behind a film').toEqual([]);
  }
}
