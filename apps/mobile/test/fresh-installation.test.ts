import { describe, expect, it } from 'vitest';
import { SECURE } from '../src/services/shared/keys.ts';
import { emptyVaultOfFreshInstallation, startOver } from '../src/state/fresh-installation.ts';
import { MemoryLocal, MemorySecure } from './support/memory.ts';

async function vaultOfOldOwner(): Promise<MemorySecure> {
  const secure = new MemorySecure();
  for (const key of Object.values(SECURE)) await secure.set(key, 'of the old owner');
  return secure;
}

describe('a new installation', () => {
  it('finds nothing of the family that had this iPhone before', async () => {
    const secure = await vaultOfOldOwner();
    await emptyVaultOfFreshInstallation(new MemoryLocal(), secure);
    expect([...secure.items.keys()]).toEqual([]);
  });

  it('happens once: at the next start login and globe are still there', async () => {
    const local = new MemoryLocal();
    const secure = new MemorySecure();
    await emptyVaultOfFreshInstallation(local, secure);
    await secure.set(SECURE.session, 'mine');
    await secure.set(SECURE.globe, 'home');
    await emptyVaultOfFreshInstallation(local, secure);
    expect(Object.fromEntries(secure.items)).toEqual({ [SECURE.session]: 'mine', [SECURE.globe]: 'home' });
  });

  it('starts over when the phone went off before the vault was empty', async () => {
    const local = new MemoryLocal();
    const secure = await vaultOfOldOwner();
    const remove = secure.remove.bind(secure);
    secure.remove = async (key) => {
      if (key === SECURE.globe) throw new Error('battery empty');
      await remove(key);
    };
    await expect(emptyVaultOfFreshInstallation(local, secure)).rejects.toThrow('battery empty');
    secure.remove = remove;
    await emptyVaultOfFreshInstallation(local, secure);
    expect(secure.items.size).toBe(0);
  });
});

it('a vault that does not open any more is emptied at the next start, when a grown-up wants that, and the game stays', async () => {
  const local = new MemoryLocal();
  const secure = new MemorySecure();
  await emptyVaultOfFreshInstallation(local, secure);
  await local.set('game', { friends: 12 });
  await secure.set(SECURE.session, 'nobody can read this any more');
  await startOver(local);
  await emptyVaultOfFreshInstallation(local, secure);
  expect(secure.items.size).toBe(0);
  expect(await local.get('game')).toEqual({ friends: 12 });
  // and only once
  await secure.set(SECURE.session, 'mine');
  await emptyVaultOfFreshInstallation(local, secure);
  expect(await secure.get(SECURE.session)).toBe('mine');
});
