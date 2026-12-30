import type { Question } from '../../ui/index.ts';
import { ask } from '../../ui/index.ts';

let open = false;

/** ask(), but a second touch before the first question is there does not ask again: it would come back right after the answer. */
export async function askOnce(question: Question): Promise<boolean> {
  if (open) return false;
  open = true;
  try {
    return await ask(question);
  } finally {
    open = false;
  }
}
