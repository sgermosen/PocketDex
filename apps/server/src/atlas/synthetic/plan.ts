/** What a neighbourhood is made of while it is being invented. Everything is in metres from its south-west corner. */
import type { RoadClass, SpotKind, Vec2 } from '@game/core';
import { Curve } from './curve.ts';

export interface Street {
  c: RoadClass;
  /** Distance from the middle line to where front gardens may begin. */
  half: number;
  curve: Curve;
  /** Places where other streets begin or cross, as distances along the curve. */
  joints: number[];
}

/** Clear space on each side of the middle line. */
export const HALF_WIDTH = { major: 7.5, street: 5, path: 2.5 } as const;

export interface Building {
  h: number;
  p: Vec2[];
}

export interface Spot extends Vec2 {
  k: SpotKind;
}

export class Plan {
  readonly streets: Street[] = [];
  readonly parks: Vec2[][] = [];
  readonly water: Vec2[][] = [];
  readonly buildings: Building[] = [];
  readonly spots: Spot[] = [];

  street(c: RoadClass, points: readonly Vec2[]): Street {
    const street: Street = { c, half: HALF_WIDTH[c], curve: new Curve(points), joints: [] };
    this.streets.push(street);
    return street;
  }

  spot(k: SpotKind, at: Vec2): void {
    this.spots.push({ k, x: at.x, y: at.y });
  }
}
