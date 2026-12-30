---
id: T-168
title: Let "Before the first walk" come out of the printer on one page
phase: 2
tier: haiku
size: S
area: ops
status: done
needs: []
files: [infra/pages.css, infra/README.md]
verify: npm run legal && npx vitest run --project tools legal-texts
parts: []
---

## Goal
The page for families is made for the door of the fridge: read it together, tick it off, go. Printed today it has a coloured ground, large letters and three pages. The first families from outside get it in January 2027 (T-004).

## Read first
- `infra/pages.css` (one screen long), the top of `infra/pages.mjs`
- `docs/legal/en/before-the-first-walk.md`

## Steps
1. At the end of `infra/pages.css`:
   ```css
   @media print {
     @page { size: A4; margin: 11mm 14mm; }
     :root { color-scheme: light; --page: #fff; --card: #fff; --ink: #000; --soft: #333; --line: #bbb; --accent: #000; --alarm: #000; }
     body { padding: 0; background: none; font-size: 10pt; line-height: 1.35; }
     header, .draft { display: none; }
     main { max-width: none; padding: 0; border-radius: 0; }
     h1 { margin: 0 0 4pt; font-size: 18pt; }
     h2 { margin: 8pt 0 2pt; font-size: 12pt; }
     p, ul, ol { margin: 3pt 0; }
     li { margin: 1pt 0; }
     table { font-size: 9pt; line-height: 1.25; }
     th, td { padding: 2.5pt 8pt 2.5pt 0; }
   }
   ```
   Then `npx @biomejs/biome check --write infra/pages.css`.
2. `node infra/pages.mjs --draft` writes the pages into `infra/site`. Print both languages with Chromium into a file and count the pages. With `serve` or any small web server, because the pages ask for `/style.css`:
   ```bash
   node --input-type=module -e "import { chromium } from 'playwright'; const b = await chromium.launch(); const p = await b.newPage(); await p.goto(process.argv[1]); await p.pdf({ path: process.argv[2], preferCSSPageSize: true }); await b.close()" http://localhost:4000/first-walk /tmp/walk.pdf
   ```
   The real addresses stand in `infra/pages.mjs`.
3. Look at both pictures: the tick boxes must be there, and nothing cut off on the right. Too long? Take 9.5pt, not a shorter text: the text is a version that lawyers read.
4. `infra/README.md`, where the pages are described: one sentence, that this one is made for paper.

## Easy to get wrong
- The rules for print stand **after** the dark colours, otherwise a phone in dark mode prints white on white
- Paper in America is wider and shorter than A4. It should also fit there: try `size: letter` once
- The word "draft" is hidden on paper. That is right, because a draft is never published; `pages.mjs` without `--draft` refuses it

## Done when
- [x] The page is one sheet of A4 and one of US Letter in both languages, and you have looked at them
- [x] The privacy page still prints completely, on several sheets

## Where it stands
Done and looked at: one sheet of A4 and of US Letter in both languages, the privacy notice on four. A heading stays with its table, and no row of a table is cut in two.
