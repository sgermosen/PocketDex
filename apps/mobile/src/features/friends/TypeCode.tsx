import { useState } from 'react';
import { useWayBack } from '../../nav/index.ts';
import { Button, feel, Page, TextField, useText } from '../../ui/index.ts';
import { readCode } from './friends.ts';

export interface TypeCodeProps {
  busy: boolean;
  /** Why the last code did not work. */
  note: string | null;
  letter(text: string): void;
  clear(): void;
  onBack(): void;
}
/** For a camera that is broken, and for a grandmother on the telephone. */
export function TypeCode({ busy, note, letter, clear, onBack }: TypeCodeProps) {
  const t = useText();
  const [code, setCode] = useState('');
  const [short, setShort] = useState(false);
  useWayBack(onBack);
  const send = (): void => {
    if (readCode(code)) return letter(code);
    feel.softNo();
    setShort(true);
  };
  const problem = short ? t('friends.find.short') : (note ?? undefined);
  return (
    <Page
      title={t('friends.find.title')}
      icon="friends"
      onBack={onBack}
      testID="typing"
      footer={
        <Button
          label={t('friends.find.send')}
          icon="envelope"
          size="big"
          wide
          busy={busy}
          onPress={send}
          testID="send"
        />
      }
    >
      <TextField
        label={t('friends.find.field')}
        hint={t('friends.find.short')}
        problem={problem}
        icon="sign-code"
        value={code}
        onChangeText={(text) => {
          setCode(text);
          setShort(false);
          clear();
        }}
        maxLength={12}
        autoCapitalize="characters"
        autoComplete="off"
        autoFocus
        returnKeyType="send"
        onSubmitEditing={send}
        testID="code"
      />
    </Page>
  );
}
