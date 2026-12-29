# Working in this repository

For people and AI agents. Read this first; it takes three minutes.

## Continue where the last one stopped

Several accounts and agents work on this project, one after the other and at the same time. Nobody sees the conversation of anybody else, and each of them can be cut off in the
middle of a sentence. **What is not pushed to the shared branch does not exist.**

**There is one branch for everybody: `claude/hopeful-lamport-b1xenn`.** The owner decided this on 29 December 2026 for every agent and every account, and allows all of them to push
to it. If your session was started on another branch, change over and leave the other one alone:

```bash
git fetch origin claude/hopeful-lamport-b1xenn && git switch claude/hopeful-lamport-b1xenn
node tools/status.mjs   # what is there, who works on what, what comes next; works before `npm ci`
```

| When | What you do |
|---|---|
| **You start** | `npm run status`, then the newest page of [`docs/journal/`](docs/journal/README.md). Open your own page there |
| **You choose** | `npm run tasks -- next`, then `npm run tasks -- take T-030 --by <your page>`. Commit and push **at once**. If the push is refused, somebody was quicker: pull and look again |
| **You work** | Push whenever something works, at the latest after an hour. Write a decision and its reason into your page **in the moment you make it**, never "at the end" |
| **You go on to something else** | Task finished: `-- done`. Not finished: fill in *Where it stands* (what works, what is missing, why, the next step), then `-- leave` |
| **You find something new to do** | A new file in `tasks/`. Knowledge that lives only in your head or your conversation is lost |
| **A task is taken, but silent for 2 hours** | Its owner was cut off (whoever works pushes every hour). `take` it over; *Where it stands* and `git log -- <its files>` tell you how far it is. If the owner of the project tells you that the other account has stopped, do not wait: `take T-030 --by <your page> --now` |

**Sharing one branch:** `git pull --no-rebase` before you push; never force-push, never rewrite history. Only push what `npm run typecheck` accepts, because others build on it.
What is not ready yet stays unreachable (a screen that is not in `features/index.ts`), not unpushed. Nobody changes files of a task that somebody else has taken.

## What this is

**Mirabrilla**: a native family walking game with augmented reality. Children and grown-ups walk around their own neighbourhood
(a magic globe, at most 2 km), find little creatures called **Brumigos**, notice how they feel, clear the Mist and make friends.

| You want to know | Read |
|---|---|
| What is there and what is missing | `npm run status -- --details` |
| Why something is the way it is | `docs/journal/`, then `docs/adr/` |
| The whole plan | `docs/MASTER_PLAN.md` |
| The rules of the game | `docs/GAME_DESIGN.md` |
| Story, words, how to write a creature | `docs/STORY_BIBLE.md` |
| How the code fits together | `docs/ARCHITECTURE.md` |
| Security, purchases, privacy | `docs/SECURITY.md` |

## Commands

```bash
npm ci               # install
npm run status       # where we are
npm run tasks        # what is left
npm run assets       # build 3D models and sounds (cached)
npm run dev          # server + admin + app harness, everything local, no accounts needed
npm run check        # types, lint, unit tests, content, backlog: must be green before every commit
npm run e2e          # the real app in headless Chromium against a real server
npm run simulate     # balance targets
```

## House rules

1. **English** in code, comments, docs, commits. Texts for players live in `packages/i18n`, never in components.
2. **Rules only in `packages/core`.** The app and the server never decide game results themselves. Numbers only in `balance.ts`.
3. **A new creature, globe, item, quest or festival is data**, not code. See `docs/guides/`.
4. **Never send a position.** Commands, API bodies, logs and analytics must not contain coordinates, street names or anything derived from them.
5. **No new dependency** in `apps/mobile` without checking what it sends home. No ads, analytics or tracking, ever.
6. **No secrets in git.** Use `.env` (see `.env.example`). No names or addresses of people either: this repository is public.
7. **The charter in `docs/ENGAGEMENT.md` is a release gate**: no paid luck, no countdown, no guilt, no streaks.
8. Names of other games, shows or toys never appear in code, content or art prompts.
9. Small files, plain names, comments only where the code cannot say *why*. No abbreviations in public names.
10. Add or change a test with every behaviour change. Never delete, skip or weaken a test to get green.

## Definition of done

`npm run check` is green, the task's own verify command passes, screenshots were looked at for anything visible, the related document is
up to date, the task is marked `done` and pushed, and nothing from the house rules is broken.
