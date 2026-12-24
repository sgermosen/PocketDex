/** The way along roads from one point of the map to another. Looks only at the part of the map in between. */
import type { Vec2 } from '@game/core';
import { Heap } from '../geometry/heap.ts';
import { crossing, hypot, shareOnSegment } from '../geometry/lines.ts';
import type { Ground } from '../map/ground.ts';

/** A road that ends this close to another one is meant to meet it. */
const MEET_M = 5;
/** Feet like paths more than streets, and streets more than big roads (major, street, path, meadow). */
const EFFORT = [1.7, 1, 0.9, 1.4];
const MARGIN_M = 130;
/** The way from the garden to the road. */
const TO_ROAD_M = 90;
const DOORS = 3;
export const OFF_ROAD = 3;

export interface Route {
  /** x, y, x, y... with both ends. */
  p: number[];
  /** Class of every part between two points: index of major, street, path, or OFF_ROAD. */
  cls: number[];
}

/** Two points on two pieces of road (piece, share) that belong together. */
type Joint = [i: number, t: number, k: number, u: number];

/** null when no road connects the two points. */
export function routeBetween(ground: Ground, from: Vec2, to: Vec2): Route | null {
  const all = ground.radiusM * 2;
  for (const margin of [MARGIN_M, MARGIN_M * 4, all]) {
    const found = search(ground, from, to, margin);
    if (found || margin >= all) return found;
  }
  return null;
}

function search(ground: Ground, from: Vec2, to: Vec2, margin: number): Route | null {
  const p = ground.pieces;
  const near = (x0: number, y0: number, x1: number, y1: number, grow: number): Set<number> => {
    const found = new Set<number>();
    ground.roads.near(
      Math.min(x0, x1) - grow,
      Math.min(y0, y1) - grow,
      Math.max(x0, x1) + grow,
      Math.max(y0, y1) + grow,
      (i) => {
        found.add(i);
      },
    );
    return found;
  };
  const region = near(from.x, from.y, to.x, to.y, margin);
  const cuts = new Map<number, number[]>([...region].map((i) => [i, [0, 1]]));
  const joints: Joint[] = [];
  const join = (...joint: Joint): void => {
    joints.push(joint);
    cuts.get(joint[0])!.push(joint[1]);
    cuts.get(joint[2])!.push(joint[3]);
  };
  for (const i of region)
    for (const k of near(p.ax[i]!, p.ay[i]!, p.bx[i]!, p.by[i]!, MEET_M))
      if (k > i && region.has(k)) meet(ground, i, k, join);

  const net = new Net();
  const at = (i: number, t: number): number =>
    net.node(p.ax[i]! + (p.bx[i]! - p.ax[i]!) * t, p.ay[i]! + (p.by[i]! - p.ay[i]!) * t);
  const ends = [from, to].map((point) => {
    const doors = [...region]
      .map((i) => {
        const t = shareOnSegment(point.x, point.y, p.ax[i]!, p.ay[i]!, p.bx[i]!, p.by[i]!);
        const [dx, dy] = [
          p.ax[i]! + (p.bx[i]! - p.ax[i]!) * t - point.x,
          p.ay[i]! + (p.by[i]! - p.ay[i]!) * t - point.y,
        ];
        return { i, t, d: hypot(dx, dy) };
      })
      .filter((d) => d.d <= TO_ROAD_M)
      .sort((a, b) => a.d - b.d)
      .slice(0, DOORS);
    for (const { i, t } of doors) cuts.get(i)!.push(t);
    const node = net.lonely(point.x, point.y);
    for (const { i, t } of doors) net.link(node, at(i, t), OFF_ROAD);
    return node;
  });
  for (const [i, list] of cuts) {
    list.sort((a, b) => a - b);
    for (let n = 1; n < list.length; n++) net.link(at(i, list[n - 1]!), at(i, list[n]!), p.cls[i]!);
  }
  for (const [i, t, k, u] of joints) net.link(at(i, t), at(k, u), 2);
  return net.shortest(ends[0]!, ends[1]!);
}

/** Finds where two pieces of road cross or where one ends at the other. */
function meet(ground: Ground, i: number, k: number, join: (...joint: Joint) => void): void {
  const p = ground.pieces;
  const [a, b] = [i, k].map((n) => [p.ax[n]!, p.ay[n]!, p.bx[n]!, p.by[n]!] as const) as [
    readonly [number, number, number, number],
    readonly [number, number, number, number],
  ];
  const t = crossing(...a, ...b);
  if (t >= 0) return join(i, t, k, crossing(...b, ...a));
  // an end that touches the other piece in its middle; ends that lie on each other are the same node anyway
  for (const [one, s, two, r] of [
    [i, a, k, b],
    [k, b, i, a],
  ] as const) {
    for (const end of [0, 1]) {
      const [ex, ey] = [s[end * 2]!, s[end * 2 + 1]!];
      const u = shareOnSegment(ex, ey, ...r);
      const gap = hypot(r[0] + (r[2] - r[0]) * u - ex, r[1] + (r[3] - r[1]) * u - ey);
      const same = gap < 0.3 && (u === 0 || u === 1);
      if (gap <= MEET_M && !same) join(one, end, two, u);
    }
  }
}

class Net {
  private readonly x: number[] = [];
  private readonly y: number[] = [];
  /** Triples of node, cost and class. */
  private readonly next: number[][] = [];
  private readonly ids = new Map<string, number>();

  lonely(x: number, y: number): number {
    this.x.push(x);
    this.y.push(y);
    return this.next.push([]) - 1;
  }

  /** The same place is the same node, to about a hand's width. */
  node(x: number, y: number): number {
    const key = `${Math.round(x * 4)},${Math.round(y * 4)}`;
    let id = this.ids.get(key);
    if (id === undefined) {
      id = this.lonely(x, y);
      this.ids.set(key, id);
    }
    return id;
  }

  link(a: number, b: number, cls: number): void {
    if (a === b) return;
    const cost = hypot(this.x[a]! - this.x[b]!, this.y[a]! - this.y[b]!) * EFFORT[cls]!;
    this.next[a]!.push(b, cost, cls);
    this.next[b]!.push(a, cost, cls);
  }

  /** A* */
  shortest(start: number, end: number): Route | null {
    const n = this.x.length;
    const cost = new Float64Array(n).fill(Number.POSITIVE_INFINITY);
    const back = new Int32Array(n).fill(-1);
    const way = new Uint8Array(n);
    const guess = (i: number): number => hypot(this.x[i]! - this.x[end]!, this.y[i]! - this.y[end]!) * 0.9;
    const open = new Heap();
    cost[start] = 0;
    open.push(guess(start), start);
    while (open.size) {
      const at = open.pop();
      if (at === end) break;
      const list = this.next[at]!;
      for (let k = 0; k < list.length; k += 3) {
        const to = list[k]!;
        const total = cost[at]! + list[k + 1]!;
        if (total >= cost[to]! - 1e-9) continue;
        cost[to] = total;
        back[to] = at;
        way[to] = list[k + 2]!;
        open.push(total + guess(to), to);
      }
    }
    if (back[end]! < 0) return null;
    const route: Route = { p: [], cls: [] };
    for (let i = end; i >= 0; i = back[i]!) {
      route.p.unshift(this.x[i]!, this.y[i]!);
      if (back[i]! >= 0) route.cls.unshift(way[i]!);
    }
    return route;
  }
}
