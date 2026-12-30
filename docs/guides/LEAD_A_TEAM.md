# Lead a team of agents

For a session that can start many agents at once (in Claude Code: the tool *Workflow*). Most screens, the server and 64 creatures were built this way: one session leads, twenty agents build in the same folder. If you work alone, `AGENTS.md` is enough.

## Before the first agent starts

1. Do your [first ten minutes](../../AGENTS.md#your-first-ten-minutes).
2. **One process saves for everybody**, because agents never touch git. Run it in the background, and look into what it says now and then:

   ```bash
   mkdir -p .notes && npm run save -- --every 3 --notes .notes
   ```

   Agents write one line into `.notes/<task>.md` whenever something works. It becomes the message of the next commit. `.notes` is a real folder in this project, never a link to another place (*While they work* says why).
3. **Choose lanes.** Tasks that build on each other, or change the same files, go into one lane and are done one after the other. Two lanes never share a file, except the lists of everybody. `npm run tasks` says what waits and what shares files.
4. **Take every task of a lane, and read each answer, before the lane starts.** Two accounts once took the same task in the same minute, and two builders wrote the same screen.

## Start

[`.claude/workflows/lanes.js`](../../.claude/workflows/lanes.js) knows how to work together, how to share the machine and how good is good enough. You only say who does what:

```js
Workflow({
  scriptPath: '/path/to/this/repository/.claude/workflows/lanes.js',
  args: {
    by: '2026-12-31-a',
    lanes: [
      { name: 'flat', port: 36000, steps: [{ task: 'T-037' }, { task: 'T-039', more: 'T-037 has just been finished: read its "Where it stands".' }] },
      { name: 'news', port: 36100, steps: [{ task: 'T-163' }] },
    ],
  },
})
```

| Field | What it says |
|---|---|
| `scriptPath` | the whole path. A session that began before the file was there does not know it by its name |
| `by` | your page in the journal |
| `port` | the browser tests of this lane use it, so every lane needs its own |
| `more` | only what stands neither in the task nor in the code: what has just changed, who works next door |

Every task is built by one agent and then played, attacked and repaired by another one, who says `done`. Do not save on the second one: a builder is kind to its own work, and fresh eyes found something real in almost every task.
Is a task too large for one agent? Write into the task who does which part, so that it can go on without you.

## While they work

- **Ask every half hour who stands still: `node tools/silent.mjs`.** You are told who has finished, never who waits. An agent that writes outside of the project folder, or through a link that leads outside, waits for a yes that nobody sees; on 30 December three lanes stood like that, one of them for nine hours.
  The answer names the command that never came back. Stop that workflow, move what the agent knew into *Where it stands* of its task, start the lane again.
- **Look at the pictures** in `.shots/` as an art director, a dozen side by side. You cannot speak to an agent that works: write what you see into its task as `## Seen from outside`. The fresh eyes read it.
- **Read the last complete run on GitHub**, not the newest. What is red belongs to a task: write it there. The first suspect is an import that stops all tests at once.
- **When a lane ends,** its answer is for you: every `missing` and every `faultsElsewhere` is repaired, or becomes a task. Decisions belong into your page of the journal. Then bring *Next* there up to date and start the next lane.
- **When a save fails** because two people changed the same lines, put both together by hand at once. Until then nothing of anybody is safe.

## The computer is the limit, not the agents

With 4 processors, twenty agents wait most of the time. `node tools/turn.mjs <command>` lets heavy commands stand in a queue, and `npm run look -- album` plays browser tests on a machine of GitHub instead. One browser run per lane, no `npm run check` before the end.

## When your account ends

Nothing special happens, and that is the point: the work was saved minutes ago, and every task says where it stands. The next session frees your tasks with `node tools/tasks.mjs stopped <your page>` and starts its own lanes on them. A workflow cannot be continued by another session, a task can.
