import type { Locale } from '@game/i18n';
import { createTranslator, LANGUAGES, languageOf } from '@game/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { LegalDocument, LegalId } from '../../contracts/legal.ts';
import type { Screens } from '../../contracts/nav.ts';
import { LEGAL } from '../../generated/legal.ts';
import { askOnce, nav, openOutside } from '../../nav/index.ts';
import {
  Button,
  EmptyState,
  FirstMoments,
  LegalText,
  Page,
  SPACE,
  Tag,
  ThemeProvider,
  useText,
  useTheme,
} from '../../ui/index.ts';
import { ChildrensPrivacy } from './ChildrensPrivacy.tsx';
import { titleIn, unbroken } from './settings.ts';

const openLink = (url: string): void => void openOutside(url);

/** One of the texts of docs/legal, for everybody. Whoever reads along may need another language than the child plays in. */
export function LegalScreen({ params }: { params: Screens['legal'] }) {
  const { text: id } = params;
  const { language } = useTheme();
  const [chosen, setChosen] = useState(params.language);
  const shown = chosen ?? languageOf(language);
  /** Whoever has chosen another language reads the next text in it, too. */
  const openText = (text: LegalId): void => nav.push('legal', { text, language: chosen });
  const document: LegalDocument | undefined = LEGAL[shown][id];
  useEffect(() => {
    if (!document) nav.back();
  }, [document]);
  const open = useOpen(id);
  /** Nobody agrees to anything here, so the consent speaks of any child. */
  const values = useMemo(() => ({ nickname: createTranslator(shown)('settings.legal.child') }), [shown]);
  const { title, rest } = useMemo(() => {
    const blocks = document?.blocks ?? [];
    return { title: titleIn(blocks, values), rest: blocks.slice(1) };
  }, [document, values]);

  if (!document) return null;
  if (!open) return <Locked />;
  const edition = <Edition draft={document.draft} shown={shown} onChoose={setChosen} />;
  return (
    <Page title={unbroken(title)} onBack={nav.back} ground="paper" testID={`text-${id}`}>
      <ThemeProvider language={shown}>
        {id === 'privacy-for-children' ? (
          <ChildrensPrivacy blocks={document.blocks} onDocument={openText} onLink={openLink} forGrownUps={edition} />
        ) : (
          <>
            {edition}
            <LegalText blocks={rest} values={values} onDocument={openText} onLink={openLink} />
          </>
        )}
        {/* where "Español" was, there is "English" now, and a finger that touches twice would be back at once */}
        {chosen ? <FirstMoments key={chosen} /> : null}
      </ThemeProvider>
    </Page>
  );
}

/** Nothing about money without a grown-up, no matter which way led here. The other texts are open. */
function useOpen(id: LegalId): boolean {
  const [open, setOpen] = useState(id !== 'refunds');
  const asked = useRef(false);
  useEffect(() => {
    // a page that wakes up again has asked already
    if (open || asked.current) return;
    asked.current = true;
    void askOnce().then((yes) => {
      if (yes) setOpen(true);
      else if (nav.current === 'legal') nav.back();
    });
  }, [open]);
  return open;
}

function Locked() {
  const t = useText();
  return (
    <Page title={t('settings.grownUps.title')} onBack={nav.back} ground="paper" testID="text-locked">
      <EmptyState icon="parents" title={t('settings.legal.locked')} />
    </Page>
  );
}

interface EditionProps {
  draft: boolean;
  shown: Locale;
  onChoose(language: Locale): void;
}
/** Which one of them this is: a draft or not, and the way to the same page in another language, under its own name. */
function Edition({ draft, shown, onChoose }: EditionProps) {
  const t = useText();
  return (
    <View style={styles.edition}>
      {draft ? (
        <View>
          <Tag label={t('settings.legal.draft')} icon="sign-edit" />
        </View>
      ) : null}
      <View style={styles.others}>
        {LANGUAGES.filter(({ id }) => id !== shown).map(({ id, name }) => (
          <Button
            key={id}
            label={name}
            hint={t('settings.legal.other', { language: name })}
            icon="sign-language"
            kind="quiet"
            onPress={() => onChoose(id)}
            testID={`read-in-${id}`}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  edition: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACE.small },
  others: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: 'auto' },
});
