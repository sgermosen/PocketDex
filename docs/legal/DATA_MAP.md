# Data map

What the game stores, why, for how long, and who can see it. The [privacy notice](en/privacy-notice.md), the [store forms](STORE_FORMS.md) and the record of processing
(Art. 30 GDPR) are made from this page.

Read from the code on 24 December 2026, and once more table by table and column by column on 30 December: [`state.ts`](../../packages/core/src/state.ts), [`api.ts`](../../packages/core/src/api.ts), the
[tables](../../apps/server/src/db/migrations) and the [cleaning jobs](../../apps/server/src/jobs/cleaning.ts).

> **A new field, table, log line or library needs a line on this page first.** No line, no merge. A test reads the names of all tables here (`apps/server/test/db.test.ts`).

## 1. The picture

| On the phone | On our server | At others |
|---|---|---|
| Position, way, place of the globe, camera, steps | **never** | never |
| Game of a guest | nothing | nothing |
| Family account, after an adult opened it | Tables A to H below | Hosting and mail company, on our order only |
| Profile of a child, **after a parent said yes** | Tables B to E and G | same |
| Payment | Order and receipt, table F | Apple or Google, for their own part |

**How to read the tables**

| Column | Meaning |
|---|---|
| Basis | **C** contract, Art. 6(1)(b) GDPR · **P** consent of the parent, Art. 6(1)(a) and 8 · **L** legal duty, Art. 6(1)(c) · **I** legitimate interest, Art. 6(1)(f): a safe and fair game. **C / P** = C for a grown-up, P for a child. The lawyer checks this choice (L3) |
| Kept | "Profile" = until the profile or the account is deleted, then up to 14 more days in the encrypted backups |
| Sees | Who can see it in the app or in the console. The operator of the server could technically read everything that is not encrypted |
| G1, L1 ... | Gap or question for the lawyer in [COMPLIANCE.md](../COMPLIANCE.md#8-what-is-missing) |

## 2. Only on the phone

| Data | Where | Kept |
|---|---|---|
| Position, way, speed. Only while a grown-up places the globe, and on the live map that a grown-up has switched on | Memory, `services/phone/location.ts` | Not kept |
| Place, size and secret number of the globe | Keychain or Keystore. In no backup | Until the globe moves. An iPhone keeps it when the app is removed; a new installation deletes it first (`state/fresh-installation.ts`) |
| Map around the globe, with the names of its streets | Folder without backup, `state/regions.ts`. Its drawn pieces: the cache folder, `stage/globe/work.ts`, and the copies that the 3D engine makes of them, `services/phone/leftovers.ts` | Until the globe moves to another region. The copies: at most until the app leaves the front the next time |
| Steps, compass | Memory | Not kept |
| Picture of the camera, code of a second family phone | Memory | Not kept. A photo only after a tap on "Save" |
| Game of a guest. With an account: a copy, and the moves that wait for the network | `game.db`. Android puts nothing of it into a backup (`plugins/backup-rules.ts`). On an iPhone the own backup of its owner may hold a copy | Until the app is removed. The moves: as long as there is no network |
| Game of a guest that an account did not take, because it has a game of its own. There is no other copy of it | `game.db` (`game.left`), `state/game/saved.ts` | Until somebody signs out, who gets it back, or until the account is deleted |
| A parcel that somebody has begun to open: the picture, the treat and the invented name of the friend who sent it. The server hands it over once and does not tell of it again | `game.db` (`gifts.held`), `features/friends/hands.ts` | Until its picture was on the screen, or until somebody signs out |
| How wrong the clock of this phone is, in milliseconds, how far it has fallen behind after an empty battery, and whether the server has just put it back | `game.db` (`clock.wrongBy`, `clock.behind`, `clock.wasAhead`), `services/shared/clock.ts` | Overwritten all the time |
| Login, random device number | Keychain or Keystore | Until logout. The number: until a new installation |
| Purchases that are not finished: number of the order, *pending* or *paid*. Only on the phone that began them | `game.db`, `state/payments.ts` | Until they are finished, at most 3 days, looked at when the family store opens |
| Sound, big buttons, calm mode, read aloud, left hand | `game.db` | Until the app is removed |
| What is read aloud, also invented names | The voice of the phone, `ui/voice.ts`. Its maker decides whether that voice works on the phone or over the internet | Not kept by us |

## 3. On our server

### A. The grown-up's account

Tables `accounts` and `families`, and the ones that a row names.

| Data | Field | Why | Basis | Kept | Sees |
|---|---|---|---|---|---|
| Email address | `accounts.email_enc` (encrypted), `email_hash` | Log in, ask for consent, write about the account | C | Profile. Never confirmed: 14 days after the last letter, and the family with it when nobody else is there | Own page and export: the phone gets it to show it and never keeps it. Staff can search for an address that they already know; the console never shows one |
| Password | `accounts.password_hash` | Log in | C | Profile | Nobody, not even we |
| "Is an adult" | `players.role`. The year of birth is asked, never stored | Only adults open an account | L | Profile | Family, support |
| When the terms were accepted, account opened, email confirmed | `terms_at`, `created_at`, `verified_at` | Proof | C | Profile | Own export |
| When we last wrote to an address that is not confirmed | `accounts.verify_sent_at` | The letter says "after 14 days", and they begin with it | C | Until the address is confirmed or forgotten | Own export |
| Wish to delete the account | `delete_after` | 14 days to change one's mind | C | 14 days | Own |
| When we wrote that nobody has played for eleven months | `families.warned_at` | To delete a month later, and not to write twice | C | Until somebody of the family plays again | Nobody. In the moment of an export it is empty |
| **Consent**: which text, for which child, by whom, when, and when we wrote the second letter about it | `consents`, `consents.told_at` | Proof: Art. 7(1) GDPR, COPPA | L | Until the child's profile is deleted, or until a new yes to the same text takes its place. Then the next row | Own export |
| **What stays of a yes**: a keyed hash of the address, which text, when it was said, when it ended, and whether this address had said it. Not for which child, how many there were or which family: nobody can put that together again. Written when the child goes, when the grown-up who had said yes leaves, and when a new yes takes its place. Only for an address that was confirmed. Has the one who said yes left before? Then each grown-up who is there at the end has the line | `consent_proofs` | Answer "I never agreed": Art. 7(1) and 17(3)(e) GDPR | L | 3 years after the end (proposal, L17) | Own export, only with a confirmed address. Whoever answers our mailbox and knows the address: `game consent-proof` |
| Family name, free text up to 30 characters | `families.name_enc` (encrypted) | Find each other | C | Profile | Family |
| Codes and links | `pair_codes`, `email_tokens`, only as a hash. The link that takes back a yes also knows for which child (`email_tokens.about`) | Connect a phone, confirm an address, choose a new password, take back a yes, leave without the app | C | 10 minutes for a code. Links: 72 hours to confirm, 60 minutes for a new password, 30 days to take back a yes, 24 hours to leave. Never longer than the account or the child | Nobody |
| Letters that wait to be sent | `mails` (encrypted) | Send them | C | Until sent, at most one day | Nobody |

### B. Profile of a player

Table `players`.

| Data | Field | Why | Basis | Kept | Sees |
|---|---|---|---|---|---|
| Invented name, from our word lists | `profile.nickname` | Recognise each other | C / P | Profile | Family, friends, support |
| Figure | `profile.avatar` | Same. It can have one of several skin colours, wear glasses, a hearing aid or a headscarf, or use a wheelchair. That is a choice of a toy; we draw no conclusion from it (L3) | C / P | Profile | Family, friends, support |
| Age group: 4-6, 7-9, 10-17, 18 and older | `profile.ageBand` | Protection, texts, walking goals | C / P | Profile | Family, support |
| Language, how much help | `profile.locale`, `helper` | Texts, difficulty | C / P | Profile | Support |
| Friend code | `players.friend_code` | A child holds it in front of the camera of a friend, a grown-up can type it. Whoever has it sees the invented name and the figure, nothing else | C / P | Profile | Own family |
| When the profile was made, when the game of a guest was brought along, last day in the game | `created_at`, `imported_at`, `last_day` | Delete unused accounts, "last seen" for the family | C / P | Profile | Family, support |
| Paused | `suspended` | Fair play, protection of others | I | Profile | Own, the grown-ups of the family, support |
| Since when, why (one of six words of ours) and whether with the whole family | `paused_at`, `paused_why`, `paused_with_family` | The letter to the family, a second look within 14 days | I | Until the pause ends | Support. Own export: since when. Why, that is never there, whatever the reason was: somebody could be in danger, and a person tells it to whoever asks |

### C. The saved game (`players.state`)

| Data | Field | Why | Basis | Kept | Sees |
|---|---|---|---|---|---|
| Creatures: kind, level, friendship, size, where and when it joined | `creatures`, `team`, `buddy` | The game | C / P | Profile | Family report, support. A trade shows one creature |
| **Names of creatures**, free text up to 14 characters | `creatures[].nickname` | Fun | C / P | Profile | Own family. **Must never reach another family:** G23. Support sees only that there is one |
| Level, coins, things, clothes, garden | `xp`, `level`, `wallet`, `light`, `bag`, `wardrobe`, `pots`, `seedBox` | The game | C / P | Profile | Own, support. The level: also friends |
| Album, charms, story, quests, walking goal, Family Trail | `album`, `charms`, `realm`, `realms`, `quests`, `walkGoal`, `trail` | The game | C / P | Profile | Own, support. How much all the others together did for the running family quest: own family, never by name (in a family of two one knows it all the same) |
| What is running now | `encounter`, `trails`, `personal`, `walkWell`, `chime`, `boosts`, `finder`, `outing`, `passDays` | Go on after a break | C / P | Minutes to days. A walk that nobody has finished keeps its metres and minutes until the next visit | Own, support |
| Used map numbers | `claims`: opaque numbers with an end time | Nobody meets the same creature twice, and no well gives twice | C / P | Minutes to hours. Of somebody who stays away: at most a day longer (job `old hours`) | Support, as numbers without a place |
| Number in the name of a creature | `creatures[].uid` | Phone and server find the same name without asking each other | C / P | Profile. Of a creature from the map it is mixed with the random number of that day (`family_seeds`), and that one is deleted after 30 days: then it says nothing about the half hour and the square of the map any more | Own export, and whoever gets the creature in a trade |
| "How does it feel?" answered, talks, walks together | `stats.feelingsAsked`, `feelingsRight`, `talks`, `together` | Rewards and the family report. Only counts, never an answer | C / P | Profile | Parents, support |
| Rules of the parents: minutes, quiet hours, **size** of the globe, ways of walking, handshake, trading | `safety` | Protect the child | C | Profile | Family, support |
| **Gentle mode** | `safety.gentle` | Children who cannot walk much play fully | C / P | Profile | Family, support. May point to an illness: L3 |
| Flavour of the neighbourhood, 0 to 63 | `flavour` | Which creatures are more common | C / P | Profile | Support. About 300,000 areas of the Earth share each number |
| **Exact times** of meetings, album pages, plants, changes | `metAt`, `firstAt`, `clearedAt`, `plantedAt`, `createdAt`, `updatedAt` | Order and duration | C / P | Profile. After 90 days only the day, at noon (`rules/old-times.ts`), also of whoever does not play any more (job `old hours`). Exact stay only the times of the last walk and of what runs in it, however old they are: a phone without a network brings the rest of it whenever it is opened again | Support |
| Counters of the program | `flags` (with the last look into the album), `seq`, `rng`, `nextUid`, `seeds`, `schema`, `echoes`, `nextWalkBy`, `nextWell`, `lastElement`, `players.rev`, `players.live_version` | So that phone and server agree | C / P | Profile | Support |

### D. Activity

| Data | Field | Why | Basis | Kept | Sees |
|---|---|---|---|---|---|
| **Metres and minutes per day**, creatures helped, talks, kinds that were met, outings: how many began, how many ended, how many of these were begun by two and ended at the campfire | `player_days`, today also in `state.day` | Family report, family quest, numbers for everybody together | C / P | **90 days**, also those of the last day of somebody who stays away | Parents. We tell the child that they can see it |
| Metres since the start, by steps, live map or sofa | `stats.*Meters` | Goals of the game | C / P | Profile | Parents, support |
| Part of the globe (inner, middle, outer) with each stretch of walking | Command `walk`, `ring` | How rare a creature may be | C / P | Not stored. Only with the encounter that is running | Nobody |
| Time zone, time of the last move, when the present talk with the phone began | `players.guard` | When a new day and the quiet hours start, which day a letter to a grown-up names, and that an old move which arrives twice counts once | I | Overwritten all the time | Own export |
| Received moves: random number, time, worked or not | `command_ids` | A lost answer does no harm | I | 8 days | Nobody |
| **List of what came in and went out**, with the exact time | `ledger` | Fair trades, refunds, help after a mistake | C / P, I | Profile. After 90 days only the day, at noon in UTC (`forgetHours` in `jobs/cleaning.ts`) | Own export, support |
| Signs of automatic play, also a day with 20 hours of play and a phone with the grown-ups of four families | `signals`: rule, points, short note in our own words | Fair trades. **Decides nothing alone** | I | 180 days | Support, own export |
| A note that somebody who asked to leave would leave children behind without a grown-up who can decide for them, or takes a whole family along although the account is paused | `signals`, rule `leaving`: neutral words, no names | Our support looks before the 14 days are over | I | Until the account is gone or is kept, at most 180 days | Support, own export |
| When a person has last called these signs harmless | `players.risk_cleared_at` | Older signs do not count any more | I | Profile | Nobody. The export has the decision itself: when, and why |
| Random number of the day for the family | `family_seeds` | Who waits where. The place is unknown to us | C / P | 30 days | Nobody |

### E. Playing with others

The rules below are the promise of the notice.

| Data | Why | Basis | Kept | Sees |
|---|---|---|---|---|
| Friends: which two players, who wants it, which grown-up said yes, when (`friendships`) | Only known families meet | C / P | Until somebody ends it. A yes that waits for the others: 90 days, on each side for itself | Both families that they are friends. Who said yes and when: only the own family, in the export. A request to which the grown-ups of whoever asks have not agreed yet: nobody else, also not in the export of the other family. Support: with whom, since when and which grown-ups have said yes, because we promise to end a contact that bothers a child |
| Friendships that have ended (`ended_friendships`): which two players, from when until when, who has ended it. No words | A parent writes to us when the contact is gone already, and we promise to find out who it was | I | 90 days after the end, at most as long as both profiles | Support. Own export: only from when until when. With whom and who has ended it would tell one family about the other (Art. 15(4) GDPR, L25), and after a pause of anybody in the family, whatever its reason was, the line stays out completely |
| Questions to parents and their answer (`approvals`), day of the last mail about one (`accounts.asked_on`) | Consent for each friend and trade, at most one mail a day | C / P | 90 days after the answer. An open one goes with the request. The day: with the account | Parents. Of a question about a trade they see the day, never the time: the last nod to it may be the one of the other child |
| Trades (`trades`): which two players, a picture of both creatures without their names, the kinds that the second one has shown before, the kind that somebody wishes for, both nods, the state, the day on which they moved | Trade safely, a few a day | C / P | 90 days after the end. What nobody finishes ends by itself after a week, and once more a week when grown-ups are asked | Both sides, parents: in the question and in the export. The other side sees the day, never the time, and nothing of what was shown before. Only the moment in which both move is in both games, because a creature knows since when it lives there |
| Gifts: one of twelve fixed pictures, perhaps a treat, the day (`gifts`) | Joy | C / P | 90 days after it was opened. What nobody has opened waits, at most until the friendship ends | Both sides. Never at what time the other one plays |
| A Cheer-Off at one table on up to four phones, live, also of families who are friends: the code of the table, who sits there with which creatures, what each one does, the twelve pictures | Cheer together. The code has to be told outside of the game | C / P | Only in the memory of the server, until the table is empty. What somebody has won stands in the own saved game | Everybody at the table |

### F. Money

| Data | Field | Why | Basis | Kept | Sees |
|---|---|---|---|---|---|
| Purchases on or off, monthly limit | `families.purchases`, `cap_cents`, `next_cap_*` | Protection | C | Profile | Parents |
| Order: product, price, times, state with a note of our server (why nothing was delivered, who has paid it back), which store and whether it was a test, who ordered, for whom | `orders` | Deliver, refund, taxes | C, L | `{{RECEIPT_YEARS}}` years: the server reads the same number. An order that was never paid goes with the family | Parents, support. Own export |
| Until when an order may still cost money: somebody has to say yes at the store, or carry the cash to a shop | `orders.waits_until` | Such a payment counts for the monthly limit, too, and no other grown-up of the family pays for the same thing a second time | C | Counts for three days, then only a number beside the order | Parents that it still waits. Own export: until when |
| Receipt of the store. No card, no name | `orders.receipt_enc` (encrypted) | Proof, refund | C, L | Deleted with the family, or with the grown-up who has paid | Nobody |
| Number of the payment | `orders.transaction_id` | A receipt works only once, taxes | I, L | Like the order. Stays without a link when the family is deleted | Own export |

### G. Phones and security

| Data | Field | Why | Basis | Kept | Sees |
|---|---|---|---|---|---|
| Random device number, made by the app. No serial number, no advertising number | `devices.id` | Stay logged in, list of phones, slow down misuse | I | With the login, then up to 60 days | Support. Parents see "a phone, iOS, last used on Sunday" |
| iOS or Android, proof of the genuine app, failed proofs | `devices` | Keep out copies and robots | I | Same | Support, own export |
| One-time numbers: a question that only the genuine app can answer, and the number of each signed message | `challenges`, `nonces` | Nobody can send an old message a second time | I | Minutes | Nobody |
| Login | `sessions`: hash of the key, days | Stay logged in | C / P, I | Logout, or 90 days after the last use, 12 months on a child's phone | Parents |
| Counters against guessing | `attempts` and memory, by player, device, email address (only as a keyed hash) or **shortened** network address | Security | I | Minutes to 24 hours. How often somebody has asked the same person to be friends: 7 days, only as a keyed hash of the two | Nobody |
| Line in the log: kind of request, result, duration, shortened address. **Never** a body, a token, a map square or what somebody was looking for, neither in the server nor at the front door | Output of the server | Find errors | I | 7 days, see section 6 | Operator |

### H. Without a person

| Data | Kept | Sees |
|---|---|---|
| Numbers of all players together per day (`metrics_days`), and of all families together that began in the same week, for the twelve weeks after it (`metrics_weeks`). Families are never compared. What was done on a day is shown only when at least five families were out on it; the table itself has the other days as well | For ever. Of a day on which fewer than five families were out, what they did goes after 90 days (`forgetSmallGroups` in `jobs/cleaning.ts`): how many they were stays, and what was paid. So do the weeks of fewer than five families who began together | Every role in the console |
| Public places where nobody waits, because it is dangerous there or an animal has young (`quiet_places`): the point on the map, how far around it, why, until which day. Never the place of a family, and nowhere stands who has told us | Until somebody of our team takes the line out. After its last day it does nothing | Our team, with `game quiet` |
| What the server does by itself (`jobs`: when it ran last, how it ended, numbers), every version of the live settings (`live_config`), which changes this database has had (`schema_migrations`) | For ever | Our team |
| Encrypted backups of all tables | 14 days | Only who has the key |

### I. Our own people

| Data | Why | Basis | Kept | Sees |
|---|---|---|---|---|
| Staff account (`staff`): email (encrypted, and as a keyed hash to find it), role, hash of the password, secret of the authenticator app (encrypted), hashes of the recovery codes | Safe console | C, I | While somebody works with us. Whoever is switched off goes with the last line about them in the next row, so after 24 months | Owner: the email, the role and whether an app is linked |
| Login of a colleague (`staff_sessions`) | Stay logged in for a working day | C, I | Until the logout, 8 hours at most | Nobody |
| Who did what in the console, and why (`audit`). With the id of the colleague, never with the address. A reason with an email address in it is refused. The same id stands beside every version of the live settings (`live_config`), which stay: once the account of the colleague is gone, it means nobody | Proof, abuse | I, L | 24 months (proposal) | Owner. Own export: what was done for or with this player, when and why, and on which days somebody of the team has opened the page of this player and what for, but never by whom. After a pause of anybody in the family neither its words stand there nor the days on which we have looked, whatever the reason was: otherwise what is missing would tell a violent partner that somebody has asked us for help (Art. 15(4) GDPR, L25). For this every line about a pause also has the random number of the family ([C-579/21](https://curia.europa.eu/jcms/upload/docs/application/pdf/2023-06/cp230107en.pdf)). The console says so beside the field for the reason, and on the page of the player |
| A large gift that waits for a second colleague (`pending_grants`): for which player, what, why, who has asked | Nobody gives away something large alone | C, I | Until somebody has decided, at most 90 days. Goes with the player | Support, owner. Own export, without who has asked |
| Letters to `{{SUPPORT_EMAIL}}`, `{{PRIVACY_EMAIL}}`, `{{SAFETY_EMAIL}}` | Answer | C, I, L | 12 months after the last letter. Safety incidents: 3 years (proposal, L17) | Support, owner |

## 4. Requests without an account

A guest, also a child, causes only these. None of them carries a name, a device number or a login.

| Request | What it tells us | Written down |
|---|---|---|
| News and switches, `GET /v1/live` | That somebody, somewhere, opened the game | Time and shortened address |
| 3D figures, `/v1/assets` | Which globe or festival somebody plays | Same, without the name of the file |
| Map, `GET /v1/atlas/12/x/y` | When the globe is placed, afterwards **once a day** on days on which the app is opened: one square with sides of 5 to 10 km (4 to 5 km in the far north). While a grown-up looks for the place on the map: the squares in the window, and only where the map has come to rest | **Time only.** No address and no square, neither at the front door nor in the server. The folder with the maps tells nothing either: in production every square of a country is in it before the first family comes (`ATLAS_PROVIDER=files`), and the server reads them without a trace: the system does not note at the file when that was. A place that a grown-up has marked as "not safe" stays on the phone |

**On staging, or wherever `ATLAS_PROVIDER=overpass`,** a square is made when somebody asks for it. So its folder shows for which squares somebody has asked, and since which day, until somebody deletes it.
With a handful of families that is where they live: this folder goes into no backup and to nobody else.

**Four squares at once?** That happens near a corner of the squares and says more: the globe lies within 2 km of this corner. Even then the area is 4 x 4 km. That is
above the 3 km² which [Google calls "approximate"](https://developer.android.com/privacy-and-security/declare-data-use).

## 5. Who sees what

| | Child | Parents | Other family | Support | Viewer, editor | Hosting, mail |
|---|---|---|---|---|---|---|
| Invented name, figure, level | Own family, friends | Yes | Friends | Yes | No | Stores it |
| Metres and minutes | Own, and how much all the others together did for the running family quest | **All children** | No | Totals and today | Only sums of everybody | Stores it |
| Pet names | Own | Export | **No** (G23) | No, only that there is one | No | Stores it |
| Friends in other families | Own | Yes | Only of themselves | Yes, and which grown-ups have said yes. For 90 days also who is no friend any more | No | Stores it |
| Family name | Yes | Yes | No | No | No | Encrypted |
| Email | No | Own | No | No | No | Mail company |
| Purchases | No | Yes | No | Yes | Sum of money | Stores it |
| Position, place of the globe | On this phone | On this phone | **Never** | **Never** | **Never** | **Never** |

## 6. How long: rule and proof

| Rule | Where in the code | True today? |
|---|---|---|
| Account: 14 days to change one's mind, then gone. Child: at once | `services/farewell.ts` | Yes |
| Backups 14 days | `BACKUP_KEEP_DAYS` | Yes |
| 12 months without playing: letter after 11 months, then deleted | `farewell.deleteInactive` | Yes |
| Numbers per day: 90 days | `REPORT_DAYS` in `jobs/cleaning.ts` | Yes |
| Address never confirmed: 14 days, without another letter | `farewell.forgetUnconfirmed` | Yes. After a restored backup these days begin again (`infra/backup/backup.sh`) |
| Signs of automatic play: 180 days | `SIGNAL_DAYS` | Yes |
| Phones without a login: 60 days | `DEVICE_DAYS` | Yes |
| The hour of what came in and went out, and of everything in a saved game: 90 days, then only the day | `forgetHours` in `jobs/cleaning.ts`, `rules/old-times.ts`, `jobs/old-hours.ts` | Yes. The last walk keeps its times |
| What stays of a yes: 3 years | `PROOF_YEARS` in `services/consent-proofs.ts` | Yes, if the lawyer agrees (L17) |
| Moves: 8 days, seeds: 30 days, codes: 10 minutes, links in letters: 60 minutes to 30 days, counters: up to 7 days | `removeExpired`, `removeOld` | Yes |
| Orders: `RECEIPT_YEARS` in `infra/operator.env`, 10 without it | `settlement.forgetOld` | Yes, if the tax adviser agrees |
| Logins of colleagues: 8 hours. What they did: 24 months, and then who has left | `removeExpired`, `AUDIT_DAYS` in `jobs/cleaning.ts` | Yes |
| Opened gifts, trades that are over, friendships that have ended, answered questions, requests that nobody has finished: 90 days | `CONTACT_DAYS` | Yes |
| Large gifts about which no second colleague has decided: 90 days | `WAITING_GRANT_DAYS` in `jobs/cleaning.ts` | Yes |
| Logs: 7 days | The weekly line in the `crontab`, [DEPLOYMENT 6.3](../DEPLOYMENT.md#63-the-first-start): fresh containers, so the old lines are gone | Only if somebody has added this line. The checklist asks for it |

COPPA wants a written rule like this one [inside the notice for parents](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312/section-312.10). It is section 2 of our privacy notice.

## 7. What happens when somebody deletes

| Deleted | Goes at once or after 14 days | Stays |
|---|---|---|
| One child, in the app or with the link of the second letter | Profile, saved game, days, list of things, consent, logins | What stays of the yes, without the child (3 years). Orders, without the child. The parent who had said yes gets a letter about it, or the grown-ups who are left when that one has gone. Not the one who did it with the link: there the page says it |
| One of two grown-ups | Only the own part, and the receipts of what this one has paid | The family and the children. What stays of each yes that this one had said (3 years). **Who is now the parent who agreed?** The other one gets a letter for each of these children and can say a new yes or delete the profile. No answer changes nothing (L17). If the other one has never confirmed the address, they go when those 14 days are over. Is the other one paused? Then our support gets a note |
| The last grown-up | The whole family | What stays of each yes (3 years). Order, price, dates, payment number, without a link to a person |

What colleagues have done for somebody (`audit`) stays for its 24 months, with a random number that leads to nobody any more (a line about a pause has a second one, for the family). The last letter to the grown-up says what stays.

The export (`GET /v1/account/export`) shows the same data to the grown-up, without passwords, keys and the receipts of the stores. New areas must register their data in
`services.exporter`, or the export is not complete. A new column of a table that `services/export.ts` reads makes `test/accounts/export.test.ts` red until the file shows it, or the list in that test says why not. Whoever has not confirmed the address gets only the own part: that may be a stranger with an invitation. A grown-up who is paused gets only the own part while another confirmed grown-up of the family is not, and while anybody of the family is paused for danger, also when nobody else is left; after somebody else was in an account, as long as there is another confirmed grown-up. Every export says the same about pauses, and that something may be left out for the sake of others, so the sentence tells nobody that it is the case for them.

## 8. Decisions that a reviewer will ask about

| Question | Answer |
|---|---|
| **Is walking health data?** | We store metres and minutes per day. That is *activity* or *fitness* data and is declared in both stores. We store no pulse, weight, calories or medical facts, and we do not read Apple Health or Health Connect. Never use it for advertising, insurance or comparisons between children ([Apple 5.1.3](https://developer.apple.com/app-store/review/guidelines/#5.1.3)). Washington State has a wide definition of health data: L8 |
| Does the server learn a place from the map numbers? | No. A number (`slot`) is mixed with a secret of 128 bits that only the family's phones know. Moves are not stored, and used numbers disappear after minutes or hours. In the name of a creature that was met on the map such a number is mixed with the random number of its day. **Do not start to store them:** a long list of numbers that follow each other could be compared with a street map |
| Does the ring tell where a child is? | It says "inner, middle or outer part of a globe". We do not know where the globe is. The lawyer confirms that this is no location data (L1) |
| Why the time zone? | Quiet hours and the new day have to start at the right time, and a letter names the day where its reader lives. It names a part of the world, never a place |
| Why a device number for children? | Only for "support for internal operations" in the words of COPPA: keep the login, protect against misuse. Section 6 of the notice says it, as [the rule asks](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312/section-312.4) |
| Profiling? | The risk score looks at impossible play only, and a person decides. No advertising, no prediction, no comparison |

## 9. What we decided not to have

Real names of children · birthdays · photos · voice · contacts · school · address · position · routes · free text between people · list of other players · advertising
numbers · analytics or crash companies · ranking · answers to the talk questions.

**Free text exists in two places only:** the name of the family and the names of creatures. Both stay inside the family. The app should say next to both fields: "No real
names, please" (G15).
