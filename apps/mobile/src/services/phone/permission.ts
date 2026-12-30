import type { PermissionResponse } from 'expo';
import type { Permission } from '../../contracts/services.ts';

export const permissionOf = (p: PermissionResponse): Permission =>
  p.granted ? 'granted' : p.status === 'undetermined' ? 'unasked' : 'denied';

/**
 * For what only a finger asks for, such as the camera: nobody is locked out as long as the phone would show its question again. Android does that after
 * a first "no", and on the day after a yes that was given "only this time". Not for the steps: they begin by themselves, and would ask after every "no".
 */
export const permissionOnTouch = (p: PermissionResponse): Permission =>
  p.granted ? 'granted' : p.canAskAgain ? 'unasked' : 'denied';
