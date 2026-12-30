import type { RealmId } from '@game/core';
import type { Translator } from '@game/i18n';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import { feel, toast } from '../../ui/index.ts';

/** Takes the family into another globe. In the middle of a meeting nobody leaves: then a note says so, and everything stays as it is. */
export function travelTo(realm: RealmId, t: Translator): boolean {
  const result = useGame.getState().run({ type: 'realm.select', realm });
  if (result.ok) {
    services.audio.play('lantern-gate');
    return true;
  }
  feel.softNo();
  toast({ text: t(`common.error.${result.error}`), key: 'refused' });
  return false;
}
