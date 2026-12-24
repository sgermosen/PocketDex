/** Brings the database up to date. The server does the same when it starts; this is for doing it before. */
import { migrate } from '../db/index.ts';
import type { CliCommand } from './command.ts';
import { withDb } from './command.ts';

export const migrateDatabase: CliCommand = {
  name: 'migrate',
  about: 'Brings the database up to date. The server does it by itself when it starts.',
  async run(_, { config, say }) {
    const applied = await withDb(config(), (db) => migrate(db, Date.now()));
    say(applied.length ? `Applied: ${applied.join(', ')}` : 'The database is up to date');
    return 0;
  },
};
