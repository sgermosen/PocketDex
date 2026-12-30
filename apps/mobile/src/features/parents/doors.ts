/** Which ways lead on from the room of the grown-ups, and what has to be decided there. Pure. */
import type { Nav, ScreenId } from '../../contracts/nav.ts';
import type { SessionStore } from '../../contracts/state.ts';
import type { IconName } from '../../ui/icons/names.ts';

type DoorId =
  | 'questions'
  | 'report'
  | 'reportToday'
  | 'rules'
  | 'rulesToRead'
  | 'globe'
  | 'phones'
  | 'store'
  | 'account'
  | 'accountOfChild'
  | 'make'
  | 'enter'
  | 'join'
  | 'privacy';
export interface Door {
  /** Its words: parents.door.<id>. */
  id: DoorId;
  /** Is this screen not built yet, the door is not drawn. */
  screen: ScreenId;
  icon: IconName;
  open(nav: Pick<Nav, 'push'>): void;
}

const DOORS: Record<DoorId, Omit<Door, 'id'>> = {
  questions: { screen: 'approvals', icon: 'approvals', open: (nav) => nav.push('approvals') },
  report: { screen: 'report', icon: 'report', open: (nav) => nav.push('report') },
  reportToday: { screen: 'report', icon: 'report', open: (nav) => nav.push('report') },
  rules: { screen: 'safety', icon: 'safety', open: (nav) => nav.push('safety') },
  rulesToRead: { screen: 'safety', icon: 'safety', open: (nav) => nav.push('safety') },
  globe: { screen: 'placeGlobe', icon: 'place-globe', open: (nav) => nav.push('placeGlobe') },
  phones: { screen: 'pairPhone', icon: 'phone-pair', open: (nav) => nav.push('pairPhone') },
  store: { screen: 'familyStore', icon: 'purse', open: (nav) => nav.push('familyStore') },
  account: { screen: 'account', icon: 'account', open: (nav) => nav.push('account') },
  accountOfChild: { screen: 'account', icon: 'account', open: (nav) => nav.push('account') },
  make: { screen: 'account', icon: 'account', open: (nav) => nav.push('account', { step: 'register' }) },
  // the family with a new phone, and the testers of the stores: both have an account and are guests here
  enter: { screen: 'account', icon: 'lantern', open: (nav) => nav.push('account', { step: 'login' }) },
  join: { screen: 'joinFamily', icon: 'phone-pair', open: (nav) => nav.push('joinFamily') },
  privacy: { screen: 'legal', icon: 'sign-lock', open: (nav) => nav.push('legal', { text: 'privacy-notice' }) },
};

export type Who = Pick<SessionStore, 'status' | 'role'>;
export type Holder = 'guest' | 'grownUp' | 'child';
export const holderOf = ({ status, role }: Who): Holder =>
  status === 'guest' ? 'guest' : role === 'kid' ? 'child' : 'grownUp';

/** What is asked for most often comes first. */
const ORDER: Record<Holder, readonly DoorId[]> = {
  guest: ['reportToday', 'rules', 'globe', 'make', 'enter', 'join', 'privacy'],
  grownUp: ['questions', 'report', 'rules', 'globe', 'phones', 'store', 'account', 'privacy'],
  child: ['rulesToRead', 'globe', 'accountOfChild', 'privacy'],
};
export const doors = (who: Who): Door[] => ORDER[holderOf(who)].map((id) => ({ id, ...DOORS[id] }));

export type News = 'expired' | 'suspended' | 'ending' | 'questions' | 'letter';
export type Facts = Who &
  Pick<SessionStore, 'problem' | 'emailVerified' | 'family' | 'deleteAfter'> & { approvals: readonly unknown[] };

/** What a grown-up has to know or to decide, the most important first. Mostly there is nothing, and then nothing is drawn. */
export function newsOf({ status, role, problem, emailVerified, family, deleteAfter, approvals }: Facts): News[] {
  if (status === 'guest') return [];
  // nothing else can be done before this one
  if (problem === 'expired') return ['expired'];
  const grownUp = role === 'adult';
  return [
    ...(problem === 'suspended' ? (['suspended'] as const) : []),
    ...(grownUp && deleteAfter !== null ? (['ending'] as const) : []),
    ...(grownUp && approvals.length > 0 ? (['questions'] as const) : []),
    // nobody has said yet who has just signed in: then nobody knows of a letter either
    ...(grownUp && family && !emailVerified ? (['letter'] as const) : []),
  ];
}

/** The reason why the server gives no numbers to this phone, when it is a better one than "no connection". */
export const reasonOf = (news: readonly News[]): News | null =>
  news.find((one) => one === 'expired' || one === 'suspended') ?? null;
