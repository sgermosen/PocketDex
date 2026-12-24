import type { LocalStorage, SecureStorage } from '../contracts/services.ts';
import { SECURE } from '../services/shared/keys.ts';

const INSTALLED = 'installed';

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
