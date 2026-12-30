import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { readBrowserTests } from '../browser-imports.mjs';
import { broken } from '../type-errors.mjs';

/** A repository of its own with these files. */
function repository(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'browser-tests-'));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return root;
}

it('takes nothing from the app that leads back into a package', () => {
  const { taken, wrong } = readBrowserTests(fileURLToPath(new URL('../../', import.meta.url)));
  expect(taken).toBeGreaterThan(0);
  expect(wrong).toEqual([]);
});

it('names the test whose way through the app ends in a package, as the compiler would', () => {
  const root = repository({
    'e2e/album.spec.ts':
      "import { test } from './support/game.ts';\nimport { titleOf } from '../apps/mobile/src/album.ts';\n",
    'e2e/bag.spec.ts': "import { sorted } from '../apps/mobile/src/bag.ts';\nimport { DAY } from '@game/core';\n",
    'e2e/zz-try.spec.ts': "import { titleOf } from '../apps/mobile/src/album.ts';\n",
    'apps/mobile/src/album.ts':
      "import type { Clock } from '@game/core';\nimport { day } from './days.ts';\nimport { all } from './bag.ts';\n",
    'apps/mobile/src/days.ts': "import { all } from './album.ts';\nimport { DAY } from '@game/core';\n",
    'apps/mobile/src/bag.ts': "import type { Item } from '@game/core';\n",
  });
  const { taken, wrong } = readBrowserTests(root);
  expect(taken).toBe(2);
  expect(wrong).toHaveLength(1);
  expect(wrong[0]).toMatch(
    /^e2e\/album\.spec\.ts\(2,1\): error: takes apps\/mobile\/src\/album\.ts, which leads to @game\/core\./,
  );
  // tools/save.mjs keeps back what this function finds
  expect(broken(wrong.join('\n'))).toEqual(['e2e/album.spec.ts']);
});
