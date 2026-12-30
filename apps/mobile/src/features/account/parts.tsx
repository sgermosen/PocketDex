/** What the pages of the account share: one frame, one kind of note, and the field for an address. */
import type { Ref } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav, useLeaveGuard } from '../../nav/index.ts';
import type { IconName, LeafProps as PaperProps, TextFieldHandle } from '../../ui/index.ts';
import { Card, colours, Icon, Leaf as PaperLeaf, SPACE, TextField, useText, useTheme, Words } from '../../ui/index.ts';

/** Less than this: the picture gets smaller, so that the words and the next step stand on the screen together. */
const LOW = 700;
export const useLow = (): boolean => useWindowDimensions().height < LOW;

export interface LeafProps extends Omit<PaperProps, 'onBack' | 'above' | 'testID'> {
  /** Goes to the page before, inside of this screen. null = "back" leaves the screen. */
  back: (() => void) | null;
  /** Page so many of so many. */
  step?: { have: number; need: number };
}
/** One page of the account. The way back of the phone and the button do the same. */
export function Leaf({ back, step, ...leaf }: LeafProps) {
  useLeaveGuard(
    back &&
      (() => {
        back();
        return false;
      }),
  );
  return <PaperLeaf {...leaf} onBack={nav.back} above={step ? <Steps {...step} /> : null} testID="account" />;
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

export interface NoteProps {
  icon: IconName;
  text: string;
  /** A screen reader says it by itself. */
  important?: boolean;
  /** It lies on a piece of paper already. */
  flat?: boolean;
}
/** One calm sentence with its picture. */
export function Note({ icon, text, important = false, flat = false }: NoteProps) {
  const Around = flat ? View : Card;
  return (
    <Around style={styles.note}>
      <Icon name={icon} size={30} color={colours.navy} />
      <Words style={styles.grow} {...(important ? { accessibilityLiveRegion: 'polite' as const } : {})}>
        {text}
      </Words>
    </Around>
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

const styles = StyleSheet.create({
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
});
