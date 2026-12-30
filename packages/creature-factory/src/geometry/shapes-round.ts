import { clamp, lerp, randomFrom, range, splinePointAt, steps, TAU, vec3 } from './math.ts';
import { Patch } from './patch.ts';
import {
  aroundRibs,
  type Flute,
  fluteAt,
  lengthParameters,
  onRibs,
  type Row,
  resample,
  roundedProfile,
  segments,
  segmentsAround,
  squircle,
  tuneQuality,
  withCuts,
} from './profile.ts';

export interface BallSpec {
  r?: number | number[];
  sq?: number | number[];
  half?: boolean;
  nu?: number;
  nv?: number;
  cuts?: number[];
}

/**
 * Superellipsoid. r: radii, sq: [horizontal, vertical] squareness (2 = sphere, 4 = soft box).
 * half: for blobs pressed onto a body (muzzles, pads, cheeks). Only the side that faces +z is built, with its
 * rings around that axis, so the outline the player sees is much rounder for the same triangles.
 */
export function ball(s: BallSpec, quality: number): Patch {
  const [rx, ry, rz] = vec3(s.r, 0.5);
  const [eh, ev] = Array.isArray(s.sq) ? s.sq : [s.sq ?? 2, s.sq ?? 2];
  if (s.half) return halfBall(s, quality, [rx, ry, rz], [eh, ev]);
  const big = Math.max(rx, rz, ry * 0.8);
  const q = tuneQuality(quality, big);
  const nu = segments(s.nu, segmentsAround(big, q), q, 6) + 1;
  const nv = segments(s.nv, Math.max(5, Math.round((nu - 1) * 0.58)), q, 4) + 1;
  const us = steps(nu);
  const [rows, vs] = withCuts(
    steps(nv).map((t) => [-Math.PI / 2 + Math.PI * t]),
    steps(nv),
    s.cuts,
  );
  const patch = new Patch(us, vs, { poleA: true, poleB: true });
  rows.forEach(([phi], j) => {
    const c = Math.cos(phi);
    const y = Math.sin(phi);
    const k = squircle(c, y, ev);
    for (let i = 0; i < nu; i++) {
      const a = us[i] * TAU + Math.PI;
      const sx = Math.sin(a);
      const cz = Math.cos(a);
      const h = squircle(cz, sx, eh);
      patch.set(i, j, sx * h * c * k * rx, y * k * ry, cz * h * c * k * rz);
    }
  });
  return patch;
}

function halfBall(s: BallSpec, quality: number, [rx, ry, rz]: number[], [eh, ev]: number[]): Patch {
  const big = Math.max(rx, ry);
  const q = tuneQuality(quality, big);
  const nu = segments(s.nu, Math.round(segmentsAround(big, q) * 1.3), q, 8) + 1;
  const nv = segments(s.nv, Math.max(4, Math.round(nu * 0.24)), q, 3);
  const us = steps(nu);
  const start = -0.75; // a little behind the widest ring, where the part is already inside its host
  const rows = [start, ...range(nv + 1).map((j) => lerp(start, Math.PI / 2, j / nv))];
  const patch = new Patch(
    us,
    rows.map((_, j) => j / (nv + 1)),
    { poleA: true, poleB: true },
  );
  rows.forEach((phi, j) => {
    const c = j ? Math.cos(phi) : 0;
    const z = Math.sin(phi);
    const k = squircle(Math.cos(phi), z, ev);
    for (let i = 0; i < nu; i++) {
      const a = us[i] * TAU;
      const h = squircle(Math.cos(a), Math.sin(a), eh);
      patch.set(i, j, Math.cos(a) * h * c * k * rx, Math.sin(a) * h * c * k * ry, z * k * rz);
    }
  });
  return patch;
}

export interface FluffSpec {
  r?: number | number[];
  bumps?: number;
  amp?: number;
  width?: number;
  seed?: number;
  nu?: number;
  nv?: number;
}

/** Ball covered with soft round bumps in a single skin: cream, lint, moss, cloud, pom-pom. */
export function fluff(s: FluffSpec, quality: number): Patch {
  const [rx, ry, rz] = vec3(s.r, 0.3);
  const n = s.bumps ?? 16;
  const amp = s.amp ?? 0.3;
  const random = randomFrom(s.seed ?? 1);
  const q = tuneQuality(quality, Math.max(rx, ry, rz));
  const count = (x: number) => Math.max(8, Math.round(x * q));
  const patch = ball(
    { r: 1, nu: count(s.nu ?? clamp(12 + n * 0.9, 16, 38)), nv: count(s.nv ?? clamp(9 + n * 0.55, 11, 24)) },
    1,
  );
  const bumps = range(n).map((i) => {
    const y = 1 - (2 * (i + 0.5)) / n;
    const a = i * 2.39996 + random() * 0.7;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(a) * r, y, Math.sin(a) * r, 0.8 + random() * 0.45];
  });
  const angular = (s.width ?? 1.9) / Math.sqrt(n);
  patch.eachPoint((x, y, z, out) => {
    let best = 0;
    for (const b of bumps) {
      const distance = (2 * (1 - (x * b[0] + y * b[1] + z * b[2]))) / (angular * angular * b[3]);
      if (distance < 1) best = Math.max(best, Math.sqrt(1 - distance) * b[3]);
    }
    const k = 1 - amp * 0.5 + amp * best;
    out[0] = x * k * rx;
    out[1] = y * k * ry;
    out[2] = z * k * rz;
  });
  return patch;
}

export interface LatheSpec {
  prof: number[][];
  smooth?: boolean | number;
  round?: number;
  sec?: number | number[];
  stretch?: number | number[];
  flute?: Flute;
  closed?: boolean;
  nu?: number;
  nv?: number;
  cuts?: number[];
}

/**
 * Surface of revolution. prof: [[radius, y, fillet?], ...] along the outside skin; v runs from bottom to top
 * even if the profile is written the other way round.
 * smooth: spline instead of filleted lines. sec: cross-section squareness, number or [bottom, top].
 */
export function lathe(given: LatheSpec, quality: number): Patch {
  const s = runsDown(given.prof) ? { ...given, prof: given.prof.slice().reverse() } : given;
  // [width, depth], or one factor for each axis
  const [sx, , sz] =
    Array.isArray(s.stretch) && s.stretch.length === 2 ? [s.stretch[0], 1, s.stretch[1]] : vec3(s.stretch, 1);
  const widest = Math.max(...s.prof.map((p) => p[0]));
  const q = tuneQuality(quality, widest * Math.max(sx, sz));
  let rows = s.smooth ? splineRows(s, q) : cornerRows(s, q, widest);
  let vs = lengthParameters(rows);
  [rows, vs] = withCuts(rows, vs, s.cuts);
  const flute = s.flute;
  const wanted = flute ? Math.min(aroundRibs(flute, flute.fine ?? 4, q), 112) : 0;
  const nu = onRibs(flute, segments(s.nu, Math.max(segmentsAround(widest * Math.max(sx, sz), q), wanted), q, 6)) + 1;
  const us = steps(nu);
  const patch = new Patch(us, vs, {
    poleA: rows[0][0] < 1e-5,
    poleB: rows[rows.length - 1][0] < 1e-5,
    wrapV: !!s.closed,
  });
  const [e0, e1] = Array.isArray(s.sec) ? s.sec : [s.sec ?? 2, s.sec ?? 2];
  const valley = flute ? new Float32Array(patch.count) : undefined;
  patch.valley = valley;
  rows.forEach(([r, y], j) => {
    const v = vs[j];
    const e = lerp(e0, e1, v);
    for (let i = 0; i < nu; i++) {
      const a = us[i] * TAU + Math.PI;
      const sine = Math.sin(a);
      const cosine = Math.cos(a);
      let k = r * squircle(cosine, sine, e);
      if (flute && valley) {
        const rib = fluteAt(flute, us[i], v);
        k *= 1 + rib;
        valley[j * nu + i] = clamp(-rib / Math.abs(flute.a || 1));
      }
      patch.set(i, j, sine * k * sx, y, cosine * k * sz);
    }
  });
  return patch;
}

/** True if the outside of the profile is mostly walked downwards, which would turn the part inside out. */
function runsDown(prof: readonly Row[]): boolean {
  let area = 0;
  for (let i = 1; i < prof.length; i++) area += (prof[i][0] + prof[i - 1][0]) * (prof[i][1] - prof[i - 1][1]);
  return area < 0;
}

function splineRows(s: LatheSpec, q: number): Row[] {
  const m = segments(s.nv, Math.round(clamp(s.prof.length * 3.2, 8, 26) * Math.sqrt(q)), q);
  const points = s.prof.map((p) => [p[0], p[1]]);
  const rows = resample(
    range(81).map((i) => splinePointAt(points, i / 80)),
    m + 1,
  );
  if (s.prof[0][0] === 0) rows[0][0] = 0;
  if (s.prof[s.prof.length - 1][0] === 0) rows[m][0] = 0;
  return rows;
}

function cornerRows(s: LatheSpec, q: number, widest: number): Row[] {
  let total = 0;
  for (let i = 1; i < s.prof.length; i++) {
    total += Math.hypot(s.prof[i][0] - s.prof[i - 1][0], s.prof[i][1] - s.prof[i - 1][1]);
  }
  const longest = total / Math.max(3, (s.nv ?? clamp(4 + total * 8, 4, 15)) * q);
  return roundedProfile(s.prof, s.round ?? 0.04, longest, { fine: widest < 0.14 ? 2 : 3, quality: q });
}

export interface RingSpec {
  R: number | number[];
  r: number;
  asp?: number[];
  sec?: number;
  plan?: number;
  flute?: Flute;
  nu?: number;
  nv?: number;
}

/** Torus around y. R: radius or [x, z], r: thickness, asp: [radial, vertical], plan: from above 2 oval, 8 boxy. */
export function ring(s: RingSpec, quality: number): Patch {
  const [Rx, Rz] = Array.isArray(s.R) ? s.R : [s.R, s.R];
  const [ax, ay] = s.asp ?? [1, 1];
  const widest = Math.max(Rx, Rz);
  const q = tuneQuality(quality, widest * 0.8);
  const plan = s.plan ?? 2;
  const corners = plan > 2.5 ? 1.5 : 1;
  const ribs = s.flute ? aroundRibs(s.flute, 5, q) : 0;
  const wanted = Math.max(Math.round(segmentsAround(widest + s.r, q) * corners), ribs);
  const nu = onRibs(s.flute, segments(s.nu, wanted, q, 8)) + 1;
  const nv = segments(s.nv, Math.max(6, Math.round(segmentsAround(s.r * 1.2, q) * 0.7)), q, 5) + 1;
  const us = steps(nu);
  const vs = steps(nv);
  const patch = new Patch(us, vs, { wrapV: true });
  const valley = s.flute ? new Float32Array(patch.count) : undefined;
  patch.valley = valley;
  const e = s.sec ?? 2;
  for (let j = 0; j < nv; j++) {
    const b = vs[j] * TAU - Math.PI;
    const k = squircle(Math.cos(b), Math.sin(b), e);
    for (let i = 0; i < nu; i++) {
      const a = us[i] * TAU + Math.PI;
      const rib = s.flute ? fluteAt(s.flute, us[i], 0.5) : 0;
      if (rib < 0 && valley) valley[j * nu + i] = clamp(-rib / Math.abs(s.flute?.a || 1));
      const out = Math.cos(b) * s.r * ax * k * (1 + rib);
      const [sx, sz] = [Math.sin(a), Math.cos(a)];
      const m = squircle(sx, sz, plan);
      patch.set(i, j, sx * m * (Rx + out), Math.sin(b) * s.r * ay * k * (1 + rib), sz * m * (Rz + out));
    }
  }
  return patch;
}
