/**
 * Children touch everything twice, and so does a hand that trembles. The second touch was meant for what was there before.
 * Here every kind of control is touched, and 120 ms later its place once more. Where something else has come to lie there by then, the
 * same is done with one touch only: the game has to look the same after both.
 */
import type { ScreenId } from '../../apps/mobile/src/contracts/nav.ts';
import type { Place } from './everybody.ts';
import { enterAgain } from './everybody.ts';
import type { Game } from './game.ts';

const BETWEEN_MS = 120;
/** Until the answer to a touch is there and has come to rest. */
const REST_MS = 450;
/** So many of one kind: the second treat behaves like the first one. */
const OF_ONE_KIND = 2;

interface Control {
  /** Finds it again after the screen was opened anew: its mark or name, and which one of them. */
  key: string;
  name: string;
  x: number;
  y: number;
}
const TOUCHABLE = '[role=button],[role=switch],[role=checkbox],[role=radio],[role=tab],[role=link],[role=menuitem]';

/** Everything in the picture that a finger can reach now. The shelf with the tabs and the HUD belong to the globe. */
const controlsOf = (game: Game, screen: ScreenId): Promise<Control[]> =>
  game.page.evaluate(
    ({ touchable, shell }) => {
      const found: Control[] = [];
      const seen = new Map<string, number>();
      for (const one of document.querySelectorAll<HTMLElement>(touchable)) {
        const { left, top, width, height } = one.getBoundingClientRect();
        const [x, y] = [left + width / 2, top + height / 2];
        const hit = document.elementFromPoint(x, y);
        if (!hit || !one.contains(hit) || one.closest('[aria-hidden=true],[data-testid^=harness],[id^=harness]'))
          continue;
        if (one.getAttribute('aria-disabled') === 'true') continue;
        if (!shell && one.closest('[data-testid=tab-bar],[data-testid=hud]')) continue;
        const name = (one.getAttribute('aria-label') ?? one.textContent ?? '').trim();
        const mark = `${one.getAttribute('role')} ${one.dataset.testid ?? name}`;
        const nth = seen.get(mark) ?? 0;
        seen.set(mark, nth + 1);
        found.push({ key: `${mark} ${nth}`, name, x, y });
      }
      return found;
    },
    { touchable: TOUCHABLE, shell: screen === 'globe' },
  );
/** What somebody would call "something has happened". */
const situation = (game: Game): Promise<string> =>
  game.do((g) => {
    const layers = document.querySelectorAll<HTMLElement>(
      '[data-testid^="screen-"]:not([aria-hidden=true]), [data-testid^="tray-"]:not([aria-hidden=true])',
    );
    const text = (one?: HTMLElement) => one?.textContent.replace(/\s+/g, ' ') ?? '';
    const chosen = [...document.querySelectorAll('[aria-selected=true],[aria-checked=true]')].length;
    const question = document.querySelector<HTMLElement>('[data-testid=dialog]');
    const { player } = g.stores.game.getState();
    return [
      g.nav.current,
      text(question ?? undefined),
      text([...layers].at(-1)),
      chosen,
      // whoever takes a break and comes back sits on the last chair
      JSON.stringify([player.wallet, player.bag, [...player.team].sort(), Object.keys(player.creatures).length]),
    ].join('\n');
  });
const kindOf = (key: string): string => key.replace(/\d+/g, '#').replace(/([a-z]+-)[\w-]+ #$/, '$1');

interface Under {
  mark: string;
  name: string;
  /** Still the same button, and not another one that is called the same: "Yes" of the next question. */
  same: boolean;
}
const bare = (name = ''): string => name.replace(/\d+/g, '#');

/** Says for which controls the second touch does something that nobody wanted. */
export async function quickFinger(game: Game, screen: ScreenId, place: Place): Promise<string[]> {
  const { page } = game;
  await game.do((g) => {
    const world = globalThis as { __before?: unknown };
    world.__before = [g.stores.game.getState().player, g.stores.device.getState()];
  });
  const again = async (): Promise<void> => {
    await game.do((g) => {
      const [player, device] = (globalThis as unknown as { __before: [never, never] }).__before;
      g.stores.game.setState({ player });
      g.stores.device.setState(device);
    });
    // the ground behind a question means no
    for (let i = 0; i < 4 && (await page.getByTestId('dialog').count()); i++) {
      await page.mouse.click(4, 4);
      await page.waitForTimeout(REST_MS);
    }
    await enterAgain(game, place);
    await page.waitForTimeout(200);
  };
  await page.waitForTimeout(300);
  const first = await controlsOf(game, screen);
  const kinds = new Map<string, number>();
  const wrong: string[] = [];
  let fresh = await situation(game);
  for (const { key, name } of first) {
    const kind = kindOf(key);
    if ((kinds.get(kind) ?? 0) >= OF_ONE_KIND) continue;
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    const touch = async (times: 1 | 2): Promise<{ other: string | null; now: string } | null> => {
      if ((await situation(game)) !== fresh) {
        await again();
        fresh = await situation(game);
      }
      const here = (await controlsOf(game, screen)).find((one) => one.key === key);
      if (!here) return null;
      const under = (): Promise<Under | null> =>
        page.evaluate(
          ({ x, y, touchable }) => {
            const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>(touchable);
            const world = globalThis as { __touched?: HTMLElement | null | undefined };
            const same = world.__touched === hit;
            world.__touched = hit;
            if (!hit) return null;
            const name = (hit.getAttribute('aria-label') ?? hit.textContent ?? '').trim();
            return { mark: hit.dataset.testid ?? name, name, same };
          },
          { ...here, touchable: TOUCHABLE },
        );
      const before = await under();
      await page.mouse.click(here.x, here.y);
      await page.waitForTimeout(BETWEEN_MS);
      const after = await under();
      if (times === 2) await page.mouse.click(here.x, here.y);
      await page.waitForTimeout(REST_MS);
      const now = await situation(game);
      const same =
        (after?.same && after.name === before?.name) ||
        (after?.mark === before?.mark &&
          after?.name !== before?.name &&
          // one less in the bag; or a switch that says something else now, and was put back by the second touch
          (bare(after?.name) === bare(before?.name) || (times === 2 && now === fresh)));
      return { other: after && !same ? after.name : null, now };
    };
    const twice = await touch(2);
    if (!twice?.other) continue;
    const once = await touch(1);
    // the switch between two languages: whoever touches it twice is where he was, and reads on
    if (/^(English|Español)$/.test(name)) continue;
    // the painted garden: a second touch on the same friend opens its page, and e2e/garden.spec.ts wants it like that
    if (key.startsWith('button painted-') && twice.other === name) continue;
    if (once && once.now !== twice.now) wrong.push(`the second touch of "${name}" lands on "${twice.other}"`);
  }
  await again();
  return wrong;
}
