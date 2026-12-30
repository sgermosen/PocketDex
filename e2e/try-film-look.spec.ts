/** Scratch: films the seams of the walk, a picture every 250 ms of the game. Never kept. */
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { content } from '@game/content';
import type { MoodId, SpeciesId, Vec2 } from '@game/core';
import { ELEMENTS, effectOn, MINI_GAMES, miniGameFor, MOODS, SEAL_PATHS } from '@game/core';
import type { CDPSession, Page } from '@playwright/test';
import type {} from '../apps/mobile/src/debug/view.ts';
import { EDGE } from '../apps/mobile/src/meet/edge.ts';
import { filmClock } from './store/clock.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { play } from './support/games.ts';
import { root } from './support/ports.mjs';

const STEP_MS = 62.5;
const LOOKS_MS = 125;
const EVERY_MS = 250;
const BEGINS = Date.parse('2026-05-30T13:00:00Z');
const known = (id: SpeciesId) => content.speciesById.get(id)!;

const index = join(root, 'build/assets/audio/index.json');
const LENGTHS: Record<string, number> = existsSync(index)
  ? Object.fromEntries(
      (JSON.parse(readFileSync(index, 'utf8')) as Array<{ seconds: number; variations: string[] }>).flatMap(
        ({ seconds, variations }) => variations.map((file) => [file.replace('.m4a', ''), seconds]),
      ),
    )
  : {};

type Shape = 'phone' | 'tablet' | 'small';
interface Look {
  now: number;
  scene: string;
  phase: string;
  position: readonly number[];
  rotation: readonly number[];
  screen: string | null;
  heard: string[];
  words: string[];
  parts: string[];
}

/** One drawn picture, and what is there afterwards. Runs in the page. */
async function look([ms, from, whole]: readonly [number, number, boolean]): Promise<Look> {
  const film = window.film!;
  if (ms) await film.step(ms);
  // the browser says only then that an animation is over
  if (whole) await film.drawn();
  const g = globalThis.__game!;
  const words: string[] = [];
  const parts: string[] = [];
  const lightOf = (one: Element | null): number => {
    let light = 1;
    for (let up = one; up; up = up.parentElement) light *= Number(getComputedStyle(up).opacity);
    return light;
  };
  const inside = (box: DOMRect): boolean =>
    box.width > 4 &&
    box.height > 4 &&
    box.right > 0 &&
    box.left < innerWidth &&
    box.bottom > 0 &&
    box.top < innerHeight;
  if (whole) {
    const all = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = all.nextNode(); node; node = all.nextNode()) {
      const text = (node as Text).data.trim();
      const owner = node.parentElement!;
      if (!text || !owner.checkVisibility({ visibilityProperty: true })) continue;
      if (owner.closest('[data-testid^="harness"]')) continue;
      if (inside(owner.getBoundingClientRect()) && lightOf(owner) > 0.2) words.push(text.slice(0, 60));
    }
    for (const one of document.querySelectorAll('[data-testid]')) {
      if (!one.checkVisibility({ visibilityProperty: true })) continue;
      const box = one.getBoundingClientRect();
      if (!inside(box) || lightOf(one) < 0.2) continue;
      parts.push(`${one.getAttribute('data-testid')}@${Math.round(box.top)}`);
    }
  }
  const { scene, phase, position, rotation } = globalThis.__view!();
  return {
    now: film.now(),
    scene,
    phase,
    position,
    rotation,
    screen: g.state().screen,
    heard: film.heard
      .slice(from)
      .map(({ file, does, value }) => (does === 'play' ? file : does === 'volume' ? '' : `(${does} ${file} ${value.toFixed(2)})`)),
    words,
    parts,
  };
}

class Film {
  readonly game: Game;
  readonly page: Page;
  calm = false;
  readonly #name: string;
  readonly #folder: string;
  readonly #shape: Shape;
  #shown: Array<{ picture: string; note: string }> = [];
  #sheet = 0;
  #paper: Page | null = null;
  readonly #began = Date.now();
  #steps = 0;
  readonly #words = new Map<string, number>();
  #hand!: CDPSession;
  #rolling = false;
  #at = 0;
  #heard = 0;
  #before: Look | null = null;
  #moved = 0;
  #sounds: string[] = [];
  /** The last two pictures, as a grid of brightness: one that is unlike both of its neighbours is a flash. */
  #grids: Array<{ data: string; grid: number[]; note: string; at: number }> = [];
  #speed = { metres: 0, degrees: 0 };

  constructor(game: Game, name: string, folder: string, shape: Shape) {
    this.game = game;
    this.page = game.page;
    this.#name = `${name}.${shape}`;
    this.#folder = folder;
    this.#shape = shape;
    mkdirSync(folder, { recursive: true });
    rmSync(join(folder, `${this.#name}.txt`), { force: true });
  }
  #say(line: string): void {
    appendFileSync(join(this.#folder, `${this.#name}.txt`), `${line}\n`);
  }
  /** For me: how long this machine takes. */
  time(what: string): void {
    console.log(`   ${this.#name}: ${what} after ${((Date.now() - this.#began) / 1000).toFixed(0)} s, ${this.#steps} pictures drawn`);
  }
  /** Before the first page. slow = so many milliseconds until a file is there. */
  async prepare(slow = 0): Promise<void> {
    await this.page.addInitScript(filmClock, { begins: BEGINS, lengths: LENGTHS });
    if (slow)
      await this.page.addInitScript((ms) => {
        if (sessionStorage.getItem('film') !== 'still') return;
        const real = window.fetch;
        window.fetch = async (...all) => {
          if (/\.(glb|webp|png|hdr|ktx2)|assets/.test(String(all[0] instanceof Request ? all[0].url : all[0])))
            await new Promise((done) => setTimeout(done, ms));
          return real(...all);
        };
      }, slow);
  }
  /** The same phone with the 3D picture. From here on time stands still unless somebody lets it pass. */
  async open(time: string, quality: 'low' | 'normal' = 'normal'): Promise<void> {
    await this.game.do((g) => g.save());
    await this.page.evaluate(() => sessionStorage.setItem('film', 'still'));
    await this.page.goto('/');
    const there = await this.page.evaluate(() =>
      window.film!.pass(60_000, 100, () => globalThis.__game?.ready() === true),
    );
    expect(there, 'the app should be there').toBe(true);
    await this.game.do(
      (g, [time, quality, calm]) => {
        g.quality(quality);
        if (calm) g.stores.device.getState().change({ calmMotion: true });
        void g.setTime(time);
        g.services.audio.unlock();
      },
      [time, quality, this.calm] as const,
    );
    await this.page.addStyleTag({
      content: '[data-testid^="harness"]{display:none!important} *{touch-action:none!important;caret-color:transparent}',
    });
    this.#hand = await this.page.context().newCDPSession(this.page);
    this.time('open');
  }

  async #step(ms = STEP_MS): Promise<Look> {
    const seen = await this.page.evaluate(look, [ms, this.#heard, this.#rolling] as const);
    this.#steps++;
    this.#heard += seen.heard.length;
    if (!this.#rolling) {
      this.#before = seen;
      return seen;
    }
    this.#at += ms;
    const at = `${(this.#at / 1000).toFixed(2)}`;
    const { heard, words } = seen;
    for (const sound of heard) if (sound) this.#say(`${at} ♪ ${sound}`);
    this.#sounds.push(...heard.filter((one) => one && !one.startsWith('(')));
    const before = this.#before;
    if (before && (before.phase !== seen.phase || before.scene !== seen.scene || before.screen !== seen.screen))
      this.#say(`${at} == ${seen.screen}: ${seen.scene} ${seen.phase}`);
    if (before && before.scene === seen.scene) {
      const far = Math.hypot(...seen.position) + 1;
      const metres = Math.hypot(...seen.position.map((part, i) => part - before.position[i]!)) / far;
      const degrees = Math.max(
        ...seen.rotation.map((part, i) => Math.abs(((part - before.rotation[i]! + 540) % 360) - 180)),
      );
      this.#moved = Math.max(this.#moved, degrees);
      const { metres: usual, degrees: turned } = this.#speed;
      if (seen.phase === before.phase && (metres > 3 * usual + 0.04 || degrees > 3 * turned + 2.5))
        this.#say(`${at} ~~~~~~ the camera jumps (${seen.phase}): ${metres.toFixed(3)} of its way, ${degrees.toFixed(1)} degrees`);
      this.#speed = { metres, degrees };
    }
    for (const one of new Set(words))
      if (!this.#words.has(one)) {
        this.#words.set(one, this.#at);
        this.#say(`${at} + ${one}`);
      }
    for (const [one, since] of this.#words)
      if (!words.includes(one)) {
        this.#words.delete(one);
        const lived = this.#at - since;
        this.#say(`${at} - ${one}${lived < 700 ? `   <<<<<< only ${lived} ms` : ''}`);
      }
    this.#before = seen;
    if (Math.round(this.#at) % LOOKS_MS) return seen;
    const { data } = await this.#hand.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    await this.#flashes(data, `${at} ${seen.screen} · ${seen.scene} ${seen.phase}`);
    if (Math.round(this.#at) % EVERY_MS === 0) await this.#shoot(seen, data);
    return seen;
  }
  async #flashes(data: string, note: string): Promise<void> {
    this.#paper ??= await this.page.context().newPage();
    const grid = await this.#paper.evaluate(async (data) => {
      const picture = new Image();
      picture.src = `data:image/jpeg;base64,${data}`;
      await picture.decode();
      const canvas = new OffscreenCanvas(6, 12);
      const pen = canvas.getContext('2d', { willReadFrequently: true })!;
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(picture, 0, 0, 6, 12);
      const { data: dots } = pen.getImageData(0, 0, 6, 12);
      return Array.from({ length: 72 }, (_, i) => dots[i * 4]! * 0.3 + dots[i * 4 + 1]! * 0.59 + dots[i * 4 + 2]! * 0.11);
    }, data);
    this.#grids = [...this.#grids.slice(-2), { data, grid, note, at: this.#at }];
    const [a, b, c] = this.#grids;
    if (!a || !b || !c) return;
    const odd = b.grid.filter(
      (light, i) =>
        Math.abs(light - a.grid[i]!) > 22 &&
        Math.abs(light - c.grid[i]!) > 22 &&
        Math.sign(light - a.grid[i]!) === Math.sign(light - c.grid[i]!),
    ).length;
    if (odd < 8) return;
    this.#say(`${b.note} ###### a flash in ${odd} of 72 places`);
    this.#flash.push(...[a, b, c].map(({ data, note }) => ({ picture: data, note: `<b>FLASH</b> ${note}` })));
  }
  #flash: Array<{ picture: string; note: string }> = [];
  async #shoot({ scene, phase, screen, parts }: Look, data: string, name = ''): Promise<void> {
    const sounds = this.#sounds.filter((one) => !/^step/.test(one));
    this.#say(`${(this.#at / 1000).toFixed(2)} [] ${parts.filter((one) => !/^(hud|tab-)/.test(one)).join(' ')}`);
    this.#shown.push({
      picture: data,
      note: `<b>${name || (this.#at / 1000).toFixed(2)}</b> ${screen} · ${scene} ${phase} · ${this.#moved.toFixed(1)}°<br>${sounds.length ? `♪ ${sounds.join(', ')}` : ''}`,
    });
    this.#moved = 0;
    this.#sounds = [];
    if (this.#shown.length === (this.#shape === 'tablet' ? 15 : 12)) await this.print();
  }

  /** So many seconds pass, and nobody films. */
  async pass(seconds: number): Promise<void> {
    const before = this.#rolling;
    this.#rolling = false;
    for (let left = seconds * 1000; left > 0; left -= 100) await this.#step(100);
    this.#rolling = before;
  }
  /** The last model is there and the camera stands still, and then so many seconds more. */
  async everybody(longer = 0.5): Promise<void> {
    let quiet = 0;
    for (let i = 0; i < 200 && quiet < 5; i++) {
      await this.pass(0.1);
      const here = await this.game.do((g) => g.state().stageReady && g.awaited().length === 0);
      quiet = here ? quiet + 1 : 0;
    }
    expect(quiet, 'everybody should be on the stage').toBe(5);
    await this.pass(longer);
    this.time('everybody');
  }
  async roll(seconds: number): Promise<void> {
    if (!this.#rolling) {
      this.#rolling = true;
      this.#say(`---- ${this.#name}`);
    }
    for (let left = seconds * 1000; left > 0; left -= STEP_MS) await this.#step();
  }
  /** One single picture with a name. */
  async snap(name: string): Promise<void> {
    const seen = await this.page.evaluate(look, [0, this.#heard, true] as const);
    this.#heard += seen.heard.length;
    this.#sounds.push(...seen.heard.filter((one) => one && !one.startsWith('(')));
    const { data } = await this.#hand.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    this.#say(`-- ${name}: ${seen.words.join(' | ')}`);
    await this.#shoot(seen, data, name);
  }

  isThere(id: string): Promise<boolean> {
    return this.page.getByTestId(id).filter({ visible: true }).first().isVisible();
  }
  /** Time passes until this is there. */
  async until(id: string, seconds = 20): Promise<void> {
    for (let i = 0; i < (seconds * 1000) / STEP_MS && !(await this.isThere(id)); i++) await this.#step();
    expect(await this.isThere(id), `${id} should be there`).toBe(true);
  }
  async spot(id: string): Promise<Vec2> {
    const box = await this.page.getByTestId(id).filter({ visible: true }).first().boundingBox({ timeout: 10_000 });
    if (!box) throw new Error(`${id} is not on the screen`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }
  async fingers(all: readonly Vec2[]): Promise<void> {
    const type = all.length > this.#down ? 'touchStart' : all.length < this.#down ? 'touchEnd' : 'touchMove';
    this.#down = all.length;
    await this.#hand.send('Input.dispatchTouchEvent', { type, touchPoints: all.map((one, id) => ({ ...one, id })) });
  }
  #down = 0;
  async tap(id: string): Promise<void> {
    const at = await this.spot(id);
    this.#say(`${(this.#at / 1000).toFixed(2)} >> tap ${id}`);
    await this.fingers([at]);
    await this.#step();
    await this.fingers([]);
    await this.#step();
  }
  /** Fingers along these ways, one point in every step. */
  async draw(ways: readonly (readonly Vec2[])[]): Promise<void> {
    const longest = Math.max(...ways.map((way) => way.length));
    for (let i = 0; i < longest; i++) {
      await this.fingers(ways.map((way) => way[Math.min(i, way.length - 1)]!));
      await this.#step();
    }
    await this.fingers([]);
    await this.#step();
  }

  /** What was filmed since the last time, side by side on a sheet of paper. */
  async print(): Promise<void> {
    const some = this.#shown;
    this.#shown = [];
    if (!some.length) return;
    this.#sheet++;
    await this.#lay(some, String(this.#sheet).padStart(2, '0'));
    this.time(`sheet ${this.#sheet}`);
  }
  async end(): Promise<void> {
    await this.print();
    for (let i = 0; i < Math.min(4, this.#flash.length / 12); i++)
      await this.#lay(this.#flash.slice(i * 12, i * 12 + 12), `flash-${i + 1}`);
  }
  async #lay(some: ReadonlyArray<{ picture: string; note: string }>, page: string): Promise<void> {
    this.#paper ??= await this.page.context().newPage();
    const paper = this.#paper;
    const { width, height } = this.page.viewportSize()!;
    const across = this.#shape === 'tablet' ? 5 : 6;
    const wide = Math.floor(1560 / across) - 6;
    const high = Math.round((wide * height) / width);
    await paper.setViewportSize({ width: 1560, height: Math.ceil(some.length / across) * (high + 40) });
    await paper.setContent(
      `<style>body{margin:0;display:flex;flex-wrap:wrap;gap:0 6px;font:11px/13px sans-serif;background:#fff}figure{margin:0;width:${wide}px;height:${high + 40}px;overflow:hidden}img{width:${wide}px;height:${high}px;display:block}</style>${some
        .map(
          ({ picture, note }) =>
            `<figure><img src="data:image/jpeg;base64,${picture}"><figcaption>${note}</figcaption></figure>`,
        )
        .join('')}`,
      { waitUntil: 'load' },
    );
    await paper.screenshot({ path: join(this.#folder, `${this.#name}.${page}.png`) });
  }
}

/** Somebody who has been outside before, with a globe in an invented town. */
async function family(game: Game, size: Shape): Promise<void> {
  await game.open({ age: 'kid', size, at: '2026-05-30T15:00' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    await g.place(400);
    g.parent(false);
  });
}
async function outside(game: Game): Promise<void> {
  await game.do(async (g) => {
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  });
}
/** Until the town has arrived the globe is a meadow. */
async function town(film: Film): Promise<void> {
  for (let i = 0; i < 100; i++) {
    if (await film.game.do((g) => Boolean(g.stores.world.getState().map?.attribution))) return;
    await film.pass(0.2);
  }
  throw new Error('There is no town');
}
const nobodyElse = (game: Game): Promise<void> =>
  game.do((g) => {
    const met = g
      .state()
      .world.near.flatMap(({ from }) => (from.kind === 'wild' ? [`s:${from.slot}:${from.window}`] : []));
    const claims = Object.fromEntries(met.map((key) => [key, Number.MAX_SAFE_INTEGER]));
    g.stores.game.setState(({ player }) => ({ player: { ...player, claims: { ...player.claims, ...claims } } }));
  });

/** The most common one with this feeling, whose model is on this machine. */
const oneWith = (mood: MoodId): SpeciesId =>
  content.species
    .filter((one) => one.mood === mood && one.rarity === 'common' && existsSync(join(root, 'build/assets/creatures', `${one.id}.glb`)))
    .sort((a, b) => Number(b.realm === 'cozy-hollow') - Number(a.realm === 'cozy-hollow'))[0]?.id ??
  content.species.find((one) => one.mood === mood)!.id;

/** A meeting that has come as far as the charms, and then its game with real hands. */
const gameOf =
  (mood: MoodId) =>
  async (game: Game, film: Film, size: Shape): Promise<void> => {
    const who = oneWith(mood);
    const species = known(who);
    console.log(`   ${mood}: ${who} plays ${MINI_GAMES[mood]}`);
    await family(game, size);
    await outside(game);
    await game.do(
      (g, [who, mood]) => {
        g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(who) }, mode: 'steps' });
        g.run({ type: 'purify.feeling', guess: mood });
      },
      [who, mood] as const,
    );
    await film.open('2026-05-30T15:05');
    await film.until('charm-table');
    await film.everybody(1);
    await film.snap('charms');
    const { charms } = (await game.state()).player.encounter!;
    const soft = charms.find((one) => effectOn(one, species) === 'soft') ?? charms[0]!;
    await film.tap(`charm-${soft}`);
    await film.pass(0.4);
    await film.snap('chosen');
    await film.until('game-glass');
    await film.snap('comes');
    await film.pass(0.7);
    await film.snap('begins');
    const spec = miniGameFor(mood, 'classic', species.rarity);
    for await (const moment of play(game, { spec })) await film.snap(moment);
    await game.page.mouse.up();
    await film.snap('is over');
    await film.pass(0.6);
    await film.snap('answer');
    await film.pass(1.5);
    await film.snap('later');
    await film.pass(3);
    await film.snap('next');
  };

const STORIES: Record<string, (game: Game, film: Film, size: Shape) => Promise<void>> = {
  ...Object.fromEntries(MOODS.map((mood) => [`play-${mood}`, gameOf(mood)])),
  async door(game, film, size) {
    await family(game, size);
    await film.open('2026-05-30T15:05');
    await town(film);
    await film.everybody(1);
    await film.roll(0.5);
    await film.tap('start-walk');
    await film.roll(3);
    const [big, small] = [await film.spot('thumb-big'), await film.spot('thumb-small')];
    await film.fingers([big]);
    await film.roll(0.3);
    await film.fingers([big, small]);
    for (let i = 0; i < 60 && !(await game.state()).player.outing; i++) await film.roll(0.1);
    await film.roll(0.3);
    await film.fingers([]);
    await film.roll(12);
  },
  async mist(game, film, size) {
    await family(game, size);
    await outside(game);
    await film.open('2026-05-30T15:05');
    await town(film);
    await film.pass(1);
    await nobodyElse(game);
    await game.do((g) => void g.call('snoozle'));
    await film.everybody(2);
    await film.roll(0.5);
    await film.tap('say-hello');
    await film.roll(7);
    const { mood } = known('snoozle');
    await film.until(`feeling-${mood}`);
    await film.tap(`feeling-${mood}`);
    await film.until('charm-table');
    await film.roll(1);
    const { charms } = (await game.state()).player.encounter!;
    const soft = charms.find((one) => effectOn(one, known('snoozle')) === 'soft') ?? charms[0]!;
    await film.tap(`charm-${soft}`);
    await film.roll(3);
    await film.tap('encounter-later');
    await film.roll(1);
    await film.tap('dialog-yes');
    await film.roll(5);
  },
  async colours(game, film, size) {
    await family(game, size);
    await outside(game);
    await game.do(
      (g, { mood, soft }) => {
        const now = () => g.stores.game.getState().player.encounter!;
        g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call('snoozle') }, mode: 'steps' });
        g.run({ type: 'purify.feeling', guess: mood });
        while (now().phase === 'soothe')
          g.run({ type: 'purify.round', charm: now().charms.find((one) => soft.includes(one)) ?? now().charms[0]!, score: 1 });
      },
      { mood: known('snoozle').mood, soft: ELEMENTS.filter((one) => effectOn(one, known('snoozle')) === 'soft') },
    );
    await film.open('2026-05-30T15:05');
    await film.until('ribbon-glass');
    await film.everybody(1);
    await film.roll(0.5);
    const glass = (await game.page.getByTestId('ribbon-glass').filter({ visible: true }).boundingBox())!;
    const inside = glass.width - EDGE * 2;
    const way = SEAL_PATHS[known('snoozle').seal].map(({ x, y }) => ({
      x: glass.x + EDGE + x * inside,
      y: glass.y + EDGE + y * inside,
    }));
    await film.draw([way.filter((_, i) => i % Math.ceil(way.length / 30) === 0 || i === way.length - 1)]);
    await film.until('encounter-talked', 15);
    await film.roll(2.5);
    await film.tap('encounter-talked');
    await film.until('encounter-go-on', 5);
    await film.roll(1);
    await film.tap('encounter-go-on');
    await film.roll(8);
  },
  async fire(game, film, size) {
    await family(game, size);
    await outside(game);
    await game.do(async (g) => {
      await g.walk(320, 45);
      g.befriend('snoozle');
      g.befriend('plumpo');
    });
    await film.open('2026-05-30T15:20');
    await town(film);
    await film.everybody(1);
    await film.roll(0.5);
    await film.tap('to-campfire');
    await film.roll(1);
    await film.tap('dialog-yes');
    await film.roll(6);
    for (let i = 0; i < 6; i++) {
      if (!(await film.isThere('card-next'))) break;
      await film.tap('card-next');
      await film.roll(1);
    }
    await film.tap('campfire-home');
    await film.roll(5);
    await film.tap('good-night');
    await film.roll(7);
  },
  async glass(game, film, size) {
    await family(game, size);
    await outside(game);
    await film.open('2026-05-30T15:05');
    await town(film);
    await film.everybody(2);
    await film.roll(0.5);
    const { width, height } = game.page.viewportSize()!;
    const pinch = async (from: number, to: number): Promise<void> => {
      const way = Array.from({ length: 9 }, (_, i) => from + ((to - from) * i) / 8);
      await film.draw([-1, 1].map((side) => way.map((away) => ({ x: width / 2 + side * away, y: height * 0.42 }))));
    };
    for (let i = 0; i < 4; i++) await pinch(140, 30);
    await film.roll(4);
    for (let i = 0; i < 4; i++) await pinch(30, 140);
    await film.roll(4);
  },
  async tabs(game, film, size) {
    await family(game, size);
    await outside(game);
    await game.do((g) => void g.befriend('snoozle'));
    await film.open('2026-05-30T15:05');
    await town(film);
    await film.everybody(2);
    await film.roll(0.5);
    await film.tap('tab-garden');
    await film.roll(4);
    await film.tap('tab-globe');
    await film.roll(5);
    await film.tap('tab-album');
    await film.roll(1.5);
    await film.tap('tab-globe');
    await film.roll(2.5);
  },
};

const VARIANTS = { '': 0, ' slow': 350, ' calm': 0 } as const;
for (const size of ['phone', 'tablet', 'small'] as const)
  for (const [variant, slow] of Object.entries(VARIANTS))
    for (const [name, story] of Object.entries(STORIES))
      test(`${name} ${size}${variant}`, async ({ game }, info) => {
        test.setTimeout(15 * 60_000);
        const folder = join(root, '.shots', basename(info.file, '.spec.ts'));
        const film = new Film(game, `${name}${variant.replace(' ', '-')}`, folder, size);
        film.calm = variant === ' calm';
        await film.prepare(slow);
        try {
          await story(game, film, size);
        } finally {
          await film.end();
        }
      });
