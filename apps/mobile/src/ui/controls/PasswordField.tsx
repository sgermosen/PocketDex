import { PASSWORD_LENGTH } from '@game/core';
import type { Ref } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { feel } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import { useText } from '../text/useText.ts';
import { colours } from '../theme/colours.ts';
import { SPACE, TOUCH } from '../theme/tokens.ts';
import type { TextFieldHandle } from './TextField.tsx';
import { TextField } from './TextField.tsx';

export interface PasswordFieldProps {
  value: string;
  onChange(value: string): void;
  /** Left out: *Password*. */
  label?: string;
  hint?: string;
  problem?: string | undefined;
  /** new = the phone offers to make one and to remember it. */
  kind: 'new' | 'current';
  /** The way of the keyboard: it tries to go on. */
  onSubmit?: (() => void) | undefined;
  ref?: Ref<TextFieldHandle>;
}
/** The password of the account. Whoever types a long one on a small phone may look at it. */
export function PasswordField({ value, onChange, label, hint, problem, kind, onSubmit, ref }: PasswordFieldProps) {
  const t = useText();
  const [open, setOpen] = useState(false);
  return (
    <TextField
      {...(ref ? { ref } : {})}
      label={label ?? t('account.field.password')}
      value={value}
      onChangeText={onChange}
      problem={problem}
      {...(hint ? { hint } : {})}
      icon="sign-lock"
      secureTextEntry={!open}
      autoCapitalize="none"
      autoComplete={kind === 'new' ? 'new-password' : 'current-password'}
      textContentType={kind === 'new' ? 'newPassword' : 'password'}
      maxLength={PASSWORD_LENGTH.max}
      returnKeyType="done"
      {...(onSubmit ? { onSubmitEditing: onSubmit } : {})}
      end={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(open ? 'account.field.hide' : 'account.field.show')}
          onPress={() => {
            feel.tap();
            setOpen(!open);
          }}
          style={styles.eye}
          testID="account-eye"
        >
          <Icon name={open ? 'sign-eye-off' : 'sign-eye'} size={28} color={colours.inkSoft} />
        </Pressable>
      }
      testID="account-password"
    />
  );
}

const styles = StyleSheet.create({
  eye: {
    width: TOUCH - 8,
    height: TOUCH - 8,
    marginRight: -SPACE.small,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
