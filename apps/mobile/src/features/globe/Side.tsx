import { activeEvents, allQuests, questDone } from '@game/core';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import { IconButton, iconOr, useText } from '../../ui/index.ts';
import type { Moment } from './now.ts';

export interface SideProps {
  moment: Moment;
  /** How they walk right now. */
  way: IconName;
}

/** The round buttons at the edge of the thumb. The first one is the lowest. What is not built yet is not offered. */
export function Side({ moment, way }: SideProps) {
  const t = useText();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const [festival] = activeEvents(content, { now: services.clock.now(), tz: services.clock.tz() });
  /** Finished ones that wait for their present. */
  const presents = allQuests(player).filter(questDone).length;
  // after the first walk something for the grown-up lies there
  const letter = moment === 'asleep' && player.trail.outings > 0 && !player.flags['seen:envelope'];
  return (
    <>
      {moment === 'walking' ? (
        <Round icon={way} label={t('home.ways.title')} onPress={() => nav.push('ways')} testID="ways" />
      ) : null}
      {nav.has('bag') ? (
        <Round icon="bag" label={t('home.side.bag')} onPress={() => nav.push('bag')} testID="bag" />
      ) : null}
      {nav.has('quests') ? (
        <Round
          icon="quests"
          label={t('home.side.quests')}
          badge={presents}
          onPress={() => nav.push('quests')}
          testID="quests"
        />
      ) : null}
      {festival && nav.has('festival') ? (
        <Round
          icon={iconOr(festival.theme.icon, 'sun')}
          label={festival.name}
          onPress={() => nav.push('festival')}
          testID="festival"
        />
      ) : null}
      {letter && nav.has('parents') ? (
        <Round
          icon="envelope"
          label={t('home.side.letter')}
          badge
          onPress={() => {
            useGame.getState().run({ type: 'flag', key: 'seen:envelope', value: 1 });
            nav.push('parents');
          }}
          testID="letter"
        />
      ) : null}
    </>
  );
}

const Round = ({
  badge,
  ...button
}: {
  icon: IconName;
  label: string;
  badge?: number | true;
  onPress: () => void;
  testID: string;
}) => <IconButton kind="secondary" {...(badge ? { badge } : {})} {...button} />;
