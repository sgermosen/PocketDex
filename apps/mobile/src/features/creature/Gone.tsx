import { nav } from '../../nav/index.ts';
import { EmptyState, Page, useText } from '../../ui/index.ts';

/** It was traded or has moved out while this page was open. */
export function Gone() {
  const t = useText();
  const garden = nav.has('garden');
  return (
    <Page title={t('common.word.brumigo')} onBack={nav.back} testID="creature-gone">
      <EmptyState
        icon="tab-garden"
        title={t('creature.gone.title')}
        text={t('creature.gone.text')}
        action={{
          label: t(garden ? 'shell.tabs.garden' : 'common.button.back'),
          icon: garden ? 'tab-garden' : 'sign-back',
          onPress: () => (garden ? nav.reset('garden') : nav.back()),
        }}
      />
    </Page>
  );
}
