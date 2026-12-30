import { MINUTE } from '@game/core';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';

export interface Played {
  meters?: number;
  /** With the game in front. */
  minutes?: number;
  purified?: number;
  talks?: number;
  ended?: number;
  campfires?: number;
  together?: number;
  species?: Record<string, number>;
}

/** A day of a player as the sync would have written it down. */
export const play = (world: World, { id }: Phone, day: string, played: Played) => {
  const { meters = 0, minutes = 0, purified = 0, talks = 0, ended = 0, campfires = 0, together = 0 } = played;
  return world.db.query(
    `INSERT INTO player_days (player_id, day, meters, active_ms, purified, talks, ended, campfires, together, species)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      id,
      day,
      meters,
      minutes * MINUTE,
      purified,
      talks,
      ended,
      campfires,
      together,
      JSON.stringify(played.species ?? {}),
    ],
  );
};
