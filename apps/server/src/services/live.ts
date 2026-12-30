/**
 * The live configuration: changes to the running game that an editor makes in the admin console. Every process keeps
 * the current version in memory; saving tells all of them. Old versions stay in the table, nothing is overwritten.
 */
import type { ContentProblem } from '@game/content';
import { checkLive, contentWith, rawContent, content as shipped, translations } from '@game/content';
import type { GameContent, LiveConfig } from '@game/core';
import { DEFAULT_LIVE } from '@game/core';
import type { Tx } from '../db/index.ts';
import { isUniqueViolation, json } from '../db/index.ts';
import { HttpError, refuse } from '../http/errors.ts';
import type { Base } from './base.ts';
import type { Notices } from './notices.ts';

const CHANNEL = 'live_config';

interface Version {
  config: LiveConfig;
  content: GameContent;
  /** The same content in other languages, made when somebody asks for the first time. */
  translated: Map<string, GameContent>;
}

export class LiveStore {
  private readonly base: Base;
  private readonly notices: Notices;
  private current: Version = { config: DEFAULT_LIVE, content: shipped, translated: new Map() };
  private stop: (() => Promise<void>) | undefined;

  constructor(base: Base, notices: Notices) {
    this.base = base;
    this.notices = notices;
  }

  /** What is switched on right now. */
  get config(): LiveConfig {
    return this.current.config;
  }

  get version(): number {
    return this.current.config.version;
  }

  /** The content that the rules of this server work with: shipped data plus live changes. */
  get content(): GameContent {
    return this.current.content;
  }

  /** The same with the texts of a language, two letters. A language that we do not have gets English, like in the app. */
  contentIn(language: string): GameContent {
    const { config, content, translated } = this.current;
    if (!Object.hasOwn(translations, language)) return content;
    const known = translated.get(language) ?? contentWith(config, language);
    translated.set(language, known);
    return known;
  }

  async start(): Promise<void> {
    await this.load();
    const reload = (): void => {
      this.load().catch((error: unknown) => this.base.log.error({ err: error }, 'live configuration was not loaded'));
    };
    this.stop = await this.base.db.listen(CHANNEL, reload, reload);
  }

  async close(): Promise<void> {
    await this.stop?.();
  }

  private async load(): Promise<void> {
    const [row] = await this.base.db.query<{ config: LiveConfig }>(
      'SELECT config FROM live_config ORDER BY version DESC LIMIT 1',
    );
    if (row) this.use(row.config);
  }

  private use(saved: LiveConfig): void {
    // fields that were added after this version had been saved get their defaults
    const config: LiveConfig = {
      ...DEFAULT_LIVE,
      ...saved,
      multipliers: { ...DEFAULT_LIVE.multipliers, ...saved.multipliers },
    };
    if (config.version <= this.version) return;
    this.current = { config, content: contentWith(config), translated: new Map() };
    this.base.log.info({ version: config.version }, 'live configuration loaded');
  }

  /** What the check of the console finds in this configuration, errors first. One error makes save() refuse it. */
  check(config: LiveConfig): ContentProblem[] {
    try {
      const { errors, warnings } = checkLive(config, rawContent, this.base.clock.now(), this.config);
      // what cannot be put together must never be saved: every process of this server would stumble over it
      if (!errors.length) contentWith(config);
      return [...errors, ...warnings];
    } catch (error) {
      return [{ level: 'error', where: 'live', message: (error as Error).message }];
    }
  }

  /**
   * config.version is the version that the editor started from. The new one is one higher. Throws 'conflict' when
   * somebody else was faster and 'invalid' with a list of problems when the check finds errors. `also` happens in the
   * same moment or not at all, for example a line in the log.
   */
  async save(
    config: LiveConfig,
    savedBy: string,
    also?: (t: Tx, version: number) => Promise<void>,
  ): Promise<LiveConfig> {
    const problems = this.check(config);
    if (problems.some((p) => p.level === 'error'))
      throw new HttpError(400, 'invalid', 'The content check found problems', { problems });
    const next: LiveConfig = { ...config, version: config.version + 1 };
    try {
      await this.base.db.tx(async (t) => {
        const [newest] = await t.query<{ version: number }>(
          'SELECT COALESCE(max(version), 0) AS version FROM live_config',
        );
        if (newest!.version !== config.version)
          throw refuse('conflict', `Version ${newest!.version} was saved in the meantime`);
        await t.query('INSERT INTO live_config (version, config, saved_at, saved_by) VALUES ($1, $2, $3, $4)', [
          next.version,
          json(next),
          this.base.clock.now(),
          savedBy,
        ]);
        await also?.(t, next.version);
        await t.notify(CHANNEL, next.version);
        await this.notices.send(t, { topic: 'live' });
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw refuse('conflict');
      throw error;
    }
    this.use(next);
    return next;
  }
}
