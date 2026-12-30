---
id: T-324
title: Play the sounds of the web page as quietly on an iPhone as in the app
phase: 3
tier: sonnet
size: S
area: tools
status: open
needs: []
files: [tools/playable/boot.js, tools/test/playable.test.ts]
verify: npx vitest run --project tools playable
parts: []
---

## Goal
`npm run playable` writes the game as a web page, to show it to people without a phone. Many of them open the link on an iPhone, and there everything sounds wrong: the browser of iPhones and iPads plays every sound of a page with its full voice, whatever volume the page asks for.
The music is a little too loud, every tap is 13 to 18 dB louder than it is meant, and what should hardly be heard is silent, because it is left out on purpose. After this task the page sounds like the app. The app itself, for iPhones too, was always right and is not touched.

## What is there already
- How loud something is, is decided in `apps/mobile/src/services/shared/mixer.ts` and handed to `openVoice` in `apps/mobile/src/services/phone/audio.ts`, which sets `player.volume`. In a browser that is `HTMLMediaElement.volume` of an `Audio` that does not lie in the page (`node_modules/expo-audio/src/AudioPlayer.web.ts`)
- `knowsOnlyFull()` in the same file asks a pretend `Audio` whether it keeps its volume. If not, everything below a tenth of the full voice is muted: steps, birds, crickets, the breath of the Mist (T-281)
- `tools/playable/boot.js` runs in front of the game, on that page only. Its test is in `tools/test/playable.test.ts`
- `e2e/globe-sound.spec.ts`, *a browser that knows only one volume*, shows how to make such a browser out of Chromium

## Steps
1. In `boot.js`, only when an `Audio` does not keep `volume = 0.5`: give `HTMLMediaElement.prototype` a `volume` of its own. Setting it goes into a `GainNode` that belongs to this element (`createMediaElementSource(element)`, gain, `destination` of one `AudioContext` for the page), reading it gives the value back. Then `knowsOnlyFull()` says no, the faint
   sounds come back by themselves, and nothing in the app changes
2. A context sleeps until somebody touches the page, and again after a call: `resume()` with every `touchend` and `click`, and when the page is visible again
3. A test with pretend elements and a pretend context: such a browser gets the gain that was asked for, one source for each element, and a browser that keeps its volume is left alone

## Easy to get wrong
- `createMediaElementSource` may be called once for each element, and from then on the element is heard only through the context. Without step 2 the whole page is silent
- The game opens and closes many players: what belongs to one that is gone must go, too (`WeakMap`)
- No library. The page is made of plain files

## Done when
- [ ] The test of step 3 is green, and `npm run playable` still opens on a computer
- [ ] Somebody has opened the page on an iPhone, with sound: music, a tap, the walk on the globe with its birds. That is for a person; write down what they heard
