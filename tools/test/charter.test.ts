/**
 * docs/ENGAGEMENT.md is a release gate. Its table names the tests that hold a rule, or the task that will bring one. Here
 * the table is compared with the tests: a proof that was deleted, renamed or switched off is red, and so is a task that is
 * finished while its test is missing in the table. Parts of the rules E6, E9 and E13 are proven here as well.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSync } from 'vite';
import { describe, expect, it } from 'vitest';
import vitest from '../../vitest.config.ts';
import { readTasks } from '../tasks.mjs';

/** Nobody takes a rule out by accident. */
const RULES = 14;
/** `file`: "a test", "another one in the same file", T-110 */
const PROOF = /(?:`([^`]+)`: )?"([^"]+)"|\b(T-\d+)\b/g;
const HOW = 'Write `path/of/the.test.ts`: "name of the test", or the task that will bring it';
/** `it.skip`, or `skip()` in the middle of a test. */
const SWITCHED_OFF = /^(it|test|describe)\b.*\.(skip|only|todo|fixme|fails|skipIf|runIf)\b|(^|\.)(skip|fixme)$/;
/** `{ skip: true }` behind the name of a test. */
const SWITCH = /^(skip|only|todo|fails)$/;

type Files = Record<string, string>;
type Read = (file: string) => string | undefined;
type Task = { id: string; status: string };
type Node = { type: string; start: number; end: number; [part: string]: unknown };

const root = fileURLToPath(new URL('../../', import.meta.url));
const read: Read = (file) => (existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : undefined);

/** Everything in a program as the parser sees it: no comments, and a text stays a text. */
function* nodesOf(part: unknown): Generator<Node> {
  if (!part || typeof part !== 'object') return;
  if ('type' in part) yield part as Node;
  for (const inner of Object.values(part)) yield* nodesOf(inner);
}
const nodesIn = (file: string, source: string): Node[] => [...nodesOf(parseSync(file, source).program)];

/** "it", "it.each" or "describe.skip": what is called, without what it is called with. */
function called(node: Node): string {
  if (node.type === 'CallExpression') return called(node.callee as Node);
  if (node.type === 'MemberExpression') return `${called(node.object as Node)}.${called(node.property as Node)}`;
  return String(node.name);
}

/** The rows that `each` goes through: written into it, kept under a name before it, or handed to a helper around it. */
function rowsIn(nodes: Node[]): Node[] {
  const calls = nodes.filter((node) => node.type === 'CallExpression');
  const tables = calls
    .filter((call) => (call.callee as Node).type === 'MemberExpression' && called(call).endsWith('.each'))
    .flatMap((each) => {
      const before = nodes.filter((node) => node.type === 'VariableDeclarator' && node.start < each.start);
      const last = (fits: (named: Node) => boolean) => before.findLast(fits);
      const helper = last((named) => named.end >= each.end)?.id as Node | undefined;
      return [
        each.arguments,
        [...nodesOf(each.arguments)].map(({ name }) => last((named) => (named.id as Node).name === name)?.init),
        calls.filter((call) => helper && (call.callee as Node).name === helper.name).map((call) => call.arguments),
      ];
    });
  return [...nodesOf(tables)].filter((node) => node.type === 'ArrayExpression');
}

/** Everything with a name: tests, groups of tests, and the rows of a table with examples. */
function testsIn(file: string, source: string): { names: unknown[]; off?: string } {
  const nodes = nodesIn(file, source);
  const calls = nodes.filter((node) => node.type === 'CallExpression');
  const tests = calls.filter((call) => /^(it|test|describe)\b/.test(called(call)));
  const switches = tests
    .flatMap((test) => test.arguments as Node[])
    .flatMap((part) => (part.type === 'ObjectExpression' ? (part.properties as Node[]) : []))
    .map((property) => String((property.key as Node | undefined)?.name));
  return {
    names: [...tests.map((test) => test.arguments), ...rowsIn(nodes).map((row) => row.elements)].map(
      (list) => (list as Array<Node | null | undefined>)[0]?.value,
    ),
    off: calls.map(called).find((name) => SWITCHED_OFF.test(name)) ?? switches.find((name) => SWITCH.test(name)),
  };
}

/** A test in another place than vitest.config.ts and e2e/playwright.config.ts name is run by nobody. */
const FOLDERS = (vitest.test!.projects as Array<{ test: { include: string[] } }>)
  .flatMap((project) => project.test.include)
  .map((files) => files.replace('**/*.test.ts', ''));
const isRun = (file: string): boolean =>
  file.endsWith('.test.ts') ? FOLDERS.some((folder) => file.startsWith(folder)) : /^e2e\/.+\.spec\.ts$/.test(file);

function faultsOfProof(proof: string, read: Read, tasks: readonly Task[]): string[] {
  const words = proof.replace(PROOF, '').replace(/^[,\s]+|[,\s]+$/g, '');
  if (!proof || words) return [`${proof ? `"${words}" is no proof` : 'nothing proves it'}. ${HOW}`];
  let file = '';
  return [...proof.matchAll(PROOF)].flatMap(([, path, name, id]) => {
    if (id) {
      const task = tasks.find((one) => one.id === id);
      if (!task) return [`there is no task ${id}`];
      return task.status === 'done' ? [`${id} is done, so its test belongs here. ${HOW}`] : [];
    }
    file = path ?? file;
    if (!file) return [`in which file is "${name}"? ${HOW}`];
    if (!isRun(file)) return [`nobody runs ${file}. Tests are in the folder "test" of a package or in e2e`];
    const source = read(file);
    if (source === undefined) return [`there is no ${file}`];
    const { names, off } = testsIn(file, source);
    if (off) return [`${file} switches a test off with ${off}. All of them have to run`];
    return names.includes(name) ? [] : [`${file} has no test "${name}"`];
  });
}

/** What is wrong with the last column of the charter, in words that say what to do. */
function faultsOf(charter: string, read: Read, tasks: readonly Task[]): string[] {
  const rows = [...charter.matchAll(/^\| (E\d+) \|.*\|(.*)\|$/gm)].map(([, rule, proof]) => [rule!, proof!.trim()]);
  const rules = Array.from({ length: Math.max(RULES, rows.length) }, (_, i) => `E${i + 1}`);
  return rules.flatMap((rule) => {
    const row = rows.find(([name]) => name === rule);
    const faults = row ? faultsOfProof(row[1]!, read, tasks) : ['the rule is gone'];
    return faults.map((fault) => `${rule}: ${fault}`);
  });
}

describe('every rule of the charter', () => {
  it('has tests that are there and run, or an open task', () => {
    expect(faultsOf(read('docs/ENGAGEMENT.md')!, read, readTasks() as unknown as Task[])).toEqual([]);
  });
});

describe('the gate', () => {
  const WALK = 'packages/core/test/walk.test.ts';
  const HOME = 'e2e/home.spec.ts';
  const proof = (file: string, ...names: string[]): string => `\`${file}\`: "${names.join('", "')}"`;
  const good = proof(WALK, 'ends at the campfire');
  const files: Files = {
    [WALK]: `
      import { describe, it } from 'vitest';
      // it('never ends', () => {});
      const SHELVES = [['nothing is sold', 1], ['nothing is lost', 2]];
      const snacks = [['nothing is eaten', 1]];
      const check = (rows) => void it.each(rows)('%s', () => {});
      describe('a walk', () => {
        it('ends at the campfire', () => expect('it.skip is a word here').toBeTruthy());
        it.each<[string, number]>([['a short one', 1], ['a long one', 2]])('is counted: %s', () => {});
        it.each(SHELVES)('%s', () => {});
        check([['nobody runs', 1]]);
      });
      describe('a picnic', () => {
        const snacks = [['nothing is left over', 1]];
        it.each(snacks)('%s', () => {});
      });`,
    [HOME]: `test('home is the biggest button', async ({ game }) => { await game.tap('Home'); });`,
  };
  const tasks = [
    { id: 'T-101', status: 'taken' },
    { id: 'T-102', status: 'done' },
  ];
  const table = (last: string, count = RULES): string =>
    `| # | Rule | Proven by |\n|---|---|---|\n${Array.from(
      { length: count },
      (_, i) => `| E${i + 1} | Be kind | ${i + 1 === count ? last : good} |`,
    ).join('\n')}\n`;
  const faults = (charter: string, more: Files = {}): string[] =>
    faultsOf(charter, (file) => ({ ...files, ...more })[file], tasks);

  it.each([
    ['a test', good],
    ['several of one file', proof(WALK, 'ends at the campfire', 'a walk')],
    ['tests of several files', `${good}, ${proof(HOME, 'home is the biggest button')}`],
    ['examples, one by one or all together', proof(WALK, 'a long one', 'nothing is sold', 'is counted: %s')],
    ['examples that a helper goes through', proof(WALK, 'nobody runs')],
    ['an open task', 'T-101'],
    ['a test for one half and a task for the other', `${good}, T-101`],
  ])('is content with %s', (_, last) => expect(faults(table(last))).toEqual([]));

  it.each([
    ['mere words', 'Engine tests', '"Engine tests" is no proof'],
    ['words beside a test', `${good}, a look at the pictures`, '"a look at the pictures" is no proof'],
    ['an empty place', '', 'nothing proves it'],
    ['a test without its file', '"ends at the campfire"', 'in which file is "ends at the campfire"?'],
    ['a file that is gone', proof('tools/test/talk.test.ts', 'ends'), 'there is no tools/test/talk.test.ts'],
    ['a test with another name', proof(WALK, 'ends at the fire'), `${WALK} has no test "ends at the fire"`],
    ['a test in a comment', proof(WALK, 'never ends'), `${WALK} has no test "never ends"`],
    ['examples that nobody tries', proof(WALK, 'nothing is eaten'), `${WALK} has no test "nothing is eaten"`],
    ['a task that nobody knows', 'T-999', 'there is no task T-999'],
    ['a finished task', `${good}, T-102`, 'T-102 is done, so its test belongs here'],
  ])('refuses %s', (_, last, fault) => {
    expect(faults(table(last))).toEqual([expect.stringContaining(`E14: ${fault}`)]);
  });

  it.each([
    'packages/core/src/walk.test.ts',
    'packages/core/test/support/walk.ts',
    'packages/attic/test/walk.test.ts',
    'e2e/walk.test.ts',
  ])('refuses a test in %s, where nobody runs it', (file) => {
    const elsewhere = { [file]: files[WALK]! };
    expect(faults(table(proof(file, 'a walk')), elsewhere)).toEqual([
      expect.stringContaining(`E14: nobody runs ${file}`),
    ]);
  });

  it.each([
    ['it.skip', `it.skip('takes nothing', () => {});`],
    ['describe.skip', `describe.skip('a race', () => { it('has no winner', () => {}); });`],
    ['it.skip.each', `it.skip.each([['the first', 1]])('%s waits', () => {});`],
    ['it.only', `it.only('takes nothing', () => {});`],
    ['it.todo', `it.todo('is quiet');`],
    ['test.fixme', `test('the lamp goes out', async () => { test.fixme(true, 'too slow'); });`],
    ['skip', `it('takes nothing', { skip: true }, () => {});`],
    ['todo', `describe('a race', { timeout: 9_000, todo: true }, () => {});`],
    ['context.skip', `it('takes nothing', (context) => { context.skip(); });`],
    ['skip', `it('takes nothing', ({ skip }) => skip('too slow'));`],
  ])('refuses a file with %s: a proof has to run', (off, test) => {
    const more = { [HOME]: `${files[HOME]}\n${test}` };
    expect(faults(table(proof(HOME, 'home is the biggest button')), more)).toEqual([
      `E14: ${HOME} switches a test off with ${off}. All of them have to run`,
    ]);
  });

  it('notices a rule that is gone, at the end and in the middle, and asks new ones for a proof as well', () => {
    expect(faults(table(good, RULES - 1))).toEqual(['E14: the rule is gone']);
    expect(faults(table(good).replace('| E7 |', '| E15 |'))).toEqual(['E7: the rule is gone']);
    expect(faults(table('Soon', RULES + 1))).toEqual([expect.stringContaining('E15: "Soon" is no proof')]);
  });
});

/** `npm run check` holds the charter on every push. What goes to the stores must not leave without the same tests. */
describe('a release', () => {
  const WORKFLOW = '.github/workflows/release.yml';
  /** A rehearsal may play the charter as well. Then the line goes on with "||", and never with "&&". */
  const SENDING = /^inputs\.mode == 'send'(?: \|\| .+)?$/;

  /** Every job of a workflow by its name, with the lines that belong to it. */
  const jobsIn = (workflow: string): Files =>
    Object.fromEntries(
      [...workflow.split(/^jobs:\n/m)[1]!.matchAll(/^ {2}(\w+):\n((?:(?: {4}.*)?\n)*)/gm)].map(([, name, lines]) => [
        name!,
        lines!,
      ]),
    );
  const needsOf = (job: string): string[] => /^ {4}needs: \[(.+)\]$/m.exec(job)?.[1]?.split(', ') ?? [];
  /** What a job runs when something is really sent. Several machines can share the work, each with a "part" of its own. */
  const commandsOf = (job: string): string[] => {
    if (job.includes('continue-on-error')) return [];
    const parts = /matrix: \{ part: \[(.+?)\]/.exec(job)?.[1]?.split(', ') ?? [''];
    return [...job.matchAll(/^ {6}- run: (.+)\n(?: {8}if: (.+)\n)?/gm)]
      .filter(([, , when]) => !when || SENDING.test(when))
      .flatMap(([, command]) => parts.map((part) => command!.replace(/\$\{\{ matrix\.part \}\}/, part)));
  };

  function faultsOfRelease(workflow: string, charter: string): string[] {
    const jobs = jobsIn(workflow);
    const senders = Object.keys(jobs).filter((name) => jobs[name]!.includes('- name: Send to '));
    const inBrowsers = new Set([...charter.matchAll(/`e2e\/([\w-]+)\.spec\.ts`/g)].map(([, name]) => name!));
    return senders.flatMap((sender) => {
      const before = needsOf(jobs[sender]!).flatMap((name) => commandsOf(jobs[name] ?? ''));
      const played = before.flatMap((command) => /^npm run e2e -- (.+)$/.exec(command)?.[1]?.split(' ') ?? []);
      return [
        ...(before.includes('npm test') ? [] : ['npm test']),
        ...[...inBrowsers].filter((name) => !played.includes(name)).map((name) => `npm run e2e -- ${name}`),
      ].map((command) => `${sender} is sent without "${command}"`);
    });
  }

  const release = read(WORKFLOW)!;
  const charter = read('docs/ENGAGEMENT.md')!;

  it('waits for every test that the charter names', () => {
    expect(Object.keys(jobsIn(release))).toEqual(expect.arrayContaining(['texts', 'charter', 'android', 'ios']));
    expect(faultsOfRelease(release, charter)).toEqual([]);
  });

  it('notices a release that asks for less, and a new row that nobody plays', () => {
    const [android, ios] = ['android', 'ios'].map((name) => `${name} is sent without "npm test"`);
    const [whole] = /^ {6}- run: npm test\n(?: {8}if: .+\n)?/m.exec(release)!;
    expect(faultsOfRelease(release.replace(whole, ''), charter)).toEqual([android, ios]);
    for (const when of ['false', "inputs.mode == 'send' && inputs.track == 'beta'", "inputs.mode == 'rehearse'"])
      expect(faultsOfRelease(release.replace(whole, `      - run: npm test\n        if: ${when}\n`), charter)).toEqual([
        android,
        ios,
      ]);
    // the build for iPhones stands behind the one for Android
    const [first, second] = release.split('\n  ios:\n') as [string, string];
    const hasty = `${first}\n  ios:\n${second.replace('needs: [assets, texts, charter]', 'needs: [assets]')}`;
    expect(faultsOfRelease(hasty, 'Nothing for a browser')).toEqual([ios]);
    // a machine less, and one that may be red
    const without = (one: string): string[] =>
      ['android', 'ios'].map((name) => `${name} is sent without "npm run e2e -- ${one}"`);
    expect(faultsOfRelease(release.replace('part: [encounter, globe', 'part: [globe'), charter)).toEqual(
      expect.arrayContaining(without('encounter')),
    );
    expect(
      faultsOfRelease(
        release.replace('    strategy: { fail', '    continue-on-error: true\n    strategy: { fail'),
        charter,
      ),
    ).toEqual(expect.arrayContaining(without('globe')));
    expect(faultsOfRelease(release, `${charter}\n| E15 | Be kind | \`e2e/nap.spec.ts\`: "sleeps" |`)).toEqual([
      'android is sent without "npm run e2e -- nap"',
      'ios is sent without "npm run e2e -- nap"',
    ]);
  });
});

const APP = 'apps/mobile/src';
const filesIn = (folder: string): Files =>
  Object.fromEntries(
    readdirSync(join(root, folder), { recursive: true, encoding: 'utf8' })
      .filter((name) => /\.tsx?$/.test(name))
      .map((name) => [`${folder}/${name}`, read(`${folder}/${name}`)!]),
  );
/** The files whose program says this word. A comment or a longer text does not count. */
const saying = (files: Files, word: string): string[] =>
  Object.keys(files).filter(
    (file) =>
      files[file]!.includes(word) &&
      nodesIn(file, files[file]!).some((node) => node.name === word || node.value === word),
  );

/**
 * One file of the app at most plans notes on a phone: the reminder that a grown-up asks for (T-027). Then one test can prove
 * who hears from us, and how often. That no phone gets an address for messages from outside is proven in
 * apps/mobile/test/check-privacy.test.ts.
 */
describe('E6: nothing calls the child back', () => {
  const SERVICE = `${APP}/services/phone/notifications.ts`;
  const LIBRARY = 'expo-notifications';
  /** Where the service is made and described. Everybody else who speaks about it wants to ring. */
  const WORKSHOP = [
    SERVICE,
    `${APP}/contracts/services.ts`,
    `${APP}/services/create.ts`,
    `${APP}/services/create.native.ts`,
    `${APP}/services/harness/browser.ts`,
  ];

  function faultsOfApp(app: Files): string[] {
    const planners = saying(app, 'notifications').filter((file) => !WORKSHOP.includes(file));
    return [
      ...saying(app, LIBRARY)
        .filter((file) => file !== SERVICE)
        .map((file) => `${file} uses ${LIBRARY}. Only ${SERVICE} may`),
      ...planners
        .filter((file) => !file.startsWith(`${APP}/state/`))
        .map((file) => `${file} plans notes. Only one file in ${APP}/state may`),
      ...(planners.length > 1 ? [`${planners.join(' and ')} plan notes. One file has to be enough`] : []),
    ];
  }

  const faultsOfServer = (libraries: string[], server: Files): string[] => [
    ...libraries.filter((name) => /push|firebase|onesignal|expo-server|\bapn/i.test(name)),
    ...Object.keys(server).filter((file) =>
      /exp\.host|fcm\.googleapis|push\.apple\.com|push\.services\.mozilla/.test(server[file]!),
    ),
  ];

  it('one file of the app at most plans notes', () => {
    const app = filesIn(APP);
    expect(saying(app, LIBRARY)).toEqual([SERVICE]);
    expect(faultsOfApp(app)).toEqual([]);
  });

  it('the server has no way to ring a phone', () => {
    const { dependencies } = JSON.parse(read('apps/server/package.json')!) as { dependencies: Files };
    const server = filesIn('apps/server/src');
    expect(Object.keys(server).length).toBeGreaterThan(50);
    expect(faultsOfServer(Object.keys(dependencies), server)).toEqual([]);
  });

  it('notices a pot or a gift that wants to ring', () => {
    const quiet = {
      [SERVICE]: `import { scheduleNotificationAsync } from '${LIBRARY}';`,
      [`${APP}/services/create.ts`]: 'export const services = { notifications };',
      [`${APP}/ui/Row.tsx`]: `// no notifications here\nexport const title = t('parents.notifications');`,
      [`${APP}/state/reminder.ts`]: 'export const plan = () => services.notifications.schedule(note);',
    };
    const faults = (file: string, source: string) => faultsOfApp({ ...quiet, [`${APP}/${file}`]: source });
    const { [`${APP}/state/reminder.ts`]: _, ...without } = quiet;
    expect(faultsOfApp(quiet)).toEqual([]);
    for (const file of [`${APP}/features/garden/Pot.tsx`, `${APP}/services/bell.ts`])
      expect(
        faultsOfApp({ ...without, [file]: 'export const ring = () => services.notifications.schedule(ready);' }),
      ).toEqual([`${file} plans notes. Only one file in ${APP}/state may`]);
    expect(faults('state/gifts.ts', 'const { notifications: bell } = services;')).toEqual([
      `${APP}/state/reminder.ts and ${APP}/state/gifts.ts plan notes. One file has to be enough`,
    ]);
    expect(faults('services/bell.ts', `const bell = await import('${LIBRARY}');`)).toEqual([
      `${APP}/services/bell.ts uses ${LIBRARY}. Only ${SERVICE} may`,
    ]);
  });

  it('notices a server that learns to ring', () => {
    const quiet = { 'store/google.ts': '// https://cloud.google.com/pubsub/docs/authenticate-push-subscriptions' };
    expect(faultsOfServer(['@apple/app-store-server-library', 'fastify'], quiet)).toEqual([]);
    const loud = ['firebase-admin', 'expo-server-sdk', 'web-push', '@parse/node-apn'];
    expect(faultsOfServer(loud, { 'gifts.ts': `fetch('https://exp.host/--/api/v2/push/send')` })).toHaveLength(5);
  });
});

describe('E9 and E10: the game never points at the family store', () => {
  const elsewhere = (word: string): string[] =>
    saying(filesIn(APP), word).filter((file) => !/\/(debug|contracts|generated|features\/store)\//.test(file));

  it('one door leads there, in the room of the grown-ups', () => {
    expect(elsewhere('familyStore')).toEqual([`${APP}/features/parents/doors.ts`]);
  });

  it('nobody else asks for a price or pays', () => {
    // state/ delivers what was paid earlier, and says about how much a limit is. No screen can do either
    expect(elsewhere('payments').filter((file) => /\/(features|ui|nav|stage)\//.test(file))).toEqual([]);
  });
});

describe('E13: stand still to play', () => {
  /** `cmd.type === 'purify.start'` or `case 'purify.start':` looks at a command that somebody else has given. Everything else gives one. */
  const looksAt = (node: Node): unknown[] =>
    node.type === 'BinaryExpression' && /^[!=]==?$/.test(String(node.operator))
      ? [node.left, node.right]
      : node.type === 'SwitchCase'
        ? [node.test]
        : [];
  const giving = (files: Files, word: string): string[] =>
    saying(files, word).filter((file) => {
      const nodes = nodesIn(file, files[file]!);
      const seen = new Set(nodes.flatMap(looksAt));
      return nodes.some((node) => (node.name === word || node.value === word) && !seen.has(node));
    });

  it('whoever only looks at the command opens nothing', () => {
    const files = {
      'asks.ts': `const met = (cmd) => cmd.type === 'purify.start' || cmd.type !== 'purify.start';`,
      'sorts.ts': `switch (cmd.type) { case 'purify.start': return 1; }`,
      'opens.ts': `run({ type: 'purify.start', from, mode: 'steps' });`,
      'hides.ts': `const type = 'purify.start'; if (cmd.type === 'purify.start') run({ type, from });`,
    };
    expect(giving(files, 'purify.start')).toEqual(['opens.ts', 'hides.ts']);
  });

  /** It asks first whether the phone is calm, for a button as for a touch in the picture. A second way in would have to ask, too. */
  it('one place in the app opens an encounter', () => {
    const openers = giving(filesIn(APP), 'purify.start');
    // no family gets a build with the controls for tests
    expect(openers.filter((file) => !file.startsWith(`${APP}/debug/`))).toEqual([
      `${APP}/features/globe/GlobeScreen.tsx`,
    ]);
  });
});
