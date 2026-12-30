/** PostgreSQL starts again, or the network drops one line: that request fails, and everybody else goes on playing. */
import type { AddressInfo, Socket } from 'node:net';
import { createServer } from 'node:net';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { Db } from '../src/db/client.ts';
import { createDb } from '../src/db/client.ts';
import { postgresDriver } from '../src/db/postgres.ts';

/** One message of PostgreSQL: a letter, the length, the content. */
const message = (letter: string, content: Buffer): Buffer => {
  const length = Buffer.alloc(4);
  length.writeInt32BE(content.length + 4);
  return Buffer.concat([Buffer.from(letter), length, content]);
};
const WELCOME = message('R', Buffer.alloc(4));
const DONE = message('C', Buffer.from('OK\0'));
const READY = message('Z', Buffer.from('I'));

/** Knows just enough of the protocol to say yes to everything, and hangs up when it is asked to. */
const lines = new Set<Socket>();
const postgres = createServer((line) => {
  lines.add(line);
  line.once('close', () => lines.delete(line));
  line.on('error', () => {});
  line.once('data', () => {
    line.write(Buffer.concat([WELCOME, READY]));
    line.on('data', (sent) => {
      if (sent.includes('HANG UP')) line.destroy();
      else line.write(Buffer.concat([DONE, READY]));
    });
  });
});

const heard: string[] = [];
let db: Db;
beforeAll(async () => {
  await new Promise<void>((resolve) => void postgres.listen(0, '127.0.0.1', resolve));
  const { port } = postgres.address() as AddressInfo;
  const url = `postgres://game@127.0.0.1:${port}/game`;
  db = createDb(postgresDriver({ url, onError: (error) => heard.push(error.message) }));
});
afterAll(async () => {
  await db.close();
  postgres.close();
});

it.each([
  [
    'while our code works between two queries',
    async (query: (sql: string) => Promise<unknown>) => {
      for (const line of lines) line.destroy();
      await expect.poll(() => heard).toHaveLength(1);
      await query('SELECT 1');
    },
  ],
  ['in the middle of a query', (query: (sql: string) => Promise<unknown>) => query('HANG UP')],
])('a connection that breaks %s ends its transaction and not the server', async (_, work) => {
  heard.length = 0;
  await expect(db.tx((t) => work((sql) => t.query(sql)))).rejects.toThrow(/connection/i);
  expect(heard).toEqual(['Connection terminated unexpectedly']);
  await expect(db.tx((t) => t.query('SELECT 1'))).resolves.toEqual([]);
});
