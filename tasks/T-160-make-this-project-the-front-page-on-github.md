---
id: T-160
title: Make this project the front page of the repository, so that every new session finds it
phase: 1
tier: human
size: S
area: ops
status: open
needs: []
files: [.github/workflows/native.yml, docs/MASTER_PLAN.md]
verify: gh api repos/{owner}/{repo} --jq .default_branch
parts: []
---

## Goal
Whoever opens the repository, a person or an agent of a new account, starts on the default branch. That is `master`, the demo of 2020. It knows nothing about this game, about the shared branch or about `AGENTS.md`, so the first minutes of every
new account go into searching. GitHub also reads *Run workflow*, the weekly look for weak libraries and `dependabot.yml` only from the default branch: today none of the three works.

**The owner on 30 December 2026: not yet.** Everybody goes on on `claude/hopeful-lamport-b1xenn` for now.

## Steps
**One of these two is enough. The first is one click and can be taken back.**

1. *Settings → General → Default branch*: choose `claude/hopeful-lamport-b1xenn`. `master` stays as it is.
2. Or a pull request from the shared branch into `master`. It contains all of `master`, so nothing can collide. It has to be repeated after every phase, because everybody goes on working on the shared branch.

Afterwards an agent looks at the lines that name `master`: `.github/workflows/native.yml` (`github.ref == 'refs/heads/master'` builds the native apps on every push to that branch; with the first way it has to name the
default branch, `github.event.repository.default_branch`, and only when files of the app have changed, otherwise two builds of 40 minutes start every few minutes).

## Easy to get wrong
- An agent asks before it does one of the two: the front page of a public repository is the decision of the owner
- The leaked password is no longer in the history of the two branches (T-002). A merge with a copy from before 30 December 2026 would bring it back

## Done when
- [ ] A fresh `git clone` without any option contains `AGENTS.md`
- [ ] *Actions → CI* has the button *Run workflow*
