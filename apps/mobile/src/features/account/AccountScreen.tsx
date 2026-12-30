import { useEffect, useState } from 'react';
import type { Screens } from '../../contracts/nav.ts';
import { useSession } from '../../state/index.ts';
import type { Step, Trail } from './account.ts';
import { backward, onward, page } from './account.ts';
import { Again, Child, Choose } from './Doors.tsx';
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
  const go = (step: Step): void => setTrail(onward(who, trail, step));
  const before = backward(who, trail);
  const back = before && (() => setTrail(before));
  useEffect(() => {
    if (problem === 'importRefused') tellRefused();
  }, [problem]);

  switch (page(who, trail.at(-1))) {
    case 'choose':
      return <Choose onStep={go} />;
    case 'register':
      return <Register back={back} code={params?.code} />;
    case 'login':
      return <Login back={back} again={problem === 'expired'} onRegister={() => go('register')} />;
    case 'letter':
      return <Letter back={back} onManage={() => go('manage')} />;
    case 'manage':
      return <Manage back={back} onLetter={() => go('letter')} />;
    case 'child':
      return <Child />;
    case 'again':
      return <Again onLogin={() => go('login')} />;
  }
}
