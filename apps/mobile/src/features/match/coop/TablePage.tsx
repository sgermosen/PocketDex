import type { GameContent, PartyMember, StageId } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { services } from '../../../services/index.ts';
import { useGame, useParty, useWorld } from '../../../state/index.ts';
import type { IconName } from '../../../ui/index.ts';
import {
  Button,
  Card,
  FirstMoments,
  Icon,
  IconButton,
  Page,
  Portrait,
  SPACE,
  Speaker,
  Swiper,
  toast,
  useText,
  Words,
} from '../../../ui/index.ts';
import { LOW } from '../measures.ts';
import { useAloud } from '../use-ease.ts';
import type { Sent } from './Bubble.tsx';
import { spokenSigns } from './CodePictures.tsx';
import { EmoteButton, EmoteTray, useSending, useTray } from './EmoteTray.tsx';
import { ChooseTeam, MyTeam, useFitting } from './MyTeam.tsx';
import { refusalText } from './refusal.ts';
import type { CheerOffOf } from './room.ts';
import { cheerOffsFor, findStage } from './room.ts';
import { Table } from './Table.tsx';

export interface TablePageProps {
  /** Me first. */
  people: readonly PartyMember[];
  me: string | null;
  code: string;
  /** What the host has chosen. null = nothing yet. */
  room: { stage: StageId; ready: readonly string[] } | null;
  wished: StageId | undefined;
  /** Uids of the own friends who come along. */
  team: readonly string[];
  emotes: Readonly<Record<string, Sent>>;
  /** There is no line at the moment: what is on the table stays there. */
  line: { text: string; icon: IconName } | null;
  choosing: boolean;
  content: GameContent;
  onTeam(uids: string[]): void;
  onChoosing(on: boolean): void;
  onBack(): void;
}

/** So long a button turns its wheel. Then the answer has got lost, and somebody may touch it once more. */
const ANSWER_MS = 4_000;
/** No guests after this time: what the host has laid never arrived. */
const LAID_MS = 3_000;

/** Everybody sits down, the host chooses for whom they cheer, and everybody brings three friends. Nobody is counted down. */
export function TablePage(props: TablePageProps) {
  const { people, me, code, room, wished, team, emotes, line, choosing, content, onTeam, onChoosing, onBack } = props;
  const t = useText();
  const host = people.find((one) => one.host);
  const hosting = host?.playerId === me;
  const hostName = t.nickname(host?.nickname ?? '');
  // whoever has become the host because the first one went home may have no Cheer-Off to lay
  const lays = useMemo(
    () => !hosting || cheerOffsFor(useGame.getState().player, content).length > 0,
    [hosting, content],
  );
  const here = room && lays ? findStage(room.stage, content) : null;
  const guests = useMemo(
    () => here?.match.foes.flatMap(({ speciesId }) => content.speciesById.get(speciesId) ?? []) ?? [],
    [here, content],
  );
  const friends = useFitting(here?.match ?? null, content);
  const mine = team.flatMap((uid) => friends.find((one) => one.uid === uid) ?? []);
  const uids = mine.map(({ uid }) => uid);
  const ready = room?.ready ?? [];
  const iAmReady = me !== null && ready.includes(me);
  const walks = useWorld((w) => !w.calm);
  const { rests, send } = useSending();
  const { open: pictures, toggle, close } = useTray();

  // a refusal while everybody sits is a small matter: it is said once and gone
  useEffect(
    () =>
      services.realtime.listen((message) => {
        if (message.t !== 'error') return;
        setAsks(null);
        toast({ text: refusalText(t, message.code), key: 'refused' });
      }),
    [t],
  );

  /** What was said to the server a moment ago. Whatever it answers is the end of it. */
  const [asks, setAsks] = useState<'ready' | 'start' | null>(null);
  const [heard, setHeard] = useState(room);
  if (heard !== room) {
    setHeard(room);
    setAsks(null);
  }
  useEffect(() => {
    if (!asks) return;
    const timer = setTimeout(() => setAsks(null), ANSWER_MS);
    return () => clearTimeout(timer);
  }, [asks]);
  const now = useRef({ stage: room?.stage, uids, choosing });
  now.current = { stage: room?.stage, uids, choosing };
  const sayReady = async (): Promise<void> => {
    setAsks('ready');
    // the server must know the friends of a minute ago
    await useGame.getState().syncNow();
    // meanwhile somebody may have opened the chairs, or other guests have come: that was a yes to something else
    if (now.current.choosing || now.current.stage !== room?.stage) return setAsks(null);
    useParty.getState().ready(now.current.uids);
  };
  const change = (next: string[]): void => {
    if (iAmReady) useParty.getState().ready([]);
    onTeam(next);
  };

  if (choosing && here)
    return (
      <ChooseTeam
        match={here.match}
        guests={guests}
        friends={friends}
        chosen={uids}
        content={content}
        onChoose={change}
        onDone={() => onChoosing(false)}
      />
    );

  const alone = people.length < 2;
  const everybody = !alone && people.every(({ playerId }) => ready.includes(playerId));
  const words = line
    ? null
    : !iAmReady
      ? null
      : alone
        ? t('together.table.show')
        : hosting
          ? t('together.table.soon')
          : t('together.table.says', { name: hostName });
  const footer = walks ? (
    <Note icon="stand-still" text={t('match.play.still')} testID="match-still" />
  ) : line ? (
    <Note {...line} testID="coop-line" />
  ) : !here ? null : iAmReady ? (
    hosting && everybody ? (
      <Button
        label={t('together.table.start')}
        icon="stage-together"
        size="big"
        wide
        busy={asks === 'start'}
        onPress={() => {
          setAsks('start');
          useParty.getState().begin();
        }}
        testID="coop-start"
      />
    ) : (
      <Note icon="sign-check" text={words ?? ''} testID="coop-ready-words">
        <IconButton
          icon="sign-undo"
          label={t('together.table.readyOff')}
          onPress={() => useParty.getState().ready([])}
          testID="coop-unready"
        />
      </Note>
    )
  ) : (
    <Button
      label={t('together.table.readyGo')}
      icon="sign-check"
      size="big"
      wide
      disabled={!uids.length}
      busy={asks === 'ready'}
      feeling="on"
      onPress={() => void sayReady()}
      testID="coop-ready"
    />
  );

  return (
    <View style={styles.fill}>
      <Page
        title={t('together.title')}
        onBack={onBack}
        action={<EmoteButton open={pictures} rests={rests} onPress={toggle} />}
        // the step changes under the finger: ready, then start, and the way back lies at the edge of both
        footer={
          footer ? (
            <View>
              {footer}
              <FirstMoments key={`${iAmReady} ${everybody}`} />
            </View>
          ) : null
        }
        testID="coop-table"
      >
        <Table people={people} me={me} ready={ready} code={code} emotes={emotes} />
        {alone ? (
          <Speaker who="wick" face="happy" size={56} text={`${spokenSigns(code, t)}. ${t('together.table.show')}`} />
        ) : null}
        {hosting ? (
          <HostChooses wished={wished} open={room?.stage ?? null} lined={!line} content={content} />
        ) : here ? (
          <GuestCard one={here} content={content} title={t('together.table.guests')} />
        ) : (
          <Waits text={t('together.table.waits', { name: hostName })} />
        )}
        {here ? <MyTeam team={mine} onChange={friends.length ? () => onChoosing(true) : null} /> : null}
      </Page>
      {pictures ? (
        <EmoteTray
          style={styles.tray}
          onSend={(id) => {
            close();
            send(id);
          }}
        />
      ) : null}
    </View>
  );
}

function Waits({ text }: { text: string }) {
  useAloud(text);
  return (
    <Card style={styles.waits} testID="coop-waits">
      <Icon name="stage-together" size={56} />
      <View style={styles.words}>
        <Words kind="strong" accessibilityLiveRegion="polite">
          {text}
        </Words>
      </View>
    </Card>
  );
}

/** The one line where the big step will be. */
export function Note({
  icon,
  text,
  testID,
  children,
}: {
  icon: IconName;
  text: string;
  testID?: string;
  children?: React.ReactNode;
}) {
  const low = useWindowDimensions().height < LOW;
  useAloud(text);
  return (
    <Card style={styles.note} testID={testID ?? 'note'}>
      {low && children ? null : <Icon name={icon} size={40} />}
      <View style={styles.words}>
        <Words kind="strong" accessibilityLiveRegion="polite">
          {text}
        </Words>
      </View>
      {children}
    </Card>
  );
}

/** For whom we cheer: everybody sees who comes. */
function GuestCard({ one, content, title }: { one: CheerOffOf; content: GameContent; title: string }) {
  const { match, realm } = one;
  const guests = match.foes.flatMap(({ speciesId }) => content.speciesById.get(speciesId) ?? []);
  return (
    <Card look="felt" colour={realm.theme.sky[0]} style={styles.guests} testID={`guests-${one.def.id}`}>
      <Words kind="label" align="center">
        {title}
      </Words>
      <Words kind="heading" align="center">
        {match.name}
      </Words>
      <View style={styles.faces}>
        {guests.map((species, i) => (
          <View key={i} style={styles.face}>
            <Portrait species={species} size={56} />
            <Words kind="label" lines={1} align="center" maxFontSizeMultiplier={1.15} style={styles.name}>
              {species.name}
            </Words>
          </View>
        ))}
      </View>
    </Card>
  );
}

/** The first one is on the table at once: a host who touches nothing has chosen well, too. */
function HostChooses({
  wished,
  open,
  lined,
  content,
}: {
  wished: StageId | undefined;
  open: StageId | null;
  /** Is there a line at the moment? */
  lined: boolean;
  content: GameContent;
}) {
  const t = useText();
  // decided when somebody becomes the host: a card must not move under a finger
  const [stages] = useState(() => {
    const all = cheerOffsFor(useGame.getState().player, content, wished);
    return [...all.filter(({ def }) => def.id === open), ...all.filter(({ def }) => def.id !== open)];
  });
  const asked = useRef<StageId | null>(open);
  const lay = async (one: CheerOffOf | undefined): Promise<void> => {
    if (!one || asked.current === one.def.id) return;
    asked.current = one.def.id;
    // the last goal may have been met a moment ago
    await useGame.getState().syncNow();
    if (asked.current === one.def.id) useParty.getState().openCoop(one.def.id);
  };
  const latest = useRef(lay);
  latest.current = lay;
  // a tunnel may have swallowed the wish. Without guests nobody at the table could go on
  useEffect(() => {
    if (open || !lined) return;
    const timer = setTimeout(() => {
      const wish = asked.current;
      asked.current = null;
      void latest.current(stages.find(({ def }) => def.id === wish) ?? stages[0]);
    }, LAID_MS);
    return () => clearTimeout(timer);
  }, [open, lined, stages]);
  const [first] = stages;
  useEffect(() => {
    void latest.current(first);
  }, [first]);
  if (!first) return <Waits text={t('together.table.none')} />;
  // the content of today: somebody may change the language at the table
  const cards = stages.flatMap(({ def }) => findStage(def.id, content) ?? []);
  const card = (one: CheerOffOf) => (
    <GuestCard key={one.def.id} one={one} content={content} title={t('together.table.choose')} />
  );
  if (cards.length === 1) return card(cards[0]!);
  return (
    <View testID="host-chooses">
      <Swiper edge={0} onCard={(index) => void latest.current(stages[index])}>
        {cards.map(card)}
      </Swiper>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tray: { position: 'absolute', top: 76, right: SPACE.normal, left: SPACE.normal, alignSelf: 'flex-end' },
  waits: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.medium,
    padding: SPACE.medium,
  },
  words: { flexShrink: 1 },
  guests: { gap: SPACE.tiny, paddingVertical: SPACE.medium },
  faces: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.tiny, marginTop: SPACE.tiny },
  face: { flexGrow: 1, flexBasis: 0, maxWidth: 130, alignItems: 'center', gap: 2 },
  name: { maxWidth: '100%' },
});
