import type { PlayerState } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Screens } from '../../../contracts/nav.ts';
import type { PartyStore } from '../../../contracts/state.ts';
import { nav, useAwake, useLeaveGuard } from '../../../nav/index.ts';
import { useGame, useParty, useSession } from '../../../state/index.ts';
import {
  ask,
  FirstMoments,
  Loading,
  Page,
  problemText,
  realmColours,
  ThemeProvider,
  useText,
} from '../../../ui/index.ts';
import { useEmotes } from './Bubble.tsx';
import { SignPad } from './CodePictures.tsx';
import { Door, Guest } from './Door.tsx';
import { End } from './End.tsx';
import type { Smiles } from './Play.tsx';
import { Play } from './Play.tsx';
import { seated } from './people.ts';
import { refusalText } from './refusal.ts';
import type { CheerOffOf } from './room.ts';
import { findStage, openAlone, phaseOf } from './room.ts';
import { TablePage } from './TablePage.tsx';
import { useLine } from './use-line.ts';
import type { Truth } from './use-match.ts';

/** So long somebody waits at the door. Then the answer has got lost in a tunnel, and nobody may stand there for ever. */
const KNOCKS_MS = 6_000;

/** One Cheer-Off as this phone shows it. It stays until somebody has read the last card, whatever the server has opened since. */
interface Round {
  id: number;
  stage: CheerOffOf;
  start: Truth;
  /** This player before it: what is new afterwards came from here. */
  before: PlayerState;
  over: null | { won: boolean | null; smiles: Smiles | null };
}

/** One table for up to four phones: who sits there, for whom they cheer, and the Cheer-Off itself. The rules run on the server. */
export function CoopScreen({ params }: { params: Screens['coop'] }) {
  const t = useText();
  const content = useGame((g) => g.content);
  const status = useSession((s) => s.status);
  const account = useSession((s) => s.problem);
  const playerId = useSession((s) => s.playerId);
  const code = useParty((p) => p.code);
  const members = useParty((p) => p.members);
  const problem = useParty((p) => p.problem);
  const told = useParty((p) => p.coop);
  const guest = status === 'guest' || account === 'expired' || account === 'suspended';
  const { line, fresh, known } = useLine(!guest);

  // with a new line the server says everything once more. Until then the picture of a moment ago is the right one
  const kept = useRef<PartyStore['coop']>(null);
  if (!fresh || told) kept.current = told;
  const coop = kept.current;

  const [round, setRound] = useState<Round | null>(null);
  /** The last word has been heard, and this phone still shows how it came to it: the next Cheer-Off of the host waits for that. */
  const ended = useRef(false);
  if (coop?.match) ended.current = coop.match.status !== 'running';
  if (coop?.match && !round) {
    const stage = findStage(coop.stage, content);
    if (stage)
      setRound({
        id: 1,
        stage,
        start: { match: coop.match, lane: coop.lane },
        before: useGame.getState().player,
        over: null,
      });
  }
  // it has ended while this phone was in a tunnel, or somebody has got up from the table on another phone of the same player
  if (round && !round.over && !coop?.match && !ended.current && !fresh && line === 'open')
    setRound(code ? { ...round, over: { won: null, smiles: null } } : null);

  const phase = phaseOf(
    { status, problem: account },
    { code, coop },
    !round ? 'nothing' : round.over ? 'over' : 'runs',
  );
  const people = useMemo(() => seated(members, playerId), [members, playerId]);
  const emotes = useEmotes((id) => t.nickname(members.find((one) => one.playerId === id)?.nickname ?? ''));
  /** null = the friends who walk along anyway. With a new account all of them have other uids. */
  const [chosen, setChosen] = useState<string[] | null>(null);
  const walking = useGame((g) => g.player.team);
  const team = chosen ?? walking;
  /** A page inside of this one: the pad with the pictures, or the chairs of the own friends. "Back" closes it first. */
  const [inside, setInside] = useState<'pad' | 'team' | null>(null);
  const [asked, setAsked] = useState<{ what: 'create' | 'join'; times: number; lost?: true } | null>(null);
  const [asking, setAsking] = useState(false);
  useAwake(code !== null);

  // the door has opened: whatever was asked in front of it is answered
  useEffect(() => {
    if (code) setAsked(null);
    setInside(null);
  }, [code]);
  const waits = asked !== null && !asked.lost && !code && !problem;
  const times = asked?.times ?? 0;
  useEffect(() => {
    if (!waits || line !== 'open') return;
    const timer = setTimeout(() => setAsked((now) => now && { ...now, lost: true }), KNOCKS_MS);
    return () => clearTimeout(timer);
  }, [waits, line]);

  const closeInside = (): boolean => {
    setInside(null);
    return false;
  };
  const opened = (phase === 'door' && inside === 'pad') || (phase === 'table' && inside === 'team');
  useLeaveGuard(
    opened || (code && phase !== 'guest')
      ? async () => {
          if (opened) return closeInside();
          const { code: sits, members } = useParty.getState();
          // the last button has said it already
          if (!sits) return true;
          if (phase === 'end') return leave();
          setAsking(true);
          const yes = await ask({
            title: t('together.leave.ask'),
            text: t(members.length > 1 ? 'together.leave.text' : 'together.leave.alone'),
            icon: 'table',
            yes: { label: t('together.leave.yes'), icon: 'sign-leave' },
            no: { label: t('together.leave.no'), icon: 'heart' },
          });
          setAsking(false);
          return yes && leave();
        }
      : null,
  );

  const wished = params?.stage;
  const alone = useMemo(() => {
    const { player } = useGame.getState();
    for (const realm of content.realms)
      for (const def of realm.stages) if (def.match && openAlone(player, { realm, def }, content)) return def.id;
    return null;
  }, [content]);
  const onAlone = alone && nav.has('match') ? () => nav.push('match', { stage: alone }) : null;

  const theme = useMemo(() => {
    const place = round?.stage ?? (coop ? findStage(coop.stage, content) : null);
    return place ? realmColours(place.realm.theme) : undefined;
  }, [round, coop, content]);

  /** Every page of this screen comes up where another one was. The second touch of a quick finger was meant for that one. */
  const whole = (page: React.ReactNode) => (
    <View style={styles.whole} pointerEvents="box-none">
      {page}
      <FirstMoments key={`${phase} ${inside}`} />
    </View>
  );

  if (phase === 'guest') {
    const login = account === 'expired' || account === 'suspended';
    return (
      <Guest
        text={login ? problemText(t, account === 'suspended' ? 'suspended' : 'session') : t('together.guest.text')}
        go={t(login ? 'together.guest.login' : 'together.guest.go')}
        onGo={() => nav.push('account', { step: login ? 'login' : 'register' })}
        onAlone={onAlone}
        onBack={nav.back}
      />
    );
  }
  if (phase === 'door') {
    // for a moment nobody knows whether there is a table already: a child who comes back must not see a door
    if (!known && line === 'open')
      return (
        <Page onBack={nav.back} title={t('together.title')}>
          <Loading />
        </Page>
      );
    const refused = asked?.lost ? t('common.network.problem') : asked && problem ? refusalText(t, problem) : null;
    const needs = line === 'open' ? null : t('together.line.needs');
    if (inside === 'pad')
      return whole(
        <SignPad
          knocks={waits && line === 'open'}
          refused={refused ? { text: refused, times } : null}
          line={needs}
          onCode={(signs) => {
            setAsked({ what: 'join', times: times + 1 });
            useParty.getState().join(signs);
          }}
          onBack={nav.back}
        />,
      );
    return whole(
      <Door
        says={needs ?? (asked?.what === 'create' ? refused : null)}
        shut={line !== 'open'}
        busy={waits}
        onCreate={() => {
          setAsked({ what: 'create', times: times + 1 });
          useParty.getState().create();
        }}
        onJoin={() => {
          setAsked(null);
          setInside('pad');
        }}
        onAlone={onAlone}
        onBack={nav.back}
      />,
    );
  }
  const body =
    phase === 'end' && round?.over ? (
      <End
        stage={round.stage}
        won={round.over.won}
        smiles={round.over.smiles}
        before={round.before}
        people={people}
        team={round.start.match.lanes[round.start.lane]?.team.map(({ key }) => key) ?? team}
        content={content}
        onDone={() => {
          leave();
          nav.back();
        }}
        onAgain={() => {
          forget();
          kept.current = null;
          setRound(null);
        }}
      />
    ) : phase === 'play' && round ? (
      <Play
        key={round.id}
        start={round.start}
        stage={round.stage}
        content={content}
        others={people.filter((one) => one.playerId !== playerId)}
        me={playerId}
        emotes={emotes}
        line={line}
        asking={asking}
        onOver={(won, smiles) => setRound({ ...round, over: { won, smiles } })}
      />
    ) : (
      <TablePage
        people={people}
        me={playerId}
        code={code ?? ''}
        room={coop}
        wished={wished}
        team={team}
        emotes={emotes}
        line={
          line === 'looking'
            ? { text: t('together.line.looking'), icon: 'wick' }
            : line === 'away'
              ? { text: t('together.line.away'), icon: 'postman' }
              : null
        }
        choosing={inside === 'team'}
        content={content}
        onTeam={setChosen}
        onChoosing={(on) => setInside(on ? 'team' : null)}
        onBack={nav.back}
      />
    );
  return <ThemeProvider realm={theme}>{whole(body)}</ThemeProvider>;
}

/** Forgets the Cheer-Off that has been read to the end. A new one that the host has opened in the meantime stays. */
function forget(): void {
  const { coop, closeCoop } = useParty.getState();
  if (coop?.match) closeCoop();
}
function leave(): true {
  const { closeCoop, leave } = useParty.getState();
  closeCoop();
  leave();
  return true;
}

const styles = StyleSheet.create({ whole: { flex: 1 } });
