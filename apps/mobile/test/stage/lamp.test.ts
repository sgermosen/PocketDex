import { describe, expect, it, vi } from 'vitest';
import { comesLast } from '../../src/stage/look/materials.ts';

vi.mock('@reactvision/react-viro', () => ({ ViroMaterials: {} }));
vi.mock('react-native', () => ({ Linking: {} }));

describe('a lamp', () => {
  it('is drawn after everything solid, otherwise its glow stays on the roof in front of it', () => {
    expect(comesLast('lamp')).toBe(true);
    expect(comesLast('glass')).toBe(true);
    for (const solid of ['world', 'creature', 'sky'] as const) expect(comesLast(solid)).toBe(false);
  });
});
