import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { silent } from '../silent.mjs';

const NOW = Date.UTC(2026, 11, 30, 15);
let home = '';
let session = '';

const written = (file: string, lines: object[], minutesAgo = 0) => {
  writeFileSync(file, lines.map((line) => `${JSON.stringify(line)}\n`).join(''));
  const time = new Date(NOW - minutesAgo * 60_000);
  utimesSync(file, time, time);
};
const begins = (id: string, command: string) => ({
  message: { role: 'assistant', content: [{ type: 'tool_use', id, name: 'Bash', input: { command } }] },
});
const comesBack = (id: string) => ({ message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id }] } });
/** One workflow with one agent that has said its last word so many minutes ago. */
function agent(run: string, label: string, minutesAgo: number, said: object[] = [], result = false) {
  const folder = join(session, 'subagents', 'workflows', run);
  mkdirSync(folder, { recursive: true });
  const end = result ? [{ type: 'result', agentId: label }] : [];
  written(join(folder, 'journal.jsonl'), [{ type: 'started', agentId: label, label }, ...end]);
  written(join(folder, `agent-${label}.jsonl`), said, minutesAgo);
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'silent-'));
  session = join(home, '.claude', 'projects', '-home-game', 'session');
  mkdirSync(join(session, 'workflows'), { recursive: true });
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

describe('an agent that stands still', () => {
  it('is named with the command that never came back', () => {
    agent('wf_1', 'T-233', 210, [begins('a', 'ls'), comesBack('a'), begins('b', 'echo done\n  >> elsewhere/note.md')]);
    expect(silent({ home, now: NOW })).toEqual([
      { label: 'T-233', quiet: 210, waitsFor: ['echo done >> elsewhere/note.md'] },
    ]);
  });

  it('is found behind notes that are longer than anybody wants to read', () => {
    const long = Array.from({ length: 3_000 }, (_, i) => begins(`old-${i}`, 'x'.repeat(100)));
    agent('wf_1', 'T-233', 30, [...long, ...long.map((_, i) => comesBack(`old-${i}`)), begins('last', 'npm run dev')]);
    expect(silent({ home, now: NOW })[0]?.waitsFor).toEqual(['npm run dev']);
  });

  it('is not one who works, who has finished, or whose workflow was stopped', () => {
    agent('wf_1', 'works', 19);
    agent('wf_2', 'has finished', 300, [], true);
    agent('wf_3', 'was stopped', 300);
    writeFileSync(join(session, 'workflows', 'wf_3.json'), '{}');
    expect(silent({ home, now: NOW })).toEqual([]);
    expect(silent({ home, now: NOW, minutes: 10 })).toMatchObject([{ label: 'works', quiet: 19 }]);
  });

  it('is nobody on a computer without workflows', () => expect(silent({ home: join(home, 'nobody') })).toEqual([]));
});
