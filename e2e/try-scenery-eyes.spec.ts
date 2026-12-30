/** Scratch of T-266: the same places before and after, and what the engine draws for them. */
import { content } from '@game/content';
import type { GlobeMap, PropPlacement } from '@game/globe';
import { propPlacements } from '@game/globe';
import type { Game } from './support/game.ts';
import { PATIENCE, test } from './support/game.ts';

const PUBLIC = { center: { lat: 40.4168, lng: -3.7038 }, radiusM: 800, salt: 'AAECAwQFBgcICQoLDA0ODw' };

/** Counts what goes to the painter in one picture of the screen. */
async function count(game: Game): Promise<void> {
  await game.page.addInitScript(() => {
    const w = window as unknown as { __calls: number; __tris: number; __last: [number, number][] };
    [w.__calls, w.__tris, w.__last] = [0, 0, []];
    const p = WebGL2RenderingContext.prototype as unknown as Record<string, (...a: number[]) => void>;
    const wrap = (name: string, n: (a: number[]) => number, mode = 0): void => {
      const old = p[name]!;
      p[name] = function (this: unknown, ...a: number[]) {
        w.__calls++;
        w.__tris += (a[mode] === 5 ? n(a) - 2 : n(a) / 3) | 0;
        return old.apply(this, a);
      };
    };
    wrap('drawElements', (a) => a[1]!);
    wrap('drawArrays', (a) => a[2]!);
    wrap('drawElementsInstanced', (a) => a[1]! * a[4]!);
    wrap('drawArraysInstanced', (a) => a[2]! * a[3]!);
    const beat = (): void => {
      if (w.__calls) w.__last = [...w.__last.slice(-19), [w.__calls, w.__tris]];
      [w.__calls, w.__tris] = [0, 0];
      requestAnimationFrame(beat);
    };
    requestAnimationFrame(beat);
  });
}
async function told(game: Game, name: string): Promise<void> {
  const last = await game.page.evaluate(() => (window as unknown as { __last: [number, number][] }).__last);
  last.sort((a, b) => a[1] - b[1]);
  console.log('COUNT', name, 'calls and triangles of a picture:', JSON.stringify(last[last.length >> 1]));
}

for (const { id: realm } of content.realms)
  test(`before a creature: ${realm}`, async ({ game }) => {
    test.setTimeout(400_000);
    await count(game);
    await game.open({ age: 'kid', stage: true });
    await game.do(
      async (g, { realm, ms }) => {
        await g.services.assets.ensure(realm as never).catch(() => undefined);
        g.scene({ kind: 'encounter', creature: { key: 'first', speciesId: 'snoozle' }, mist: 0, realm: realm as never });
        await g.stage(ms, 2);
      },
      { realm, ms: 60_000 * PATIENCE },
    );
    await told(game, `encounter-${realm}`);
    await game.picture(`encounter-${realm}`, { languages: ['en'] });
    await game.do(
      async (g, { realm, ms }) => {
        g.scene({ kind: 'encounter', creature: { key: 'second', speciesId: 'flaplet' }, mist: 0, realm: realm as never });
        await g.stage(ms, 2);
      },
      { realm, ms: 60_000 * PATIENCE },
    );
    await game.picture(`encounter-${realm}-2`, { languages: ['en'] });
  });

interface Stand {
  x: number;
  y: number;
  heading: number;
}
const headingTo = (dx: number, dy: number): number => ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
const away = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

function points(map: GlobeMap, kinds: string): Array<{ x: number; y: number; ux: number; uy: number }> {
  return map.roads.flatMap(({ c, p }) => {
    if (!kinds.includes(c)) return [];
    const out = [];
    for (let i = 2; i < p.length; i += 2) {
      const [dx, dy] = [p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!];
      const l = Math.hypot(dx, dy) || 1;
      for (let t = 0; t < l; t += 6)
        out.push({ x: p[i - 2]! + (dx * t) / l, y: p[i - 1]! + (dy * t) / l, ux: dx / l, uy: dy / l });
    }
    return out;
  });
}
function wellOf(map: GlobeMap): Stand {
  const ways = points(map, 'path');
  const wells = map.places
    .filter((p) => p.well)
    .map(({ pos }) => {
      const around = ways.filter((w) => away(w, pos) > 6 && away(w, pos) < 11);
      const sides = new Set(around.map((w) => Math.round(headingTo(w.x - pos.x, w.y - pos.y) / 45) % 8));
      return { pos, sides: sides.size, from: around[0] };
    })
    .filter(({ from }) => from)
    .sort((a, b) => b.sides - a.sides || away(a.pos, { x: 0, y: 0 }) - away(b.pos, { x: 0, y: 0 }));
  const { pos, from, sides } = wells[0]!;
  console.log('WELL', JSON.stringify(pos), 'ways to', sides, 'sides');
  return { x: from!.x, y: from!.y, heading: headingTo(pos.x - from!.x, pos.y - from!.y) };
}
/** The street with most houses on the first 70 metres. */
function streetOf(map: GlobeMap): Stand {
  const houses = map.buildings.map(({ p }) => ({ x: p[0]!, y: p[1]! }));
  const best = points(map, 'street')
    .filter((w) => Math.hypot(w.x, w.y) < 350)
    .flatMap((w) => [w, { ...w, ux: -w.ux, uy: -w.uy }])
    .map((w) => ({
      w,
      n: houses.filter((h) => {
        const [ahead, side] = [(h.x - w.x) * w.ux + (h.y - w.y) * w.uy, (h.x - w.x) * w.uy - (h.y - w.y) * w.ux];
        return ahead > 5 && ahead < 70 && Math.abs(side) < 26;
      }).length,
    }))
    .sort((a, b) => b.n - a.n)[0]!.w;
  return { x: best.x, y: best.y, heading: headingTo(best.ux, best.uy) };
}
/** Beside the thing at the edge to which one can come closest. */
function edgeOf(map: GlobeMap, props: readonly PropPlacement[]): Stand {
  const ways = points(map, 'street path').filter((w) => Math.hypot(w.x, w.y) < map.radiusM - 6);
  const at = props
    .filter((p) => Math.hypot(p.pos.x, p.pos.y) > map.radiusM + 0.5)
    .map((p) => ({ p, w: ways.reduce((a, b) => (away(b, p.pos) < away(a, p.pos) ? b : a)) }))
    .sort((a, b) => away(a.w, a.p.pos) - away(b.w, b.p.pos))[0]!;
  console.log('EDGE', JSON.stringify(at.p), 'from', away(at.w, at.p.pos).toFixed(1));
  return { x: at.w.x, y: at.w.y, heading: headingTo(at.p.pos.x - at.w.x, at.p.pos.y - at.w.y) };
}
/** Where a thing stands on a roof. */
function roofOf(map: GlobeMap, props: readonly PropPlacement[], roof: readonly string[]): Stand | null {
  const ways = points(map, 'street');
  const at = props
    .filter((p) => roof.includes(p.id))
    .flatMap((p) => ways.filter((w) => away(w, p.pos) > 20 && away(w, p.pos) < 34).map((w) => ({ p, w })))
    .sort((a, b) => Math.hypot(a.w.x, a.w.y) - Math.hypot(b.w.x, b.w.y))[0];
  if (!at) return null;
  console.log('ROOF', JSON.stringify(at.p));
  return { x: at.w.x, y: at.w.y, heading: headingTo(at.p.pos.x - at.w.x, at.p.pos.y - at.w.y) };
}

async function stand(game: Game, { x, y, heading }: Stand, dark: boolean, name: string): Promise<void> {
  await game.do(
    async (g, { x, y, heading, dark, ms }) => {
      g.stores.game.setState(({ player }) => ({
        player: { ...player, outing: { ...player.outing!, activeMs: dark ? player.outing!.daylightMs * 0.97 : 0 } },
      }));
      g.stores.world.setState({ pos: { x, y } });
      await g.move('steps');
      await g.walk(2, heading);
      g.scene({ kind: 'globe', view: 'follow' }, { top: 20, bottom: 60 });
      await g.stage(ms, 6);
    },
    { x, y, heading, dark, ms: 60_000 * PATIENCE },
  );
  await told(game, name);
  await game.picture(name, { languages: ['en'] });
}

for (const realm of ['snowdrift-lane', 'dreamlight-library', 'echo-attic', 'crumb-kingdom', 'hullabaloo-fair'] as const)
  test(`in the town: ${realm}`, async ({ game }) => {
    test.setTimeout(900_000);
    await count(game);
    await game.open({ age: 'kid', stage: true });
    const map = (await game.do(
      async (g, { realm, globe }) => {
        await g.services.assets.ensure(realm).catch(() => undefined);
        g.parent(true);
        await g.stores.device.getState().placeGlobe(globe);
        g.parent(false);
        g.stores.game.setState(({ player }) => ({ player: { ...player, realm } }));
        g.run({ type: 'outing.start', together: true });
        for (let i = 0; i < 200 && !g.stores.world.getState().map?.attribution; i++)
          await new Promise((resolve) => setTimeout(resolve, 100));
        return g.stores.world.getState().map;
      },
      { realm, globe: PUBLIC },
    )) as GlobeMap;
    const { props } = content.realms.find(({ id }) => id === realm)!;
    const placed = propPlacements(map, props);
    console.log('MAP', realm, map.radiusM, map.buildings.length, 'houses,', placed.length, 'things');
    await stand(game, streetOf(map), true, `street-${realm}-evening`);
    if (realm === 'snowdrift-lane' || realm === 'dreamlight-library') await stand(game, wellOf(map), false, `well-${realm}`);
    if (realm !== 'hullabaloo-fair') await stand(game, edgeOf(map, placed), false, `edge-${realm}`);
    const roof = roofOf(
      map,
      placed,
      props.filter(({ on }) => on === 'roof').map(({ id }) => id),
    );
    if (roof) await stand(game, roof, false, `roof-${realm}`);
    if (realm === 'crumb-kingdom' || realm === 'hullabaloo-fair') await stand(game, streetOf(map), false, `street-${realm}-day`);
  });

test('in the meadow', async ({ game }) => {
  test.setTimeout(400_000);
  await count(game);
  await game.open({ age: 'kid', stage: true });
  await game.do((g) => g.run({ type: 'outing.start', together: true }));
  await stand(game, { x: 0, y: 6, heading: 20 }, false, 'meadow-cozy-hollow');
});
