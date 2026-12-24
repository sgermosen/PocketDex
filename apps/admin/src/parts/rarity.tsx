import type { Rarity } from '@game/core';
import { RARITY_COLORS, title } from '../lib/names.ts';

/** The colour says the same as the word, so nobody needs to see it. */
export const RarityName = ({ rarity }: { rarity: Rarity }) => (
  <span className="row" style={{ gap: 7 }}>
    <span className="parts-key" style={{ background: RARITY_COLORS[rarity] }} />
    {title(rarity)}
  </span>
);
