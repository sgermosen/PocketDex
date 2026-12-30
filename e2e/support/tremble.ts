import type { Locator } from '@playwright/test';

/**
 * A hand that trembles: it touches once, and goes on at the same place in every picture of the next third of a second. Whatever comes to lie
 * there by then was not meant. next = the mark of what the first touch brings, when that takes a while.
 */
export async function tremble(control: Locator, next?: string): Promise<void> {
  await control.click({ trial: true });
  await control.evaluate(async (one: HTMLElement, mark) => {
    const { x, y, width, height } = one.getBoundingClientRect();
    const picture = () => new Promise(requestAnimationFrame);
    const touch = (): void => {
      const hit = document.elementFromPoint(x + width / 2, y + height / 2);
      // a line of a drawing knows no click(): what holds the drawing has been touched
      (hit instanceof HTMLElement ? hit : hit?.closest<HTMLElement>('button, div'))?.click();
    };
    one.click();
    while (mark && !document.querySelector(`[data-testid="${mark}"]`)) await picture();
    for (const end = performance.now() + 300; performance.now() < end; await picture()) touch();
  }, next);
}
