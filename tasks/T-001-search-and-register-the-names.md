---
id: T-001
title: Search and register the names
phase: 4
tier: human
size: M
area: ops
status: open
needs: []
files: [brand.json, docs/research/01-references-and-ip.md]
verify: node -e "JSON.parse(require('fs').readFileSync('brand.json'))"
---

## Goal
Our own web search found no conflict for *Mirabrilla* and *Brumigos*, but only a lawyer can say whether they are free.

## Steps
1. Give a trademark lawyer the two names, the backup name in `brand.json` and the classes 9, 28 and 41 for the countries of the launch.
2. Ask for a design and patent check of the game mechanics described in `docs/research/01-references-and-ip.md`.
3. If a name must change: edit `brand.json` and the two locale files, nothing else.

## Done when
- [ ] Written opinion of the lawyer
- [ ] Names filed, or changed in `brand.json`
