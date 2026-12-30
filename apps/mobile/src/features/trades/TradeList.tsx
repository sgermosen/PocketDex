import type { AvatarLook, TradeInfo } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import type { Loaded } from '../../state/loaded.ts';
import {
  Button,
  Card,
  colours,
  Heard,
  Icon,
  inSentences,
  KeeperMedallion,
  Page,
  Row,
  Rows,
  SPACE,
  Trouble,
  toSay,
  useText,
  Words,
} from '../../ui/index.ts';
import { EmptyTable } from './EmptyTable.tsx';
import { Somebody, useFacts } from './Somebody.tsx';
import { beginsAt, lineOf, sidesOf, sortTrades } from './trades.ts';

export interface TradeListProps extends Pick<Loaded<unknown>, 'state' | 'error'> {
  me: string;
  /** For whom this player says yes or no. */
  kids: ReadonlySet<string>;
  trades: readonly TradeInfo[];
  faces: ReadonlyMap<string, AvatarLook>;
  again(): void;
  onOpen(id: string): void;
  onBegin(): void;
}

/** Every table with somebody on it. The ones that ask something of this player come first, and nothing else says that somebody waits. */
export function TradeList({ me, kids, trades, faces, state, error, again, onOpen, onBegin }: TradeListProps) {
  const t = useText();
  const off = useGame((g) => g.player.safety.trading === 'off');
  const { mine, running, over } = sortTrades(trades, me, kids);
  const free = !off && state === 'ready' && !mine.length && !running.length;
  return (
    <Page
      title={t('trade.title')}
      icon="trade"
      ground="paper"
      onBack={nav.back}
      testID="trades"
      footer={
        off ? undefined : (
          <Button label={t('trade.begin')} icon="trade" size="big" wide onPress={onBegin} testID="begin" />
        )
      }
    >
      {state === 'problem' ? <Trouble error={error} again={again} /> : null}
      {[...mine, ...running].map((trade) => (
        <Table
          key={trade.id}
          trade={trade}
          me={me}
          face={faces.get(sidesOf(trade, me).other.playerId) ?? DEFAULT_AVATAR}
          asks={mine.includes(trade)}
          onPress={() => onOpen(trade.id)}
        />
      ))}
      {off ? (
        <Words align="center" color="soft">
          {inSentences([t('trade.off'), t('trade.offText')])}
        </Words>
      ) : null}
      {over.length ? (
        <View style={styles.before}>
          <Words kind="strong" align="center" color="soft">
            {t('trade.before')}
          </Words>
          <Rows>
            {over.map((trade) => (
              <Ended
                key={trade.id}
                trade={trade}
                me={me}
                face={faces.get(sidesOf(trade, me).other.playerId) ?? DEFAULT_AVATAR}
              />
            ))}
          </Rows>
        </View>
      ) : null}
      {free ? <EmptyTable other={null} /> : null}
    </Page>
  );
}

interface OneProps {
  trade: TradeInfo;
  me: string;
  face: AvatarLook;
}

/** Both of them in small, and one sentence about what comes next. */
function Table({ trade, me, face, asks, onPress }: OneProps & { asks: boolean; onPress(): void }) {
  const t = useText();
  const { mine, other } = sidesOf(trade, me);
  const name = t.nickname(other.nickname);
  const level = useGame((g) => g.player.level);
  const give = useFacts(mine.offer);
  const get = useFacts(other.offer, beginsAt(other.offer, level));
  const line = t(`trade.line.${lineOf(trade, me)}`, { name, species: get.name });
  return (
    <Card
      {...(asks ? { look: 'felt' as const, colour: colours.honey } : {})}
      label={inSentences([line, give.said, get.said])}
      onPress={onPress}
      style={styles.table}
      testID={`trade-${trade.id}`}
    >
      <KeeperMedallion avatar={face} size={60} label="" />
      <Words kind="strong" style={styles.words}>
        {line}
      </Words>
      <View style={styles.pair}>
        {mine.offer ? <Somebody offer={mine.offer} size={PORTRAIT} /> : <View style={styles.nobody} />}
        <Icon name="sign-swap" size={26} color={colours.inkSoft} />
        {other.offer ? <Somebody offer={other.offer} size={PORTRAIT} /> : <View style={styles.nobody} />}
      </View>
    </Card>
  );
}

/** Over is over: one quiet line, and nothing to do about it. */
function Ended({ trade, me, face }: OneProps) {
  const t = useText();
  const { other } = sidesOf(trade, me);
  const name = t.nickname(other.nickname);
  const { name: species } = useFacts(other.offer);
  const came = trade.status === 'done' ? other.offer : null;
  const line = t(`trade.line.${lineOf(trade, me)}`, { name, species });
  return (
    <Heard text={toSay(name, line)}>
      <Row
        picture={<KeeperMedallion avatar={face} size={44} label="" />}
        title={name}
        text={line}
        {...(came ? { end: <Somebody offer={came} size={44} /> } : {})}
        testID={`over-${trade.id}`}
      />
    </Heard>
  );
}

const PORTRAIT = 60;
const styles = StyleSheet.create({
  table: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACE.medium },
  // beside the pair on a tablet, above it on a phone
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 170 },
  pair: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.small,
    flexGrow: 1,
  },
  nobody: {
    width: PORTRAIT,
    height: PORTRAIT,
    borderRadius: PORTRAIT / 2,
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
  },
  before: { gap: SPACE.small, paddingTop: SPACE.small },
});
