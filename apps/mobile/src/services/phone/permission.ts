import type { PermissionResponse } from 'expo';
import type { Permission } from '../../contracts/services.ts';

export const permissionOf = (p: PermissionResponse): Permission =>
  p.granted ? 'granted' : p.status === 'undetermined' ? 'unasked' : 'denied';
