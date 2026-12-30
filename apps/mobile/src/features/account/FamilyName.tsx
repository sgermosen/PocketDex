import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import { Button, colours, Icon, problemText, Row, SPACE, TextField, useText } from '../../ui/index.ts';
import { FAMILY_NAME_LENGTH, familyName } from './account.ts';

/** The name of the family. A touch turns the line into a field, and "Keep it" turns it back. */
export function FamilyName({ name, fixed }: { name: string; fixed: boolean }) {
  const t = useText();
  const shown = t.nickname(name);
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'wrong' | { error: unknown } | null>(null);
  const words =
    problem === 'wrong'
      ? t('account.manage.nameWrong', { max: FAMILY_NAME_LENGTH })
      : problem
        ? problemText(t, problem.error)
        : undefined;

  if (typed === null)
    return (
      <Row
        icon="tab-family"
        title={shown || t('account.manage.name')}
        text={shown ? t('account.manage.name') : undefined}
        end={
          fixed ? null : (
            <Icon name="sign-edit" size={26} color={colours.inkSoft} label={t('account.manage.nameChange')} />
          )
        }
        onPress={fixed ? undefined : () => setTyped(shown)}
        testID="account-name"
      />
    );

  const close = (): void => {
    setTyped(null);
    setProblem(null);
  };
  async function keep(text: string): Promise<void> {
    const next = familyName(text);
    if (next === null) return setProblem('wrong');
    // an invented name is stored in English: whoever leaves it as it is must not send its translation
    if (next === shown) return close();
    setBusy(true);
    try {
      await services.net.call('PATCH /v1/family', { body: { name: next } });
      await useSession.getState().refresh();
      close();
    } catch (error) {
      setProblem({ error });
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={styles.edit}>
      <TextField
        label={t('account.manage.name')}
        value={typed}
        onChangeText={(text) => {
          setTyped(text);
          setProblem(null);
        }}
        hint={t('account.manage.nameHint')}
        problem={words}
        autoFocus
        autoCapitalize="words"
        maxLength={FAMILY_NAME_LENGTH}
        returnKeyType="done"
        onSubmitEditing={() => void keep(typed)}
        testID="account-name-field"
      />
      <View style={styles.answers}>
        <Button label={t('common.button.cancel')} kind="quiet" onPress={close} disabled={busy} />
        <Button
          label={t('account.manage.nameKeep')}
          icon="sign-check"
          busy={busy}
          onPress={() => void keep(typed)}
          testID="account-name-keep"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  edit: { padding: SPACE.medium, gap: SPACE.small },
  answers: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: SPACE.small },
});
