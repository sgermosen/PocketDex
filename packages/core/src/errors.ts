import type { GameErrorCode } from './commands.ts';

/** A rule said no. execute() turns it into a failed Result; the state stays as it was. */
export class GameError extends Error {
  readonly code: GameErrorCode;

  constructor(code: GameErrorCode, message: string) {
    super(message);
    this.name = 'GameError';
    this.code = code;
  }
}

export function fail(code: GameErrorCode, message: string): never {
  throw new GameError(code, message);
}

/** Asserts a rule and narrows the type. */
export function need<T>(value: T | null | undefined | false, code: GameErrorCode, message: string): asserts value is T {
  if (value === null || value === undefined || value === false) throw new GameError(code, message);
}
