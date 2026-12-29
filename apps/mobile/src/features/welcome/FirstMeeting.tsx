import type { SpeciesId } from '@game/core';
import { OnStage } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, Portrait, useText } from '../../ui/index.ts';

export interface FirstMeetingProps {
  speciesId: SpeciesId;
  /** The ribbon is there: from now on there is no way back. */
  onTied(): void;
  onDone(): void;
}

/** Beat 6. The first friend, on the screen only: no rule counts anything here. */
export function FirstMeeting({ speciesId, onTied, onDone }: FirstMeetingProps) {
  const t = useText();
  const species = useGame((g) => g.content.speciesById.get(speciesId));
  const realm = useGame((g) => g.player.realm);
  const go = (): void => {
    useGame.getState().run({ type: 'starter.choose', speciesId });
    onTied();
    onDone();
  };
  return (
    <OnStage
      scene={{ kind: 'encounter', realm, creature: { key: 'first-friend', speciesId }, mist: 0 }}
      footer={
        <Button label={t('onboarding.meeting.goOn')} icon="walk" size="big" wide onPress={go} testID="meeting-go-on" />
      }
      instead={species ? <Portrait species={species} size={200} named /> : null}
    />
  );
}
