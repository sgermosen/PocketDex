import { useMemo } from 'react';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, Page, useText, Words } from '../../ui/index.ts';
import { postersOf } from './poster.ts';

/** The poster of the festival that is on, or of the one that comes next. */
export function FestivalScreen() {
  const t = useText();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const { now, next } = useMemo(() => postersOf(player, content), [player, content]);
  const event = now[0]?.event ?? next;
  if (!event) return null;
  return (
    <Page
      title={event.name}
      onBack={nav.back}
      ground="paper"
      footer={
        <Button label={t('common.button.letsGo')} icon="walk" size="big" wide onPress={() => nav.reset('globe')} />
      }
    >
      <Words>{event.description}</Words>
    </Page>
  );
}
