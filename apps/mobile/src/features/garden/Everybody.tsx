import type { RealmId } from '@game/core';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  ask,
  Button,
  colours,
  EmptyState,
  feel,
  Icon,
  IconButton,
  LongList,
  Page,
  Portrait,
  ROUND,
  Segmented,
  SPACE,
  say,
  toast,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import type { Friend, Line, Order, Tie } from './friends.ts';
import { friendOf, isFestival, keeps, linesOf, sorted, threadFor } from './friends.ts';

const SIGNS: Record<Tie, IconName> = { favourite: 'heart', buddy: 'buddy', team: 'team' };
/** The widest sheet. */
const SHEET = 640;
/** Three on a phone: a fourth one would cut the longest names. */
const columnsOf = (width: number): number => (width < 600 ? 3 : 5);
/** Long enough to read why somebody stays. */
const SAID_MS = 5_000;

/** All friends of the family, also the hundreds that do not fit into the meadow. */
export function Everybody({ params: { visit } }: { params: { visit(uid: string): void } }) {
  const t = useText();
  const { language, readAloud } = useTheme();
  const { width } = useWindowDimensions();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const [by, setBy] = useState<Order>('newest');
  /** null = looking, otherwise those who may go home. */
  const [marked, setMarked] = useState<ReadonlySet<string> | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const { creatures } = player;
  const friends = useMemo(() => sorted({ creatures }, content, by, language), [creatures, content, by, language]);
  const columns = columnsOf(Math.min(width, SHEET));
  const lines = useMemo(() => linesOf(friends, columns, by), [friends, columns, by]);
  const chosen = friends.map(({ creature }) => creature.uid).filter((uid) => marked?.has(uid));
  const choosing = marked !== null;

  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), SAID_MS);
    return () => clearTimeout(timer);
  }, [said]);

  const touch = useCallback(
    (uid: string): void => {
      if (!choosing) {
        feel.tap();
        return visit(uid);
      }
      const state = useGame.getState();
      const friend = friendOf(state.player, state.content, uid);
      if (!friend) return;
      const tie = keeps(state.player, uid);
      const isMarked = marked.has(uid);
      const going = [...marked].filter((one) => state.player.creatures[one]);
      const last = !isMarked && going.length + 1 >= Object.keys(state.player.creatures).length;
      if (tie || last) {
        const why = t(`garden.everybody.stays.${tie ?? 'last'}`, { name: friend.name });
        feel.softNo();
        setSaid(why);
        // the line above the friends says every new reason by itself, but not the same one again
        if (why === said) AccessibilityInfo.announceForAccessibility(why);
        if (readAloud) say({ text: why, language });
        return;
      }
      feel[isMarked ? 'off' : 'on']();
      setSaid(null);
      setMarked(new Set(isMarked ? going.filter((one) => one !== uid) : [...going, uid]));
    },
    [choosing, marked, said, visit, t, language, readAloud],
  );

  const send = async (): Promise<void> => {
    const count = chosen.length;
    const thread = t('common.count.thread', { count: threadFor(player, content, chosen) });
    const yes = await ask({
      title: t('garden.everybody.ask', { count }),
      text: t('garden.everybody.memories', { count, thread }),
      picture: <Leaving friends={chosen.flatMap((uid) => friendOf(player, content, uid) ?? [])} />,
      yes: { label: t('garden.everybody.send', { count }), icon: 'home', kind: 'danger' },
      no: true,
    });
    if (!yes) return;
    const gone = useGame.getState().run({ type: 'creature.release', uids: chosen });
    if (gone.ok) {
      setMarked(null);
      setSaid(null);
      return toast({ text: t('garden.everybody.sent'), icon: 'home', key: 'sent' });
    }
    // somebody was taken into the team meanwhile, or is gone already
    feel.softNo();
    setMarked(new Set());
    toast({ text: t(`common.error.${gone.error}`), key: 'refused' });
  };

  if (!friends.length)
    return (
      <Page
        title={t('garden.everybody.title')}
        icon="brumigo"
        onBack={nav.back}
        backSign="close"
        testID="everybody-list"
      >
        <EmptyState
          icon="tab-garden"
          title={t('garden.everybody.empty.title')}
          text={t('garden.everybody.empty.text')}
          action={{ label: t('common.button.letsGo'), icon: 'walk', onPress: () => nav.reset('globe') }}
        />
      </Page>
    );

  return (
    <Page
      title={t('garden.everybody.title')}
      icon="brumigo"
      onBack={nav.back}
      backSign="close"
      scroll={false}
      testID="everybody-list"
      footer={
        choosing ? (
          <View style={styles.foot}>
            <IconButton
              label={t('common.button.notNow')}
              icon="sign-close"
              onPress={() => {
                setMarked(null);
                setSaid(null);
              }}
              testID="keep-all"
            />
            <Button
              label={
                chosen.length ? t('garden.everybody.send', { count: chosen.length }) : t('garden.everybody.sendHome')
              }
              icon="home"
              kind="danger"
              disabled={!chosen.length}
              onPress={() => void send()}
              style={styles.wide}
              testID="send"
            />
          </View>
        ) : friends.length > 1 ? (
          <Button
            label={t('garden.everybody.sendHome')}
            kind="quiet"
            onPress={() => setMarked(new Set())}
            testID="send-home"
          />
        ) : null
      }
    >
      {choosing ? (
        <View style={styles.says}>
          <Words kind="strong" align="center" accessibilityLiveRegion="polite" testID="choosing">
            {said ?? t('garden.everybody.choose')}
          </Words>
        </View>
      ) : friends.length > 1 ? (
        <Segmented
          label={t('garden.everybody.sort')}
          value={by}
          onChange={setBy}
          choices={[
            { id: 'newest', label: t('garden.everybody.by.newest'), icon: 'spark' },
            { id: 'name', label: t('garden.everybody.by.name'), icon: 'sign-sort' },
            { id: 'globe', label: t('garden.everybody.by.globe'), icon: 'globe' },
          ]}
        />
      ) : null}
      <LongList
        // another order begins at the top again
        key={by}
        data={lines}
        keyExtractor={({ key }: Line) => key}
        renderItem={({ item }: { item: Line }) =>
          'globe' in item ? (
            <Globe id={item.globe} />
          ) : (
            <View style={styles.row}>
              {item.friends.map((friend) => (
                <Cell
                  key={friend.creature.uid}
                  friend={friend}
                  tie={keeps(player, friend.creature.uid)}
                  mark={marked ? marked.has(friend.creature.uid) : null}
                  onTouch={touch}
                />
              ))}
              {/* the last row begins where all others begin */}
              {Array.from({ length: columns - item.friends.length }, (_, i) => (
                <View key={`free-${i}`} style={styles.cell} />
              ))}
            </View>
          )
        }
        initialNumToRender={8}
        testID="friends"
      />
    </Page>
  );
}

function Globe({ id }: { id: RealmId }) {
  const t = useText();
  const realm = useGame((g) => g.content.realmById.get(id));
  return (
    <Words kind="heading" style={styles.globe}>
      {isFestival(id) || !realm ? t('garden.everybody.festival') : realm.name}
    </Words>
  );
}

interface CellProps {
  friend: Friend;
  tie: Tie | null;
  /** null = nobody is being chosen. */
  mark: boolean | null;
  onTouch(uid: string): void;
}
const Cell = memo(function Cell({ friend: { creature, species, name }, tie, mark, onTouch }: CellProps) {
  const t = useText();
  const size = useWindowDimensions().width < 380 ? 72 : 88;
  const level = t('common.word.level', { level: creature.level });
  const stays = mark !== null && tie !== null;
  return (
    <Pressable
      accessibilityRole={mark === null ? 'button' : 'checkbox'}
      accessibilityLabel={[name, level, ...(tie ? [t(`garden.everybody.tie.${tie}`)] : [])].join(', ')}
      {...(mark === null ? {} : { 'aria-checked': mark })}
      onPress={() => onTouch(creature.uid)}
      style={({ pressed }) => [styles.cell, styles.friend, mark && styles.marked, pressed && styles.pressed]}
      testID={`friend-${creature.uid}`}
    >
      <View style={stays && styles.stays}>
        <Portrait species={species} size={size} prismatic={creature.prismatic} />
      </View>
      {tie ? (
        <View style={styles.tie}>
          <Icon name={SIGNS[tie]} size={24} />
        </View>
      ) : mark !== null ? (
        <View style={[styles.tick, mark && styles.ticked]}>
          {mark ? <Icon name="sign-check" size={18} color={colours.ink} /> : null}
        </View>
      ) : null}
      <Words kind="label" align="center" lines={/\s/.test(name) ? 2 : 1} style={styles.name}>
        {name}
      </Words>
      <Words kind="label" color="soft" align="center" lines={1}>
        {level}
      </Words>
    </Pressable>
  );
});

/** Whoever says goodbye is seen once more. */
const Leaving = ({ friends }: { friends: readonly Friend[] }) => (
  <View style={styles.leaving}>
    {friends.slice(0, 3).map(({ creature, species }) => (
      <Portrait key={creature.uid} species={species} size={72} prismatic={creature.prismatic} />
    ))}
  </View>
);

const styles = StyleSheet.create({
  foot: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  wide: { flex: 1 },
  says: { minHeight: 56, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: SPACE.small },
  globe: { marginTop: SPACE.small },
  cell: { flex: 1, minWidth: 0 },
  friend: {
    alignItems: 'center',
    gap: SPACE.hair,
    paddingVertical: SPACE.small,
    paddingHorizontal: SPACE.hair,
    borderRadius: ROUND.medium,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  marked: { backgroundColor: colours.paperLight, borderColor: colours.honey },
  pressed: { transform: [{ scale: 0.95 }] },
  stays: { opacity: 0.45 },
  name: { alignSelf: 'stretch' },
  tie: {
    position: 'absolute',
    top: 4,
    left: '50%',
    marginLeft: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    borderWidth: 2,
    borderColor: colours.paperEdge,
  },
  tick: {
    position: 'absolute',
    top: 4,
    left: '50%',
    marginLeft: 14,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    borderWidth: 3,
    borderColor: colours.inkFaint,
  },
  ticked: { backgroundColor: colours.honey, borderColor: colours.honey },
  leaving: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.small },
});
