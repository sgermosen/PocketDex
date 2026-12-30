import { beforeEach, describe, expect, it } from 'vitest';
import { createDoor } from '../../src/nav/door.ts';
import { ManualTime, settled } from '../support/time.ts';

const MINUTE = 60_000;
const OPEN_MS = 5 * MINUTE;

describe('the door of the grown-ups', () => {
  let time: ManualTime;
  /** The clock of the phone is wrong by so much, until the server corrects it. */
  let ahead: number;
  let until: number;
  let inside: boolean;
  let isRead: boolean;
  let questions: number;
  let answer: () => boolean | Promise<boolean>;
  let closed: number;
  let door: ReturnType<typeof createDoor>;

  const now = (): number => time.now + ahead;
  /** The store tells the door about every change. */
  const keepUntil = (next: number): void => {
    until = next;
    door.follow(next);
  };
  const open = (ms = OPEN_MS): void => keepUntil(now() + ms);

  beforeEach(() => {
    time = new ManualTime();
    ahead = 0;
    until = 0;
    inside = true;
    isRead = false;
    questions = 0;
    answer = () => true;
    closed = 0;
    door = createDoor({
      now,
      timers: time,
      inside: () => inside,
      isRead: () => isRead,
      async ask() {
        questions++;
        const yes = await answer();
        if (yes) open();
        return yes;
      },
      close() {
        closed++;
        keepUntil(0);
      },
    });
  });

  it('closes without a word when nobody is inside', async () => {
    inside = false;
    open();
    await time.pass(OPEN_MS - 1);
    expect(closed).toBe(0);
    await time.pass(1);
    expect({ closed, questions, until }).toEqual({ closed: 1, questions: 0, until: 0 });
    expect(time.waiting).toBe(0);
  });

  it('asks whoever is inside, and a yes is good for five more minutes, again and again', async () => {
    open();
    await time.pass(OPEN_MS);
    expect({ closed, questions }).toEqual({ closed: 0, questions: 1 });
    expect(until).toBe(now() + OPEN_MS);
    await time.pass(OPEN_MS - 1);
    expect(questions).toBe(1);
    await time.pass(1);
    expect({ closed, questions }).toEqual({ closed: 0, questions: 2 });
    answer = () => false;
    await time.pass(OPEN_MS);
    expect({ closed, questions, until }).toEqual({ closed: 1, questions: 3, until: 0 });
  });

  it('does not lay a question on the code that another phone is reading, and asks as soon as somebody goes on', async () => {
    isRead = true;
    open();
    await time.pass(OPEN_MS + 9 * MINUTE);
    expect({ closed, questions }).toEqual({ closed: 0, questions: 0 });
    isRead = false;
    await time.pass(1_000);
    expect({ closed, questions }).toEqual({ closed: 0, questions: 1 });
    // whoever has left by then is not asked any more
    isRead = true;
    await time.pass(OPEN_MS + MINUTE);
    inside = false;
    await time.pass(1_000);
    expect({ closed, questions, until }).toEqual({ closed: 1, questions: 1, until: 0 });
  });

  it('closes nothing before the answer', async () => {
    let say: (yes: boolean) => void = () => undefined;
    answer = () => new Promise((done) => (say = done));
    open();
    await time.pass(OPEN_MS + 3 * MINUTE);
    expect({ closed, questions }).toEqual({ closed: 0, questions: 1 });
    say(false);
    await settled();
    expect(closed).toBe(1);
  });

  it('starts again when the grown-up has said yes to something else in the meantime', async () => {
    open();
    await time.pass(4 * MINUTE);
    open();
    await time.pass(4 * MINUTE);
    expect(questions).toBe(0);
    await time.pass(MINUTE);
    expect(questions).toBe(1);
    expect(time.waiting).toBe(1);
  });

  it('waits a whole year when it has to', async () => {
    open(365 * 24 * 60 * MINUTE);
    await time.pass(364 * 24 * 60 * MINUTE);
    expect({ closed, questions }).toEqual({ closed: 0, questions: 0 });
    await time.pass(24 * 60 * MINUTE);
    expect(questions).toBe(1);
  });

  it('looks at the clock again before it asks', async () => {
    ahead = 60 * MINUTE;
    open();
    await time.pass(MINUTE);
    // the server has corrected the clock, so there is one hour more
    ahead = 0;
    await time.pass(30 * MINUTE);
    expect(questions).toBe(0);
    await time.pass(34 * MINUTE);
    expect(questions).toBe(1);
  });

  it('asks nobody when the phone was in a pocket and the app closes the door first', async () => {
    open();
    await time.pass(4 * MINUTE);
    // no timer runs in the background: it comes with the first breath after waking up, before the app knows how long it was away
    time.now += 20 * MINUTE;
    await time.pass(100);
    keepUntil(0);
    await time.pass(MINUTE);
    expect({ closed, questions }).toEqual({ closed: 0, questions: 0 });
  });

  it('asks a little later when the app was away for a moment only', async () => {
    open();
    await time.pass(5 * MINUTE - 10_000);
    time.now += 30_000;
    await time.pass(0);
    expect(questions).toBe(0);
    await time.pass(1_000);
    expect(questions).toBe(1);
  });

  it('does not close a door that was opened anew while the question was there', async () => {
    let say: (yes: boolean) => void = () => undefined;
    answer = () => new Promise((done) => (say = done));
    open();
    await time.pass(OPEN_MS);
    open(OPEN_MS + 1);
    say(false);
    await settled();
    expect(closed).toBe(0);
  });

  it('closes when the phone cannot ask', async () => {
    answer = () => Promise.reject(new Error('The sensor is broken'));
    open();
    await time.pass(OPEN_MS);
    expect(closed).toBe(1);
  });
});
