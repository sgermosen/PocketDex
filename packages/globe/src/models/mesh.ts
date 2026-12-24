/** Collects triangles. Map axes (x east, y north, z up) go in, 3D axes (x east, y up, z south) come out. */
import type { MeshPart } from '@game/glb';
import type { Colour } from './colour.ts';

const byte = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255);

/** Unit vector to the sun in map axes, for baked light only: a friendly morning in the south-east. */
const SUN = [0.379, -0.485, 0.788] as const;

export class Mesh {
  vertices = 0;
  private readonly baked: boolean;
  private count = 0;
  private positions = new Float32Array(3 * 1024);
  private normals = new Float32Array(3 * 1024);
  private colors = new Uint8Array(4 * 1024);
  private indices = new Uint32Array(3 * 2048);

  /** `baked`: sunlight goes into the colours, for engines or phones that draw without lights. */
  constructor(baked = false) {
    this.baked = baked;
  }

  get triangles(): number {
    return this.count / 3;
  }

  /** Position and normal in map axes: x east, y north, z up. The normal gets length 1. */
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: Colour, light = 1): number {
    const i = this.vertices++;
    if (i * 3 + 3 > this.positions.length) this.growVertices();
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    // level ground keeps exactly the colour of the theme
    if (this.baked)
      light *=
        0.57 + 0.43 * (Math.max(0, (nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) / l) / SUN[2]) + 0.07 * (nz / l - 1);
    const { positions: p, normals: n, colors: k } = this;
    p[i * 3] = x;
    p[i * 3 + 1] = z;
    p[i * 3 + 2] = -y;
    n[i * 3] = nx / l;
    n[i * 3 + 1] = nz / l;
    n[i * 3 + 2] = -ny / l;
    k[i * 4] = byte(c[0] * light);
    k[i * 4 + 1] = byte(c[1] * light);
    k[i * 4 + 2] = byte(c[2] * light);
    k[i * 4 + 3] = 255;
    return i;
  }

  /** Counter-clockwise when seen from outside. */
  triangle(a: number, b: number, c: number): void {
    if (this.count + 3 > this.indices.length) {
      const bigger = new Uint32Array(this.indices.length * 2);
      bigger.set(this.indices);
      this.indices = bigger;
    }
    this.indices[this.count++] = a;
    this.indices[this.count++] = b;
    this.indices[this.count++] = c;
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }

  /** null when nothing was drawn. */
  part(material: number): MeshPart | null {
    if (!this.count) return null;
    const n = this.vertices;
    const indices = this.indices.subarray(0, this.count);
    return {
      positions: this.positions.slice(0, n * 3),
      normals: this.normals.slice(0, n * 3),
      colors: this.colors.slice(0, n * 4),
      indices: n < 65536 ? Uint16Array.from(indices) : indices.slice(),
      material,
    };
  }

  private growVertices(): void {
    const grow = <T extends Float32Array | Uint8Array>(old: T, fresh: T): T => {
      fresh.set(old);
      return fresh;
    };
    this.positions = grow(this.positions, new Float32Array(this.positions.length * 2));
    this.normals = grow(this.normals, new Float32Array(this.normals.length * 2));
    this.colors = grow(this.colors, new Uint8Array(this.colors.length * 2));
  }
}
