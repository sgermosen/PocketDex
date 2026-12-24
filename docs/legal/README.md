# Legal texts

> **Stop. These are drafts.** They were written by engineers, not by a lawyer. **A lawyer has to approve every text, in both languages, before anybody outside the team
> sees it.** Give the lawyer this folder together with [COMPLIANCE.md](../COMPLIANCE.md): section 9 there is the list of questions.

## 1. The texts for families

English and Spanish say the same. If they differ, that is a mistake: tell us.

| Text | English | Spanish | For | Where it appears |
|---|---|---|---|---|
| Privacy notice | [en](en/privacy-notice.md) | [es](es/privacy-notice.md) | Grown-ups | App: Settings and Account. Web: `{{WEBSITE}}/privacy`. Both store pages |
| Privacy in eight pictures | [en](en/privacy-for-children.md) | [es](es/privacy-for-children.md) | Children | App: first start and Settings, read aloud by Wick. Web: `/privacy/pictures` |
| Consent for a child, with both emails | [en](en/parental-consent.md) | [es](es/parental-consent.md) | Parents and guardians | App: "Add a child". Two emails. Web: `/consent/<version>` |
| Terms of use | [en](en/terms-of-use.md) | [es](es/terms-of-use.md) | Grown-ups | App: before the account is created. Web: `/terms` |
| Purchases and refunds | [en](en/refunds.md) | [es](es/refunds.md) | Grown-ups | App: Family store. Web: `/refunds` |
| How we treat each other | [en](en/community-rules.md) | [es](es/community-rules.md) | Everybody | App: before the first friend. Web: `/rules` |
| Before the first walk | [en](en/before-the-first-walk.md) | [es](es/before-the-first-walk.md) | Everybody | App: before the first outing. Web: `/first-walk`, one printed page |
| Delete your account | [en](en/delete-your-account.md) | [es](es/delete-your-account.md) | Grown-ups | Web only: `{{DELETION_URL}}`. Google Play asks for it |

Spanish pages have `/es` in front: `{{WEBSITE}}/es/privacy`.

## 2. The texts for us

| Document | What it is |
|---|---|
| [COMPLIANCE.md](../COMPLIANCE.md) | Laws and store rules, what is done, what is missing, questions for the lawyer |
| [DATA_MAP.md](DATA_MAP.md) | Every piece of data: why, where, how long, who sees it |
| [STORE_FORMS.md](STORE_FORMS.md) | Ready answers for the privacy forms of Apple and Google |
| [SAFETY_CONCEPT.md](SAFETY_CONCEPT.md) | Dangers outside, what the app does, what we do when something happens |
| [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) | "Child safety and privacy": one line, one test, one tick |

## 3. Placeholders

This is the only list for the legal texts. The [store documents](../store/README.md#1-placeholders) use the same names. **Never write the real values into git.** Fill them in
when the web pages and the app are built, from a file that stays outside the repository.

| Placeholder | What to write | Used in |
|---|---|---|
| `{{EFFECTIVE_DATE}}` | Day on which the text starts to be valid | All, except "Before the first walk" |
| `{{OPERATOR_NAME}}` | Full legal name of the person or company behind the app | Privacy, consent, terms, deletion |
| `{{OPERATOR_ADDRESS}}`, `{{OPERATOR_COUNTRY}}` | A postal address where letters arrive. Everybody can read it: **use a business address or a P.O. box that the lawyer accepts, not your home** | Privacy, consent, terms |
| `{{OPERATOR_PHONE}}` | A phone number that somebody answers. COPPA and the EU trader rules ask for it | Privacy, consent, terms |
| `{{PRIVACY_EMAIL}}` | Mailbox for privacy questions, deletion and complaints | Privacy, consent, rules, deletion |
| `{{SAFETY_EMAIL}}` | Mailbox for child safety and unsafe places. Read every day | Rules, first walk |
| `{{SUPPORT_EMAIL}}` | Everything else. Same as `supportEmail` in `brand.json` | Terms, refunds, rules |
| `{{WEBSITE}}` | Our website, without a slash at the end. Same as `website` in `brand.json` | Consent |
| `{{DELETION_URL}}` | Page "Delete your account" | Privacy, terms, deletion |
| `{{SOURCE_CODE_URL}}` | Public address of this repository | Terms |
| `{{DATA_PROTECTION_OFFICER}}` | Name and email, or take the line out when the lawyer says that nobody is needed | Privacy |
| `{{EU_REPRESENTATIVE}}`, `{{UK_REPRESENTATIVE}}` | Name and address, or take the line out. Needed when the operator has no office there | Privacy |
| `{{HOSTING_PROVIDER}}`, `{{HOSTING_COUNTRY}}` | Company and country of the server and of the safety copies | Privacy |
| `{{MAIL_PROVIDER}}`, `{{MAIL_COUNTRY}}` | Company and country that delivers our emails | Privacy |
| `{{SUPERVISORY_AUTHORITY}}` | Data protection authority of the operator, with a link | Privacy |
| `{{RECEIPT_RETENTION}}` | How long the tax law wants receipts, for example "10 years" | Privacy, deletion |
| `{{GOVERNING_LAW}}` | Country whose law applies | Terms |
| `{{DISPUTE_STATEMENT}}` | One sentence: do you take part in consumer arbitration, yes or no. No link to the old EU platform: [it closed on 20 July 2025](https://eur-lex.europa.eu/eli/reg/2024/3228) | Terms |

Words in single braces such as `{nickname}`, `{date}`, `{hours}` and `{link}` are filled in by the app or the server for each family.

**Another name for the game?** The texts say "Mirabrilla". If `brand.json` changes, search and replace it here too.

## 4. Versions and dates

- The date in the header is the **version**. It is the same in both languages.
- `consentVersion` in `POST /v1/family/kids` is the version of `parental-consent.md`, for example `2026-12-24`. The server stores it for each child (table `consents`).
- **Never change a text that families have accepted.** Copy it, give it a new date, and keep the old one readable at `/consent/<version>`.

| What changes | What to do |
|---|---|
| Spelling, a clearer sentence | New version. No message |
| New company that receives data, longer storage, new address | New version. Message in the app and email, 30 days before |
| **New data about a child, or a new use** | New version **and ask every parent again**. Until the yes nothing changes for the child |

## 5. How we write

Short sentences. Words that a tired parent understands. First the answer, then the paragraph of the law. No fear, no pressure. Children's texts: one idea per sentence, one picture
per idea. Spanish: *tú*, no words of only one country, nobody is named as boy or girl; *menor* only where the law needs it. Read each text aloud before you ask for a review.
A person who speaks Spanish every day has to read the Spanish texts once: they were written, not checked by a native speaker.
