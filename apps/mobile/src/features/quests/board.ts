/** What hangs on the board, in the order of the eye. The rules decide what is done; nothing in here knows a clock. */
import type { GameContent, PlayerState, QuestDef, QuestState } from '@game/core';
import { BALANCE, OWN_TIERS, questDone, targetOf } from '@game/core';

export interface Entry {
  quest: QuestDef;
  state: QuestState;
  /** What has been done, by the whole family if it is theirs. Never more than `need`. */
  have: number;
  need: number;
  /** ringing = finished, its reward waits. done = the reward was collected. */
  look: 'open' | 'ringing' | 'done';
  /** May be exchanged for something else. */
  swap: boolean;
}

export interface Board {
  /** For the next walk: what everybody can do alone. */
  own: Entry[];
  /** The one for two. */
  pair: Entry[];
  family: Entry[];
  /** Buttons on the button card. */
  stitches: number;
  /** The first one that rings, from top to bottom. */
  next: Entry | null;
  /** Everything for this walk was done and collected. */
  finished: boolean;
}

export function boardOf({ quests, day }: Pick<PlayerState, 'quests' | 'day'>, content: GameContent): Board {
  const swapsLeft = BALANCE.limits.questSwapsPerDay - (day.uses['quest.swap'] ?? 0);

  const entriesOf = (states: readonly QuestState[], swappable: boolean): Entry[] =>
    states.flatMap((state) => {
      const quest = content.questById.get(state.id);
      // put up by a newer app on another phone of this player: this one has no words for it
      if (!quest) return [];
      const need = targetOf(state.objective);
      const look = state.claimed ? 'done' : questDone(state) ? 'ringing' : 'open';
      const have = Math.min(need, state.progress + (state.others ?? 0));
      return [{ quest, state, have, need, look, swap: swappable && look === 'open' }];
    });

  const walk = entriesOf(quests.walk, swapsLeft > 0);
  const own = walk.filter(({ quest }) => OWN_TIERS.some((tier) => tier === quest.tier));
  const pair = walk.filter(({ quest }) => quest.tier === 'together');
  const family = entriesOf(quests.family, false);
  return {
    own,
    pair,
    family,
    stitches: quests.stitches,
    next: [...own, ...pair, ...family].find(({ look }) => look === 'ringing') ?? null,
    finished: walk.length > 0 && walk.every(({ look }) => look === 'done'),
  };
}
