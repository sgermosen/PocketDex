# Pictures and video

People decide in about three pictures. So the order is: laugh (1), understand (2), trust (3). The lines on the pictures stand in the listing files, box
`both.captions`, in the same order.

**One command makes them, from the version that lies here:**

```bash
npm run store:pictures                             # everything in this document but the video and picture 6. A good hour without a graphics card
npm run store:pictures -- --project=iphone -g 3    # one of them, in both languages. Projects: iphone ipad play fold-square fold-book fold-closed rest
STORE_DRAFT=1 npm run store:pictures -- -g 3       # small and quick, to look at a state: they go into .data/store/draft
```

It needs the models of the game: `npm ci`, `npm run assets` and `npx playwright install chromium` once before. **Nothing on this computer?** GitHub makes them, too: _Actions_,
_Release to test tracks_, _Run workflow_, mode _rehearse_. When this run is over (allow an hour, the iPad takes 25 minutes) four parcels called `store-pictures-…` lie at the end of the page of this run. Unpack them into one folder.

They lie in `.data/store/<version>/`, never in git: they show one version, and the next one makes them again. A second run writes over the first one, and a picture that could not be made
is **missing**, never an old one. The states are in [`e2e/store/eight.pictures.ts`](../../e2e/store/eight.pictures.ts), the frame and all sizes in `frame.ts` beside it.

**What goes where.** `en` belongs to every English page, `es` to every Spanish one ([which ones](LISTING_ES.md)).

| In `.data/store/<version>/`                       | App Store Connect                                                                | Google Play Console, _Store listing_                            |
| ------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `en/iphone/1.png` to `8.png`, `es/iphone/…`       | The version, _Previews and Screenshots_, _iPhone_, **6.9" display**, in this order | -                                                                    |
| `en/ipad/1.png` to `8.png`, `es/ipad/…`           | The same page, _iPad_, **13" display**                                             | -                                                                    |
| `en/play/1.png` to `8.png`, `es/play/…`           | -                                                                                | _Phone screenshots_, in this order                                   |
| `en/fold-square/2.png`, `en/fold-book/4.png`, `en/fold-closed/3.png`, and `es` | -                                                   | From April 2027, the place for foldable phones                       |
| `graphic/graphic.png`, `graphic/icon.png`         | - (Apple takes the icon from the app)                                            | _Feature graphic_, _App icon_                                        |
| `apple-review/<product id>.png`                   | The product, _Review Information_, _Screenshot_. **Nowhere else: it shows prices** | -                                                                    |

A file with `missing` in its name is not a picture. It says what a person still has to do.

**What a person still does:** the photo for picture 6, the video, and once per release a real phone beside the eight pictures: does it look the same?

## 1. Rules for every picture

- [ ] Real app, version that we send. Drawn additions only as in the plan: the line of text and two points of light where fingers touch.
- [ ] **Never the globe of a real home.** Use the invented town (server with `ATLAS_PROVIDER=synthetic`).
- [ ] No people, no hands, no faces, no drawing of a phone around the picture. Invented nicknames from the game.
- [ ] No price, no other brand, no "new" or "best", no word that names children.
- [ ] No clock, no battery, no notifications, no debug panel.
- [ ] Text above the app and never on top of it, at most two lines, contrast 4.5 to 1, readable on a phone at arm's length. Font of the app (Baloo 2).
- [ ] One set in English, one in Spanish. Also the texts **inside** the app are in that language.

## 2. The eight pictures

| #   | Screen                        | Set it up like this                                                                                                            | Line (English)                              | Why here                                                 |
| --- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- | -------------------------------------------------------- |
| 1   | `encounter`, true colours     | Soxolo, a sock with a lot of self-confidence, in the first second after the burst. Its moment is readable on the card          | Born from one lost sock                     | The joke says everything: small, familiar, for both      |
| 2   | `globe`                       | Late afternoon, lights in the windows. Keeper in a raincoat and a first friend beside it, two Brumigos in the Mist, one well | Your own streets, inside a magic globe      | Explains the game                                        |
| 3   | `campfire`                    | Night, friends around the fire and four faces on the card _Who we met_, the **Home** button fully visible                                                         | The biggest button says Home                | No other game shows this. It is why a parent installs it |
| 4   | `encounter`, step _Feel_      | Quiltimoth, its patchwork wings out of the Mist, above three big faces. Its shape is readable as a thumbnail; Creakle was a grey box                                                                                | How does it feel? Ask each other.           | What the two of you do                                   |
| 5   | `encounter`, ribbon as a duet | Blankito inside a heart. Two lines of light that meet, one big point, one small point                                                    | One ribbon, two fingers: one big, one small | Together, in one look                                    |
| 6   | `encounter` in the real room  | Flipjack, a pancake that escaped, on a real kitchen table. Real phone, daylight, tidy room, nothing private or branded in view | In your real kitchen, if you like           | Augmented reality, and not a duty                        |
| 7   | `festival`                    | The poster of Home Lights. Below it stand the dates and "Comes back every year": on a phone one scrolls to them                                            | Twelve festivals. They all come back.       | Reason to stay, without pressure                         |
| 8   | `safety`                      | The rules of one child: age and minutes. Quiet hours and purchases (**off**) are further down on the same page                                                                          | You set the minutes, not the game           | Last doubt gone                                          |

If only three pictures are seen: 1, 2, 3. For a Christmas or summer campaign, move picture 7 to place 2.

### Sizes

| Store                 | Files                                                                                                             | Notes                                                                                                                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App Store, iPhone     | 8 × **1320 × 2868** (6.9 inch) [P1]                                                                               | JPG or PNG, no transparency. Smaller iPhones use the same files                                                                                                                    |
| App Store, iPad       | 8 × 2064 × 2752, because the app runs on iPad, and then Apple takes no version without them [P1]                                                                | A set of its own, never the enlarged one of the phone                                                                                                                                                                  |
| Google Play, phone    | 8 × **1080 × 1920** (9 : 16) [P2]                                                                                 | JPG or 24-bit PNG. The iPhone files would be accepted too, but Google recommends games only with at least three pictures of exactly this shape                                     |
| Google Play, foldable | From **April 2027** at least three: 1 × 1 : 1 and 1 × 3 : 4 of the open phone, 1 × 10 : 16 of the closed one [P3] | Pictures 2, 4 and 3. Upright, because our game is played upright. An emulator is fine. **The app must first work on large screens**, see [ROADMAP](../ROADMAP.md#5-under-the-hood) |

**How:** the browser version draws with the same 3D engine, the same models and the same screens as the phone ([ADR 001](../adr/001-native-app-with-react-native-and-viro.md)), so its
pictures are pictures of the app. That needs no Mac, runs everywhere and speaks both languages. A simulator has neither our lights nor our speed either.

**Picture 6 is a photo of a real kitchen**, because augmented reality without a real room would be a lie. Take it with a real phone, daylight, tidy table, nothing private
or branded in view, take the screenshot upright with the phone itself, **cut the strip with clock and battery away**, and put it into `.data/store/kitchen.png` (or `kitchen.es.png` for the
Spanish set: words of the app are part of it; `.jpg` is as good). Whoever has an iPad takes another one with it: `kitchen.ipad.png`,
otherwise the photo of the phone stands there with a soft edge on both sides. `npm run store:pictures -- -g 6` puts the line above it, and shows it whole in every shape. Until then it writes
`6-is-missing.png` and says so.

### For the testers of Apple

Each product needs one picture of the family store with this offer on the screen. The same command puts them into `.data/store/<version>/apple-review/<product id>.png`.
They show prices, so they never go anywhere else.

## 3. Video, 25 seconds

Works without sound, recorded on a real phone, soft cross-fades only. Lines: box `both.overlays`. Music: our own, so there is nothing to pay or to clear.

| Seconds   | Picture                                                                                                              | Line                     | Sound                              |
| --------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------ | ---------------------------------- |
| 0 - 2.5   | Silver-blue Mist. Two eyes open, blink, disappear                                                                    | Who is in there?         | Silence, one giggle                |
| 2.5 - 6   | `globe`: the keeper walks down the street, something small runs from hedge to hedge                                  | It lives on your street. | Steps, music of Cozy Hollow begins |
| 6 - 9.5   | _Feel_: Creakle and three faces, the right one is touched                                                            | Notice how it feels.     | A stair creaks                     |
| 9.5 - 13  | _Soothe_: a cocoa mug meets a marshmallow, Mist rolls away                                                           | Give it what it needs.   | Plop                               |
| 13 - 16   | Ribbon: two lights come from both sides and meet                                                                     | Tie the ribbon together. | Two notes become a chord           |
| 16 - 19.5 | One second of silence, then true colours: Soxolo. Its moment is readable. **Still picture for the store: second 17** | Look... it shines!       | Burst, music opens up              |
| 19.5 - 22 | Kitchen in AR: Soxolo looks for the second sock behind a toaster                                                     | Some follow you home.    | Small feet                         |
| 22 - 25   | Campfire, thumb of light on **Home**, the lantern goes dark                                                          | Good night, phone.       | Crickets, one yawn                 |

| Store       | File                                                                                                                                                               |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| App Store   | 886 × 1920, 15-30 s, at most 30 pictures per second and 500 MB, stereo sound [P4]. Only the app itself: no people, no prices, no dates [P5]                        |
| Google Play | YouTube link, public or unlisted, ads off, embedding allowed, not age-restricted [P2]. A 16 : 9 version with the app in the middle and a calm globe left and right |

YouTube asks whether a video is "made for kids". Ours speaks to grown-ups; ask the lawyer once and always answer the same.

## 4. Feature graphic for Google Play

Drawn by [`apps/mobile/assets/draw/store.mjs`](../../apps/mobile/assets/draw/store.mjs), which the command calls: `.data/store/<version>/graphic/graphic.png`, and `icon.png` beside it.

1024 × 500, JPG or 24-bit PNG, no transparency [P2]. Without it the page cannot go live.

> The globe of the icon stands on a doormat in the evening, and Wick, the small flame, shines in it. Behind it a street with warm windows. From the left, out of silver-blue Mist,
> looks Soxolo, already in full colour where the light of the globe touches it. On the right a big and a small pair of rubber boots, side by side. Sky from dark blue to orange.

- The middle stays calm: when there is a video, a play button covers it.
- Nothing important within 60 pixels of the edge. No text except the word _Mirabrilla_, or no text at all.
- The boots tell the whole idea without showing a person: one big, one small.
- Made with our own models, never with a picture generator that was fed with pictures of others ([ADR 004](../adr/004-models-and-music-from-code.md)).

**App Store, optional** [P6]: the same scene as a header of 3840 × 1646 (important things in the middle 1646 × 661), for search 3 : 2 (1920 × 1280 or larger), and
16 : 9 (5244 × 2950). Shown on iOS 27 and later.

## 5. Icon

First version: [`apps/mobile/assets/icon.png`](../../apps/mobile/assets/icon.png), 1024 × 1024, drawn by the scripts in `apps/mobile/assets/draw`. Wick, the small
flame, looks out of a glass globe. Apple takes it from the app. Google wants the same picture once more as 512 × 512 PNG [P2]: `npm run store:pictures` makes it.

- [ ] Show it to ten grown-ups: "What is this app about, and who is it for?" If three of them say "for small children", make the eyes smaller and take away the
      pink cheeks. The icon may not say it either.
- [ ] Put it into a screen full of other icons, at 48 pixels and in grey. A flame with a face is not a rare idea: does it look like somebody else's?
- [ ] Ask the lawyer to look at it together with the name ([T-001](../../tasks/T-001-search-and-register-the-names.md)). ⚖

## 6. Sources

P1 [Apple: screenshots](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) ·
P2 [Google: preview assets](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) ·
P3 [Android developers blog: foldables and large screens](https://developer.android.com/blog/posts/elevating-game-quality-foldables-large-screens-google-play) ·
P4 [Apple: app previews](https://developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications/) ·
P5 [Apple: what a preview may show](https://developer.apple.com/app-store/app-previews/) ·
P6 [Apple: creative assets](https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications/)
