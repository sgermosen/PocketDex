import { useEffect, useRef, useState } from 'react';
import type { Screens } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';
import { askForNewPassword } from '../../state/forgotten.ts';
import { useSession } from '../../state/index.ts';
import type { Inside, Step, Trail } from './account.ts';
import { backward, onScreen, onward, page, whose } from './account.ts';
import { Again, Arriving, Child, Choose } from './Doors.tsx';
import { Letter } from './Letter.tsx';
import { Login } from './Login.tsx';
import { tellRefused } from './leaving.ts';
import { Manage } from './Manage.tsx';
import { Register } from './Register.tsx';

/**
 * The family account. Which page is right follows from who holds the phone (account.ts); a step on top of it is what somebody has just asked for,
 * and "back" takes that step away again.
 */
export function AccountScreen({ params }: { params: Screens['account'] }) {
  const who = useSession();
  const { problem } = who;
  const [trail, setTrail] = useState<Trail>([params?.step]);
  /** Not in Manage: that is not on the screen while somebody signs in again. */
  const [opened, setInside] = useState<Inside>(() => {
    const leaves = params?.forgotten?.leave;
    return leaves ? { page: 'leave', who: leaves } : null;
  });
  /** Somebody has asked here for a letter with a new password. */
  const [asked, setAsked] = useState(params?.forgotten !== undefined);
  const inside = whose(opened, who) ? opened : null;
  const shown = onScreen(who, trail, { inside, asked });
  const go = (step: Step): void => setTrail(onward(who, shown, step));
  const before = backward(who, shown);
  const back = before && (() => setTrail(before));
  const latest = useRef(inside);
  latest.current = inside;
  useEffect(() => {
    if (problem === 'importRefused') tellRefused();
  }, [problem]);
  // otherwise the way out would open again by itself as soon as somebody keeps the account after all
  useEffect(() => {
    if (opened && !inside) setInside(null);
  }, [opened, inside]);

  async function forgotten(email: string): Promise<void> {
    await askForNewPassword(email, () => {
      // whoever has left that page meanwhile is not led to it again
      const last = latest.current;
      nav.push('account', { step: 'login', forgotten: last?.page === 'leave' ? { leave: last.who } : {} });
    });
    setAsked(true);
  }

  switch (page(who, shown.at(-1))) {
    case 'choose':
      return <Choose onStep={go} />;
    case 'register':
      return <Register back={back} code={params?.code} />;
    case 'login':
      return (
        <Login
          back={back}
          again={problem === 'expired'}
          address={asked ? who.email : null}
          onRegister={() => go('register')}
        />
      );
    case 'arriving':
      return <Arriving />;
    case 'letter':
      return <Letter back={back} onManage={() => go('manage')} />;
    case 'manage':
      return (
        <Manage back={back} onLetter={() => go('letter')} inside={inside} setInside={setInside} forgotten={forgotten} />
      );
    case 'child':
      return <Child />;
    case 'again':
      return <Again onLogin={() => go('login')} />;
  }
}
