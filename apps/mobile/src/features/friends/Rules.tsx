import { languageOf } from '@game/i18n';
import { useMemo } from 'react';
import type { LegalId } from '../../contracts/legal.ts';
import { LEGAL } from '../../generated/legal.ts';
import { nav, openOutside } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, LegalText, Page, useText, useTheme } from '../../ui/index.ts';
import { forReading } from './friends.ts';

/** They were read once, on this player's way to the first friend. */
export const READ = 'seen:rules';

/** Read together, once, before the first friend. */
export function Rules() {
  const t = useText();
  const { language } = useTheme();
  const { title, blocks } = useMemo(() => forReading(LEGAL[languageOf(language)]['community-rules']), [language]);
  return (
    <Page
      title={title}
      onBack={nav.back}
      backSign="close"
      testID="rules"
      footer={
        <Button
          label={t('friends.find.read')}
          icon="sign-check"
          size="big"
          wide
          onPress={() => useGame.getState().run({ type: 'flag', key: READ, value: 1 })}
          testID="read"
        />
      }
    >
      <LegalText
        blocks={blocks}
        onDocument={(text: LegalId) => nav.push('legal', { text })}
        onLink={(url) => void openOutside(url)}
      />
    </Page>
  );
}
