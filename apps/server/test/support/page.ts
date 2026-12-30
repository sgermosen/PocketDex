/**
 * A pretend browser for the pages behind our links: just enough to see what their script sends, and when. How they look
 * and behave in a real one: e2e/letters.spec.ts.
 */
import { runInNewContext } from 'node:vm';
import { PASSWORD_LENGTH } from '@game/core';

class Element {
  textContent = '';
  className = '';
  value = '';
  href = '';
  minLength = -1;
  lang = '';
  hidden = false;
  disabled = false;
  children: Element[] = [];
  readonly dataset: Record<string, string> = {};
  private readonly parts = new Map<string, Element>();
  private readonly listeners = new Map<string, (event: { preventDefault(): void }) => void>();

  querySelector(selector: string): Element {
    if (!this.parts.has(selector)) this.parts.set(selector, new Element());
    return this.parts.get(selector)!;
  }
  addEventListener(kind: string, listener: (event: { preventDefault(): void }) => void): void {
    this.listeners.set(kind, listener);
  }
  replaceChildren(...children: Element[]): void {
    this.children = children;
  }
  focus(): void {}
  /** What a finger does. */
  fire(kind: string): void {
    this.listeners.get(kind)?.({ preventDefault() {} });
  }
}

export interface OpenPage {
  /** Every request, in order. */
  sent: Array<{ path: string; body: unknown }>;
  /** The address as the history of the browser keeps it. */
  address(): string;
  title(): string;
  text(): string;
  /** Words and address of the one link that a page can have. */
  link(): [string, string] | undefined;
  /** What went wrong, in red. */
  problem(): string;
  buttons(): string[];
  /** Only what can be pressed: a form that is not shown is not there. */
  hasForm(): boolean;
  press(button: string): Promise<void>;
  type(text: string): Promise<void>;
}

/** Opens `/link/<kind><hash>` with this script. `answer` plays the server. */
export async function openPage(
  script: string,
  { kind, hash = '', language = 'en-US' }: { kind: string; hash?: string; language?: string },
  answer: (path: string) => { status: number; body: unknown } = () => ({ status: 200, body: { ok: true } }),
): Promise<OpenPage> {
  const document = Object.assign(new Element(), {
    title: '',
    body: new Element(),
    documentElement: new Element(),
    createElement: () => new Element(),
  });
  document.body.dataset.page = kind;
  const withForm = kind === 'reset' || kind === 'leave';
  const find = document.querySelector.bind(document);
  const form = find('form');
  form.hidden = true;
  if (kind === 'reset') form.querySelector('input').minLength = PASSWORD_LENGTH.min;
  document.querySelector = (selector) => (selector === 'form' && !withForm ? (null as never) : find(selector));
  const sent: OpenPage['sent'] = [];
  let address = `/link/${kind}${hash}`;
  const done = () => new Promise<void>((resolve) => setImmediate(resolve));
  runInNewContext(script, {
    document,
    navigator: { language },
    location: { hash, pathname: `/link/${kind}` },
    history: { replaceState: (_: unknown, __: string, to: string) => void (address = to) },
    addEventListener: () => {},
    AbortSignal,
    // the buttons of a page wake up after a moment, and here nobody waits for it
    setTimeout: (work: () => void) => work(),
    fetch: async (path: string, { body }: { body: string }) => {
      sent.push({ path, body: JSON.parse(body) });
      const { status, body: reply } = answer(path);
      return { ok: status < 400, json: async () => reply };
    },
  });
  await done();
  const buttons = find('#buttons');
  return {
    sent,
    address: () => address,
    title: () => find('h1').textContent,
    text: () => find('#text').textContent,
    link: () => find('#more').children.map((link): [string, string] => [link.textContent, link.href])[0],
    problem: () => find('#problem').textContent,
    buttons: () => buttons.children.map((button) => button.textContent),
    hasForm: () => withForm && !form.hidden,
    async press(label) {
      const button = buttons.children.find(({ textContent }) => textContent === label);
      if (!button) throw new Error(`No button “${label}”, only ${buttons.children.map((b) => b.textContent)}`);
      button.fire('click');
      await done();
    },
    async type(text) {
      form.querySelector('input').value = text;
      form.fire('submit');
      await done();
    },
  };
}
