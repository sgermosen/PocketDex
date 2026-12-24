/** The content check speaks in ids. People read names: which festival, which quest, which part of it. */
import type { ContentProblem } from '@game/content';
import type { EventDef } from '@game/core';
import { title } from '../lib/names.ts';
import { orderedQuests } from './festival.ts';

export interface NamedProblem {
  /** Set when the problem belongs to a festival. */
  festival?: EventDef;
  /** Within the festival, or as the check has called it. */
  where: string;
  message: string;
}

/** The rest of `where` after 'festival <id>' or 'quest <id>', or undefined if it is about something else. */
function restAfter(where: string, start: string): string | undefined {
  if (where === start) return '';
  return where.startsWith(`${start} `) ? where.slice(start.length + 1) : undefined;
}

export function nameProblem(problem: ContentProblem, festivals: readonly EventDef[]): NamedProblem {
  const { where, message } = problem;
  for (const festival of festivals) {
    const part = restAfter(where, `festival ${festival.id}`);
    if (part !== undefined) return { festival, where: part ? title(part) : 'The festival', message };
    for (const [i, quest] of orderedQuests(festival).entries()) {
      const questPart = restAfter(where, `quest ${quest.id}`);
      if (questPart !== undefined)
        return { festival, where: `Quest ${i + 1}${questPart && `, ${questPart}`}`, message };
    }
  }
  return { where: title(where), message };
}
