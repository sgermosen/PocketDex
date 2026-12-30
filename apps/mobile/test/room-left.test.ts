/** A phone that is full keeps nothing any more. Whoever writes hears of it, and so does everybody who can help. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { LocalStorage } from '../src/contracts/services.ts';
import { noRoom, watched } from '../src/services/shared/room-left.ts';
import { MemoryLocal } from './support/memory.ts';

let room: boolean;
let local: LocalStorage;
let told: number[];
let stop: () => void;

beforeEach(() => {
  const phone = new MemoryLocal();
  room = true;
  local = watched({
    get: (key) => phone.get(key),
    remove: (key) => phone.remove(key),
    async set(key, value) {
      if (!room) throw new Error('Error code 13: database or disk is full');
      await phone.set(key, value);
    },
  });
  told = [];
  stop = noRoom.add((times) => void told.push(times));
});
afterEach(() => stop());

it('says how often in a row the same thing was refused, and whoever writes gets the reason', async () => {
  await local.set('game', 'yesterday');
  expect(told).toEqual([]);
  room = false;
  for (let i = 0; i < 3; i++) await expect(local.set('game', 'today')).rejects.toThrow('disk is full');
  expect(told).toEqual([1, 2, 3]);
  expect(await local.get('game')).toBe('yesterday');
  room = true;
  await local.set('game', 'today');
  expect(await local.get('game')).toBe('today');
  room = false;
  await expect(local.set('game', 'tonight')).rejects.toThrow();
  expect(told).toEqual([1, 2, 3, 1]);
});

it('does not take a small thing that still finds room for a sign that the game is kept', async () => {
  room = false;
  await expect(local.set('game', 'today')).rejects.toThrow();
  room = true;
  await local.set('settings', 'quiet');
  room = false;
  await expect(local.set('game', 'today')).rejects.toThrow();
  expect(told).toEqual([1, 2]);
});
