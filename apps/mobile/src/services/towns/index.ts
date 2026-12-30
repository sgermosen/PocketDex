/**
 * The towns of the world, read out of the app itself. Only this file touches the list, so the search can be tested
 * without a phone.
 */
import { readBytes } from '../../stage/files/bytes';
import { readTowns, type TownList } from './search.ts';

export type { Town, TownList } from './search.ts';

let list: Promise<TownList> | undefined;

/** Reads the list once. Call it when the screen opens, not at the first letter: an old phone needs a moment. */
export function loadTowns(): Promise<TownList> {
  list ??= readBytes(require('../../../assets/towns.data') as number)
    .then((bytes) => readTowns(new TextDecoder().decode(bytes)))
    .catch((error: unknown) => {
      list = undefined;
      throw error;
    });
  return list;
}
