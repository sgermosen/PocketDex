import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { codeFromLink, familyCode } from '../../nav/index.ts';
import { ScanWindow } from '../../services/scanner/index.ts';
import { feel, SPACE, TextField, useText } from '../../ui/index.ts';
import { strayLetter } from './pairing.ts';
import { Leaf, wayToPhones } from './parts.tsx';

export interface ReadCodeProps {
  /** One sentence for whoever comes back: nothing was lost. */
  text?: string;
  back: (() => void) | null;
  /** A code that looks right. Nobody has joined anything yet. */
  onCode(code: string): void;
  children?: React.ReactNode;
}

/** The code of the other phone, by camera or by hand. Both ways are on one page: whoever has no camera sees at once that it works without. */
export function ReadCode({ text, back, onCode, children }: ReadCodeProps) {
  const t = useText();
  const [typed, setTyped] = useState('');
  /** The camera has read something else: a code of a friend, or the one on a box of cereals. */
  const [strange, setStrange] = useState(false);
  const stray = strayLetter(typed);
  const hint = strange
    ? t('pairing.join.different', { phones: t('parents.door.phones.title') })
    : t('pairing.join.hint');
  useEffect(() => {
    if (strange) AccessibilityInfo.announceForAccessibility(hint);
  }, [strange, hint]);

  const scanned = (seen: string): void => {
    const code = codeFromLink(seen);
    if (code) {
      feel.success();
      onCode(code);
    } else if (!strange) {
      feel.softNo();
      setStrange(true);
    }
  };
  const write = (letters: string): void => {
    setTyped(letters);
    const code = familyCode(letters);
    if (!code) return;
    feel.tap();
    onCode(code);
  };

  return (
    <Leaf
      title={t('pairing.join.title')}
      back={back}
      heading={t('pairing.join.look')}
      text={text ?? t('pairing.join.where', wayToPhones(t))}
      testID="pairing-read"
    >
      <ScanWindow hint={hint} onCode={scanned} />
      <View style={styles.type}>
        <TextField
          label={t('pairing.join.type')}
          icon="sign-code"
          value={typed}
          onChangeText={write}
          problem={stray ? t('pairing.join.stray', { letter: stray }) : undefined}
          autoCapitalize="characters"
          autoComplete="off"
          // the only keyboard of Android that offers no words
          keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'}
          maxLength={LONGEST}
          returnKeyType="done"
          testID="pairing-typed"
        />
      </View>
      {children}
    </Leaf>
  );
}
/** Eight letters, and room for whoever writes a space or a dash between them. */
const LONGEST = 12;

const styles = StyleSheet.create({
  type: { paddingTop: SPACE.small },
});
