import { languageOf } from '@game/i18n';
import type { LegalId } from '../../contracts/legal.ts';
import { LEGAL } from '../../generated/legal.ts';
import { nav, openOutside } from '../../nav/index.ts';
import { LegalText, Page, useTheme } from '../../ui/index.ts';

/** Nobody can agree to a text that they cannot open. As long as the screen `legal` (T-073) is missing, the text lies in a sheet of this one. */
export const readLegal = (text: LegalId): void => {
  if (nav.has('legal')) nav.push('legal', { text });
  else nav.tray(LegalTray, { text }, { tall: true });
};

function LegalTray({ params: { text } }: { params: { text: LegalId } }) {
  const { language } = useTheme();
  return (
    <Page onBack={nav.back} backSign="close" testID="legal-tray">
      <LegalText
        blocks={LEGAL[languageOf(language)][text].blocks}
        onDocument={readLegal}
        onLink={(url) => void openOutside(url)}
      />
    </Page>
  );
}
