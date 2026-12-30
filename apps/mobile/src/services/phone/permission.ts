import type { PermissionResponse } from 'expo';
import type { Permission } from '../../contracts/services.ts';

export const permissionOf = (p: PermissionResponse): Permission =>
  p.granted ? 'granted' : p.status === 'undetermined' ? 'unasked' : 'denied';

/**
 * For camera, steps and position: nobody is locked out as long as the phone would show its question again. Android does that after a first "no", and on
 * the day after a yes that was given "only this time". Whoever asks without a touch has to count the questions: a second "no" is for good.
 */
export const permissionOnTouch = (p: PermissionResponse): Permission =>
  p.granted ? 'granted' : p.canAskAgain ? 'unasked' : 'denied';
