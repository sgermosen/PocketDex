/** What the pages of the account share: one frame, one kind of note, and the two fields in which a grown-up types. */

import { PASSWORD_LENGTH } from '@game/core';
import type { Ref } from 'react';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { nav, useLeaveGuard } from '../../nav/index.ts';
import type { IconName, TextFieldHandle } from '../../ui/index.ts';
import {
  Card,
  colours,
  feel,
  glide,
  Icon,
  mix,
  Page,
  SPACE,
  TextField,
  TOUCH,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';

/** Less than this: the picture gets smaller, so that the words and the next step stand on the screen together. */
const LOW = 700;
export const useLow = (): boolean => useWindowDimensions().height < LOW;

export interface LeafProps {
  title: string;
  /** Goes to the page before, inside of this screen. null = "back" leaves the screen. */
  back: (() => void) | null;
  /** The picture on top, and below it the one thing that this page is about. */
  icon?: IconName;
  picture?: React.ReactNode;
  heading?: string;
  text?: string;
  /** Page so many of so many. */
  step?: { have: number; need: number };
  footer?: React.ReactNode;
  /** Little to read: it stands in the middle of the page and not at its upper edge. */
  middle?: boolean;
  children?: React.ReactNode;
}
/** One page of the account: calm paper, a picture, one thing at a time. The way back of the phone and the button do the same. */
export function Leaf({ title, back, icon, picture, heading, text, step, footer, middle = false, children }: LeafProps) {
  const { calm } = useTheme();
  const low = useLow();
  const there = useSharedValue(0);
  useEffect(() => {
    there.value = glide(1, calm, 'settle');
  }, [there, calm]);
  // not `entering`: in a browser that holds on to the width of the first moment, also when the window changes
  const comes = useAnimatedStyle(() => ({
    opacity: Math.min(1, there.value),
    transform: [{ translateY: calm ? 0 : (1 - there.value) * 18 }],
  }));
  useLeaveGuard(
    back &&
      (() => {
        back();
        return false;
      }),
  );
  return (
    <Page title={title} ground="paper" onBack={nav.back} footer={footer} testID="account">
      <Animated.View style={[styles.leaf, low && styles.tight, middle && styles.middle, comes]}>
        {step ? <Steps {...step} /> : null}
        {picture ?? (icon ? <Patch icon={icon} size={low ? 76 : 124} /> : null)}
        {heading ? (
          <View style={styles.words}>
            <Words kind="title" align="center">
              {heading}
            </Words>
            {text ? (
              <Words align="center" color="soft" style={styles.text}>
                {text}
              </Words>
            ) : null}
          </View>
        ) : null}
        {children}
      </Animated.View>
    </Page>
  );
}

/** Something drawn on a round piece of felt, as in a question. */
export function Patch({ icon, size }: { icon: IconName; size: number }) {
  const { accent } = useTheme();
  return (
    <View
      style={[
        styles.patch,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: mix(accent.face, colours.paperLight, 0.8),
          borderColor: mix(accent.face, colours.paper, 0.4),
        },
      ]}
    >
      <Icon name={icon} size={Math.round(size * 0.64)} />
    </View>
  );
}

function Steps({ have, need }: { have: number; need: number }) {
  const t = useText();
  const { accent } = useTheme();
  return (
    <View
      style={styles.steps}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('account.register.step', { have, need })}
    >
      {Array.from({ length: need }, (_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            i < have && { backgroundColor: accent.face, borderColor: accent.rim },
            i === have - 1 && styles.here,
          ]}
        />
      ))}
    </View>
  );
}

/** One calm sentence with its picture. `important`: a screen reader says it by itself. */
export function Note({ icon, text, important = false }: { icon: IconName; text: string; important?: boolean }) {
  return (
    <Card style={styles.note}>
      <Icon name={icon} size={30} color={colours.navy} />
      <Words style={styles.grow} {...(important ? { accessibilityLiveRegion: 'polite' as const } : {})}>
        {text}
      </Words>
    </Card>
  );
}

export interface Line {
  icon: IconName;
  text: string;
}
/** A short list with a picture for every line. */
export function Lines({ title, lines }: { title: string; lines: readonly Line[] }) {
  const low = useLow();
  return (
    <Card style={styles.lines}>
      <Words kind="heading">{title}</Words>
      {lines.map(({ icon, text }) => (
        <View key={text} style={styles.line} accessible accessibilityLabel={text}>
          <View style={low ? styles.smallSign : styles.sign}>
            <Icon name={icon} size={low ? 30 : 40} color={colours.navy} />
          </View>
          <Words style={styles.grow}>{text}</Words>
        </View>
      ))}
    </Card>
  );
}

// ---------------------------------------------------------------- fields

/** What belongs together lies on one piece of paper, like the lines of a letter. */
export const Paper = ({ children }: { children: React.ReactNode }) => <Card style={styles.sheet}>{children}</Card>;

type Input = Ref<TextFieldHandle>;
export interface FieldProps {
  value: string;
  onChange(value: string): void;
  problem?: string | undefined;
  /** The way of the keyboard: to the next field, or it tries to go on. */
  onSubmit?: (() => void) | undefined;
  autoFocus?: boolean;
  ref?: Input;
}

export function AddressField({ value, onChange, problem, onSubmit, autoFocus = false, ref }: FieldProps) {
  const t = useText();
  return (
    <TextField
      {...(ref ? { ref } : {})}
      label={t('account.field.email')}
      value={value}
      onChangeText={onChange}
      problem={problem}
      icon="sign-mail"
      keyboardType="email-address"
      autoCapitalize="none"
      autoComplete="email"
      textContentType="username"
      autoFocus={autoFocus}
      maxLength={254}
      returnKeyType="next"
      {...(onSubmit ? { onSubmitEditing: onSubmit } : {})}
      testID="account-email"
    />
  );
}

export interface PasswordFieldProps extends FieldProps {
  label?: string;
  hint?: string;
  /** new = the phone offers to make one and to remember it. */
  kind: 'new' | 'current';
}
/** Whoever types a long password on a small phone may look at it. */
export function PasswordField({ value, onChange, problem, onSubmit, label, hint, kind, ref }: PasswordFieldProps) {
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
  leaf: { alignItems: 'stretch', gap: SPACE.normal, flexGrow: 1 },
  middle: { justifyContent: 'center' },
  tight: { gap: SPACE.medium },
  words: { gap: SPACE.small, alignItems: 'center' },
  text: { maxWidth: 440 },
  patch: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderStyle: 'dashed' },
  steps: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: SPACE.small },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colours.paperEdge },
  here: { width: 28 },
  note: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  sheet: { gap: SPACE.medium, paddingVertical: SPACE.normal },
  lines: { gap: SPACE.medium },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  sign: { width: 44, alignItems: 'center' },
  smallSign: { width: 34, alignItems: 'center' },
  grow: { flex: 1, minWidth: 0 },
  eye: {
    width: TOUCH - 8,
    height: TOUCH - 8,
    marginRight: -SPACE.small,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
