/** The versions that people have got, each in a file of its own next to this one. tools/old-apps.ts writes them. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareVersions } from '@game/core';
import type { OldApp } from './today.ts';

export const FROZEN = fileURLToPath(new URL('.', import.meta.url));

/** The oldest one first. */
export const frozenApps = (folder = FROZEN): OldApp[] =>
  readdirSync(folder)
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(join(folder, file), 'utf8')) as OldApp)
    .sort((a, b) => compareVersions(a.app, b.app));
