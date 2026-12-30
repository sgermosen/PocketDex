/** What can be done with a globe that stands: give it to another phone, put it somewhere else, or take it away. */
import { Row, Rows, useText } from '../../ui/index.ts';

export interface StandingProps {
  onShow(): void;
  onCopy(): void;
  onElsewhere(): void;
  onAway(): void;
}
export function Standing({ onShow, onCopy, onElsewhere, onAway }: StandingProps) {
  const t = useText();
  return (
    <Rows>
      <Row
        title={t('placeGlobe.map.show')}
        text={t('placeGlobe.map.showText')}
        icon="sign-code"
        onPress={onShow}
        testID="place-show"
      />
      <Row title={t('placeGlobe.first.copy')} icon="phone-pair" onPress={onCopy} testID="place-copy" />
      <Row title={t('placeGlobe.map.elsewhere')} icon="sign-place" onPress={onElsewhere} testID="place-elsewhere" />
      <Row title={t('placeGlobe.away.button')} icon="sign-trash" onPress={onAway} testID="place-away" />
    </Rows>
  );
}

/** Right after it has come to stand there is only one more thing: the other phones. After a move they still have the old place. */
export function JustPlaced({ moved, onShow }: { moved: boolean; onShow(): void }) {
  const t = useText();
  return (
    <Rows>
      <Row
        title={t(moved ? 'placeGlobe.stands.newCode' : 'placeGlobe.map.show')}
        text={t(moved ? 'placeGlobe.stands.others' : 'placeGlobe.map.showText')}
        icon={moved ? 'phone-pair' : 'sign-code'}
        onPress={onShow}
        testID="place-show"
      />
    </Rows>
  );
}
