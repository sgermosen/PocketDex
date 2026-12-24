import { useClient } from '../api/context.tsx';
import { useLoad } from '../hooks/use-load.ts';
import { hrefOf } from '../hooks/use-route.ts';
import { shortId } from '../lib/format.ts';
import { t } from './texts.ts';

/** Link by id only, for long lists. Orders outlive a deleted player. */
export const PlayerIdLink = ({ id }: { id: string }) =>
  id ? (
    <a href={hrefOf('players', [id])} title={id}>
      <code>{shortId(id)}</code>
    </a>
  ) : (
    <span className="muted">{t.deletedPlayer}</span>
  );

/** Link with the name in the game, looked up through the search. For short lists. */
export function PlayerNameLink({ id }: { id: string }) {
  const client = useClient();
  const { data } = useLoad(`player-row-${id}`, (signal) =>
    client.call('GET /admin/api/players', { query: { query: id }, signal }),
  );
  const player = data?.rows.find((p) => p.playerId === id);
  return player ? (
    <a className="strong" href={hrefOf('players', [id])}>
      {player.nickname}
    </a>
  ) : (
    <PlayerIdLink id={id} />
  );
}
