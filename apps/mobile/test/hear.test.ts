import type { ApprovalInfo, FamilyInfo, ServerMessage, SessionInfo } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { hearNotice } from '../src/state/hear.ts';
import type { Session } from '../src/state/session/store.ts';
import { createSession } from '../src/state/session/store.ts';
import { Phone } from './support/phone.ts';

type Topic = Extract<ServerMessage, { t: 'notify' }>['topic'];
const PARENT: SessionInfo = { token: 'token', secret: 'secret', playerId: 'player-1', role: 'adult', expiresAt: 0 };

describe('what the server calls on the open line', () => {
  let phone: Phone;
  let session: Session;
  let calls: string[];
  /** What the server knows at the moment. */
  let members: Array<{ nickname: string }>;
  let questions: Array<Pick<ApprovalInfo, 'id'>>;

  const call = (topic: Topic): Promise<void> =>
    hearNotice(
      { t: 'notify', topic },
      {
        sync: () => void calls.push('sync'),
        ask: () => void calls.push('ask'),
        refresh: session.store.getState().refresh,
        refreshApprovals: session.refreshApprovals,
        refreshLive: async () => void calls.push('live'),
      },
    );
  const family = (): string[] =>
    (session.store.getState().family as FamilyInfo | null)?.members.map((member) => member.nickname) ?? [];

  beforeEach(async () => {
    phone = new Phone();
    calls = [];
    members = [{ nickname: 'Fern' }];
    questions = [];
    const { routes } = phone.server;
    routes['GET /v1/me'] = () => ({ family: { members }, friendCode: null, pendingApprovals: questions.length });
    routes['GET /v1/approvals'] = () => questions;
    session = createSession({
      net: () => phone.server.net,
      local: () => phone.local,
      deviceId: async () => 'device-1',
      vault: {
        current: () => PARENT,
        load: async () => PARENT,
        save: async () => undefined,
        clear: async () => undefined,
      },
      attestation: { attest: async () => 'basic', work: async () => undefined },
      game: phone.game,
      locale: () => 'en',
    });
    await session.open();
    await call('family');
    expect(family()).toEqual(['Fern']);
  });

  it('a child that joined while the line was closed is there when it opens again', async () => {
    members.push({ nickname: 'Moss' });
    await call('state');
    expect(family()).toEqual(['Fern', 'Moss']);
    expect(calls, 'the player may have changed as well').toEqual(['sync']);
  });

  it('a question that was asked while the line was closed is there when it opens again, and an answered one is gone', async () => {
    questions = [{ id: 'approval-1' }];
    await call('state');
    expect(session.store.getState().approvals).toEqual([{ id: 'approval-1' }]);
    questions = [];
    await call('state');
    expect(session.store.getState().approvals).toEqual([]);
  });

  it('new rules from a grown-up reach every phone, also one with an app that is too old', async () => {
    await call('safety');
    expect(calls).toEqual(['ask']);
    expect(family()).toEqual(['Fern']);
  });

  it('looks only where something has changed', async () => {
    phone.server.requests.length = 0;
    await call('gift');
    await call('trade');
    await call('friend');
    expect(calls).toEqual(['sync', 'sync', 'sync']);
    await call('live');
    expect(calls).toHaveLength(4);
    expect(calls.at(-1)).toBe('live');
    expect(phone.server.requests).toEqual([]);
    await call('approval');
    expect(phone.server.requests.map(({ route }) => route)).toEqual(['GET /v1/approvals']);
  });

  it('other words on the line change nothing', async () => {
    phone.server.requests.length = 0;
    await hearNotice(
      { t: 'ready', playerId: 'player-1' },
      {
        sync: () => void calls.push('sync'),
        ask: () => void calls.push('ask'),
        refresh: async () => void calls.push('refresh'),
        refreshApprovals: async () => void calls.push('approvals'),
        refreshLive: async () => void calls.push('live'),
      },
    );
    expect(calls).toEqual([]);
  });
});
