# Backlog

One file per task, so that several people or agents can work at the same time. Every file can be understood **without** the rest of the project.

```bash
npm run tasks                     # everything that is open, by tier
npm run tasks -- next haiku       # the next free task for this tier, with full text
npm run tasks -- check            # validates the files
```

## Tiers: who may take it

| Tier | Meant for | Kind of work | Safety net |
|---|---|---|---|
| `local` | Small local models (7-30B), first-time contributors | One or two files, a pattern to copy, no decision | A command says right or wrong |
| `haiku` | Small hosted models | A few files, clear steps, little design | Tests exist or are part of the task |
| `sonnet` | Strong general models, normal developers | A feature inside one package | Own tests, screenshots |
| `opus` | The strongest models, senior developers | Several packages, security, architecture, game balance | Design note first, review by a second agent |
| `human` | A person | Accounts, money, law, real phones, children | - |

A higher tier may always take a cheaper task. A cheaper tier that gets stuck twice stops, writes what it learned into the file and raises the tier.

## How to work on a task

1. Set `status: taken` in the front matter. Branch `task/<id>`.
2. Read `AGENTS.md`, the task, and only the files that the task names.
3. Do it. Run the `verify` command and `npm run check`.
4. Set `status: done`. Pull request title: `<id> <title>`.

## Format

```markdown
---
id: T-000
title: Short sentence with a verb
tier: local
size: S
area: content
status: open
needs: []
files: [packages/content/src/items.ts]
verify: npm run content:check
---

## Goal
Why, in two sentences.

## Steps
1. Concrete steps with file names. For `local` tasks: an example to copy.

## Done when
- [ ] Things that can be checked.
```

`size`: S = up to an hour, M = half a day, L = one to three days for a person. New files in `files` get the suffix ` (new)`.
