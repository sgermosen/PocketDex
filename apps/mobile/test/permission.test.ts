import type { PermissionResponse } from 'expo';
import { describe, expect, it } from 'vitest';
import { permissionOf, permissionOnTouch } from '../src/services/phone/permission.ts';

/** What the phones say, in the words of Expo. */
const says = (status: 'granted' | 'denied' | 'undetermined', canAskAgain: boolean): PermissionResponse => ({
  status: status as PermissionResponse['status'],
  granted: status === 'granted',
  canAskAgain,
  expires: 'never',
});
const NOBODY_ASKED = says('undetermined', true);
const YES = says('granted', true);
/** Android after a first "no", and on the day after "only this time". */
const NOT_NOW = says('denied', true);
/** Android after the second "no", an iPhone after the first one. */
const NEVER = says('denied', false);

describe('the permissions of the phone', () => {
  it('camera, steps and position are locked only when the phone would not ask any more', () => {
    expect([NOBODY_ASKED, YES, NOT_NOW, NEVER].map(permissionOnTouch)).toEqual([
      'unasked',
      'granted',
      'unasked',
      'denied',
    ]);
  });

  it('the reminders take every "no" as an answer, and do not ask again', () => {
    expect([NOBODY_ASKED, YES, NOT_NOW, NEVER].map(permissionOf)).toEqual(['unasked', 'granted', 'denied', 'denied']);
  });
});
