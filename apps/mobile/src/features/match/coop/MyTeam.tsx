import type { GameContent, MatchDef, Species } from '@game/core';
import { suggestTeam } from '@game/core';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useGame } from '../../../state/index.ts';
import { Button, Card, colours, Icon, Portrait, SHADOW, SPACE, useText, Words } from '../../../ui/index.ts';
import type { Friend } from '../people.ts';
import { friendsOf, SIGN } from '../people.ts';
import type { Fit } from '../solo.ts';
import { byFit, fitOf, justRight, sitDown } from '../solo.ts';
import { TeamTable } from '../TeamTable.tsx';

type Fitting = Friend & { fit: Fit };

/** Who comes along with this player, small enough to stand below the table. */
export function MyTeam({ team, onChange }: { team: readonly Fitting[]; onChange: (() => void) | null }) {
  const t = useText();
  return (
    <Card style={styles.card} testID="my-team">
      <View style={styles.head}>
        <View style={styles.title}>
          <Words kind="strong" lines={1}>
            {t('together.table.team')}
          </Words>
        </View>
        {onChange ? (
          <Button
            label={t('together.table.change')}
            said={t('together.table.changeTeam')}
            icon="team"
            kind="secondary"
            onPress={onChange}
            testID="change-team"
          />
        ) : null}
      </View>
      {team.length ? (
        <View style={styles.team}>
          {team.map(({ uid, species, name, prismatic, fit }) => (
            <View key={uid} style={styles.friend}>
              <View>
                <Portrait species={species} size={60} prismatic={prismatic} nickname={name} />
                {SIGN[fit] ? (
                  <View style={styles.sign} aria-hidden>
                    <Icon name={SIGN[fit]} size={20} />
                  </View>
                ) : null}
              </View>
              <Words kind="label" lines={1} align="center" maxFontSizeMultiplier={1.15} style={styles.name}>
                {name}
              </Words>
            </View>
          ))}
        </View>
      ) : (
        <Words align="center">{t('together.table.noTeam')}</Words>
      )}
    </Card>
  );
}

/** Everybody who could come along, whoever fits the guests of this evening best first. */
export function useFitting(match: MatchDef | null, content: GameContent): Fitting[] {
  const creatures = useGame((g) => g.player.creatures);
  return useMemo(() => {
    const player = { ...useGame.getState().player, creatures };
    const uids = match ? byFit(player, match, content) : Object.keys(creatures);
    return friendsOf(uids, player, content).map((one) => ({
      ...one,
      fit: match ? fitOf(one.species.id, match, content) : 'plain',
    }));
  }, [creatures, match, content]);
}

/** The page of T-051 with the chairs, for one team of several. */
export function ChooseTeam({
  match,
  guests,
  friends,
  chosen,
  content,
  onChoose,
  onDone,
}: {
  match: MatchDef;
  guests: readonly Species[];
  friends: readonly Fitting[];
  chosen: readonly string[];
  content: GameContent;
  onChoose(uids: string[]): void;
  onDone(): void;
}) {
  const t = useText();
  /** What Wick has found. The words are made when they are shown. */
  const [advice, setAdvice] = useState<{ right: ReturnType<typeof justRight> } | null>(null);
  const friend = friends.find(({ uid }) => uid === advice?.right?.uid);
  const guest = content.speciesById.get(advice?.right?.guest ?? '');
  return (
    <TeamTable
      title={match.name}
      guests={guests}
      friends={friends}
      chosen={chosen}
      advice={
        friend && guest
          ? t('match.team.right', { friend: friend.name, guest: guest.name })
          : advice && t('match.team.strong')
      }
      onToggle={(uid) => {
        setAdvice(null);
        onChoose(chosen.includes(uid) ? chosen.filter((one) => one !== uid) : sitDown(chosen, uid, chosen));
      }}
      onAdvice={() => {
        const { player } = useGame.getState();
        const team = suggestTeam(player, match, content);
        onChoose(team);
        setAdvice({ right: justRight(team, player, match, content) });
      }}
      onBack={onDone}
      footer={
        <Button
          label={t('together.table.chosen')}
          icon="sign-check"
          size="big"
          wide
          disabled={!chosen.length}
          onPress={onDone}
          testID="team-chosen"
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.small, paddingVertical: SPACE.medium },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small },
  title: { flex: 1 },
  team: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.small },
  friend: { flexGrow: 1, flexBasis: 0, maxWidth: 130, alignItems: 'center', gap: 2 },
  name: { maxWidth: '100%' },
  sign: {
    position: 'absolute',
    right: -8,
    top: -4,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
});
