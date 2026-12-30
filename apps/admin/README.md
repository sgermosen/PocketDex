# The operations console

An internal web page for the people who run the game: numbers, families who need help, the risk queue, orders, festivals and the
team. React 19 and Vite, plain CSS, no UI framework, nothing from other servers.

```bash
npm run dev:demo -w @game/admin   # http://localhost:5173 with invented families, no server needed
npm run dev -w @game/admin        # the same in front of the real server on http://localhost:8787
npx vitest run --project admin    # tests; add a word to run only matching files
npm run walk -w @game/admin       # builds the console and walks through every page in a real browser
npm run build -w @game/admin      # dist/, which the game server shows under /admin/
```

**Demo accounts:** the sign-in page of `dev:demo` offers one for every role, and one that has never signed in. The code is always `123456`.
**First real account:** `npm run cli -w @game/server create-admin you@example.com`, or [DEPLOYMENT.md, 2.4](../../docs/DEPLOYMENT.md#2-staging-in-one-evening).

| Setting | When | What |
|---|---|---|
| `ADMIN_API_URL` | `npm run dev` | Another server for `/admin/api` and `/v1`. Default `http://localhost:8787` |
| `VITE_ASSET_KEY` | Build | Public key of the 3D models and sounds. The page _Assets_ checks their signature with it, exactly like the app |
| `VITE_CURRENCY` | Build | Currency of the store prices, for example `EUR`. Default `USD` |

They stand in the shell or in `apps/admin/.env`. Everybody can read them in the finished page, so they are never secret.

## Where things are

| Folder | What |
|---|---|
| `src/api/` | The only place that talks to the server. `client.ts` calls routes of `packages/core/src/routes.ts`, `sign.ts` signs them, `session.ts` keeps token and secret, `failure.ts` sorts everything that can go wrong |
| `src/live/` | The running game: the unpublished changes, the difference, the calendar. Pure functions, no React except `draft-context.tsx`. Their check is `checkLive` in `packages/content/src/live-check.ts`, because the server asks the same one |
| `src/lib/` | Ids and codes in words, numbers, money, dates |
| `src/ui/` | The design system: buttons, fields, dialogs, tables, badges, empty and failed states |
| `src/charts/` | Our own small SVG charts, each with a table of the same numbers |
| `src/parts/` | Bigger pieces that several pages use |
| `src/pages/<page>/` | One folder per page. All its words are in `texts.ts` |
| `src/shell/` | Navigation, counters, theme |
| `src/styles/` | `tokens.css` has every colour and size, for light and dark. Everything else only uses these names |
| `test/fake-server.ts`, `test/fake/` | The stand-in for the server |
| `test/walk-through.cjs`, `test/walk/` | The walk through the real pages |

## How things work

- **Roles** come from `ADMIN_ACCESS` in the core. `useMay()('PUT /admin/api/live')` says whether this person may do something. What is not
  allowed is not shown; the server decides again.
- **Loading** is `useLoad(key, (signal) => client.call(route, { signal }))`, shown by `<LoadView>`: skeleton, error with "Try again", data.
- **Every change** goes through `<ConfirmDialog>`: a title with the name, the effects one by one, a reason if the audit log wants one.
- **Live changes** are first a draft in this tab (`useDraft()`). _Publish_ shows the difference and the check, and the server asks the same check once
  more, so both refuse a mistake in the same words. When somebody else was faster, their version is loaded and the own changes go on top.
- **Addresses** are `#/page/part?filter`, so every view can be sent to a colleague: `hrefOf('players', [id], { tab: 'ledger' })`.
- **Token and secret** live in memory and in `sessionStorage`. Closing the tab signs out.
- **The names of creatures that children have invented** are never shown, only that there is one.

## Add something

- **A route:** first in `ApiRoutes` and `ADMIN_ACCESS` in the core, then in `test/fake/handlers.ts`. The compiler asks for it.
- **A page:** a folder in `src/pages/`, its name in `PageName` (`src/hooks/use-route.ts`), a line in `src/shell/nav.ts` and in `src/app.tsx`,
  a stop in `test/walk/tour.cjs`.
- **A rule for live changes:** in `packages/content/src/live-check.ts`, or in `live-gifts.ts` when it is about what may be sold or given away. The page and the
  server have it at once. A new field of `LiveConfig` needs its form in `apps/server/src/services/live-schema.ts` as well: the compiler names it.
- **An action in the audit log:** its words and icon in `src/lib/audit.ts`. Unknown actions are still shown, as they were stored.
- **A colour:** in both designs in `tokens.css`. `test/tokens.test.ts` checks the contrast.

## The walk

`npm run walk` opens every page in two designs and three sizes, and then does the work of a day: the first visit, a gift that needs a second
person, a refund, a new festival. It fails when the browser reports an error or a file does not arrive, when text is cut off or hard to read,
when a field, a column or a link cannot be recognised without seeing it, or when something is wider than the window. Pictures of all pages are
in `.shots/` afterwards: look at them after every visible change.

A line with `ERR_NETWORK_CHANGED` is not about the console: something else on your computer, such as a container, has changed the network
in this moment. Run that part again.

```bash
npm run walk -w @game/admin -- --only team     # only what has "team" in its name
npm run walk -w @game/admin -- --dev           # with the development build, where React reports more mistakes
```
