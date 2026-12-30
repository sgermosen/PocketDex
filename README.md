# Mirabrilla

**A family walking game with augmented reality.** Children and grown-ups walk around their own neighbourhood, find small friends called
**Brumigos**, notice how they feel, clear the Mist and make friends.

> Every tiny good moment of family life, such as a blanket fort, a lost sock or "five more minutes", leaves a little friend behind.

![All 368 Brumigos, each on the ground of its own globe](docs/images/brumigos.webp)

| | | |
|---|---|---|
| ![Soxolo, a laughing sock, and the card with its story](docs/images/store-1.webp) | ![A child with a frog hat and a first friend on a street of the globe](docs/images/store-2.webp) | ![Friends around the campfire, and a large Home button](docs/images/store-3.webp) |

- **368 original creatures** in 8 magic globes and 12 yearly festivals, each with its own feeling, soft spots, ribbon and story.
- **A globe is your neighbourhood**, at most 2 km around home. You have to walk. Slowly is fine.
- **Better with someone you love:** handshake, duet ribbon, family quests, family Cheer-Offs, trades that a grown-up approves.
- **Honest to parents:** no ads, no paid luck, no countdowns, no streaks, no strangers, and your position stays on the phone (for the map it asks for a square as big as a town, without a name).
- **Native** for iOS and Android with ARKit and ARCore. Open source, MIT.

**State:** in development, not in any store. `npm run status` counts what is there and what is missing.

## Start here

| You are | Read |
|---|---|
| Curious about the plan | [`docs/MASTER_PLAN.md`](docs/MASTER_PLAN.md) |
| A developer or an AI agent | [`AGENTS.md`](AGENTS.md), then `npm run status` |
| A writer or designer | [`docs/STORY_BIBLE.md`](docs/STORY_BIBLE.md) |
| About to launch it | [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) |

## Run it on your computer

You need Node 22.12 or newer and ffmpeg. No account and no key. On Windows install [WSL](https://learn.microsoft.com/windows/wsl/install) and do everything inside of it.

```bash
npm ci                            # its advice "npm audit fix --force" would break the app
npx playwright install chromium   # the browser that draws the models
npm run assets                    # builds the 3D models and sounds, about five minutes the first time
npm run dev                       # the whole game on your computer
```

The app is at http://localhost:8081 (the tab at the left edge has buttons to walk, to wait and to pay), the console at http://localhost:5173, the server at http://localhost:8787/healthz.

The console wants an account. To look around: stop the game with Ctrl+C, then `npm run dev:demo -w @game/admin`. It offers accounts of invented people, and the code is always 123456. An account for the console of your own server is made while the game is stopped, too:
`npm run -s cli -w @game/server create-admin you@example.com` prints a password. Then `npm run dev` again.

## Licence

Code: MIT, see [`LICENSE`](LICENSE). Map data © OpenStreetMap contributors (ODbL).
