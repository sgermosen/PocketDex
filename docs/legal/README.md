# Legal texts

> **Stop. These are drafts.** They were written by engineers, not by a lawyer. **A lawyer has to approve every text, in both languages, before anybody outside the team
> sees it.** Give the lawyer this folder together with [COMPLIANCE.md](../COMPLIANCE.md): section 9 there is the list of questions.

## 1. The texts for families

English and Spanish say the same. If they differ, that is a mistake: tell us.

| Text | English | Spanish | For | Where it appears |
|---|---|---|---|---|
| Privacy notice | [en](en/privacy-notice.md) | [es](es/privacy-notice.md) | Grown-ups | App: Settings and Account. Web: `{{WEBSITE}}/privacy`. Both store pages |
| Privacy in eight pictures | [en](en/privacy-for-children.md) | [es](es/privacy-for-children.md) | Children | App: first start and Settings, read aloud by Wick. Web: `/privacy/pictures` |
| Consent for a child, with its three emails | [en](en/parental-consent.md) | [es](es/parental-consent.md) | Parents and guardians | App: "Add a child". Three emails, and the page behind the last two. Web: `/consent/<version>` |
| Terms of use | [en](en/terms-of-use.md) | [es](es/terms-of-use.md) | Grown-ups | App: before the account is created. Web: `/terms` |
| Purchases and refunds | [en](en/refunds.md) | [es](es/refunds.md) | Grown-ups | App: Family store. Web: `/refunds` |
| How we treat each other | [en](en/community-rules.md) | [es](es/community-rules.md) | Everybody | App: before the first friend. Web: `/rules` |
| Before the first walk | [en](en/before-the-first-walk.md) | [es](es/before-the-first-walk.md) | Everybody | App: before the first outing. Web: `/first-walk`, one printed page |
| Delete your account | [en](en/delete-your-account.md) | [es](es/delete-your-account.md) | Grown-ups | Web only: `/delete-account`. Google Play asks for it |

Spanish pages have `/es` in front: `{{WEBSITE}}/es/privacy`. The web pages are made from these files by [`infra/pages.mjs`](../../infra/pages.mjs)
([how](../DEPLOYMENT.md#64-the-web-pages-that-both-stores-ask-for)). It refuses to work until every text says `status: APPROVED`, so change this line only when the lawyer
has said yes in writing. It understands headings, tables, lists, links and bold text, nothing more. Preview for the lawyer: `node infra/pages.mjs --draft`.

The same files go into the app: `npm run legal` ([`tools/legal-texts.mjs`](../../tools/legal-texts.mjs)) writes them for the screens, `npm ci` does it for the first time.
A text that nobody has approved says "draft" on the phone. The [release workflow](../../.github/workflows/release.yml) refuses drafts and empty values for every test track
outside your own team. It reads the values from the secret `OPERATOR_ENV`, the content of `infra/operator.env`.

## 2. The texts for us

| Document | What it is |
|---|---|
| [COMPLIANCE.md](../COMPLIANCE.md) | Laws and store rules, what is done, what is missing, questions for the lawyer |
| [DATA_MAP.md](DATA_MAP.md) | Every piece of data: why, where, how long, who sees it |
| [STORE_FORMS.md](STORE_FORMS.md) | Ready answers for the privacy forms of Apple and Google |
| [SAFETY_CONCEPT.md](SAFETY_CONCEPT.md) | Dangers outside, what the app does, what we do when something happens |
| [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) | "Child safety and privacy": one line, one test, one tick |

## 3. Placeholders

This is the only list for the legal texts. The [store documents](../store/README.md#1-placeholders) use the same names. **Never write the real values into git.** They stand
in one file, `infra/operator.env`, which git ignores. `node infra/pages.mjs` creates it.

| Placeholder | What to write | Used in |
|---|---|---|
| `{{EFFECTIVE_DATE}}` | Day on which the text starts to be valid, written like 2027-03-31: the same in both languages | All, except "Before the first walk" |
| `{{OPERATOR_NAME}}` | Full legal name of the person or company behind the app | Privacy, consent, terms, deletion |
| `{{OPERATOR_ADDRESS}}`, `{{OPERATOR_COUNTRY}}` | A postal address where letters arrive. Everybody can read it: **use a business address or a P.O. box that the lawyer accepts, not your home** | Privacy, consent, terms |
| `{{OPERATOR_PHONE}}` | A phone number that somebody answers. COPPA and the EU trader rules ask for it | Privacy, consent, terms |
| `{{PRIVACY_EMAIL}}` | Mailbox for privacy questions, deletion and complaints | Privacy, consent, rules, deletion |
| `{{SAFETY_EMAIL}}` | Mailbox for child safety and unsafe places. Read every day | Rules, first walk |
| `{{SUPPORT_EMAIL}}` | Everything else. Same as `supportEmail` in `brand.json` | Terms, refunds, rules |
| `{{WEBSITE}}` | Our website, without a slash at the end. Same as `website` in `brand.json` | Consent, deletion |
| `{{DELETION_URL}}` | Page "Delete your account": `{{WEBSITE}}/delete-account` | Privacy, terms, deletion |
| `{{SOURCE_CODE_URL}}` | Public address of this repository | Terms |
| `{{DATA_PROTECTION_OFFICER}}` | Name and email. `No` if the lawyer says that nobody is needed | Privacy |
| `{{EU_REPRESENTATIVE}}`, `{{UK_REPRESENTATIVE}}` | Name and address. Needed when the operator has no office there; otherwise `No` | Privacy |
| `{{HOSTING_PROVIDER}}`, `{{HOSTING_COUNTRY}}` | Company and country of the server and of the safety copies | Privacy |
| `{{MAIL_PROVIDER}}`, `{{MAIL_COUNTRY}}` | Company and country that delivers our emails | Privacy |
| `{{SUPERVISORY_AUTHORITY}}` | Data protection authority of the operator, with a link | Privacy |
| `{{RECEIPT_YEARS}}` | How many years the tax law wants receipts. Only the number, from 1 to 30, for example 10. The server reads the same line and deletes the receipts after so many years | Privacy, deletion |
| `{{GOVERNING_LAW}}` | Country whose law applies | Terms |
| `{{DISPUTE_STATEMENT}}` | One sentence: do you take part in consumer arbitration, yes or no. No link to the old EU platform: [it closed on 20 July 2025](https://eur-lex.europa.eu/eli/reg/2024/3228) | Terms |
| `{{OPERATOR_COUNTRY_ES}}`, `{{HOSTING_COUNTRY_ES}}`, `{{MAIL_COUNTRY_ES}}`, `{{GOVERNING_LAW_ES}}`, `{{DISPUTE_STATEMENT_ES}}` | The same as without `_ES`, but in Spanish: "Alemania" for "Germany" | Spanish privacy, terms |

Words in single braces such as `{nickname}`, `{date}`, `{hours}` and `{link}` are filled in by the app or the server for each family.

The letters to parents name the operator, too. The production server takes `OPERATOR_NAME`, `OPERATOR_ADDRESS`, `OPERATOR_PHONE` and `PRIVACY_EMAIL` from the same file (and `RECEIPT_YEARS`) and does not
start without them ([DEPLOYMENT, 6.4](../DEPLOYMENT.md#64-the-web-pages-that-both-stores-ask-for)). The app gets them when it is built.

**A value with a `#` needs quotes:** `OPERATOR_ADDRESS="Calle 5 #12, 68000 Oaxaca"`. Without them everything behind the `#` is a comment.

**Another name for the game?** The texts say "Mirabrilla". If `brand.json` changes, search and replace it here too.

## 4. Versions and dates

- The date in the header is the **version**. It is the same in both languages.
- `consentVersion` in `POST /v1/family/kids` is the version of `parental-consent.md`, for example `2026-12-30`. The server stores it for each child (table `consents`) and refuses
  every other word. A new version goes to the front of `CONSENT_VERSIONS` in `apps/server/src/services/consent-versions.ts`; the old one stays there as long as phones show it.
- **Never change a text that families have accepted.** Copy it, give it a new date, and keep the old one in the same folder with its date in the file name
  (`parental-consent-2027-03-31.md`): then both versions stay readable at `/consent/<version>`.
- Before the first release nobody outside of the team has accepted anything. Then a new version takes the place of the old one: a copy of a draft would be one more text that a
  lawyer has to approve. That is how the consent went from 2026-12-24 to 2026-12-30.

| What changes | What to do |
|---|---|
| Spelling, a clearer sentence | New version. No message |
| New company that receives data, longer storage, new address | New version. Message in the app and email, 30 days before |
| **New data about a child, or a new use** | New version **and ask every parent again**. Until the yes nothing changes for the child |

**Numbers that stand in a text and in the code** have to be the same. Tests compare them, so the wrong half turns red:

| Number | In the code | In the texts |
|---|---|---|
| Years of the proof of a yes (question L17). With 0 no proof is written, and the sentences about it go | `PROOF_YEARS` in `apps/server/src/services/consent-proofs.ts` | Privacy notice, section 2 · Delete your account. The page behind the link and the last letter take it from the code |
| Days until an unconfirmed address is forgotten | `UNCONFIRMED_DAYS` in `apps/server/src/services/farewell.ts` | Consent, text 1 · Privacy notice, section 2 |
| Days until the hour of what happened is forgotten | `BALANCE.limits.exactTimesDays` in `packages/core/src/balance.ts` | Privacy notice, section 2 |
| Families who have to be out on a day, so that its sums may stay for ever; and the days after which it goes otherwise | `BALANCE.limits.smallGroup`, and `REPORT_DAYS` in `apps/server/src/jobs/cleaning.ts` | Privacy notice, section 2 |

## 5. How we write

Short sentences. Words that a tired parent understands. First the answer, then the paragraph of the law. No fear, no pressure. Children's texts: one idea per sentence, one picture
per idea. Spanish: *tú*, no words of only one country, nobody is named as boy or girl; *menor* only where the law needs it. Read each text aloud before you ask for a review.
A person who speaks Spanish every day has to read the Spanish texts once: they were written, not checked by a native speaker.
