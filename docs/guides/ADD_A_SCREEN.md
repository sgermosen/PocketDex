# Build a screen of the app

A screen is **a folder in `apps/mobile/src/features/`, its words in two languages, one line in a list, and a test that plays it**. Everything that is named here exists: `grep` for it. Helpers
that do not exist yet have their own task, see [section 17](#17-helpers-with-their-own-task).

Look at every component and effect first: `npm run dev`, open http://localhost:8081, then type `__game.nav.push('gallery')` into the console of the browser. The source of these pages,
`apps/mobile/src/features/gallery/pages/`, is the best collection of examples. The first real features are `outing` (handshake and campfire) and `globe` in `apps/mobile/src/features/`.

## 1. The way

1. Read your task, the lines about your screen in [UX_BLUEPRINT.md](../UX_BLUEPRINT.md), and its sections 1 and 12: the rules for every screen.
2. Write the words: `packages/i18n/src/en/<area>.ts` and `packages/i18n/src/es/<area>.ts`.
3. Put whatever can be wrong (sorting, counting, which step comes next) into a module without React, with a test.
4. Write the component, `index.ts`, and one line in `apps/mobile/src/features/index.ts`.
5. Play it in `e2e/<name>.spec.ts` and **look at every picture** in `.shots/<name>/`, in both languages.
6. `npm run check`, then the `verify` command of the task.

## 2. The folder, and one complete example

`apps/mobile/src/features/<name>/` holds `index.ts` (which screens there are and how they open), one file per screen, and beside them modules without React for everything that can be wrong. The tests of these modules are in
`apps/mobile/test/features/<name>.test.ts`, the flow in the real app is `e2e/<name>.spec.ts`, the words are `packages/i18n/src/en/<area>.ts` and `es/<area>.ts`.

A feature may import `ui`, `nav`, `state`, `services`, `stage`, `fx`, `contracts`, `@game/core` and `@game/i18n`, and the two folders that several features share: `meet` (the question about the
feeling, the table with the charms, the ribbon) and `games` (the soothing games). Never another feature: `nav.push('species', { id })`. Never `@game/content`: the
content of the player, in the right language, is `useGame((g) => g.content)`. This is a small version of the bag; the real one has its own task.

```ts
// packages/i18n/src/en/bag.ts. In es/bag.ts the same keys, and `as const satisfies Translation<typeof source>` at the end
export const bag = {
  title: 'Your bag',
  inside: { one: '{count} thing inside', other: '{count} things inside' },
  use: 'Use',
  empty: { title: 'Still empty', text: 'Wishing wells like to fill it.' },
} as const;
```
```ts
// apps/mobile/src/features/bag/pockets.ts
import type { ItemDef, PlayerState } from '@game/core';

export interface Pocket {
  item: ItemDef;
  count: number;
  /** false: treats are fed, seeds are planted, keepsakes belong to a Glow-Up, each of them on its own screen. */
  usable: boolean;
}
const ELSEWHERE: ReadonlySet<ItemDef['kind']> = new Set(['treat', 'seed', 'glowup']);

/** Everything that is really there, in the order of the item list. An item that this version does not know is left out. */
export const pockets = (bag: PlayerState['bag'], items: readonly ItemDef[]): Pocket[] =>
  items.flatMap((item) => {
    const count = bag[item.id] ?? 0;
    return count > 0 ? [{ item, count, usable: !ELSEWHERE.has(item.kind) }] : [];
  });
```
```tsx
// apps/mobile/src/features/bag/BagScreen.tsx
import type { ItemId } from '@game/core';
import { useMemo } from 'react';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, EmptyState, feel, iconOr, Page, Row, Rows, toast, useText, Words } from '../../ui/index.ts';
import { pockets } from './pockets.ts';

export function BagScreen() {
  const t = useText();
  const bag = useGame((g) => g.player.bag);
  const items = useGame((g) => g.content.items);
  const things = useMemo(() => pockets(bag, items), [bag, items]);

  function use(item: ItemId): void {
    const result = useGame.getState().run({ type: 'item.use', item });
    if (result.ok) return; // sounds, notes and flying rewards come by themselves
    feel.softNo();
    toast({ text: t(`common.error.${result.error}`), key: 'refused' });
  }

  return (
    <Page title={t('bag.title')} icon="bag" onBack={nav.back} backSign="close">
      {things.length === 0 ? (
        <EmptyState icon="bag" title={t('bag.empty.title')} text={t('bag.empty.text')} />
      ) : (
        <>
          <Words color="soft">{t('bag.inside', { count: things.length })}</Words>
          <Rows>
            {things.map(({ item, count, usable }) => (
              <Row
                key={item.id}
                icon={iconOr(item.icon)}
                title={t('common.timesItem', { count, item: item.name })}
                text={item.description}
                end={
                  usable ? (
                    <Button label={t('bag.use')} hint={item.name} kind="secondary" onPress={() => use(item.id)} />
                  ) : null
                }
              />
            ))}
          </Rows>
        </>
      )}
    </Page>
  );
}
```
```ts
// apps/mobile/src/features/bag/index.ts. Each screen on its own line and `component` first: `npm run status` counts it only like this
import type { ScreenTable } from '../../contracts/nav.ts';
import { BagScreen } from './BagScreen.tsx';

export const screens = {
  bag: { component: BagScreen, presentation: 'sheet' },
} satisfies ScreenTable;

// apps/mobile/src/features/index.ts: one import, and one name in the list FEATURES
import { screens as bag } from './bag/index.ts';
```
```ts
// apps/mobile/test/features/bag.test.ts
import { content } from '@game/content';
import { expect, it } from 'vitest';
import { pockets } from '../../src/features/bag/pockets.ts';

it('shows what is inside in the order of the item list', () => {
  expect(pockets({ 'seed-small': 2, 'wind-chime': 1, gone: 4 }, content.items)).toMatchObject([
    { item: { id: 'wind-chime' }, count: 1, usable: true },
    { item: { id: 'seed-small' }, count: 2, usable: false },
  ]);
});
```

With parameters: `export function SpeciesScreen({ params }: { params: Screens['species'] })`, optional ones `params?.item`. All names and parameters are fixed in `apps/mobile/src/contracts/nav.ts` (`Screens`).

## 3. Moving between screens

`import { askGrownUp, askOnce, nav, openOutside, useArrived, useAwake, useHidden, useInFront, useLeaveGuard, useMusic, useUndisturbed, useWayBack } from '../../nav/index.ts';`

| You want to | Write |
|---|---|
| open a screen | `nav.push('species', { id })` |
| go to one of the five big places, or home | `nav.reset('globe')`: everything above goes away, nobody is asked |
| go back or close a sheet | `nav.back()`. On the last screen it leads to `globe` |
| open a small sheet that only your screen needs | `nav.tray(PotTray, { pot })`, for a list `nav.tray(Everybody, undefined, { tall: true })`. See below |
| ask before somebody leaves | `useLeaveGuard(playing ? () => ask({ title, no: true }) : null)`. Counts for "back", not for `nav.reset` |
| show several pages in one screen | `<Page onBack={back}>` for each of them, and `useWayBack(back)` beside it: otherwise the way back of an Android phone closes the whole screen from the last page. One component says it at a time, null = another one does. A sheet that is pulled down closes with all its pages |
| ask for the grown-up | `grownUp: true` in `index.ts` asks by itself, and whoever leaves the last of these pages in any way locks the door. For one button on a page that everybody can open: `if (!(await askOnce())) return;` It asks every time, and the door is closed behind the answer. `askGrownUp()` opens the rooms of the grown-ups for five minutes: only in front of their own pages and trays |
| leave the app | `openOutside('https://...')`, `openOutside('mailto:...')`, from every page: the question for the grown-up is part of it. Only fixed addresses, never one that somebody typed or that the server sent |
| hand over a file | After the question `services.device.shareFile(uri, 'application/json')`, with `uri` from `services.assets.temporary(name, bytes)`. false = this phone cannot share |
| know if a screen is built | `nav.has('photo')`. Leave its button out until it is there; then the button appears by itself |
| play the music of this screen | `useMusic('garden')`, `null` = no wish: the piece before plays on until somebody wishes another one |
| keep the phone bright | `useAwake()`, `useAwake(playing)` on every screen where people look without touching: walk, encounter, story, a code to scan. Not on lists. After five quiet minutes the phone may sleep all the same |
| let nobody take a picture of a page | `if (useHidden(shown))` and only then draw what is secret. No screenshot, and an empty page in the list of open apps (Android). Only the place of a globe is worth that: families are allowed to photograph everything else |
| let another phone read a code from a page of the grown-ups | `useUndisturbed(shown)`. The question *Is a grown-up still here?* would lie on the code after five minutes. It waits, and comes as soon as somebody goes on. Not where the code should hide while they are asked |

| In `index.ts` | Meaning |
|---|---|
| `presentation: 'full'` | A page of its own. Every screen that shows its own 3D scene is `full` |
| `presentation: 'sheet'` | Slides over the full screen below it, which stays visible. It lies on **that screen**, not on the 3D picture. Needs `onBack={nav.back} backSign="close"` |
| `tall: true` | For a sheet: always as tall as possible, for a list or for something that loads. Otherwise a sheet is as tall as what lies on it |
| `tab: 'garden'` | Only globe, garden, album, saga, family: tab bar and HUD are there, no way back |
| `hud: true`, `false`, `'thread'` | HUD without a tab, none, or thread instead of Light |
| `grownUp: true` | Asks first, looks calm (`useTheme().grownUp`), closes together with the parent area |
| `holds: true` | Thumbs are held on it, and one that is quicker than the picture counts. Lay `<FirstMoments />` over what answers to one short touch yourself (`features/outing/Handshake.tsx`) |

- **What nobody can see goes to sleep:** state and scrolling stay, effects are cleaned up and run again when it wakes. So an effect can run many times. Work that must happen once belongs into a handler.
  A screen under a sheet stays awake: `useInFront()` is false then.
- Only a part of your screen has to wait, for example a game while somebody walks on: put `<Covered on={waits}>` (`src/nav/Covered.tsx`) around it. It keeps what was done, nobody sees or touches it, and `useInFront()` is false in it.
- **What has just come to the front takes no touch in the first 0.4 seconds after its first picture**, a page as well as a sheet or a question, and also the page below a question that has just been answered: children touch everything twice, and the second one would hit what nobody has seen yet. You do nothing for it. Inside of your
  own page it is your matter: a big step must not turn into another one under the same finger. `<FirstMoments key={step} />` as the last child does it. After a game fingers play on for a second or two, so what follows it takes a touch only
  when its best part has been seen: 1.2 seconds in the encounter (`Onward.tsx`).
- **A full screen glides in from 20 points below.** Whoever measures a place in the window (`measureInWindow`) before it stands still gets a wrong one: wait for `useArrived()`.
- **A small sheet that only your screen needs** (one pot, a choice, a password) is a tray: a component with a `<Page onBack={nav.back} backSign="close">` that gets `{ params }`. It is a screen without a name: "back", music, sleep and
  `nav.current` work as if it were a part of the screen below, in tests its testID is `tray-<that screen>`. `params` stay as they were when it opened: whatever changes comes from the stores, an answer goes back through a setter in
  `params` or through a store. It never asks for a grown-up by itself: `if (await askGrownUp()) nav.tray(...)`.
  Never put a `<Sheet>` into your own screen: it lies below the tab bar, and "back" closes the whole screen. What others open as well is a screen with a name, such as `ways` on the globe.
- **Who plays what:** welcome `main-theme` · globe, encounter, saga and stage the theme of the globe, `useMusic(realm.theme.music as MusicId, wonder)` with the type from `@game/sound-factory/ids`; `wonder` 0 to 1 mixes in the
  layer of an encounter · garden `garden` · album, species, creature `album` · match, coop `cheer-off`, against a guardian `guardian` · campfire `campfire` · festival `festival` · all others no wish.

## 4. Questions, notes, sounds, celebrations

From `../../ui/index.ts`, if nothing else is said:

| You want | Write |
|---|---|
| A question | `if (await ask({ title, text, icon, yes: { label, icon, kind: 'danger' }, no: true })) ...` `no: true` = "Not now" with a cross; an own word needs an own `icon`; touching the background = no. The same question a second time, while the first one waits, = no as well. `picture` takes a `<Portrait>`, `field` a `<TextField>` for grown-ups, `grownUp: true` = calm paper. Title and text are read aloud when the family wants it, never what grown-ups are asked |
| Something to confirm | `await tell({ title, text, icon })` |
| A small note | `toast({ text, icon?, species?, key?, onPress? })`: as long as a slow reader needs, at most 12 seconds. The same `key` replaces the older one, `takeBack(key)` removes what is not true any more. While a question is open it waits. Never for something that needs an answer |
| An answer to a touch | Buttons and rows have it. Own gestures: `feel.tap()`; also `back open close tab on off step success softNo page` |
| A sound | `services.audio.play('sticker-press')`. Loop: `const loop = services.audio.loop('ribbon-draw'); loop.set({ rate: 1.2 }); loop.stop()`. Ids: `packages/sound-factory/src/ids.ts` |
| A tick in the hand | `services.haptics.play('tick')`, `'soft' 'light' 'medium' 'success' 'warning'`; `const stop = services.haptics.heartbeat(onBeat?)`, a beat every 0.91 seconds |
| A voice | `<Speaker>` and `<StoryPlayer>` read aloud by themselves when the family wants it. What a page asks as soon as it is there: `useSaid(text)`, null = nothing. When two of them are new at the same moment the last one is heard, and a page cuts off what one of its own parts says. Else `const stop = say({ text, who?, language: useTheme().language })`, and `stop()` when the screen goes. It stops only this line: the next screen is speaking by then, so never `hush()` in a cleanup |
| A story of a globe | `nav.push('story', { beats: 'intro', stage })` or `realm` instead of `stage`, only after a touch. The screen remembers by itself that it was heard. Which stories there are, which of them were told and which one was earned: `state/stories.ts` |
| A celebration | `playFx('confetti', { at?: { x, y }, tints? })` from `../../fx/index.ts`; also `'burst' 'hearts' 'puffs'`. In the 3D picture: section 8 |
| A reward that flies | What a command brings flies by itself, out of the button that was touched. Else `flyRewards([{ icon: 'light', amount: 5, to: 'light' }], from?)`; a place to land: `useFlightTarget('bag')` |

**Most of this happens by itself.** `apps/mobile/src/fx/reactions.ts` answers what the rules report (rewards, level ups, hearts, quests, pots, stages...) with sound, note and flight. Look there before you
play anything: a second answer is noise. Only these are left to their screens: `encounter.*`, `purified`, `slipped`, `glowup`, `match.result`, `together`, `outing.ended`. While `welcome`, `handshake`,
`encounter`, `campfire`, `glowUp`, `match`, `coop`, `story`, `photo` or `settings` is in front, these notes wait until it is left. The answer to a touch, your own `toast`, comes everywhere.

## 5. The player and the content

`import { payments, useDevice, useGame, useParty, useSession, useWorld } from '../../state/index.ts';` All fields with comments: `apps/mobile/src/contracts/state.ts`.

In a component `const light = useGame((g) => g.player.light.current)`, one small thing per line. In a handler `const { player, content } = useGame.getState()`.

**A selector returns something that is stored, never something new.** `useGame((g) => allQuests(g.player))`, `.filter(...)`, `Object.values(...)` or `{ a, b }` make a new object every time, and React stops with
"Maximum update depth exceeded". Select what is stored, then `useMemo`.

| Store | Holds | Does |
|---|---|---|
| `useGame` | `player`, `content`, `phase`, `sync` 'guest' 'synced' 'waiting' 'offline' | `run(command)`, `wouldRefuse(command)`, `onEvents(listener)`, `onServer(call)`, `syncNow()`, `startGuest(profile)`, `forget()` |
| `useDevice` | `settings` {locale music sounds haptics calmMotion bigButtons readAloud leftHanded arEncounters batterySaver reminder}, `locale`, `globe`, `region`, `parentUntil`, `quietPlaces` (how many places a grown-up has called "not safe") | `change(patch)`, `placeGlobe({ center, radiusM, salt? }, seen?)`, `removeGlobe()`, `lookAround(square)` (one square of the map, for looking only), `keepQuiet(pos)`, `forgetQuiet()`, `askGrownUp(reason)`, `closeParentArea()` |
| `useSession` | `status` 'guest' 'signedIn', `role` 'adult' 'kid', `playerId`, `family`, `approvals`, `friendCode`, `emailVerified`, `problem` null 'expired' 'suspended' 'importRefused', `deleteAfter`, and only for grown-ups `email` (never write it anywhere), `nextCap` {cents at} | `register`, `login`, `pair(code)`, `refresh()`, `logout()` |
| `useWorld` | `near`, `wells`, `calm`, `tooFast`, `outside`, `moving`, `mode`, `sensors`, `pos`, `headingDeg`, `route`, `map` | `start(mode)`, `stop()`, `strollTo(pos)`. Changes often: select single fields |
| `useParty` | `code`, `members`, `emotes`, `coop`, `problem` | `create join leave emote openCoop ready begin act closeCoop` |
| `payments` | | `prices(offers)`, `buy(offer, forPlayerId, reason)` |

`player` is `PlayerState` in `packages/core/src/state.ts`. `content` has the lists `species items cosmetics offers quests realms events starters` and the maps `speciesById itemById cosmeticById offerById questById
realmById eventById wildByRealm lines`. Everything that is counted comes from `@game/core`, with `const clock = { now: services.clock.now(), tz: services.clock.tz() }`:

| Theme | Functions |
|---|---|
| Creatures | `heartsOf(love)` 0-5, `heartProgress(love)` 0-1, `statsOf(species, level, hearts)`, `strengthOf(species, creature)`, `levelCost(level)`, `levelLimit(keeperLevel)`, `canTrade(player, creature)`, `softSpotsOf(element)`, `glowUpCheck(player, creature, content, clock, together?)`: null, or every requirement with have and need |
| Keeper | `xpToNext(level)`, `lightCap(player, now)`, `hasPass(player, now)`, `masteryLevel(points)` |
| Goals | `targetOf(objective)`, `questDone(quest)`, `allQuests(player)`, `currentStage(player, content)`, `peekStage(player, realm, stage)`, `goalMet(stage, progress, i)`, `matchOpen(player, stage, progress)`, `realmShare(player, realm)` |
| Time | `dayKey(clock)`, `daypart(clock)`, `minuteOfDay(clock)`, `activeEvents(content, clock)`, `nextEvent(content, clock)`: `{ event, days }` or null |
| Who comes | `forecast(content, player, clock, ring, count?)`, `rideGuests(content, player, clock, ring)` |
| Playing | `miniGameFor(mood, helper, rarity)`, `SEAL_PATHS`, `duetHalves(seal)`, `scoreTrace(line, drawn, tolerance?)`, `gradeOf(quality)`, `suggestTeam(player, stage.match, content)`: whom Wick would take, `soloSetup`, `createMatch`, `legalActions`, `playMatch`, `ringTiming(offMs, tolerance?)`: how good a tap was |
| Names and looks | `nickname(seed)`, `cleanPetName(text)` (null = not allowed), `DEFAULT_AVATAR`, `BODY_SIZES`, `SKIN_TONES`, `HAIR_STYLES`, `HAIR_COLORS`, `AIDS` |

## 6. Changing something

Only a command changes the player. All of them with comments: `packages/core/src/commands.ts`. The answer is there at once, also without a network; the app sends the command later by itself.

```ts
const result = useGame.getState().run({ type: 'creature.feed', uid, item });
if (!result.ok) return void toast({ text: t(`common.error.${result.error}`), key: 'refused' });
const love = result.events.find((event) => event.type === 'love'); // what has happened, for the picture on this screen
```

- `result.message` is English and for developers. Never show it.
- What only a grown-up may do (`safety.update`, another age): `run(command, { parent: true })` after the question. With an account, purchases and other children: `PUT /v1/family/players/:id/safety`. Name, figure and age of a child: `PATCH /v1/family/players/:id`.
- "Is it possible now?" is a question for the rules: `useGame.getState().wouldRefuse(command)` is the code of the refusal or null, and nothing happens. So no button leads to a closed door. For more than yes and no: `glowUpCheck`,
  `matchOpen`, `lightCap`... Never copy a number: `BALANCE` from `@game/core` has them all.
- Something was seen: `run({ type: 'flag', key: 'tip:garden', value: 1 })`, then `player.flags['tip:garden']`. Keys begin with `seen`, `tip` or `ui`.
- Commands, requests, logs and texts never contain a position. The network service refuses a body with coordinates.

## 7. Asking the server

`import { services } from '../../services/index.ts';` Routes, bodies and answers are typed: `packages/core/src/routes.ts`.

- `await services.net.call('GET /v1/family/report', { query: { days: '7' } })`. A call that changes the player goes through `onServer`, which sends waiting commands first and takes the new state over:
  `await useGame.getState().onServer(() => services.net.call('POST /v1/gifts/:id/open', { params: { id } }))`.
- **A list from the server** loads by itself: when the screen opens or comes to the front, when the app or the connection comes back, and when the server says that something with this topic has changed.

  ```ts
  // at the top of a file, once for all screens: import { createLoaded } from '../../state/loaded.ts';
  const parcels = createLoaded<readonly GiftInfo[]>([], () => services.net.call('GET /v1/gifts'));
  // on the screen: import { useLoaded } from '../../state/use-loaded.ts';
  const { value, state, error, again } = useLoaded(parcels, 'gift');
  ```

  `state` is 'loading' until the first answer, 'ready', or 'problem'. After a problem the old `value` is still there: show it, and say above it what is wrong. A guest asks nobody: ready and empty.
- **Friends and family**: `useFriends()` → `{ friends, state, error, again }` and `peopleOf(family, playerId, friends)` → everybody who can get something, both from `../../state/people.ts`. To choose one of them: `<PeoplePicker>` (section 9).
- A call rejects with a `NetError` (`apps/mobile/src/contracts/services.ts`): `code`, `status`, `retryAfter` in seconds. **`problemText(t, error)`** from `ui/index.ts` says it in the words of the family. It also takes a refusal of
  `run`, and a code alone such as `useSession().problem` or `'guest'`. Look at `code` only where something else happens than a sentence. Codes of the phone: `offline`, `timeout`, `session` (a guest, or signed out), `clockWrong`,
  `badReply`, `http<status>`. Codes of the server with their meaning: `API_ERROR_CODES` in `packages/core/src/api.ts`.
- A route that nobody has built yet answers `notFound` with status 404. `npm run status -- --details` lists them. Build against the type.
- Player, family and approvals (`useSession`) are refreshed by the app: do not load them yourself.

## 8. The 3D picture

One picture stays behind all screens: `import { OnStage, useStageApi } from '../../stage/index.ts';` Everything with comments: `apps/mobile/src/contracts/stage.ts`. All parts of the frame at the same time, with long and short texts:
`__game.nav.push('gallery', { page: 'frame' })`.

```tsx
<OnStage
  scene={{ kind: 'showcase', subject: { creature } }} // an object literal is fine: only a real change reaches the picture
  title={species.name}
  onBack={nav.back} // is only there together with a title. Without one: an IconButton in `under`
  under={<Speaker text={line} />} // below the header: a ribbon, one note, somebody who talks
  side={<IconButton icon="photo" label={photo} onPress={shoot} />} // round buttons at the edge of the thumb, right or left
  panel={<Words>{species.moment}</Words>} // paper as high as its text; what is too long scrolls and runs out softly
  footer={<Button size="big" wide label={t('common.button.letsGo')} onPress={walk} />} // the one big next step
  instead={<Portrait species={species} size={200} />} // drawn in the middle when there is no 3D picture. Gets smaller and makes room for `side` by itself
/> // children: toys over the free middle, a ribbon to draw, faces to choose
```

- `OnStage` keeps the edges free for phone, HUD and tab bar, measures its parts, and the camera puts the subject into the middle of what is left. A part that is `null` takes no room. A panel never takes more
  than half of what is free, and on a phone of 320 x 568 the picture keeps 90 points under HUD, title, panel, footer and tab bar. If that is not enough for your subject, the texts are too long.
- Small notes (`toast`) find their place by themselves (`noteSpot` and `noteShape` in `apps/mobile/src/ui/shell/toasts.ts`): over the HUD, because below it the buttons of the screen begin; on a high phone over the 3D picture below
  the title and `under`; over a sheet above the way back; while somebody types over the title. A frame of your own over the picture says where its top ends: `useNotesBelow(points)`, counted from the safe edge.
  A screen with a great moment of its own (somebody comes out of a pot) lets the news wait until it is over: `useNewsWait(true)`. A refusal still comes at once.
- By hand only when the parts lie differently (`features/outing/Handshake.tsx`): `useStage(scene, { covers: { top, bottom } })` with the points that are hidden at the edges, and `useSafeAreaInsets()` with `useRoom()`.
- **Touches reach the picture only where nothing lies above it.** `OnStage` lets them through, a container of your own needs `pointerEvents="box-none"`. A `<Page>` catches all touches, also where it is empty: right for lists, wrong here.
- **Whatever can be tapped in the picture also has a button.** Screen readers and big buttons need it, and most tests play in front of a painted sky where nothing can be tapped. Only the globe is drawn there as well, as a flat map of felt that can be tapped like the 3D one (`stage/flat/`). `useStageMissing()` is true there.
- A model that is not on the phone yet is an egg in the scene and a drawing in `<Portrait>`: nothing to do (T-024 loads them in time). Only where somebody has to read its face an egg will not do: `useModelMissing` from `../../meet/index.ts`
  says when to draw the friend yourself, and `painted: true` in the encounter scene leaves its place free.
  Who wants to show how much of a globe or a festival has arrived: `usePack(species.eventId ?? species.realm)` from `../../services/use-pack.ts` is 1 = there, 0 to 0.99 = on its way, -1 = missing;
  `services.assets.ensure(id)` loads it and rejects without a network.
- A screen with an opaque ground of its own calls `useCoversStage()`: the hidden picture rests and the phone stays cool. `<Page ground="paper">` does it by itself.
  The app takes such a ground for paper and writes the clock and the battery of the phone in dark letters. If it is dark up there, bring a `<StatusBar style="light" />` of your own (`features/festival/Wall.tsx`). A browser shows nothing of that, only the real apps do.
  Name your screen beside `festival` in `src/debug/parade.ts` then, or `npm run look -- phone` says that its clock is white on paper.

| You want to | Write |
|---|---|
| choose the scene | `scene` of `OnStage`, or `useStage(scene, { covers })`. `null` = no wish. The newest screen decides; when it goes, the scene below comes back |
| play an effect | `const stage = useStageApi(); stage.cue({ cue: 'trick', key: uid, trick })`. During a change of scene it waits up to 4 seconds |
| hear taps | `useEffect(() => stage.onTap((tap) => { if (tap.on === 'creature') open(tap.key); }), [stage, open])` |
| know that it can be seen | `stage.ready()` |
| lay a button on a place of the picture | Take it away while `useTurned()`: a finger has turned the picture. In the garden it comes back by itself, and the buttons with it (`features/garden/PotChips.tsx`) |
| take a picture | `const uri = await stage.snapshot()`, null = this phone has no 3D view. After `askOnce()`: `services.device.saveImage(uri)` or `shareImage(uri)`. There is only ever one; `await stage.forgetPicture()` throws it away |
| show friends in the real room | `const room = useRealRoom(mode)`, see below |

| Scene | Fields | Its own cues | Taps |
|---|---|---|---|
| `title` | `lit` | | |
| `globe` | `view` 'follow' (behind the keeper) 'overview' (from outside, with the little world under the glass; from one to the other the stage flies by itself), `lookAt?` = key of somebody in `useWorld().near`: while the keeper stands, the camera turns there. Reads `useWorld` by itself | | creature, well, home, gate, ground, keeper |
| `encounter` | `creature`, `mist` 0-1, `realm`, `charm?` | `charm mistPuff trueColours leave` | creature |
| `showcase` | `subject`: `{ creature }`, `{ keeper }` or `{ model }`, `realm?`. A finger turns it | | creature, keeper |
| `glowup` | `from`, `to`, `step` 'before' 'glow' 'after' | | creature |
| `match` | `realm`, `own`, `ownActive`, `foe`, `resting` | `cheer leave` | creature |
| `campfire` | `friends`, `keeper` | | creature, keeper |
| `photo` | `creatures` (one to three, side by side; each has its own `clip`), `realm`, `keeper?`. Whoever joins later walks in. The only scene that is ever photographed | | creature, keeper |
| `garden` | `focus?` = uid of a friend or `pot-<id>`: the camera goes there, the friend stays and looks at us. Reads friends, pots and the time of day by itself, and plays the sound of a touch, too | | creature, pot, door (`to` 'shop' 'wardrobe' 'photo'), ground |

All scenes answer `shake confetti trick clip hearts`. A creature is `{ key: uid, speciesId, prismatic, size }`, a keeper `{ avatar: player.profile.avatar, equipped: player.wardrobe.equipped }`. Values such as `mist`,
`step` or `ownActive` change inside the scene; another kind, creature or globe closes a curtain of mist for about a second.

**The real room** (`stage/ar`) takes the place of the picture for a while. The scene of `OnStage` stays: whoever closes the camera sees the same state again.

```tsx
const room = useRealRoom({ mode: 'encounter', creature, mist }); // or { mode: 'photo', creatures }, up to three. null = not now
<OnStage
  under={<RoomSigns room={room} />} // what Wick says while he looks for the floor, and the way back. Nothing while it is closed
  footer={room.can && !room.open && <Button icon="room" label={t('ar.button.enter')} onPress={() => void room.enter()} />}
/>
```

- `can` = this phone can do it, and on walks the family wants it. Otherwise there is no button and no word about it: the picture is the whole game.
- `enter()` belongs behind a touch, never into an effect. It asks everything that has to be asked, in its order, and the safety sentences every time. `false` = somebody said no: do nothing, the hook has said what there is to say.
- It closes by itself when the screen goes or lies below another one, when `mode` is `null`, when the app goes to the background, and when somebody walks or drives.
- A new `mist`, `clip` or friend changes the picture, the camera stays open. The cues are the same as in the scene; `shake` does nothing there. Taps on friends arrive in `stage.onTap`, a tap on the floor calls them over.
- The scanner needs the same camera: never both. To see it: `__game.room({ support: 'full' })`, then `__game.nav.push('gallery', { page: 'room' })`. On a phone, a debug build has *Real room*
  and *Gallery* in the menu that comes when it is shaken ([the app on a real phone](../../apps/mobile/README.md)).

## 9. The toy box

Everything from `../../ui/index.ts`. Buttons are toys, panels are paper: no own boxes, no `Alert`, no `Modal`, no raw `Text`.

| Component | For | Important props |
|---|---|---|
| `Page` | Frame of a screen or sheet: safe edges, header, scrolling, room for HUD and tabs. What has `flexGrow: 1` on it gets the rest of the page | `title icon onBack backSign`, `action` (one small button), `footer` (the big next step, stays at the bottom), `ground` 'clear' 'paper', `scroll={false}` |
| `FirstMoments` | Screens and dialogs have it. When one tray shows another page of its own: the last child, with a new `key` for each page. Otherwise the second tap of a quick finger touches what lies there now | `key` |
| `LongList` | Hundreds of rows: a `FlatList` that fills a page with `scroll={false}` and runs out under the tab bar. In a sheet only when it is `tall` | everything of a `FlatList` |
| `SpokenTitle` | A name for a screen without a title: nobody sees it, a screen reader begins there. `OnStage` has it as `spoken` | the words |
| `SoftEdges` | What scrolls on paper runs out softly while there is more. `Page`, `LongList` and the panel of `OnStage` have it; for a `<Scroller>` of your own, which keeps its place on a folded phone with `{...both(scrolls, useSamePlace((y) => list.current?.scrollTo({ y, animated: false })))}` | `const { above, below, scrolls } = useEdges()`: `scrolls` belongs to the `<Scroller>`, `above below` to `<SoftEdges>`, both in one `View` |
| `useGuide` | Leads the eye to a card of a list that lies out of sight: only when the screen has just come, or after a touch. The board of quests and the poster of a festival do it. Such a list has its title and its way back above it, otherwise they are gone | `const guide = useGuide()`: `ref={guide.window}` for the `View` around the `ScrollView`, `guide.list` for the `ScrollView`, `guide.content` for the one `View` in it, `guide.card(id)` for each card · `guide.show(id)` |
| `useSize` | How large a view is, for what can only be drawn after that. Never `onLayout` alone: an Android phone can lose the report of a view that has just come, and then its place stays empty (T-274) | `const [{ width, height }, view] = useSize()`, `<View {...view}>` |
| `Card`, `Swiper` | A group · cards side by side with dots and arrows | `look` 'paper' 'felt' 'vinyl' (one per screen), `colour selected`, `onPress` with `label` · one child per card, `onCard(index)`. With `flexShrink: 1` and a `ScrollView` in it a card scrolls when large letters need more room than there is; the arrows and the button below stay where they are |
| `Shelf`, `Plate` | A row of things that a finger pushes sideways, on the `panel` of `OnStage` or on a card. The chosen one comes to the middle, both ends run out softly, a short row stands in the middle · one thing on it | `items keyOf draw`, `chosen` = its key or null, `plate` = width in points or `{ least, most }`: all side by side if possible, otherwise the next one peeks in, `label`, `role` 'radiogroup' 'tablist' 'list'. Other things on the same shelf: another `key` · `label onPress selected`, `tick` (worn, yours), `role` 'radio' 'tab' 'checkbox' 'button' |
| `Rows`, `Row` | A list on one card | `title text`, `icon` or `picture`, `end` (toggle, value, button), `onPress` (the whole line) |
| `EmptyState`, `Loading` | Nothing here, not here yet. In the middle of a page that has nothing else on it | `title text icon`, `action` (props of a `Button`), `large` = nothing else is on this page: a large picture, and it says its words aloud · `text`, `share` 0-1 |
| `Trouble`, `Note` | The server gave no answer: lies above what was known before, with *Try again*, and says it aloud · one soft sentence in the middle of a page: a refusal, a hint. It has no voice of its own: `useSaid(note)` after the one of the page | `error`, `again` · `text`, `icon` (the sleeping postman) |
| `Tag`, `RibbonTitle`, `ScreenHeader` | Small label, titles without a `Page` | `label icon colour strong lines` (`lines={2}` where a name of a player has little room) · `title icon` |
| `Button` | Every action | `label icon`, `kind` 'primary' 'secondary' 'quiet' 'danger', `size="big"` (the one next step), `price` {text, icon, said} (*said* = for the ear: "70 buttons"), `picture` = the very thing instead of an icon, `busy disabled wide colour hint` |
| `IconButton` | A round toy with a picture | `icon`, `label` (spoken), `caption` (shows it), `badge` number or true, `held size kind` |
| `Toy` | An own shape that goes down under the finger | `label`, `colour` = `vinyl(hex)`, `round`, `thick`, `onPress` |
| `Segmented`, `Toggle` | 2 to 4 choices, on and off | `choices` [{id, label, icon?}] · `value onChange label` |
| `Slider`, `Stepper` | About, exactly | `value onChange min max step label`, `onDone`, `spoken(value)`, `less more` (two signs, a touch is one step) · `lessLabel moreLabel format(value)` |
| `TextField` | For grown-ups. In a screen for children it appears only after the question for the grown-up. `Page`, sheets and `ask()` move the field, its note and the next step above the keyboard by themselves (gallery page `form`) | `label hint problem value onChangeText` and the usual ones of a `TextInput`. To the next field: `returnKeyType="next" onSubmitEditing={() => second.current?.focus()}`, and `ref={second}` there |
| `PasswordField` | The password of the account, with an eye that shows it | `value onChange problem onSubmit`, `kind` 'new' 'current' (what the phone offers). An empty one: the button calls `ref.current?.focus()` instead of being pale. A wrong one is emptied; after a broken connection what was typed stays |
| `Together` | Around a field and what somebody looks for while they type in it, for example *New password*: the page keeps both above the keyboard, not only the field | the field and the button as children |
| `Words`, `Countless` | Every text · a number that runs | `kind` (section 10), `color` 'ink' 'soft' 'cream' 'accent' 'good' 'careful' 'stop', `align`, `lines` · `value`, `format={t.number}` |
| `Icon`, `Drawn` | A picture by name (`apps/mobile/src/ui/icons/names.ts`), a drawing made of data | `name size label`. A name from the content: `iconOr(item.icon)` · `drawing={keeperDrawing(avatar)} size`. Somebody of an age, the same one everywhere: `FIGURES[ageBand]` {look, colour} |
| `Portrait`, `KeeperMedallion` | A Brumigo as a sticker · a player | `species size`, `look` 'friend' 'misted' 'shape' (not met), `prismatic named nickname element rarity bare` · `avatar level share size label`. Beside the name in words `label=""`: a screen reader passes over the picture, and nobody hears the name twice |
| `CosmeticPicture`, `CosmeticMedallion` | Something to wear or to hold: hat, outfit, backpack, lantern, ribbon, footprints, glass. The parent has the name for the ear · the same in a round window over the 3D picture, for what cannot be seen on the keeper | `cosmetic` = one of `content.cosmetics`, `size` (64) |
| `MarkedFace` | A face with a small sign at its edge: a teacup = a grown-up decides, an envelope = on its way, a tick = has said yes. Whoever draws it says it, too | `avatar size`, `sign` = the name of an icon or null |
| `PeoplePicker` | Faces to choose from: the family, friends. It says the name that was touched. Whoever is the only one is chosen at once, and `onChange` comes without a touch then: never turn the page in it, otherwise a present goes to somebody else when a friend leaves | `people` = everything with `playerId nickname avatar`, so `family.members` as well as `peopleOf(...)`, `value` (null = nobody yet), `onChange(playerId)`, `label` = the question, spoken |
| `LookPicker` | Makes a keeper: size, skin, hair, helpers, favourite colour, everything in pictures. Lies on a `Card` or on the `panel` of `OnStage` | `look onChange`. The dice beside it: `rollLook(look, Math.random)` changes hair and colours, never what belongs to the person (body, skin, helpers, a headscarf) |
| `CharacterPortrait`, `Wick` | The cast, the flame that helps | `speaker species face speaking label` · `size face hurt` |
| `Speaker` | Somebody says one line in the middle of the game | `text`, `who` 'wick' (default) 'nana' 'hurry' 'rushling' or a species id with `species`, `face side size` |
| `Heard` | Whoever cannot read touches it and hears it: a line, a card, a picture. For a screen reader it is not there: what lies in it says the same, and keeps its own buttons and switches. Around a picture without words it needs a `<View aria-hidden>`, otherwise Android finds a button without a name | `text` = `toSay(title, sentence)`, `who` 'wick', `onHear` |
| `StoryPlayer`, `SpeechBubble` | A whole story, a bubble alone | `beats onDone onSkip onBeat`, `speciesOf={(id) => content.speciesById.get(id)}`, `misted` = id of the one who is still in the Mist · `name tint side`, `tail` 'up' 'down' 'beside' 'none' |
| `ThumbPad` | A place for one thumb. Two of them, for two people who hold them at the same time: each counts only the fingers that lie on itself | `label size held onHold(on)`, `toggles={bigButtons}` = one touch puts the thumb down, `turn` 0 or 1 so that they do not breathe in step, `onPlace` tells its middle on the screen. The label is cream: it needs a dark picture below it |
| `CoachMark`, `GrownUpLine` | A hand shows the gesture · a quiet hint for the grown-up beside the child | `gesture` {kind: 'tap' 'hold' 'drag' 'rub' 'path'}, `at` {x, y}, `text` below the hand (`below` = farther down) · `text` |
| `ElementBadge`, `RarityButton`, `RibbonShape` | Element, rarity, ribbon | `element`, `rarity`, `seal`; `label named size` |
| `MoodFace` | A feeling to choose | `mood label onPress`, `state` 'open' 'right' 'resting', `turn` |
| `Hearts`, `ProgressRibbon` | Friendship, a way that fills | `value` 0-5 · `value` 0-1, `text icon`; both `label` |
| `GoalRow`, `GoalPatch` | What there is to do in a stage, festival or quest · its picture alone | `goal have content`, `quiet` for a bonus, `title words` when it has a name of its own · `goal content size met`. Both: `ringing` while a present waits. Without React: `pictureOf`, `sentenceOf`, `progressOf`, and `inSentences` for what a screen reader says |
| `Rewards` | What there is to get | `grants content size`, `named` writes the names below, `met={(id) => ...}` keeps whoever was not met a surprise |
| `QrCode` | For the camera of another phone | `value label` |
| `ScanWindow` from `../../services/scanner/index.ts` | Reads a code. Asks for the camera after a touch, says what is wrong with it, and closes it while another screen lies above | `hint` below the window says where to point it, `said` what came of the last code, `onCode(text)`, `paused` while the answer is on the screen. It says its words aloud by itself, so the page has no `useSaid` for them, and it shows a phone with a code in its picture now and then, so the page needs no drawing of it. The text can be anything, also the address of a stranger: look whether it is ours (`codeFromLink`, `familyCode` from `nav/`), never show or open it. Beside it stands a second way that needs no camera |
| `LegalText` | A text of `docs/legal`: consent, notice, rules | `blocks` = `LEGAL[languageOf(language)].refunds.blocks` from `../../generated/legal.ts` (they begin with the title, so a page needs no second one), `values={{ nickname }}` as people see it, `ticked onTick(index, on)` for the boxes (left out: only drawn), `onDocument(id)`, `onLink={openOutside}`. `boxesIn(blocks)` says how many boxes have to be ticked before somebody can agree |

Effects from `../../fx/index.ts`: `MistVeil {amount, wipe, onWipe}`, `RibbonStroke {points, colour}` with `addPoint` (`look={ribbonLook(style)}` for a ribbon of the wardrobe), `RibbonPath {path, seconds, onDone}`, `Sparkles`, `TrailDust {at}`, `PageShine {run}`, `SunsetWash {amount}`.
How a gesture feeds them: `apps/mobile/src/features/gallery/pages/Effects.tsx`.

For every screen in which somebody sits in the Mist, from `../../meet/index.ts`: `FeelingQuestion`, `CharmTable`, `RibbonBoard {seal, tint, tolerance, onDone}` (fills its room and brings Wick's help, the duet and the big
buttons with it), and `Painted` with `usePainted` and `Middle` for phones without the 3D picture. They know no store. In use: `apps/mobile/src/features/encounter/EncounterScreen.tsx`.

## 10. Letters, colours, distances

- `kind` of `Words`: `display` 38 (one word on a celebration), `title` 26, `heading` 21, `body` 17, `strong` 17, `label` 15 (captions), `button` 20, `number` 19, `story` 20. They grow with the text size of the phone, body up to
  1.7 times: **never give a fixed height to something with words in it**. One line: `lines={1}`, it shrinks a little before it is cut, and may give back everything that it
  has grown. Beside a picture or a button large letters leave a column that is too narrow for a long word: `useWindowDimensions().fontScale` tells how large they are, `useCrowded()` when there is no room for two columns, and then the words go below. A browser follows `__game.letters(2)`.
- `colours.paper`, `.ink`, `.inkSoft`, `.honey`...; `ELEMENT_COLOURS[element].main`, `MOOD_COLOURS[mood]`, `RARITY_COLOURS[rarity]`, `realmColours(realm.theme)`. `useTheme().accent` is the colour of the globe as a toy.
  `vinyl(hex)` makes `{ face, light, shade, lip, rim, on, ink }` of any colour. `on` can always be read on `face`, and `ink` on paper. Ink on the 3D picture cannot: put a `Card` under it.
- **A colour that somebody else has chosen is no colour for words.** A creature may be white, a globe honey yellow. `<Words color="accent">` (also `good`, `careful`, `stop`) takes the colour as deep as it has to be, and for one of your own you take `vinyl(colour).ink`. Shapes and pictures keep the colour as it is; a border on paper needs
  `readableUnder(colour, colours.paperLight, 1.6)`. `npm run e2e -- pale` measures every word on every screen, on the picture itself.
- `SPACE` hair 2, tiny 4, small 8, medium 12, normal 16, large 24, huge 32, giant 48. `ROUND` small 10, medium 16, large 24, huge 32, full. `SHADOW.low toy high float pressedIn` for `boxShadow`. What is no box draws its own shadow (`ARROW_SHADES` in `src/games/drawings/arrows.ts`): an iPhone leaves `filter: 'drop-shadow(…)'` out. `TOUCH` 56, `TOUCH_BIG` 72.
- `Page` and `OnStage` add safe edges, HUD (80) and tab bar (78 and the edge) by themselves. Without them: `useSafeAreaInsets()`, and `useRoom()` with `top` = HUD or 0, `bottom` = tab bar with the edge or 0.
- Build for 320 x 568 first, then 390 x 844. `useWindowDimensions()`, never `Dimensions.get()`.
- **On a tablet, three things.** (1) Nothing gets wider than `READING_WIDTH` (560), it stands in the middle, and a wide screen is no reason for more on it. `Page` does that, and inside of it all `Words` and `Row` are 1.18 times larger by themselves: `useFar()` tells how much, for a picture that has to grow with them.
  (2) A page about one thing is a `Leaf` (picture, heading, one sentence, your content): it knows how large its picture is and where it begins. What one needs often stays at the lower edge, in `footer`.
  (3) The window changes its size while somebody plays, because phones fold: measure in points of *now*, keep no place of a finger or of a thing longer than one picture, and begin nothing anew. `npm run e2e -- fold` unfolds every screen, also in the middle of something.
  **When the height decides** what is smaller or left out, ask `useFreeWindow()`: a phone of 640 points has only 568 between its two bars, and a browser has all 640.
- Movement: `value.value = glide(1, calm, 'pop')`, also `'press' 'settle' 'sway'`, from `ui/index.ts` for shared values. Under 50 ms after the touch, celebrations 0.6 to 2 seconds and a tap ends them.

## 11. Everybody can play

- `useTheme()` knows the wishes of the person: `calm` (nothing shakes, flies in or moves by itself), `leftHanded` (what is at the right edge goes to the left), `bigButtons` (every gesture also works with buttons),
  `readAloud` (story lines speak by themselves; always off while VoiceOver or TalkBack is on, because that one speaks), `grownUp`, `language`. Effects and components of the kit follow them already; everything that you draw has to.
- Every control has a name and is at least 56 points big, `TOUCH` (the pictures of your own test complain only below 44, the smallest that both systems allow; `everybody` below 56, and below 48 on a screen with `grownUp`). Own ones: `accessibilityRole`, `accessibilityLabel`, and what is on or chosen as `aria-checked`, `aria-selected` (the browser does not know `accessibilityState`, so no test would see it). A card with picture, name and number is one `accessible` view with one sentence as its label.
- What only listens to gestures gets `{...doubleTap(act)}`: the double tap of a screen reader, which each phone tells in its own way. It never gets `pointerEvents="none"`, because then the finger that reads the screen of an Android phone does not find it: lay it below whatever takes the touch.
- Something important changes by itself: one text gets `<Words accessibilityLiveRegion="polite">`, everything else stands in `<Live says={text}>`, `how="assertive"` where only the newest counts (a number that somebody makes larger). Both phones say it, and a test refuses every other way.
  What the screen brings along is not said, what comes later is. Put `<Live>` around whatever has a `key` or comes and goes, with `says={null}` while there is nothing. Something that nobody can see: `tellListener(text)` in the handler, never with words that a live text says as well. `toast`, `Note`, `Speaker` and `TextField` do it by themselves.
  Words that are there already but have to wait for their turn: `<Speaker silent>` or `<Live silent>`.
- Screen readers start at the title of `Page` and `OnStage`; without one give your first words `ref={useRoom().heading}`. When another `Page` comes on the same screen they begin at its title again, and at the title of every question (`ask`), so never announce a title yourself.
- What goes on by itself after a while waits longer for `useListens()`: somebody hears our voice or the one of the phone, and neither is cut off.
- Never colour alone, never sound alone. A child who cannot read finishes every flow: picture first, then the word.
- Children touch everything twice. `<FirstMoments />` catches the second touch on whatever has just come up; a new button on the same page must not come to lie where the old one was.

## 12. Words

- `const t = useText();`, then `t('bag.title')`, `t('bag.inside', { count })`, `` t(`common.element.${species.element}`) ``. Outside of components `createTranslator(useDevice.getState().locale)` from `@game/i18n`.
  A text that depends on a number is an object with exactly `one` and `other`, and `{count}` is a number.
- The name of a player or a family is stored in English and shown with `t.nickname(name)`: *Brave Lantern*, *Farol Valiente*. Send and compare only the stored one; sort by the one that is shown.
- Numbers and units only with `t.number(v)`, `t.percent(share)`, `t.distance(metres)`, `t.minutes(n)`, `t.duration(ms)`, `t.time(minuteOfDay)`, `t.price(cents, currency)`, `t.date(day, 'short')`, `t.weekday(day)`, `t.list(parts)`.
- **Already in `common`:** `button.*` (ok back next close cancel notNow yes no done start continue tryAgain save change remove choose open show more skip help send accept decline settings home letsGo askGrownUp), `word.*`
  (every name of the game: Light, thread, soft spot, dream pot, keeperLevel...), `element mood ribbon rarity daypart ring size walkMode ageBand slot effect grade cast emote`, `because.<element>.first` and
  `.second` (why a soft spot helps, in the order of `SOFT_SPOTS`), `grumble.<element>`, `count.*` (brumigos pages hearts stars buttons
  thread light wells minutes hours days outings metres kilometres players), `progress` ("{have} of {need}"), `timesItem`, `day.*`, `network.*`, `error.<GameErrorCode>`.
- Buttons up to 18 letters, bubbles up to 140. Spanish is a quarter longer: neutral, "tú" and "ustedes", simple past, fixed words in [TRANSLATE.md](TRANSLATE.md). `npm run missing -w @game/i18n` lists the gaps.
- Tests refuse words of fight, hurry and guilt, missing keys, other parameters and double spaces: `packages/i18n/test/texts.test.ts`, with the list in `packages/content/src/words.ts`. No streaks, no "only today", no "we missed you" ([ENGAGEMENT.md](../ENGAGEMENT.md)).

## 13. Empty, waiting, offline, broken

| State | How you know | What people see |
|---|---|---|
| Empty | The list has nothing | `EmptyState`: a kind reason and one way out |
| Waiting | No answer yet | `Loading`. While something is loaded again, the old list stays |
| Offline | `NetError.code` is `offline` or `timeout` | Nothing, as long as nothing needs the network. Otherwise `problemText(t, error)` and `common.button.tryAgain` with `again`. Only commands are sent later: never promise it for a call to the server |
| Guest | `useSession((s) => s.status) === 'guest'` | Everything that works without an account. Otherwise an envelope for the grown-up that opens `account` |
| No permission | `(await services.location.request()) !== 'granted'` | Why it is needed, another way, and `services.device.openSettings()`. For the camera `ScanWindow` does it |
| Broken | The component throws | Every screen has a net: *"I tripped. Again?"* with a code. Never catch a mistake to hide it |

## 14. Tests without a phone

`npx vitest run --project mobile features/<name>`. They run in Node, so the module under test imports no `react-native`, no `ui/index.ts`, `state/index.ts` or `services/index.ts` (types are fine). Give it `t`, `content` and `now`
as arguments; icon names come from `../../ui/icons/names.ts`.

- A player: `newPlayer(content, { id: 'p1', now: 0, guest: true })`, `content` from `@game/content`. Let it play: `execute(state, command, { now, tz: 0, content })`. Words: `createTranslator('es')`.
- The real game store with a pretend server and a clock that you move: `const phone = new Phone(); await phone.signIn('kid'); phone.run(command)`, `phone.server.online = false`, `await phone.time.pass(5_000)`,
  `phone.server.routes['GET /v1/gifts'] = () => []` (`apps/mobile/test/support/phone.ts`, `server.ts`, `time.ts`).

## 15. The flow in the browser

The real app in headless Chromium against a real server with an empty database. `npm run e2e -- bag` runs the files with "bag" in their name, `-g "empty"` the tests with that title. Two runs at once: `E2E_PORT=30100 npm run e2e -- bag`.
**A phone lays out like this browser, with five exceptions.** Every `picture()` of every browser test is laid out a second time as a phone does it, and a difference is red: *"…" (Title in Path) is 33 points lower on a phone than here*. `e2e/phone-layout.spec.ts` does it on every screen as it opens, with large letters on a small phone, and `e2e/gallery.spec.ts` on the pages with every building block.
1. A box without a height of its own takes all the room there is as soon as something in it has `flexGrow` or `flex: 1`. Toys have taken care of that (`Layout` in `ui/controls/Toy.tsx`), in your own boxes nothing may grow that has no height given.
2. A row with `flexWrap: 'wrap'` never wraps when exactly one thing in it has both `flexGrow` and `flexShrink` (or `flex: 1`): the words get what is left beside the button, with large letters one letter per line. Give the thing beside it `flexShrink: 1` as well, then it wraps as it does here (`price` in `features/store/OfferCard.tsx`). `apps/mobile/test/ui/rows-that-wrap.test.ts` reads every such row.
3. Nothing asks for a `height` under its own `minHeight`. A phone measures a row that wraps with the first number and draws it with the second, so what comes below begins too early. Every toy is at least 56 points high: whoever needs a smaller one gives both numbers (`ui/controls/IconButton.tsx`).
4. A row in a box that stands in the middle (`alignItems: 'center'` around it, no width of its own) is as wide as its picture and its words together, and the words were asked as if they were alone. As soon as they need a second line, the row is wider than its place. `maxWidth: '100%'` on the row (`note` in `features/saga/AsleepNote.tsx`).
5. Words beside a picture never take a second line without `flexShrink: 1`. A browser gives it to every text by itself, a phone pushes the picture out of the card instead (`about` in `features/outing/Cards.tsx`).

Smaller ones: `left` and `right` are stronger than `alignSelf: 'center'`, so a button that floats in the middle of a tablet has neither. `alignContent: 'center'` knows a `height` and no `minHeight`. `left: '9%'` counts from inside of the padding. A box with a `height` cuts the last line of words that need more. And one the other way round, wrong only here: a word beside a picture keeps its width in a browser and pushes the picture aside. `minWidth: 0` helps.

**One habit of phones this browser has learned** (`ui/text/shrink.ts`): a text with `lines={1}` becomes smaller until it fits, also into the **height** of its box, and a line with a `lineHeight` never gets lower. In a box that is too low it ends as a dot, first of all for the child who needs large letters.
So a box around words has a `minHeight` and no `height`. Where it has to stay small, its words grow less (`maxFontSizeMultiplier`), until the largest line is half a point lower than the room in the box: the level in `ui/game/KeeperMedallion.tsx`. On Android that limit works only in `Words` and `TextField`: React Native forgets
it there for the height of a line, so our own `ui/text/letters.android.ts` enlarges the texts. Never write a bare `<Text>`.

**And it rounds to whole pixels,** where a box begins and how high it is apart from each other. What has `bottom: 0` and a height ends one row before its parent on one phone in eight. Whatever has to cover something there goes one point further:
`edges` in `features/festival/PosterOnWall.tsx`. Before, a bright line of paper lay above the button of every poster, only in the real app.

**And an Android phone can lose the `onLayout` of a view that has just come**, when an animation moves something in the same moment. Whoever draws only after having heard a size stays empty then, and nobody can repeat it. So nobody waits for `onLayout` alone, `apps/mobile/test/ui/sizes.test.ts` reads that:
- **`useSize()`** asks and listens: `const [{ width }, view] = useSize(); return <View {...view}>{width ? <Picture width={width} /> : null}</View>`. The size is there before the first picture. It asks each time its component draws itself, so nothing that draws in every picture may carry it. A page does not draw itself when a card deep inside of it opens: that is why everybody is asked once more after every touch (`askAgainSoon` in `nav/Layer.tsx`).
- **`<Scroller>`** instead of a `ScrollView` wherever somebody listens to it: `{...scrolls}` of `useEdges`, `useSamePlace`, `onContentSizeChange`. `LongList` and `Shelf` have it inside; a `FlatList` of your own gets `renderScrollComponent={scroller}`.
- A **place on the screen** (`measureInWindow`) is asked for after `useArrived()`, and again when the size of `useSize` changes: `meet/Middle.tsx`.
- **What moves by a size** (`useAnimatedStyle` with a width in it) is a component of its own that is made when the width is known, as the bead in `ui/controls/Slider.tsx`. Otherwise it stands at 0 for a blink and jumps.

`npm run e2e -- sizes -g "@bag"` lays your screen on a phone that has never told a size beside the usual one. To play any other test on such a phone: `await loseSizes(game)` from `e2e/support/sizes.ts` before `open()`. `tellOldSizes(game)` is a phone that tells only the first size of everything, and late.

The real apps show your page with `npm run look -- phone -g "screen-bag"` and `iphone`, once it has its line in `apps/mobile/src/debug/parade.ts`. `-g "large letters: screen-bag"` shows it with the largest letters of the phone. Whatever Skia draws (the map, ribbons, sparks, some games) is missing on the Android phone of GitHub as long as the 3D picture is there, and on no
real phone: `-g "without 3D: game-lullaby"` leaves the 3D picture out and shows it.

```ts
// e2e/bag.spec.ts
import { expect, test } from './support/game.ts';

test('something from the bag is used', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.give([{ type: 'item', id: 'wind-chime', qty: 2 }]));
  await game.do((g) => g.nav.push('bag'));
  await game.picture('full', { also: ['small', 'tablet'] });
  await game.tap('Use');
  await expect(game.text('First we go for a walk. Ready?')).toBeVisible();
  // a state that would take weeks: write it into the store
  await game.do((g) => g.stores.game.setState(({ player }) => ({ player: { ...player, bag: {} } })));
  await game.picture('empty');
});
```

| `game.` | Does |
|---|---|
| `open({ as, age, at, size, stage, letters })` | A new phone each time, also twice in one test. `as` 'guest' (default, knows the introduction) or 'new'. `age` 'adult' (default), 'tween', 'kid', 'little'. `at` '2026-05-30T15:00' (default). `stage: true` = with the 3D picture, ten seconds per scene: only for pictures that people judge |
| `do((g, data) => ..., data)` | Runs inside the app, `g` is `__game` (section 16). The function travels as text: no imports, no variables from outside, only plain `data` |
| `tap(name)`, `hold([names], ms)` | Touches what a screen reader would call like this, `hold` with one finger for each name at the same time |
| `control(name)`, `text(words)`, `page` | Playwright locators for the same names and for words, and its page |
| `at(screen)`, `state()`, `settled()` | Waits until this screen is on top · everything as plain data · waits for models, letters and movements |
| `picture(name, { also, languages, fine })` | Pictures in English and Spanish in `.shots/<file>/`, and a look-over: controls without a name or smaller than 44 points, overlaps, cut or unfinished texts, and whatever a phone would lay out in another way. `fine`: patterns of complaints that are right here, with a comment why. What lies in a file that somebody else has in hand stands in `e2e/support/phone-layout/waits.ts` with the number of the task |
| `photo(name, { fine })` | One picture of the state exactly as it is, for whoever has changed the phone in a way that `picture` does not know. It asks only for the layout of a phone |
| `reopen()`, `mail(address)` | Closes and opens the same phone · the newest mail |

A red test says in one line what was on the screen (`✘ When "..." stopped: <screen> · <marks> · <words>`) and leaves `.shots/<file>/red-<title>.png`. Tests of a busy computer can be played on a machine of GitHub: `npm run look -- bag -g "empty"`.
It says the name of the look at once. On a busy day a machine is waited for longer than your shell allows: `npm run look -- --answer web-bag-mb1xenn` brings the answer home later.
There, tests are sometimes red that are green here, because nothing slows them down: wait for what you need (`toHaveCount`, `expect.poll`), never for a time, and touch nothing that is still on its way. `zz-*.spec.ts` is not in git, for a look of your own; to play one
on GitHub, name it `try-*.spec.ts`: it travels like every file, no check plays it, and you delete it afterwards.

A test may take pure functions from a file of your feature, but only when that file takes no value from `@game/core` or another package (`import type` is fine). Otherwise not one browser test starts, also those of all others. `npm run typecheck -- e2e` names such a line, and `npm run save` keeps the file back. Put what
counts days or reads `BALANCE` into a second file, as `features/settings/mishaps.ts` beside `settings.ts`.

More phones: `test('...', async ({ game: mum, anotherPhone }) => { const kid = await anotherPhone({ age: 'kid' }); ...`. A family with an account: `signUp(mum)`, `await pair(kid, await addKid(mum))`, `joinAsGrownUp(mum, dad)` from
`e2e/support/family.ts`. `signUp(mum, { confirmed: false })` leaves the letter unopened, `confirm(mum, email)` opens it later: in between there is no child, no code and no purchase. **Phones with an account live in the real time** (`inRealTime`),
because the server refuses what is older than a week. So a real festival may be on, and `setTime` back to May would throw away in silence what the phone does. Every error in the console fails the test. Test every state of section 13 that your screen can have.
From the same file: `becomeFriends(mum, dad)` for two families who know each other, `befriendOnServer(game)` for a Brumigo that may be traded. **`tremble(control, 'mark-of-what-comes')`** from `e2e/support/tremble.ts` touches a button and then the same place again in every picture of the next third of a second:
play it wherever one page of yours takes the place of another one. A third word, `tremble(yes, mark, otherYes)`, lets the hand follow something that lies there only on some phones or with some names. Take the guard away once and see the test turn red: only then it proves anything.

**A real phone has a bar at both ends**, together up to a hundred points, and a browser has none: *I have an account* stood well above the edge in every picture, and on most phones nobody would have seen it. `await belowTheEdge(game)` from `e2e/support/bars.ts` lays the page on six
phones with their bars and names what can be touched there and is cut off until somebody pulls: `expect(await belowTheEdge(game)).toEqual([])`. A list or a long text may go on below the edge, another way in may not. Words that have to be read with it: `belowTheEdge(game, '[data-testid=scan-words]')`.

Weeks of walking in one line, for guests, from `e2e/support/journey.ts`: `await makeFriends(game, ['fortling', 'plumpo'])`, `await goToStage(game, 'ch-04', { ready: true })` stands in front of its Cheer-Off, `await winCheerOff(game, 'ch-04')`.

What was read aloud, from `e2e/support/voice.ts`: `const spoken = await listen(game)` before `open()`, then `await spoken()`, the oldest line first, `null` = silence.
What VoiceOver would say: `await game.do((g) => g.ears())` switches a pretended one on, and every call after it gives what was heard since then. `"> Rules"` is a title that it has jumped to. `e2e/ears.spec.ts` plays the first five minutes with it.
From the same file, for what only listens to gestures: `await doubleTap(game.control('A cold little heart'))` does what the double tap of a screen reader does on a phone. And `await expect(news(game, 'Once more!')).toBeVisible()`: these words
are told to the reader of the phone when they come by themselves.

A ribbon on the glass, from `e2e/support/meet.ts`: `await drawRibbon(game, 'wave')`, `await drawDuet(game, 'heart')`. A moment that ends by itself: `await stopTime(game)`, the picture, `await goOn(game)`.

A soothing game, from `e2e/support/games.ts`. A busy computer draws slowly, so time stands still after `await holdTime(game)` and passes only when you say so: `await pass(game, 1.5)`. A hand then plays any of the eight games and
stops where a picture is worth it: `for await (const moment of play(game, { spec })) await game.picture(moment)`. With `{ spec, reader: true }` it plays by double taps alone.

**Your screen as other people.** Add its line to `WAYS` in `e2e/support/everybody.ts`: parameters, and what has to be true before it opens. Without it nothing compiles. Then `npm run e2e -- everybody -g "bag"` opens it with large letters on a small phone
(both languages), in calm mode (the switch, and the wish of the phone), with one hand and big buttons, without colours, with a finger that touches everything twice, and on a phone that is folded meanwhile. All of them look at the whole page, not only at its first picture. Pictures: `.shots/everybody/<person>.bag.png`.
`ears-en.bag.txt` is what a screen reader says, line by line. Read it aloud: do I know where I am, what I can do, and what has just happened? `npm run e2e -- everybody -g "ears only"` shows one of these people on all screens.
Does another page of your screen look different, for example with a field to write in? Give it a name in `more`, with the parameters that open it. The title is the first thing that is said, before any picture and any text.
What is found in a screen that somebody else is building stands in `WAITS` of `e2e/everybody.spec.ts` with its task: whoever repairs it deletes that line. A gesture needs another way, and `apps/mobile/test/ui/gestures.test.ts` asks for it.

## 16. Everything `__game` can do

Source with comments: `apps/mobile/src/debug/controls.ts`. In the console of `npm run dev`, and as `g` in tests. Those with a star answer later: `await` them.

| Group | Controls |
|---|---|
| Walk | `walk(metres, heading?, { speed?, live? }?)`* counts only after `run({ type: 'outing.start', together: true })` and `await move('steps')` · `stroll(metres, heading?)`* · `strollTo(x, y)`* · `stop()` · `turn(heading)` · `move('steps' \| 'gps' \| 'stroll')`* · `place(radiusM?)`* puts the globe into an invented town |
| Time | `time()` · `setTime('16:30')` or `setTime('2026-10-31T17:00')`* · `passTime(ms)`* playing time · `festival(id)`* jumps to its first day |
| Friends | `call(speciesId, details?)` puts somebody in front of the player and returns the id for `purify.start` · `befriend(speciesId, details?)` plays the whole encounter, needs a walk · `well()` a little wishing well beside the player. Guests only |
| Phone | `offline(on)` · `permit('steps' \| 'location' \| 'camera' \| 'notes', permission, answer?)` · `scan(text, timeoutMs?)`* holds a code in front of the camera · `keyboard(points)` opens a keyboard of this height, 0 closes it: touch a field first · `letters(times)` the text size of the phone, 2 = the largest one of most phones · `link(url)` a link that the camera of the phone has read · `room({ support, phone, floor, table, light, sight })` what the camera finds in the pretend room: `support: 'full'` makes this a phone with a real room, `phone: 'android'` one that needs Google's service · `diary()` {sounds music haptics notes shared saved opened awake hidden} · `save()`* |
| Grown-up | `grownUp('ask' \| 'yes' \| 'no')` what the question answers · `ask(reason)`* · `question()` · `parent(open)` opens the area without a question · `pay('approve' \| 'decline' \| 'cancel' \| 'later' \| null)` · `agreeLater()`* |
| Game | `ready()` · `screens()` every screen that is built, with its `grownUp` · `guest(profile?)` · `run(command, { parent? }?)` · `give(grants)` guests only · `sandbox(on)` no caps and no quiet hours · `state()` {phase sync player time online device session world screen stageReady} |
| Look | `nav.push(...)`, `nav.reset(...)`, `nav.back()`, `nav.current` · `scene(scene \| null, covers?)` shows a 3D scene without its screen · `cue(cue)` · `stage(timeoutMs?, whole?)`* waits for the picture, `true` also for the last file and until the camera stands still, `1.5` so many seconds of the stage longer, until everybody has begun to do something · `awaited()` names the files that are not there yet · `touchables()` what a finger can touch in the picture now and where on the screen, for `page.mouse.click(x, y)` · `touched()` what the picture has told about touches · `quality(level)` · `weather(air \| null)` |
| The rest | `stores.game device session world party payments` · `services` |

## 17. Helpers with their own task

Do not build these inside a feature. If you need one that is not there yet, add its task to `needs`, or do it by hand as described above and change over later.

At the moment nobody needs one. A new one gets a table here: the helper, and its task.

## 18. Easy to get wrong

- Imports need their ending (`./Leaf.tsx`). Only a file with a `.native` twin is imported without one (`./CodeScanner`, `./picture`). Types only with `import type`.
- `Date.now()` instead of `services.clock.now()`: tests and quiet hours need the second one. A shown time needs a timer in an effect that is cleaned up.
- Two big buttons on one screen, or a next step that scrolls away: use `footer`.
- A list of hundreds of friends in a scrolling `Page` draws all of them at once: `<Page scroll={false}>` with a `LongList`, in a sheet only when it is `tall`.
- `apps/mobile/test/features/rules.test.ts` reads the imports of your files: another feature, `@game/content`, `Sheet`, `Text`, `TextInput`, `Keyboard`, `Modal`, `Alert`, `Dimensions`, `Linking` and the clock of the phone are refused, and it says what to take.
- A `kid` or `guest` in front of something that only a grown-up with an account may do: look at `status` and `role` first.
- Real prices, or a `TextField` that no grown-up was asked for, on a page that is not `grownUp: true`. English words of `chart.ts` or of a `message` on the screen.

## Done when

- [ ] The screen works with 320 points of width, on a tablet, with large letters, big buttons, calm mode, left hand and a screen reader
- [ ] Every state of section 13 was played in the browser test, and its pictures were looked at in both languages
- [ ] A child who cannot read finds the one next step, and there is a way home
- [ ] `npm run check` and the `verify` command of the task are green
