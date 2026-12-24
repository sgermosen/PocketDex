# Pictures and video

People decide in about three pictures. So the order is: laugh (1), understand (2), trust (3). The lines on the pictures stand in the listing files, box
`both.captions`, in the same order.

## 1. Rules for every picture

- [ ] Real app, version that we send. Drawn additions only as in the plan: the line of text and two points of light where fingers touch.
- [ ] **Never the globe of a real home.** Use the invented town (server with `ATLAS_PROVIDER=synthetic`).
- [ ] No people, no hands, no faces, no drawing of a phone around the picture. Invented nicknames from the game.
- [ ] No price, no other brand, no "new" or "best", no word that names children.
- [ ] 10:00 on the clock, full battery, no notifications, no debug panel.
- [ ] Text at the top, at most two lines, contrast 4.5 to 1, readable on a phone at arm's length. Font of the app (Baloo 2).
- [ ] One set in English, one in Spanish. Also the texts **inside** the app are in that language.

## 2. The eight pictures

| #   | Screen                        | Set it up like this                                                                                                            | Line (English)                              | Why here                                                 |
| --- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- | -------------------------------------------------------- |
| 1   | `encounter`, true colours     | Soxolo, a sock with a lot of self-confidence, in the first second after the burst. Its moment is readable on the card          | Born from one lost sock                     | The joke says everything: small, familiar, for both      |
| 2   | `globe`                       | Late afternoon light, keeper from behind, two Brumigos looking out from behind hedges, one well. Dome visible at the edge      | Your own streets, inside a magic globe      | Explains the game                                        |
| 3   | `campfire`                    | Night, four friends around the fire, the **Home** button fully visible                                                         | The biggest button says Home                | No other game shows this. It is why a parent installs it |
| 4   | `encounter`, step _Feel_      | Creakle between three big faces, some Mist                                                                                     | How does it feel? Ask each other.           | What the two of you do                                   |
| 5   | `encounter`, ribbon as a duet | Two lines of light that meet, one from a big point, one from a small point                                                     | One ribbon, two fingers: one big, one small | Together, in one look                                    |
| 6   | `encounter` in the real room  | Flipjack, a pancake that escaped, on a real kitchen table. Real phone, daylight, tidy room, nothing private or branded in view | In your real kitchen, if you like           | Augmented reality, and not a duty                        |
| 7   | `festival`                    | Poster of Home Lights with its four Brumigos, the dates and "Comes back every year"                                            | Twelve festivals. They all come back.       | Reason to stay, without pressure                         |
| 8   | `safety`                      | Minutes, quiet hours, and purchases switched **off**                                                                           | You set the minutes, not the game           | Last doubt gone                                          |

If only three pictures are seen: 1, 2, 3. For a Christmas or summer campaign, move picture 7 to place 2.

### Sizes

| Store                 | Files                                                                                                             | Notes                                                                                                                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App Store, iPhone     | 8 × **1320 × 2868** (6.9 inch) [P1]                                                                               | JPG or PNG, no transparency. Smaller iPhones use the same files                                                                                                                    |
| App Store, iPad       | 8 × 2064 × 2752, only if the app runs on iPad [P1]                                                                | Today it does not                                                                                                                                                                  |
| Google Play, phone    | 8 × **1080 × 1920** (9 : 16) [P2]                                                                                 | JPG or 24-bit PNG. The iPhone files would be accepted too, but Google recommends games only with at least three pictures of exactly this shape                                     |
| Google Play, foldable | From **April 2027** at least three: 1 × 1 : 1 and 1 × 3 : 4 of the open phone, 1 × 10 : 16 of the closed one [P3] | Pictures 2, 4 and 3. Upright, because our game is played upright. An emulator is fine. **The app must first work on large screens**, see [ROADMAP](../ROADMAP.md#5-under-the-hood) |

**How:** iPhone simulator and Android emulator for 1 to 5, 7 and 8, with a prepared save. A real phone for 6. Work for `sonnet` with a short script; a person chooses
the final ones.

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

1024 × 500, JPG or 24-bit PNG, no transparency [P2]. Without it the page cannot go live.

> A snow globe stands on a doormat in the evening. Inside: a small street with warm windows. From the left, out of silver-blue Mist, looks Soxolo, already in full
> colour where the light of the globe touches it. On the right a big and a small pair of rubber boots, side by side. Sky from dark blue to orange.

- The middle stays calm: when there is a video, a play button covers it.
- Nothing important within 60 pixels of the edge. No text except the word _Mirabrilla_, or no text at all.
- The boots tell the whole idea without showing a person: one big, one small.
- Made with our own models, never with a picture generator that was fed with pictures of others ([ADR 004](../adr/004-models-and-music-from-code.md)).

**App Store, optional** [P6]: the same scene as a header of 3840 × 1646 (important things in the middle 1646 × 661), for search 3 : 2 (1920 × 1280 or larger), and
16 : 9 (5244 × 2950). Shown on iOS 27 and later.

## 5. Icon

First version: [`apps/mobile/assets/icon.png`](../../apps/mobile/assets/icon.png), 1024 × 1024, drawn by the scripts in `apps/mobile/assets/draw`. Wick, the small
flame, looks out of a glass globe. Apple takes it from the app. Google wants the same picture once more as 512 × 512 PNG [P2].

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
