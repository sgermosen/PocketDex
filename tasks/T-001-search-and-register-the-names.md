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
4. **The names of creatures.** These sound like a person, a figure or a product of somebody else, the closest first. Ask whether a joke on the name is allowed for a game that is also sold as an album:

   | Why | Names (Spanish name, where it is the reason) |
   |---|---|
   | Figure of a book or a film | Chronocle, Stirlock, Loafenstein (Pankenstein), Kindspector, Lullawolf |
   | A real person | Holedini (Hoyudini), Compozart, Blankespeare (Shakespera), Modemoiselle (Modemisela), Escargogo |
   | Close to a toy, a shop, a program or a game | Grumpresso, Crabaret, Zucchinini and Zuccolosso, Bravelly, Sorrito, Cartonaut, Gnomotion, Rerollo, Inkvisible, Stayborg, Readish, Nobodear, Yaybell, Angeloops, Panepal, Bootquet, Zipsqueak, Traytor, Kneezer, Oopsorbet, Sandwish, Sitadel, Wishember, Snowkay, Avalaunt (Avalantía) |

   Second names for the Spanish edition, ready to use: Pankenstein: **Panorme** (pan + enorme) · Shakespera: **Esperapera** (espera + pera) · Avalantía: **Nevatía** (nevada + tía). Most of the others in this table have a name of their own in Spanish now (Stirlock is Cucharlupa, Stayborg is Quedatrón, Grumpresso is Gruñexpreso), so there the reason is gone.

   **What a web search found on 30 December 2026.** Somebody uses these names already, or one that sounds like them. We keep them until you have answered, and the second name is searched and ready:

   | Name | Who has it | Second name |
   |---|---|---|
   | Seed and Spark, a festival (Spanish *Semilla y Chispa* is free) | [SEED & SPARK](https://trademarks.justia.com/857/12/seed-85712108.html), a platform for films, registered in the United States | Plant and Patch |
   | Woolcano (Spanish *Volcalana* is free) | [Clothes of merino wool](https://www.decathlon.es/es/brands/woolcano) | Volcardigan. Look at *Volcom*, too |
   | *Biblioteca Duermevela*, Spanish name of globe 8 | [A picture book](https://www.tiposinfames.com/libros/duermevela/39847/). The word itself is an old one | Biblioteca Pasaluna |
   | Zippato | [Zipato](https://apps.apple.com/app/id1297937720), smart things for the home | Zapazum |
   | Postalgia | [Postalgia Ink](https://clutch.co/profile/postalgia-ink), letters written by machines | Nostaletter |
   | *Valientina*, Spanish only | [Valentina](https://infonegocios.info/plus/valentina-vuelve-la-marca-que-fue-furor-entre-las-ninas-de-los-2000-regresa-con-mas-de-100-productos-y-mira-a-latinoamerica), a girl on school things in Argentina | none yet |
   | Pieceful (Spanish *Piezafeliz* is free) | [PIECEFUL SOLUTIONS](https://trademarks.justia.com/owners/pieceful-solutions-728567), puzzles, 1995 | none yet |
   | Sockrates | [A maker of socks with a logo](https://asicentral.com/wp-content/uploads/2025/08/Sockrates-Success-Story.pdf) | Keep. No socks with this name before the answer |
   | Hushabye | [HUSHABYE BABY](https://trademarks.justia.com/category/toys-and-sporting-goods/2008/june/12/), toys, 2008. The word is an old lullaby | Keep |
   | *Reino de las Buenas Migas*, Spanish name of globe 4 | [Buenas Migas](https://trademarks.justia.com/790/21/buenas-79021832.html), restaurants in Barcelona | Keep |
   | Encora | [Software companies](https://trademark.justia.com/902/56/encora-90256795.html) | Keep |

   Weak, we would keep all of them: Nibblin ([NIBBLEKIN](https://trademark.justia.com/879/31/nibblekin-87931850.html)), Mallowink ([Mellowkins](https://www.karkkainen.com/en/wild-republic-mellowkins-eco-sloth-sloth)),
   Memorabelle ([MEMORABELL](https://markinton.com/trademark/memorabell-86065416)), Flipjack ([Flipjacks](https://thegamecrafter.com/games/flipjacks)), Rebanana ([Barnana](https://well.ca/brand/barnana.html)),
   *Preguntragón* ([Preguntados](https://etermax.com/news/el-futuro-del-conocimiento-interactivo-preguntados-presenta-una-identidad-de-marca-renovada)), *Nochedía* ([NOCHE Y DIA](https://trademarks.justia.com/884/76/noche-y-88476297.html)),
   *Almohadazo* ([a column in a newspaper](https://www.chilango.com/ocio/sexo/el-almohadazo/)), Creakle ([a teacher in *David Copperfield*](https://www.sparknotes.com/lit/copperfield/characters/)).

   **Given up**, because a toy or a game had the name, or because people hear something else in it. [A test](../tools/test/given-up-names.test.ts) reads this table, so none of them comes back:

   | In | Given up | Now | Why |
   |---|---|---|---|
   | en | Stackaroo | Pancaroo | [Stack-a-Roos](https://thetoyinsider.com/toys/stack-a-roos), animals to stack for toddlers |
   | en | Blockle | Blockturnal | [A game of 2017](https://www.gamespot.com/games/blockle/) and [two in the browser](https://playgama.com/game/blockle) |
   | es | Blockle | Tropezoide | The same |
   | en | Tock (the sound stays) | Smalltock | [Tock the Learning Clock](https://www.abcschoolsupplies.ie/product/tock-the-learning-clock), a clock for children that speaks. And a dog with a clock in it, in a known book |
   | es | Tock (the sound stays) | Poquitock | The same |
   | en | Dreamlight Library | Moonpage Library | [Disney Dreamlight Valley](https://en.wikipedia.org/wiki/Disney_Dreamlight_Valley), also a world that has forgotten who it is |
   | es | Bamboleta | Bicilante | [Bamboletta](https://madeinca.ca/?p=71690), dolls |
   | es | Mojabundo | Empapabundo | "Mojado" is an insult for people who crossed a border |
   | es | Todopack | Todochila | "El pack" are naked pictures that somebody passes on, and schools warn of it |
   | es | Nadapack | Nadachila | The same. In English the name stays |
   | es | Ysigrifo | Ysivuela | "Grifo" is somebody who smoked too much, in Mexico and Central America |
   | es | Pulgarchón | Pulgarabato | "Garchar" is vulgar in Argentina and Uruguay |
   | es | Elefamano | Manofante | "Lefa" is vulgar in Spain |
   | es | Canguqueque | Pancanguro | "Queque" is a behind in Chile |
   | es | Deseachís | Soplideseo | One sound away from "desea hachís" |

   **Snoozle has to go, too.** [Snoozles](https://www.target.com/p/aurora-large-dragon-snoozles-laid-back-stuffed-animal-blue-18/-/A-1001191721) are sleeping plush animals, and SNOOZLE is registered in the United States in
   [classes 24 and 41](https://markinton.com/trademark/snoozle-98337693) and in [class 16](https://markinton.com/trademark/snoozle-98575365), which is the class of an album. The new names: **Dozibel** (doze + decibel; ask about
   [DOZIEES](https://trademark.justia.com/792/24/doziees-79224578.html)), in Spanish **Despertarde** (despertar + tarde). It is one of the three first friends and stands in the browser tests of many screens, so it changes **in one go,
   while nobody works on them, and before the pictures for the stores (T-113)**:

   ```bash
   git grep -l Snoozle -- . ':!docs/journal' ':!tasks' | xargs sed -i 's/Snoozle/Dozibel/g'
   ```

   Then the Spanish name with its pun in `packages/content/src/es/cozy-hollow.ts` (`snoozle`) and in the one Spanish line of `e2e/globe.spec.ts`, two rows in the table above, `npm run check` and the browser tests that `git diff --stat` names.

   **Not searched yet.** We counted our own searches. Every English name was searched on the web once, most of them by whoever wrote them, and so were the Spanish names of the globes and festivals. 173 Spanish names of creatures were not:

   Castillojín, Parejaíso, Chocoalce, Subcamarino, Escalocruje, Plumpeón, Latimpostor, Piezólogo, Medianoñam, Canelonje, Mantariposa, Piedrecuerdo, Pinzacuac,
   Camisalto, Sabanoceronte, Manguerumba, Regamenco, Secardo, Geraniunfo, Pisciflop, Parchelántico, Piscidrilo, Atascometa, Ramarchivo, Barroñuelo, Cespeleón,
   Acampánico, Berrincarpa, Cerezombra, Zanatango, Charcajestad, Maralavista, Castilejos, Tarareño, Modestoalla, Holostra, Silenciostra, Flotacuac, Papelitán,
   Hoyudini, Baldecucú, Baldegrino, Cargabrita, Cargabra, Gaviopina, Quedestrella, Trompañuelo, Cebruf, Cucharlupa, Batitriz, Tazóliver, Rellenifer, Sandbeso,
   Cambiwich, Upsorbete, Heladoberg, Servilleal, Sentadela, Gruñexpreso, Capuchispa, Bananono, Exlasaña, Ketchupum, Tortimanta, Rodihielo, Kimchillón, Limonayer,
   Desevela, Sueltagorila, Pedalícano, Cartobip, Robostáculo, Quedatrón, Dramárbol, Tamborolla, Tamberrinche, Orquestruendo, Jirárrafo, Discolador, Ventenor,
   Dondenariz, Sombrachís, Cantabotón, Cortorrisa, Bumperdón, Atascabrum, Ruisespera, Casillego, Tigrillante, Casetapir, Radiolalá, Hablargo, Soplucho, Desenchufín,
   Recorpión, Flojodonte, Espaguediente, Puntisapo, Puertambulante, Luegoruga, Mariporfín, Telodijenchufe, Quizabarro, Obrísima, Prestavatio, Encogruñón, Herencio,
   Modemisela, Liebrespera, Rebobinda, Almocuchara, Nievebús, Guantesolo, Bandineo, Gorretera, Samovecino, Abrigomevoy, Gansadiós, Adiosísimo, Nievokey, Tercoberg,
   Garavaho, Ovejagua, Cremallorín, Pañunieve, Pantafrío, Botaqueso, Nievinocente, Nievenir, Nublentes, Angelups, Postelado, Nopata, Palmiguante, Coposolo,
   Alcapítulo, Mantinterna, Travieluz, Nadiecito, Alguiencito, Todomundito, Alfacróbata, Silampiés, Avistrella, Damestrella, Regalestrella, Papaguiño, Vocamión,
   Perrombra, Arruganauta, Jabúpiter, Minutiburón, Prometalvez, Lejosleo, Vientocente, Monotomo, Matriokoala, Enredaluz, Enredalucero, Arrugapel, Arrugarol,
   Principalma, Germinuto, Germinorme, Parpafoto, Orejabuelo, Suetufo, Arcoblep, Porfanasta, Graciasta, Tomabrigo, Boinabuelo, Paraguicienta.

   And only about fifteen names were looked up in the registers, which is how the registrations above were found: one name for each search, only in trademarks.justia.com, trademark.justia.com, markinton.com and trademarkelite.com. A machine can
   do both. The dictionaries (*dle.rae.es*, *asale.org*, *wiktionary.org*) cannot be reached from our machines, only what a web search quotes from them.

   For each: keep, keep with another picture, or change. Have a second name ready for the first two rows. A new name changes the globe file, the Spanish file and the texts that say it (`git grep`), never the `id`.
5. **Two names that a lawyer cannot judge.** *Kimcheeky*: somebody who speaks Korean reads name, texts and picture. *Halfalion*: somebody who knows the lion dance. And one question about songs: the Spanish texts quote three nursery songs (*Caballito blanco*, *¿Dónde están las llaves?*, *Un barquito chiquitito*). We believe that they are traditional; nobody has checked it legally.

## Done when
- [ ] Written opinion of the lawyer
- [ ] Names filed, or changed in `brand.json`
- [ ] Every name of step 4 has an answer, and both of step 5 were read
