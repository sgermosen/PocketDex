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
4. **The names of creatures.** We only searched the web, in English. These sound like a person, a figure or a product of somebody else, the closest first. Ask whether a joke on the name is allowed for a game that is also sold as an album:

   | Why | Names (Spanish name, where it is the reason) |
   |---|---|
   | Figure of a book or a film | Tock, Chronocle, Stirlock, Loafenstein (Pankenstein), Kindspector, Lullawolf |
   | A real person | Holedini (Hoyudini), Compozart, Blankespeare (Shakespera), Modemoiselle (Modemisela), Escargogo |
   | Close to a toy, a shop, a program or a game | Grumpresso, Crabaret, Zucchinini and Zuccolosso, Bravelly, Sorrito, Cartonaut, Gnomotion, Rerollo, Inkvisible, Stayborg, Readish, Nobodear, Yaybell, Angeloops, Panepal, Bootquet, Zipsqueak, Traytor, Kneezer, Oopsorbet, Sandwish, Sitadel, Wishember, Snowkay, Avalaunt (Avalantía) |

   Second names for the Spanish edition, ready to use: Pankenstein: **Panorme** (pan + enorme) · Shakespera: **Esperapera** (espera + pera) · Avalantía: **Nevatía** (nevada + tía). Most of the others in this table have a name of their own in Spanish now (Stirlock is Cucharlupa, Stayborg is Quedatrón, Grumpresso is Gruñexpreso), so there the reason is gone.

   **Nobody has searched the 298 Spanish names yet**, neither for brands nor for a word that is rude in one country (*asale.org* cannot be reached from our machines). The list: `rawContentIn('es').species` of `@game/content`.

   For each: keep, keep with another picture, or change. Have a second name ready for the first two rows. A new name changes the globe file, the Spanish file and the texts that say it (`git grep`), never the `id`.
5. **Two names that a lawyer cannot judge.** *Kimcheeky*: somebody who speaks Korean reads name, texts and picture. *Halfalion*: somebody who knows the lion dance. And one question about songs: the Spanish texts quote three nursery songs (*Caballito blanco*, *¿Dónde están las llaves?*, *Un barquito chiquitito*). We believe that they are traditional; nobody has checked it legally.

## Done when
- [ ] Written opinion of the lawyer
- [ ] Names filed, or changed in `brand.json`
- [ ] Every name of step 4 has an answer, and both of step 5 were read
