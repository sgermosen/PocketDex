const hours = (from: string, to: string) => ({ from: Date.parse(`${from}Z`), to: Date.parse(`${to}Z`) });

/**
 * Hours in which the shadow of the moon touches the Earth, in UTC, also where the sun is covered only in part. From the first to the last contact
 * of the half shadow, rounded outwards to a quarter of an hour. Sources and exact times: docs/legal/SAFETY_CONCEPT.md, section 4.
 * Data and not a download: phones play without our server, too. docs/legal/RELEASE_CHECKLIST.md, 9.9, says who makes the list longer, and when.
 */
export const ECLIPSES: ReadonlyArray<{ from: number; to: number }> = [
  hours('2027-02-06T12:45', '2027-02-06T19:15'),
  hours('2027-08-02T07:30', '2027-08-02T12:45'),
  hours('2028-01-26T12:00', '2028-01-26T18:15'),
  hours('2028-07-22T00:15', '2028-07-22T05:30'),
  hours('2029-01-14T15:00', '2029-01-14T19:30'),
  hours('2029-06-12T02:15', '2029-06-12T05:45'),
  hours('2029-07-11T14:15', '2029-07-11T16:45'),
  hours('2029-12-05T13:00', '2029-12-05T17:00'),
  hours('2030-06-01T03:30', '2030-06-01T09:30'),
  hours('2030-11-25T04:15', '2030-11-25T09:30'),
];

/** Somewhere on Earth the moon covers the sun. It asks nobody where: a mistake about the place could cost a child its eyes. */
export const sunIsCovered = (now: number): boolean => ECLIPSES.some(({ from, to }) => now >= from && now < to);
