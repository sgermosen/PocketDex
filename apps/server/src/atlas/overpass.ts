/**
 * Asks an Overpass server for OpenStreetMap data, as politely as its operators wish: one question at a time, a pause
 * after each, long pauses when it is busy, and silence when it says no.
 * https://wiki.openstreetmap.org/wiki/Overpass_API  https://dev.overpass-api.de/overpass-doc/en/preface/commons.html
 */
import { setTimeout as sleep } from 'node:timers/promises';
import { PlainError } from '../lib/plain-error.ts';
import type { OsmElement } from './osm/types.ts';
import type { Report } from './problems.ts';
import { AtlasUnavailable } from './problems.ts';

export interface OverpassOptions {
  /** For example http://overpass:8080/api/interpreter. There is no default: public servers do not allow this use. */
  url: string;
  /** Names the operator of this game server and how to reach them. Never a browser, never changed to avoid a limit. */
  userAgent: string;
  /** Rest after each question. None at all when this server works for nobody else. */
  pauseMs?: number | undefined;
}

/** Replaced in tests. */
export interface OverpassTools {
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  wait?: (ms: number) => Promise<unknown>;
  now?: () => number;
  random?: () => number;
  report?: Report;
}

const PAUSE_MS = 5_000;
/** Waiting times before the second, third and fourth attempt. */
const RETRY_MS = [30_000, 120_000, 600_000] as const;
const BUSY: readonly number[] = [429, 502, 503, 504];
const REFUSED: readonly number[] = [403, 406];
const ANSWER_MS = 120_000;
/** The densest cities on earth stay well below this. More would only fill up the memory of the server. */
const MAX_ANSWER_BYTES = 250 * 1024 * 1024;
const MAX_WAITING = 40;

export class OverpassClient {
  private readonly options: OverpassOptions;
  private readonly tools: Required<OverpassTools>;
  private line: Promise<unknown> = Promise.resolve();
  private waiting = 0;
  private restUntil = 0;
  private refused = false;

  constructor(options: OverpassOptions, tools: OverpassTools = {}) {
    if (!/^https?:\/\//.test(options.url))
      throw new PlainError('The address of the Overpass server is not a web address (ATLAS_OVERPASS_URL)');
    if (options.userAgent.trim().length < 5)
      throw new PlainError('Overpass servers need to know who is asking (ATLAS_USER_AGENT)');
    this.options = options;
    this.tools = {
      fetch: tools.fetch ?? ((url, init) => fetch(url, init)),
      wait: tools.wait ?? ((ms) => sleep(ms, undefined, { ref: false })),
      now: tools.now ?? Date.now,
      random: tools.random ?? Math.random,
      report: tools.report ?? (() => {}),
    };
  }

  /** How many questions are waiting or being asked. */
  get queued(): number {
    return this.waiting;
  }

  ask(query: string): Promise<OsmElement[]> {
    if (this.refused) return Promise.reject(this.silence());
    if (this.waiting >= MAX_WAITING) {
      return Promise.reject(new AtlasUnavailable('Too many maps are being prepared at the moment', 600));
    }
    this.waiting++;
    const answer = this.line.then(() => this.askNow(query));
    this.line = answer.catch(() => {}).finally(() => this.waiting--);
    return answer;
  }

  private async askNow(query: string): Promise<OsmElement[]> {
    for (let attempt = 0; ; attempt++) {
      await this.rest();
      if (this.refused) throw this.silence();
      const answer = await this.send(query).finally(() => {
        this.restUntil = this.tools.now() + (this.options.pauseMs ?? PAUSE_MS);
      });
      if ('elements' in answer) return answer.elements;
      if (REFUSED.includes(answer.status)) {
        this.refused = true;
        this.tools.report(
          'error',
          `The Overpass server refuses to answer us (${answer.status}). No more questions are sent until this server is restarted. Clear it up with its operator first; going on leads to a ban.`,
        );
        throw this.silence();
      }
      const pause = RETRY_MS[attempt];
      if (!BUSY.includes(answer.status) || pause === undefined) {
        this.tools.report('warning', `The Overpass server did not answer a question: ${answer.reason}`);
        throw new AtlasUnavailable(`The map server did not answer (${answer.reason})`, 3600);
      }
      // jitter only makes it longer, so the pauses are never shorter than agreed
      const wanted = Math.max(pause * (1 + this.tools.random() * 0.25), answer.retryAfterMs);
      this.restUntil = this.tools.now() + wanted;
    }
  }

  private async rest(): Promise<void> {
    const ms = this.restUntil - this.tools.now();
    if (ms > 0) await this.tools.wait(ms);
  }

  private silence(): AtlasUnavailable {
    return new AtlasUnavailable('The map server refuses to answer', 86_400);
  }

  private async send(
    query: string,
  ): Promise<{ elements: OsmElement[] } | { status: number; reason: string; retryAfterMs: number }> {
    let status = 0;
    try {
      const response = await this.tools.fetch(this.options.url, {
        method: 'POST',
        headers: {
          'user-agent': this.options.userAgent,
          accept: 'application/json',
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ data: query }).toString(),
        redirect: 'error',
        signal: AbortSignal.timeout(ANSWER_MS),
      });
      status = response.status;
      if (status !== 200) {
        await response.body?.cancel();
        const seconds = Number(response.headers.get('retry-after'));
        const retryAfterMs = seconds > 0 ? Math.min(3600, seconds) * 1000 : 0;
        return { status, reason: `status ${status}`, retryAfterMs };
      }
      const answer = JSON.parse(await readText(response)) as { elements?: OsmElement[]; remark?: string };
      // a question that took too long is answered with 200, half of the data and a remark
      if (answer.remark && /error|timed out|out of memory/i.test(answer.remark)) {
        return { status: 504, reason: 'the question took too long', retryAfterMs: 0 };
      }
      if (!Array.isArray(answer.elements)) return { status: 0, reason: 'the answer has no elements', retryAfterMs: 0 };
      return { elements: answer.elements };
    } catch (error) {
      const reason = error instanceof Error ? error.name : 'unknown';
      return { status: 0, reason: `no usable answer, ${reason}`, retryAfterMs: 0 };
    }
  }
}

async function readText(response: Response): Promise<string> {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of response.body ?? []) {
    size += part.byteLength;
    if (size > MAX_ANSWER_BYTES) throw new RangeError('The answer is too big');
    parts.push(part);
  }
  return Buffer.concat(parts, size).toString('utf8');
}
