import type { CreateKidRequest, MemberInfo } from '@game/core';
import { languageOf } from '@game/i18n';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { LegalId } from '../../contracts/legal.ts';
import { NetError } from '../../contracts/services.ts';
import { LEGAL } from '../../generated/legal.ts';
import { nav, openOutside } from '../../nav/index.ts';
import { useSession } from '../../state/index.ts';
import {
  Button,
  boxesIn,
  feel,
  KeeperMedallion,
  LegalText,
  Page,
  problemText,
  SPACE,
  Tag,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { Leaf, Note, useRoomFor, wait } from './parts.tsx';

export interface ConsentProps {
  child: Pick<CreateKidRequest, 'nickname' | 'ageBand' | 'avatar'>;
  add(kid: CreateKidRequest): Promise<MemberInfo>;
  back(): void;
  onAdded(child: MemberInfo): void;
  onNotNow(): void;
}

/**
 * The law asks for a real yes: both boxes start empty, also after going back, and both answers look the same. The words come from
 * docs/legal/<language>/parental-consent.md, and its version goes to the server with the yes.
 */
export function Consent({ child, add, back, onAdded, onNotNow }: ConsentProps) {
  const t = useText();
  const { language } = useTheme();
  const { low } = useRoomFor();
  const { blocks, version, draft } = LEGAL[languageOf(language)]['parental-consent'];
  const [ticked, setTicked] = useState<readonly boolean[]>(() => Array.from({ length: boxesIn(blocks) }, () => false));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const name = t.nickname(child.nickname);
  const values = useMemo(() => ({ nickname: name }), [name]);
  const ready = ticked.every(Boolean);

  async function agree(): Promise<void> {
    setBusy(true);
    setProblem(null);
    try {
      const added = await add({ ...child, consentVersion: version });
      // the list behind this page. It also comes by itself with the notice of the server
      await useSession
        .getState()
        .refresh()
        .catch(() => undefined);
      feel.success();
      onAdded(added);
    } catch (error) {
      feel.softNo();
      // the server only takes the newest version of this text
      const outdated = error instanceof NetError && error.code === 'invalid';
      setProblem(outdated ? t('pairing.child.changed') : problemText(t, error));
      setBusy(false);
    }
  }

  return (
    <Leaf
      title={t('pairing.who.add')}
      back={busy ? wait : back}
      picture={
        <View style={styles.child}>
          <KeeperMedallion avatar={child.avatar} size={low ? 72 : 96} label={name} />
          {draft ? (
            <View>
              <Tag label={t('settings.legal.draft')} icon="sign-edit" />
            </View>
          ) : null}
        </View>
      }
      testID="pairing-consent"
    >
      <LegalText
        blocks={blocks}
        values={values}
        ticked={ticked}
        onTick={(index, on) => setTicked(ticked.map((one, i) => (i === index ? on : one)))}
        onDocument={read}
        onLink={(url) => void openOutside(url)}
      />
      {problem ? <Note icon="sign-info" text={problem} important /> : null}
      <View style={styles.answers}>
        <Words kind="label" color="soft" align="center" style={{ opacity: ready ? 0 : 1 }} aria-hidden={ready}>
          {t('pairing.child.both')}
        </Words>
        <Button
          label={t('pairing.child.agree')}
          icon="sign-check"
          kind="secondary"
          wide
          disabled={!ready}
          busy={busy}
          {...(ready ? {} : { hint: t('pairing.child.both') })}
          onPress={() => void agree()}
          testID="pairing-agree"
        />
        <Button
          label={t('pairing.child.notNow')}
          icon="lantern"
          kind="secondary"
          wide
          disabled={busy}
          onPress={onNotNow}
          testID="pairing-not-now"
        />
      </View>
    </Leaf>
  );
}

/** Nobody can agree to a text that they cannot open. */
function read(text: LegalId): void {
  if (nav.has('legal')) nav.push('legal', { text });
  else nav.tray(LegalTray, { text }, { tall: true });
}
function LegalTray({ params: { text } }: { params: { text: LegalId } }) {
  const { language } = useTheme();
  return (
    <Page onBack={nav.back} backSign="close" testID="legal-tray">
      <LegalText
        blocks={LEGAL[languageOf(language)][text].blocks}
        onDocument={read}
        onLink={(url) => void openOutside(url)}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  child: { alignItems: 'center', gap: SPACE.small },
  answers: { gap: SPACE.medium, paddingTop: SPACE.small },
});
