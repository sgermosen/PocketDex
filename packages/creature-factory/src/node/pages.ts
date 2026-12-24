import { createRequire } from 'node:module';
import type { Browser, Page } from 'playwright';
import { build } from 'esbuild';
import type { Factory } from '../page/main.ts';
import { FACTORY } from './paths.ts';

/** Playwright is only published for CommonJS resolution on some machines. */
const { chromium } = createRequire(import.meta.url)('playwright') as typeof import('playwright');

/** The program that runs inside the browser, as one script. */
export async function bundlePage(): Promise<string> {
  const { outputFiles } = await build({
    entryPoints: [`${FACTORY}src/page/main.ts`],
    bundle: true,
    write: false,
    minify: true,
    keepNames: false,
    format: 'iife',
    target: 'es2022',
    logLevel: 'silent',
  });
  return outputFiles[0].text;
}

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
    try {
      return (await page.evaluate(
        ([name, args]) => (window.factory[name as Task] as (...a: unknown[]) => unknown)(...(args as unknown[])),
        [task, given] as const,
      )) as Result<T>;
    } catch (error) {
      // only the first line is about the recipe, the rest is the stack inside the page
      const text = (error as Error).message.replace(/^page\.evaluate: (Error: )?/, '');
      throw new Error(text.split('\n')[0]);
    } finally {
      this.#release(page);
    }
  }

  close(): Promise<void> {
    return this.#browser.close();
  }
}
