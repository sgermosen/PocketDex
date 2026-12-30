# Running the servers

For the person who looks after staging and production. The first start is in [`docs/DEPLOYMENT.md`](../docs/DEPLOYMENT.md); this page is for the time after it.
All commands run on the machine, in the folder of the project (`/srv/mirabrilla`).

```
                 internet
                    │ 443
                  Caddy ───── privacy notice, terms … (infra/site)
             ┌──────┴──────┐
         server-1       server-2     the same program twice
             └──────┬──────┘
                PostgreSQL ───── backup ───── encrypted files ───── your second machine
```

| File                                              | What it does                                                                                           |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `setup.sh STAGE`                                  | Makes the settings file and random secrets. Says what is missing. `STAGE` is `staging` or `production` |
| `stack.sh STAGE …`                                | Docker Compose with the right files                                                                    |
| `deploy.sh [IMAGE]`                               | Another version in production, without a pause                                                         |
| `check.sh [STAGE]`                                | Is everything well? For cron                                                                           |
| `smoke.mjs ADDRESS`                               | Plays the first steps from outside, like a phone. With `--packs KEY` it also wants all models          |
| `backup/`                                         | Encrypted backups, restore, drill                                                                      |
| `test.sh`, `test-maps.sh`                         | The whole life of a server with invented data, and the way of the maps to it. Need only Docker and Node |
| `load.sh`                                         | How many families does a machine carry? Pretended phones with the code of the app: [More players](#more-players) |
| `compose.maps.yml`                                | Makes the maps of whole countries, on another machine: [DEPLOYMENT.md, 2.5](../docs/DEPLOYMENT.md#2-staging-in-one-evening) |
| `pages.mjs`, `store-products.ts`                  | Web pages for the stores, product table of DEPLOYMENT.md. `/first-walk` is made for paper: one sheet for the door of the fridge |
| `compose.*.yml`, `docker/`, `caddy/`, `postgres/` | What runs, and how                                                                                     |

**Commands for every day**

| I want to                                        | Command                                                                                                                                  |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| See what runs                                    | `sh infra/stack.sh production ps`                                                                                                        |
| Read along                                       | `sh infra/stack.sh production logs -f --tail 50 server-1 server-2`                                                                       |
| See only problems                                | `sh infra/stack.sh production logs --no-log-prefix server-1 server-2 \| jq -c 'select(.level >= 40)'`                                    |
| Find slow requests                               | `sh infra/stack.sh production logs --no-log-prefix server-1 server-2 \| jq -r 'select(.ms > 1000) \| [.ms, .route] \| @tsv' \| sort -rn` |
| Use changed settings or secrets                  | `sh infra/deploy.sh`                                                                                                                     |
| Use a changed `CLOSED_PATHS` or `ADMIN_NETWORKS` | `sh infra/stack.sh production up -d --no-deps caddy` (one second of pause)                                                               |
| Let a new owner into the console                 | `sh infra/stack.sh production exec server-1 game create-admin NAME@EXAMPLE.COM`                                                          |
| Check that every player's money adds up          | `sh infra/stack.sh production exec server-1 game reconcile`                                                                              |
| Write to a parent again who takes back a yes      | `sh infra/stack.sh production exec server-1 game second-letter NAME@EXAMPLE.COM` ([when](../docs/legal/SAFETY_CONCEPT.md#a-parent-wants-to-delete)) |
| Show what a parent has agreed to ("I never agreed") | `sh infra/stack.sh production exec server-1 game consent-proof NAME@EXAMPLE.COM` ([when](../docs/legal/SAFETY_CONCEPT.md#a-parent-wants-to-delete)) |
| Take a dangerous place out of the game           | `sh infra/stack.sh production exec server-1 game quiet add LATITUDE LONGITUDE METRES WHY` ([how](#a-wrong-or-dangerous-place-on-the-map))|
| Ask the database                                 | `sh infra/stack.sh production exec db psql -U postgres -d mirabrilla`                                                                    |

## New version, and the way back

**First the server, then the app in the stores.** A new app looks for the models of its new creatures on the server. An old app gets along with a newer server.

1. Read the release notes. Try the version on staging:

   ```bash
   git fetch --tags && git checkout v1.2.0
   nano infra/staging.env                     # SERVER_IMAGE=ghcr.io/OWNER/REPO/server:1.2.0
   sh infra/stack.sh staging up -d --wait
   # from your laptop, because the machine has no Node:
   node infra/smoke.mjs https://staging.example.com --register --packs KEY --replaces https://play.example.com
   ```

   `KEY` is the repository variable `ASSET_PUBLIC_KEY`. With it, the test also wants the models of all later globes and festivals: they are inside the image that GitHub has published.

   `--replaces` asks whether phones will take these models after those that production has now. They refuse a list that is older than theirs, and no alarm tells you: new creatures would stay eggs. It happens when a repair,
   v1.2.1, has overtaken v1.3.0 while that one was waiting on staging. Does v1.3.0 have the repair in it as well? Then let GitHub build it again with a new number: `git tag v1.3.1 v1.3.0 && git push origin v1.3.1`.
   It also says how many files are new for them, and how many megabytes. That has to fit to what the release notes tell: 20 MB for a new globe, nothing for a repair of the server. Are **all** files new although nobody has touched the creatures? Then GitHub could not read the image of the last
   version (a yellow note on the page of the run), and every family would load everything again over its mobile connection: look for the reason, then build again with a new number.

2. Production:

   ```bash
   git fetch --tags && git checkout v1.2.0
   sh infra/deploy.sh ghcr.io/OWNER/REPO/server:1.2.0
   sh infra/check.sh
   node infra/smoke.mjs https://play.example.com --packs KEY      # from your laptop
   ```

   Both long lines, with the right names and the key, stand on the page of the run on GitHub.

3. Way back: the same with the old number. `deploy.sh` prints the command.

   **The models go back as well**, because they are inside the image. `smoke.mjs` shows the version of their list and when it was made. Is it the same version as before the way back? Then nobody notices. That is so whenever no creature and no thing has changed in between, because GitHub
   takes every model that has not changed out of the image of the last version, byte for byte. (The log of _Models and sounds → Create_ says how many. The page of the run warns when it could not read that image: then all families load everything once more.) Is it another one?
   Then every phone that has seen the newer list refuses the older one, on purpose: nobody shall bring old files back. It keeps the creatures that it has, but new globes and festivals wait as eggs. So publish the repaired version
   **within days**: its list is the newest again, and phones look for it every six hours and whenever the app starts.

`deploy.sh` makes a backup, brings the database up to date, then changes one server after the other. A wrong setting or a bad change of the database stops it before any server is touched.
When a new server does not become healthy, it shows why and brings back the old version by itself.

| Measured with two real servers and five families that never stop, on a very busy test machine | Requests | "Try again" | Slowest answer |
| --------------------------------------------------------------------------------------------- | -------- | ----------- | -------------- |
| Three new versions, one after the other, 20 seconds each                                      | 4,305    | 3           | 5.3 s          |
| A version that crashes. After 34 seconds the old one was back by itself                       | 1,594    | 3           | 3.3 s          |
| A change of the database that takes 200 seconds                                               | 235      | 0           | 0.3 s          |

Now and then a single request hears "try again". The app does that by itself.
Did the release notes name a `compose.*.yml` file? Then also run `sh infra/stack.sh production up -d --wait` (a pause of some seconds).

## Changes of the database

`deploy.sh` brings the database up to date before it touches a server: all new files of `apps/server/src/db/migrations` in one step, **all or nothing**. If one fails, nothing
has changed and the old version goes on. (Without `deploy.sh`, the first server that starts does it.)

For people who write migrations:

- **The version before must be able to live with the new tables.** For some seconds both run side by side, and it is our way back.

  | You want to      | In this release                                  | In the next release |
  | ---------------- | ------------------------------------------------ | ------------------- |
  | Add something    | Add it, with a default or allowed to be empty    | -                   |
  | Remove something | Stop using it                                    | Delete it           |
  | Rename something | Add the new one, write both, copy the old values | Delete the old one  |

- Never change a migration that was released. The server compares checksums and refuses to start.
- It may take its time, but a table that it changes is locked until the end, and families wait. When it cannot get a table within 10 seconds, it gives up.
  Copying millions of rows is work for a job (`apps/server/src/jobs`), not for a migration.
- There is no "down". A bad migration is repaired by the next one, or by the backup that `deploy.sh` made a minute before. Then everything since that minute is lost.

## Backups and restore

|                       |                                                                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| When                  | Every 6 hours, and before every new version                                                                                                                   |
| What                  | The whole database, except values that live for minutes                                                                                                       |
| Encrypted             | With [age](https://age-encryption.org) and a public key. The private key is **only in the vault**: who steals the server cannot read old backups              |
| Kept                  | Two days everything, then one a day, 14 days in all. A deleted family waits 14 days and is then at most 14 days in backups: 28 of the 30 days that we promise |
| **Not** in the backup | Settings, `operator.env` and secrets → vault. **Maps** → one `.tar` for each country, on the machine with the backups ([2.5](../docs/DEPLOYMENT.md#2-staging-in-one-evening), step 4). Certificates → come again by themselves                                                                                |
| You can lose          | The last 6 hours. `BACKUP_EVERY_HOURS=1` costs nothing. Even less: [a provider's database](#more-players)                                                     |

**A copy on another machine.** A backup on the same disk dies with the disk. The second machine **fetches** the files, so nobody on the server can delete them there:

```cron
# crontab of the second machine, for example a small one at another company
40 * * * * rsync -a --ignore-existing copy@play.example.com:/srv/mirabrilla/infra/backups/production/ /backup/ && find /backup -name 'mirabrilla-*' -mtime +14 -delete
```

**Drill, every three months, by a different person each time.** On your own computer, with the key from the vault:

```bash
sh infra/backup/drill.sh mirabrilla-20261224T031700Z.dump.age backup-private-key.txt
```

It restores into a throwaway database, compares the number of rows and a checksum of every table with the list from the day of the backup, and shows the number of families.
Nothing else is touched. No drill, no backup.

**Restore in production**

```bash
nano infra/secrets/production/backup_private_key                           # the key from the vault
sh infra/stack.sh production run --rm restore list
sh infra/stack.sh production run --rm restore restore mirabrilla-....dump.age mirabrilla_new
sh infra/stack.sh production stop server-1 server-2                        # the pause begins
sh infra/stack.sh production run --rm restore forget mirabrilla_new        # what has happened since the backup? Look at the numbers
sh infra/stack.sh production run --rm restore forget mirabrilla_new yes    # the same happens in the restored database
sh infra/stack.sh production run --rm restore switch mirabrilla_new
sh infra/stack.sh production up -d --wait                                  # the pause ends
: > infra/secrets/production/backup_private_key                            # take the key away again
```

Nothing is final before `switch`. Something goes wrong, or you are not sure? `sh infra/stack.sh production up -d --wait`, and the game goes on as before. Then begin again with another new name, `mirabrilla_new2`.
Even after the `switch` there is a way back: stop the two servers, `run --rm restore switch mirabrilla_before_…` (`switch` has said the name), `up -d --wait`.

- **`forget` has nobody to ask** because the live database is lost or empty: leave both lines with `forget` out, and close the game before you open it: [what to do by hand](../docs/DEPLOYMENT.md#after-a-restored-backup).
- **`forget` misses a column or a table:** the backup was made before the last new version. Bring the restored database up to date, then go on with `forget`. The version before can live with it, too:

  ```bash
  sh infra/stack.sh production run --rm --no-deps -e DATABASE_URL=postgres://mirabrilla@db:5432/mirabrilla_new server-1 migrate
  ```

- `forget` asks the live database, which is still there, what has happened since the backup, and does the same in the restored one:
  - Whoever deleted the account leaves here, too: that is our promise. Whoever has confirmed the address since then stays confirmed.
  - **A pause** begins, changes or ends here as well, with its reason and its lines in the log. Nobody gets a second letter.
  - **A password** that is new counts, and one that we have forgotten because a stranger knew it stays forgotten.
  - **A phone** that was logged out stays out, also a single one that was stolen. Whoever has logged in since the backup does it once more, and a child's phone needs a new code for that.
  - **A code for another phone, and a link in a letter,** that was used or taken back does not work a second time. Letters from after the backup have links that nobody knows any more: ask for another one.
  - **Friendships** that have ended and requests that got a no do not come back, and the presents and trades on the way between the two go with them. The support team still sees who ended what.
- Without `yes` it only counts. Is one of the numbers far too high? Then the live database is broken: **do not say yes**, and ask the families that write to us.
- **What `forget` does not know yet** ([T-142](../tasks/T-142-let-a-restored-backup-open-no-door-that-was-closed.md)): the team of the console and a new mail address.
  So after a restore open the console first, page *Staff*, and switch off again whoever was switched off since the backup.
  What somebody has set for everybody since then is gone, too: look at the page *Live*, and at `game quiet list` for [places that are not safe](#a-wrong-or-dangerous-place-on-the-map).
- Everything since the backup is gone, also purchases. Look into the two store consoles and give them again: console → Grants.
- The former database is still there as `mirabrilla_before_…`. Delete it within 14 days: `sh infra/stack.sh production exec db dropdb --username=postgres --interactive mirabrilla_before_…`.

## Keys

One file per key in `infra/secrets/production/`. After every change: `sh infra/deploy.sh`, and the new key into the vault.

| Key                                                           | What for                                               | Lost                                                                     | Read by a stranger                                                                                                                                      |
| ------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data_keys`                                                   | Encrypts mail addresses, family names, receipts        | Unreadable **for ever**                                                  | Change it, see below                                                                                                                                    |
| `password_peppers`                                            | Is mixed into every password                           | Everybody needs "forgot password"                                        | New one in front. The old one stays until everybody has logged in again                                                                                 |
| `lookup_key`                                                  | Finds an account by its mail address                   | Nobody can log in until somebody writes a repair tool. There is none yet | Cannot be changed yet, for the same reason. Together with the database, a stranger can test whether an address is in it                                 |
| `backup_public_key`                                           | Encrypts the backups. Its private half is in the vault | Old backups unreadable                                                   | New pair ([3.5](../docs/DEPLOYMENT.md#35-keys-that-you-make-yourself)). Keep the old half for 14 days, and delete the copies that the stranger may have |
| `db_password`                                                 | Servers and backups open the database                  | Set a new one                                                            | See below                                                                                                                                               |
| `db_admin_password`                                           | You and the restore open the database                  | Set a new one                                                            | `ALTER ROLE postgres …`, as below                                                                                                                       |
| `smtp_url`, `apple_api_private_key`, `google_service_account` | The outside world                                      | Make a new one there                                                     | New one there, change the file, deploy, delete the old one there                                                                                        |
| Upload key of Android (vault, GitHub)                         | Signs our uploads                                      | Google replaces it in about two days                                     | The same                                                                                                                                                |
| `ASSET_SIGNING_KEY` (vault, GitHub)                           | Signs the list of models                               | New pair, then a new server and new apps. Old apps get no more globes    | The same, without hurry: phones load only from our server. How: [3.5](../docs/DEPLOYMENT.md#35-keys-that-you-make-yourself)                             |

**A new key for the data**, in three steps, because two servers run at the same time. Families notice nothing.

```bash
keys=infra/secrets/production/data_keys

# 1. Both servers learn the new key, but do not use it yet
printf ',%s:%s' "d$(date -u +%Y%m%d)" "$(openssl rand -base64 32)" >> $keys
sh infra/deploy.sh

# 2. It moves to the front: from now on everything is written with it
sed -E -i 's/^(.*),([^,]+)$/\2,\1/' $keys
sh infra/deploy.sh

# 3. Wait until the job "data keys" (console → Overview) says "0 left". It does 500 rows of every table per hour.
#    Only then the old key goes
sed -E -i 's/,[^,]+$//' $keys
sh infra/deploy.sh
```

Keep the old key in the vault for 14 more days: older backups need it. `password_peppers` works in the same way, but without step 3.

**A new password for the database**

```bash
new=$(openssl rand -hex 24)
sh infra/stack.sh production exec -T db psql -U postgres -c "ALTER ROLE mirabrilla PASSWORD '$new'"
printf %s "$new" > infra/secrets/production/db_password
sh infra/deploy.sh
```

**Log everybody out**, for example after a leak. Nothing is lost; everybody has to log in again, children with a new code from a grown-up, colleagues in the console too.

```bash
sh infra/stack.sh production exec -T db psql -U postgres -d mirabrilla -c 'DELETE FROM sessions; DELETE FROM staff_sessions'
sh infra/deploy.sh          # also ends the lines that are open right now
```

## Alarms

`check.sh` runs every five minutes (cron line in [DEPLOYMENT.md, 6.3](../docs/DEPLOYMENT.md#63-the-first-start)). When all is well it calls `CHECK_PING_URL`. When the call stays away,
the service behind that address writes to you. So you also hear about a machine that is dead. What is wrong, that letter does not say: `sh infra/check.sh` on the machine does.

| Alarm                        | What it means                                                                                      | First step                                           |
| ---------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `container … is not healthy` | Crashed, or cannot reach the database. For `backup`: the newest backup is more than two hours late | The command in the message shows the reason          |
| `… does not answer`          | Nobody can reach us from outside                                                                   | Address at the domain seller, firewall, `logs caddy` |
| `the certificate ends …`     | Caddy could not renew it for days                                                                  | `logs caddy`. Ports 80 and 443 must be open          |
| `the disk is … % full`       | At 100 % the database stops                                                                        | `docker system df`, then `docker image prune -a`     |
| `the server has no models …` | The image was built by hand, without them, or its list is damaged. Later globes stand full of eggs | `deploy.sh` with a version that GitHub has published |
| `the folder with the maps is empty …` | Every new family plays in a meadow without streets. Who has a map keeps it                | Copy the maps into the server again: [Moving](#moving-to-another-machine), step 5 |

Look at these **once a week** in the console, page Overview:

| Look at    | Think about it when                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| Jobs       | One is red, or has not run for a day. `mail`: families wait for their links. `orders`, `refunds`: money. `deletions`, `unconfirmed`: a day that we have promised to a family |
| Numbers    | Fewer families come back than last week                                                                 |
| Risk queue | It grows                                                                                                |
| Orders     | "Paid" but not "delivered" for more than an hour                                                        |

Logs are one JSON object per line. They hold the route pattern, status, milliseconds and a shortened network, never a name, an address or a place. They live at most a week
([why](../docs/DEPLOYMENT.md#63-the-first-start)); do not copy them to another service without asking a lawyer.
The server has no address for metrics. `/metrics` is closed at the front door, so that nobody opens one by accident.

## More players

Take the first line that helps. Look before and after: `docker stats`, and the slow requests from the table above.

| Step                     | When                                                                             | How                                                                                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. A bigger machine      | Processor above 60 % in the afternoon, or the database reads a lot from the disk | Rent it, [move](#moving-to-another-machine). `DB_MEMORY=4G`, `DB_SHARED_BUFFERS=1GB`                                                                                 |
| 2. More server processes | One process is at 100 % of one processor                                         | In `compose.production.yml` copy `server-2` to `server-3` and add it to `SERVERS`. `up -d --wait`. Up to 8: each one opens 11 of the 100 connections of the database |
| 3. A provider's database | Six lost hours are too many, or you want to sleep                                | Below                                                                                                                                                                |
| 4. Models from elsewhere | The line is full on the day of an update                                         | Copy them to a CDN in the EU, [below](#models-from-elsewhere). They are signed, so a stranger cannot change them |

Server processes keep nothing for themselves; they tell each other news through PostgreSQL. Only people who play together at this moment have to meet in the same process:
Caddy sends all open lines to the first healthy one. When this one process is not enough for the open lines, a change in the server is needed.

**Moving to a provider's database.** It should offer _point-in-time recovery_, stand in the EU near your machine and come with an agreement of Art. 28 GDPR. Same main version of
PostgreSQL as in `compose.base.yml`. A pooler between must work in _session_ mode, because the servers listen to news.

1. At the provider: role `mirabrilla` with the password from `infra/secrets/production/db_password`, and an **empty** database `mirabrilla` that belongs to it.
2. Save the certificate of the provider's authority as `infra/secrets/production/db_ca`.
3. The move. In the rehearsal it took 24 seconds:

   ```bash
   nano infra/secrets/production/backup_private_key         # the key from the vault
   sh infra/stack.sh production stop server-1 server-2      # the pause begins
   sh infra/stack.sh production exec backup backup run      # says the name of the file
   nano infra/production.env                                # DB_HOST=db.provider.example
   sh infra/stack.sh production run --rm restore restore mirabrilla-....dump.age mirabrilla
   sh infra/stack.sh production up -d --wait --remove-orphans
   : > infra/secrets/production/backup_private_key
   ```

4. Two weeks later delete the old data: `docker volume rm mirabrilla_db-data`.

Our own encrypted backups go on, as a copy that does not belong to the provider. A restore is then done with the provider's tools, and those do not know `forget`: whoever has left
since that moment would be back, whoever has confirmed an address since then would lose the account after 14 days, and whoever was paused would play again. So let the provider restore into a **new** database on the
same server and run `forget` before the switch, as [above](#backups-and-restore). If it can only turn back the whole server, restore our own backup into a new database instead.

### Models from elsewhere

The files are inside the image of the server. A CDN gets them without folders, each one **named like its SHA-256**; the list itself still comes from our server.

```bash
rm -rf models cdn && mkdir cdn
docker create --name models ghcr.io/OWNER/REPO/server:1.2.0 && docker cp models:/app/build/assets models && docker rm models
jq -r '.payload | fromjson | .packs[].files[] | "\(.sha256) \(.path)"' models/manifest.json |
  while read -r name path; do cp "models/$path" "cdn/$name"; done
```

Upload `cdn`, then build the app with `EXPO_PUBLIC_ASSETS_URL=https://cdn.example.com`. From then on do this **before** every new version of the server starts, and never delete the old files: phones use a list for up to six hours.

## When something is wrong

| You see                                   | Probably                                          | Do                                                                                                             |
| ----------------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Server restarts again and again           | A setting is missing                              | `logs --tail 20 server-1` names it                                                                             |
| `The database cannot be reached`          | Database down, or a new password only on one side | `ps`, `logs db`. Password: [above](#keys)                                                                      |
| `… was changed after it had been applied` | Somebody edited an old migration                  | Go back to the released version                                                                                |
| `No data key with id …`                   | A key was removed too early                       | Put it back from the vault, at the **end** of `data_keys`                                                      |
| Everybody hears "the clock is wrong"      | The clock of the machine                          | `timedatectl`: is the time synchronised?                                                                       |
| No mails                                  | The mail provider refuses                         | Console → Overview → job `mail`, then `logs server-1 \| grep mail`. Nothing is lost: it tries for almost a day |
| A meadow instead of streets, in one town  | Nobody has made this square: its country is not open, or the town lies at the border | [Make it](../docs/DEPLOYMENT.md#2-staging-in-one-evening) (2.5, _Whole countries_). `logs server-1 server-2 \| grep 'without a map'` shows that it happens, on purpose never where. Known towns go on |
| The same with `ATLAS_PROVIDER=overpass`   | The map service is off or still reading           | `sh infra/stack.sh staging --profile maps up -d`, `logs maps`. Known towns go on                               |
| Eggs instead of creatures, for everybody  | No models, or none that the apps take             | From your laptop: `node infra/smoke.mjs https://play.example.com --packs KEY` says which. "All well"? Then the list is older than the one that phones know ([why, and what to do](#new-version-and-the-way-back)), or the app is newer than the server, or it was built with another key |
| Eggs instead of creatures, on one phone   | The phone is full, or was offline                 | It tries again every minute while the app is open. A globe needs 70 MB of free space                           |
| Purchases hang                            | A store is down, or a key has expired             | `logs server-1 server-2 \| grep 'has to wait'` says which store and why. Nothing is lost: the phones ask again every minute while the app is open, and Google repeats its message. A new key: [above](#keys) |
| `was not told about a delivery` in the log | Google does not answer, or our key there has expired | The families have what they bought, and the server tells Google again every five minutes. **But it must work within three days**: then Google gives the money back, and what they bought is gone again. A new key: [above](#keys) |
| Job `orders`: `Paid but not delivered`    | A mistake of ours: the money is there, the content is not | `logs server-1 server-2 \| grep 'could not be delivered'` names the order and the reason. Since a new version? [Back to the last one](#new-version-and-the-way-back). Otherwise the program needs a repair. Then it is delivered by itself within five minutes. Google gives the money back after three days without a delivery, for Apple the server tries for 30 days |
| Job `refunds`: `Refunds not looked through` | This store does not answer, or a key has expired | `logs server-1 server-2 \| grep 'not looked through'` says why. Mended within three days, nothing is lost        |
| Job `refunds`: `Refunds not booked`       | A mistake of ours: the money went back, the content is still there | `logs server-1 server-2 \| grep 'could not be booked'` names the order and the reason. No family loses anything by it, so it can wait until the morning. The server tries again twice a day, for three days |
| `integrity service is not reachable` in the log | Google does not answer, our key there has expired, or the free checks of today are used up (`answered 429`) | Phones with Android are asked to wait when they buy, trade or give something; new families still come in. It ends as soon as Google answers. More checks: [DEPLOYMENT.md, 3.3](../docs/DEPLOYMENT.md#33-google). A new key: [above](#keys) |
| Somebody attacks                          | -                                                 | [Emergency switches](../docs/DEPLOYMENT.md#8-emergency-switches), first `CLOSED_PATHS`                         |
| Everything is broken                      | -                                                 | `sh infra/deploy.sh` with the last good version. Then the restore above                                        |

## A wrong or dangerous place on the map

A bank that has broken away, a playground that is now a building site, a wasp nest. **First take it out of the game, then repair the map.** Out there people can still walk to it: only nobody calls them there any more.

**1. Take it out of the game: one line, on all phones within a day.**

```bash
sh infra/stack.sh production exec server-1 game quiet add LATITUDE LONGITUDE METRES WHY [UNTIL]
# for example the pond in a park of Greenwich, 60 metres around, until the end of June:
sh infra/stack.sh production exec server-1 game quiet add 51.47781 -0.00148 60 water 2027-06-30
```

- Latitude and longitude stand in the address of the page at [openstreetmap.org](https://www.openstreetmap.org). After `add` open the link that it prints: is the pin right? If not, `quiet remove ID` and again.
- `METRES`, 10 to 300: how far the danger reaches. A creature can be greeted from 45 m away, so nobody has to come closer than the edge.
- `WHY`: `building`, `water`, `traffic`, `animals`, `crowd`, `private` or `other`. There is no room for a name or a story, on purpose: who told us stands nowhere.
- `UNTIL` is the last day. Without it: one year.
- `game quiet list` shows all of them and marks what ends within 30 days. `game quiet remove ID` takes one back, also within a day.

What happens then: a server keeps a square for an hour, and a phone asks for a newer one once a day, when the app is opened and no walk is running. A phone that stays closed or without network has the old map until then.

**Does it have to be faster?** Nothing at the server is: phones play on without it. Do not close `/v1/atlas/*` for this, it would also keep the new map from them. Write to the families nearby that you know:
on their own phone they take the place out at once, _How shall we walk?_ → _Is a place here not safe?_

**2. Repair the map, if it is wrong.** Correct the place at [openstreetmap.org](https://www.openstreetmap.org/fixthemap). Most of the time that is all: the maps are made again
[every half year](../docs/DEPLOYMENT.md#2-staging-in-one-evening), the place stays quiet until then, and phones that have the old map get the new one within a day after it is on the server.

Does it have to be sooner? Then make this one square again, on another machine as in [DEPLOYMENT.md, 2.5](../docs/DEPLOYMENT.md#2-staging-in-one-evening), _Whole countries_.

1. Which square is it? `quiet add` has printed it, for example `12/2047/1362`.
2. Unpack the maps of this country there, and take the square out. **Never on the server:** it does not get a new one by itself, and the families of this town would have no streets.

   ```bash
   mkdir -p infra/maps/great-britain && tar -C infra/maps/great-britain -xf great-britain.tar
   rm infra/maps/great-britain/12/2047/1362.json.gz
   ```

3. Then steps 2 to 4 of that section. The outline and the long line are the same as the first time, so only this square is made. As extract the region around the place is enough, when it does not end close
   to it: a square that lies on the border of an extract is only half full. And it has to be newer than the correction: Geofabrik has a new one every day. At the end `sh infra/deploy.sh`, because the servers remember what they had.
4. Is the new map right? Then `game quiet remove ID`.

On staging, with `ATLAS_PROVIDER=overpass`, the server makes the square itself as soon as the old one is gone, if the map service runs:

```bash
sh infra/stack.sh staging exec server sh -c 'rm -f /data/atlas/*/12/2047/1362.json.gz'
sh infra/stack.sh staging restart server
```

**Never** switch to `ATLAS_PROVIDER=synthetic`: the live map would lead people through an invented town, across real streets.

## Moving to another machine

Also the plan for the day on which the machine is gone.

1. New machine as in [DEPLOYMENT.md, 6.1 to 6.3](../docs/DEPLOYMENT.md#6-production), but take `infra/production.env`, `infra/operator.env` and `infra/secrets/production/` **from the vault**.
2. Copy the newest `.dump.age` and its `.list` file into `infra/backups/production/`.
3. `sh infra/stack.sh production up -d --wait`. The game starts with an empty database.
4. [Restore](#backups-and-restore), without `forget`: the empty database does not know who has left. It does not know either who has confirmed the address after the backup. So
   `restore` gives everybody who has not 14 new days before the address is forgotten; these parents need a new link before they can add a child or buy something.
   And it does not know who has changed their mind: a family that chose "Keep my account" after the backup is still deleted on the day in its letter, unless somebody chooses it again.
   Pauses, forgotten passwords and ends of friendships since the backup are missing, too: write `CLOSED_PATHS=/v1/*` into `infra/production.env` now, so that only the console opens in
   step 6, and do them again by hand before you open the game: [DEPLOYMENT.md, 8](../docs/DEPLOYMENT.md#after-a-restored-backup).
5. The maps. They are in no backup, but their `.tar` files lie on the machine with the backups. Fetch them, and for each country:

   ```bash
   sh infra/stack.sh production exec -T server-1 sh -c "mkdir -p /data/maps && tar -xf - -C /data/maps" <ireland.tar
   ```

6. Change the address at the domain seller. Caddy fetches the certificate when the name points to the new machine.
7. `sh infra/check.sh`, cron lines, second machine for the backups.

Planned move? Stop the old servers before the last backup, so that nothing is played twice.
