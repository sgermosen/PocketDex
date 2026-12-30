# Store presence

Everything a person needs to open the two store pages. Checked on 24 December 2026; the stores change their rules often, so look at the links again before you
submit.

| File                                                           | What it is                                                                                                                     |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [LISTING_EN.md](LISTING_EN.md), [LISTING_ES.md](LISTING_ES.md) | All texts, ready to paste                                                                                                      |
| [PICTURES.md](PICTURES.md)                                     | 8 screenshots, video of 25 seconds, feature graphic, icon                                                                      |
| [AGE_RATING.md](AGE_RATING.md)                                 | Answers for the two questionnaires                                                                                             |
| [REVIEW_NOTES.md](REVIEW_NOTES.md)                             | Texts for the testers at Apple and Google, demo family                                                                         |
| `notes/<language>.txt`                                         | Release notes of the test tracks. `release.yml` sends them to Google Play                                                      |
| [check.ts](check.ts)                                           | `npm run store:check` measures every box. With `--release` it also compares the promises with the content of the build |

## 1. Placeholders

This is the only list for the marketing and store documents. The [legal texts](../legal/README.md#3-placeholders) use the same names. **Fill them in the consoles or in your
e-mail, never in git.**

| Placeholder                                        | What                                                                               | Filled           |
| -------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------- |
| `{{OPERATOR_NAME}}`                                | Legal name of the person or company behind the app                                 | Once             |
| `{{WEBSITE}}`                                      | Our website, without a slash at the end. Same as `website` in `brand.json`         | Once             |
| `{{SUPPORT_EMAIL}}`                                | Public address for families. Same as `supportEmail` in `brand.json`                | Once             |
| `{{SAFETY_EMAIL}}`                                 | Mailbox for everything about the safety of children. Somebody reads it every day   | Once             |
| `{{SOURCE_CODE_URL}}`                              | Address of the public source code. Same as `repository` in `brand.json`            | Once             |
| `{{DELETION_URL}}`                                 | Page where a family can ask for deletion without the app. Google wants it          | Once             |
| `{{REVIEW_CONTACT}}`, `{{REVIEW_PHONE}}`           | Who Apple calls when a tester has a question                                       | Once             |
| `{{DEMO_EMAIL}}`, `{{DEMO_PASSWORD}}`              | Login of the demo family. Only in the two consoles                                 | Every submission |
| `{{SENDER_NAME}}`                                  | Person who signs an e-mail                                                         | Every e-mail     |
| `{{CONTACT_NAME}}`, `{{PARTNER_NAME}}`, `{{TOWN}}` | Who gets the e-mail                                                                | Every e-mail     |
| `{{DATE}}`                                         | A day that we offer                                                                | Every e-mail     |
| `{{CAMPAIGN_LINK}}`                                | Store link of this partner, see [MARKETING](../MARKETING.md#11-numbers-we-look-at) | Every e-mail     |

## 2. Limits

| Field                        | App Store                                                             | Google Play                                                                                         |
| ---------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Name                         | 2-30 characters [A1]                                                  | Title 30 [G1]                                                                                       |
| Subtitle / short description | 30 [A1]                                                               | 80 [G1]                                                                                             |
| Description                  | 4,000, plain text [A2]                                                | 4,000 [G1]                                                                                          |
| Promotional text             | 170, can change without a review [A2]                                 | -                                                                                                   |
| Keywords                     | 100 **bytes**, words longer than two letters, no names of others [A2] | -                                                                                                   |
| What is new                  | 4,000, not for the first version [A2]                                 | 500 per language [G2]                                                                               |
| Name of a product            | 2-30 [A3]                                                             | 55, better 25 [G3]                                                                                  |
| Description of a product     | 45 [A3]                                                               | 200 [G3]                                                                                            |
| In-app event                 | Name 30, short 50, long 120 [A4]                                      | -                                                                                                   |
| Notes for testers            | 4,000 **bytes** [A2]                                                  | Up to five logins with a note [G4]. We found no published limit, so ours stays under 500 characters |

## 3. Words that never stand in a store text

| Never                                                      | Why                                                                                                                                                                                              |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| kids, children, little ones, _niños_, _infantil_           | Outside the Kids category nothing may imply that children are the main audience [A5, 5.1.4], and "For Kids" is reserved [A5, 2.3.8]. We say _family_, _together_, _one big hand, one small hand_ |
| free, best, new, no ads, prices, "download now", emoji     | Not allowed in the title at Google [G1]. Prices are not allowed in Apple's name, subtitle and pictures [A5, 2.3.7]                                                                               |
| Names of other games, shows, shops or phones               | Both stores forbid it [A5, 2.3.7 and 2.3.10], and so do we                                                                                                                                       |
| healthy, fit, calm, educational, learn, "helps your child" | A health claim needs clinical proof ([research 05](../research/05-health-learning-value.md#5-proving-it)). And it is not why anybody laughs                                                      |
| catch, capture, fight, hunt, monster, hurry, last chance   | [Story bible](../STORY_BIBLE.md#3-words-we-use), [charter E10](../ENGAGEMENT.md)                                                                                                                 |

## 4. Settings of the store pages

| Setting                      | App Store                                                                                                                | Google Play                                                                                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Type                         | Game, subcategories **Family** and **Adventure** [A6]                                                                    | Game, category **Adventure**, up to five tags from the list in the console [G5]                                                                                    |
| Kids category                | **No.** An adult is the owner of the account and plays too                                                               | -                                                                                                                                                                  |
| Audience                     | -                                                                                                                        | 6-8, 9-12 **and** all older groups. Then the Families policy applies. "5 and under" is still open: [STORE_FORMS](../legal/STORE_FORMS.md#4-google-the-other-forms) |
| Price                        | 0, with in-app purchases                                                                                                 | 0, with in-app purchases                                                                                                                                           |
| Contains ads                 | -                                                                                                                        | No                                                                                                                                                                 |
| Countries                    | First the two test countries, see [MARKETING](../MARKETING.md#6-launch-in-four-waves)                                    | Same                                                                                                                                                               |
| Web pages                    | Privacy `{{WEBSITE}}/privacy`, support `{{WEBSITE}}`                                                                     | Privacy, and deletion `{{DELETION_URL}}`. [How they are made](../DEPLOYMENT.md#64-the-web-pages-that-both-stores-ask-for)                                          |
| Privacy forms                | [STORE_FORMS](../legal/STORE_FORMS.md#2-apple-app-privacy)                                                               | [STORE_FORMS](../legal/STORE_FORMS.md#3-google-data-safety)                                                                                                        |
| Address on the page          | In the EU, Apple shows address, phone and e-mail of a _trader_ to everybody [A7]                                         | Shows your **full address** as soon as you sell something; developers report that it cannot be hidden again [G6]                                                   |
| Accessibility labels         | Voluntary now, compulsory later [A9]. People can search by them. Tick only what somebody has tested on every main screen | -                                                                                                                                                                  |
| "Digital goods and services" | Apple in-app purchase only. For the EU the answer is locked for 12 months [A10]                                          | -                                                                                                                                                                  |

**Protect your home.** Decide with a lawyer whether you are a trader, and open both accounts with a company or a rented business address **before** you switch on
sales.

## 5. Products

Ids come from the code: `storeProductId()` turns `cloud-rides-5` into `cloud_rides_5`. Create all of them but `cloud_rides_5` before you submit, and send them
**together** with the first version. `cloud_rides_5` is [off at first](../DEPLOYMENT.md#5-products-in-the-stores): the testers would look for it and not find it.

| Product id                                  | Price | Type at Apple             | At Google                                |
| ------------------------------------------- | ----- | ------------------------- | ---------------------------------------- |
| `family_outfit_dragon`, `family_outfit_bee` | 2.99  | Consumable                | One-time product                         |
| `family_lantern_toast`, `family_pack_cloud` | 1.99  | Consumable                | One-time product                         |
| `keeper_pass_30`                            | 4.99  | Non-renewing subscription | One-time product. **Not** a subscription |
| `cloud_rides_5`                             | 1.99  | Consumable                | One-time product                         |
| `supporter_pack`                            | 9.99  | Consumable                | One-time product                         |

- **Why are looks "consumable"?** The same outfit can be bought again for a second person in the family. Our server remembers who owns what, and everything comes back
  after signing in. The app finishes every payment in this way (`services/phone/store.ts`).
- **Risk:** Apple may say that a thing you keep for ever must be _non-consumable_ with a button "Restore purchases" [A5, 3.1.1]. The answer for the tester is in
  [REVIEW_NOTES](REVIEW_NOTES.md). If they insist, the app needs that button first.
- Test in the sandbox that the app finds `keeper_pass_30`. If a non-renewing subscription does not appear in the list of products, make it a consumable.
- Each product needs one screenshot for the tester, the family store with this offer: `npm run store:pictures -- --project=rest`.

## 6. Is it true? Check on the day of the release

A store text is a promise. One wrong line can stop the review, or worse, disappoint a family.

| We say                                                                           | Proof                                                                                                                       | Last look |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------- |
| More than 360 Brumigos, eight globes, twelve festivals                           | `npm run store:check -- --release`                                                                                     | [ ]       |
| Names of the products are the names in the game                                  | Same command                                                                                                                | [ ]       |
| Walk ends after about 25 minutes, biggest button says Home                       | [Charter E4, E5](../ENGAGEMENT.md), end-to-end test                                                                         | [ ]       |
| No ads, no tracking companies                                                    | List of libraries in `apps/mobile/package.json`, privacy forms of both stores                                               | [ ]       |
| No chat, no public profiles, no map with other players                           | [Security](../SECURITY.md)                                                                                                  | [ ]       |
| Friends need the yes of a grown-up in both families                              | Built on 30 December 2026: `e2e/friends.spec.ts`, [checklist 6.1](../legal/RELEASE_CHECKLIST.md) with two phones            | [ ]       |
| Position stays on the phone, map comes as one large region                       | [ADR 003](../adr/003-position-stays-on-the-phone.md). Do not write a number of square kilometres: it depends on the country | [ ]       |
| Playable without paying, extras off, monthly limit, never random, never stronger | `npm run content:check`, `npm run simulate`                                                                                 | [ ]       |
| Works without account and without AR                                             | Play one walk like this on a phone in flight mode                                                                           | [ ]       |
| Source code is public                                                            | Open the link in a private window                                                                                           | [ ]       |
| Every picture shows the version that we send                                     | Compare with the phone                                                                                                      | [ ]       |

## 7. Order of work

1. [ ] Accounts, agreements, tax and bank forms in both consoles ([DEPLOYMENT](../DEPLOYMENT.md#3-accounts-and-credentials), [T-003](../../tasks/T-003-create-the-store-accounts-and-products.md)).
2. [ ] Lawyer has looked at the name, the age rating and the trader question ([T-001](../../tasks/T-001-search-and-register-the-names.md)).
3. [ ] Texts read by one native speaker from Spain and one from Latin America.
4. [ ] `npm run store:check -- --release` says "Everything fits."
5. [ ] `npm run store:pictures` is green and has made pictures, graphic and icon in `.data/store/<version>/`. [PICTURES](PICTURES.md) says which file goes to which place of the consoles, and
       how a person makes the photo of a kitchen and the video. No file is called `6-is-missing.png` any more. Somebody has held a real phone beside all of them.
6. [ ] Six products created (all but `cloud_rides_5`), each with price, text and picture.
7. [ ] Age rating and privacy forms filled in.
8. [ ] Demo family ready ([REVIEW_NOTES](REVIEW_NOTES.md#1-prepare-the-demo-family)).
9. [ ] Send at least three weeks before the launch day. Release by hand, not automatically.
10. [ ] Nominate the launch for a feature: Apple asks for two to three weeks at the very least and up to three months [A8].

## 8. Sources

|     |                                                                                                                                                                                                                                                                                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | [Apple: app information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/)                                                                                                                                                                       |
| A2  | [Apple: version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/)                                                                                                                                                      |
| A3  | [Apple: in-app purchase information](https://developer.apple.com/help/app-store-connect/reference/in-app-purchases-and-subscriptions/in-app-purchase-information/)                                                                                                                            |
| A4  | [Apple: in-app events](https://developer.apple.com/app-store/in-app-events/)                                                                                                                                                                                                                  |
| A5  | [Apple: App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)                                                                                                                                                                                                      |
| A6  | [Apple: categories](https://developer.apple.com/app-store/categories/)                                                                                                                                                                                                                        |
| A7  | [Apple: trader requirements in the EU](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/)                                                                                                      |
| A8  | [Apple: getting featured](https://developer.apple.com/app-store/getting-featured/), [nomination help](https://developer.apple.com/help/app-store-connect/manage-featuring-nominations/nominate-your-app-for-featuring/)                                                                       |
| A9  | [Apple: accessibility labels](https://developer.apple.com/help/app-store-connect/manage-app-accessibility/overview-of-accessibility-nutrition-labels)                                                                                                                                         |
| A10 | [Apple: digital goods and services](https://developer.apple.com/help/app-store-connect/manage-app-information/complete-the-digital-goods-and-services-questionnaire)                                                                                                                          |
| G1  | [Google: metadata policy](https://support.google.com/googleplay/android-developer/answer/9898842?hl=en), [store listing](https://support.google.com/googleplay/android-developer/answer/13393723?hl=en)                                                                                       |
| G2  | [Google: prepare a release](https://support.google.com/googleplay/android-developer/answer/9859348?hl=en)                                                                                                                                                                                     |
| G3  | [Google: one-time products](https://support.google.com/googleplay/android-developer/answer/1153481?hl=en)                                                                                                                                                                                     |
| G4  | [Google: login details for the review](https://support.google.com/googleplay/android-developer/answer/15748846?hl=en)                                                                                                                                                                         |
| G5  | [Google: category and tags](https://support.google.com/googleplay/android-developer/answer/9859673?hl=en)                                                                                                                                                                                     |
| G6  | [Google: developer account information](https://support.google.com/googleplay/android-developer/answer/13634081?hl=en), [forum thread](https://support.google.com/googleplay/android-developer/thread/303767449/i-want-to-hide-my-address-in-the-google-play-console-developer-profile?hl=en) |

Google's help pages could not be opened from this computer: G1 to G6 come from search results and need one more look by a person.
