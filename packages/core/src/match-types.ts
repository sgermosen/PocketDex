/**
 * Cheer-offs are cheerful turn-based contests: your team shines light on misted creatures.
 * Nobody gets hurt; a creature without courage simply sits down to rest.
 */
import type { ElementId, SpeciesId } from './ids.ts';

export interface Fighter {
  /** Player creature uid, or foe index as string. */
  key: string;
  speciesId: SpeciesId;
  name: string;
  element: ElementId;
  level: number;
  courage: number;
  courageMax: number;
  glow: number;
  zip: number;
  /** 0-3; a special move needs 3. */
  sparkle: number;
  resting: boolean;
}

/** One side of the screen: the creatures of one player. Up to 4 lanes for family co-op. */
export interface Lane {
  playerId: string;
  name: string;
  team: Fighter[];
  active: number;
  /** choose = pick a move, guard = the foe is about to act on this lane, out = whole team rests, or went home. */
  phase: 'choose' | 'guard' | 'out';
  /** What the foe is preparing for this lane while phase is 'guard'. */
  incoming: null | { move: 'puff' | 'whirl'; power: number; element: ElementId };
  snacksLeft: number;
  turns: number;
}

export interface Match {
  seed: number;
  draws: number;
  lanes: Lane[];
  foes: Fighter[];
  foe: number;
  status: 'running' | 'won' | 'lost';
  log: number;
}

/** Timing 0-1 comes from the shrinking-ring tap. */
export type MatchAction =
  | { lane: number; do: 'cheer'; timing: number }
  | { lane: number; do: 'special'; timing: number }
  | { lane: number; do: 'swap'; to: number }
  | { lane: number; do: 'snack' }
  | { lane: number; do: 'guard'; timing: number };

export type MatchEvent =
  | {
      type: 'hit';
      by: 'team' | 'foe';
      lane: number;
      move: 'cheer' | 'special' | 'puff' | 'whirl';
      element: ElementId;
      effect: 'soft' | 'plain' | 'prickly';
      amount: number;
      grade: 'miss' | 'nice' | 'great' | 'perfect';
      target: string;
    }
  | { type: 'incoming'; lane: number; move: 'puff' | 'whirl' }
  | { type: 'rest'; who: 'team' | 'foe'; lane: number; key: string }
  | { type: 'swap'; lane: number; to: number }
  | { type: 'snack'; lane: number; heal: number }
  | { type: 'foe.next'; index: number }
  | { type: 'end'; won: boolean };

export interface MatchSetup {
  seed: number;
  lanes: Array<{
    playerId: string;
    name: string;
    snacks: number;
    /** Without the names that children invent: a lane may belong to another family. The app adds its own by uid. */
    team: Array<{ uid: string; speciesId: SpeciesId; level: number; hearts: number }>;
  }>;
  foes: Array<{ speciesId: SpeciesId; level: number; toughness?: number }>;
}
