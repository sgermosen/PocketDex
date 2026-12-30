/** What a rehearsal has seen, as numbers and as a table that can be pasted into a document. */

/** A server that is full, or a front door that has no server for a moment. Phones know these answers and come back by themselves. */
const COME_BACK: ReadonlySet<number> = new Set([429, 503]);
/** Good is: 19 of 20 answers within a second, 99 of 100 within three, and room to spare. */
export const GOOD = { slow5: 1_000, slow1: 3_000, refused: 0.01, processor: 0.7 } as const;
const PEAK_MS = 10_000;

interface Call {
  ms: number[];
  again: number;
  errors: Map<string, number>;
}
export interface Row {
  route: string;
  count: number;
  middle: number;
  /** The slowest 5 % and the slowest 1 % need longer than this. */
  slow5: number;
  slow1: number;
  slowest: number;
  again: number;
  errors: number;
}

const add = <K>(map: Map<K, number>, key: K, n = 1): void => void map.set(key, (map.get(key) ?? 0) + n);
const sum = (numbers: Iterable<number>): number => [...numbers].reduce((a, b) => a + b, 0);

/** The value that so large a share of all values does not go beyond. 0 when there are none. */
export function upTo(share: number, sorted: readonly number[]): number {
  return sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)] ?? 0;
}

/** '/v1/atlas/12/2177/1420' → '/v1/atlas/12/:x/:y': thousands of addresses, few routes. */
export const patternOf = (path: string): string =>
  path
    .replace(/\?.*$/, '')
    .replace(/^\/v1\/atlas\/12\/\d+\/\d+$/, '/v1/atlas/12/:x/:y')
    .replace(/[0-9a-f]{64}/g, ':sha256')
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ':id');

/** Every request of every phone, and everything that the phones have to say about their game. */
export class Book {
  private readonly calls = new Map<string, Call>();
  private readonly at = new Map<number, number>();
  /** Commands: what the server has answered, and what it has refused, by kind and reason. */
  commands = 0;
  readonly refused = new Map<string, number>();
  /** The plan could not go on like that, because the server had another state. The app would not have shown the button. */
  readonly gone = new Map<string, number>();
  /** Phones that differ from the server in the end, or that have less than they played for, each with a reason. */
  readonly lost: string[] = [];
  /** Phones that have finished, and lines that broke off. */
  finished = 0;
  brokenLines = 0;
  bytes = 0;

  private call(route: string): Call {
    const known = this.calls.get(route) ?? { ms: [], again: 0, errors: new Map() };
    this.calls.set(route, known);
    return known;
  }

  /** `status` is a number, or a word when no answer came at all. */
  answered(route: string, ms: number, status: number | string, now: number, isFine = false): void {
    const call = this.call(route);
    call.ms.push(ms);
    add(this.at, Math.floor(now / PEAK_MS));
    if (typeof status === 'number' && COME_BACK.has(status)) call.again++;
    else if (!isFine && (typeof status === 'string' || status >= 400)) add(call.errors, String(status));
  }

  rows(): Row[] {
    return [...this.calls]
      .map(([route, { ms, again, errors }]) => {
        const sorted = ms.toSorted((a, b) => a - b);
        const [middle, slow5, slow1, slowest] = [0.5, 0.95, 0.99, 1].map((share) => Math.round(upTo(share, sorted)));
        return {
          route,
          count: ms.length,
          middle: middle!,
          slow5: slow5!,
          slow1: slow1!,
          slowest: slowest!,
          again,
          errors: sum(errors.values()),
        };
      })
      .sort((a, b) => b.count - a.count || a.route.localeCompare(b.route));
  }

  /** 'POST /v1/player/sync 502' → how often. */
  errors(): Map<string, number> {
    const all = new Map<string, number>();
    for (const [route, { errors }] of this.calls) for (const [what, n] of errors) add(all, `${route} ${what}`, n);
    return all;
  }

  /** All requests together: that is what a person with a phone feels. */
  total(): Row {
    const sorted = [...this.calls.values()].flatMap(({ ms }) => ms).sort((a, b) => a - b);
    const [middle, slow5, slow1, slowest] = [0.5, 0.95, 0.99, 1].map((share) => Math.round(upTo(share, sorted)));
    const rows = this.rows();
    return {
      route: 'all',
      count: sorted.length,
      middle: middle!,
      slow5: slow5!,
      slow1: slow1!,
      slowest: slowest!,
      again: sum(rows.map((r) => r.again)),
      errors: sum(rows.map((r) => r.errors)),
    };
  }

  /** Requests per second in the busiest ten seconds. */
  busiest(): number {
    return Math.max(0, ...this.at.values()) / (PEAK_MS / 1_000);
  }

  settled(kind: string, error: string | undefined): void {
    this.commands++;
    if (error) add(this.refused, `${kind}: ${error}`);
  }
  impossible(kind: string, error: string): void {
    add(this.gone, `${kind}: ${error}`);
  }
  /** Share of all commands that somebody has refused. Above 1 % the rehearsal is wrong, not the server. */
  refusedShare(): number {
    const no = sum(this.refused.values()) + sum(this.gone.values());
    return this.commands ? no / this.commands : 0;
  }
}

/** One container: share of the processor and the memory that it may use, not of the whole machine. */
export interface Use {
  processor: number;
  memory: number;
  megabytes: number;
}
export interface Sample {
  at: number;
  /** Share of all processors of the machine that are busy, whoever uses them. */
  machine: number;
  /** Processors that the tool itself needs, 1 = one of them. And how late it is with what it wants to do. */
  tool: { processors: number; lateMs: number };
  containers: Record<string, Use>;
}

export interface Result {
  title: string;
  version: string;
  startedAt: number;
  seconds: number;
  phones: number;
  book: Book;
  samples: readonly Sample[];
  /** Everything at once, on purpose: how busy the machine was says nothing about a Saturday. */
  isRush?: boolean;
}

/** What is wrong with the rehearsal or was lost: these must never happen. */
export function failures({ book }: Pick<Result, 'book'>): string[] {
  const list = (what: Map<string, number>) =>
    [...what]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, n]) => `${n} × ${name}`)
      .join(', ');
  const errors = book.errors();
  const share = book.refusedShare();
  return [
    ...(errors.size ? [`requests that failed: ${list(errors)}`] : []),
    ...(share > GOOD.refused
      ? [`${percent(share, 1)} of the commands were refused: ${list(new Map([...book.refused, ...book.gone]))}`]
      : []),
    ...(book.lost.length ? [`${book.lost.length} phones have lost something, for example: ${book.lost[0]}`] : []),
  ];
}

/** What is slower or fuller than we want. It says where the limit of this machine is, and is no mistake. */
export function limits({ book, samples }: Pick<Result, 'book' | 'samples'>): string[] {
  const all = book.total();
  const full = Object.entries(uses(samples)).filter(([, use]) => use.processor.mean > GOOD.processor);
  return [
    ...(all.slow5 > GOOD.slow5 ? [`1 of 20 answers needs longer than ${seconds(all.slow5)}`] : []),
    ...(all.slow1 > GOOD.slow1 ? [`1 of 100 answers needs longer than ${seconds(all.slow1)}`] : []),
    ...full.map(([name, use]) => `${name} uses ${percent(use.processor.mean)} of its processor on average`),
  ];
}

export function uses(samples: readonly Sample[]) {
  const names = [...new Set(samples.flatMap((s) => Object.keys(s.containers)))].sort();
  return Object.fromEntries(
    names.map((name) => {
      const mine = samples.flatMap((s) => s.containers[name] ?? []);
      const of = (read: (use: Use) => number) => {
        const all = mine.map(read);
        return { mean: sum(all) / all.length, most: Math.max(...all) };
      };
      return [
        name,
        { processor: of((u) => u.processor), memory: of((u) => u.memory), megabytes: of((u) => u.megabytes) },
      ];
    }),
  );
}

const percent = (share: number, digits = 0): string => `${(share * 100).toFixed(digits)} %`;
const seconds = (ms: number): string => (ms < 1_000 ? `${ms} ms` : `${(ms / 1_000).toFixed(1)} s`);
const thousands = (n: number): string => n.toLocaleString('en-US', { maximumFractionDigits: 0 });

/** Cells of the same width, so that the table can be read in a terminal as well. */
export function table(head: readonly string[], rows: ReadonlyArray<readonly string[]>): string {
  const widths = head.map((_, i) => Math.max(3, ...[head, ...rows].map((r) => (r[i] ?? '').length)));
  const line = (cells: readonly string[]): string => `| ${cells.map((c, i) => c.padEnd(widths[i]!)).join(' | ')} |`;
  return [line(head), `|${widths.map((w) => '-'.repeat(w + 2)).join('|')}|`, ...rows.map(line)].join('\n');
}

export function markdown(result: Result): string {
  const { book, samples } = result;
  const total = book.total();
  const cells = (r: Row): string[] => [
    r.route,
    thousands(r.count),
    ...[r.middle, r.slow5, r.slow1, r.slowest].map(seconds),
    thousands(r.again),
    thousands(r.errors),
  ];
  const bad = failures(result);
  const slow = result.isRush ? [] : limits(result);
  const perSecond = total.count / Math.max(1, result.seconds);
  const parts = [
    `### ${result.title}`,
    `${new Date(result.startedAt).toISOString().slice(0, 16).replace('T', ' ')} UTC, version ${result.version.slice(0, 7)}, ${Math.round(result.seconds / 60)} minutes, ${thousands(result.phones)} phones. ` +
      `${perSecond.toFixed(1)} requests a second, ${book.busiest().toFixed(1)} in the busiest ten seconds.` +
      (book.bytes ? ` ${(book.bytes / 1e6 / Math.max(1, result.seconds)).toFixed(1)} MB a second.` : ''),
    table(
      ['Route', 'Requests', 'Middle', 'Slowest 5 %', 'Slowest 1 %', 'Slowest', '"Try again"', 'Errors'],
      [...book.rows(), ...(book.rows().length > 1 ? [total] : [])].map(cells),
    ),
  ];
  const containers = Object.entries(uses(samples));
  if (containers.length)
    parts.push(
      table(
        ['Container', 'Processor', 'at most', 'Memory', 'at most'],
        containers.map(([name, use]) => [
          name,
          percent(use.processor.mean),
          percent(use.processor.most),
          `${thousands(use.megabytes.mean)} MB`,
          `${thousands(use.megabytes.most)} MB, ${percent(use.memory.most)}`,
        ]),
      ),
      'Processor: share of what this container may use.',
    );
  if (samples.length) {
    const mean = (read: (s: Sample) => number): number => sum(samples.map(read)) / samples.length;
    parts.push(
      `The whole machine was busy to ${percent(mean((s) => s.machine))}. The tool itself needed ${mean((s) => s.tool.processors).toFixed(2)} processors of it and was at most ${seconds(Math.round(Math.max(...samples.map((s) => s.tool.lateMs))))} late.`,
    );
  }
  if (book.commands)
    parts.push(
      `${thousands(book.commands)} commands, ${percent(book.refusedShare(), 2)} refused. ${thousands(book.finished)} of ${thousands(result.phones)} phones have finished, ${book.lost.length} have lost something.`,
    );
  const refused = [...book.refused, ...book.gone];
  if (refused.length) parts.push(`Refused: ${refused.map(([name, n]) => `${n} × ${name}`).join(', ')}.`);
  if (book.brokenLines) parts.push(`${thousands(book.brokenLines)} open lines broke off and came back.`);
  parts.push(
    bad.length
      ? `**Something went wrong:** ${bad.join('; ')}.`
      : slow.length
        ? `**Nothing was lost, but it is too much for this machine:** ${slow.join('; ')}.`
        : '**Good.**',
  );
  return `${parts.join('\n\n')}\n`;
}
