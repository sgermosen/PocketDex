---
id: T-175
title: Tie the ribbon from the wardrobe around a friend, not only on the lantern
phase: 1
tier: sonnet
size: S
area: app
status: open
needs: [T-033, T-048]
files: [apps/mobile/src/meet/RibbonBoard.tsx, apps/mobile/src/meet/DrawnRibbon.tsx, apps/mobile/src/meet/HeldRibbon.tsx, apps/mobile/src/meet/Ribbon.tsx, apps/mobile/src/features/encounter/Meeting.tsx, apps/mobile/src/features/encounter/Colours.tsx, e2e/encounter.spec.ts]
verify: npm run typecheck -- mobile && npm run e2e -- encounter
parts: []
---

## Goal
A ribbon from the wardrobe is worn on the lantern, but in the moment for which it was made, the ribbon on the glass, everybody still draws with the colour of the friend. Seven ribbons can be earned or bought, one of them for real money: they must be seen in the hand.
Everything is ready for it (T-048); it was only not wired, because somebody was still building the encounter.

## What is there already
- `ribbonLook(style)` from `apps/mobile/src/fx/index.ts` → `RibbonLook`, or `undefined` when nothing was chosen. `ribbonTint(look)` → its two colours, for the cue
- `RibbonStroke` has the optional prop `look`: rainbow strips, notes, hearts, embers, more sparks for gold. Without it nothing changes
- To see all of them: gallery page `effects/ribbon`, the row of bows at the top

## Steps
1. `RibbonBoardProps`, `RibbonWayProps` and `RibbonOnGlassProps` get `look?: RibbonLook | undefined`, handed through down to `RibbonStroke`. The light, the glove and the line below stay in the colour of the friend: in a duet they tell two hands apart.
2. `Meeting.tsx`: select the id and the style from the game store as `useGlass()` in `apps/mobile/src/stage/globe/Around.tsx` does, then `useMemo(() => ribbonLook(style), [style])`, and give it to the board.
3. `Colours.tsx`: the cue `trueColours` gets `tint: look ? ribbonTint(look) : species.tint`, because this is the ribbon that flies to the friend. The burst of colours around the friend belongs to the friend: look at `EncounterScene.tsx` whether both use the same `tint`, and split them if they do.
4. The welcome changes nothing: nobody has chosen a ribbon there yet.
5. One test in `e2e/encounter.spec.ts`: `g.give([{ type: 'cosmetic', id: 'ribbon-rainbow' }])`, `g.run({ type: 'wardrobe.equip', slot: 'ribbon', id: 'ribbon-rainbow' })`, draw it alone and as a duet, look at both pictures.

## Done when
- [ ] Rainbow, humming and golden ribbon were seen on the glass in a real encounter, alone and as a duet, and flying to the friend
- [ ] Without a chosen ribbon every picture is the same as before
