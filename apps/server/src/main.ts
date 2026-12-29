/** Starts the server: settings, database, migrations, HTTP, background work. Stops everything in the opposite order. */
import { setTimeout } from 'node:timers/promises';
import { createAdapters } from './adapters-factory.ts';
import { buildApp } from './app.ts';
import { migrate, openDb } from './db/index.ts';
import { configOfThisMachine, explain } from './environment.ts';
import { terminalStream } from './http/log.ts';

/** docker stop kills the process after 30 seconds. */
const PATIENCE_MS = 25_000;
/** One Ctrl+C arrives twice, from the terminal and from tsx. Nobody waits longer than this for the second one. */
const ECHO_MS = 300;

async function start(): Promise<void> {
  const config = configOfThisMachine();
  // connections of the pool that break while nobody uses them; the next query opens a new one
  const db = await openDb(config, (error) => process.stderr.write(`database connection lost: ${error.message}\n`));
  const applied = await migrate(db, Date.now());
  const app = await buildApp(config, {
    db,
    adapters: (log) => createAdapters(config, log),
    ...(config.local && process.stdout.isTTY ? { logStream: terminalStream(process.stdout) } : {}),
  });
  if (applied.length) app.log.info(`database: ${applied.join(', ')}`);

  let stoppingSince: number | undefined;
  const stop = async (why: string, code = 0): Promise<void> => {
    if (stoppingSince !== undefined) return;
    stoppingSince = Date.now();
    app.log.info(`stopping: ${why}`);
    globalThis.setTimeout(() => process.exit(1), PATIENCE_MS).unref();
    await app.close();
    await db.close();
    // a process that is already leaving no longer listens to signals: the echo would kill it and look like a crash
    await setTimeout(ECHO_MS - (Date.now() - stoppingSince));
    process.exitCode = code;
  };
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.on(signal, () => {
      // whoever presses Ctrl+C again later does not want to wait
      if (stoppingSince !== undefined && Date.now() - stoppingSince > 1_000) process.exit(1);
      void stop(signal);
    });
  }
  // nobody knows what state we are in: write it down, finish the requests that are open, let the supervisor start anew
  for (const event of ['uncaughtException', 'unhandledRejection'] as const) {
    process.on(event, (error: unknown) => {
      app.log.error({ err: error }, event);
      void stop(event, 1);
    });
  }

  await app.listen({ host: config.host, port: config.port });
  app.services.jobs.start();
  if (config.local) {
    app.log.info(
      `${config.publicUrl} is ready (${config.env}, ${db.kind === 'embedded' ? 'embedded database' : 'PostgreSQL'}, mails: ${config.mail.outboxDir})`,
    );
  }
}

start().catch((error: unknown) => {
  process.stderr.write(`${explain(error)}\n`);
  process.exit(1);
});
