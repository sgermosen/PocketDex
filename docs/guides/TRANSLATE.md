# Translate

English is the source. Every language is a set of files with the same keys in `packages/i18n/src/<language>/`. The type checker finds missing keys.

1. Copy `en/` to your language code, or open the existing one.
2. Translate meaning and joke, not words. A Brumigo's *name* may be adapted when the pun is lost, but keep it short and easy to say.
3. Keep the placeholders (`{name}`, `{count}`) and the length: buttons at most 18 characters, bubbles at most 140.
4. Use the word list in [STORY_BIBLE section 3](../STORY_BIBLE.md#3-words-we-use). The forbidden words are forbidden in every language: nobody is caught, hurt or trained.
5. Speak to a child informally, to a grown-up politely.

```bash
npm run typecheck && npm test -- --project i18n
```

Good size for one task: one globe (40 creatures, five short texts each).
