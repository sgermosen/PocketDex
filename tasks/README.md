# Backlog

**The only list of what is left to do, and of who does it.** One file per task, so that several people, agents and accounts can work at the same time. Every file can be understood
**without** the rest of the project and without the conversation in which it was written.

```bash
npm run tasks                                  # everything that is open, by phase and number
npm run tasks -- next [haiku]                  # what to do now (for this tier), with full text
npm run tasks -- take T-030 --by 2026-12-29-a  # it is yours, at once on GitHub; the name is your page in docs/journal
npm run tasks -- leave T-030                   # you stop before it is finished
npm run tasks -- new "Dig the well"            # something new to do: a file with a number that nobody else has. Then write it
npm run tasks -- done T-030
npm run tasks -- stopped 2026-12-29-a          # an account has stopped: its tasks are free again
npm run tasks -- check                         # validates the files, and warns when two people change the same one
npm run save                                   # brings everything to GitHub
```

`take` and `new` write on GitHub by themselves, so that two accounts never begin the same task or use the same number. The other commands only change files. **Save at once:** what is not on GitHub is invisible for the others.

**The number of a task says nothing about its importance.** First comes what *Next* in the newest page of the [journal](../docs/journal/README.md) names, then what somebody has begun and left, then
the order of phase and number. `next` knows all of that, and leaves out tasks that share files with one that is in work.

## Tiers: who may take it

| Tier | Meant for | Kind of work | Safety net |
|---|---|---|---|
| `local` | Small local models (7-30B), first-time contributors | One or two files, a pattern to copy, no decision | A command says right or wrong |
| `haiku` | Small hosted models | A few files, clear steps, little design | Tests exist or are part of the task |
| `sonnet` | Strong general models, normal developers | A feature inside one package | Own tests, screenshots |
| `opus` | The strongest models, senior developers | Several packages, security, architecture, game balance | Somebody else plays or attacks the result, see below |
| `human` | A person | Accounts, money, law, real phones, children | - |

A higher tier may always take a cheaper task. A cheaper tier that gets stuck twice stops, writes what it learned into the file and raises the tier.

## How to work on a task

1. `take` it, and read whether you have it. Do you go on with the ones that wait for it? Take them as well, so that nobody else begins them; leave the others to others. Everybody works on the shared branch, see [AGENTS.md](../AGENTS.md#continue-where-the-last-one-stopped); contributors from outside use a branch and a pull request.
2. Read `AGENTS.md`, the task, and only the files that the task names.
3. Do it. Save every step that works. Keep *Where it stands* true while you work: you may be cut off at any moment.
4. Run the `verify` command, `npx @biomejs/biome check <your files>` and `npm run check`. Then `done` and save. Is only the unfinished task of somebody else red? Name it under *Where it stands*, and finish yours.
   GitHub runs the same steps after every push (*Types, lint, tests, content*). When that job was green for a commit with your last change, it counts: `gh api "repos/OWNER/REPO/actions/workflows/ci.yml/runs?per_page=5"`.

**The second pair of eyes.** An `opus` task is only finished when somebody who did not build it has played it (a screen) or attacked it (a route, a rule): another agent with a fresh head, or the next
account. They repair what they find, write *Looked at by 2026-12-29-a* and what they changed under *Where it stands*, and say `done`. What is too big to repair on the way becomes a new task.

**Where it stands** is the section that makes a task transferable. Four things: what works already, what is missing, why it is not finished, the very next step.
A task that is `taken` but silent for 2 hours belongs to whoever takes it next: whoever works pushes at least once an hour, so somebody was cut off. Nobody has to wait when the owner of
the project says that the other account has stopped (`take … --now`).

## Format

```markdown
---
id: T-000
title: Short sentence with a verb
phase: 1
tier: local
size: S
area: content
status: open
needs: []
files: [packages/content/src/items.ts]
verify: npm run content:check
parts: []
---

## Goal
Why, in two sentences.

## Steps
1. Concrete steps with file names. For `local` tasks: an example to copy.

## Done when
- [ ] Things that can be checked.

## Where it stands
Only while somebody works on it, or after somebody had to stop.
```

`parts` (optional): which of the planned parts this task builds, with the names from `npm run status -- --details`, for example `[screens/album, texts/album]`. The check compares them with
the code: **every missing part needs exactly one unfinished task**, and a task is not done while one of its parts is missing. So nothing gets lost between two accounts.
`phase`: when it is needed, see [MASTER_PLAN, section 7](../docs/MASTER_PLAN.md#7-phases). Tasks are done in the order of phase and number. `size`: S = up to an hour, M = half a day, L = one to three days for a person. New files in `files` get the suffix ` (new)`.
