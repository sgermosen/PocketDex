import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The tool that runs this file knows `agent`, `parallel` and `log`. Here they are played, so that somebody finds a mistake before twenty agents do.
const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');
const SCRIPT = read('.claude/workflows/lanes.js');

type Asked = { prompt: string; label: string; phase: string; schema: { required: string[] } };
function start(args: unknown, answer: (asked: Asked) => unknown = ({ label }) => ({ works: [label] })) {
  const asked: Asked[] = [];
  const play = new Function(
    'args',
    'agent',
    'parallel',
    'log',
    `return (async () => { ${SCRIPT.replace('export const meta', 'const meta')} })()`,
  );
  const done = play(
    args,
    async (prompt: string, options: Omit<Asked, 'prompt'>) => {
      asked.push({ prompt, ...options });
      return answer({ prompt, ...options });
    },
    (all: Array<() => Promise<unknown>>) => Promise.all(all.map((one) => one())),
    () => {},
  );
  return { asked, done };
}
const flat = { name: 'flat', port: 36000, numbers: 'T-270 to T-272', steps: [{ task: 'T-037', more: 'Snow falls.' }] };

describe('lanes of agents', () => {
  it('lets somebody else look at every task, before the next one of the lane begins', async () => {
    const lane = { ...flat, steps: [...flat.steps, { task: 'T-039' }] };
    const { asked, done } = start({ by: '2026-12-31-a', lanes: [lane] });
    expect(await done).toMatchObject([{ lane: 'flat', tasks: [{ task: 'T-037' }, { task: 'T-039' }] }]);
    expect(asked.map(({ label }) => label)).toEqual(['T-037', 'eyes:T-037', 'T-039', 'eyes:T-039']);
    const [built, played] = asked as [Asked, Asked];
    for (const { prompt } of [built, played])
      for (const word of ['T-037', '36000', 'T-270 to T-272', '2026-12-31-a']) expect(prompt).toContain(word);
    expect(built.prompt).toContain('Snow falls.');
    expect(played.prompt, 'they read what the builder says').toContain('{"works":["T-037"]}');
    expect(played.prompt).toContain('node tools/tasks.mjs done T-037');
    const { phases } = new Function(`${SCRIPT.split('\n\n')[0]!.replace('export const', 'const')}; return meta`)();
    expect(new Set(asked.map(({ phase }) => phase))).toEqual(
      new Set(phases.map(({ title }: Asked & { title: string }) => title)),
    );
  });

  it('finishes a task whose builder was cut off', async () => {
    const { asked, done } = start({ by: '2026-12-31-a', lanes: [flat] }, ({ label }) =>
      label === 'T-037' ? null : {},
    );
    await done;
    expect(asked[1]!.prompt).toMatch(/They were cut off\. .* finish it first/);
  });

  it('does not start without a page, a port or a real task', async () => {
    for (const args of [
      undefined,
      { lanes: [flat] },
      { by: '2026-12-31-a', lanes: [] },
      { by: '2026-12-31-a', lanes: [{ ...flat, port: undefined }] },
      { by: '2026-12-31-a', lanes: [{ ...flat, steps: [{ task: 'the flat globe' }] }] },
    ])
      await expect(start(args).done).rejects.toThrow(/args\.|A lane needs/);
  });

  it('names only commands and documents that exist', async () => {
    const { asked, done } = start({ by: '2026-12-31-a', lanes: [flat] });
    await done;
    const { scripts } = JSON.parse(read('package.json'));
    const said = asked.map(({ prompt }) => prompt).join('\n') + read('docs/guides/LEAD_A_TEAM.md');
    for (const [, script] of said.matchAll(/npm run (?:-s )?([\w:]+)/g)) expect(scripts).toHaveProperty([script!]);
    for (const [file] of said.matchAll(/\b(?:tools|docs|apps)\/[\w/]+\.(?:mjs|md)\b/g))
      expect(() => read(file), file).not.toThrow();
  });
});
