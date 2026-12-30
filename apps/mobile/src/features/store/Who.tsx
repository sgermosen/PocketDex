import type { MemberInfo } from '@game/core';
import { nav } from '../../nav/index.ts';
import { Page, PeoplePicker, useText, Words } from '../../ui/index.ts';

/** Somebody has touched a price before a face. One touch answers it, and the purchase goes on. */
export function Who({ params: { people, onPick } }: { params: { people: MemberInfo[]; onPick(id: string): void } }) {
  const t = useText();
  return (
    <Page title={t('familyStore.who')} onBack={nav.back} backSign="close">
      <Words align="center" color="soft">
        {t('familyStore.whoText')}
      </Words>
      <PeoplePicker
        people={people}
        value={null}
        onChange={onPick}
        label={t('familyStore.who')}
        testID="store-who-first"
      />
    </Page>
  );
}
