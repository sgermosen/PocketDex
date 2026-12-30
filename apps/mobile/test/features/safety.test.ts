import type { SafetySettings } from '@game/core';
import { AGE_BANDS, clampSafety, defaultSafety } from '@game/core';
import { createTranslator } from '@game/i18n';
import { beforeEach, describe, expect, it } from 'vitest';
import { NetError } from '../../src/contracts/services.ts';
import type { Patch, RuleBook } from '../../src/features/safety/rule-book.ts';
import { createLane, createRuleBook, wishedCap, withWishes } from '../../src/features/safety/rule-book.ts';
import {
  allModes,
  CHILD_AGES,
  changed,
  freshStart,
  hasQuiet,
  isChild,
  minuteSteps,
  minutesOnFoot,
  OUTING_STEPS,
  placeOf,
  quarterFrom,
  quietLabel,
  SIZE_STEPS,
  saidTime,
} from '../../src/features/safety/rules.ts';

const kid = defaultSafety('kid');
const adult = defaultSafety('adult');

describe('the ages on offer', () => {
  it('are those of children, all of them, and never that of a grown-up', () => {
    expect(CHILD_AGES).toEqual(AGE_BANDS.filter(isChild));
    expect(CHILD_AGES).not.toContain('adult');
  });
});

describe('the steps of the controls', () => {
  it('offer "no limit" to grown-ups only', () => {
    expect(minuteSteps('adult').at(-1)).toBe(0);
    for (const ageBand of ['little', 'kid', 'tween'] as const) {
      expect(minuteSteps(ageBand)).not.toContain(0);
      expect(minuteSteps(ageBand)).toMatchObject({ 0: 15, length: 16 });
      expect(minuteSteps(ageBand).at(-1)).toBe(240);
    }
  });

  it('are all allowed by the rules, so that no answer differs from what was chosen', () => {
    const kept = (patch: Patch): SafetySettings => clampSafety({ ...kid, ...patch });
    for (const minutes of minuteSteps('adult')) expect(kept({ dailyMinutes: minutes }).dailyMinutes).toBe(minutes);
    for (const minutes of OUTING_STEPS) expect(kept({ outingMinutes: minutes }).outingMinutes).toBe(minutes);
    for (const metres of SIZE_STEPS) expect(kept({ radiusM: metres }).radiusM).toBe(metres);
    expect([SIZE_STEPS[0], SIZE_STEPS.at(-1)]).toEqual([200, 2000]);
    expect([OUTING_STEPS[0], OUTING_STEPS.at(-1)]).toEqual([15, 60]);
  });

  it('contain the usual rules of every age', () => {
    for (const ageBand of AGE_BANDS) {
      const usual = defaultSafety(ageBand);
      expect(minuteSteps(ageBand)).toContain(usual.dailyMinutes);
      expect(OUTING_STEPS).toContain(usual.outingMinutes);
      expect(SIZE_STEPS).toContain(usual.radiusM);
    }
  });

  it('never show the same size twice', () => {
    for (const language of ['en', 'es']) {
      const shown = SIZE_STEPS.map(createTranslator(language).distance);
      expect(new Set(shown).size).toBe(shown.length);
    }
  });

  it('find the place of a value, also of one that stands between two steps', () => {
    const steps = minuteSteps('adult');
    expect(steps[placeOf(steps, 60)]).toBe(60);
    expect(steps[placeOf(steps, 50)]).toBe(45);
    expect(steps[placeOf(steps, 240)]).toBe(240);
    expect(placeOf(steps, 0)).toBe(steps.length - 1);
    // a child without a limit, from an older game: the bead stands at the end
    expect(placeOf(minuteSteps('kid'), 0)).toBe(15);
  });

  it('are said as people say them', () => {
    const [en, es] = [createTranslator('en'), createTranslator('es')];
    expect([15, 60, 75, 120, 225].map((minutes) => saidTime(minutes, en).replaceAll('\u00a0', ' '))).toEqual([
      '15 minutes',
      '1 hour',
      '1 hour and 15 minutes',
      '2 hours',
      '3 hours and 45 minutes',
    ]);
    expect([25, 60, 90].map((minutes) => saidTime(minutes, es).replaceAll('\u00a0', ' '))).toEqual([
      '25 minutos',
      '1 hora',
      '1 hora y 30 minutos',
    ]);
    // the number stays with its word at the end of a line
    expect(saidTime(75, en)).toBe('1\u00a0hour and 15\u00a0minutes');
  });

  it('say how far that is on foot', () => {
    expect([200, 400, 800, 2000].map(minutesOnFoot)).toEqual([4, 8, 16, 40]);
  });
});

describe('the ways to walk', () => {
  it('are always sent together', () => {
    expect(allModes(kid, 'steps', false)).toEqual({ steps: false, stroll: true, gps: false });
    expect(allModes(adult, 'gps', true)).toEqual({ steps: true, stroll: true, gps: true });
  });
  it('never lose the last one', () => {
    const only = { modes: { steps: false, stroll: true, gps: false } };
    expect(allModes(only, 'stroll', false)).toBeNull();
    expect(allModes(only, 'steps', false)).toEqual(only.modes);
  });
});

describe('quiet hours', () => {
  it('go round the clock', () => {
    expect(quarterFrom(20 * 60, 7 * 60, 1)).toBe(20 * 60 + 15);
    expect(quarterFrom(23 * 60 + 45, 7 * 60, 1)).toBe(0);
    expect(quarterFrom(0, 7 * 60, -1)).toBe(23 * 60 + 45);
  });
  it('are never switched off by a stepper that meets the other one', () => {
    expect(quarterFrom(6 * 60 + 45, 7 * 60, 1)).toBe(7 * 60 + 15);
    expect(quarterFrom(7 * 60 + 15, 7 * 60, -1)).toBe(6 * 60 + 45);
    expect(quarterFrom(23 * 60 + 45, 0, 1)).toBe(15);
    let minute = 0;
    for (let i = 0; i < 200; i++) {
      minute = quarterFrom(minute, 7 * 60, 1);
      expect(minute).not.toBe(7 * 60);
      expect(minute).toBeLessThan(24 * 60);
    }
  });
  it('are said in the clock of the language', () => {
    expect(quietLabel(1200, 420, createTranslator('en'))).toBe(
      'From 8:00 PM to 7:00 AM the globe sleeps.'.replace(/ (?=[AP]M)/g, '\u00a0'),
    );
    expect(quietLabel(1200, 420, createTranslator('es'))).toBe('De 20:00 a 7:00 el globo duerme.');
    expect(quietLabel(0, 0, createTranslator('en'))).toBe('The globe is awake all day and all night.');
  });
});

describe('the usual rules', () => {
  it('never touch money', () => {
    for (const ageBand of AGE_BANDS) {
      expect(freshStart(ageBand)).not.toHaveProperty('purchases');
      expect(freshStart(ageBand)).not.toHaveProperty('monthlyCapCents');
      expect({ ...defaultSafety(ageBand), ...freshStart(ageBand) }).toEqual(defaultSafety(ageBand));
    }
  });
  it('know what is different', () => {
    expect(changed(kid, 'kid')).toEqual([]);
    expect(changed(kid, 'little')).toEqual(['radiusM']);
    expect(changed({ ...kid, gentle: true, modes: { ...kid.modes, steps: false } }, 'kid')).toEqual([
      'modes',
      'gentle',
    ]);
    expect(changed({ ...kid, purchases: 'on', monthlyCapCents: 2000 }, 'kid')).toEqual([]);
  });
  it('know that there are many ways to say "no quiet hours"', () => {
    expect(hasQuiet({ quietFrom: 300, quietTo: 300 })).toBe(false);
    expect(changed({ ...adult, quietFrom: 300, quietTo: 300 }, 'adult')).toEqual([]);
    expect(changed({ ...kid, quietFrom: 0, quietTo: 0 }, 'kid')).toEqual(['quietFrom', 'quietTo']);
  });
});

describe('the book of rules', () => {
  /** The server: it may round, refuse, or take its time. */
  let valid: SafetySettings;
  let letters: Patch[];
  let answer: (() => void) | null;
  let refusal: unknown;
  let refusals: unknown[];
  let atOnce: number;
  let most: number;
  let book: RuleBook;

  const busy = async <T>(work: () => T): Promise<T> => {
    atOnce++;
    most = Math.max(most, atOnce);
    await new Promise<void>((done) => {
      answer = done;
    });
    atOnce--;
    return work();
  };
  /** The server answers the request that is on its way. */
  const reply = async (): Promise<void> => {
    await expect.poll(() => answer !== null).toBe(true);
    const now = answer!;
    answer = null;
    now();
    await new Promise((done) => setTimeout(done));
  };
  const shown = (): SafetySettings => withWishes(book.source.shelf.getState().seen.value!, book.wishes.getState());

  beforeEach(async () => {
    [valid, letters, answer, refusal, refusals, atOnce, most] = [kid, [], null, null, [], 0, 0];
    book = createRuleBook({
      lane: createLane(),
      load: () => busy(() => valid),
      send: (patch) => {
        letters.push(patch);
        return busy(() => {
          if (refusal) throw refusal;
          valid = clampSafety({ ...valid, ...patch });
          return valid;
        });
      },
      refused: (error) => refusals.push(error),
    });
    void book.source.load('mum');
    await reply();
  });

  it('shows a wish at once and then what the server has answered', async () => {
    void book.change({ radiusM: 5000 });
    expect(shown().radiusM).toBe(5000);
    await reply();
    expect(book.wishes.getState()).toEqual([]);
    expect(shown().radiusM).toBe(2000);
  });

  it('puts the old value back when the server says no', async () => {
    refusal = new NetError('emailUnverified', '', 403);
    void book.change({ gentle: true });
    expect(shown().gentle).toBe(true);
    await reply();
    expect(shown()).toEqual(kid);
    expect(refusals).toEqual([refusal]);
  });

  it('sends one letter after the other, and what waits goes together', async () => {
    void book.change({ quietFrom: 1215 });
    await expect.poll(() => letters.length).toBe(1);
    void book.change({ quietFrom: 1230 });
    void book.change({ quietFrom: 1245 });
    void book.change({ gentle: true });
    expect(shown()).toMatchObject({ quietFrom: 1245, gentle: true });
    await reply();
    expect(shown()).toMatchObject({ quietFrom: 1245, gentle: true });
    await reply();
    expect(letters).toEqual([{ quietFrom: 1215 }, { quietFrom: 1245, gentle: true }]);
    expect(valid).toMatchObject({ quietFrom: 1245, gentle: true });
    expect(most).toBe(1);
  });

  it('never lets an old answer in after a new one', async () => {
    void book.change({ gentle: true });
    // somebody opens the page again while the change is on its way
    void book.source.load('mum');
    await reply();
    expect(shown().gentle).toBe(true);
    await reply();
    expect(shown().gentle).toBe(true);
    expect(most).toBe(1);
  });

  it('goes on after a no', async () => {
    refusal = new NetError('offline', '');
    void book.change({ gentle: true });
    await expect.poll(() => letters.length).toBe(1);
    void book.change({ dailyMinutes: 30 });
    await reply();
    refusal = null;
    await reply();
    expect(shown()).toEqual({ ...kid, dailyMinutes: 30 });
  });

  it('never shows a higher limit of the month as if it counted already', () => {
    const wishes = [{ patch: { monthlyCapCents: 2000 }, sent: true }];
    expect(withWishes(kid, wishes).monthlyCapCents).toBe(1000);
    expect(wishedCap(wishes)).toBe(2000);
    expect(withWishes(kid, [{ patch: { monthlyCapCents: 500 }, sent: true }]).monthlyCapCents).toBe(500);
    expect(wishedCap([{ patch: { gentle: true }, sent: true }])).toBeNull();
  });
});
