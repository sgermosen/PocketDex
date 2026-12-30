---
id: T-260
title: Compare the sunset of four towns with official tables
phase: 3
tier: haiku
size: S
area: content
status: open
needs: [T-109]
files: [packages/globe/test/sun.test.ts]
verify: npx vitest run --project globe sun
parts: []
---

## Goal
The door says "dark at 17:56" and grandparents plan with it. Our times come from a formula (`packages/globe/src/sun.ts`). They were compared with the ephemeris DE421 of the Jet Propulsion Laboratory at 400 random places and days (at most
6 seconds away) and with one printed table of a country (Uccle in Belgium, the same minute). Four more tables would show that we also mean the same thing by "sunset". The machine that wrote the test cannot reach these pages: you need a network without a list of allowed hosts. A session in the cloud cannot do it either (tried twice on 30 December 2026: `aa.usno.navy.mil`, `astronomia.ign.es` and `www.hidro.gob.ar` are refused there), so this is five minutes for somebody with a normal browser.

## Steps
1. Open the table of the year 2027 for these four places, time zone 0 (UTC), and read the column _Set_:
   - Madrid 40.4168, -3.7038 · Dublin 53.3498, -6.2603 · Buenos Aires -34.6037, -58.3816 · Quito -0.1807, -78.4678
   - https://aa.usno.navy.mil/data/RS_OneYear (United States Naval Observatory, every place), or the country itself: https://astronomia.ign.es (Spain), https://www.hidro.gob.ar/observatorio/sol.asp (Argentina)
2. Compare them with the rows `sunsets` of the same town in `packages/globe/test/sun.test.ts`: 18 January, 28 March, 21 June, 23 September and 21 December. A difference of one minute is rounding.
3. All within two minutes: write the source and the date on which you read it into the comment of the test. One is further away: do not change the row. Write the town, the day and both times under _Where it stands_ and leave the task: then the formula is wrong.

## Easy to get wrong
- A table in local time: in summer Madrid and Dublin are an hour ahead of the winter column. Ask for UTC, then nobody has to think about it
- Never take the numbers of a weather page: many of them calculate with the same short formula as we do, and then the comparison proves nothing

## Done when
- [ ] Twenty times of four towns agree within two minutes, and the comment of the test says where they were read
