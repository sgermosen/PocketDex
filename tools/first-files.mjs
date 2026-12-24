/**
 * Runs after `npm ci`: files that `npm run assets` writes later, but that the type checker and the app bundler need
 * from the first minute. Existing 3D models and sounds are never touched.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ASSETS = `/**
 * Written by tools/bundle-assets.mjs, never by hand. This empty version keeps the app buildable until
 * \`npm run assets\` has run once.
 */
export const MODELS: Record<string, number> = {};
export const IMAGES: Record<string, number> = {};
export const SOUNDS: Record<string, number> = {};
export const MODEL_INFO: Record<string, { height: number; clips: Record<string, number> }> = {};
/** Base64 Ed25519 public key that signs the asset packs. */
export const ASSET_KEY = '';
`;

const file = fileURLToPath(new URL('../apps/mobile/src/generated/assets.ts', import.meta.url));
if (!existsSync(file)) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, ASSETS);
}

// a server image has no docs folder
if (existsSync(new URL('../docs/legal/en', import.meta.url))) (await import('./legal-texts.mjs')).write();
