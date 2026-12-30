import type { AvatarLook, OfferedCreature, TradeInfo } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NetError } from '../../contracts/services.ts';
import { playFx } from '../../fx/index.ts';
import { nav, useAwake, useWayBack } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import {
  ask,
  Button,
  feel,
  Note,
  Page,
  Portrait,
  SPACE,
  toSay,
  useFreeWindow,
  useSaid,
  useText,
  Words,
} from '../../ui/index.ts';
import { Lights } from './Lights.tsx';
import { Moves } from './Moves.tsx';
import { refusal } from './refusal.ts';
import { useFacts } from './Somebody.tsx';
import { HOPS_MS, TwoHands } from './TwoHands.tsx';
import type { Turn } from './trades.ts';
import { beginsAt, lineOf, movedIn, myTurn, sidesOf } from './trades.ts';
import { trading } from './use-trades.ts';

export interface TradeTableProps {
  trade: TradeInfo;
  me: string;
  /** For whom this player says yes or no. */
  kids: ReadonlySet<string>;
  /** null = somebody whose face this phone does not know any more. */
  face: AvatarLook | null;
  /** The keeper level of the other one, when this phone knows it. */
  keeper: number | undefined;
  onChoose(): void;
  onBack(): void;
}

const isConflict = (error: unknown): boolean => error instanceof NetError && error.code === 'conflict';

/** One table on two phones: who lies there, how far the two have come, and one step. Whoever has had enough leaves at any time. */
export function TradeTable({ trade, me, kids, face, keeper, onChoose, onBack }: TradeTableProps) {
  const t = useText();
  const { width, height } = useFreeWindow();
  const low = height < 640;
  const own = useGame((g) => g.player.profile.avatar);
  const level = useGame((g) => g.player.level);
  const { mine, other } = sidesOf(trade, me);
  const avatar = face ?? DEFAULT_AVATAR;
  const name = t.nickname(other.nickname);
  const begins = beginsAt(other.offer, level);
  const theirs = useFacts(other.offer, begins);
  const ours = useFacts(mine.offer);
  const turn = myTurn(trade, me, kids);
  const feast = useFeast(trade, me);
  const [note, setNote] = useNote(trade, me, turn);
  const [doing, setDoing] = useState<'nod' | 'leave' | null>(null);
  useAwake(turn === 'answer' || turn === 'nod' || turn === 'wait');
  useWayBack(onBack);

  /** give and get = the two that are drawn in this moment. A newer answer may already know somebody whom nobody here has looked at. */
  async function nod(give: OfferedCreature, get: OfferedCreature): Promise<void> {
    const words = { mine: ours.name, theirs: theirs.name, name };
    const here = beginsAt(get, level);
    const there = beginsAt(give, keeper);
    const yes = await ask({
      title: t('trade.honest.title'),
      text: here
        ? t('trade.honest.less', { ...words, level: here })
        : there
          ? t('trade.honest.lessThere', { ...words, level: there })
          : t('trade.honest.text', words),
      picture: (
        <Moves
          size={64}
          moves={[
            { offer: give, to: avatar },
            { offer: get, to: own },
          ]}
        />
      ),
      yes: { label: t('trade.nod'), icon: 'thumbs' },
      no: { label: t('trade.honest.notYet'), icon: 'sign-close', kind: 'secondary' },
    });
    if (!yes) return;
    setDoing('nod');
    setNote(null);
    try {
      const now = await trading.nod(trade.id, get.uid);
      if (myTurn(now, me) !== 'over') feel.success();
    } catch (error) {
      feel.softNo();
      setNote(isConflict(error) ? t('trade.changed') : refusal(t, error, name));
    } finally {
      setDoing(null);
    }
  }
  async function leave(): Promise<void> {
    setDoing('leave');
    setNote(null);
    try {
      await trading.leave(trade);
      // the list says what became of it
      onBack();
    } catch (error) {
      feel.softNo();
      // both have moved a moment ago. The table shows it by now
      if (!isConflict(error)) setNote(refusal(t, error, name));
      setDoing(null);
    }
  }

  const sentence = feast.on
    ? t('trade.arrived', { species: theirs.name })
    : t(`trade.line.${lineOf(trade, me)}`, { name, species: theirs.name });
  const { offer } = other;
  /** Why nobody can nod at whoever lies there. */
  const newer = offer !== null && !theirs.known && turn !== 'over' ? t('trade.newer') : undefined;
  useSaid(toSay(sentence, newer));
  // after the sentence, so that it is the one who speaks when both are new
  useSaid(note);
  const acts = turn === 'answer' || turn === 'nod' || turn === 'sign';
  // on a very small phone the hands and two buttons need all the room, and the big button says the same
  const quiet = acts && low;
  /** There one of them stands where the lights were. Below the table it would lie behind the buttons. */
  const above = low ? (note ?? newer) : undefined;
  const below = above === newer ? undefined : newer;
  /** Side by side they leave more room for the hands. Where the words would be cut, both of them are lower, or they stand on each other. */
  const stacked = width < 360;
  const button = {
    size: acts && !stacked && width < 480 ? ('normal' as const) : ('big' as const),
    style: stacked ? styles.whole : styles.half,
  };
  const wish = turn === 'answer' ? trade.wants : undefined;
  return (
    <Page
      title={t('trade.title')}
      icon="trade"
      ground="paper"
      onBack={onBack}
      testID={`table-${turn}`}
      footer={
        feast.on ? (
          <Arrived uid={feast.uid} onBack={onBack} />
        ) : turn === 'over' ? (
          <Button label={t('common.button.ok')} icon="sign-check" size="big" wide onPress={onBack} testID="ok" />
        ) : (
          <>
            {note && !low ? <Note text={note} icon="trade" /> : null}
            {/* the way out is as large as the way on, and it is always there */}
            <View style={stacked ? styles.stacked : styles.beside}>
              <Button
                {...button}
                label={t('trade.notThisTime')}
                icon="sign-close"
                kind="secondary"
                busy={doing === 'leave'}
                disabled={doing === 'nod'}
                onPress={() => void leave()}
                testID="not-this-time"
              />
              {turn === 'answer' ? (
                <Button
                  {...button}
                  label={t('trade.answer')}
                  icon="sign-plus"
                  disabled={doing !== null}
                  onPress={onChoose}
                  testID="choose"
                />
              ) : turn === 'nod' ? (
                <Button
                  {...button}
                  label={t('trade.nod')}
                  icon="thumbs"
                  busy={doing === 'nod'}
                  disabled={doing === 'leave' || !theirs.known || !ours.known}
                  onPress={() => mine.offer && offer && void nod(mine.offer, offer)}
                  testID="nod"
                />
              ) : turn === 'sign' ? (
                <Button
                  {...button}
                  label={t('trade.sign')}
                  icon="parents"
                  disabled={doing !== null}
                  onPress={() => nav.push('approvals')}
                  testID="sign"
                />
              ) : null}
            </View>
          </>
        )
      }
    >
      {above ? (
        <Note text={above} icon="trade" testID={note ? 'note' : 'newer'} />
      ) : (
        <Lights trade={trade} said={quiet ? sentence : undefined} />
      )}
      {quiet ? null : (
        <Words kind={low ? 'strong' : 'heading'} align="center" accessibilityLiveRegion="polite" testID="sentence">
          {sentence}
        </Words>
      )}
      <TwoHands
        other={{ name, avatar, offer, begins, nodded: other.confirmed }}
        mine={{ name: t('family.you'), avatar: own, offer: mine.offer, nodded: mine.confirmed }}
        swapped={feast.on}
        onChoose={turn === 'answer' && !doing ? onChoose : undefined}
      />
      {turn !== 'over' && (below || wish || !quiet) ? (
        <View style={styles.below}>
          {below ? (
            <Words kind="strong" align="center" testID="newer">
              {below}
            </Words>
          ) : null}
          {wish ? <Wish speciesId={wish} name={name} /> : null}
          {quiet ? null : (
            <Words kind="label" color="soft" align="center" testID="until">
              {t('trade.until', { day: t.date(trade.expiresAt) })}
            </Words>
          )}
        </View>
      ) : null}
    </Page>
  );
}

/** Whom the other one would like. It is a wish and nothing else: anybody may be the answer. */
function Wish({ speciesId, name }: { speciesId: string; name: string }) {
  const t = useText();
  const species = useGame((g) => g.content.speciesById.get(speciesId));
  if (!species) return null;
  return (
    <View style={styles.wish} testID="wish">
      <Portrait species={species} size={44} />
      <Words style={styles.words}>{t('trade.wish', { name, species: species.name })}</Words>
    </View>
  );
}

/** Whoever has moved in can be looked at, as soon as this phone knows it. */
function Arrived({ uid, onBack }: { uid: string | null; onBack(): void }) {
  const t = useText();
  if (!uid) return <Button label={t('trade.lovely')} icon="heart" size="big" wide onPress={onBack} testID="lovely" />;
  return (
    <>
      <Button
        label={t('trade.look')}
        icon="sign-search"
        size="big"
        wide
        onPress={() => {
          onBack();
          nav.push('creature', { uid });
        }}
        testID="look"
      />
      <Button label={t('trade.lovely')} icon="heart" kind="quiet" wide onPress={onBack} testID="lovely" />
    </>
  );
}

/** A note belongs to the table as it was. Whoever is exchanged for somebody else while this player looks is never exchanged in silence. */
function useNote(trade: TradeInfo, me: string, turn: Turn) {
  const t = useText();
  const [note, setNote] = useState<string | null>(null);
  const { status } = trade;
  const there = sidesOf(trade, me).other.offer?.uid;
  const changed = t('trade.changed');
  const last = useRef({ status, turn, there });
  useEffect(() => {
    const before = last.current;
    last.current = { status, turn, there };
    if (before.there && there && before.there !== there) {
      feel.softNo();
      setNote(changed);
    } else if (before.status !== status || before.turn !== turn) setNote(null);
  }, [status, turn, there, changed]);
  return [note, setNote] as const;
}

/**
 * Both have changed hands while this player looks: they hop over, and somebody has moved in. Whoever opens the page later finds one line
 * in the list instead, and no feast that is over already.
 */
function useFeast(trade: TradeInfo, me: string): { on: boolean; uid: string | null } {
  const [watched] = useState(() => myTurn(trade, me) !== 'over');
  const [before] = useState(() => new Set(Object.keys(useGame.getState().player.creatures)));
  const on = watched && trade.status === 'done';
  const speciesId = sidesOf(trade, me).other.offer?.speciesId ?? '';
  const uid = useGame((g) => (on ? movedIn(g.player.creatures, before, speciesId) : null));
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => {
      services.audio.play('trade-done');
      services.haptics.play('success');
      playFx('confetti');
    }, HOPS_MS);
    return () => clearTimeout(timer);
  }, [on]);
  return { on, uid };
}

const styles = StyleSheet.create({
  beside: { flexDirection: 'row', gap: SPACE.medium },
  // the big step stays on top
  stacked: { flexDirection: 'column-reverse', gap: SPACE.small },
  // both as high as the higher one, also when only one of them needs two lines
  half: { alignSelf: 'stretch', flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  whole: { alignSelf: 'stretch' },
  below: { gap: SPACE.small, alignItems: 'center' },
  wish: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  words: { flexShrink: 1 },
});
