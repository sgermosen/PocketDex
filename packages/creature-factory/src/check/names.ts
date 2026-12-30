import { OUTLINES } from '../geometry/outlines.ts';
import { KIT } from '../kit/index.ts';
import type { Argument, Arguments } from '../look/arguments.ts';
import { SOCKETS } from '../look/sockets.ts';
import type { PartSpec } from '../look/types.ts';
import {
  DEFORMER_WORDS,
  EYE,
  FACE,
  LIFE,
  LOOK,
  MOVE_WORDS,
  PLACE,
  SHAPE_WORDS,
  STICKER,
  SURFACE,
} from '../look/words.ts';
import { hexToRgb, luminance, makePalette } from '../paint/color.ts';
import { EYES } from '../paint/eyes.ts';
import { FINISHES } from '../paint/finishes.ts';
import { MOUTHS } from '../paint/mouths.ts';
import { PAINTS } from '../paint/patterns.ts';
import { error, type Problem, unknown, warning } from './problem.ts';

type Json = Record<string, unknown>;
const isObject = (x: unknown): x is Json => x !== null && typeof x === 'object' && !Array.isArray(x);
const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isNumbers = (x: unknown): x is number[] => Array.isArray(x) && x.every(isNumber);
const isText = (x: unknown): x is string => typeof x === 'string';

/** What people look for who know other 3D programs. */
const ELSEWHERE: Record<string, string> = {
  sphere: 'take "ball"',
  cube: 'take a "ball" with "sq": 5, or a "slab"',
  box: 'take a "ball" with "sq": 5, a "slab", or the kit part "box"',
  cylinder: 'take a "lathe" with the profile [[0, 0], [0.3, 0, 0.05], [0.3, 1, 0.05], [0, 1]]',
  cone: 'take a "lathe" with the profile [[0, 0], [0.3, 0, 0.05], [0, 0.6]]',
  capsule: 'take a "tube" with a path of two points',
  torus: 'take "ring"',
  plane: 'take "sheet"',
};

/** What a shape cannot be built without. */
const NEEDS: Record<string, readonly string[]> = {
  lathe: ['prof'],
  tube: ['path'],
  slab: ['out'],
  cutout: ['out'],
  loop: ['out'],
  scatter: ['item'],
  row: ['item', 'path'],
};

/** Finds misspelt and missing words without building anything, and reports all of them at once. */
export class NameCheck {
  readonly problems: Problem[] = [];
  readonly #letters: string[];
  readonly #color: (ref: string) => unknown;
  readonly #ids = new Set<string>();

  constructor(readonly look: Json) {
    const palette = isObject(look.pal) ? (look.pal as Record<string, string>) : {};
    this.#letters = Object.keys(palette);
    this.#color = makePalette(palette);
  }

  run(creature: boolean): Problem[] {
    const { look } = this;
    this.#options('the recipe', look, LOOK);
    this.#palette();
    if (!Array.isArray(look.parts) || !look.parts.length) this.#error('The recipe needs "parts", the body first');
    else this.#parts(look.parts, '', true);
    if (creature && Array.isArray(look.parts) && look.parts.length && !this.#ids.has('body')) {
      this.#error('One part needs "id": "body": arms, hats and the face find their places on it');
    }
    if (isObject(look.face)) this.#face(look.face, 'face');
    else if (creature) this.#error('The face is missing: every creature needs "face": {...}');
    if (Array.isArray(look.faces)) look.faces.forEach((f, i) => isObject(f) && this.#face(f, `faces[${i}]`));
    if (Array.isArray(look.stickers)) {
      look.stickers.forEach((s, i) => {
        if (!isObject(s)) return;
        this.#options(`stickers[${i}]`, s, STICKER);
        if (isText(s.on)) this.#host(`stickers[${i}]`, s.on);
      });
    }
    if (isObject(look.life)) this.#options('life', look.life, LIFE);
    if (isObject(look.pose)) {
      for (const [name, angles] of Object.entries(look.pose)) {
        if (!isNumbers(angles) || angles.length !== 3) this.#error(`pose.${name} needs three angles [nod, turn, tilt]`);
      }
    }
    return this.problems;
  }

  #error(message: string): void {
    if (!this.problems.some((p) => p.message === message)) this.problems.push(error(message));
  }

  #palette(): void {
    if (!isObject(this.look.pal) || !this.#letters.length) {
      this.#error('The palette is missing: "pal": {"a": "#f2b14c", "b": "#e4574c", ...}');
      return;
    }
    for (const [letter, value] of Object.entries(this.look.pal)) {
      if (!/^[a-zA-Z_]+$/.test(letter)) this.#error(`pal.${letter}: colour names consist of letters only`);
      if (!isText(value) || !/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(value)) {
        this.#error(`pal.${letter}: "${value}" is not a colour like "#f2b14c"`);
      } else if (luminance(hexToRgb(value)) < 0.05) {
        this.problems.push(
          warning(`pal.${letter}: ${value} is almost black; a deep colour (#33202c, #26304f) looks richer`),
        );
      }
    }
  }

  #paletteColor(where: string, ref: unknown): void {
    if (!isText(ref)) {
      this.#error(`${where}: ${JSON.stringify(ref)} is not a colour`);
      return;
    }
    try {
      this.#color(ref);
    } catch (problem) {
      const { message } = problem as Error;
      const letter = /^Unknown colour "(.+?)"/.exec(message)?.[1];
      this.#error(
        letter
          ? `${where}: colour "${letter}" is not in the palette (it has ${this.#letters.join(', ')})`
          : `${where}: cannot read the colour "${ref}"; write "a", "a+20", "a-20", "a*b30" or "#f2b14c"`,
      );
    }
  }

  /** The first table wins when two know the same word, and leads the list of suggestions. */
  #options(where: string, given: Json, ...tables: Arguments[]): void {
    const known: Arguments = Object.assign({}, ...tables, ...tables.toReversed());
    for (const [name, value] of Object.entries(given)) {
      // null removes something that a relative has; underscore = note of the artist
      if (value === null || name.startsWith('_')) continue;
      const argument = known[name];
      if (!argument) this.#error(`${where}: ${unknown('option', name, Object.keys(known)).replace(/^U/, 'u')}`);
      else this.#value(`${where}.${name}`, argument, value);
    }
  }

  #value(where: string, { kind, choices }: Argument, value: unknown): void {
    const wants = (ok: boolean, what: string) => {
      if (!ok) this.#error(`${where}: expected ${what}, found ${JSON.stringify(value)?.slice(0, 60)}`);
      return ok;
    };
    if (kind === 'number') wants(isNumber(value), 'a number');
    else if (kind === 'numbers') wants(isNumbers(value), 'a list of numbers');
    else if (kind === 'size') wants(isNumber(value) || isNumbers(value), 'a number or a list of numbers');
    else if (kind === 'points') wants(Array.isArray(value) && value.every(isNumbers), 'a list of points [[x, y], ...]');
    else if (kind === 'flag') wants(typeof value === 'boolean', 'true or false');
    else if (kind === 'text') {
      if (wants(isText(value), 'a word') && choices?.length && !choices.includes(value as string)) {
        this.#error(`${where}: ${unknown('choice', value as string, choices)}`);
      }
    } else if (kind === 'texts') wants(Array.isArray(value) && value.every(isText), 'a list of words');
    else if (kind === 'color') this.#paletteColor(where, value);
    else if (kind === 'colors') {
      if (wants(Array.isArray(value), 'a list of colours'))
        for (const c of value as unknown[]) this.#paletteColor(where, c);
    } else if (kind === 'fade') this.#fade(where, value);
    else if (kind === 'finish') {
      if (wants(isText(value), 'a finish') && !FINISHES[value as string]) {
        this.#error(`${where}: ${unknown('finish', value as string, Object.keys(FINISHES))}`);
      }
    } else if (kind === 'paint') this.#paint(where, value);
    else if (kind === 'bands') {
      const ok = Array.isArray(value) && value.every((b) => Array.isArray(b) && isNumber(b[0]) && isNumber(b[1]));
      if (wants(ok, 'a list of rings [[from, to, colour], ...]')) {
        for (const band of value as unknown[][]) this.#paletteColor(where, band[2]);
      }
    } else if (kind === 'move') this.#move(where, value);
    else if (kind === 'parts' && wants(Array.isArray(value), 'a list of parts')) this.#parts(value as unknown[], where);
  }

  #fade(where: string, value: unknown): void {
    const list = Array.isArray(value) ? value.slice(0, 2) : [value];
    if (Array.isArray(value) && value.length < 2) this.#error(`${where}: a fade needs two colours [low, high]`);
    for (const c of list) this.#paletteColor(where, c);
  }

  #paint(where: string, value: unknown): void {
    if (!Array.isArray(value)) {
      this.#error(`${where}: paint is a list of layers [{"p": "dots", ...}, ...]`);
      return;
    }
    for (const layer of value) {
      const name = isObject(layer) ? layer.p : undefined;
      if (!isText(name)) this.#error(`${where}: every layer needs the name of a paint in "p"`);
      else if (!PAINTS[name]) this.#error(`${where}: ${unknown('paint', name, Object.keys(PAINTS))}`);
      else {
        const { p: _p, ...rest } = layer as Json;
        const outlined = 'out' in PAINTS[name].args || 'shape' in PAINTS[name].args;
        this.#options(`${where} "${name}"`, rest, PAINTS[name].args, outlined ? SHAPE_WORDS.loop.args : {});
        for (const key of ['out', 'shape'])
          if (outlined && isText(rest[key])) this.#outline(`${where}.${key}`, rest[key]);
      }
    }
  }

  #outline(where: string, name: string): void {
    if (!OUTLINES[name]) this.#error(`${where}: ${unknown('outline', name, Object.keys(OUTLINES))}`);
  }

  #move(where: string, value: unknown): void {
    if (!Array.isArray(value)) {
      this.#error(`${where}: a movement is a list like ["sway", 8, 0.5]`);
      return;
    }
    for (const move of Array.isArray(value[0]) ? value : [value]) {
      const [kind, ...numbers] = move as unknown[];
      if (!isText(kind) || !MOVE_WORDS[kind])
        this.#error(`${where}: ${unknown('movement', String(kind), Object.keys(MOVE_WORDS))}`);
      if (!numbers.every(isNumber)) this.#error(`${where}: after "${kind}" only numbers may follow`);
    }
  }

  #parts(parts: readonly unknown[], above: string, top = false): void {
    parts.forEach((part, i) => {
      if (!isObject(part)) {
        this.#error(`${above || 'parts'}[${i}] is not a part`);
        return;
      }
      this.#part(
        part as PartSpec,
        `${above ? `${above}/` : ''}${part.id ?? part.use ?? part.shape ?? `part ${i + 1}`}`,
        top,
      );
    });
  }

  #part(part: PartSpec, where: string, top: boolean): void {
    const says = ['use', 'shape', 'parts'].filter((key) => part[key] !== undefined);
    const kit = part.use === undefined ? undefined : KIT[part.use];
    if (!says.length) this.#error(`${where}: needs "use" (kit part), "shape" or "parts"`);
    else if (part.use !== undefined && !kit)
      this.#error(`${where}: ${unknown('kit part', part.use, Object.keys(KIT))}`);
    else if (part.shape !== undefined && !SHAPE_WORDS[part.shape]) {
      const other = ELSEWHERE[String(part.shape)];
      this.#error(
        `${where}: ${other ? `there is no "${part.shape}", ${other}` : unknown('shape', String(part.shape), Object.keys(SHAPE_WORDS))}`,
      );
    } else {
      const { use: _use, shape: _shape, ...rest } = part;
      const args = part.shape ? SHAPE_WORDS[part.shape].args : {};
      if (kit) this.#options(where, rest, kit.args, PLACE);
      else this.#options(where, rest, args, SURFACE, PLACE);
      for (const name of NEEDS[part.shape ?? ''] ?? [])
        if (part[name] === undefined) this.#error(`${where}: "${part.shape}" needs "${name}": ${args[name].about}`);
    }
    if (typeof part.out === 'string' && part.shape) this.#outline(where, part.out);
    if ((part.shape === 'slab' || part.shape === 'cutout') && part.out === 'moon')
      this.#error(`${where}: "moon" only works as paint; use the kit part "moon"`);
    if (part.shape === 'slab' && part.out === 'puzzle')
      this.#error(`${where}: a slab would fill the holes of a puzzle piece, take "shape": "cutout"`);
    this.#socket(where, part.on);
    if (top && kit?.ahead && part.at) {
      const turned = Array.isArray(part.rot) ? Number(part.rot[0]) : 0;
      if (turned < 45 || turned > 135)
        this.#error(`${where}: with "at" it points to the sky; "rot": [90, 0, 0] turns it to the viewer`);
    }
    if (Array.isArray(part.deform)) {
      for (const step of part.deform) {
        const name = Array.isArray(step) ? String(step[0]) : String(step);
        if (!Array.isArray(step) || !DEFORMER_WORDS[name]) {
          this.#error(`${where}.deform: ${unknown('deformer', name, Object.keys(DEFORMER_WORDS))}`);
        }
      }
    }
    if (part.alpha !== undefined && part.mat !== 'glass' && part.mat !== 'gel') {
      this.#error(`${where}: "alpha" only works with the finishes "glass" and "gel"`);
    }
    if (isObject(part.item)) this.#part(part.item as PartSpec, `${where}.item`, false);
    if (isText(part.host)) this.#host(where, part.host);
    const id = part.id ?? part.use;
    if (id) {
      if (top && part.id && this.#ids.has(part.id)) {
        this.problems.push(
          warning(`${where}: the id "${part.id}" is used twice`, '; "on" and "extends" only find the first one'),
        );
      }
      this.#ids.add(id);
      if (part.mirror ?? kit?.place?.mirror) for (const side of ['R', 'L']) this.#ids.add(id + side);
      if (kit?.place?.id) this.#ids.add(kit.place.id);
    }
  }

  #socket(where: string, on: PartSpec['on']): void {
    if (on === undefined || on === null) return;
    const socket = isText(on) ? { at: on } : on;
    if (!isObject(socket)) this.#error(`${where}.on: expected the name of a socket or {"at": ..., "p": ...}`);
    else {
      if (socket.at !== undefined && !SOCKETS[String(socket.at)]) {
        this.#error(`${where}.on: ${unknown('socket', String(socket.at), Object.keys(SOCKETS))}`);
      }
      const known = ['at', 'p', 'az', 'el', 'y', 'uv', 'sink', 'out', 'upright'];
      for (const key of Object.keys(socket))
        if (!known.includes(key)) this.#error(`${where}.on: ${unknown('option', key, known)}`);
      if (isText(socket.p)) this.#host(`${where}.on`, socket.p);
    }
  }

  #host(where: string, id: string): void {
    if (id === 'body' || this.#ids.has(id)) return;
    const known = [...this.#ids];
    this.#error(`${where}: there is no part "${id}" above this one (known are ${known.join(', ') || 'none'})`);
  }

  /** A number in another measure than the one that is meant, like degrees or "1 = normal", paints blots on the face. */
  #within(where: string, value: unknown, least: number, most: number): void {
    if (typeof value === 'number' && (value < least || value > most))
      this.#error(`${where}: ${value} is not between ${least} and ${most}`);
  }

  #face(face: Json, where: string): void {
    this.#options(where, face, FACE);
    for (const id of [face.on ?? []].flat()) if (isText(id) && !this.#ids.has(`${id}R`)) this.#host(where, id);
    for (const key of ['mouth', 'happy', 'sad', 'calm']) {
      const mouth = face[key];
      if (isText(mouth) && !MOUTHS[mouth])
        this.#error(`${where}.${key}: ${unknown('mouth', mouth, Object.keys(MOUTHS))}`);
    }
    if (face.blush !== undefined && face.blush !== false && face.blush !== null)
      this.#paletteColor(`${where}.blush`, face.blush);
    const kind = isObject(face.eye) ? face.eye.kind : face.eye;
    if (isObject(face.eye)) this.#options(`${where}.eye`, face.eye, EYE);
    this.#within(`${where}.line`, face.line, 0.04, 0.3);
    const shape = isObject(face.eye) && isObject(face.eye.shape) ? face.eye.shape : {};
    this.#within(`${where}.eye.shape.tilt`, shape.tilt, -0.5, 0.5);
    this.#within(`${where}.eye.shape.lid`, shape.lid, 0, 0.8);
    if (kind !== undefined && !EYES[String(kind)]) {
      this.#error(`${where}.eye: ${unknown('kind of eye', String(kind), Object.keys(EYES))}`);
    }
  }
}
