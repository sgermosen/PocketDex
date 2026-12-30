import { MINUTE } from '@game/core';
import { describe, expect, it, vi } from 'vitest';
import type { SessionStore } from '../src/contracts/state.ts';
import type { WayBackDeps } from '../src/state/way-back.ts';
import { createWayBack } from '../src/state/way-back.ts';

type Session = Pick<SessionStore, 'emailVerified' | 'role' | 'problem'>;
const PATIENCE_MS = 30 * MINUTE;
const goOn = (): void => undefined;

function setUp(done: WayBackDeps['done']) {
  const listeners = new Set<(session: Session) => void>();
  const phone = { now: 1_000_000, inside: false };
  const lead = vi.fn();
  const wayBack = createWayBack({
    follow(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    done,
    now: () => phone.now,
    patienceMs: PATIENCE_MS,
    inside: () => phone.inside,
    lead,
  });
  /** What the session store says, to everybody who listens in this moment. */
  const hear = (session: Partial<Session>): void => {
    for (const listener of [...listeners]) listener({ emailVerified: false, role: 'adult', problem: null, ...session });
  };
  return { listeners, phone, lead, wayBack, hear };
}

describe('the way back from the letter that confirms an address', () => {
  const start = () => setUp(({ emailVerified }) => emailVerified);

  it('leads whoever stands outside of the rooms by now, and only once', () => {
    const { listeners, lead, wayBack, hear } = start();
    wayBack.wait(goOn);
    // the page is seen again and again while somebody looks for the letter
    wayBack.wait(goOn);
    hear({ emailVerified: false });
    expect(lead).not.toHaveBeenCalled();
    hear({ emailVerified: true });
    hear({ emailVerified: true });
    expect(lead).toHaveBeenCalledTimes(1);
    expect(listeners.size).toBe(0);
  });

  it('does not ask a child that has taken a chair on this phone: the server calls everybody without an address confirmed', () => {
    const { lead, wayBack, hear } = start();
    wayBack.wait(goOn);
    hear({ emailVerified: true, role: 'kid' });
    hear({ emailVerified: true, role: null });
    expect(lead).not.toHaveBeenCalled();
  });

  it('is silent where the next page comes by itself', () => {
    const { phone, lead, wayBack, hear } = start();
    phone.inside = true;
    wayBack.wait(goOn);
    hear({ emailVerified: true });
    expect(lead).not.toHaveBeenCalled();
  });

  it('asks nobody on another evening, and counts from the last time that somebody saw the page', () => {
    const { phone, lead, wayBack, hear } = start();
    wayBack.wait(goOn);
    phone.now += PATIENCE_MS + MINUTE;
    hear({ emailVerified: true });
    expect(lead).not.toHaveBeenCalled();

    wayBack.wait(goOn);
    phone.now += PATIENCE_MS - 10 * MINUTE;
    wayBack.wait(goOn);
    phone.now += PATIENCE_MS - 10 * MINUTE;
    hear({ emailVerified: true });
    expect(lead).toHaveBeenCalledTimes(1);
  });
});

describe('the way back from the letter with a new password', () => {
  const start = () => setUp(({ problem }) => problem === 'expired');

  it('begins when the new password has signed out this phone, not before', () => {
    const { lead, wayBack, hear } = start();
    wayBack.wait(goOn);
    // somebody looks into the game while the letter is on its way, and the account is paused in between
    hear({ emailVerified: true });
    hear({ problem: 'suspended' });
    expect(lead).not.toHaveBeenCalled();
    hear({ problem: 'expired' });
    expect(lead).toHaveBeenCalledTimes(1);
  });

  it('leads to the page that has asked last', () => {
    const { lead, wayBack, hear } = start();
    const [invitation, wayOut] = [vi.fn(), vi.fn()];
    wayBack.wait(invitation);
    wayBack.wait(wayOut);
    hear({ problem: 'expired' });
    expect(lead).toHaveBeenCalledExactlyOnceWith(wayOut);
  });

  it('says nothing about a session that ends without any letter', () => {
    const { lead, wayBack, hear } = start();
    hear({ problem: 'expired' });
    wayBack.wait(goOn);
    hear({ problem: 'expired' });
    expect(lead).toHaveBeenCalledTimes(1);
    // signed in again, and signed out by the other grown-up a little later
    hear({ problem: null });
    hear({ problem: 'expired' });
    expect(lead).toHaveBeenCalledTimes(1);
  });
});
