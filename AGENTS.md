# Working in this repository

For people and AI agents. Read this first; it takes three minutes.

## First: is your copy from before 30 December 2026?

In the evening of that day (UTC) the owner had **the history of all branches rewritten**, because an old password had to disappear from it. No file has changed, but every commit has a new number. Numbers of
commits in older pages are from before: look for the message of the commit instead.

```bash
git fetch origin claude/hopeful-lamport-b1xenn
git merge-base HEAD FETCH_HEAD || echo 'This copy is from before'
```

A number: all is well, go on with the next section. *"This copy is from before"*: **nothing of it can be pushed or merged any more.** That is on purpose, because a single merge would bring the password back for
everybody to see. `npm run save` then says *"Somebody has rewritten the history"* or *"refusing to merge unrelated histories"*. Never answer with a forced push, and never with `--allow-unrelated-histories`.
Stop everybody who works in that folder, `npm run save -- --every 5` as well. Then this puts your own work on the new history, also what you have not committed yet:

```bash
git fetch origin claude/hopeful-lamport-b1xenn &&
  fork=$(git merge-base --fork-point origin/claude/hopeful-lamport-b1xenn HEAD) &&
  git log --oneline $fork..HEAD &&   # your commits that GitHub never got: a few, or none
  git rebase --autostash --onto origin/claude/hopeful-lamport-b1xenn $fork
```

Does it stop with an error? Nothing is lost: `git rebase --abort`, make a new clone next to the folder and copy your files into it.

## Continue where the last one stopped

Several accounts and agents work on this project, one after the other and at the same time. Nobody sees the conversation of anybody else, and each of them can be cut off in the
middle of a sentence. **What is not pushed to the shared branch does not exist.**

**There is one branch for everybody: `claude/hopeful-lamport-b1xenn`.** The owner decided this on 29 December 2026 for every agent and every account, and allows all of them to push
to it. If your session was started on another branch, change over and leave the other one alone:

```bash
git fetch origin claude/hopeful-lamport-b1xenn && git switch claude/hopeful-lamport-b1xenn
```

### Your first ten minutes

1. **Look:** `node tools/status.mjs` counts what is there, names who works on what and what comes next. It works before `npm ci`. Then read the newest page of
   [`docs/journal/`](docs/journal/README.md): it says *why*.
2. **Has the other account stopped?** The owner says so, or `status` calls its tasks "silent". Then free them. Nothing of what it wrote is lost:
   `node tools/tasks.mjs stopped 2026-12-29-a`
3. **Choose** what *Next* in that page names, or what the status calls `begun`: somebody had to stop in the middle of it, so finish it before something new begins. Otherwise the first line of `next`. `2026-12-30-a` is your own page in the journal (today, first free letter):
   `node tools/tasks.mjs take T-030 --by 2026-12-30-a`
4. **Read its answer.** *"T-030 is yours, and everybody can see it"* stands on GitHub at that moment. Otherwise somebody was quicker: choose again. Never begin, and never send an agent, before you have read it.
5. **Prepare:** `npm ci`, then `npm run assets` in the background. Read *Where it stands* in your task and `git log -3 --stat -- <its files>`, run its `verify` command. If the last one was
   in the middle of a sentence, the status shows the command that brings that sentence back.
6. **Go on at the next step** under *Where it stands*. If it is missing, write it down before you write code.

Can your session start many agents at once? [`docs/guides/LEAD_A_TEAM.md`](docs/guides/LEAD_A_TEAM.md) has the way that built most of this game, ready to start.

### While you work

| When | What you do |
|---|---|
| **All the time** | `npm run save -- --every 5` in the background. It type-checks what you have in a clean copy, brings in the work of others and pushes. What does not pass yet is kept in `tasks/unfinished/`, so it stops nobody and is not lost. By hand: `npm run save` whenever something works, at the latest after an hour |
| **You decide something** | Decision and reason go into your page **in the moment you make it**, never "at the end" |
| **A task is finished** | Its `verify` command, `npx @biomejs/biome check <your files>` and `npm run check` are green and you have looked at the pictures: `npm run tasks -- done T-030`. If only the unfinished task of somebody else is red, name it under *Where it stands* and finish yours |
| **You go on to something else** | Fill in *Where it stands*: what works, what is missing, why, the very next step. Then `npm run tasks -- leave T-030` |
| **You find something new to do** | `npm run tasks -- new "Dig the well"` makes a file in `tasks/` with a number that nobody else has. Write into it what you know: what lives only in your head or your conversation is lost |
| **A task is taken, but silent for 2 hours** | Its owner was cut off, because whoever works pushes every hour. `take` it over |

**Sharing one branch.** Never force-push, never rewrite history. If you commit by hand: `npm run typecheck` and `npm run tasks -- check` first, `git pull --no-rebase` before the push.
What is not ready yet stays unreachable, not unpushed: no button leads there. Nobody changes files of a task that somebody else has taken. The exceptions are the lists of everybody
(`features/index.ts`, `ui/index.ts`, `common.ts`, `routes/index.ts`, the guides): add your own lines, leave all others alone.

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

You need Node 22.12 or newer and ffmpeg, and for the browser `npx playwright install chromium` (not in a container that brings its own Chromium).
The times are from a machine with 4 processors.

```bash
npm ci               # install: half a minute
npm run status       # where we are
npm run tasks        # what is left
npm run save         # bring everything to GitHub
npm run assets       # build 3D models and sounds: 5 minutes the first time, then only what has changed
npm run dev          # everything local, no accounts needed: app http://localhost:8081, console http://localhost:5173, server http://localhost:8787/healthz
npm run check        # types, lint, unit tests, recipes, content, backlog: about 4 minutes, must be green before you say "done"
npm run e2e          # the real app in headless Chromium against a real server. GitHub plays all of it every few hours, and at once when a commit message says [whole game]
npm run look -- album  # the same on a machine of GitHub, for a computer that is busy: saves, runs e2e/album.spec.ts there and brings back what it said and all pictures
npm run look -- phone -g "garden|title"  # scenes and screens of the real Android app on an emulator there: pictures in .shots/phone (list: apps/mobile/src/debug/parade.ts)
npm run look -- iphone -g "garden|title"  # the same in the real iPhone app: pictures in .shots/iphone
npm run look -- finger  # touches and real steps play the first day in the Android app exactly as it is installed: pictures in .shots/finger (what is played: tools/finger/play.ts)
npm run simulate     # balance targets: run it whenever you change balance.ts
npm run playable     # the game as plain files for a web page, to show it to people without a phone
```

- One part only: `npx vitest run --project server accounts/`, `npm run e2e -- globe`, `npm run typecheck -- mobile`.
- Two runs of the browser at the same time need two ports: `E2E_PORT=30100 npm run e2e -- album`.
- The browser puts a picture of every state into `.shots/<file>/<name>.<language>.png`. Look at them. They are not in git: whoever continues makes them again with one run.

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
up to date, somebody else has played or attacked an `opus` task ([the second pair of eyes](tasks/README.md#how-to-work-on-a-task)), the task is
marked `done` and pushed, and nothing from the house rules is broken.
