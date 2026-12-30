import { describe, expect, it } from 'vitest';
import { coveredBy, scrollNeeded } from '../../src/ui/keyboard-room.ts';

describe('what the keyboard hides', () => {
  const phone = { floor: 844, width: 390 };

  it('is the part from its upper edge to the end of what we draw, whatever the system says about its height', () => {
    // iOS counts the safe edge of 34 points
    expect(coveredBy({ screenY: 508, width: 390, height: 336 }, phone)).toBe(336);
    // Android leaves out the bar with the buttons of the system, here 48 points
    expect(coveredBy({ screenY: 508, width: 390, height: 288 }, phone)).toBe(336);
  });

  it('is nothing when an older Android has already made the window smaller', () => {
    expect(coveredBy({ screenY: 508, width: 390, height: 288 }, { floor: 508, width: 390 })).toBe(0);
  });

  it('is only the bar of a keyboard on a cable: the rest of the frame lies below the screen', () => {
    expect(coveredBy({ screenY: 775, width: 390, height: 336 }, phone)).toBe(69);
  });

  it('is nothing when it is closed, also with a frame full of zeros', () => {
    expect(coveredBy(null, phone)).toBe(0);
    expect(coveredBy({ screenY: 0, width: 0, height: 0 }, phone)).toBe(0);
    expect(coveredBy({ screenY: 844, width: 390, height: 336 }, phone)).toBe(0);
  });

  it('is nothing when a keyboard floats over a tablet, small or pulled up: people push it aside', () => {
    const tablet = { floor: 1180, width: 820 };
    expect(coveredBy({ screenY: 926, width: 320, height: 254 }, tablet)).toBe(0);
    expect(coveredBy({ screenY: 500, width: 820, height: 320 }, tablet)).toBe(0);
    expect(coveredBy({ screenY: 860, width: 820, height: 320 }, tablet)).toBe(320);
  });
});

describe('the way to a field', () => {
  const free = { top: 100, bottom: 500 };

  it('is nothing while the whole field can be seen', () => {
    expect(scrollNeeded({ top: 100, height: 400 }, free)).toBe(0);
    expect(scrollNeeded({ top: 250, height: 90 }, free)).toBe(0);
  });

  it('goes down until its note can be seen, too', () => {
    expect(scrollNeeded({ top: 470, height: 90 }, free)).toBe(60);
  });

  it('goes up to a field that lies above the edge', () => {
    expect(scrollNeeded({ top: 40, height: 90 }, free)).toBe(-60);
  });

  it('leaves some air around the field, and only as much as there is room for', () => {
    expect(scrollNeeded({ top: 120, height: 300 }, free, 24)).toBe(-4);
    expect(scrollNeeded({ top: 400, height: 90 }, free, 24)).toBe(14);
    // 380 points of field in a room of 400: 10 above and 10 below
    expect(scrollNeeded({ top: 300, height: 380 }, free, 24)).toBe(190);
    expect(scrollNeeded({ top: 110, height: 380 }, free, 24)).toBe(0);
  });

  it('shows the beginning of a field that is higher than the room', () => {
    expect(scrollNeeded({ top: 300, height: 700 }, free)).toBe(200);
    expect(scrollNeeded({ top: 100, height: 700 }, free)).toBe(0);
  });
});
