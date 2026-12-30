# Security and data protection

Scope: protect children's data, money, assets and the value of what families earn. **Out of scope on purpose:** stopping people who
fake their GPS position. It hurts nobody, and fighting it would need the location data that we refuse to collect.

## 1. What we protect

| Asset | Worst case | Main protection |
|---|---|---|
| Children's data | A stranger learns who or where a child is | We do not have it: no real names, no birth dates, no places, no photos, no free text |
| Purchases | Fake receipts, replayed receipts, a child buying | Server checks the signed receipt with Apple/Google, unique transaction ids, order binding, grown-up gate, monthly cap |
| Creatures, items, buttons | Bots or modified apps create or sell them | Server replays every command; spawns come from server seeds; nothing is transferable for money; trade limits |
| 3D models, music, code | Repackaged clone with ads | Attestation: accounts, sync and gifts work in the genuine app only; signed packs; trademark and licence. The files themselves are no secret, guests load them too |
| Accounts | Password guessing, stolen sessions, a phone that somebody has lent or left on a table | scrypt with a salt and a secret pepper, rate limits, work challenge, signed requests, session list, revoke. The password once more before another grown-up is invited, a child is deleted or the account ends |
| A stranger in the family | An invitation from a phone that lies around, or for somebody who takes a wrong address | Whoever joins as a grown-up: every other grown-up with a confirmed address gets a letter with the invented name and the day. Before the own address is confirmed nothing about a child can be changed (`families.needVerified`), and the export has only the own part. Whoever was invited reads before confirming who will see and change everything |
| Admin console | One stolen password | Separate accounts, mandatory one-time codes, another app only with the password, a new password or app ends every other log-in, eight hours per log-in, roles, audit log. Nobody gives away something large alone, see below |

**What is large** says one function for everybody, `needsSecondPerson` in core: a pass, a creature, a meeting, a look, a seed (also one from the bag, because a creature
comes out of it) or a pot, more than 10 items, or more than 500 buttons, thread, light or experience. Everything that the whole team has given to a player alone within
24 hours is added to it, so two halves are as large as the whole, also at the same moment. It waits until **another** colleague says yes; a no is possible for everybody,
that is how somebody takes a request back. Every gift, every decision, every pause and every refund stands in the audit log with a reason that a person can read. One hole
is known: an owner of bad will can invite a second account of their own and say yes with it. Only the log shows that, so somebody else reads it from time to time.
The support team sees no address, no name of a family, no name that a child has given to a creature and no words that a changed app has sent. With a stolen session
somebody can turn the pages of the list (invented names, levels, days), but opens at most 300 players and turns at most 150 pages an hour, and both leave a line in the log, never with what was typed. Every family reads
in its export on which days somebody of the team has opened one of its players.

**A change of the running game** (role _editor_: festivals, offers, news, switches) has one author and reaches everybody, so nothing large can hide in it. The server refuses an offer for
buttons that contains a pass, a creature, a look that families pay for, or anything that is left to luck; an offer for money with another price or with less in it than in the
stores, or with something that money must not buy; every word of the lists that we do not write, in all languages; and web addresses, mail addresses and telephone numbers in any text, so that nobody leads all
families to a stranger. What is new counts by the day, because many small presents are a large one here as well: all new offers for buttons together, and all changed festivals that share a
day, give at most what one person may give alone. One hole is known: that holds for one version of the settings. Several after each other, or a festival that is switched off and on again, give it once more
([T-144](../tasks/T-144-let-a-festival-and-an-offer-give-only-once.md)), and only the log shows that. The page shows the same check first (`checkLive` in `packages/content`). Every version stays in the database with the id of the colleague, and in the audit log. What is published is public at once: never put a plan or a name there.

## 2. Anti-automation, in layers

1. **Genuine app, genuine device.** iOS *App Attest* and Android *Play Integrity*, verified on the server. Every sensitive request (order,
   receipt, trade, gift, import, account change) carries a fresh proof bound to the hash of that exact request.
2. **Signed requests.** After login, each request has a timestamp, a nonce and an HMAC-SHA256 with a per-session secret from the
   phone's secure storage. Wrong time, reused nonce or changed body: rejected.
3. **Authoritative economy.** The client sends *intentions*, never results. The server runs the same rules with its own clock. A client
   cannot say "give me", only "I met slot 812"; who waits there follows from the server's seed.
4. **Physics of play.** Per command type: minimum duration of an encounter, maximum speed, daily maximums, light cost, cool-downs, monotonic
   clock with small tolerance. A phone may say that its clock was ahead (`shownAt`): that decides which creature stood there, out of seeds the
   server has already given, and never what is counted or given once a day (`apps/server/test/play/cheating.test.ts`).
5. **Rate limits** by session, device, account and network, plus a **work challenge** (proof of work) for registration and login from
   devices that are not verified.
6. **Atomic transfers.** Trades lock both rows in a fixed order, re-check ownership and approvals inside the transaction and write both sides or
   none. Every order has an idempotency key. A trade needs none: a creature lies on one table only, a nod names the creature that this player has
   seen, and before both move they are compared with what was shown. A gift is harmless when it comes twice, because there is one row per pair and day.
7. **Append-only ledger** of every coin, item and creature that enters or leaves an account, with the reason. It can be reconciled with the
   state (`npm run cli -w @game/server -- reconcile`).
8. **Risk score** (0-100). The rules, with their points in `services/signals.ts`: a command that only the server gives (40), the receipt of another purchase (40), a guest's
   game with more than anybody can have (20), a command that our app cannot write (20), no proof of the genuine app (15), 20 hours of play on one day (15), more of something on one day than
   anybody can do (10), encounters faster than two thumbs (10), grown-ups of four families on one phone (10), more time than has passed (5). One more is no suspicion: somebody wants to leave, and nobody else could decide about the children, or the account is paused and would take the whole family along (40, `leaving`). The two that only show over days are found
   once a night (`jobs/risk.ts`). It *never blocks alone*: from 40 points on, a person sees the reasons in the admin console and decides. Children get the benefit of the
   doubt. "Harmless" forgets the points, and only what happens afterwards counts again.
   Three signs are left out on purpose. *Perfect timing*: a careful child has a full score, and that is no fault. *Impossible luck*: the server draws the luck. *Asking for money
   back again and again*: that is a right, and our page about refunds says "we are on your side".
9. **A pause** is decided by a person, for one player or for the whole family at once. Whoever is chosen, each confirmed grown-up gets one letter with the reason and a way to
   answer, except when a letter could harm somebody (`danger`). Export and deletion stay open; about the children the other grown-up decides meanwhile, and after `danger` only our support, also when nobody else is left (`families.hasOtherGrownUp`). A link in a letter opens no more than the app. For `takenOver` the password, all sessions and all codes are gone as well, so only the
   mailbox opens the door again. With the account of a grown-up a stranger can connect a phone as every child, so the phones of the children are logged out, too. A second grown-up
   whom he has invited has an own mailbox: only a person can tell who does not belong there, so the console shows since when everybody is in the family, and says to pause that one alone first. For everybody else somebody who is paused is only not here at the moment: trades that wait go home as after a no, parcels and requests are not
   there until the pause ends, a code leads to nobody, and nothing ever says why (`services/pauses.ts`). Whoever is paused already can be locked out as well, or go over to `danger`,
   without playing again in between; what is decided about one of them alone goes on when the others play again. While anybody of the family is paused for `danger`, or two grown-ups
   after `takenOver`, no grown-up who is paused gets the data of the children or can delete one, whatever the own reason is. A pause holds the family first, then the accounts, the players and the codes, and so does everybody who logs in or pairs a phone: a stranger who
   does all of it at once at that moment neither gets in nor keeps the pause out (`test/console/pause-storm.test.ts`). Whatever has waited behind a pause, or
   behind the moment in which a colleague is switched off, asks once more before it changes anything (`test/console/too-late.test.ts`).

**Two ways work without the app, and so without its proof:** a parent takes back the yes for a child (`/link/consent`), and leaves (`/link/leave`). The law and Google ask
for both. The proof is the letter: its link holds 256 random bits that only this mailbox knows, can do one thing, and ends after 30 days or 24 hours. All that it can do is
delete what belongs to this family, the whole account only after 14 days with a letter that says so. When the grown-up who had said yes for a child has left, the same page asks
whoever stayed for a new yes: it counts for the version of the text that the page has shown, and the proof of the old one is written first (`services/consents.ts`). Opening a page changes nothing, because mail filters open every link,
and nobody learns whether an address has an account.

Even a perfect bot gains little: no market, no gifts of value to strangers, trades only between approved families, bound starters and store
creatures, everybody bound who comes out of the save of a guest or for a quest begun there, no leaderboards.

### Policies

| Setting | dev | staging | production |
|---|---|---|---|
| `INTEGRITY_MODE` | `dev` (HMAC with a dev key) | `monitor` (check, log, allow) | `enforce` |
| Sensitive routes without valid proof | allowed with dev proof | allowed, flagged | refused (403 `integrity`) |
| `STORE_PROVIDERS` | `sandbox` | `sandbox,apple,google` (store sandboxes) | `apple,google` |

## 3. Purchases

```
parent gate ─► POST /v1/shop/orders ─► caps, role, purchases on? ─► order id (UUID)
            ─► App Store / Google Play dialog with the order id inside (appAccountToken / obfuscatedAccountId)
            ─► POST /v1/shop/orders/:id/confirm with the signed receipt
server: signature chain ─► bundle/package ─► product = offer ─► order id matches ─► transaction id never seen ─► not refunded
      ─► one database transaction: order paid, ledger, state ─► granted once
Apple Server Notifications v2 / Google real-time notifications ─► a paid order whose phone never comes back is delivered
                                                               ─► refunds and chargebacks take the content back
```

- Prices, products and grants are decided by the server from the offer id. The client never sends a price.
- The order itself is the record of a purchase. Only what a colleague does gets a line in the audit log: a refund by the support team, once, with its reason.
- A refund takes back what is left, once. A look that another payment has brought as well stays. Stores repeat and mix up their messages, so "bought" after "refunded"
  changes nothing: only Apple's `REFUND_REVERSED` brings a refunded order back.
- Google gives the money back when it does not hear within three days that a purchase was delivered. We say so only after the grant. Google's own message is
  enough for both, without the phone, and is judged like a receipt. What fails is repeated by the job `orders` every five minutes.
- Family cap per calendar month, default 10 US dollars, ceiling 30. Raising it takes effect after 24 hours. An order that nobody has paid counts for
  an hour, or until the payment sheet is closed. One that waits for cash or for the yes of somebody else counts for three days: the phone says so
  (`POST /v1/shop/orders/:id/waits`), and as long as it may still cost money the limit knows it.
  Every grown-up of the family sees that it waits (`waits` in `GET /v1/shop/orders`), and the app looks there before every payment: nobody pays for the
  same thing a second time without having been asked.
- Paid twice, or paid for somebody who is gone: what somebody has already is never delivered a second time. The order stays *paid* with a note for the
  support team, the phone hears `receiptUsed` and never finishes that payment, so Google gives the money back by itself after three days. Apple does
  not: the app names our address, and we help the family to ask Apple.

## 4. Data protection by design

| Data | Stored | How | Kept |
|---|---|---|---|
| Grown-up's email | server | AES-256-GCM, plus a keyed hash (HMAC) for look-up | until deletion; 14 days when nobody confirms it |
| Password | server | scrypt with a unique salt and a pepper from the environment (`apps/server/src/lib/passwords.ts`) | until deletion |
| Child | server | generated nickname, age band, figure, progress | until deletion; inactive families 12 months. Of what is older than 90 days only the day, not the hour |
| What stays of a yes for a child | server | keyed hash of the address, version of the text, two days. No child, no family | 3 years after it has ended |
| Position, route, home | **device only**, secure storage, excluded from backups | never sent, blocked by schema and test | until the globe is moved |
| Camera, photos, microphone | device only | AR frames are never saved unless a grown-up taps "save" | - |
| IP address | server logs | truncated | 7 days |
| Payments | receipt and transaction id, no card data | encrypted at rest | legal period |

- The **privacy gate**: one network module in the app; its request types cannot hold coordinates; the server rejects bodies with keys such as
  `lat`, `lng`, `coords`; a test sends them on purpose.
- **No third-party analytics, ads or crash SDK.** ViroReact's own telemetry is switched off at build time and checked in CI.
- **Rights:** export and delete from the app, by the grown-up, without writing to anybody. Deletion runs within 30 days including backups.
- **Consent:** children play as guests, and nothing about them or their game leaves the phone: it only asks for models, map squares and the
  news of the day, without a name. An account needs a verified grown-up and a consent version is stored.
- **Encryption keys** come from the environment (`DATA_KEYS`, newest first) and can be rotated without downtime.

## 5. Secrets

No secret is ever committed. `.env.example` lists every variable with a harmless example and says where to get the real one. In production use
the secret store of your platform. Generate all own keys with `npm run cli -w @game/server -- keys`.

> **Legacy note.** Old commits of this public repository (the 2018 demo) contain a signing certificate, and until 30 December 2026 they contained a database connection string.
> Treat both as leaked: change the password, delete the database user and never reuse the certificate.

## 6. Children online

No chat, no free text to others, no search for people, no profile pages, no photos, no map of other players, no contact upload. Friends need two
grown-ups. The live map never works in the profile of a child. What grown-ups can see is no secret: the page `family` on a child's phone says
it all the time, in one sentence, not only while somebody looks.

## 7. Reporting a problem

Use the private form named in [`SECURITY.md`](../SECURITY.md) at the root, or write to the address in [`brand.json`](../brand.json)
(`supportEmail`). Please do not open public issues for vulnerabilities.
