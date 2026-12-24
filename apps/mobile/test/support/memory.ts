/** Storage of a phone that forgets everything after the test. As text, so that only plain data survives. */
import type { LocalStorage, SecureStorage } from '../../src/contracts/services.ts';

export class MemoryLocal implements LocalStorage {
  readonly items = new Map<string, string>();
  /** How often something was written. */
  writes = 0;
  async get<T>(key: string): Promise<T | null> {
    const text = this.items.get(key);
    return text === undefined ? null : (JSON.parse(text) as T);
  }
  async set(key: string, value: unknown): Promise<void> {
    this.writes++;
    this.items.set(key, JSON.stringify(value));
  }
  async remove(key: string): Promise<void> {
    this.items.delete(key);
  }
}

export class MemorySecure implements SecureStorage {
  readonly items = new Map<string, string>();
  async get(key: string): Promise<string | null> {
    return this.items.get(key) ?? null;
  }
  async set(key: string, value: string): Promise<void> {
    this.items.set(key, value);
  }
  async remove(key: string): Promise<void> {
    this.items.delete(key);
  }
}
