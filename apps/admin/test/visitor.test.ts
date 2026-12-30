/** The walk through the pages is only worth something when it notices a page that has not arrived completely. */
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { Visitor } = createRequire(import.meta.url)('./walk/visitor.cjs');

const SITE = 'http://127.0.0.1:5000/admin/';

class PretendPage extends EventEmitter {
  loads = 0;
  /** What gets lost during each load. */
  constructor(private readonly lost: string[][] = []) {
    super();
  }
  setDefaultTimeout(): void {}
  url(): string {
    return SITE;
  }
  async waitForLoadState(): Promise<void> {}
  async goto(): Promise<void> {
    for (const url of this.lost[this.loads++] ?? [])
      this.says('Failed to load resource: net::ERR_NETWORK_CHANGED', url);
  }
  says(text: string, url: string): void {
    this.emit('console', { type: () => 'error', text: () => text, location: () => ({ url }) });
  }
}

const STYLES = `${SITE}assets/index.css`;
const visitorOf = (page: PretendPage) => new Visitor(page, { url: SITE });

describe('a network that changes in the middle', () => {
  it('is no problem for requests that the console repeats', () => {
    const page = new PretendPage();
    const visitor = visitorOf(page);
    page.says('Failed to load resource: net::ERR_NETWORK_CHANGED', 'http://127.0.0.1:5000/admin/api/players?query=a');
    page.says('Failed to load resource: net::ERR_NETWORK_CHANGED', 'http://127.0.0.1:5000/v1/assets/manifest');
    expect(visitor.problems).toEqual([]);
  });

  it('is a problem when a file of the page is lost', () => {
    const page = new PretendPage();
    const visitor = visitorOf(page);
    page.says('Failed to load resource: net::ERR_NETWORK_CHANGED', STYLES);
    expect(visitor.problems).toEqual([expect.stringContaining(STYLES)]);
  });

  it('makes the visitor open the page once more', async () => {
    const page = new PretendPage([[STYLES], []]);
    const visitor = visitorOf(page);
    await visitor.load();
    expect(page.loads).toBe(2);
    expect(visitor.problems).toEqual([]);
  });

  it('is reported when it does not stop', async () => {
    const page = new PretendPage([[STYLES], [STYLES], [STYLES], []]);
    const visitor = visitorOf(page);
    await visitor.load();
    expect(page.loads).toBe(3);
    expect(visitor.problems).toHaveLength(1);
  });
});

it('every other failed request is a problem, wherever it goes to', () => {
  const page = new PretendPage();
  const visitor = visitorOf(page);
  page.says('Failed to load resource: net::ERR_CONNECTION_RESET', 'http://127.0.0.1:5000/admin/api/orders');
  page.says(
    'Failed to load resource: the server responded with a status of 500',
    'http://127.0.0.1:5000/admin/api/orders',
  );
  expect(visitor.problems).toHaveLength(2);
});
