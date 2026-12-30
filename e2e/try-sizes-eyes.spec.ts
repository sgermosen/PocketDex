/** Scratch of the second pair of eyes for T-274: phones that lose some reports, or tell old numbers late. Deleted when T-274 is finished. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { ScreenId } from '../apps/mobile/src/contracts/nav.ts';
import { ALL_SCREENS, enterAgain, everywhere, front, openAs } from './support/everybody.ts';
import type { Game, OpenOptions, Size } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { root } from './support/ports.mjs';
import type { Thing } from './support/sizes.ts';
import { sameDice, thingsOn, unlike } from './support/sizes.ts';

const SHOTS = join(root, '.shots/try-sizes-eyes');
/** first = every view tells only its first size, and that late: when it comes it is old. */
type How = 'told' | 'none' | 'even' | 'odd' | 'first';

async function lose(game: Game, how: How): Promise<void> {
  if (how === 'told') return;
  await game.page.addInitScript((how) => {
    const { observe, unobserve } = ResizeObserver.prototype;
    let n = 0;
    ResizeObserver.prototype.observe = function (this: ResizeObserver, one: Element, options?: ResizeObserverOptions) {
      const mine = '__reactLayoutHandler' in one;
      if (mine && how !== 'first' && (how === 'none' || n++ % 2 === (how === 'even' ? 0 : 1))) return;
      if (!mine || how !== 'first') return observe.call(this, one, options);
      const two = one as unknown as { __reactLayoutHandler?: (event: unknown) => void } & HTMLElement;
      const at = { width: two.offsetWidth, height: two.offsetHeight };
      setTimeout(() => {
        const layout = { x: 0, y: 0, left: 0, top: 0, ...at };
        if (two.isConnected) two.__reactLayoutHandler?.({ nativeEvent: { layout }, timeStamp: 0 });
      }, 250);
      unobserve.call(this, one);
    };
  }, how);
}

const MOVES = { what: /· (Flaplet|\?)$/, by: 16 };
async function visit(game: Game, how: How, phone: OpenOptions, kind: string, locale: 'en' | 'es', fold?: Size) {
  const seen = new Map<ScreenId, Thing[]>();
  if (fold) await game.page.setViewportSize(SIZES[phone.size!]);
  await game.open(openAs(phone));
  await game.do((g, locale) => g.stores.device.getState().change({ calmMotion: true, locale }), locale);
  let minute = 0;
  await everywhere(game, ALL_SCREENS, async (screen, place) => {
    if (screen !== place) return;
    if (screen === 'welcome') await game.page.waitForTimeout(5_000);
    await game.settled(700);
    if (fold) {
      await game.page.setViewportSize(SIZES[fold]);
      await game.settled(1_000);
    }
    await game.page.screenshot({ path: join(SHOTS, `${kind}.${screen}.${how}.png`) });
    seen.set(screen, await thingsOn(game));
    if (fold) {
      await game.page.setViewportSize(SIZES[phone.size!]);
      await game.settled(500);
    }
    minute += 1;
    await game.do((g, time) => g.setTime(time), `2026-10-30T15:${String(minute).padStart(2, '0')}`);
  });
  return seen;
}
for (const [name, how, phone, locale, fold] of [
  ['half', 'even', { size: 'phone' }, 'es', undefined],
  ['other', 'odd', { size: 'tablet' }, 'en', undefined],
  ['late', 'first', { size: 'small' }, 'es', undefined],
  ['unfold', 'none', { size: 'closed' }, 'en', 'book'],
  ['refold', 'first', { size: 'book', letters: 1.5 }, 'es', 'closed'],
] as const)
  test(`eyes ${name}.`, async ({ game }) => {
    test.setTimeout(900_000);
    mkdirSync(SHOTS, { recursive: true });
    await sameDice(game);
    const told = await visit(game, 'told', phone, name, locale, fold);
    await lose(game, how);
    const lost = await visit(game, how, phone, name, locale, fold);
    const wrong = [...told].flatMap(([screen, things]) =>
      unlike(things, lost.get(screen) ?? [], screen === 'encounter' ? MOVES : undefined).map((w) => `${screen}, ${w}`),
    );
    for (const one of wrong) console.log(`WRONG ${name}: ${one}`);
    expect(wrong).toEqual([]);
  });

test('eyes rest.', async ({ game }) => {
  test.setTimeout(900_000);
  await game.page.addInitScript(() => {
    const count: Record<string, number> = {};
    Object.assign(globalThis, { count });
    const { get } = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')!;
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get(this: HTMLElement) {
        const mark = this.closest('[data-testid]')?.getAttribute('data-testid') ?? '?';
        count[mark] = (count[mark] ?? 0) + 1;
        return get!.call(this) as number;
      },
    });
  });
  await game.open(openAs({ size: 'phone' }));
  await everywhere(game, ALL_SCREENS, async (_, place) => {
    await game.settled(4_500);
    const asked = await game.page.evaluate(async () => {
      const { count } = globalThis as unknown as { count: Record<string, number> };
      for (const key of Object.keys(count)) delete count[key];
      await new Promise((done) => setTimeout(done, 3_000));
      return Object.entries(count).sort((a, b) => b[1] - a[1]);
    });
    const sum = asked.reduce((all, [, one]) => all + one, 0);
    if (sum) console.log(`REST ${place}: ${sum} in 3 s · ${asked.slice(0, 5).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  });
});

/** Everything that can be pressed, and what it opens, to its end, and unfolded while it is open. */
const PARTS = 6;
const LEFT: ScreenId[][] = [['friends', 'coop', 'gifts'], ['placeGlobe', 'approvals', 'safety', 'pairPhone']];
for (let part = 0; part < PARTS + 2; part++)
  test(`eyes ${part < PARTS ? 'press' : 'left'} ${part + 1}.`, async ({ game }) => {
    test.setTimeout(1_500_000);
    mkdirSync(SHOTS, { recursive: true });
    const mine = part >= PARTS ? LEFT[part - PARTS]! : ALL_SCREENS.filter((id, i) => i % PARTS === part && id !== 'welcome' && id !== 'credits');
    const how: How = part % 2 ? 'first' : 'none';
    const crawl = async (kind: How): Promise<Map<string, Thing[]>> => {
      const seen = new Map<string, Thing[]>();
      await game.open(openAs({ size: 'phone' }));
      await game.do((g) => g.stores.device.getState().change({ calmMotion: true, locale: 'es' }));
      let shot = 0;
      const look = async (name: string): Promise<void> => {
        const things = await thingsOn(game);
        // notes come and go
        seen.set(name, things.filter((one) => !one.name.includes('toast')));
        await game.page.screenshot({ path: join(SHOTS, `press${part + 1}.${kind}.${shot++}.jpg`), type: 'jpeg', quality: 40 });
      };
      const toTheEnd = async (): Promise<number> => {
        let moved = 0;
        for (let i = 0; i < 3; i++) {
          moved += await game.page.evaluate(() => {
            let n = 0;
            for (const one of document.querySelectorAll<HTMLElement>('*')) {
              if (!one.checkVisibility()) continue;
              const { overflowX, overflowY } = getComputedStyle(one);
              if (/auto|scroll/.test(overflowY) && one.scrollHeight - one.clientHeight - one.scrollTop > 2) {
                one.scrollTop = one.scrollHeight;
                n++;
              }
              if (/auto|scroll/.test(overflowX) && one.scrollWidth - one.clientWidth - one.scrollLeft > 2) {
                one.scrollLeft = one.scrollWidth;
                n++;
              }
            }
            return n;
          });
          await game.page.waitForTimeout(350);
        }
        return moved;
      };
      await everywhere(game, mine, async (_, place) => {
        await game.settled(500);
        if (await toTheEnd()) await look(`${place} > end`);
        const list = (): Promise<string[]> =>
          front(game)
            .locator('[role=button],[role=tab],[role=radio],[role=checkbox],[role=switch],[role=slider]')
            .filter({ visible: true })
            .evaluateAll((all) =>
              all.map((one) => one.getAttribute('data-testid') ?? one.getAttribute('aria-label') ?? '').filter(Boolean),
            );
        const names = [...new Set(await list())].slice(0, 14);
        for (const name of names) {
          try {
            await game.do((g) => {
              g.setTime('2026-10-30T15:30');
              g.nav.reset('globe');
            });
            for (let i = 0; i < 3; i++) {
              const ask = game.page.getByTestId('dialog').filter({ visible: true });
              if (!(await ask.count())) break;
              const no = game.page.getByTestId('dialog-no').filter({ visible: true });
              const yes = game.page.getByTestId('dialog-yes').filter({ visible: true });
              await ((await no.count()) ? no : yes).first().click({ timeout: 4_000 });
              await game.page.waitForTimeout(600);
            }
            await enterAgain(game, place);
            const one = front(game)
              .locator(`[data-testid="${name}"], [aria-label="${name.replaceAll('"', '\\"')}"]`)
              .filter({ visible: true })
              .first();
            await one.click({ timeout: 4_000 });
            await game.page.waitForTimeout(900);
            await look(`${place} > ${name}`);
            const sheet = await game.page.locator('[aria-modal=true]').filter({ visible: true }).count();
            if (sheet) {
              await game.page.setViewportSize(SIZES.book);
              await game.page.waitForTimeout(900);
              await look(`${place} > ${name} > unfolded`);
              await game.page.setViewportSize(SIZES.phone);
              await game.page.waitForTimeout(900);
            }
            if (await toTheEnd()) await look(`${place} > ${name} > end`);
          } catch (error) {
            console.log(`SKIP ${kind} ${place} > ${name}: ${String(error).replace(/\s+/g, ' ').slice(0, 700)}`);
            await game.page.setViewportSize(SIZES.phone);
          }
        }
      });
      console.log(`SEEN ${kind} ${seen.size}`);
      return seen;
    };
    await sameDice(game);
    const told = await crawl('told');
    await lose(game, how);
    const lost = await crawl(how);
    const wrong: string[] = [];
    let i = 0;
    for (const [state, things] of told) {
      const other = lost.get(state);
      const bad = other ? unlike(things, other, MOVES) : ['not there'];
      if (bad.length) wrong.push(`${i} ${state}: ${bad.length} · ${bad.slice(0, 6).join(' | ')}`);
      i++;
    }
    for (const one of wrong) console.log(`WRONG press: ${one}`);
    expect(wrong).toEqual([]);
  });
