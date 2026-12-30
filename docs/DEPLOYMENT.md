# From your laptop to both stores

The owner's path, in the right order. Daily work after the launch (new versions, backups, keys, alarms, more players) is in
[`infra/README.md`](../infra/README.md).

| Step | Your time | What you have afterwards |
| --- | --- | --- |
| [1. Laptop](#1-everything-on-your-laptop) | 20 minutes | The whole game with an invented town and pretend payments |
| [2. Staging](#2-staging-in-one-evening) | One evening | A real address for your test phones |
| [3. Accounts](#3-accounts-and-credentials) | Two days, and weeks of waiting | Everything that must belong to a person or a company |
| [4. Apps](#4-build-and-submit-the-apps) | One day | Signed apps in TestFlight and on Google's internal track |
| [5. Products](#5-products-in-the-stores) | One hour | The things that grown-ups can buy |
| [6. Production](#6-production) | One evening | The real server |
| [6.5 First families](#65-the-first-families) | Two evenings, days of waiting | Eight families with a test version on their phones |
| [7. Launch](#7-launch-checklist) | One day | A quiet launch |
| [8. Emergency switches](#8-emergency-switches) | One minute each | A calm evening |

**Start these today, because they take longest:**

- [ ] The **default branch** at GitHub: _Settings → General → Default branch_ → `claude/hopeful-lamport-b1xenn` ([T-160](../tasks/T-160-make-this-project-the-front-page-on-github.md)). Until then a clone
      brings the demo of 2020, and no workflow has the button _Run workflow_. Every `--branch` below is for the time before.
- [ ] Company account? Ask for the free **D-U-N-S number**. It [can take 30 days or more][play-types]. [Apple][enroll] and Google both want it.
- [ ] Personal Google account, opened after 13 November 2023? Find **12 testers** who stay in a closed test for [14 days in a row][play-testers].
      Before that, Google does not let you go to production.
- [ ] A **business address**. The stores show the address of a seller to everybody ([Apple in the EU][apple-trader],
      [store notes](store/README.md#4-settings-of-the-store-pages)). Do not use your home.
- [ ] A **lawyer** for the names (task T-001), the [legal texts](legal/README.md) and the question whether you are a "trader" in the EU.

### What it costs

Nobody has asked for an offer yet. Ask with these sizes, and write your own prices into the vault.

| How often | What | Price |
| --- | --- | --- |
| Every month | Machine for staging: 2 processors, 4 GB of memory, 40 GB of disk. In the EU for families in the EU | Ask for an offer |
| Every month | Machine for production: 4 processors, 8 GB, 80 GB | Ask for an offer |
| Every month | A small Linux machine at **another** company that fetches the backups and keeps the maps. How big the maps are nobody knows yet (2.5) | Ask for an offer |
| Every month | Mail sender, and the alarm when the server is dead (3.6) | Ask for an offer. Both kinds often have a free plan: does it come with the agreement of Art. 28? |
| Every year | Domain. A business address | Ask for an offer |
| Every year | Apple's membership | [99 USD][apple-fee], read on 30 December 2026 |
| Twice a year, for some days | Machine for the maps: 4 processors, 16 GB, 200 GB (2.5) | Ask for an offer |
| Once | Google's account | [25 USD][play-start], seen on 30 December 2026 in a search result |
| Once, before the first families | Lawyer, insurance ([T-119](../tasks/T-119-settle-what-only-the-owner-can-settle.md), D) | Ask for an offer |
| Of every sale | Share of the stores | Apple: 15 % after you have asked for it, 30 % otherwise (line 10 in [3.2](#32-apple)). Google, when it takes the payment: 15 % in the EEA, the UK and the US ([page][play-fees]); 15 % elsewhere only after the terms of an _Account Group_ ([seen in a search result][play-share]) |

## 1. Everything on your laptop

You need [Node](https://nodejs.org) 22.12 or newer, Git and ffmpeg. For 1.2 and everything after it also [Docker](https://docs.docker.com/get-started/get-docker/).
On Windows everything runs inside of [WSL](https://learn.microsoft.com/windows/wsl/install).

**1.1 The game, for people who work on it**

```bash
git clone --branch claude/hopeful-lamport-b1xenn https://github.com/OWNER/REPO.git mirabrilla && cd mirabrilla
npm ci                            # its advice "npm audit fix --force" would break the app
npx playwright install chromium   # the browser that draws the models
npm run assets                    # 3D models and sounds: five minutes the first time, quick afterwards
npm run dev                       # stays open. No account needed; Ctrl+C stops it
```

The game is at http://localhost:8081, the console at http://localhost:5173 ([how to get in](../README.md#run-it-on-your-computer)).

**1.2 The real server with a real database, as in the tests**

Stop `npm run dev` first (Ctrl+C), both use the port 8787.

```bash
docker compose -f infra/compose.test.yml up -d --build --wait
node infra/smoke.mjs http://localhost:8787 --register
docker compose -f infra/compose.test.yml down
```

`smoke.mjs` registers an invented family, plays the first steps, tries two attacks and deletes the family again. Everything has to say `ok`.

**1.3 On your own phone**

_An Android phone without a computer, five minutes._ GitHub builds the real app and keeps it for 90 days:

1. Open this project on github.com in the browser of the phone and sign in. Without an account at GitHub there is nothing to download.
2. _Actions → Native apps_, then _Status → success_ above the list. Without that you see hundreds of grey runs that have built nothing. Open the first one, and at its end _Artifacts → mirabrilla-android_.
3. Unpack the file on the phone and open the `.apk` that lies in it. The phone asks whether the browser may install apps: allow it, and take that back afterwards. It may also warn because it does not know who made this app.
   If it refuses altogether, because Google wants to know every maker in your country, a computer with a cable still can: `adb install app-release.apk`.
   _App not installed_ on one of the cheapest phones: its Android has 32 bit, and this app is only for those with 64. Apps that you build yourself are for both.
4. This app has no server. Everybody plays as a guest, with what lies inside of it: the first globe with its friends, _Steps_ and _From the sofa_, but no family, no shop and no real streets.
5. A newer one from GitHub goes over it, and what was played stays. The app from a store cannot be installed over it, because it has another signature: remove this one first. What was played in it is gone then.

_An iPhone, or an app with a server._ You need a cable and a Mac with Xcode (iPhone) or Android Studio (Android), and phone and laptop in the same Wi-Fi. 1.1 has made the models.

```bash
npm run dev -- server                                   # stays open. The rest in a second window
cd apps/mobile
export APP_VARIANT=development                          # own name and icon place, next to the app from the store
export EXPO_PUBLIC_API_URL=http://192.168.0.10:8787     # the address of your laptop
npx expo run:ios --device        # or: npx expo run:android --device
```

**Do not walk with the _live map_ yet.** This server draws an invented town, and its paths lead across real streets. _Steps_ and _From the sofa_ are fine. Real maps: 2.5.

Which app is good for what, and what to look at with a phone in the hand: [the app on a real phone](../apps/mobile/README.md).

## 2. Staging in one evening

Staging is a small production: same containers, same database, same backups. Only the payments are pretended and no mail leaves the machine.

**2.1 Try it on your laptop (15 minutes)**

```bash
docker build -f infra/docker/server.Dockerfile -t mirabrilla-server .
sh infra/setup.sh staging         # makes infra/staging.env and random secrets in infra/secrets/staging
sh infra/stack.sh staging up -d --wait
node infra/smoke.mjs http://localhost --register --mail http://localhost:8025
```

| Address                  | What                                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------- |
| http://localhost/healthz | The server: `{"ok":true,...}`                                                                                   |
| http://localhost/admin/  | The console. First account: step 2.4                                                                            |
| http://localhost:8025    | Every mail that the server wanted to send. Their links begin with `https`: on your laptop change that to `http` |

Ports 80 or 8025 already taken? Change `HTTP_PORT` and `MAIL_PORT` in `infra/staging.env`. Stop everything with `sh infra/stack.sh staging down`, delete all data with
`sh infra/stack.sh staging down --volumes`. A family with some days of play behind it, to look at: `sh infra/stack.sh staging exec server game seed-demo`.

**2.2 Put it on a rented machine**

1. Rent a Linux machine with 2 processors, 4 GB of memory and 40 GB of disk. For families in the EU choose a company and a data centre in the EU, and
   **sign its data processing agreement** (Art. 28 GDPR; a lawyer checks it).
2. Log in with a key, not with a password. Install [Docker](https://docs.docker.com/engine/install/), Git and `jq`, and switch on automatic security updates.
3. Open only the ports 22, 80 and 443 in the firewall **of the hosting company**. A firewall on the machine is not enough: Docker opens its ports
   [in front of `ufw`](https://docs.docker.com/engine/network/packet-filtering-firewalls/). Our files publish only 80 and 443 to the outside.
4. At the seller of your domain, add an `A` record `staging.example.com` with the address of the machine (and `AAAA` for IPv6).
5. On the machine. From here on **always as the same person**: `root`, or your own name when it is in the group `docker`. Whoever is not `root` first makes the folder:
   `sudo install -d -o "$USER" /srv/mirabrilla`

   ```bash
   git clone --branch claude/hopeful-lamport-b1xenn https://github.com/OWNER/REPO.git /srv/mirabrilla && cd /srv/mirabrilla && mkdir -p build
   ```

   **On your laptop**, in the folder of the project: the models of the later globes, made by `npm run assets` (1.1). Without them everybody sees eggs from the second globe on, and nothing complains.

   ```bash
   scp -r build/assets you@staging.example.com:/srv/mirabrilla/build/
   ```

   On the machine again:

   ```bash
   docker build -f infra/docker/server.Dockerfile -t mirabrilla-server .
   sh infra/setup.sh staging
   nano infra/staging.env
   ```

   | Line in `infra/staging.env` | Value                                                                                                      |
   | --------------------------- | ---------------------------------------------------------------------------------------------------------- |
   | `DOMAIN`                    | `staging.example.com`                                                                                      |
   | `SITE_ADDRESS`              | empty. Then Caddy fetches the certificate by itself                                                        |
   | `ADMIN_NETWORKS`            | the address of your home or VPN, for example `203.0.113.7/32`. Everybody else sees "not found" at `/admin` |

   The machine knows the address of your home: `echo $SSH_CLIENT` begins with it. At most homes it changes now and then, and then you see "not found" as well. Write the new one into the same line, then
   `sh infra/stack.sh staging up -d --no-deps caddy`. An address with colons gets `/64` behind it instead of `/32`.

6. Start and test it:

   ```bash
   sh infra/stack.sh staging up -d --wait
   sh infra/check.sh staging
   ```

7. Read the mails through a tunnel: `ssh -L 8025:localhost:8025 you@staging.example.com`, then open http://localhost:8025.

**2.3 A test app that talks to staging**

```bash
cd apps/mobile                     # on the laptop that made the models of the server (2.2, step 5): an app only trusts the key of its own models
export APP_VARIANT=development EXPO_PUBLIC_API_URL=https://staging.example.com EXPO_PUBLIC_STORE=sandbox
npx expo run:ios --device --configuration Release      # or: npx expo run:android --device --variant release
```

Apps that you build yourself have no proof of Apple or Google that belongs to the real app. Staging notes that and lets them in (`INTEGRITY_MODE=monitor`); production would not.

**Eggs instead of creatures from the second globe on?** The models lie in the image of the server, and an app only trusts the key that it was built with. So: copy the folder from the computer that has built the
app (2.2, step 5), build the image and start it again. Staging runs an image from GitHub (6.2)? Then build the app with the key of the releases, as in [way B](#way-b-your-computer).

**2.4 The first account for the console**

```bash
sh infra/stack.sh staging exec server game create-admin you@example.com          # production: exec server-1
```

It prints a one-time password that is good for seven days; its dashes and capital letters do not matter. Log in at `/admin/`, choose your own password, scan the code with an authenticator
app and keep the ten recovery codes on paper. A new phone later: page _My account_, _Link another phone_, which asks for your password. Everybody else is invited in the console, page _Staff_,
each with the smallest role that is enough; their one-time passwords also wait for seven days.
Nobody can log in any more? The same command makes a new one-time password, unlinks the old app and makes you an owner.

**2.5 Real maps**

Staging starts with an invented town. **Nobody may use the _live map_ with it:** its paths lead across real streets. Real maps come from **your own** map service, a copy of OpenStreetMap
called Overpass, because the public ones do not allow this use. There are two ways:

|                                     | One region, in an evening                                          | Whole countries                                   |
| ----------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------- |
| For                                 | Staging, and a handful of families that you know                   | Production                                        |
| A square of the map is made         | When the first family of a town asks for it                        | Before the country opens, together with all others |
| The map service runs                | On the same machine                                                | On another one, for a few days                    |
| What the folder with the maps tells | In which squares somebody has asked for a map, and since which day | Nothing: every square of the country is in it     |
| `ATLAS_PROVIDER`                    | `overpass`                                                         | `files`                                           |

The credit "© OpenStreetMap contributors" is in the app and must stay there ([licence](https://www.openstreetmap.org/copyright)).

**One region, in an evening**

1. Choose a region at [download.geofabrik.de](https://download.geofabrik.de). Start small: one city or one island, not a country.
2. In `infra/staging.env`:

   ```bash
   ATLAS_PROVIDER=overpass
   MAPS_EXTRACT_URL=https://download.geofabrik.de/REGION-latest.osm.pbf
   MAPS_UPDATES_URL=https://download.geofabrik.de/REGION-updates/
   ATLAS_USER_AGENT=GameServer/1.0 (+https://example.com/contact)
   ```

3. `sh infra/stack.sh staging --profile maps up -d`
4. Wait. `sh infra/stack.sh staging logs -f maps` says "Overpass container ready" when it has read the file. A city takes minutes, a big country hours. Watch the disk.

The server keeps every map that it has fetched once, for half a year. So the map service may be off most of the time: known towns go on, and a family in a new town plays in a meadow without streets
until it runs again. When the rules for the map change, the server begins with an empty folder
(`v4` since 30 December 2026: steep edges). Then switch the map service on before you deploy, and leave it on until the known towns are there again.

**Whole countries**

A country is made before it opens, and again every half year. **Never on the machine of the families:** reading a country takes all of its memory and disk. Rent another one for a few days, or take your
own computer. It holds no secret and needs none.

1. Docker and Git as in 2.2, step 2, the folder as in its step 5, and the project with the finished image of production, so that the maps are made by the same program that will read them:

   ```bash
   git clone --branch v1.0.0 https://github.com/OWNER/REPO.git /srv/mirabrilla && cd /srv/mirabrilla
   export SERVER_IMAGE=ghcr.io/OWNER/REPO/server:1.0.0
   ```

   It asks for a login? 6.2, step 2. No finished image yet? Then with `--branch claude/hopeful-lamport-b1xenn` and without the last line: `docker build -f infra/docker/server.Dockerfile -t mirabrilla-server .`

   **A new connection has forgotten every line with `export`.** Before you go on after a break: `cd /srv/mirabrilla`, and type them again, this one and the one of step 2. In `tmux` (`apt install tmux`) the work
   of a night goes on when your connection breaks.
2. At [download.geofabrik.de](https://download.geofabrik.de) every country has an extract (`-latest.osm.pbf`) and its outline (`.poly`). **Look at the outline first**, on the small map of that page: is everybody
   inside? The Canary Islands, for example, are not a part of Spain there but an extract of their own, below Africa, and two million people live on them.

   ```bash
   curl --fail --location --create-dirs --output infra/maps/ireland.poly https://download.geofabrik.de/europe/ireland-and-northern-ireland.poly
   export MAPS_EXTRACT_URL=https://download.geofabrik.de/europe/ireland-and-northern-ireland-latest.osm.pbf
   docker compose -f infra/compose.maps.yml up -d maps
   docker compose -f infra/compose.maps.yml logs -f maps       # hours, until it says "Overpass container ready"
   ```

   It is ready after a minute? Then it still has the country of the last time: step 6 first.
3. Make the squares. It says every minute how long it will still take.

   ```bash
   docker compose -f infra/compose.maps.yml run --rm squares /maps/ireland.poly /maps/ireland --edge
   ```

   - **It can be stopped at any time**, also by a connection that breaks. Start the same line again: what is there is kept. The country is finished when nothing "could not be made".
   - **`--edge` is only for an island**, or when the map service has read more than this outline, for example all of Europe. Otherwise leave it out: behind the border it knows nothing, and a family there would
     get half a town. Without `--edge` it says how many squares are missing. Whoever lives in one of them has a meadow without streets, or only the streets of the squares beside it.
     And when another country lies close behind the water, take an extract that has both. Otherwise its coast is empty in this folder, and in step 4 these empty squares go over the good ones of that country.
   - **_"Is this the sea?"_ Open the three links that stand below it, before you go on to step 4.** They lead to squares in which it has found nothing. Open sea in the middle, or ice? Then all is well.
     **Are there streets?** Then the extract is smaller than the outline, and a part of the country would have none, without any error. Get the right extract (step 6, then 2), throw the folder away
     (`sudo rm -r infra/maps/ireland`) and make all of it again: the squares at the border of the small extract are only half full, and nobody can see which ones.
   - _"The map service knows no streets here"_: the extract and the outline do not belong together. Nothing wrong was saved.
   - _"… had streets before and have none now"_: the old maps stay, and nobody loses anything. Open the links. **There are streets?** Then this extract is too small or broken. Get another one, or leave it like this for
     half a year. **Really nothing any more**, for example a village that has made room for a lake? Then the new one may take its place. Further up it says which one, for example _"12/1967/1338 had streets before"_:
     `sudo rm infra/maps/ireland/12/1967/1338.json.gz`, and start again.
   - _"The map service is busy"_ again and again, or _"does not answer"_: `docker compose -f infra/compose.maps.yml logs --tail 50 maps` says why. Is the disk full, or the memory? What is made stays. Start again when it is well.
4. Pack the folder. This file goes to two places: into the server, while the families play, and to the machine with the backups, because **no backup has the maps**.

   ```bash
   tar -C infra/maps/ireland -cf ireland.tar .
   ```

   Fetch it to your laptop and send it on from there, so that no key of the server ever lies on a rented machine:

   ```bash
   scp you@MAP_MACHINE:/srv/mirabrilla/ireland.tar .
   ssh you@play.example.com 'cd /srv/mirabrilla && sh infra/stack.sh production exec -T server-1 sh -c "mkdir -p /data/maps && tar -xf - -C /data/maps"' <ireland.tar
   ```

   All countries go into the same folder. New squares are there at once. When squares have **changed**, also `sh infra/deploy.sh`: the servers remember what they had.
5. Look at it. Put a globe into two towns of this country, one of them at the coast (_Find our town_, nobody has to travel): are these the real streets?
6. The next country: `docker compose -f infra/compose.maps.yml down --volumes`, then again from step 2. The squares in `infra/maps` stay.

**Every half year** the same with a new extract: step 6, then 2 to 5 with `--older 150` at the end of the long line in step 3. It makes every square again that is older than 150 days. Did the notes of a version say
that the maps have to be made again, or is the number of `CACHE_VERSION` in `apps/server/src/atlas/index.ts` higher than when the squares were made? Then `--older 1`, and not 0: with it every new start would begin from the beginning. **On a new machine unpack the last `.tar` first** (it lies on the machine with the backups), and
again whenever you have thrown the folder away. Only beside the old maps does the command notice a town that has lost its streets:

```bash
mkdir -p infra/maps/ireland && tar -C infra/maps/ireland -xf ireland.tar
```

**Nobody has done this with a real country yet.** The way itself is rehearsed after every push with an invented island (`infra/test-maps.sh`), but these numbers are missing. Whoever makes a country writes them down
(`logs -t maps` shows the time of every line, `docker stats --no-stream` while it works, `docker system df -v`, `ls -lh ireland.tar`), and [T-213](../tasks/T-213-make-the-maps-of-ireland-and-spain.md) is the task for it:

| Country | Squares             | Hours for reading | Hours for the squares | Memory | Disk | Size of the `.tar` | Day |
| ------- | ------------------- | ----------------- | --------------------- | ------ | ---- | ------------------ | --- |
| Ireland | about 2,500 on land |                   |                       |        |      |                    |     |
| Spain   | about 9,000 on land |                   |                       |        |      |                    |     |

With them decide how the EU is made, about 100,000 squares. The suggestion: **one** extract of all of Europe, the outline of one country after the other, and always `--edge`. Then the towns at the borders have their
streets, too. For the first country begin with 4 processors, 16 GB of memory and 200 GB of disk. That is a guess.

## 3. Accounts and credentials

### 3.1 Four places, and nothing anywhere else

| Place                                | What is in it                                                                                                        | Who can open it                                                                                       |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **Vault** = your password manager    | Everything, also what exists nowhere else: the upload key of Android, the private key of the backups, recovery codes | You and **one** person you trust. If you alone have it and something happens to you, the game is lost |
| `infra/secrets/production/`          | What the server needs. One file per secret                                                                           | Whoever can log in to the machine                                                                     |
| GitHub environment `stores`          | What the release workflow needs. GitHub never shows it again                                                         | The workflow, after your "yes"                                                                        |
| `brand.json`, `infra/production.env`, `infra/operator.env` | Names, addresses and numbers that are not secret. Only `brand.json` is in Git                  | Public, or whoever can log in                                                                         |

**`infra/production.env` and `infra/secrets/production/` do not exist yet:** they come to be on the machine, in [6.3](#63-the-first-start). Until then everything that belongs there waits in the vault, under the name of its line or file.

The contact and the demo family for the testers stand only in the two consoles ([list](store/README.md#1-placeholders)). Never in Git, mail or chat. One key for one purpose. When a person leaves: remove the account and [change the keys](../infra/README.md#keys) that the person could read.

### 3.2 Apple

| #   | What                                                              | Where to click                                                                                                                                                           | Put it into                                                                                                             |
| --- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| 1   | **Developer Program**, 99 USD a year                              | [Enroll][enroll]. A company needs its legal name (no trade name), D-U-N-S number, website and a work address for mails. Non-profits and schools can ask for a fee waiver | -                                                                                                                       |
| 2   | **Agreement for paid apps**, bank, tax. Without it nobody can buy | [App Store Connect → Business → Agreements → Paid Apps][apple-agreements]. Only the Account Holder can sign                                                              | -                                                                                                                       |
| 3   | **Team ID**, 10 characters                                        | [Developer account → Membership details][apple-team]                                                                                                                     | `APPLE_TEAM_ID` in `production.env` and in GitHub `stores`                                                              |
| 4   | **Bundle ID** with the capability **App Attest**                  | [Certificates, Identifiers & Profiles → Identifiers → + or Edit][apple-capabilities]: tick App Attest, save. You can never change the ID after the first upload          | `ios.bundleId` in `brand.json`, `APPLE_BUNDLE_ID`                                                                       |
| 5   | **App**, and its number                                           | App Store Connect → Apps → +. The number is "Apple ID" under [App Information][apple-app-info]                                                                           | `APPLE_APP_ID`                                                                                                          |
| 6   | **In-App Purchase key**, to ask for purchases and refunds         | [Users and Access → Integrations → In-App Purchase → Generate][apple-iap-key]. You can download it **once**                                                              | File: `secrets/production/apple_api_private_key`. Numbers from the same page: `APPLE_API_KEY_ID`, `APPLE_API_ISSUER_ID` |
| 7   | **Messages about payments and refunds**                           | App → App Information → [App Store Server Notifications][apple-notifications], **Version 2**                                                                             | Production: `https://play.example.com/v1/store/apple/notifications`. Sandbox: the same with `staging.`                  |
| 8   | **Key for uploads**                                               | [Users and Access → Integrations → App Store Connect API → Team Keys][apple-api-key], role **Admin** | GitHub `stores`: `APP_STORE_KEY_ID`, `APP_STORE_ISSUER_ID`, `APP_STORE_PRIVATE_KEY`                                     |
| 9   | **Are you a trader?** Must be answered even without the EU        | [Business → Digital Services Act][apple-trader]. Your address, phone and mail become public. **A lawyer decides**                                                        | -                                                                                                                       |
| 10  | **15 % instead of 30 %**                                          | [Small Business Program][apple-small], up to 1 million USD a year                                                                                                        | -                                                                                                                       |

- 6 and 8 are two different keys. The server never gets 8, GitHub never gets 6.
- Why **Admin** for 8: only the Account Holder and an Admin may sign with the certificate that Apple keeps ([roles][apple-roles]), and *App Manager* is reported to end with "Cloud signing permission error"
  ([2026](https://github.com/keodaniel/tifftok/pull/32)). Not tried by us. The role of a key [cannot be changed][apple-api-key]: revoke it and make another one.
- App Attest: apps from TestFlight and the App Store use Apple's [production environment][apple-attest-env]. Only apps built with `APP_VARIANT=development` use the other one.
  To see their proof succeed on **staging**, set `APPLE_ATTEST_ENV=development` and `APPLE_BUNDLE_ID` with `.dev` at the end.

### 3.3 Google

| #   | What                                                                                                                     | Where to click                                                                                                                                                                                     | Put it into                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Developer account**, 25 USD once                                                                                       | [Play Console][play-start]. As a company if you can: no 14-day test, no private address                                                                                                            | -                                                                                                                               |
| 2   | **Payments profile**, bank, tax                                                                                          | [Play Console → Setup → Payments profile][play-billing]                                                                                                                                            | -                                                                                                                               |
| 3   | **App** and its package name. Fixed for ever with the first upload                                                       | Play Console → Create app                                                                                                                                                                          | `android.package` in `brand.json`, `GOOGLE_PACKAGE_NAME`                                                                        |
| 4   | **Upload key**                                                                                                           | You make it: 3.5                                                                                                                                                                                   | Vault, and GitHub `stores`: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` |
| 5   | **Fingerprint of the real app**                                                                                          | After the first upload: [Protected with Play → Play Store distribution → Play app signing][play-signing]. Copy the SHA-256 of the **app signing key**, not of the upload key                       | `GOOGLE_CERT_SHA256`                                                                                                            |
| 6   | **Google Cloud project** with three APIs switched on: _Google Play Android Developer_, _Play Integrity_, _Cloud Pub/Sub_ | [console.cloud.google.com](https://console.cloud.google.com)                                                                                                                                       | Its **number** (not the name): `GOOGLE_CLOUD_PROJECT` at GitHub (3.6)                                                           |
| 7   | **Play Integrity**                                                                                                       | [Play Console → Protected with Play → Play Integrity API → Link Cloud project][play-integrity]                                                                                                     | -                                                                                                                               |
| 8   | **Service account for the server**                                                                                       | Cloud → IAM → Service accounts → Create → Keys → JSON. Then [Play Console → Users and permissions → Invite][play-users]: only _View financial data, orders…_ and _Manage orders and subscriptions_ | File: `secrets/production/google_service_account`                                                                               |
| 9   | **Messages about payments and refunds**                                                                                  | Six steps in 3.4                                                                                                                                                                                   | `GOOGLE_PUBSUB_AUDIENCE`, `GOOGLE_PUBSUB_ACCOUNT`                                                                               |
| 10  | **Service account for uploads**                                                                                          | Like 8, but only the right _Release apps to testing tracks_                                                                                                                                        | GitHub `stores`: `PLAY_SERVICE_ACCOUNT`                                                                                         |

- After 8 it can take up to 48 hours until the rights work.
- Play Integrity is free for [10,000 checks a day][play-integrity]. Ask for more **a week before** you need it, on the same page.

### 3.4 Google's messages about payments and refunds, step by step

Google writes to a "topic", the topic calls our server and signs the call. ([Google's page][play-billing], [signed calls][pubsub-push])
They also deliver what somebody has paid when the phone is gone a second later. Without them Google gives the money back after three days.

1. Cloud → Pub/Sub → Create topic `play-notifications`.
2. On the topic, add the principal `google-play-developer-notifications@system.gserviceaccount.com` with the role **Pub/Sub Publisher**.
3. Create a service account `play-push` without any rights. It is only the signature.
4. Create a subscription on the topic: type **Push**, address `https://play.example.com/v1/store/google/notifications`, **Enable authentication**, service account
   `play-push`, audience `https://play.example.com`.
5. In `production.env`: `GOOGLE_PUBSUB_AUDIENCE=https://play.example.com` and `GOOGLE_PUBSUB_ACCOUNT=play-push@PROJECT.iam.gserviceaccount.com`.
   As long as it sells through Google Play, the server does not start without both.
6. Play Console → Monetize with Play → Monetization setup → Real-time developer notifications: `projects/PROJECT/topics/play-notifications`, content
   **"Subscriptions, voided purchases, and all one-time products"**, Send test notification, Save. With any other choice nobody tells us about payments.

Staging gets its own topic: Google can send the messages of licence testers somewhere else, on the same page.

**Do they arrive?** Nobody notices when they do not: phones bring their receipts anyway. So send the test notification again as soon as the server runs (section 6), and look:

```bash
sh infra/stack.sh production logs server-1 server-2 | grep -e store/google -e 'notification refused'
```

`"status":200` is good. Otherwise the line `store notification refused` says what does not fit, for example `token is for another audience`.

### 3.5 Keys that you make yourself

**Outside the project folder**, so that Git and the app builders never see them:

```bash
docker build -t mirabrilla-backup infra/backup
umask 077 && mkdir -p ~/mirabrilla-keys

# The key that signs models and sounds. The app takes no others, and a new key needs a new version of the app
npm run --silent cli -w @game/server -- keys | grep '^ASSET_' > ~/mirabrilla-keys/asset-key.txt

cd ~/mirabrilla-keys

# The upload key of Android. keytool comes with any JDK, for example that of Android Studio. It asks for ONE password: ANDROID_KEYSTORE_PASSWORD and
# ANDROID_KEY_PASSWORD are both this one. Google can replace a lost key, but that takes about two days
keytool -genkeypair -keystore upload.keystore -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Upload"
base64 -w0 upload.keystore        # this text is ANDROID_KEYSTORE_BASE64. On a Mac: base64 -i upload.keystore

# The key of the backups. The private half never goes to the server
docker run --rm --entrypoint age-keygen mirabrilla-backup > backup-private-key.txt
docker run --rm -i --entrypoint age-keygen mirabrilla-backup -y < backup-private-key.txt > backup_public_key
```

Put the whole folder into the vault, then delete it from the computer. In `asset-key.txt` the key is what stands **behind** the first `=`: `ASSET_SIGNING_KEY=abc…=` means that `abc…=` goes to GitHub. `ASSET_SIGNING_KEY` is only for the machine that builds the models, never for the server. Without it GitHub publishes
no version of the server at all (6.2).

`sh infra/setup.sh production` makes the others on the server: database passwords, `data_keys`, `lookup_key`, `password_peppers`.
**Put the last three into the vault on the same day.** No backup contains them, and without them nobody can ever log in again.

### 3.6 Everything else

| What                               | Where                                                                                                                             | Put it into                                                                                 |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **Domain**                         | Any registrar. One name for everything is enough: `play.example.com`                                                              | `DOMAIN`, `website` in `brand.json`                                                         |
| **Machine**                        | See [6](#6-production). Agreement of Art. 28 GDPR, as for staging                                                                 | -                                                                                           |
| **Mail sender** (SMTP)             | Any provider that signs the same agreement. Add the SPF, DKIM and DMARC records it shows you; without them our mails land in spam. Switch off its counting of opened mails and of clicks: it sends every link through a server of its own, and our links hold secrets. The sender is a mailbox that somebody reads: a parent may take back the yes for a child by answering | File `secrets/production/smtp_url`: `smtps://user:password@mail.example.com`. `MAIL_FROM`   |
| **Maps**                           | A folder with every square of the countries that are open, made on another machine (2.5). No account                              | `ATLAS_PROVIDER=files`, `ATLAS_FILES_DIR=/data/maps`                                        |
| **GitHub**                         | Settings → Environments → _New environment_ → `stores`. Tick _Required reviewers_ and enter yourself. Then add each one under _Environment secrets_ | The secrets above, `ASSET_SIGNING_KEY` from 3.5, and `OPERATOR_ENV`: everything that stands in `infra/operator.env` (6.4) |
|                                    | Settings → Secrets and variables → Actions → _Variables_                                                                          | `API_URL`: `https://play.example.com`. `GOOGLE_CLOUD_PROJECT`: the number of the Google Cloud project. `ASSET_PUBLIC_KEY`: from 3.5                         |
| **A call when the server is dead** | Any "dead man's switch", for example healthchecks.io or your own Uptime Kuma                                                      | `CHECK_PING_URL`                                                                            |

**A second person who may say "yes"** at GitHub: enter up to six, [one of them is enough][github-reviewers], and each only needs to be able to read the project. Leave _Prevent self-review_ off as long as you are alone:
with it, whoever starts a release cannot say "yes" to it. Keep the project public, or pay for a plan: on a free one a private project [loses the environment][github-environments], its secrets and its question.

The models of the later globes and of the festivals need no place of their own: they travel inside the image of the server (6.2).

## 4. Build and submit the apps

**Before the first build** change what is still an example in `brand.json`: bundle ID, package name, website, support address. Then run `npm run check`.

| Way                                  | Good for                                                                        | Who has your keys   |
| ------------------------------------ | ------------------------------------------------------------------------------- | ------------------- |
| **A. GitHub workflow** (recommended) | Every release. The same clean machine every time, iPhone app without an own Mac | Only you and GitHub |
| **B. Your own computer**             | First tries, finding a mistake. iPhone needs a Mac                              | Only you            |
| **C. EAS**, the service of Expo      | When A is broken                                                                | You and Expo        |

### Way A: GitHub

1. Fill the environment `stores` (3.2, 3.3, 3.6). Did you forget one, or copy a line break along? The job _Is everything there?_ names every one of them, a minute after your first "yes". Then _Cancel workflow_, repair it, _send_ again.
2. Rehearse without any account: _Actions → Release to test tracks → Run workflow → rehearse_. It builds both apps, looks into them like a store does, makes all pictures for
   their pages (download `store-pictures-0` to `-3` at the end of the run) and sends nothing. The tests of the charter are played by every _send_; a rehearsal plays them, too,
   when it is started by a commit with `[rehearse-release] [whole charter]` in its message.
3. **Before every _send_**, on your laptop. The rehearsal reminds you of both, _send_ ends red without the second one:
   - `version` in `apps/mobile/package.json`: `1.0.0` for the first one. A version that is in the store can only be followed by a higher number ([Apple][apple-numbers]).
   - `npm run content:check -- --freeze`, then commit and push `packages/content/released-ids.json`: saves of families name creatures by these ids, for ever.
4. The same with _send_, track `internal`. Then the apps go to TestFlight and to Google's internal track, for your own team. Everybody else: [6.5](#65-the-first-families).
   **GitHub asks for your "yes" more than once:** at once, for the check of the keys and because the models are signed, and again after about an hour, when all tests are green, for the apps. _Review deployments_ → `stores` → _Approve and deploy_
   ([GitHub][github-review]). One "yes" is for all jobs that wait at that moment ([reported](https://github.com/orgs/community/discussions/174381), not tried by us). A job [waits for 30 days][github-limits] at most.
5. **The very first Android upload** may have to be made by hand ([Google][play-edits], seen in a search result; developers report both): download `android-bundle` from the run and drop it into
   _Play Console → Testing → Internal testing → Create new release_.
6. Afterwards copy the fingerprint (3.3, line 5) into the vault, for `production.env` (6.3), and into `staging.env`.
7. Add yourself as a tester in both consoles and install the app from TestFlight and from the link of the internal track. Only these builds have real proofs and
   can buy with a test account. Until production runs (6), nobody can register in them: they play like a guest.

**_Google Play_ and _App Store_ are grey, and nothing was sent?** A test of the [charter](ENGAGEMENT.md) is red. Open _Store texts and charter_ or the red part of _Charter in a browser_: the end of its log names the test. The release waits until
that is repaired; _Re-run failed jobs_ helps only when the machine was at fault.

**_App Store_ ends as _cancelled_ after about 20 minutes and has no log?** GitHub had no free Mac (three times on 30 December 2026 alone), and nothing is wrong. Within three days let **only this job** run again: the two arrows
beside its name. _Re-run all jobs_ would send the Android app under the same number, and Google takes no number twice. We have not needed it yet.

**Apple does not sign it?** There is a second way, one repository variable apart: `IOS_SIGNING` = `archive`, then _send_ with `ios` once more. Nobody has tried either of them with a real account. The first lines of
`.github/workflows/release.yml` say what is known: write there which one worked.

The step from the test track to everybody is always made by a person in the console.

### Way B: your computer

First step 3 of [way A](#way-a-github): version and frozen ids. Then:

```bash
read -rs ASSET_SIGNING_KEY && export ASSET_SIGNING_KEY     # paste it from the vault (3.5): with another key the app refuses the models of your server
npm ci && npm run assets
npm test && npm run e2e -- encounter globe outing store    # the charter is a release gate. GitHub asks before every send, here nobody does
npm run legal -- --release                                 # privacy notice, terms ... for the app. Refuses drafts (6.4)
cd apps/mobile
export BUILD_NUMBER=1234                                   # the number (#) of the newest run of "Release to test tracks" at GitHub: higher than all before, lower than its next one
export EXPO_PUBLIC_API_URL=https://play.example.com EXPO_PUBLIC_GOOGLE_CLOUD_PROJECT=123456789012
npx expo prebuild --clean
(cd android && ./gradlew :app:bundleRelease :app:assembleRelease)   # result: android/app/build/outputs, there bundle/release is for the store
(cd ios && pod install) && open ios/*.xcworkspace # then Product → Archive, the check below, Distribute App
```

Gradle signs with the upload key when these lines are in `~/.gradle/gradle.properties`:

```properties
android.injected.signing.store.file=/absolute/path/upload.keystore
android.injected.signing.store.password=...
android.injected.signing.key.alias=upload
android.injected.signing.key.password=...
```

**Before you upload:** GitHub looks into every app like a store does, and into this one nobody has looked. So do it yourself, in the root of the project:

```bash
# Android. ANDROID_HOME is the folder of its SDK
out=apps/mobile/android/app/build/outputs
node tools/native-privacy.mjs --apk="$(ls $out/apk/release/*.apk)" --mapping=$out/mapping/release/mapping.txt
# iPhone, on the Mac: the newest archive of Xcode
node tools/native-privacy.mjs --entitlements="$(ls apps/mobile/ios/*/*.entitlements)" \
  --app="$(ls -dt ~/Library/Developer/Xcode/Archives/*/*.xcarchive/Products/Applications/*.app | head -1)"
```

A line with `::error::` says what a store would refuse, or which promise to the parents this app breaks, and where to repair it.

### Way C: EAS

`apps/mobile/eas.json` is prepared, but not connected to an account. One hour of work, and Expo then keeps your signing keys. ([Monorepo][eas-monorepo], [Android][eas-android], [iOS][eas-ios])

1. Get a project ID:

   ```bash
   npm install --global eas-cli && eas login
   cd apps/mobile && eas init                              # shows the project ID, then ends with a warning: that is right
   export EAS_PROJECT_ID=the-project-id                    # "eas submit" reads it from here
   ```

2. Fill in `apps/mobile/eas.json`: the same ID in `base`, both addresses, the number of the Google Cloud project. `BUILD_NUMBER` as in [way B](#way-b-your-computer).
3. EAS uploads what Git knows, and Git does not know our models and sounds. A file `.easignore` changes that. **It replaces every `.gitignore`: without the last lines
   your secrets would be uploaded, too** ([Expo's explanation][eas-archive]). In the root of the project:

   ```bash
   read -rs ASSET_SIGNING_KEY && export ASSET_SIGNING_KEY  # as in way B
   npm run assets && npm run legal -- --release
   npm test && npm run e2e -- encounter globe outing store   # the charter is a release gate. GitHub asks before every send, here nobody does
   grep -v '^apps/mobile/assets/generated/' .gitignore > .easignore
   printf '%s\n' '/infra/secrets/' '/infra/backups/' '/infra/*.env' '!/infra/operator.env' >> .easignore
   cd apps/mobile
   eas build:inspect --platform android --stage archive --output /tmp/eas --profile production
   ls -a /tmp/eas/infra                                    # no "secrets", and only one "….env": operator.env
   ```

   `operator.env` has to travel along: Expo's machine writes the legal texts again and would show drafts without your name. What stands in it can be read in the app anyway.

4. Nobody looks into an app that EAS has built. So start _Actions → Native apps → Run workflow_ on this branch first, and wait until it is green.
5. `eas build --platform all --profile production`, then `eas submit --platform ios` and `eas submit --platform android`.

The profile `preview` makes an app for staging that you can install without a store. `eas build --local` builds on your own computer, one platform at a time.

### If a store refuses the live map

Build the same version with `LOCATION=off` (way B: `export LOCATION=off`, way C: profile `production-without-location`). This app never asks for the position. Everything else stays.
Each run of _Native apps_ proves for Android that no library brings the question back (job _Android without the position_).

### What the stores ask while you upload

| Question                                                       | Answer                                                    |
| -------------------------------------------------------------- | --------------------------------------------------------- |
| Names, texts, pictures, categories                             | [`docs/store`](store/README.md)                           |
| Age rating                                                     | [`docs/store/AGE_RATING.md`](store/AGE_RATING.md)         |
| Privacy forms, data safety                                     | [`docs/legal`](legal/README.md)                           |
| Notes and a demo family for the testers                        | [`docs/store/REVIEW_NOTES.md`](store/REVIEW_NOTES.md)     |
| Address of the privacy notice, terms and "delete your account" | Section [6.4](#64-the-web-pages-that-both-stores-ask-for) |

## 5. Products in the stores

Made from [`packages/content/src/offers.ts`](../packages/content/src/offers.ts) by `npx tsx infra/store-products.ts --write`. Please do not change it by hand.

<!-- products:start -->
| Product ID             | USD  | Type at Apple             | Name (English)        | Name (Spanish)              |
| ---------------------- | ---- | ------------------------- | --------------------- | --------------------------- |
| `family_outfit_dragon` | 2.99 | Consumable                | Dragon Onesie         | Pijama de dragón            |
| `family_outfit_bee`    | 2.99 | Consumable                | Bumblebee Suit        | Traje de abejorro           |
| `family_lantern_toast` | 1.99 | Consumable                | Toaster Lantern       | Farol tostadora             |
| `family_pack_cloud`    | 1.99 | Consumable                | Cloud Backpack        | Mochila de nube             |
| `keeper_pass_30`       | 4.99 | Non-renewing subscription | Keeper Pass, 30 days  | Pase Guardafarol, 30 días   |
| `cloud_rides_5`        | 1.99 | Consumable                | Rainy-Day Pack        | Paquete para días de lluvia |
| `supporter_pack`       | 9.99 | Consumable                | Friend of the Project | Apoyo al proyecto           |
<!-- products:end -->

At Google every line is a **one-time product**, also the pass: never a subscription. The descriptions for the stores, short enough for both, are in
[LISTING_EN](store/LISTING_EN.md) and [LISTING_ES](store/LISTING_ES.md).

**`cloud_rides_5` is not for sale at first.** It is a shortcut for money. Ask the lawyer ([L11](COMPLIANCE.md#9-questions-for-the-lawyer)), then switch it on: Console → Live → Shop → _Sell rainy-day shortcuts_.
Send it to the stores only when it is on: the people who review the app have to find it.

**Apple** ([page][apple-create-iap], [limits][apple-iap-limits])

1. App Store Connect → your app → Monetization → In-App Purchases → **+** → type from the table → reference name = product ID → Create.
2. Price, availability in the countries of your launch, name and description in both languages, one screenshot of the family store.
3. Send all products **together with the first version** of the app: the first of each type [is only reviewed with a new version][apple-submit-iap].
4. Wait up to one hour before you test in the sandbox.

**Google** ([page][play-products])

1. First upload an app that contains the billing library to any track. Before that, there is no page for products.
2. Play Console → Monetize with Play → Products → One-time products → Create, with the ID from the table → price → **Activate**.
3. Settings → License testing: add your own account. Then you can buy without paying.

A product ID can never be changed or used again, not even after deleting it. Copy, do not type.

**Test it with a real phone, on staging.** Only an app from TestFlight ([pays with play money][apple-play-money]) or from Google's internal track (testers of point 3 above pay nothing) can buy, and the one that GitHub sends talks to production. So point it to staging for one day:

1. In `infra/staging.env`: `STORE_PROVIDERS=apple,google`, a version from GitHub as `SERVER_IMAGE` ([6.2](#62-the-version), the app trusts no other models), and every line `APPLE_…` and `GOOGLE_…` of [3](#3-accounts-and-credentials).
   Both key files into `infra/secrets/staging/`. Then `sh infra/stack.sh staging up -d --wait`.
2. At GitHub set the variable `API_URL` to `https://staging.example.com` and _send_ with the track `internal`. Tell your team that this version forgets everything.
3. Buy one of each kind, buy a second time for another child, buy with the family limit reached, ask for a refund. After the refund the thing disappears from the account.
   At Google also pay once with _Slow test card, approves after a few minutes_ and close the app at once: the thing has to arrive without the phone, by Google's message alone (3.4).
4. **Set `API_URL` back to `https://play.example.com`** and _send_ again. Look at _Family tab > teacup_ on a phone: your account from staging must be unknown there.

## 6. Production

### 6.1 The machine

4 processors (Intel, AMD or ARM), 8 GB of memory, 80 GB of disk. That carries two server processes, the database and Caddy. The maps of whole countries are made on
another machine and only copied here (2.5). Prepare the machine like in 2.2, steps 1 to 4, with `play.example.com`, and make the folder as in step 5.

### 6.2 The version

Production never builds anything. It takes a finished image that GitHub has made, tested and signed. **The models of all later globes and of the festivals are inside it**; the app itself brings only the first
globe along.

1. `git tag v1.0.0 && git push origin v1.0.0` starts the workflow _Containers_. One part of it **waits for your "yes"**, because it signs the models with the key of the environment `stores` (3.6): open the
   run under _Actions_ → _Review deployments_ → `stores` → _Approve and deploy_. When the rehearsal is green as well, it tries the finished image together with its models, and only then publishes
   `ghcr.io/OWNER/REPO/server:1.0.0`. The page of the run shows the exact name: always in small letters, Docker knows no others.
   - It does not ask? Then there is no environment `stores` yet, or it has no _required reviewer_ (3.6).
   - _"… is not allowed to deploy to stores"_: the environment only knows chosen branches. Settings → Environments → `stores` → _Deployment branches and tags_ → add the tags `v*`, then start the run again.
   - _"… are not a pair"_: `ASSET_SIGNING_KEY` in `stores` and the repository variable `ASSET_PUBLIC_KEY` do not come from the same call of `keys` (3.5), or one of them is missing.
   - It publishes nothing without models, and nothing that the apps would refuse. Never go around that.
2. The package is private at first ([GitHub][github-package]). Make it public: your profile → _Packages_ → `REPO/server` → _Package settings_ → _Change visibility_. It holds nothing but the open code and the models, and you **cannot make it private again**. Or log in once on
   the machine: `docker login ghcr.io -u YOUR_NAME`, and as password a token (_classic_) that may only `read:packages`.

### 6.3 The first start

```bash
git clone --branch v1.0.0 https://github.com/OWNER/REPO.git /srv/mirabrilla && cd /srv/mirabrilla
sh infra/setup.sh production       # run it again and again: it says what is still missing
nano infra/production.env          # DOMAIN, SERVER_IMAGE and the values of section 3
```

Now the files of section 3, **from your laptop**, out of the vault. The name on the server is the one that counts:

```bash
to=you@play.example.com:/srv/mirabrilla/infra
scp AuthKey_XXXXXXXXXX.p8 $to/secrets/production/apple_api_private_key        # line 6 in 3.2, not the key for uploads
scp PROJECT-1234567890.json $to/secrets/production/google_service_account     # line 8 in 3.3
scp backup_public_key $to/secrets/production/                                 # 3.5. Never backup-private-key.txt
scp infra/operator.env $to/                                                   # 6.4, step 2: the first letter to a parent says who runs the game
```

`smtp_url` is a single line, so write it on the machine: `nano infra/secrets/production/smtp_url`. A sign like `@`, `:`, `/`, `#` or `%` in user or password has to be written in its other form there: `%40`, `%3A`, `%2F`, `%23`, `%25`.
Then:

```bash
sh infra/setup.sh production       # now it must say: nothing, you can start it
docker pull ghcr.io/OWNER/REPO/server:1.0.0               # "denied"? 6.2, step 2
sh infra/stack.sh production up -d --wait
# now copy the maps into it: 2.5, "Whole countries", step 4. Until then the next line raises the alarm
sh infra/check.sh
node infra/smoke.mjs https://play.example.com --packs KEY      # from your laptop; looks only, creates nothing
```

`KEY` is the repository variable `ASSET_PUBLIC_KEY`. The whole line, ready to copy, stands on the page of the run on GitHub. With `--packs` the test also fails when the server has no models, or models
that the apps would not take.

Does the server refuse to start? `sh infra/stack.sh production logs server-1` names what is missing or weak. First account of the console: [2.4](#2-staging-in-one-evening).

Let the machine look after itself, `crontab -e`:

```cron
*/5 * * * *  sh /srv/mirabrilla/infra/check.sh  >/dev/null 2>&1
17 4 * * 1   sh /srv/mirabrilla/infra/deploy.sh >/dev/null 2>&1
```

The first line is the alarm ([list](../infra/README.md#alarms)). The second one starts both servers anew once a week, one after the other, without a pause. With them the old logs
go: we promise families that shortened internet addresses are gone after **7 days**.

**On the same day:** vault filled, first [restore drill](../infra/README.md#backups-and-restore) done, a copy of the backups on another machine.

### 6.4 The web pages that both stores ask for

Privacy notice, terms, "delete your account" and the others come from [`docs/legal`](legal/README.md) and are shown by the same machine.

1. A lawyer approves the texts. Then the line `status:` at the top of each file becomes `status: APPROVED`.
2. `node infra/pages.mjs` creates `infra/operator.env`, the **only** place for your real name and address. Fill it in; Git ignores it.
   [What each line means](legal/README.md#3-placeholders). A value with a `#` needs quotes: `OPERATOR_ADDRESS="Calle 5 #12, 68000 Oaxaca"`.
   Four of the lines also stand in the letters to parents. The server reads them when it starts, so after a change: `sh infra/deploy.sh`. A copy goes into the vault.
3. `node infra/pages.mjs` again writes the pages to `infra/site`. No Node on the machine? Do steps 2 and 3 on your laptop and copy the folder and `infra/operator.env`.
4. The app shows the same texts. They are built into it (section 4), so a changed text also needs a new version of the app.

| Page                                       | Address                                                        | Who asks for it          |
| ------------------------------------------ | -------------------------------------------------------------- | ------------------------ |
| Privacy notice                             | `/privacy`                                                     | Both stores, and the app |
| Delete your account                        | `/delete-account`                                              | Google                   |
| The way without the app that it leads to   | `/link/leave`, from the server itself                          | Google                   |
| Terms, refunds, rules, first walk, consent | `/terms`, `/refunds`, `/rules`, `/first-walk`, `/consent/DATE` | The app                  |
| Everything on one page                     | `/`                                                            | "Support URL" at Apple   |

Spanish: `/es` in front. Preview for the lawyer: `node infra/pages.mjs --draft` marks every page as a draft.

### 6.5 The first families

Eight families from outside your team ([T-004](../tasks/T-004-walk-with-eight-families-for-two-weeks.md)). They need: production runs (6.3), the legal texts are approved (6.4), and part D of
[T-119](../tasks/T-119-settle-what-only-the-owner-can-settle.md) is done: operator, lawyer, insurance, deputy, and a page that each parent signs.

1. **Send the app:** [way A](#way-a-github), _send_ with the track **`alpha`**, also for iPhones. `internal` is for your own team, and only there the workflow lets drafts of the legal texts through.
2. **iPhone** ([Apple's page][apple-outside]): App Store Connect → Apps → yours → TestFlight. It wants a group for your own team first. Then _External Testing → +_, a name, _Add Builds_.
   Take the description, the contact and the demo family from the [notes for the testers](store/REVIEW_NOTES.md). _Submit Review_: Apple looks at the first build of each version. Afterwards _Testers → Create Public Link_, or invite by mail.
   The parents need the app TestFlight and no account of ours.
3. **Android** ([Google's page][play-tests], seen in a search result): Play Console → Testing → Closed testing → the track _Alpha_ → _Testers_: a list with the addresses that the parents use in the Play Store, and an address for answers. Copy the link and send it yourself, Google does not.
   Put the same addresses under _Settings → License testing_ ([Google][play-license], not tried by us): otherwise a family that tries the store pays with real money.
   The first version on this track may stop as a draft ([reported](https://github.com/fastlane/fastlane/pull/29999), the log of _send_ says so): then a person rolls it out there.
4. **Try both links yourself**, with a phone and an address that do not belong to the team. Register a family, confirm the letter, walk around the block.
5. **Into your calendar:** a build in TestFlight ends [after 90 days][apple-testflight], so _send_ a new one after 75. Did you open a **personal** account at Google after 13 November 2023? The 14 days with 12 testers begin here, and eight families are not enough for them.

## 7. Launch checklist

For the first launch. What has to be true for **every** version is in the [release checklist](legal/RELEASE_CHECKLIST.md).

**Four weeks before**

- [ ] All gaps marked **A** and **B** in [COMPLIANCE.md](COMPLIANCE.md#8-what-is-missing) are closed
- [ ] Names, legal texts, trader question: answered by a lawyer, in writing (T-001)
- [ ] Both accounts approved, agreements signed, bank and tax forms accepted (T-003)
- [ ] Eight families have walked for two weeks, the results are in (T-004)
- [ ] AR tested on real phones, one of them cheap (T-005)
- [ ] Old passwords of the public Git history are dead (T-002)

**Two weeks before**

- [ ] Production runs with `APP_ENV=production`, and `sh infra/check.sh` says "All well"
- [ ] `node infra/smoke.mjs https://play.example.com --packs KEY` (6.3) says "All well" and names every later globe and every festival
- [ ] Bought, refunded and deleted once in each store with a build from the **test track**, not from your cable
- [ ] `INTEGRITY_MODE=enforce`: a trade and a purchase work with that build, and are refused with a build from your cable
- [ ] Rehearsed once more against a rented machine of the same size, with the phones on another one: `sh infra/load.sh parts=wait`, then 1,000 families for 25 minutes and the day of an update
      ([infra/README.md, _More players_](../infra/README.md#more-players)). Before a real family is on it, and never on the machine that they use
- [ ] Restore drill done **by the second person**, with nothing but the vault
- [ ] An alarm really reached you: stop the server for ten minutes and wait for the message
- [ ] The console opens only from your network. Every person has an own account with a one-time code
- [ ] Mails to Gmail, Outlook and iCloud arrive, not in spam
- [ ] Privacy, terms and "delete your account" open on a phone in both languages, and nobody finds `{{` in them
- [ ] Every launch country is in the folder with the maps, also its islands far away (2.5, _Whole countries_). A globe in two towns of each shows the real streets. `ATLAS_PROVIDER` is `files`
- [ ] Store pages, age rating and privacy forms as in [`docs/store`](store/README.md), sent for review **three weeks** before the day

**Rules with a date** (looked up on 24 December 2026, look again before you submit)

| When            | What                                            | Where                                                                    |
| --------------- | ----------------------------------------------- | ------------------------------------------------------------------------ |
| Now             | Uploads need Xcode 26 and the iOS 26 SDK        | [Apple][apple-upcoming]                                                  |
| Now             | Uploads need target API level 36                | [Google][play-target]                                                    |
| Now             | Android libraries fit memory pages of 16 KB     | [Google][play-pages]. Every build checks it                              |
| 1 January 2027  | California: age signals of the operating system | [Research 02](research/02-child-privacy-and-store-policy.md). **Lawyer** |
| 12 January 2027 | Apple asks "Shared location". Answer: no        | [Age rating](store/AGE_RATING.md)                                        |
| 27 January 2027 | Google wants a declaration for precise location | [Research 02](research/02-child-privacy-and-store-policy.md)             |
| April 2027 | A new game needs three pictures from a phone that folds: `npm run store:pictures` makes them | [Google][play-folds]. Read on 30 December 2026 |
| August 2027 | Uploads need target API level 37. Games have to fit large screens and phones that fold ("Tier 3") | [API level][play-adaptive], [screens][play-folds]. Read on 30 December 2026 |

**On the day**

- [ ] Release by hand, in the morning, not on a Friday. The **first** version cannot be given to a part of the people in either store ([Google][play-staged], [Apple][apple-phased]).
      So begin with the [two test countries](store/README.md#4-settings-of-the-store-pages). Later versions go out in steps
- [ ] Backup now: `sh infra/stack.sh production exec backup backup run`
- [ ] One person looks at the console every hour: errors, orders, risk queue
- [ ] The first walk of the first family: ask how it was

## 8. Emergency switches

Everything in the console works within a minute, without a new app, and is written into the audit log. "Live" needs the role _editor_. The server follows at once, and so does
every phone with an account while the app is open (within half a minute). A guest's phone has no line to us: it asks when the app comes to the front, at most once an hour.

| Turn off                                                | How                                                                                                                    | What families see                                                                                                 |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **A new version of the server that is bad**             | `sh infra/deploy.sh ghcr.io/OWNER/REPO/server:1.1.0`, the version before. One that does not even start has gone back by itself. [What happens to the models](../infra/README.md#new-version-and-the-way-back) | Hardly anything: now and then "try again", and the app does |
| **One product**                                         | Console → Live → Shop → switch next to it                                                                              | It is not in the store any more. What was bought stays                                                            |
| **All shortcuts for money** (Cloud Rides, Lantern Keys) | Console → Live → Shop → _Sell rainy-day shortcuts_. Off at the beginning                                               | Same                                                                                                              |
| **The whole family store**                              | Switch off all seven products. If the console is not reachable: `CLOSED_PATHS=/v1/shop/orders`                         | "Not available". Refunds go on                                                                                    |
| **One of the two stores**                               | `STORE_PROVIDERS=apple` (or `google`) in `production.env`, then `sh infra/deploy.sh`                                   | Phones of the other kind cannot buy. What was paid a moment before arrives when you switch the store on again. After three days Google gives the money back |
| **Trading**                                             | `CLOSED_PATHS=/v1/trades /v1/trades/*`. The yes of a grown-up still finishes a trade to which both have nodded: close `/v1/approvals/*` as well if creatures are doubled or lost | "Try again later". No creature is lost, open offers wait for up to a week |
| **Gifts and picture messages**                          | `CLOSED_PATHS=/v1/gifts /v1/gifts/*`                                                                                   | Same                                                                                                              |
| **New friends of children**                             | `CLOSED_PATHS=/v1/approvals /v1/approvals/*`                                                                           | "Try again later". Without that yes no child gets a new friend or trades with another family. Ending still works  |
| **Friends**, everything about them                      | `CLOSED_PATHS=/v1/friends /v1/friends/*`                                                                               | Same. Who is friends stays friends, and nobody can end it meanwhile: close gifts and trades as well               |
| **New accounts**                                        | `CLOSED_PATHS=/v1/auth/register`                                                                                       | "Try again later". Playing without an account goes on                                                             |
| **A creature**                                          | Console → Live → Creatures → switch                                                                                    | It does not come any more. Who has it keeps it                                                                    |
| **A festival**                                          | Console → Live → Festivals → switch                                                                                    | It ends. Finished quests still give their reward                                                                  |
| **One player, or a whole family**                       | Console → Players → Pause the account, or _Pause this whole family_ ([which reason?](#which-reason-for-a-pause))       | "Paused". Export and deletion still work, about the children only for the other grown-up                          |
| **A wrong place on the map**                            | `game quiet add LATITUDE LONGITUDE METRES WHY` ([how](../infra/README.md#a-wrong-or-dangerous-place-on-the-map))       | Within a day nobody waits there any more, on phones that have the map, too. A corrected map arrives the same way  |
| **New maps**                                            | `CLOSED_PATHS=/v1/atlas/*`                                                                                             | Without a map the live map does not start. _Steps_ and _From the sofa_ go on. Phones that have the square keep it |
| **Everybody's sessions** (a leak)                       | Two commands: [Keys, "Log everybody out"](../infra/README.md#keys)                                                     | Everybody has to log in again. Nothing is lost                                                                    |
| **Everything**                                          | `CLOSED_PATHS=/v1/*`                                                                                                   | The game goes on without the server, and saves later                                                              |

`CLOSED_PATHS` stands in `infra/production.env`. It takes any part of the API, several with a space between them. It works after:

```bash
sh infra/stack.sh production up -d --no-deps caddy
```

### Which reason for a pause?

Each confirmed grown-up of the family gets a letter with the reason that you choose, and can answer it. What you write yourself is for our log; the family reads it in its export,
so never write there who told us something.

| What happened | Choose |
|---|---|
| Somebody bothers a child of another family | _Pause this whole family_, with _A question about contact with another family_. Whoever has a second profile could go on with that one otherwise |
| A family writes that a stranger is in its account | _Somebody else got into the account_. All phones are logged out, those of the children as well, and the password is forgotten. Only the mailbox opens the door again. **Look first who has joined:** the page of the player says since when each of the others is in the family. A grown-up whom the family does not know has an own mailbox: pause that one alone, then the whole family. The pause of that one goes on when the others play again |
| The risk queue shows play around the clock, a changed app or a receipt of somebody else | The line with these words |
| A letter could put somebody in danger, for example after a separation | _No letter: somebody could be in danger_. Nobody gets a letter, also not at the end. Write down who decided it, and call the lawyer. Until you end the pause, this grown-up can neither export nor delete a child, also when the other one has left the family: a request about it comes to us, and the lawyer answers it |

The page _Risk queue_ lists below everybody who is paused, the longest pause first. Whoever answers us gets a second look within 14 days. Do we hear later that a
stranger got in, or that somebody could be in danger? _Change the reason_ on the page of the player: nobody plays in between. Any other wrong reason: end the pause and begin it
again.

#### After a restored backup

**Is the former database still there?** Then the commands under [Restore in production](../infra/README.md#backups-and-restore) are all you need, with both lines `forget`. They bring along who has left, pauses with their reasons, passwords
that we have forgotten, phones that were logged out and friendships that have ended. By hand afterwards: the page _Staff_ (switch off again whoever was switched off since the backup) and the page _Live_.

**Is it lost?** Then nobody knows what happened after the backup, at most six hours. Take your time: nobody can come in while the game is closed, and on the phones it goes on without the server.

1. **Close the game.** In `infra/production.env` make the line `CLOSED_PATHS=/v1/*` out of `CLOSED_PATHS=`, then:

   ```bash
   sh infra/stack.sh production up -d --no-deps caddy
   ```

2. **Restore**, with the [same commands](../infra/README.md#backups-and-restore), but without the two lines `forget`. The console works afterwards, and the phones wait.
3. **Do again by hand** what happened since the backup, in this order. Its time stands in the name of the file, in UTC. Look into the mailbox, into your notes and into the list of letters that your mail company has sent since then:
   1. **The team:** page _Staff_. Switch off whoever was switched off.
   2. **Somebody could be in danger, or bothers a child:** pause with the same reason as before. Without the line about a danger, the export of this family would talk about things that it must not. So set it also when that pause was over, and end it again.
   3. **A stranger was in the account:** pause the family with _Somebody else got into the account_, also when it was already playing again, and end the pause. Its old password would open the door otherwise. The family chooses a new one through its mailbox.
   4. **Any other pause:** set it again, and end those that had ended. Each confirmed grown-up gets the letter a second time, except about a danger. Say so when they ask.
   5. **Whoever has left** or asked for it is back. Write to them: we have to ask them to delete the account once more, in the app or with a letter.
   6. **What was switched off for everybody:** page _Live_, and [places that are not safe](../infra/README.md#a-wrong-or-dangerous-place-on-the-map).
4. **Open the game:** make it `CLOSED_PATHS=` again, and the command of step 1 once more.
5. **Friendships that have ended** are back, and we cannot end them from here. Ask the family that wrote to us to end it once more in the app. If somebody bothers a child, the pause of step 3 already keeps the two apart.

**A leak of data?** 1. Close the hole with the table above. 2. Do not delete logs. 3. Call the lawyer **today**: in the EU the authority must hear of it
[within 72 hours](https://eur-lex.europa.eu/eli/reg/2016/679/oj) (Art. 33 GDPR). 4. [Change the keys](../infra/README.md#keys).

## What nobody has tried yet

- No account at a store, no rented machine, no real phone, no map of a real country. Whoever is the first one corrects this page in the same hour.
- _Seen in a search result_: the help pages of Google did not open on this computer. Open them once before you count on them. Those of GitHub were read in their [public source](https://github.com/github/docs) on 30 December 2026. _Reported_: developers say so, and no page of the store does.
- GitHub plays every push with invented data: both apps on an emulator and a simulator, staging with backup and restore, production with its first start, a new version and two broken ones (`infra/test.sh`), the maps of an invented island.
  The clicks on the phone in 1.3 and the page about 16 KB come from memory.

[enroll]: https://developer.apple.com/programs/enroll/
[apple-agreements]: https://developer.apple.com/help/app-store-connect/manage-agreements/sign-and-update-agreements/
[apple-team]: https://developer.apple.com/help/glossary/team-id/
[apple-capabilities]: https://developer.apple.com/help/account/identifiers/enable-app-capabilities/
[apple-app-info]: https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/
[apple-iap-key]: https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/generate-keys-for-in-app-purchases/
[apple-notifications]: https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/enter-server-urls-for-app-store-server-notifications/
[apple-api-key]: https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api/
[apple-trader]: https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/
[apple-small]: https://developer.apple.com/app-store/small-business-program/
[apple-attest-env]: https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.developer.devicecheck.appattest-environment
[apple-create-iap]: https://developer.apple.com/help/app-store-connect/manage-in-app-purchases/create-consumable-or-non-consumable-in-app-purchases/
[apple-iap-limits]: https://developer.apple.com/help/app-store-connect/reference/in-app-purchases-and-subscriptions/in-app-purchase-information/
[apple-submit-iap]: https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase/
[apple-upcoming]: https://developer.apple.com/news/upcoming-requirements/
[play-start]: https://support.google.com/googleplay/android-developer/answer/6112435
[play-types]: https://support.google.com/googleplay/android-developer/answer/13628312
[play-testers]: https://support.google.com/googleplay/android-developer/answer/14151465
[play-billing]: https://developer.android.com/google/play/billing/getting-ready
[play-signing]: https://support.google.com/googleplay/android-developer/answer/9842756
[play-integrity]: https://developer.android.com/google/play/integrity/setup
[play-users]: https://support.google.com/googleplay/android-developer/answer/9844686
[play-products]: https://support.google.com/googleplay/android-developer/answer/1153481
[play-target]: https://support.google.com/googleplay/android-developer/answer/11926878
[play-pages]: https://developer.android.com/guide/practices/page-sizes
[play-staged]: https://support.google.com/googleplay/android-developer/answer/6346149
[apple-phased]: https://developer.apple.com/help/app-store-connect/update-your-app/release-a-version-update-in-phases/
[eas-monorepo]: https://docs.expo.dev/build-reference/build-with-monorepos/
[eas-android]: https://docs.expo.dev/submit/android/
[eas-ios]: https://docs.expo.dev/submit/ios/
[eas-archive]: https://github.com/expo/fyi/blob/main/eas-build-archive.md
[apple-fee]: https://developer.apple.com/support/enrollment/
[apple-roles]: https://developer.apple.com/documentation/appstoreconnectapi/userrole
[apple-numbers]: https://developer.apple.com/library/archive/technotes/tn2420/_index.html
[apple-outside]: https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/
[apple-testflight]: https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/
[apple-play-money]: https://developer.apple.com/help/app-store-connect/test-a-beta-version/testing-subscriptions-and-in-app-purchases-in-testflight/
[play-share]: https://support.google.com/googleplay/android-developer/answer/10632485
[play-fees]: https://developer.android.com/blog/posts/expanded-billing-choice-and-lower-fees-on-google-play
[play-tests]: https://support.google.com/googleplay/android-developer/answer/9845334
[play-license]: https://support.google.com/googleplay/android-developer/answer/6062777
[play-edits]: https://developers.google.com/android-publisher/edits
[play-folds]: https://developer.android.com/blog/posts/elevating-game-quality-foldables-large-screens-google-play
[play-adaptive]: https://developer.android.com/blog/posts/google-play-adaptive-quality-standards
[github-limits]: https://docs.github.com/en/actions/reference/limits
[github-reviewers]: https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments#required-reviewers
[github-environments]: https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
[github-review]: https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments
[github-package]: https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility
[pubsub-push]: https://docs.cloud.google.com/pubsub/docs/authenticate-push-subscriptions
