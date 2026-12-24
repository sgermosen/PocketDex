/** Forms that several routes share. */
import { PASSWORD_LENGTH } from '@game/core';
import { z } from 'zod';

/** Random number that the app draws at installation. */
export const deviceId = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/, 'must have 16 to 64 letters and digits');
export const email = z.email().max(254);
export const newPassword = z.string().min(PASSWORD_LENGTH.min).max(PASSWORD_LENGTH.max);
/** An old password may be from a time with other rules, and a wrong one gets the same answer as any other wrong one. */
export const givenPassword = z.string().min(1).max(PASSWORD_LENGTH.max);
export const token = z.string().regex(/^[A-Za-z0-9_-]{20,100}$/, 'is not a token');
/** What somebody typed: letters, digits, spaces and dashes. */
export const typedCode = z.string().min(4).max(20);
export const locale = z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/, 'must look like en or es-MX');
export const work = z.strictObject({ challenge: z.string().max(100), answer: z.string().max(100) }).optional();
export const platform = z.enum(['ios', 'android', 'web']);
/** Real money, bills and permissions go to one player of the family. */
export const uuid = z.uuid();
