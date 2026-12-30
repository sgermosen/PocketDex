import type { ComponentRef } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import { playFx } from '../../fx/index.ts';
import { nav, useInFront } from '../../nav/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import {
  Button,
  feel,
  IconButton,
  inSentences,
  Loading,
  Page,
  progressOf,
  READING_WIDTH,
  rewardOf,
  SPACE,
  say,
  useText,
  useTheme,
} from '../../ui/index.ts';
import { JarCard, Letter, SeenLine, Unplugged } from './Cards.tsx';
import { Doors } from './Doors.tsx';
import { Jar } from './Jar.tsx';
import { Table } from './Table.tsx';
import { emptyChairs, jarOf, jarSize, LOWEST, layTable, nameCards, piecesIn, sittingAt, tableState } from './table.ts';

/** On a lower phone, and that is nearly all of them, the doors make room for the one big step. */
const LOW = 900;
/** So close to the edge of the phone the table may come: names need the width more than the paper does. */
const EDGE = 4;
/** Where the big button was, there are doors now. Small fingers drum, and nobody wanted to go through one of them. */
const DRUMMING_MS = 900;

/** Who is here, and what do we do together? A kitchen table with everybody around it, and a jar that all of them fill. */
export function FamilyScreen() {
  const t = useText();
  const { language } = useTheme();
  const { width: screen, height, fontScale } = useWindowDimensions();
  const status = useSession((s) => s.status);
  const problem = useSession((s) => s.problem);
  const family = useSession((s) => s.family);
  const role = useSession((s) => s.role);
  const playerId = useSession((s) => s.playerId);
  const approvals = useSession((s) => s.approvals.length);
  const avatar = useGame((g) => g.player.profile.avatar);
  const quests = useGame((g) => g.player.quests);
  const content = useGame((g) => g.content);
  const state = tableState({ status, problem, family });

  const inFront = useInFront();
  useEffect(() => {
    // without a connection the table is as it was the last time, and nobody has to know
    if (inFront)
      void useSession
        .getState()
        .refresh()
        .catch(() => undefined);
  }, [inFront]);

  const people = useMemo(() => sittingAt(family, playerId, avatar), [family, playerId, avatar]);
  const width = Math.min(READING_WIDTH, screen - 2 * EDGE);
  const count = people.length + emptyChairs(state);
  const names = useMemo(() => {
    const shown = people.map(({ nickname }) => (nickname === null ? t('family.you') : t.nickname(nickname)));
    return nameCards(shown, count, width, fontScale);
  }, [people, count, width, fontScale, t]);
  const layout = useMemo(() => layTable(count, width, names), [count, width, names]);

  const jar = useMemo(() => jarOf({ quests }, content), [quests, content]);
  const full = jar?.full ?? false;
  const [drumming, setDrumming] = useState(false);
  useEffect(() => {
    if (!drumming) return;
    const timer = setTimeout(() => setDrumming(false), DRUMMING_MS);
    return () => clearTimeout(timer);
  }, [drumming]);
  // somebody else has put in the last piece: whoever does not see the glow hears it
  const wasFull = useRef(full);
  useEffect(() => {
    if (full && !wasFull.current && inFront) AccessibilityInfo.announceForAccessibility(t('family.jar.full'));
    wasFull.current = full;
  }, [full, inFront, t]);
  const glass = useRef<ComponentRef<typeof View>>(null);
  function open(): void {
    if (!jar?.full) return;
    const result = useGame.getState().run({ type: 'quest.claim', id: jar.quest.id });
    if (!result.ok) return feel.softNo();
    setDrumming(true);
    // sound, note and flying rewards come by themselves
    glass.current?.measureInWindow((x, y, w, h) => playFx('confetti', { at: { x: x + w / 2, y: y + h / 4 } }));
    AccessibilityInfo.announceForAccessibility(
      inSentences([t('family.jar.opened'), t.list(jar.quest.rewards.map((one) => rewardOf(one, content, t).label))]),
    );
  }
  function touchJar(): void {
    if (full) return open();
    feel.tap();
    const words =
      jar && !jar.state.claimed
        ? [jar.quest.text, t('family.jar.ours'), progressOf(jar.state.objective, jar.have, t).text]
        : [t('family.jar.next')];
    say({ text: inSentences(words), language });
  }

  /** Stays at the bottom while the table scrolls: nobody has to look for it. */
  const under =
    state === 'away' || state === 'paused' ? (
      <Unplugged state={state} role={role} />
    ) : state === 'guest' ? (
      <Letter />
    ) : (
      <Doors />
    );
  const ways = (
    <View pointerEvents={drumming ? 'none' : 'auto'} style={full && height < LOW && styles.later}>
      {under}
    </View>
  );
  // the letter is long, and the jar is more important to a child than a letter to somebody else
  const crowded = (full && height < LOW) || (state === 'guest' && height < LOWEST);
  const big = full ? (
    <Button label={t('family.jar.open')} icon="jar" size="big" wide onPress={open} feeling={null} testID="open-jar" />
  ) : null;
  return (
    <Page
      ground="paper"
      title={family ? t.nickname(family.name) : t('family.title')}
      action={
        <IconButton
          icon="parents"
          label={t('family.grownUps')}
          kind="quiet"
          {...(approvals ? { badge: approvals } : {})}
          onPress={() => nav.push('parents')}
          testID="teacup"
        />
      }
      footer={
        big || !crowded ? (
          <>
            {big}
            {crowded ? null : ways}
          </>
        ) : undefined
      }
      testID="family"
    >
      <View style={[styles.kitchen, { width }]}>
        <View style={styles.lamp} />
        <Table
          people={people}
          layout={layout}
          names={names}
          width={width}
          jar={
            <View ref={glass} collapsable={false}>
              <Jar
                height={jarSize(count, width).height}
                pieces={piecesIn(jar)}
                full={full}
                open={!jar || jar.state.claimed}
                onPress={touchJar}
              />
            </View>
          }
        />
      </View>
      {state === 'loading' ? <Loading size={52} text={t('family.setting')} /> : null}
      <JarCard jar={jar} />
      {crowded ? ways : null}
      {role === 'kid' && status === 'signedIn' ? <SeenLine /> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  // behind the name of the family, so that the light can shine up to it
  kitchen: { alignSelf: 'center', marginTop: -SPACE.medium, zIndex: -1 },
  /** Below the edge of most phones, where no half of a door looks out above the big button. */
  later: { marginTop: SPACE.large },
  /** The light of the kitchen lamp on the wall. */
  lamp: {
    position: 'absolute',
    top: -72,
    bottom: -56,
    left: -24,
    right: -24,
    pointerEvents: 'none',
    backgroundImage:
      'radial-gradient(ellipse at 50% 50%, rgba(255,205,110,0.95) 0%, rgba(255,220,150,0.7) 42%, rgba(255,247,230,0) 69%)',
  },
});
