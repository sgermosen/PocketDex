import { createRequire } from 'node:module';
import { build } from 'esbuild';
import type { Browser, Page } from 'playwright';
import type { Factory } from '../page/main.ts';
import { FACTORY } from './paths.ts';

/** Playwright is only published for CommonJS resolution on some machines. */
const { chromium } = createRequire(import.meta.url)('playwright') as typeof import('playwright');

/** Source files and everything they import as one script. */
export async function bundle(entry: string): Promise<string> {
  const { outputFiles } = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    target: 'es2022',
    logLevel: 'silent',
  });
  return outputFiles[0].text;
}

/** The program that runs inside the browser. */
export const bundlePage = (): Promise<string> => bundle(`${FACTORY}src/page/main.ts`);

/** The part of it that finished files are made with. */
export const bundleProduct = (): Promise<string> => bundle(`${FACTORY}src/page/product.ts`);

/** Even a busy computer needs a few seconds only; a recipe that never ends would stop everybody else. */
const PATIENCE = 180_000;

type Task = keyof Factory;
type Arguments<T extends Task> = Parameters<Factory[T]>;
type Result<T extends Task> = Awaited<ReturnType<Factory[T]>>;

/** Several browser pages that share the work. */
export class PagePool {
  readonly #browser: Browser;
  readonly #script: string;
  readonly #size: number;
  readonly #free: Page[] = [];
  readonly #waiting: ((page: Page) => void)[] = [];
  #open = 0;

  private constructor(browser: Browser, script: string, size: number) {
    this.#browser = browser;
    this.#script = script;
    this.#size = size;
  }

  static async open(size: number, script?: string): Promise<PagePool> {
    const code = script ?? (await bundlePage());
    return new PagePool(await chromium.launch(), code, size);
  }

  async #page(): Promise<Page> {
    const free = this.#free.pop();
    if (free) return free;
    if (this.#open >= this.#size) return new Promise((done) => this.#waiting.push(done));
    this.#open++;
    const page = await this.#browser.newPage();
    await page.setContent('<!doctype html><title>factory</title>');
    await page.addScriptTag({ content: this.#script });
    return page;
  }

  #release(page: Page): void {
    const next = this.#waiting.shift();
    if (next) next(page);
    else this.#free.push(page);
  }

  async run<T extends Task>(task: T, ...given: Arguments<T>): Promise<Result<T>> {
    const page = await this.#page();
    let stuck = false;
    let clock: NodeJS.Timeout | undefined;
    const late = new Promise<never>((_, fail) => {
      clock = setTimeout(() => {
        stuck = true;
        fail(new Error(`This takes longer than ${PATIENCE / 1000} seconds: is a number in the recipe far too large?`));
      }, PATIENCE);
    });
    const work = page.evaluate(
      ([name, args]) => (window.factory[name as Task] as (...a: unknown[]) => unknown)(...(args as unknown[])),
      [task, given] as const,
    ) as Promise<Result<T>>;
    try {
      return await Promise.race([work, late]);
    } catch (error) {
      // only the first line is about the recipe, the rest is the stack inside the page
      const text = (error as Error).message.replace(/^page\.evaluate: (Error: )?/, '');
      throw new Error(text.split('\n')[0]);
    } finally {
      clearTimeout(clock);
      if (stuck) await this.#replace(page, work);
      else this.#release(page);
    }
  }

  /** A page that does not answer is thrown away. */
  async #replace(page: Page, work: Promise<unknown>): Promise<void> {
    work.catch(() => {});
    this.#open--;
    void page.close({ runBeforeUnload: false }).catch(() => {});
    const next = this.#waiting.shift();
    if (next) next(await this.#page());
  }

  close(): Promise<void> {
    return this.#browser.close();
  }
}
