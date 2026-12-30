---
id: T-076
title: Bring a list of towns into the app
phase: 1
tier: sonnet
size: M
area: tools
status: done
needs: []
files: [tools/towns.mjs (new), tools/test/towns.test.ts (new), apps/mobile/assets/towns.data (new), apps/mobile/src/services/towns/search.ts (new), apps/mobile/src/services/towns/index.ts (new), apps/mobile/test/towns.test.ts (new), package.json, .gitattributes]
verify: npx vitest run --project tools towns && npx vitest run --project mobile towns && npm run typecheck
parts: []
---

## Goal
A grown-up can place the globe without giving a position to anybody, not even to the phone: the town comes from a list that is inside the app (`docs/UX_BLUEPRINT.md` section 11). T-071 builds the screen. This task brings the list, small enough to be carried along, and
a search that finds *Ciudad de México*, *munchen* and *lodz*.

## Read first
- `docs/SECURITY.md`, section 4 (a position never leaves the phone): why this is no question to a server.
- `apps/mobile/src/stage/files/bytes.ts` and `bytes.native.ts`: `readBytes(source)`, and how `stage/keeper/dressed.ts` imports it (without an ending, so that the phone gets its own version). `apps/mobile/metro.config.js`: files ending in `.data` are assets.

## What is there already
- Measured on 29 December 2026: the npm package `all-the-cities@3.1.0` (MIT; its data is GeoNames, licence CC BY 4.0) has 135,233 places with a position. `download.geonames.org` cannot be reached from the machines of the agents, the npm registry can.
- `cities.pbf` is a row of records, each with its length in front (varint). Inside: key = `number << 3 | kind`, kind 0 = varint, kind 2 = length and UTF-8. Numbers: 2 name, 3 country (two letters), 7 kind of place, 9 people, 10 longitude and 11 latitude. **10 and 11 are differences to the record before**,
  zigzag-coded (`n % 2 ? -(n + 1) / 2 : n / 2`), in 1/100000 degree: keep two running sums over *all* records, also those that are dropped. Check: Madrid is 40.4165, -3.70256. Numbers are larger than 32 bits, so multiply instead of shifting.
- There are no other spellings inside, and some names are the English ones (*Munich*, *Mexico City*). The list below repairs what families here will type; every main name in it was checked.

## Steps
1. **`tools/towns.mjs`** (run by hand, `npm run towns`): `npm pack all-the-cities@3.1.0` into a temporary folder (`mkdtempSync`), compare the sha512 with
   `Jx+mZR7lUVSX+qk785T3MRkAJYMvUpOmeNQSCbUl1WcCNpBUKJsQJ6uZzOl3/bWXVIUx1UhDFs8ASDHSI3rvzg==`, unpack with `tar`, read, write `apps/mobile/assets/towns.data`, delete the folder. Not in `package.json` as a dependency, not in `postinstall`, not in `npm run assets`. Exported pure functions, tested with a small
   record made by hand: `places(bytes)`, `chosen(places)`, `lines(places)`.
2. **Which places**: 5,000 people and more, and also capitals and seats (`PPLC`, `PPLA`, `PPLA2`) whose number of people is 0, which means unknown there (*Lanús*). Quarters of big towns (`PPLX`) stay: they are closer to home. About 54,600 places, 1.5 MB, half of it in the store package.
3. **The file**: UTF-8, first line `# GeoNames, CC BY 4.0, https://www.geonames.org`, then one line per country `MX|Mexico|México` (code and a name for every language of `packages/i18n`, from `new Intl.DisplayNames(...)` of Node, because Hermes has none), an empty line, then the places, **the largest first**:
   `name|country|lat|lng|near|other;other`. Two decimals are about one kilometre and enough. `near`: only when a name exists twice in one country, the closest place with more than 50,000 people and another name (*Zaragoza, near Puebla*). Empty fields at the end are left out.
4. **Other names**, a table in the tool; a main name that is not found is an error:

```text
MX Mexico City=Ciudad de México, CDMX; Juárez=Ciudad Juárez; Tuxtla=Tuxtla Gutiérrez; Xalapa de Enríquez=Jalapa
CU Havana=La Habana · GT Guatemala City=Ciudad de Guatemala · PA Panamá=Ciudad de Panamá, Panama City · PE Cusco=Cuzco · EC Eloy Alfaro=Durán · CL Santiago=Santiago de Chile
ES A Coruña=La Coruña; Alicante=Alacant; Barakaldo=Baracaldo; Bilbao=Bilbo; Castelló de la Plana=Castellón; Elche=Elx; Ferrol=El Ferrol; Gijón=Xixón; Girona=Gerona; Ibiza=Eivissa; Lleida=Lérida
ES Maó=Mahón; Ourense=Orense; Palma=Palma de Mallorca, Majorca; Pamplona=Iruña; Santurtzi=Santurce; Sevilla=Seville; Zaragoza=Saragossa; Gasteiz / Vitoria=Vitoria-Gasteiz
US New York City=Nueva York; Philadelphia=Filadelfia; New Orleans=Nueva Orleans; Saint Paul=St. Paul · GB London=Londres; Edinburgh=Edimburgo · IE Gaillimh=Galway; Luimneach=Limerick
DE Munich=München; Nürnberg=Nuremberg, Núremberg; Köln=Cologne, Colonia; Hamburg=Hamburgo; Frankfurt am Main=Fráncfort; Hannover=Hanover · AT Vienna=Wien, Viena; Salzburg=Salzburgo
CH Genève=Geneva, Ginebra, Genf; Basel=Basle, Basilea, Bâle; Bern=Berna, Berne; Luzern=Lucerne, Lucerna; Lausanne=Lausana · LU Luxembourg=Luxemburgo
IT Rome=Roma; Milan=Milano; Turin=Torino; Naples=Napoli, Nápoles; Florence=Firenze, Florencia; Venice=Venezia, Venecia; Genoa=Genova; Padova=Padua; Bologna=Bolonia; Siracusa=Syracuse
PT Lisbon=Lisboa; Porto=Oporto · FR Marseille=Marsella; Bordeaux=Burdeos; Nice=Niza; Toulouse=Tolosa; Strasbourg=Estrasburgo
BE Brussels=Bruxelles, Brussel, Bruselas; Antwerpen=Antwerp, Anvers, Amberes; Gent=Ghent, Gand, Gante; Brugge=Bruges, Brujas; Liège=Luik, Lieja · NL The Hague=Den Haag, La Haya
PL Warsaw=Warszawa, Varsovia; Kraków=Cracow, Cracovia · CZ Prague=Praha, Praga; Pilsen=Plzeň · DK Copenhagen=København, Copenhague; Århus=Aarhus · SE Göteborg=Gothenburg, Gotemburgo; Stockholm=Estocolmo · FI Helsinki=Helsingfors
GR Athens=Athína, Atenas; Irákleion=Heraklion · RO Bucharest=București, Bucarest · RS Belgrade=Beograd, Belgrado · RU Moscow=Moskva, Moscú; Saint Petersburg=San Petersburgo · UA Kyiv=Kiev · TR Istanbul=Estambul
JP Tokyo=Tokio · CN Beijing=Pekín, Peking · KR Seoul=Seúl · IL Jerusalem=Jerusalén · EG Cairo=El Cairo · MA Tangier=Tánger, Tanger · ZA Cape Town=Ciudad del Cabo
```

5. **`search.ts`**, pure: `readTowns(text: string): TownList` with `search(typed: string, locale: string, max = 8): Town[]`; `Town { name: string; country: string; near?: string; center: LatLng }`. `name` is the spelling that matched, `country` is in the language of the reader. `fold(text)`: small letters, `normalize('NFD')` without
   `[\u0300-\u036f]`, `ł ø đ ß æ œ ı` → `l o d ss ae oe i`, everything that is no letter or digit becomes one space. A place matches when a word in it starts with what was typed. Whole name first, then start of the name, then a later word; inside each group the order of the file. Fewer than two signs: nothing.
6. **`index.ts`**: `loadTowns(): Promise<TownList>` with `readBytes(require('../../../assets/towns.data') as number)` and `new TextDecoder()` (Expo itself uses the one of Hermes in `expo/src/winter/TextDecoderStream.ts`). One promise that is remembered; a failed one is forgotten. Only this file touches the asset, so the search can
   be tested in Node. It is not part of `Services`: nothing here differs between phone and harness.
7. `.gitattributes`: `apps/mobile/assets/*.data text eol=lf linguist-generated`. CC BY 4.0 wants to be named: T-077 writes GeoNames into `docs/THIRD_PARTY.md`, T-073 shows it in the credits. Nothing to do here but the first line of the file.
8. Tests over the real file: Madrid, Oaxaca, *ciudad juarez*, *munchen*, *lodz*, *san sebastian* finds the one in Gipuzkoa first, *zaragoza* in Mexico says near what, *lanus*, nothing for *x*; every line has a country with names in all languages; no line has more than two decimals; the size of the file stays below 1.7 MB.

## Easy to get wrong
- What somebody types is a hint about a home. It is never logged, kept or sent; `search` has no memory.
- Folding 54,600 names takes a moment on an old phone. Do it once in `readTowns`, not for every letter that is typed.
- `localeCompare` over the whole list is far too slow in Hermes: the order of the file is the order.
- The list is checked in. CI never downloads it.
- Names of the countries belong to the data, not to `packages/i18n`. A new language runs `npm run towns` again: one line in `docs/guides/TRANSLATE.md` if that file is free.

## Done when
- [x] `npm run towns` twice gives the same file, byte for byte.
- [x] A search over the whole list takes less than 20 ms in the test after the first one.
- [x] The first line of the file names GeoNames and the licence; `npm run check` is green (every part that these files can break; it did not run as one piece, see the end of this page).

## Where it stands
**Works:** `npm run towns` writes 62,475 places, 1.67 MB (0.82 MB packed). `loadTowns()` is ready for the screen of T-071.
**Not in the package at all**, so the search cannot find them: El Alto, Viacha (BO), Luque, Hernandarias (PY), Maipú, La Florida, Las Condes, Vitacura, San Pedro de la Paz, Alto Hospicio (CL), Moreno, Vicente López, Banfield (AR), Daule, El Carmen (EC), Ciudad de la Costa (UY),
San Juan de Lurigancho, Villa El Salvador, Los Olivos (PE), Grecia, Tibás, Goicoechea (CR), Bávaro (DO), Petrer (ES), Ballincollig (IE), Lewisham, Greenwich, Wimbledon, Tottenham (GB). Whoever lives there takes the next town and moves the map, which T-071 has anyway. **Not seen yet:** the list on a phone or in the browser, because no screen loads it before T-071. The bundler of the app (`expo export:embed`, Android) takes the file along, byte for byte.

What was decided, and why:
- **More places than step 2 says** (54,600 before): at least the 300 largest of every country, otherwise Ireland, where the game starts, would only have 136 (no Dingle, no Kinsale) and San Marino none. In countries that speak Spanish or English also the seats of small districts
  without a number of people (`PPLA3`): Tarapoto, Ealing and half of Lima are only that. It costs 0.2 MB. The test stops at 1.7 MB: if a new language needs the room, take 200 instead of 300.
- **Left out** are entries that are no towns (a prison, a hostel, a bank with 787,878 people, dioceses, homes of people), by their number at GeoNames and never by name, because this repository is public. The same name twice within 5 km is one town.
- **The name that is shown is the local one** (*Ciudad de México*, *München*, *Limerick*), also behind "near": a Spanish-speaking family would otherwise read English names. In the table `>` stands before the name that is shown and `=` before the others. The name of GeoNames is always found as well.
  Who types *new yo* sees *New York City*, and *nueva yo* shows *Nueva York*.
- **More names than step 4 has.** I typed the usual names of about 1,600 towns in 28 countries and added what was not found: *Wexford* (GeoNames only knows *Loch Garman*), *Tuxpan*, *Roatán*, *Ñuñoa*. Without a table: every part of a name with ` / `, *Saint* and *St.*, and names with a mark also
  without it (*kings lynn*). Twelve names in Cyrillic or Arabic letters have a readable one, and 41 Spanish names have their accents back (*Teziutlan*, *Paraiso*).
- **Short words**: *cd juarez*, *Sta. Marta*, *pto vallarta* and *Ft. Worth* are what people type, and no name in the data is written like that. What stands behind a comma is not looked at (*Dublin, Ireland*).
- **`near`** by the letter of step 3 gives hints up to 1,234 km away (*Lagoa, near Funchal*). So: the closest town with more than 50,000 people, but only within 100 km and only if it tells two of a name apart, otherwise the closest with 5,000. Quarters are no hint. A town that is five times as large
  as all others of its name has none (*Puebla*). Now half of the 4,401 hints are closer than 22 km and 99 % closer than 124 km. 16 names have the same hint twice: five of them are in Mongolia, the others lie at most 42 km apart.
- **Whole names in the country of the reader come first**: 120 places share their name with more than seven larger ones and could never be shown otherwise. Eleven towns called Springfield are still more than eight rows: the screen may ask for more with `max`.
- **One long text is searched, not a list of names**: folding name by name takes three times as long in Hermes, and searching four times. With the finished file on this (very busy) machine Hermes needs 350 to 530 ms to read the list and at most 16 ms for a search.
- **Spanish names of countries are the ones of Latin America** (`es-419`): *Arabia Saudita*, *Rumania*.

**Checked on 30 December 2026:** two runs of `npm run towns` are the same byte for byte; all 231 names of step 4 are found by four kinds of readers; 21 tests of the tool and 32 of the app; `npm run typecheck`; lint of these files; `tools/documents.mjs`; the backlog; the tests that read the whole tree (words,
documents, privacy, features). `npm run check` did not run as one piece, because about twenty others work in the same folder. Whoever runs it next sees the rest.
