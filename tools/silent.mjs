/**
 * Who of the team stands still? node tools/silent.mjs [minutes, otherwise 20]
 * A workflow tells its leader only who has finished. An agent that waits for a yes which nobody can see, or for a command without an end,
 * looks just like one that works. Reads what Claude Code writes down about the workflows of this computer.
 */
import { closeSync, existsSync, fstatSync, openSync, readdirSync, readFileSync, readSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const inside = (folder) => (existsSync(folder) ? readdirSync(folder).map((name) => join(folder, name)) : []);
const entries = (text) =>
  text.split('\n').flatMap((line) => {
    try {
      return [JSON.parse(line)];
    } catch {
      return []; // the first line of a tail is only half a line
    }
  });

/** The notes of one agent grow to a hundred megabytes, and only their end counts. */
function tail(file, bytes = 200_000) {
  const open = openSync(file, 'r');
  try {
    const { size } = fstatSync(open);
    const text = Buffer.alloc(Math.min(size, bytes));
    readSync(open, text, 0, text.length, size - text.length);
    return text.toString('utf8');
  } finally {
    closeSync(open);
  }
}

/** What an agent has begun and never got an answer to. */
function waitsFor(file) {
  const waiting = new Map();
  for (const { message } of entries(tail(file)))
    for (const part of Array.isArray(message?.content) ? message.content : []) {
      if (part.type === 'tool_use') waiting.set(part.id, part.input?.command ?? part.name);
      if (part.type === 'tool_result') waiting.delete(part.tool_use_id);
    }
  return [...waiting.values()].map((text) => text.replaceAll(/\s+/g, ' ').slice(0, 160));
}

export function silent({ home = homedir(), now = Date.now(), minutes = 20 } = {}) {
  const sessions = inside(join(home, '.claude', 'projects')).flatMap((project) =>
    statSync(project).isDirectory() ? inside(project) : [],
  );
  return sessions.flatMap((session) =>
    inside(join(session, 'subagents', 'workflows'))
      // that second file comes when a workflow has ended or was stopped
      .filter(
        (run) =>
          existsSync(join(run, 'journal.jsonl')) && !existsSync(join(session, 'workflows', `${basename(run)}.json`)),
      )
      .flatMap((run) => {
        const journal = entries(readFileSync(join(run, 'journal.jsonl'), 'utf8'));
        const back = new Set(journal.filter(({ type }) => type === 'result').map(({ agentId }) => agentId));
        return journal
          .filter(({ type, agentId }) => type === 'started' && !back.has(agentId))
          .map(({ agentId, label }) => ({ label, file: join(run, `agent-${agentId}.jsonl`) }))
          .filter(({ file }) => existsSync(file))
          .map(({ label, file }) => ({ label, file, quiet: Math.floor((now - statSync(file).mtimeMs) / 60_000) }))
          .filter(({ quiet }) => quiet >= minutes)
          .map(({ label, file, quiet }) => ({ label, quiet, waitsFor: waitsFor(file) }));
      }),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const minutes = Number(process.argv[2] ?? 20);
  const found = silent({ minutes });
  if (!found.length) console.log(`Everybody has said something in the last ${minutes} minutes.`);
  for (const { label, quiet, waitsFor: commands } of found) {
    console.log(`${label}: not a word for ${quiet} minutes`);
    for (const command of commands) console.log(`   waits for: ${command}`);
  }
  process.exitCode = found.length ? 1 : 0;
}
