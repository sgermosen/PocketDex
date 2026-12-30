/** Where a number would be about somebody whom we know. */
import { plural } from '../../lib/format.ts';
import { t } from './texts.ts';

/** Stands in the place of the number. */
export const TooFew = ({ say = t.tooFew }: { say?: string }) => <p className="too-few">{say}</p>;

/** Stands with a number in which such days are missing. */
export const without = (days: number, say: (days: string) => string = t.leftOut): string =>
  days > 0 ? say(plural(days, 'day')) : '';
