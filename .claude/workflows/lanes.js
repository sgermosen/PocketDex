export const meta = {
  name: 'lanes',
  description: 'Lanes of tasks from tasks/: each task is built by one agent, then played, attacked and repaired by somebody who did not build it',
  whenToUse: 'One session leads, many agents build. docs/guides/LEAD_A_TEAM.md says how to choose the lanes. args: { by: "2026-12-31-a", lanes: [{ name: "flat", port: 36000, numbers: "T-270 to T-272", steps: [{ task: "T-037", more: "what only the leader knows" }] }] }',
  phases: [
    { title: 'Build', detail: 'one task after the other in each lane' },
    { title: 'Fresh eyes', detail: 'somebody who did not build it plays, attacks and repairs it' },
  ],
}

const { by, lanes = [] } = args ?? {}
if (!/^\d{4}-\d\d-\d\d-[a-z]$/.test(by ?? '')) throw new Error('args.by is your page in docs/journal, for example 2026-12-31-a')
if (!lanes.length) throw new Error('args.lanes is empty: docs/guides/LEAD_A_TEAM.md')
for (const { name, port, numbers, steps } of lanes)
  if (!name || !port || !numbers || !steps?.length || !steps.every(({ task }) => /^T-\d{3}$/.test(task))) throw new Error(`A lane needs name, port, numbers and steps with a task: ${name}`)

const COMMON = `You work on Mirabrilla, a walking game for families with small children. AGENTS.md is already in your context and holds for you. Others work AT THE SAME TIME in this same folder and on this same branch, each on other tasks; a second account of the owner may work on another machine, and its commits arrive here every few
minutes. The owner has asked for the complete game, made with great care: quality and safety count more than speed.

READ FIRST: your task file in tasks/, everything that it names under "Read first", then docs/ARCHITECTURE.md and, depending on your part, docs/guides/ADD_A_SCREEN.md or apps/server/README.md and docs/SECURITY.md. Trust the facts of the task, but the code is right when it says something else, and some things were built since.
A section "Seen from outside" in it holds remarks of the one who leads or of a reviewer: repair them.

WORKING TOGETHER
- Change only files that your task names. Shared lists and documents get small in-place edits: read the lines, replace them at once, never rewrite or reformat a whole file. Did somebody else just change it? Keep their change. Files of a task that somebody else has taken are theirs: what you want from them goes as one paragraph
  "**Seen from outside** (${by})" into their task file.
- NEVER run a git command that changes something (no add, commit, stash, checkout, switch, restore, reset, clean, worktree, push), and no "npm run save". One process saves and pushes everything that type-checks every few minutes. So never leave type errors for longer than that: a small stub is better than a broken import. Reading with
  git log, diff and status is fine. Nothing is ever deployed, published, tagged or sent to anybody from here.
- Whenever something works, append ONE line to .notes/<task>.md, for example "- T-101: a server without models raises an alarm". It becomes the message of the next commit.
- You can be cut off at any moment, in the middle of a sentence. So "## Where it stands" of your task file is always true: what works, what is missing, the very next step, and every decision with its reason IN THE MOMENT you make it. The task is taken already, by ${by}. Tick the boxes under "Done when" as they become true. Leave it "taken"
  when you finish: the fresh eyes say "done".
- A fault in code that is not yours: repair it when it is small and nobody works on that file; otherwise write it into your answer with file and line.

THE MACHINE belongs to all of you: think first, then run once.
- Heavy commands wait for their turn: node tools/turn.mjs <command> (give your shell tool ten minutes). Never more than one of your own at a time, never "npm run check" or a whole test suite before the very end.
- Unit tests: npx vitest run --project <mobile|server|core|tools|content> <pattern> --maxWorkers=2. Types: npm run typecheck -- mobile. Lint of your own files: npx biome check --write <your files>.
- Browser tests: E2E_PORT=<your port> node tools/turn.mjs npm run e2e -- <file> -g "<words in the title>". Scratch tests are named e2e/zz-<task>-*.spec.ts: they are never saved, and you delete them before you finish.
- QUICKER when many wait: npm run look -- <file> -g "<words in the titles>", in the background. It plays them on a machine of GitHub within 3 to 15 minutes, says what they said and brings all pictures back. It plays what was saved, so a file with type errors is not in it. Scratch tests travel when they are named e2e/try-*.spec.ts.
- Pictures are in .shots/<file>/. Write the test for ALL states of a screen, take all pictures in one run, look at every one of them, repair everything in one go, then run again. Read, write and reason while you wait.
- No real store, mail or map service is ever called.

THE BAR
- Children use this. Whatever is decided about safety, money, items, friends or trades is decided by the pure rules in packages/core or on the server, exactly once. Never a position, a street, the name of a real person, an address, a token or a password in a log, an error, a metric or an event. New personal data gets: encryption or a hash,
  a time when it is deleted, a line in docs/legal/DATA_MAP.md, the export and the deletion of the account.
- Nobody is ever hurried, blamed, tempted or lost: docs/ENGAGEMENT.md is a release gate. A child who cannot read finishes every flow; a tired grandmother with weak eyes, too.
- Beautiful: look at EVERY picture that you take, in both languages, on small, phone and tablet, and be hard on it. Is it clear in one second what to do? Is something cut, crowded, empty, off centre, too small, grey on grey? Is there life in it (movement, sound, touch)? A screen that merely works is not finished.
- Texts: short, warm, natural in both languages, Spanish as in Latin America with "tú". docs/STORY_BIBLE.md section 3 has the words of the game.
- What an operator has to do at three in the morning stands in the document that they open first, in the words that they would search for.
- Code: small files, plain names, comments only for a reason that the code cannot show, no leftovers, no "TODO". Numbers only in balance.ts. Every behaviour that can be wrong has a test, first of all the ones that say no.

YOUR ANSWER is data for the one who leads, not a letter: what works, what is missing and why, decisions, faults that you found elsewhere, and the checks that you ran with their real result. Never claim something that you did not see.
`

const pairs = (...keys) => ({ type: 'array', items: { type: 'object', properties: Object.fromEntries(keys.map((key) => [key, { type: 'string' }])), required: keys } })
const list = { type: 'array', items: { type: 'string' } }
const properties = { works: list, missing: pairs('what', 'why'), decisions: pairs('what', 'why'), faultsElsewhere: pairs('where', 'what'), checks: list, bestPictures: list }
const ANSWER = { type: 'object', properties, required: Object.keys(properties) }

const build = (lane, { task, more = '' }) => `${COMMON}
YOUR TASK: ${task} (lane "${lane.name}", port ${lane.port}). ${more}
Something too big for this task becomes a task file of its own: "node tools/tasks.mjs check" knows the format, and your free numbers are ${lane.numbers}.
"bestPictures" are the paths of up to six pictures that show the result best, empty when there is nothing to see.`

const look = (lane, { task }, built) => `${COMMON}
YOU ARE THE FRESH EYES for ${task} (lane "${lane.name}", port ${lane.port}). Somebody else has built it and is gone; you did not see how. Their own report, which may be too kind to itself:
${JSON.stringify(built ?? 'They were cut off. "Where it stands" in the task file is all that there is: finish it first.')}

1. Read the task file, then every line that this task has written or changed (its "files", git log -p -- <file>, git diff).
2. Use it for real, with scratch tests of your own, and try to break it. A screen: as a child of five who cannot read, with a grandmother; as somebody of ten who touches everything twice and at the wrong moment; with big buttons, left hand, calm motion, big letters, reading aloud; in both languages; on 320 x 568; when the app is closed at the
   worst moment; when permission, network, 3D or content is missing; when the clock passes midnight or the quiet hours. A route, a rule, a tool: missing, empty, huge, old and forged input; two at the same moment; the process dies in the middle; the disk is full; the clock jumps; the other side is slow, silent or lies; somebody follows the
   document word by word at night and has never seen the project.
3. Look at every picture of every state yourself, as an art director who would be ashamed to show it in a shop window when it is not good.
4. Check each line of "Easy to get wrong" and each box of "Done when" for real, and that the documents say what the code does.
5. REPAIR what you find, in the same style, with a test for every behaviour that was wrong. Real faults and ugly places only, no matters of taste, nothing beyond the task. What is too big becomes a task file; your free numbers are ${lane.numbers}.
6. Run the verify command of the task. When every box is true: node tools/tasks.mjs done ${task}, and "Where it stands" says in a few lines what is there, what was decided and why. When a box is not true, leave the task taken and say exactly what is missing. A box that only a person or a machine outside can make true: say so in the box, and
   name the task that takes it over.
"works" = what you have seen working yourself, "decisions" = what you changed and why.`

log(lanes.map(({ name, steps }) => `${name}: ${steps.map(({ task }) => task).join(', ')}`).join(' · '))
return parallel(
  lanes.map((lane) => async () => {
    const tasks = []
    for (const step of lane.steps) {
      const built = await agent(build(lane, step), { label: step.task, phase: 'Build', schema: ANSWER })
      const played = await agent(look(lane, step, built), { label: `eyes:${step.task}`, phase: 'Fresh eyes', schema: ANSWER })
      tasks.push({ task: step.task, built, played })
      log(`${step.task} is built and was looked at`)
    }
    return { lane: lane.name, tasks }
  }),
)
