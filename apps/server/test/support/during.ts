/**
 * Two things in the very same moment, without luck: `duringChange` starts something between a change of the database and
 * its commit. On a real PostgreSQL it runs into the locked row, and the commit comes when it waits there.
 */
export { whileChanging as duringChange } from './waiting.ts';
