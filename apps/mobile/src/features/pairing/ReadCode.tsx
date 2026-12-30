import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { codeFromLink, familyCode } from '../../nav/index.ts';
import { ScanWindow } from '../../services/scanner/index.ts';
import { Button, feel, SPACE, TextField, useText } from '../../ui/index.ts';
import { LETTERS, lettersIn, strayLetter } from './pairing.ts';
import { Leaf, useRoomFor, wayToPhones } from './parts.tsx';

/** A code that has led on, and somebody has come back from there. */
export interface LastCode {
  code: string;
  /** The server has said no to it, and only a few wrong tries are free. */
  refused: boolean;
}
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
  /** The camera often still points at it. It leads on again when a finger says so and not by itself: otherwise "back" would lead nowhere. */
  last: LastCode | null;
  /** A code that looks right. Nobody has joined anything yet. */
  onCode(code: string): void;
  children?: React.ReactNode;
}

/** So much height do the window, the field and the button for the code from before need. Below the edge nobody would look for any of them. */
const BOTH = 804;
/** The same with the way of somebody who has an account already. */
const ALL = 880;

/**
 * The code of the other phone, by camera or by hand. Both ways are on one page: whoever has no camera sees at once that it works without.
 * Most phones have room for one of them, and a button leads to the other one.
 */
export function ReadCode({
  again = false,
  back,
  byHand,
  onByHand,
  typed,
  onTyped,
  last,
  onCode,
  children,
}: ReadCodeProps) {
  const t = useText();
  const { free, high, crowded } = useRoomFor();
  const way = wayToPhones(t);
  /** The camera has read something that does not lead on: the code of a friend or the one on a box of cereals, or the last one once more. */
  const [sight, setSight] = useState<'different' | 'refused' | 'before' | null>(null);
  const said = sight ? t(`pairing.join.${sight}`, { phones: t('parents.door.phones.title') }) : undefined;
  useEffect(() => {
    if (said) AccessibilityInfo.announceForAccessibility(said);
  }, [said]);

  const scanned = (seen: string): void => {
    const code = codeFromLink(seen);
    if (code && code !== last?.code) {
      feel.success();
      setSight(null);
      onTyped('');
      onCode(code);
      return;
    }
    const what = !code ? 'different' : last?.refused ? 'refused' : 'before';
    if (what === sight) return;
    if (what === 'before') feel.tap();
    else feel.softNo();
    setSight(what);
  };

  const refused = last?.refused ? last.code : null;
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
    setSight(null);
    const next = familyCode(letters);
    if (!next || next === refused) return;
    feel.tap();
    onCode(next);
  };
  const finish = (): void => {
    if (isNew) onCode(code);
    else setIsAll(true);
  };

  const only = high || free >= (children ? ALL : BOTH) ? null : byHand ? 'hand' : 'camera';
  // beside the window of the camera one sentence says both, so that the window has room
  const where = only === 'camera' ? 'pairing.join.whereInShort' : 'pairing.join.where';
  // whoever comes back has read that nothing was lost, and on a small phone it would push away what the camera has seen
  const comforts = again && !last && only !== 'hand';
  // a whole code is there. The first time it has led on by itself, and whoever comes back goes on with one touch
  const seen = only !== 'hand' && sight === 'before' ? last?.code : undefined;
  const written = only !== 'camera' && isNew ? code : undefined;
  const ready = seen ?? written;
  // not a big one: whoever comes back often looks for another way, and it stands right beside this button
  const next = ready ? (
    <Button label={t('common.button.next')} icon="sign-next" wide onPress={() => onCode(ready)} testID="next" />
  ) : null;
  /** One of three has to wait below the others, and it is this one: the camera has just shown that it works. */
  const waits = next !== null && !!children;
  const type =
    only === 'camera' ? (
      <Button
        label={t('pairing.join.type')}
        icon="sign-edit"
        kind={waits ? 'quiet' : 'secondary'}
        wide={!waits}
        onPress={() => onByHand(true)}
        testID="pairing-type"
      />
    ) : null;
  // the lower edge has room for two of them. With large letters for one: they would fill the screen from below, and it is better to scroll
  const first = next ?? type;
  const second = next && !waits ? type : children;
  const third = waits ? type : null;
  const atEdge = only === 'camera' && !crowded;
  return (
    <Leaf
      title={t('pairing.join.title')}
      back={only === 'hand' ? () => onByHand(false) : back}
      top={!high && only !== 'hand'}
      heading={only === 'camera' ? undefined : t('pairing.join.look')}
      text={t(comforts ? 'pairing.join.again' : where, way)}
      footer={
        first ? (
          <>
            {first}
            {atEdge ? second : null}
          </>
        ) : undefined
      }
      state={`${only} ${seen}`}
      testID="pairing-read"
    >
      {only === 'hand' ? null : <ScanWindow hint={t('pairing.join.hint')} said={said} onCode={scanned} />}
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
      {atEdge ? null : second}
      {third}
    </Leaf>
  );
}
/** Eight letters, and room for whoever writes a space or a dash between them. */
const LONGEST = 12;

const styles = StyleSheet.create({
  type: { paddingTop: SPACE.small },
});
