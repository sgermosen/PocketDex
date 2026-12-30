import { languageOf } from '@game/i18n';
import type { LegalId } from '../../contracts/legal.ts';
import { LEGAL } from '../../generated/legal.ts';
import { nav, openOutside } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { Button, LegalText, Page, useText, useTheme } from '../../ui/index.ts';

/** They were read once, on this player's way to the first friend. */
export const READ = 'seen:rules';

/** Read together, once, before the first friend. */
export function Rules() {
  const t = useText();
  const { language } = useTheme();
  const read = (text: LegalId): void => {
    if (nav.has('legal')) nav.push('legal', { text });
  };
  return (
    <Page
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
        blocks={LEGAL[languageOf(language)]['community-rules'].blocks}
        onDocument={read}
        onLink={(url) => void openOutside(url)}
      />
    </Page>
  );
}
