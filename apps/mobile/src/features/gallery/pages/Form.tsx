/** Where grown-ups type: on a page, in a sheet and in a question. All three make room for the keyboard by themselves. */
import type { ComponentRef } from 'react';
import { useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../../nav/index.ts';
import { ask, Button, Page, SPACE, TextField, Words } from '../../../ui/index.ts';

const ABOUT =
  'Whoever types sees the whole field with its note, and the next step. The page, the sheet and the question see to it.';
const LONG_ENOUGH = 12;

function Fields() {
  const [mail, setMail] = useState('');
  const [password, setPassword] = useState('');
  const second = useRef<ComponentRef<typeof TextInput>>(null);
  const short = password.length > 0 && password.length < LONG_ENOUGH;
  return (
    <View style={styles.fields}>
      <TextField
        label="E-mail"
        value={mail}
        onChangeText={setMail}
        icon="sign-mail"
        hint="We only write when it matters."
        keyboardType="email-address"
        autoCapitalize="none"
        returnKeyType="next"
        onSubmitEditing={() => second.current?.focus()}
        testID="form-mail"
      />
      <TextField
        ref={second}
        label="Password"
        value={password}
        onChangeText={setPassword}
        icon="sign-lock"
        secureTextEntry
        {...(short ? { problem: 'At least 12 characters. Three words that make you laugh are easy to remember.' } : {})}
        testID="form-password"
      />
    </View>
  );
}

function FormSheet() {
  return (
    <Page title="Open an account" onBack={nav.back} backSign="close" footer={<Button label="Go on" size="big" wide />}>
      <Fields />
    </Page>
  );
}

const inQuestion = (): Promise<boolean> =>
  ask({
    title: 'What does the letter say?',
    text: 'The code is in the e-mail that we have just sent.',
    picture: <CodeField />,
    yes: { label: 'That is it', icon: 'sign-check' },
    no: true,
    grownUp: true,
  });
function CodeField() {
  const [code, setCode] = useState('');
  return (
    <TextField
      label="Code"
      value={code}
      onChangeText={setCode}
      hint="Six letters and numbers."
      autoCapitalize="characters"
      testID="form-code"
    />
  );
}

export function Form() {
  return (
    <Page
      title="Open an account"
      icon="parents"
      ground="paper"
      onBack={nav.back}
      footer={<Button label="Go on" size="big" wide testID="form-next" />}
      testID="form"
    >
      <Words color="soft">{ABOUT}</Words>
      <View style={styles.ways}>
        <Button label="In a sheet" kind="secondary" onPress={() => nav.tray(FormSheet)} />
        <Button label="In a question" kind="secondary" onPress={() => void inQuestion()} />
      </View>
      <Fields />
    </Page>
  );
}

const styles = StyleSheet.create({
  fields: { gap: SPACE.normal },
  ways: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.small },
});
