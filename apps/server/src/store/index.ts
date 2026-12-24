/** One verifier per enabled store. The server grants content only after one of them has said yes. */
import type { StoreProvider } from '@game/core';
import type { StoreVerifier } from '../adapters.ts';
import type { ServiceAccount } from '../integrity/google-api.ts';
import type { AppleStoreOptions, AppleStoreTools } from './apple.ts';
import { createAppleStore } from './apple.ts';
import type { GoogleStoreOptions, GoogleStoreTools } from './google.ts';
import { createGoogleStore } from './google.ts';
import { createSandboxStore } from './sandbox.ts';

/** A part of the server configuration. */
export interface StoreOptions {
  store: { providers: StoreProvider[] };
  apple?: AppleStoreOptions;
  google?: Omit<GoogleStoreOptions, 'serviceAccount'> & { serviceAccount?: ServiceAccount };
}

/** Replaced in tests. */
export interface StoreTools {
  apple?: AppleStoreTools;
  google?: GoogleStoreTools;
}

export function createStoreVerifiers(options: StoreOptions, tools: StoreTools = {}): StoreVerifier[] {
  return options.store.providers.map((provider) => {
    switch (provider) {
      case 'apple':
        if (!options.apple) throw new Error('The App Store is switched on, but not configured (APPLE_*)');
        return createAppleStore(options.apple, tools.apple);
      case 'google': {
        const { google } = options;
        if (!google?.serviceAccount) throw new Error('Google Play is switched on, but not configured (GOOGLE_*)');
        return createGoogleStore({ ...google, serviceAccount: google.serviceAccount }, tools.google);
      }
      case 'sandbox':
        return createSandboxStore();
      default:
        throw new Error(`Unknown store: ${String(provider)}`);
    }
  });
}

export type { AppleStore, AppleTransaction } from './apple.ts';
export { createAppleStore } from './apple.ts';
export type { GoogleStore } from './google.ts';
export { createGoogleStore } from './google.ts';
export { createSandboxStore } from './sandbox.ts';
