# Working in this repository

For people and AI agents. Read this first; it takes three minutes.

## What this is

**Mirabrilla**: a native family walking game with augmented reality. Children and grown-ups walk around their own neighbourhood
(a magic globe, at most 2 km), find little creatures called **Brumigos**, notice how they feel, clear the Mist and make friends.

| You want to know | Read |
|---|---|
| The whole plan and what is done | `docs/MASTER_PLAN.md` |
| The rules of the game | `docs/GAME_DESIGN.md` |
| Story, words, how to write a creature | `docs/STORY_BIBLE.md` |
| How the code fits together | `docs/ARCHITECTURE.md` |
| Security, purchases, privacy | `docs/SECURITY.md` |
| What you may work on next | `npm run tasks` and `tasks/README.md` |

## Commands

```bash
npm ci               # install
npm run assets       # build 3D models and sounds (cached)
npm run dev          # server + admin + app harness, everything local, no accounts needed
npm run check        # types, lint, unit tests, content check: must be green before every commit
npm run e2e          # the real app in headless Chromium against a real server
npm run simulate     # balance targets
```

## House rules

1. **English** in code, comments, docs, commits. Texts for players live in `packages/i18n`, never in components.
2. **Rules only in `packages/core`.** The app and the server never decide game results themselves. Numbers only in `balance.ts`.
3. **A new creature, globe, item, quest or festival is data**, not code. See `docs/guides/`.
4. **Never send a position.** Commands, API bodies, logs and analytics must not contain coordinates, street names or anything derived from them.
5. **No new dependency** in `apps/mobile` without checking what it sends home. No ads, analytics or tracking, ever.
6. **No secrets in git.** Use `.env` (see `.env.example`).
7. **The charter in `docs/ENGAGEMENT.md` is a release gate**: no paid luck, no countdown, no guilt, no streaks.
8. Names of other games, shows or toys never appear in code, content or art prompts.
9. Small files, plain names, comments only where the code cannot say *why*. No abbreviations in public names.
10. Add or change a test with every behaviour change. Never delete, skip or weaken a test to get green.

## Picking a task

`tasks/` holds the backlog. Each file says its **tier**: `local` (small local model), `haiku`, `sonnet`, `opus` (hard, cross-cutting) or
`human` (needs an account, a phone or a decision). It lists the files to touch, the acceptance criteria and the command that proves it.
Take one task, one branch, one pull request.

## Definition of done

`npm run check` is green, the task's own verify command passes, screenshots are attached for anything visible, the related document is
up to date, and nothing from the house rules is broken.
