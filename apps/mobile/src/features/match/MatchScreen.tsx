import type { RealmDef, StageDef } from '@game/core';
import { matchOpen, peekStage } from '@game/core';
import { useMemo, useState } from 'react';
import type { Screens } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { EmptyState, Page, realmColours, ThemeProvider, useText } from '../../ui/index.ts';
import { CheerOff } from './CheerOff.tsx';
import { friendsOf } from './people.ts';

type Way = 'open' | 'alone' | 'closed';

/**
 * The Cheer-Off of a stage. Whether it may be played is decided once, when the postcard opens it: as soon as it is won it is closed for the
 * rules, and nobody shall be sent away from the party.
 */
export function MatchScreen({ params }: { params: Screens['match'] }) {
  const t = useText();
  const realms = useGame((g) => g.content.realms);
  const place = useMemo(() => find(params.stage, realms), [params.stage, realms]);
  const [way] = useState((): Way => {
    const { player, content } = useGame.getState();
    if (!place || !matchOpen(player, place.def, peekStage(player, place.realm, place.def))) return 'closed';
    return friendsOf(Object.keys(player.creatures), player, content).length ? 'open' : 'alone';
  });
  const theme = useMemo(() => (place ? realmColours(place.realm.theme) : undefined), [place]);
  if (place && way === 'open')
    return (
      <ThemeProvider realm={theme}>
        <CheerOff realm={place.realm} def={place.def} match={place.match} />
      </ThemeProvider>
    );
  return (
    <Page>
      {way === 'alone' ? (
        <EmptyState
          icon="team"
          title={t('match.empty.friends.title')}
          text={t('match.empty.friends.text')}
          action={{ label: t('match.empty.friends.go'), icon: 'tab-globe', onPress: () => nav.reset('globe') }}
        />
      ) : (
        <EmptyState
          icon="stage-match"
          title={t('match.empty.closed.title')}
          text={t('match.empty.closed.text')}
          action={{ label: t('common.button.back'), icon: 'sign-back', onPress: nav.back }}
        />
      )}
    </Page>
  );
}

function find(stage: string, realms: readonly RealmDef[]) {
  for (const realm of realms) {
    const def: StageDef | undefined = realm.stages.find(({ id }) => id === stage);
    if (def?.match) return { realm, def, match: def.match };
  }
  return null;
}
