import type { WalkMode } from '@game/core';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import { feel, problemText, toast, useText } from '../../ui/index.ts';
import { askOnce } from './ask-once.ts';
import type { PlayerRulesProps } from './PlayerRules.tsx';
import { Group, SwitchRule } from './Rule.tsx';
import { allModes, isChild } from './rules.ts';

const ICONS: Record<WalkMode, IconName> = { steps: 'steps', stroll: 'sofa', gps: 'live-map' };

/** How a player may walk. On the page of a child there is no word about the live map: it does not exist for children. */
export function Ways({ rules, player, own, change }: PlayerRulesProps) {
  const t = useText();
  const confirmed = useSession((s) => s.emailVerified);
  const account = useSession((s) => s.status === 'signedIn');
  const liveMap = account && !isChild(player.ageBand) && services.location.supported;

  function no(text: string): void {
    feel.softNo();
    toast({ text, key: 'refused' });
  }
  function set(mode: WalkMode, on: boolean): void {
    const modes = allModes(rules, mode, on);
    if (!modes) return no(t('rules.ways.last'));
    change?.({ modes });
  }
  /** The phone is asked before the rule changes: a switch that is on and shows nothing would be no help. */
  async function setLiveMap(on: boolean): Promise<void> {
    if (on && !confirmed) return no(problemText(t, 'emailUnverified'));
    if (on && own && (await services.location.request()) !== 'granted') {
      const open = await askOnce({
        title: t('rules.ways.noPlace'),
        text: t('rules.ways.noPlaceText'),
        icon: 'live-map',
        yes: { label: t('common.button.settings') },
        no: true,
        grownUp: true,
      });
      if (open) services.device.openSettings();
      return;
    }
    set('gps', on);
  }

  const way = (mode: WalkMode, text: string, onChange: (on: boolean) => void) => (
    <SwitchRule
      key={mode}
      icon={ICONS[mode]}
      title={t(`common.walkMode.${mode}`)}
      text={text}
      on={rules.modes[mode]}
      onChange={change && onChange}
      testID={`rule-${mode}`}
    />
  );
  return (
    <Group title={t('rules.ways.title')}>
      {way('steps', t('rules.ways.steps'), (on) => set('steps', on))}
      {way('stroll', t('rules.ways.stroll'), (on) => set('stroll', on))}
      {liveMap
        ? way(
            'gps',
            own ? t('rules.ways.gps') : t('rules.ways.gpsOther', { name: t.nickname(player.nickname) }),
            (on) => void setLiveMap(on),
          )
        : null}
      <SwitchRule
        icon="hand-in-hand"
        title={t('rules.ways.gentle')}
        text={t('rules.ways.gentleText')}
        on={rules.gentle}
        onChange={change && ((gentle) => change({ gentle }))}
        testID="rule-gentle"
      />
    </Group>
  );
}
