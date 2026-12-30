import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { codeFromLink, familyCode } from '../../nav/index.ts';
import { ScanWindow } from '../../services/scanner/index.ts';
import { Button, feel, SPACE, TextField, useText } from '../../ui/index.ts';
import { LETTERS, lettersIn, strayLetter } from './pairing.ts';
import { Leaf, useRoomFor, wayToPhones } from './parts.tsx';

export interface ReadCodeProps {
  /** This phone sat at the table before: nothing on it was lost. */
  again?: boolean;
  back: (() => void) | null;
  /** Somebody types. It is remembered outside: whoever has typed a wrong code types the next one, too. */
  byHand: boolean;
  onByHand(byHand: boolean): void;
  /** The letters in the field. Remembered outside as well: whoever has misread one of them corrects this one, and not all eight. */
  typed: string;
  onTyped(typed: string): void;
  /** The server has said no to this one. The camera often still points at it, and only a few wrong tries are free. */
  refused?: string | null;
  /** A code that looks right. Nobody has joined anything yet. */
  onCode(code: string): void;
  children?: React.ReactNode;
}

/**
 * The code of the other phone, by camera or by hand. Both ways are on one page: whoever has no camera sees at once that it works without.
 * A small phone has room for one of them, and a button leads to the other one.
 */
export function ReadCode({
  again = false,
  back,
  byHand,
  onByHand,
  typed,
  onTyped,
  refused = null,
  onCode,
  children,
}: ReadCodeProps) {
  const t = useText();
  const { low, high, crowded } = useRoomFor();
  const way = wayToPhones(t);
  /** The camera has read something that does not help: a code of a friend, the one on a box of cereals, or the refused one once more. */
  const [useless, setUseless] = useState<'different' | 'same' | null>(null);
  const hint = t(`pairing.join.${useless ?? 'hint'}`, { phones: t('parents.door.phones.title') });
  useEffect(() => {
    if (useless) AccessibilityInfo.announceForAccessibility(hint);
  }, [useless, hint]);

  const scanned = (seen: string): void => {
    const code = codeFromLink(seen);
    if (code && code !== refused) {
      feel.success();
      onCode(code);
      return;
    }
    const why = code ? 'same' : 'different';
    if (useless !== why) feel.softNo();
    setUseless(why);
  };

  const code = familyCode(typed);
  const isNew = code !== null && code !== refused;
  /** Somebody has put the keyboard away: these are all letters. */
  const [isAll, setIsAll] = useState(false);
  const stray = strayLetter(typed);
  const count = lettersIn(typed);
  const problem = stray
    ? t('pairing.join.stray', { letter: stray })
    : count > LETTERS || (isAll && count > 0 && count < LETTERS)
      ? t('pairing.join.count', { count })
      : code && !isNew
        ? t('pairing.join.wrong')
        : undefined;
  const write = (letters: string): void => {
    onTyped(letters);
    setIsAll(false);
    const next = familyCode(letters);
    if (!next || next === refused) return;
    feel.tap();
    onCode(next);
  };
  const finish = (): void => {
    if (isNew) onCode(code);
    else setIsAll(true);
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
        ) : isNew ? (
          // the last letter has led on already. Whoever comes back finds the whole code here, and goes on with one touch
          <Button label={t('common.button.next')} icon="sign-next" size="big" wide onPress={finish} testID="next" />
        ) : undefined
      }
      state={only ?? 'both'}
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
            onSubmitEditing={finish}
            problem={problem}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect={false}
            selectTextOnFocus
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
