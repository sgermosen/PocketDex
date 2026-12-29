import { useEffect } from 'react';
import { services } from '../../services/index.ts';
import { Button, useText } from '../../ui/index.ts';

/** Its rounds are over. Nobody did anything wrong, nothing is lost and nothing is offered: it only needs a little walk. */
export function Walk({ onLeave, onEnd }: { onLeave(): void; onEnd(): void }) {
  const t = useText();
  useEffect(() => {
    services.audio.play('slips-away');
    onLeave();
  }, [onLeave]);
  return (
    <Button label={t('encounter.card.goOn')} icon="walk" size="big" wide onPress={onEnd} testID="encounter-go-on" />
  );
}
