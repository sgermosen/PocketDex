# Age rating

Both consoles ask questions and compute the age from the answers. **A wrong answer is worse than a higher age.** Whoever fills in the forms plays the newest version
first. Four answers need a decision, see part 3.

| Store                 | What we expect                                                      | Why                                                                                                              |
| --------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Apple                 | **4+**, in Brazil **A12** because of picture messages               | [Apple's table][ages]                                                                                            |
| Google, Europe (PEGI) | **7**, with the labels _In-game purchases_ and **Pressure to Play** | Since June 2026 every daily quest means 7 and this label [[PEGI news]][pegi] [[PEGI labels]][labels]. Decision 4 |
| Google, other regions | Everyone / L or 10 / 0 or 6                                         | Comes from the same form (IARC). Write the real result here                                                      |

## 1. Apple: answers

| Question                               | Answer  | Reason                                                                                                                                                                                                                                           |
| -------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Parental controls                      | **Yes** | Minutes, quiet hours, purchases, friends, trading, ways to walk                                                                                                                                                                                  |
| Age assurance                          | **Yes** | Adult check before the parents' area. The age signal of the phone is not built yet; California asks for it from 1 January 2027 ([research 02](../research/02-child-privacy-and-store-policy.md))                                                 |
| Unrestricted web access                | No      | No browser. Links open outside, behind the adult check                                                                                                                                                                                           |
| User-generated content                 | No      | Nothing can be published. Names of players come from lists. Names of creatures are typed, but only the own family may ever see them: check it in the build ([safety concept](../legal/SAFETY_CONCEPT.md#3-people-who-could-bother-a-child), G23) |
| Social media                           | No      | No feed, no likes, no profiles                                                                                                                                                                                                                   |
| Messaging and chat                     | **Yes** | Friends can send twelve fixed pictures. There is no text. Decision 1                                                                                                                                                                             |
| Shared location                        | No      | Nobody sees where somebody is. The place of the globe goes only from phone to phone inside one family, by a code on the screen                                                                                                                   |
| Advertising                            | No      |                                                                                                                                                                                                                                                  |
| Profanity or crude humour              | None    | Decision 2                                                                                                                                                                                                                                       |
| Horror or fear                         | None    | The Mist is a feeling. Nothing jumps out, nobody disappears for ever                                                                                                                                                                             |
| Alcohol, tobacco, drugs                | None    |                                                                                                                                                                                                                                                  |
| Dating, sexual or suggestive content   | None    |                                                                                                                                                                                                                                                  |
| Medical or treatment information       | None    |                                                                                                                                                                                                                                                  |
| Health or wellness topics              | **No**  | Decision 3                                                                                                                                                                                                                                       |
| Cartoon or realistic violence, weapons | None    | Nobody is hit or hurt. In a Cheer-Off the tired side sits down                                                                                                                                                                                   |
| Gambling, simulated gambling           | None    |                                                                                                                                                                                                                                                  |
| Contests                               | None    | Apple means people who compete for rankings or rewards. We have no rankings, and a Cheer-Off is played against a figure of the game                                                                                                              |
| Loot boxes                             | None    | Nothing random costs money. Mystery seeds are only found; seeds in the shop cost earned buttons and show what is inside                                                                                                                          |

## 2. Google (IARC): answers

| Topic                                                          | Answer                                                                                                                        |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Violence, fear, sexuality, language, drugs, gambling           | No                                                                                                                            |
| Can players interact or exchange content?                      | Yes: fixed pictures, gifts and trades between friends whom adults have approved. No free text, voice or pictures of their own |
| Does the app share the player's location with others?          | No                                                                                                                            |
| Digital purchases?                                             | Yes, real money, from 1.99 to 9.99                                                                                            |
| Random paid items?                                             | No                                                                                                                            |
| Offers with a time limit or a limited number?                  | No                                                                                                                            |
| Rewards for coming back every day, or a loss for staying away? | Today: **yes** to the first half, because three quests are new every day. **No** loss: a pause costs nothing                  |
| Can the player switch off purchases, friends and playing time? | Yes, and purchases and friends start switched off                                                                             |

## 3. Decisions

| #   | Question                                                                          | Our proposal                                                                                                                                                                                                | What the other answer does                                                         | Who decides                                           |
| --- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 1   | Are twelve fixed pictures "messaging"?                                            | Say **yes**. Honest, and the age stays 4+                                                                                                                                                                   | "No" would give a lower age in Brazil, and trouble if a tester sees it differently | Owner, lawyer for Brazil                              |
| 2   | Is a joke about a smell or a rude noise "crude humour"?                           | Say none, **and keep such jokes out**. Today one creature in Puddle Harbor flies off "with a very rude noise": change it to "a very silly noise"                                                            | "Infrequent" means 9+                                                              | Content lead                                          |
| 3   | Is a breathing game or a walking goal a "health or wellness topic"?               | Say **no**. Nothing in the game or the store gives advice about health, exercise or weight                                                                                                                  | "Yes" means 9+                                                                     | Owner, lawyer                                         |
| 4   | Do we want "Pressure to Play" next to our name? It is the opposite of our promise | **Tie the three quests to the walk, not to the day:** they wait until they are done, and a new one comes when an old one is finished. Look at the morning Light in the same way. Then answer the form again | We keep daily quests: honest label, age 7, and every journalist will ask about it  | Lead of the game design, before the form is filled in |

If Apple changes an answer during the review, accept it, write it down here and look at the store texts again.

## 4. When the rating must be done again

- [ ] Any new way in which two families can exchange something
- [ ] Anything new for sale
- [ ] A new globe or festival with a contest, a fright or a joke about the body
- [ ] Korea: some games need a number from the Korean rating office; Apple asks for it separately
- [ ] The rules change: look at the pages twice a year

The PEGI pages could not be opened from this computer. What stands here comes from search results of 24 December 2026 and needs one look by a person.

[ages]: https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/
[pegi]: https://pegi.info/news/pegi-expands-age-rating-criteria-interactive-risk-categories
[labels]: https://pegi.info/what-do-the-labels-mean
