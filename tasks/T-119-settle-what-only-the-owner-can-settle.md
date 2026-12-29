---
id: T-119
title: Settle what only the owner can settle, before the first family from outside plays
phase: 3
tier: human
size: M
area: ops
status: open
needs: []
files: [docs/COMPLIANCE.md, docs/legal/README.md, docs/legal/DPIA.md (new), docs/legal/PLAYTEST.md (new), docs/legal/STORE_FORMS.md, docs/store/README.md, LICENSE-ART.md (new), README.md, docs/MARKETING.md, docs/ROADMAP.md]
verify: node tools/tasks.mjs check && npm run legal && npm run store:check
parts: []
---

## Goal
No agent can sign a contract, choose an insurance or answer for a child that stumbles. These things wait for **one person**, some of them take weeks, and three have a day in January. They were scattered over `docs/COMPLIANCE.md` 9 and 10, `docs/DEPLOYMENT.md` 7 and the store papers. Here they stand in the order in which they are needed, with a suggestion for each, so that a yes is enough. Not here because they have tasks: names (T-001), old passwords (T-002), store accounts (T-003), the playtest itself (T-004), native readers (T-114), the rehearsal (T-116).

## Read first
- `docs/COMPLIANCE.md` 3 (dates), 9 (questions for the lawyer), 10; `docs/legal/README.md` (texts, placeholders)
- `docs/legal/SAFETY_CONCEPT.md` 7

## What is there already
- All texts for families in both languages as drafts (`docs/legal/en`, `es`), answers for both stores, 22 questions for the lawyer with our own answer beside each, the preview for the lawyer: `node infra/pages.mjs --draft`
- `node infra/pages.mjs` and a release for people outside **refuse to work** until each text says `status: APPROVED`. Do not go around that
- An agent can write every draft. It cannot know your address, your money or your country

## Steps
**A. Five decisions, one evening.** Write each into the document in the last column, with the day.

| Question | Suggestion | Why | Goes into |
|---|---|---|---|
| **Licence of figures, stories, music and the name.** Today `LICENSE` says MIT for the whole folder of a public repository: everybody may print our creatures on T-shirts | Code stays MIT. Everything else: may be looked at, changed and shared for free with our name, not sold (Creative Commons BY-NC-SA 4.0). The name and the logo: not free | What is out under MIT stays MIT for that state, so **every week counts**. Ask L19 later, a stricter word now does no harm | `LICENSE-ART.md`, README "Licence", COMPLIANCE 7 |
| **"5 and under" at Google.** Our first card says "4 to 6 years" | Tick it | The honest answer. The Families policy applies anyway | STORE_FORMS 4, store README 4 |
| **Live map** at the launch? | Wave 1 with it, grown-ups only. Decide again after wave 1 | Two safety gaps are repaired before (T-108, T-109). When Google says no to the form of 27 January: build with `LOCATION=off`, the game is complete without | STORE_FORMS 4 |
| **Cloud Rides** at the launch? | No. Off until L11 is answered in writing | The only thing for money that replaces walking. The switch exists | DEPLOYMENT 5 says so already |
| **EU money for video games**, until 2 February 2027 | Only if you already have a company that has published something since 2024. Otherwise tick it off today | `docs/MARKETING.md` 13, source M26 | ROADMAP |

**B. Three days in January**
1. **12 January**: Apple asks "Shared Location" → *No* (text in STORE_FORMS 5). **27 January**: Google's form for the precise location → ready text in STORE_FORMS 4. Both only if the accounts exist (T-003). No account yet? Then nothing is lost: answer when you create them.
2. **18 January**: wave 1. It begins when C is done, not because it is the 18th.

**C. Papers before wave 1.** An agent prepares, you send and sign.

| Paper | An agent does | You do |
|---|---|---|
| **Who is the operator?** Person or company | One page: what becomes public where (`docs/legal/README.md` 3), questions for a tax adviser | Decide. Values only into `infra/operator.env` and the vault, never into Git |
| **Lawyer**, first L1, L3, L4, L9, L16, L20 | A letter of one page with the six questions and the links; a second one with the rest | Fixed price, answers in writing. Then `status: APPROVED` text by text |
| **Risk assessment** (DPIA, Art. 35) | `docs/legal/DPIA.md` from DATA_MAP, SAFETY_CONCEPT and SECURITY: what we do, why it is necessary, dangers for children, what we do against them, what remains | Read it aloud, sign it, date in the vault. Once a year again |
| **Insurance** for accidents and data leaks (L20) | A description of the game in ten sentences for three offers: children, streets, in which countries, no position | Valid from the first family outside of the team |
| **Contracts** (Art. 28) with hoster and mail company | A list: company, country, link to its contract, day | Usually a click in their console. Servers in the EU |
| **Three mailboxes** and a **deputy** | Rules for forwarding, a plan for holidays, five ready answers in both languages | Name the deputy. Send a letter to each mailbox as a test |
| **One page for the eight families** (L16) | `docs/legal/PLAYTEST.md`, both languages: what is tried, what we write down, no photo of a child, you can stop at any time, who to call | Every parent signs on paper before the first walk |

**D. Afterwards**
3. In the calendar: a day each January for COMPLIANCE (laws, time limits, companies that help us, list of incidents), every three months the restore drill, the reading of the safety mailbox on each holiday.
4. Tick in COMPLIANCE 10 what is done, with the day. No names and no addresses, this repository is public.

## Easy to get wrong
- A lawyer who gets forty pages answers in March. One page, six questions, our own answer beside each: "yes" or "no, because"
- "APPROVED" is written by the person who has the letter of the lawyer in the hand. Never by an agent
- The creatures of the old state stay free under MIT for whoever has copied them. That is no reason to wait
- No operator, no insurance, no deputy → no family from outside. Our own children are not "outside"

## Done when
- [ ] Five decisions stand in their documents with a date, and `LICENSE-ART.md` is linked in the README
- [ ] The seven papers of C are signed or sent, and the first six questions are answered in writing
- [ ] A letter to each of the three mailboxes got an answer from a person
- [ ] `docs/COMPLIANCE.md` 10 has no line without a day
