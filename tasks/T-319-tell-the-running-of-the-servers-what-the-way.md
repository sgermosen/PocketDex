---
id: T-319
title: Tell the running of the servers what the way to the first families has taught us
phase: 2
tier: haiku
size: S
area: ops
status: open
needs: [T-106]
files: [infra/README.md, .env.example]
verify: node tools/tasks.mjs check && npx vitest run --project tools documents
parts: []
---

## Goal
[T-299](T-299-bring-an-owner-who-has-only-our-documents-from.md) led an owner from the first clone to the first families. Seven pieces belong into `infra/README.md` and `.env.example`, and both files were in the hands of T-106. Until they stand there,
the second machine for the copies does not work as described, and nobody finds out what ends on which day.

## Steps
Paste the seven pieces below, each at the place that it names. They are written, tried and proofread. Read the place first: when T-106 has changed the words around it, its words win. Then look at the page on GitHub: are all three tables whole?

## Easy to get wrong
- Piece 4 replaces the block with `crontab`, it does not stand beside it: the old line fails as soon as the key is restricted, because the paths of `rrsync` begin at its own folder. It was tried on 30 December 2026 with a real `sshd`
- What no page says is marked in the text ("not tried by us"). Leave these words where they are

## Done when
- [ ] All seven pieces stand in their places, and the old `crontab` of the second machine is gone
- [ ] `npx vitest run --project tools documents` is green: it follows every link

## Ready to paste
**1. `infra/README.md`, table of the files, instead of the line `test.sh`, `test-maps.sh`:**

~~~~md
| `test.sh`, `test-production.sh`, `test-maps.sh` | The whole life of a server with invented data, the first start of production with a new and two broken versions, and the way of the maps. Need only Docker and Node |
~~~~

**2. `infra/README.md`, "Commands for every day", behind "Write to a parent again …":**

~~~~md
| Delete a family that asks for it | No command. Open `https://play.example.com/link/leave`, type the address of its account, and the parent decides in the letter. [The whole answer](../docs/legal/SAFETY_CONCEPT.md#a-parent-wants-to-delete) |
~~~~

**3. `infra/README.md`, "New version, and the way back", at the end of the paragraph "First the server, then the app in the stores …":**

~~~~md
Before the app: a higher `version` and the frozen ids, [DEPLOYMENT.md, way A](../docs/DEPLOYMENT.md#way-a-github), step 3.
~~~~

**4. `infra/README.md`, "Backups and restore", instead of the block with the crontab of the second machine.** The sentence above it stays:

~~~~md
Once, on the second machine: `ssh-keygen -t ed25519 -N '' -f ~/.ssh/copy && cat ~/.ssh/copy.pub`. Once, on the server, as root:

```bash
apt install rsync
useradd --create-home --shell /bin/sh copy && install -d -m 700 -o copy -g copy /home/copy/.ssh
nano /home/copy/.ssh/authorized_keys        # one line. This key opens this one folder, only for reading:
# restrict,command="rrsync -ro /srv/mirabrilla/infra/backups/production" ssh-ed25519 AAAA... (the line that you have just seen)
```

Then on the second machine. The path is only `/`, because the key sees nothing else:

```bash
rsync -a -e 'ssh -i ~/.ssh/copy' copy@play.example.com:/ /backup/        # by hand the first time: it asks whether you know this machine
crontab -e
```

```cron
40 * * * * rsync -a --ignore-existing -e 'ssh -i ~/.ssh/copy' copy@play.example.com:/ /backup/ && find /backup -name 'mirabrilla-*' -mtime +14 -delete
```

**Look on the next day** whether there are new files: nobody tells you when there are none.
~~~~

**5. `infra/README.md`, at the end of "Keys", before "## Alarms":**

~~~~md
### What ends, and when

Into your calendar on the day on which you make it, and once more a month before.

| What | When | And then |
| --- | --- | --- |
| Apple's membership | Every year. It renews by itself only with _Auto-renew_, and only in some countries ([Apple](https://developer.apple.com/support/renewal/)) | Nobody can load the app any more. Who has it goes on |
| Agreement for paid apps | With each new version of it, and after a gap in the membership ([Apple](https://developer.apple.com/help/app-store-connect/manage-agreements/sign-and-update-agreements)) | Nobody can buy until the Account Holder accepts it |
| A build in TestFlight | After 90 days ([Apple](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview)) | Test families need a new one |
| Target API level at Google | Every year in August. Level 36 since 31 August 2026, 37 from August 2027 ([Google](https://developer.android.com/google/play/requirements/target-sdk), [2027](https://developer.android.com/blog/posts/google-play-adaptive-quality-standards)) | Google takes no new version |
| Token with which the server fetches its image | On the day that you chose when you made it. A public package needs none (not tried by us) | `deploy.sh` says "denied", the old version goes on |
| Domain | Every year, at your registrar: let it renew by itself | Everything stands still, and somebody else may buy the name |
| Restore drill | Every three months, by a different person | You do not know whether you have backups |
| Maps | Every half year | New streets are missing |
| List of eclipses | End of 2030, `packages/core/src/eclipses.ts` | Walks go on under a covered sun |

The certificate of the website renews by itself, and `check.sh` calls when it does not.
~~~~

**6. `.env.example`, the line above `#GOOGLE_CERT_SHA256`:**

~~~~bash
# SHA-256 of the app signing key: docs/DEPLOYMENT.md, section 3.3, line 5. Several (upload key, test builds) are separated by commas.
~~~~

**7. `infra/README.md`, "New version, and the way back", behind "… it shows why and brings back the old version by itself.":**

~~~~md
**Your connection breaks in the middle?** The update goes on alone, to the last server or back to the old version. Connect again and look: `sh infra/stack.sh production ps` names the version of every server. Whoever begins a second update meanwhile reads that one is still going on. Ctrl+C does stop it,
and then it says which line leads on and which one back.
~~~~
