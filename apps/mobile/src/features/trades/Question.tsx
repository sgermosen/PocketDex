import type { ApprovalInfo } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NetError } from '../../contracts/services.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import {
  ask,
  Button,
  Card,
  feel,
  Icon,
  KeeperMedallion,
  Note,
  problemText,
  SPACE,
  useFreeWindow,
  useText,
  Words,
} from '../../ui/index.ts';
import { TYPE } from '../../ui/theme/type.ts';
import type { Move } from './Moves.tsx';
import { Moves } from './Moves.tsx';
import type { Said } from './questions.ts';
import { isStranger, writingIn } from './questions.ts';
import { beginsAt, keepersOf } from './trades.ts';

export interface QuestionProps {
  question: ApprovalInfo;
  /** null = the answer did not arrive, and everything is as before. */
  onSaid(said: Said | 'sending' | null): void;
}

/** The longest name of somebody, written as a heading, and what the page and the card need beside it. */
const LONGEST = 215;
const EDGES = 70;

/** Everything that a grown-up needs for one answer: who asks, what for, and with whom. Both answers weigh the same. */
export function Question({ question, onSaid }: QuestionProps) {
  const t = useText();
  const { width, height, fontScale } = useFreeWindow();
  const large = width > 700;
  const family = useSession((s) => s.family);
  const me = useSession((s) => s.playerId);
  const { id, kind, kid, other, trade } = question;
  const child = family?.members.find(({ playerId }) => playerId === kid.playerId)?.avatar ?? DEFAULT_AVATAR;
  const keepers = keepersOf(family?.members ?? []);
  const names = { kid: t.nickname(kid.nickname), other: other ? t.nickname(other.nickname) : '' };
  /** The two names are what this card is about: where there is room, none of them breaks over two lines. */
  const narrow = width < LONGEST * Math.min(fontScale, TYPE.heading.grow) + EDGES;
  const whole = (name: string): string => (narrow ? name : name.replaceAll(' ', '\u00a0'));
  // nobody can agree to somebody whom this phone cannot show
  const known = useGame(
    (g) => !trade || [trade.give, trade.get].every(({ speciesId }) => g.content.speciesById.has(speciesId)),
  );
  /** null = a newer server asks for something that this phone does not know yet. It can only be refused here. */
  const about = other && (kind === 'friend' || (kind === 'trade' && trade)) ? kind : null;
  /** A child asks its mother about the trade with her. Nobody has to know that the invented name on the card is the own one. */
  const withMe = kind === 'trade' && other?.playerId === me;
  const stranger = isStranger(question, family);
  const moves: Move[] =
    trade && other
      ? [
          {
            offer: trade.give,
            to: other.avatar,
            text: withMe ? t('approvals.movesToYou') : t('approvals.moves', { name: names.other }),
            begins: beginsAt(trade.give, keepers.get(other.playerId)),
          },
          {
            offer: trade.get,
            to: child,
            text: t('approvals.moves', { name: names.kid }),
            begins: beginsAt(trade.get, keepers.get(kid.playerId)),
          },
        ]
      : [];
  const further = (stranger ? 2 : 0) + moves.filter(({ begins }) => begins).length;
  const writing = writingIn(width, height, fontScale, further);
  const [doing, setDoing] = useState<'yes' | 'no' | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function answer(yes: boolean): Promise<void> {
    setDoing(yes ? 'yes' : 'no');
    setNote(null);
    onSaid('sending');
    try {
      await services.net.call('POST /v1/approvals/:id', { params: { id }, body: { approve: yes } });
      feel.success();
      onSaid(yes ? 'yes' : 'no');
    } catch (error) {
      setDoing(null);
      const problem = error instanceof NetError ? error.code : '';
      if (problem === 'notFound' || problem === 'conflict') return onSaid('gone');
      onSaid(null);
      feel.softNo();
      if (problem === 'emailUnverified') return letter(error);
      setNote(problemText(t, error));
    }
  }
  /** A yes counts from a confirmed address on. The way there is one touch away. */
  async function letter(error: unknown): Promise<void> {
    const go = await ask({
      title: problemText(t, error),
      icon: 'envelope',
      yes: { label: t('friends.letter') },
      no: true,
      grownUp: true,
    });
    if (go) nav.push('account', { step: 'manage' });
  }

  return (
    <Card style={styles.card} testID={`question-${id}`}>
      <View style={styles.faces} aria-hidden>
        <KeeperMedallion avatar={child} size={large ? 108 : 76} label="" />
        {other ? (
          <>
            <Icon name={kind === 'trade' ? 'trade' : 'hand-in-hand'} size={large ? 60 : 44} />
            <KeeperMedallion avatar={other.avatar} size={large ? 108 : 76} label="" />
          </>
        ) : null}
      </View>
      <Words kind="heading" align="center">
        {about
          ? t(withMe ? 'approvals.tradeWithYou' : `approvals.${about}`, {
              kid: whole(names.kid),
              other: whole(names.other),
            })
          : t('approvals.newer', { kid: whole(names.kid) })}
      </Words>
      {about ? null : (
        <Words align="center" color="soft">
          {question.title}
        </Words>
      )}
      {moves.length ? (
        <Moves moves={moves} writing={writing} size={large ? 100 : width < 360 || writing === 'short' ? 60 : 72} />
      ) : null}
      {known ? null : (
        <Words kind="strong" align="center">
          {t('trade.newer')}
        </Words>
      )}
      {about === 'friend' ? <Words align="center">{t('approvals.cheer')}</Words> : null}
      {stranger ? (
        <Words align="center" testID="know">
          {about === 'friend' ? t('approvals.knowFirst', { other: names.other }) : t('approvals.know')}
        </Words>
      ) : null}
      {note ? <Note text={note} icon="approvals" /> : null}
      <View style={styles.answers}>
        {(['yes', 'no'] as const).map((which) => (
          <Button
            key={which}
            label={t(`approvals.${which}`)}
            hint={names.kid}
            icon={which === 'yes' ? 'sign-check' : 'sign-close'}
            kind="secondary"
            busy={doing === which}
            disabled={doing !== null || (which === 'yes' && !(known && about))}
            onPress={() => void answer(which === 'yes')}
            style={styles.half}
            testID={`${which}-${id}`}
          />
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.medium },
  faces: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.medium },
  answers: { flexDirection: 'row', gap: SPACE.medium },
  half: { alignSelf: 'stretch', flexGrow: 1, flexShrink: 1, flexBasis: 0 },
});
