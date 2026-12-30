---
id: T-119
title: Settle what only the owner can settle, before the first family from outside plays
phase: 3
tier: human
size: M
area: ops
status: open
needs: []
files: [docs/COMPLIANCE.md, docs/legal/README.md, docs/legal/DPIA.md (new), docs/legal/PLAYTEST.md (new), docs/legal/STORE_FORMS.md, docs/store/README.md, docs/store/AGE_RATING.md, docs/MARKETING.md, LICENSE-ART.md (new), README.md, CONTRIBUTING.md, infra/docker/server.Dockerfile, docs/ROADMAP.md, brand.json, package.json, SECURITY.md, CODE_OF_CONDUCT.md]
verify: node tools/tasks.mjs check && npm run legal && npm run store:check
parts: []
---

## Goal
No agent can sign a contract, choose an insurance or answer for a child that stumbles. These things wait for **one person**, some of them take weeks, and three have a day in January. They were scattered over `docs/COMPLIANCE.md` 9 and 10, `docs/DEPLOYMENT.md` 7 and the store papers. Here they stand in the order in which they are needed, with a suggestion for each, so that a yes is enough. Not here, because they have tasks: names (T-001), old passwords (T-002), store accounts (T-003), the playtest itself (T-004), native readers (T-114), the rehearsal (T-116), this project as the front page of the repository (T-160, one click, best today).

## Read first
- `docs/COMPLIANCE.md` 3 (dates), 9 (questions for the lawyer), 10; `docs/legal/README.md` (texts, placeholders)
- `docs/legal/SAFETY_CONCEPT.md` 7

## What is there already
- All texts for families in both languages as drafts (`docs/legal/en`, `es`), answers for both stores, 22 questions for the lawyer with our own answer beside nearly every one, a preview for the lawyer: `node infra/pages.mjs --draft`
- `node infra/pages.mjs` and a release for people outside **refuse to work** until each text says `status: APPROVED`. Do not go around that
- An agent can write every draft. It cannot know your address, your money or your country

## Steps
**A. Seven decisions, one evening.** Write each into the document in the last column, with the day.

| Question | Suggestion | Why | Goes into |
|---|---|---|---|
| **Licence of figures, stories, music and the name.** Today `LICENSE` says MIT for the whole folder of a public repository: everybody may print our creatures on T-shirts and sell them | Code stays MIT. The rest may be looked at, changed and shared for free with our name, but not sold (Creative Commons BY-NC-SA 4.0). Name and logo: only with our yes | What is out under MIT stays free in that state, so **every week counts**. The lawyer can loosen it later (L19) | See step 1 |
| **"5 and under" at Google.** Our first card says "4 to 6 years" | Tick it | The honest answer. The Families policy applies anyway | STORE_FORMS 4, store README 4 |
| **Live map** at the launch? | Wave 1 with it, grown-ups only. Decide again after wave 1 | Two safety gaps are closed before (T-108, T-109). When Google says no to the form of 27 January: build with `LOCATION=off`, the game is complete without | STORE_FORMS 4 |
| **Rainy-Day Pack** (Cloud Rides) at the launch? | No. Off until L11 is answered in writing | The only thing for money that replaces walking. The switch exists and is off | DEPLOYMENT 5 says so already |
| **Two answers for the age rating**: are twelve fixed pictures "messaging", is a breathing game "health"? | Yes. And no | Honest, and the age stays 4+ (decisions 1 and 3 there; the lawyer looks at both) | `docs/store/AGE_RATING.md` 3 |
| **One more permission on Android,** `HIGH_SAMPLING_RATE_SENSORS`? | Yes | From Android 12 on, an app without it hears the sensors of movement only 5 times a second. Phones and tablets without a step counter then lose up to a quarter of the steps, and the live map turns in small jerks. The system gives it without asking anybody, and what the sensors say stays on the phone as today. Against it: one more line in the list of permissions that a parent can open in the store | COMPLIANCE 5.3. The lines are ready in T-099 |
| **EU money for video games**, until 2 February 2027 | Only if you already have a company that has published something since 2024. Otherwise cross it off today | `docs/MARKETING.md` 13, source M26 | ROADMAP |

1. An agent writes the licence down in one go: `LICENSE-ART.md` (what it is for: `packages/content`, `packages/i18n/src`, `packages/sound-factory/src/music`, `docs/STORY_BIBLE.md`, the store pictures, and every model and sound that is built from them), README "Licence", COMPLIANCE 7, the row "Somebody sells our creatures" in MARKETING 14, the label `org.opencontainers.image.licenses` in `infra/docker/server.Dockerfile` (the image carries the models, T-101). **CONTRIBUTING 4** changes with it: whoever gives us a figure or a story also allows us to use it in the game that we sell. Without this sentence our own licence would forbid us to sell the gift.

**B. Five minutes on GitHub, together with T-160**
2. **Another name for the repository** (Settings → General), as [research 01](../docs/research/01-references-and-ip.md) asks: `mirabrilla`, or something neutral until T-001 is answered. Today it carries the name of a brand that is not ours, and the terms of use, our web pages and the notes for the testers of both stores lead there (`{{SOURCE_CODE_URL}}`). Old links go on working. Before the first tag, because the name is a part of `ghcr.io/OWNER/REPO/server`, and at an hour when no agent works, because their sessions know only the old name. An agent then corrects `brand.json`, `package.json`, `SECURITY.md` and `CODE_OF_CONDUCT.md`.
3. **Switch on *Private vulnerability reporting*** (Settings, security). `SECURITY.md` and the code of conduct promise that letters there are read by us alone; without the switch strangers find no form behind the link.

**C. January**
4. **The accounts first (T-003 says phase 4, but the eight families cannot install the app without them).** An iPhone gets a test version only through TestFlight. People from outside are *external* testers there: they need no account, a link is enough, but [Apple looks at the first build](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/) and wants a description, a contact and the demo family (`docs/store/REVIEW_NOTES.md` 1 and 2). Count on a week. Android: Google's [internal test](https://support.google.com/googleplay/android-developer/answer/9845334) takes up to 100 people by the address of their Google account, without waiting. The 25 to 60 testers after them go into the *closed* test, which must run for 14 days with at least 12 people if your account is a new personal one.
5. **12 January**: Apple asks "Shared Location" → *No* (STORE_FORMS 5). **27 January**: Google's form for the precise location → ready text in STORE_FORMS 4. No account yet? Nothing is lost: answer when you create it.
6. **18 January**: wave 1. It begins when it is ready, not because it is the 18th. Ready is: D is done; both apps build and one whole walk is played (T-096, T-038); numbers are counted from the first day (T-110); the first round of readers is through (T-114); part A of T-117. And every gap of class A in COMPLIANCE 8 is closed: G5 **by you**, with the first build on a real iPhone and a real Android phone
   (15 minutes of looking at what it sends, RELEASE_CHECKLIST 1.3), G6 and G13 (T-073), G10 (T-097, T-098), G11 (T-108), G16, G26 and G28 (T-109), G24 (T-033).

**D. Seven papers before wave 1.** An agent prepares, you send and sign.

| Paper | An agent does | You do |
|---|---|---|
| **Who is the operator?** Person or company | One page: what becomes public where (`docs/legal/README.md` 3), questions for a tax adviser | Decide. Values only into `infra/operator.env` and the vault, never into Git |
| **Lawyer**, first L1, L3, L4, L9, L16, L20 | A letter of one page with these six questions and the links; a second one with the rest | A fixed price, answers in writing. Then `status: APPROVED`, text by text |
| **Risk assessment** (DPIA, Art. 35) | `docs/legal/DPIA.md` from DATA_MAP, SAFETY_CONCEPT and SECURITY: what we do, why it is necessary, dangers for children, what we do against them, what remains | Read it aloud, sign it. Signature and date go into the vault. Again every year |
| **Insurance** for accidents and data leaks (L20) | The game in ten sentences for three offers: children, streets, which countries, no position on our server | Valid from the first family outside the team |
| **Contracts** (Art. 28) with hoster and mail company | A list: company, country, link to its contract, day | Usually a click in their console. Servers in the EU |
| **Three mailboxes** and a **deputy** | Rules for forwarding, a plan for holidays, five ready answers in both languages | Name the deputy. Send a letter to each mailbox as a test |
| **One page for the eight families** (L16) | `docs/legal/PLAYTEST.md`, both languages: what is tried, what we write down, no photo of a child, you can stop at any time, whom to call (written in by hand) | Every parent signs on paper before the first walk |

**E. Into the calendar**
7. 15 February: nomination for Apple. Second half of February: rehearsal (T-116). Until 1 March: both towns of wave 2 chosen by the points of MARKETING 6, and one library in each has said yes. Every January a day for COMPLIANCE (laws, time limits, companies that help us, list of incidents). Every three months a restore drill. On every holiday: who reads the safety mailbox?
8. Tick in COMPLIANCE 10 what is done, with the day. No names and no addresses: this repository is public.

## Easy to get wrong
- A lawyer who gets forty pages answers in March. One page, six questions, our own answer beside each: "yes" or "no, because"
- "APPROVED" is written by the person who has the letter of the lawyer in the hand. Never by an agent
- The creatures of today stay free for whoever has copied them. That is no reason to wait
- No operator, no insurance, no deputy: no family from outside. Our own children are not "outside"

## Done when
- [ ] Seven decisions stand in their documents with a date, and the README names both licences
- [ ] The repository has its new name, all links in the texts lead there, and a private report from a second account arrives
- [ ] The seven papers of D are signed or sent, and the first six questions are answered in writing
- [ ] A letter to each of the three mailboxes got an answer from a person
- [ ] `docs/COMPLIANCE.md` 10 has no line without a day
