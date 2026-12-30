/** Somebody who plays: waits until a thing is there, touches it, looks at every screen, and says where the play got stuck. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Vec2 } from '@game/core';
import type { Hand, Legs, Phone } from './body.ts';
import type { Thing } from './reading.ts';
import { canBeMet, find, listed, middle, nameless, spoken, whereabouts } from './reading.ts';

/** Whoever has touched something and sees nothing happen touches it again, after this part of the patience. */
const AGAIN = 2 / 15;
/**
 * The machine of GitHub is taken away after 150 minutes (look.yml), and with it everything that was not written down yet. The same day has
 * taken 50 minutes there and more than 80: the machines are not all equally fast, and now and then the emulator has to be switched on again.
 */
const DAY_MS = 125 * 60_000;
/** For everybody who plays in this program: a phone that is switched on again does not get a longer day. */
const BEDTIME = Date.now() + DAY_MS;
/** A quick finger. */
const TOUCH_MS = 70;
const LOOK_MS = 400;

type Wanted = string | RegExp;
const matches = (id: string | undefined, wanted: Wanted): boolean =>
  !!id && (typeof wanted === 'string' ? id === wanted : wanted.test(id));

export class Player {
  readonly said: string[] = [];
  /** What a screen reader has no words for: name of the thing, and the pictures on which it was seen. */
  readonly mute = new Map<string, string[]>();
  /** Everything that was there at the last look. A busy phone needs half a minute for one. */
  seen: Thing[] = [];
  private pictures = 0;

  constructor(
    readonly phone: Phone,
    private readonly folder: string,
    readonly hand: Hand,
    readonly legs: Legs,
  ) {
    mkdirSync(folder, { recursive: true });
  }

  say(line: string): void {
    console.log(line);
    this.said.push(line);
  }

  /** Everything in the windows of the app. A question of the system in front of it is no part of the plan: it stops the play. */
  async things(): Promise<Thing[]> {
    const panes = (await this.hand.look()).filter((pane) => !pane.system && pane.things.length);
    const front = panes[0];
    const { app: ours } = this.phone;
    if (front && front.app !== ours && !/inputmethod|launcher/.test(front.app))
      throw new Error(`${front.app} lies in front of the app: ${listed(front.things).join(' | ')}`);
    // places in the lists are counted anew when several windows are put one after the other
    const all: Thing[] = [];
    for (const { app, things } of panes.reverse()) {
      if (app !== ours) continue;
      const before = all.length;
      all.push(...things.map((one) => ({ ...one, in: one.in < 0 ? -1 : one.in + before })));
    }
    this.seen = all;
    return all;
  }

  /** The first of the wanted things that is there now. */
  async there(...wanted: Wanted[]): Promise<Thing | undefined> {
    if (Date.now() > BEDTIME) this.stuck(`${DAY_MS / 60_000} minutes were not enough for the whole day`);
    const things = await this.things();
    for (const one of wanted) {
      const found = things.findLast((thing) => matches(thing.id, one) && canBeMet(thing));
      if (found) return found;
    }
    return undefined;
  }

  /** Waits until one of them is there. */
  async see(...wanted: Wanted[]): Promise<Thing> {
    return (await this.within(this.phone.patience, ...wanted)) ?? this.stuck(`nobody has seen ${wanted.join(' or ')}`);
  }
  async within(ms: number, ...wanted: Wanted[]): Promise<Thing | undefined> {
    for (const end = Date.now() + ms; ; await sleep(LOOK_MS)) {
      const found = await this.there(...wanted);
      if (found || Date.now() > end) return found;
    }
  }
  async gone(id: string): Promise<void> {
    for (const end = Date.now() + this.phone.patience; await this.there(id); await sleep(LOOK_MS))
      if (Date.now() > end) this.stuck(`${id} does not go away`);
  }

  /** Waits until it does not move any more and answers to touches. */
  async still(id: string): Promise<Thing> {
    return (await this.stillThere(id, true)) ?? this.stuck(`there is no ${id}`);
  }
  /** The same for something that goes by itself when it is finished: undefined = it is gone. comes = it may still be on its way. */
  async stillThere(id: string, comes = false): Promise<Thing | undefined> {
    let before = '';
    for (const end = Date.now() + this.phone.patience; ; await sleep(LOOK_MS)) {
      const thing = await this.there(id);
      if (thing && !thing.off && String(thing.at) === before) return thing;
      if (!thing && !comes) return undefined;
      before = String(thing?.at);
      if (Date.now() < end) continue;
      if (!thing) return undefined;
      this.stuck(thing.off ? `${id} does not wake up` : `${id} never holds still`);
    }
  }

  /** Right now, wherever it is. */
  touch(thing: Thing): Promise<void> {
    return this.hand.draw(TOUCH_MS, [middle(thing)]);
  }

  /** Touches it. With something that has to come after it, it touches again when that does not come. */
  async tap(id: string, ...then: Wanted[]): Promise<Thing> {
    for (let touch = 1; ; touch++) {
      const thing = await this.still(id);
      await this.touch(thing);
      if (!then.length) return thing;
      const next = await this.within(this.phone.patience * (touch < 4 ? AGAIN : 1), ...then);
      if (next) {
        if (touch > 1) this.say(`  · ${id} has answered to touch number ${touch} only`);
        return next;
      }
      // on its way already, and only slow
      if (!(await this.there(id))) return this.see(...then);
      if (touch >= 4) this.stuck(`${id} does not answer`);
    }
  }

  /** For what opens a question: a second touch would fall beside the question that is just coming, and that means "no". */
  async tapOnce(id: string, ...then: Wanted[]): Promise<Thing> {
    await this.touch(await this.still(id));
    return this.see(...then);
  }

  /** Presses several things at the same time, each with a finger of its own. */
  async hold(ms: number, ...ids: string[]): Promise<void> {
    const places: Vec2[] = [];
    for (const id of ids) places.push(middle(await this.still(id)));
    await this.hand.draw(ms, ...places.map((place) => [place]));
  }

  /** Moves the page under the finger until this can be touched. */
  async reach(id: string, height: number): Promise<Thing> {
    for (let pulls = 0; pulls < 25; pulls++) {
      const thing = await this.there(id);
      // whatever is cut off at the lower edge is not there yet
      if (thing && thing.at[3] < height * 0.86) return this.still(id);
      const [x, from, to] = [thing ? middle(thing).x : 40, height * 0.7, height * 0.4];
      await this.hand.draw(500, [
        { x, y: from },
        { x, y: to },
        { x, y: to },
      ]);
      await sleep(LOOK_MS);
    }
    return this.stuck(`${id} is nowhere on this page`);
  }

  async words(id: string): Promise<string> {
    const things = await this.things();
    const thing = find(things, id);
    return thing ? spoken(things, things.indexOf(thing)) : '';
  }

  /** For our eyes a picture, for everybody else the names of what can be touched on it. */
  async picture(name: string, seen?: readonly Thing[]): Promise<void> {
    const file = `${String(++this.pictures).padStart(2, '0')}-${name}`;
    writeFileSync(join(this.folder, `${file}.png`), await this.phone.photo());
    const things = seen ?? (await this.things().catch((): Thing[] => []));
    for (const thing of nameless(things)) {
      const what = whereabouts(things, thing);
      this.mute.set(what, [...(this.mute.get(what) ?? []), file]);
    }
  }

  /** One part of the day. false = it got stuck, and everything that hangs on it cannot be played. Nobody can go on without a phone: that is an error. */
  async chapter(name: string, play: () => Promise<void>): Promise<boolean> {
    const start = Date.now();
    const { count, ms } = this.hand.looks;
    const time = (): string => {
      const looks = this.hand.looks.count - count;
      const each = (this.hand.looks.ms - ms) / Math.max(1, looks) / 1000;
      const busy = this.phone.busy();
      return `${Math.round((Date.now() - start) / 1000)} s, ${looks} looks of ${each.toFixed(1)} s${busy && `; ${busy}`}`;
    };
    try {
      await play();
      this.say(`✓ ${name} (${time()})`);
      return true;
    } catch (problem) {
      if (this.phone.gone()) throw problem;
      await this.legs.stand();
      this.say(`✘ ${name}: ${(problem as Error).message} (${time()})`);
      await this.picture(`stuck-${name.replace(/[^a-z]+/gi, '-').toLowerCase()}`);
      for (const line of listed(await this.things().catch((): Thing[] => []))) this.say(`    ${line}`);
      return false;
    }
  }

  stuck(why: string): never {
    throw new Error(why);
  }
}
