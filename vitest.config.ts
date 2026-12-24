import { defineConfig } from 'vitest/config';

const node = (name: string, dir: string, extra: Record<string, unknown> = {}) => ({
  test: { name, include: [`${dir}/test/**/*.test.ts`], environment: 'node' as const, ...extra },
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
      node('server', 'apps/server', { testTimeout: 20_000, hookTimeout: 40_000 }),
      node('tools', 'tools'),
    ],
  },
});
