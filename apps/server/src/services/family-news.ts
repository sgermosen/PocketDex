/**
 * One jar for the whole family. After somebody has done something for it, the others hear how full it is now. What is
 * news and for whom is decided by familyNews() of the rules; this file asks it and writes the answers down.
 *
 * players.save() says by itself when somebody did something, in a sync as well as in a Cheer-Off or a trade. Whoever
 * lets somebody into a family or out of it says so:
 *
 *   t.afterCommit(() => familyNews.look(familyId));
 *
 * Always after the commit: a phone that syncs holds its own player, and two of them would wait for each other here.
 */
import type { FamilyQuestInfo, PlayerState } from '@game/core';
import { familyNews, familyQuestInfo, migrate, SCHEMA_VERSION } from '@game/core';
import type { Background } from '../lib/background.ts';
import type { Base } from './base.ts';
import type { LiveStore } from './live.ts';
import type { Players } from './players.ts';
import type { PlayerSession } from './sessions.ts';

interface Board {
  id: string;
  quests: PlayerState['quests'];
  locale: string;
}

export class FamilyNews {
  private readonly base: Base;
  private readonly players: Players;
  private readonly live: LiveStore;
  private readonly background: Background;

  constructor(base: Base, players: Players, live: LiveStore, background: Background) {
    this.base = base;
    this.players = players;
    this.live = live;
    this.background = background;
    players.familySteps.push((familyId) => this.look(familyId));
  }

  /** Returns at once. Whoever calls it too often does no harm: nobody is told anything twice. */
  look(familyId: string): void {
    this.background.run(() => this.tell(familyId));
  }

  private async tell(familyId: string): Promise<void> {
    // most steps are no news, and then nobody has to wait for a lock
    const seen = familyNews(await this.boards(familyId), this.live.content);
    if (seen.every((news) => !news)) return;
    await this.base.db.tx(async (t) => {
      const rows = await this.players.lockFamily(t, familyId);
      const news = familyNews(
        rows.map((row) => row.state),
        this.live.content,
      );
      for (const [i, row] of rows.entries()) {
        const command = news[i];
        if (!command) continue;
        this.players.give(row, command);
        await this.players.save(t, row, { tell: true });
      }
    });
  }

  /** The jar with everybody who fills it, in the language of whoever asks. */
  async quest({ familyId, playerId }: PlayerSession): Promise<FamilyQuestInfo | null> {
    const boards = await this.boards(familyId);
    const language = boards.find((board) => board.id === playerId)?.locale.slice(0, 2) ?? 'en';
    return familyQuestInfo(boards, this.live.contentIn(language));
  }

  /** What everybody has on the board, in the order of Families.members, read without a lock. */
  private async boards(familyId: string): Promise<Board[]> {
    // the whole state only of somebody who has not been here since an older release
    const rows = await this.base.db.query<Board & { old: PlayerState | null }>(
      `SELECT id, state -> 'quests' AS quests, state -> 'profile' ->> 'locale' AS locale,
              CASE WHEN state ->> 'schema' = $2 THEN NULL ELSE state END AS old
       FROM players WHERE family_id = $1 ORDER BY role, created_at, id`,
      [familyId, String(SCHEMA_VERSION)],
    );
    return rows.map(({ id, quests, locale, old }) => ({
      id,
      locale,
      quests: old ? migrate(old, this.live.content).quests : quests,
    }));
  }
}
