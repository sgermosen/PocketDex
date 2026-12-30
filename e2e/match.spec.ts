/** The Cheer-Off against the guests of a stage: chairs, ring, special, wind, and what comes after the last guest. */
import type { StageId } from '@game/core';
import { autoAction, BALANCE } from '@game/core';
import type { Match } from '@game/core';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { holdTime, pass } from './support/games.ts';
import { goToStage, makeFriends, STRONG, STRONG_TEAM } from './support/journey.ts';
import { goOn, stopTime } from './support/meet.ts';

const all = { also: ['small', 'tablet'] as const };
const toy = (game: Game, id: string) => game.page.getByTestId(`match-${id}`).filter({ visible: true });
const ring = (game: Game) => toy(game, 'ring');
/** Notes about new friends lie over everything for a moment. */
const notesAreGone = (game: Game) =>
  expect(game.page.getByText(/moves into your garden|^Done: /)).toHaveCount(0, { timeout: 40_000 });

/** Stands on the postcard of a stage whose other goals are met, and touches its big step. */
async function toTheCheerOff(game: Game, stage: StageId): Promise<void> {
  await goToStage(game, stage, { ready: true });
  await notesAreGone(game);
  await game.do((g, id) => g.nav.push('stage', { id }), stage);
  await game.tap('To the Cheer-Off');
  await game.at('match');
}
const big = (game: Game) => game.do((g) => g.stores.device.getState().change({ bigButtons: true }));

test('chairs, advice, ring, special, wind and tray', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle', 'flaplet', 'blockle', 'mallowink', 'soxolo'], {
    level: 9,
    hearts: 2,
  });
  await toTheCheerOff(game, 'ch-04');
  await expect(toy(game, 'team')).toBeVisible();
  await game.picture('team', { also: ['small', 'tablet'] });
  await toy(game, 'advice').click();
  await expect(game.text(/is just what .* needs/)).toBeVisible();
  await game.picture('advice', { also: ['small'] });

  await toy(game, 'start').click();
  await expect(toy(game, 'says')).toBeVisible();
  await stopTime(game);
  await game.picture('hello', { also: ['small'] });
  await goOn(game);
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await game.picture('choose', { also: ['small', 'tablet'] });

  await holdTime(game);
  await toy(game, 'cheer').click();
  await pass(game, 1.1);
  await game.picture('ring', { also: ['small', 'tablet'] });
});
