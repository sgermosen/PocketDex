/**
 * Time for a film. It runs inside of the page, before the app, and takes the place of every clock that the app knows: Date, performance, timers,
 * requestAnimationFrame, the animations of the browser, chance and the loudspeaker. From then on time passes only when somebody lets it, one picture
 * after the other, however long a machine without a graphics card draws at it. What comes from outside (files, pictures, letters) is waited for
 * between two pictures, so it costs no time of the film, and the same steps lead to the same picture.
 *
 * One function without imports, because Playwright sends its text into the page.
 */

/** What the loudspeaker was told. `voice` = number of the player, `file` = name of the sound without its ending. */
export interface Heard {
  /** Milliseconds since the page was opened, in the time of the film. */
  at: number;
  voice: number;
  file: string;
  does: 'play' | 'stop' | 'volume' | 'rate';
  /** play: where in the file it begins, in seconds. volume and rate: the new value. */
  value: number;
  loop: boolean;
}
export interface Dot {
  x: number;
  y: number;
  radius: number;
  /** 0 to 1. */
  light: number;
}
export interface FilmClock {
  now(): number;
  /** Time passes: one drawn picture, and everything that was due until then. */
  step(ms: number): Promise<void>;
  /** Many steps. Ends early when `until` says so, and then answers true. */
  pass(ms: number, each: number, until?: () => boolean): Promise<boolean>;
  /** false = whatever would go on by itself after a while waits. */
  beats(run: boolean): void;
  /** The browser has really drawn what stands there. */
  drawn(): Promise<void>;
  /** Fingers on the glass, as light. */
  dots(all: readonly Dot[]): void;
  heard: Heard[];
}
declare global {
  interface Window {
    film?: FilmClock;
    letPass?(ms: number): Promise<void>;
  }
}

export interface ClockOptions {
  /** The moment at which every page begins. */
  begins: number;
  /** Seconds that a sound lasts, by its name. */
  lengths: Record<string, number>;
}

export function filmClock({ begins, lengths }: ClockOptions): void {
  if (window.film || window.top !== window || !location.protocol.startsWith('http')) return;
  /** Time runs on by itself while everything is prepared. The page of the film itself waits for every step. */
  const runs = sessionStorage.getItem('film') !== 'still';
  const realTimeout = window.setTimeout.bind(window);
  const realFrame = window.requestAnimationFrame.bind(window);
  let now = 0;

  // ---------------------------------------------------------------- what is still on its way

  let onTheWay = 0;
  const wait = <T>(work: Promise<T>): Promise<T> => {
    onTheWay++;
    const done = (): void => void onTheWay--;
    work.then(done, done);
    return work;
  };
  /** Replaces a function that answers later by one that is waited for. */
  const follow = (owner: object, names: readonly string[]): void => {
    const place = owner as Record<string, (...all: unknown[]) => Promise<unknown>>;
    for (const name of names) {
      const real = place[name];
      if (!real) continue;
      place[name] = function (this: unknown, ...all: unknown[]) {
        return wait(real.apply(this, all));
      };
    }
  };
  follow(window, ['fetch', 'createImageBitmap']);
  follow(Response.prototype, ['arrayBuffer', 'blob', 'json', 'text']);
  follow(Blob.prototype, ['arrayBuffer', 'text']);
  follow(HTMLImageElement.prototype, ['decode']);
  follow(WebAssembly, ['compile', 'compileStreaming', 'instantiate', 'instantiateStreaming']);
  follow(SubtleCrypto.prototype, ['digest', 'importKey', 'sign', 'verify']);
  const arrives = (thing: EventTarget, good: string, bad: string): void => {
    onTheWay++;
    const done = (): void => {
      thing.removeEventListener(good, done);
      thing.removeEventListener(bad, done);
      onTheWay--;
    };
    thing.addEventListener(good, done);
    thing.addEventListener(bad, done);
  };
  for (const kind of [HTMLImageElement, HTMLScriptElement]) {
    const src = Object.getOwnPropertyDescriptor(kind.prototype, 'src')!;
    Object.defineProperty(kind.prototype, 'src', {
      ...src,
      set(this: HTMLImageElement | HTMLScriptElement, value: string) {
        if (value) arrives(this, 'load', 'error');
        src.set!.call(this, value);
      },
    });
  }
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (this: XMLHttpRequest, ...all) {
    arrives(this, 'loadend', 'loadend');
    send.apply(this, all);
  };

  const asked = (owner: object, names: readonly string[]): void => {
    const place = owner as Record<string, (...all: unknown[]) => IDBRequest>;
    for (const name of names) {
      const real = place[name]!;
      place[name] = function (this: unknown, ...all: unknown[]) {
        const request = real.apply(this, all);
        arrives(request, 'success', 'error');
        return request;
      };
    }
  };
  asked(IDBFactory.prototype, ['open']);
  asked(IDBObjectStore.prototype, ['get', 'put', 'delete']);

  const { port1, port2 } = new MessageChannel();
  const turns: Array<() => void> = [];
  port1.onmessage = () => turns.shift()?.();
  const turn = (): Promise<void> =>
    new Promise((done) => {
      turns.push(done);
      port2.postMessage(0);
    });
  /** Nothing is on its way any more, and whoever has waited for it has had a turn. */
  const quiet = async (): Promise<void> => {
    for (let calm = 0, looks = 0; calm < 4; looks++) {
      await turn();
      if (onTheWay === 0 && document.fonts.status !== 'loading') calm++;
      else {
        calm = 0;
        await new Promise((done) => realTimeout(done, 1));
      }
      // something that never comes must not end the film
      if (looks > 20_000) return console.warn(`The film does not wait any longer for ${onTheWay} files`);
    }
  };

  // ---------------------------------------------------------------- clocks

  Performance.prototype.now = () => now;
  Object.defineProperty(Event.prototype, 'timeStamp', { get: () => now });
  const RealDate = Date;
  const filmDate = function (this: unknown, ...all: unknown[]) {
    if (!new.target) return new RealDate(begins + now).toString();
    return Reflect.construct(RealDate, all.length ? all : [begins + now], new.target);
  } as unknown as DateConstructor;
  Object.setPrototypeOf(filmDate, RealDate);
  Object.defineProperty(filmDate, 'prototype', { value: RealDate.prototype });
  filmDate.now = () => Math.round(begins + now);
  window.Date = filmDate;

  /** Below this a timer is not a beat: something is being drawn, or the app looks around. */
  const BEAT_MS = 500;
  let beats = true;
  interface Timer {
    at: number;
    pause: number;
    every: number | null;
    run: () => void;
  }
  const timers = new Map<number, Timer>();
  let names = 1_000_000;
  const start = (then: unknown, ms: unknown, every: boolean, rest: unknown[]): number => {
    const pause = Math.max(every ? 1 : 0, Number(ms) || 0);
    const run = (): void => void (typeof then === 'function' ? then(...rest) : undefined);
    timers.set(++names, { at: now + pause, pause, every: every ? pause : null, run });
    return names;
  };
  const stop = (name?: number): void => void timers.delete(name ?? -1);
  Object.assign(window, {
    setTimeout: (then: unknown, ms?: unknown, ...rest: unknown[]) => start(then, ms, false, rest),
    setInterval: (then: unknown, ms?: unknown, ...rest: unknown[]) => start(then, ms, true, rest),
    clearTimeout: stop,
    clearInterval: stop,
    requestIdleCallback: (then: (left: IdleDeadline) => void) =>
      start(() => then({ didTimeout: false, timeRemaining: () => 10 }), 1, false, []),
    cancelIdleCallback: stop,
  });
  let frames = new Map<number, FrameRequestCallback>();
  window.requestAnimationFrame = (then) => {
    frames.set(++names, then);
    return names;
  };
  window.cancelAnimationFrame = (name) => void frames.delete(name ?? -1);

  // chance: the same row of numbers in every run
  let seed = 20_261_230;
  const chance = (): number => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  Math.random = chance;
  Crypto.prototype.getRandomValues = <T extends ArrayBufferView | null>(view: T): T => {
    if (view) {
      const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(chance() * 256);
    }
    return view;
  };

  // ---------------------------------------------------------------- animations of the browser

  const begun = new WeakMap<Animation, number>();
  function animate(): void {
    for (const one of document.getAnimations()) {
      if (one.playState === 'finished') continue;
      const since = begun.get(one) ?? now;
      if (!begun.has(one)) {
        begun.set(one, now);
        one.pause();
      }
      const at = now - since;
      const endTime = one.effect?.getComputedTiming().endTime;
      if (typeof endTime === 'number' && at >= endTime) one.finish();
      else one.currentTime = at;
    }
  }

  // ---------------------------------------------------------------- the loudspeaker

  const heard: Heard[] = [];
  let voices = 0;
  // no #names in here: the test runner turns them into helpers that the page does not know
  class Speaker extends EventTarget {
    readonly voice = ++voices;
    paused = true;
    ended = false;
    muted = false;
    loop = false;
    preservesPitch = true;
    crossOrigin: string | null = null;
    error = null;
    readyState = 4;
    private source = '';
    private loud = 1;
    private speed = 1;
    /** Where it stood, and when that was. */
    private stood = 0;
    private since = 0;
    private end = 0;
    constructor(src = '') {
      super();
      this.src = src;
    }
    get src(): string {
      return this.source;
    }
    set src(value: string) {
      this.source = value;
      if (value) start(() => this.tell('loadeddata'), 0, false, []);
    }
    get file(): string {
      return decodeURIComponent(this.source.split('?')[0]!.split('/').pop()!).replace(/(\.[0-9a-f]{32})?\.m4a$/, '');
    }
    get duration(): number {
      return lengths[this.file] ?? 1;
    }
    get currentTime(): number {
      const at = this.paused ? this.stood : this.stood + ((now - this.since) / 1000) * this.speed;
      return this.loop ? at % this.duration : Math.min(at, this.duration);
    }
    set currentTime(value: number) {
      this.stood = value;
      this.since = now;
      if (!this.paused) this.note('play', value);
      this.plan();
      this.tell('seeked');
    }
    get volume(): number {
      return this.loud;
    }
    set volume(value: number) {
      if (value === this.loud) return;
      this.loud = value;
      this.note('volume', value);
    }
    get playbackRate(): number {
      return this.speed;
    }
    set playbackRate(value: number) {
      const at = this.currentTime;
      this.stood = at;
      this.since = now;
      this.speed = value;
      this.note('rate', value);
      this.plan();
    }
    async play(): Promise<void> {
      if (!this.paused) return;
      if (this.ended) this.stood = 0;
      this.ended = false;
      this.paused = false;
      this.since = now;
      this.note('play', this.stood);
      this.plan();
      this.tell('play');
    }
    pause(): void {
      if (this.paused) return;
      this.stood = this.currentTime;
      this.paused = true;
      stop(this.end);
      this.note('stop', this.stood);
      this.tell('pause');
    }
    load(): void {}
    setAttribute(): void {}
    removeAttribute(): void {}
    private note(does: Heard['does'], value: number): void {
      heard.push({ at: now, voice: this.voice, file: this.file, does, value, loop: this.loop });
    }
    private plan(): void {
      stop(this.end);
      if (this.paused || this.loop) return;
      const left = ((this.duration - this.currentTime) / this.speed) * 1000;
      this.end = start(
        () => {
          this.pause();
          this.ended = true;
          this.tell('ended');
        },
        left,
        false,
        [],
      );
    }
    private tell(name: string): void {
      const event = new Event(name);
      (this as unknown as Record<string, ((event: Event) => void) | null>)[`on${name}`]?.(event);
      this.dispatchEvent(event);
    }
  }
  window.Audio = Speaker as unknown as typeof Audio;

  // ---------------------------------------------------------------- the film itself

  async function step(ms: number): Promise<void> {
    const end = now + ms;
    if (!beats) for (const timer of timers.values()) if (timer.pause >= BEAT_MS) timer.at += ms;
    for (;;) {
      let next: [number, Timer] | null = null;
      for (const one of timers) if (one[1].at <= end && (!next || one[1].at < next[1].at)) next = one;
      if (!next) break;
      const [name, timer] = next;
      now = Math.max(now, timer.at);
      if (timer.every === null) timers.delete(name);
      else timer.at = now + timer.every;
      try {
        timer.run();
      } catch (error) {
        reportError(error);
      }
      await turn();
    }
    now = end;
    await quiet();
    const all = frames;
    frames = new Map();
    for (const run of all.values()) run(now);
    await quiet();
    animate();
  }
  const lights: HTMLElement[] = [];
  window.film = {
    now: () => now,
    step,
    async pass(ms, each, until) {
      for (let left = ms; left > 0; left -= each) {
        if (until?.()) return true;
        await step(Math.min(each, left));
      }
      return until?.() ?? true;
    },
    beats(run) {
      beats = run;
    },
    drawn: () => new Promise((done) => realFrame(() => realFrame(() => done()))),
    dots(all) {
      while (lights.length < all.length) {
        const light = document.createElement('i');
        light.setAttribute('aria-hidden', 'true');
        light.style.cssText =
          'position:fixed;z-index:2147483647;pointer-events:none;translate:-50% -50%;border-radius:50%;background:radial-gradient(circle,#fff 0 22%,#ffe9a6 36%,#ffc64d99 60%,#ffb02e00 100%)';
        document.body.append(light);
        lights.push(light);
      }
      for (const [i, light] of lights.entries()) {
        const dot = all[i];
        light.style.opacity = String(dot?.light ?? 0);
        if (!dot) continue;
        const size = `${dot.radius * 2}px`;
        Object.assign(light.style, { left: `${dot.x}px`, top: `${dot.y}px`, width: size, height: size });
      }
    },
    heard,
  };
  // the hands of e2e/support/games.ts play in this time, too
  window.letPass = (ms) => window.film!.pass(ms, 50).then(() => undefined);
  if (!runs) return;
  const goOn = (): void => void step(1000 / 30).then(() => realTimeout(goOn, 4));
  realTimeout(goOn, 0);
}
