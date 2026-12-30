import type { LocalStorage, SecureStorage } from '../contracts/services.ts';
import { INSTALLED, SECURE } from '../services/shared/keys.ts';

/**
 * The Keychain of an iPhone survives when the app is deleted, the database does not. Without a database this is a new
 * installation, perhaps on a phone with a new owner: login, place of the globe and device number of the old one go first.
 */
export async function emptyVaultOfFreshInstallation(local: LocalStorage, secure: SecureStorage): Promise<void> {
  if (await local.get(INSTALLED)) return;
  await Promise.all(Object.values(SECURE).map((key) => secure.remove(key)));
  // written last: a phone that goes off in the middle starts over
  await local.set(INSTALLED, true);
}

/** The way out when the vault does not open any more: the next start takes this for a new installation and empties it. The game stays. */
export const startOver = (local: LocalStorage): Promise<void> => local.remove(INSTALLED);
