/** Whom the room shows, and their days. Both pages read the same list, so the second one has its numbers at once. */
import type { FamilyReport, MemberInfo, ReportDay } from '@game/core';
import { dayKey } from '@game/core';
import { useMemo } from 'react';
import { createStore, useStore } from 'zustand';
import { services } from '../../services/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import { createLoaded } from '../../state/loaded.ts';
import { useLoaded } from '../../state/use-loaded.ts';
import type { Holder } from './doors.ts';
import { holderOf } from './doors.ts';
import { daysOf, ownDay, SPAN } from './report.ts';

const report = createLoaded<FamilyReport | null>(null, () =>
  // the server tells these numbers to grown-ups only: the phone of a child does not ask
  useSession.getState().role === 'adult'
    ? services.net.call('GET /v1/family/report', { query: { days: String(SPAN.month) } })
    : Promise.resolve(null),
);

export type Person = Pick<MemberInfo, 'playerId' | 'nickname' | 'avatar' | 'role'>;
export interface Family {
  holder: Holder;
  /** Children first, then the grown-ups. A guest and the phone of a child know only themselves. */
  people: readonly Person[];
  report: FamilyReport | null;
  state: 'loading' | 'ready' | 'problem';
  again(): void;
  /** Today here, for the words "today" and "yesterday" and for the question of tonight. Numbers never use it as long as there is a report. */
  now: string;
  /** Oldest first. null = the numbers are not there yet. */
  daysOf(playerId: string): readonly ReportDay[] | null;
}

export function useFamily(): Family {
  const status = useSession((s) => s.status);
  const role = useSession((s) => s.role);
  const members = useSession((s) => s.family?.members);
  const { id, profile, day } = useGame((g) => g.player);
  const { value, state, again } = useLoaded(report, 'family');
  const holder = holderOf({ status, role });

  const people = useMemo((): readonly Person[] => {
    const self: Person = { playerId: id, ...profile, role: role ?? 'adult' };
    if (holder !== 'grownUp' || !members?.length) return [self];
    return [...members].sort((a, b) => Number(a.role === 'adult') - Number(b.role === 'adult'));
  }, [holder, members, id, profile, role]);

  const now = value?.members[0]?.days.at(-1)?.dayKey ?? dayKey({ now: services.clock.now(), tz: services.clock.tz() });
  return {
    holder,
    people,
    report: value,
    state,
    again,
    now,
    daysOf: (playerId) => (holder === 'grownUp' ? daysOf(value, playerId) : [ownDay(day, now)]),
  };
}

/** Whose card was touched. `report` has no parameters. null = whoever comes first. */
const chosen = createStore<{ playerId: string | null }>(() => ({ playerId: null }));
export const choose = (playerId: string | null): void => chosen.setState({ playerId });
export function useChosen(people: readonly Person[]): Person {
  const playerId = useStore(chosen, (one) => one.playerId);
  return people.find((one) => one.playerId === playerId) ?? people[0]!;
}
