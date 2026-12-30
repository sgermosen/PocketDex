import { defineConfig } from 'vitest/config';

/** Our tests ask what comes out, not how fast. Where ten builders share a machine, the usual five seconds run out by luck, and somebody looks for a fault that is not there. */
const PATIENCE = 20_000;

const node = (name: string, dir: string, extra: Record<string, unknown> = {}) => ({
  test: { name, include: [`${dir}/test/**/*.test.ts`], environment: 'node' as const, testTimeout: PATIENCE, ...extra },
});

export default defineConfig({
  test: {
    projects: [
      node('core', 'packages/core'),
      node('content', 'packages/content'),
      node('glb', 'packages/glb'),
      node('globe', 'packages/globe'),
      node('i18n', 'packages/i18n'),
      node('creature-factory', 'packages/creature-factory', { testTimeout: 60_000 }),
      node('sound-factory', 'packages/sound-factory', { testTimeout: 60_000 }),
      node('mobile', 'apps/mobile'),
      node('admin', 'apps/admin'),
      node('server', 'apps/server', { hookTimeout: 40_000 }),
      node('tools', 'tools'),
    ],
  },
});
