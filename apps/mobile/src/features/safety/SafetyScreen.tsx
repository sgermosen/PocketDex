import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Screens } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';
import { useGame, useSession } from '../../state/index.ts';
import {
  Button,
  Card,
  EmptyState,
  Loading,
  Page,
  PeoplePicker,
  problemText,
  SPACE,
  Speaker,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { Age } from './Age.tsx';
import { askOnce } from './ask-once.ts';
import { Money } from './Money.tsx';
import type { Player } from './PlayerRules.tsx';
import { PlayerRules } from './PlayerRules.tsx';
import { changed, freshStart, isChild } from './rules.ts';
import { useRules } from './useRules.ts';

/** Everybody with rules, the children first: most often it is about them. A guest and a child only have themselves. */
function usePlayers(): { players: readonly Player[]; own: Player } {
  const playerId = useSession((s) => s.playerId);
  const members = useSession((s) => s.family?.members);
  const alone = useSession((s) => s.role !== 'adult');
  const { nickname, avatar, ageBand } = useGame((g) => g.player.profile);
  const own = { playerId: playerId ?? '', nickname, avatar, ageBand };
  if (alone || !members?.length) return { players: [own], own };
  const kids = members.filter((one) => isChild(one.ageBand));
  return { players: [...kids, ...members.filter((one) => !isChild(one.ageBand))], own };
}

/** One page per player with everything that a grown-up may decide. The defaults are good: most families come here once. */
export function SafetyScreen({ params }: { params: Screens['safety'] }) {
  const t = useText();
  const { players, own } = usePlayers();
  const [chosen, choose] = useState(params?.playerId ?? null);
  const player = players.find((one) => one.playerId === chosen) ?? players[0] ?? own;
  const { rules, state, error, askedCap, saving, change, changeAge, again } = useRules(player.playerId || null);
  // the door has asked for a grown-up. The page of a child has opened without that question, and nothing can be changed on it
  const grownUp = useTheme().grownUp;
  const role = useSession((s) => s.role);
  const mayChange = grownUp && role !== 'kid';
  const name = t.nickname(player.nickname);

  const backToUsual = async (): Promise<void> => {
    const yes = await askOnce({
      title: t('rules.usual.ask'),
      text: t('rules.usual.text', { name }),
      icon: 'safety',
      yes: { label: t('rules.usual.yes') },
      no: true,
      grownUp: true,
    });
    if (yes) change(freshStart(player.ageBand));
  };

  return (
    <Page title={t('rules.title')} icon="safety" ground="paper" onBack={nav.back} testID="safety">
      {mayChange ? null : <Speaker text={t('rules.child')} />}
      {mayChange && (rules || state === 'loading') ? (
        <Words color="soft" align="center">
          {t('rules.atOnce')}
        </Words>
      ) : null}
      {players.length > 1 ? (
        <PeoplePicker
          people={players}
          value={player.playerId}
          onChange={choose}
          label={t('rules.whose')}
          testID="rules-player"
        />
      ) : null}
      {state === 'problem' && rules ? (
        <Card style={styles.problem} testID="rules-problem">
          <Words align="center">{problemText(t, error)}</Words>
          <Button label={t('common.button.tryAgain')} icon="sign-again" kind="secondary" onPress={again} />
        </Card>
      ) : null}
      {rules ? (
        <>
          {/* the server knows that a grown-up is one. A guest may have said it by mistake */}
          {isChild(player.ageBand) || role === null ? (
            <Age
              key={`age-${player.playerId}`}
              player={player}
              {...(mayChange ? { onChange: (ageBand) => void changeAge(ageBand) } : {})}
            />
          ) : null}
          <PlayerRules
            key={player.playerId}
            rules={rules}
            player={player}
            own={player.playerId === own.playerId}
            {...(mayChange ? { change } : {})}
          />
          {mayChange && changed(rules, player.ageBand).length > 0 ? (
            <Button
              label={t('rules.usual.button')}
              icon="sign-again"
              kind="quiet"
              wide
              disabled={saving}
              onPress={() => void backToUsual()}
              testID="rules-usual"
            />
          ) : null}
          {mayChange && role === 'adult' ? <Money rules={rules} askedCap={askedCap} change={change} /> : null}
        </>
      ) : state === 'problem' ? (
        <View style={styles.nothing} testID="rules-problem">
          <EmptyState
            icon="postman"
            title={problemText(t, error)}
            action={{ label: t('common.button.tryAgain'), icon: 'sign-again', onPress: again }}
          />
        </View>
      ) : (
        <View style={styles.nothing}>
          <Loading />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  problem: { alignItems: 'center', gap: SPACE.medium },
  nothing: { flexGrow: 1, minHeight: 240 },
});
