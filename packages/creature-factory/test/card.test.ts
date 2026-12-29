import { describe, expect, it } from 'vitest';
import { CARD_COLUMNS, card, everyoneOf, groundOf, near, type Subject } from '../src/node/card.ts';
import { loadWorld } from '../src/node/species.ts';

const world = await loadWorld();
const subject = (more: Partial<Subject> = {}): Subject => ({
  id: 'snoozle',
  glb: 'model',
  look: {},
  thing: false,
  note: '8,000 triangles',
  warnings: ['the eyes are tiny'],
  ...more,
});

describe('the card of a recipe', () => {
  it('shows a creature from all sides, every face and the movements in three full rows', () => {
    const cells = card(subject());
    expect(cells).toHaveLength(3 * CARD_COLUMNS);
    expect(cells.slice(6, 12).map((c) => [c.title, c.shot.face, c.shot.close])).toEqual(
      ['open', 'happy', 'sad', 'grumpy', 'asleep', 'wow'].map((face) => [face, face, true]),
    );
    expect(cells.map((c) => c.as).filter(Boolean)).toEqual(['mist', 'small']);
    expect(new Set(cells.map((c) => c.title)).size).toBe(cells.length);
  });

  it('says once what is known about it', () => {
    const [first, ...others] = card(subject());
    expect(first).toMatchObject({ title: 'snoozle', note: '8,000 triangles', warnings: ['the eyes are tiny'] });
    expect(others.some((c) => c.note || c.warnings)).toBe(false);
  });

  it('starts with the pose of the album, as the recipe wants it', () => {
    expect(card(subject())[0].shot).toMatchObject({ clip: 'wave', face: 'open', yaw: -18 });
    expect(card(subject({ look: { yaw: 30, portrait: { face: 'happy' } } }))[0].shot).toMatchObject({
      face: 'happy',
      yaw: 30,
    });
  });

  it('shows a thing in one row, at last on the ground of its globe', () => {
    const cells = card(subject({ id: 'teacup-boat', thing: true, ground: groundOf('teacup-boat', world) }));
    expect(cells).toHaveLength(CARD_COLUMNS);
    const home = [...world.realms.values()].find((r) => r.props.some((p) => p.id === 'teacup-boat'));
    expect(cells.at(-1)?.ground).toBe(home?.theme.water);
  });
});

describe('the neighbours of a recipe', () => {
  it('are its family and three before and after it in the album', () => {
    const album = everyoneOf('cozy-hollow', world);
    const line = world.species.get('snoozle')?.line;
    const family = album.filter((id) => line && world.species.get(id)?.line === line);
    const at = album.indexOf('snoozle');
    const found = near('snoozle', world);
    expect(found).toEqual(expect.arrayContaining([...family, ...album.slice(at - 3, at + 4)]));
    expect(found.length).toBeLessThanOrEqual(7 + family.length);
  });

  it('of the first one in the album come after it', () => {
    const album = everyoneOf('cozy-hollow', world);
    expect(near(album[0], world).slice(0, 4)).toEqual(album.slice(0, 4));
  });

  it('of a thing are all things of its globe', () => {
    const things = world.realms.get('cozy-hollow')?.props.map((p) => p.id) ?? [];
    expect(near('coat-stand', world)).toEqual(things);
  });
});

describe('everybody of a place', () => {
  it('are the forty of a globe and its things', () => {
    const all = everyoneOf('backyard-wilds', world);
    expect(all.filter((id) => world.species.has(id))).toHaveLength(40);
    expect(all.length).toBeGreaterThan(45);
  });

  it('are the guests of a festival too', () => {
    const [festival] = [...world.species.values()].flatMap((s) => s.eventId ?? []);
    expect(everyoneOf(festival, world).length).toBeGreaterThan(1);
  });

  it('that does not exist says which ones do', () => {
    expect(() => everyoneOf('nowhere', world)).toThrow(/no globe or festival called "nowhere": choose .*cozy-hollow/);
  });
});
