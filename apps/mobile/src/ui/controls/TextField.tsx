import type { ComponentRef, Ref } from 'react';
import { useEffect, useId, useRef, useState } from 'react';
import type { TextInputProps } from 'react-native';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { useTyping } from '../keyboard.ts';
import { Live } from '../text/Live.tsx';
// a phone has another file for this, so the import has no ending
import { useLetters } from '../text/letters';
import { Words } from '../text/Words.tsx';
import { colours } from '../theme/colours.ts';
import { SHADOW, SPACE, TOUCH } from '../theme/tokens.ts';
import { TYPE } from '../theme/type.ts';

/** For the way to the next field: const second = useRef<TextFieldHandle>(null). Features do not know the field of React Native. */
export type TextFieldHandle = ComponentRef<typeof TextInput>;

export interface TextFieldProps
  extends Pick<
    TextInputProps,
    | 'value'
    | 'onChangeText'
    | 'autoCapitalize'
    | 'autoComplete'
    | 'autoCorrect'
    | 'keyboardType'
    | 'secureTextEntry'
    | 'maxLength'
    | 'onSubmitEditing'
    | 'returnKeyType'
    | 'selectTextOnFocus'
    | 'textContentType'
    | 'autoFocus'
    | 'testID'
  > {
  label: string;
  hint?: string;
  /** What is not right yet, as a friendly sentence. */
  problem?: string | undefined;
  icon?: IconName;
  /** Something small to touch inside of the box, at its end: the eye that shows a password. */
  end?: React.ReactNode;
  /** For the way to the next field: returnKeyType="next" on the first one, and its onSubmitEditing calls focus() on the second one. */
  ref?: Ref<TextFieldHandle>;
}

/**
 * Only for grown-ups. Children choose names from lists and hold codes in front of the camera; where a code can be typed
 * as well, the question for the grown-up comes first. That is why this field looks like a form and not like a toy.
 */
export function TextField({ label, hint, problem, icon, end, ref, ...input }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const id = useId();
  const { asked, ours } = useLetters(GROWS);
  const typing = useTyping();
  const field = useRef<ComponentRef<typeof View>>(null);
  const note = problem ?? hint;

  useEffect(() => {
    const box = field.current;
    if (!focused || !box) return;
    typing?.here(box);
    return () => typing?.over(box);
  }, [focused, typing]);

  return (
    <View ref={field} style={styles.field}>
      <Words kind="label" nativeID={id}>
        {label}
      </Words>
      <View style={[styles.box, focused && styles.focused, problem ? styles.wrong : null]}>
        {icon ? <Icon name={icon} size={24} color={colours.inkSoft} /> : null}
        <TextInput
          {...input}
          {...(ref ? { ref } : {})}
          // the keyboard stays where it is on the way to the next field
          submitBehavior={input.returnKeyType === 'next' ? 'submit' : 'blurAndSubmit'}
          accessibilityLabel={label}
          accessibilityLabelledBy={id}
          {...(note ? { accessibilityHint: note } : {})}
          allowFontScaling={!ours}
          maxFontSizeMultiplier={GROWS}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholderTextColor={colours.inkFaint}
          selectionColor={colours.navy}
          style={[styles.input, NO_RING, { fontSize: ours ? LETTERS * asked : LETTERS }]}
        />
        {end}
      </View>
      {/* it is there before there is a problem: Android is silent about a place that appears together with its words */}
      <Live says={problem ?? null} style={problem ? styles.note : styles.nothing}>
        {problem ? (
          <>
            <Icon name="sign-careful" size={20} color={colours.careful} />
            <Words kind="label" color="ink" style={styles.grow}>
              {problem}
            </Words>
          </>
        ) : null}
      </Live>
      {hint && !problem ? (
        <Words kind="label" color="soft">
          {hint}
        </Words>
      ) : null}
    </View>
  );
}

/** Points between the name, the box and what stands below it. */
const BETWEEN = 6;
const LETTERS = 18;
const GROWS = 1.5;
/** A browser would draw a ring of its own into our box. */
const NO_RING = Platform.OS === 'web' ? { outlineStyle: 'none' as 'solid' } : null;
const styles = StyleSheet.create({
  field: { gap: BETWEEN, alignSelf: 'stretch' },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.small,
    minHeight: TOUCH,
    paddingHorizontal: SPACE.medium,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.pressedIn,
  },
  focused: { borderColor: colours.navy },
  wrong: { borderColor: colours.careful },
  input: {
    flex: 1,
    // otherwise it is never narrower than twenty letters, and pushes out what stands behind it
    minWidth: 0,
    minHeight: TOUCH - 4,
    color: colours.ink,
    fontFamily: TYPE.body.fontFamily,
    paddingVertical: 0,
    outlineWidth: 0,
  },
  note: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  nothing: { marginTop: -BETWEEN },
  grow: { flex: 1 },
});
