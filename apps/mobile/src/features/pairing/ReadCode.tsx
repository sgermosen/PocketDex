import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { codeFromLink, familyCode } from '../../nav/index.ts';
import { ScanWindow } from '../../services/scanner/index.ts';
import { Button, feel, SPACE, TextField, useText } from '../../ui/index.ts';
import { strayLetter } from './pairing.ts';
import { Leaf, useRoomFor, wayToPhones } from './parts.tsx';

export interface ReadCodeProps {
  /** This phone sat at the table before: nothing on it was lost. */
  again?: boolean;
  back: (() => void) | null;
  /** Somebody types. It is remembered outside: whoever has typed a wrong code types the next one, too. */
  byHand: boolean;
  onByHand(byHand: boolean): void;
  /** A code that looks right. Nobody has joined anything yet. */
  onCode(code: string): void;
  children?: React.ReactNode;
}

/**
 * The code of the other phone, by camera or by hand. Both ways are on one page: whoever has no camera sees at once that it works without.
 * A small phone has room for one of them, and a button leads to the other one.
 */
export function ReadCode({ again = false, back, byHand, onByHand, onCode, children }: ReadCodeProps) {
  const t = useText();
  const { low, high, crowded } = useRoomFor();
  const way = wayToPhones(t);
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

  const only = low ? (byHand ? 'hand' : 'camera') : null;
  // beside the window of the camera one sentence says both, so that the window has room
  const where = only === 'camera' ? 'pairing.join.whereInShort' : 'pairing.join.where';
  // half of it would lie below the edge there. With large letters it would fill the screen from below, and it is better to scroll
  const atEdge = only === 'camera' && !crowded;
  return (
    <Leaf
      title={t('pairing.join.title')}
      back={only === 'hand' ? () => onByHand(false) : back}
      top={!high && only !== 'hand'}
      heading={only === 'camera' ? undefined : t('pairing.join.look')}
      text={t(again && only !== 'hand' ? 'pairing.join.again' : where, way)}
      footer={
        only === 'camera' ? (
          <>
            <Button
              label={t('pairing.join.type')}
              icon="sign-edit"
              kind="secondary"
              wide
              onPress={() => onByHand(true)}
              testID="pairing-type"
            />
            {atEdge ? children : null}
          </>
        ) : undefined
      }
      testID="pairing-read"
    >
      {only === 'hand' ? null : <ScanWindow hint={hint} onCode={scanned} />}
      {only === 'camera' ? null : (
        // in a browser the keyboard makes the window itself smaller, and nobody takes away a field in which somebody types
        <View style={styles.type} onFocus={() => onByHand(true)}>
          <TextField
            label={t(only === 'hand' ? 'pairing.join.letters' : 'pairing.join.type')}
            icon="sign-code"
            value={typed}
            onChangeText={write}
            problem={stray ? t('pairing.join.stray', { letter: stray }) : undefined}
            autoCapitalize="characters"
            autoComplete="off"
            autoFocus={only === 'hand'}
            // the only keyboard of Android that offers no words
            keyboardType={Platform.OS === 'android' ? 'visible-password' : 'default'}
            maxLength={LONGEST}
            returnKeyType="done"
            testID="pairing-typed"
          />
        </View>
      )}
      {atEdge ? null : children}
    </Leaf>
  );
}
/** Eight letters, and room for whoever writes a space or a dash between them. */
const LONGEST = 12;

const styles = StyleSheet.create({
  type: { paddingTop: SPACE.small },
});
