import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Button } from '../controls/Button.tsx';
import { Toy } from '../controls/Toy.tsx';
import { Icon } from '../icons/Icon.tsx';
import { useText } from '../text/useText.ts';
import { Words } from '../text/Words.tsx';
import { colours, vinyl } from '../theme/colours.ts';
import { Ink, ThemeProvider, useTheme } from '../theme/theme.tsx';
import { ROUND, SHADOW, SPACE } from '../theme/tokens.ts';

export interface ParentGateProps {
  title: string;
  /** What the grown-up is about to allow, in plain words. */
  reason: string;
  /** The question, for example two numbers written as words. */
  question: string;
  /** Changes after a wrong answer: the paper shakes its head and the digits are empty again. */
  round: number;
  /** Shown instead of the keys while they rest. */
  resting?: string | undefined;
  onAnswer: (value: number) => void;
  onCancel: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
const LONGEST = 4;
const KEY = { ...vinyl(colours.paperLight), light: '#ffffff', shade: '#e4e1ec', lip: '#c9c4d6', rim: '#8b84a3', on: colours.ink };

/** The look of the question that only a grown-up can answer. Calm paper, a teacup, no reward. Rules and numbers come from outside. */
export function ParentGate(props: ParentGateProps) {
  return (
    <ThemeProvider grownUp>
      <Gate {...props} />
    </ThemeProvider>
  );
}

function Gate({ title, reason, question, round, resting, onAnswer, onCancel }: ParentGateProps) {
  const { calm } = useTheme();
  const t = useText();
  const [digits, setDigits] = useState('');
  const shake = useSharedValue(0);
  useEffect(() => {
    setDigits('');
    if (round > 0 && !calm) shake.value = withSequence(withTiming(1, { duration: 70 }), withTiming(-1, { duration: 90 }), withTiming(0.6, { duration: 80 }), withTiming(0, { duration: 90 }));
  }, [round, calm, shake]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value * 9 }] }));
  const type = (key: string): void => setDigits((now) => (now.length < LONGEST ? now + key : now));

  return (
    <View style={styles.middle} testID="parent-gate" accessibilityViewIsModal>
      <Animated.View style={[styles.card, move]}>
        <Ink value={colours.ink}>
          <View style={styles.head}>
            <Icon name="parents" size={52} />
            <View style={styles.words}>
              <Words kind="heading">{title}</Words>
              <Words kind="body" color="soft">
                {reason}
              </Words>
            </View>
          </View>
          <View style={styles.question}>
            <Words kind="strong" align="center">
              {question}
            </Words>
            <View style={styles.answer} accessibilityLabel={digits || '-'}>
              <Words kind="title" align="center">
                {digits || ' '}
              </Words>
            </View>
          </View>
          {resting ? (
            <View style={styles.rest}>
              <Icon name="sign-clock" size={28} />
              <Words kind="body" align="center">
                {resting}
              </Words>
            </View>
          ) : (
            <View style={styles.keys}>
              {KEYS.map((key) => (
                <Key key={key} label={key} onPress={() => type(key)}>
                  <Words kind="title">{key}</Words>
                </Key>
              ))}
              <Key label={t('common.button.remove')} onPress={() => setDigits((now) => now.slice(0, -1))}>
                <Icon name="sign-left" size={26} />
              </Key>
              <Key label="0" onPress={() => type('0')}>
                <Words kind="title">0</Words>
              </Key>
              <Key label={t('common.button.ok')} main disabled={!digits} onPress={() => onAnswer(Number(digits))}>
                <Icon name="sign-check" size={28} />
              </Key>
            </View>
          )}
          <Button label={t('common.button.cancel')} kind="quiet" onPress={onCancel} feeling="back" testID="parent-gate-cancel" />
        </Ink>
      </Animated.View>
    </View>
  );
}

const Key = ({ label, onPress, main = false, disabled = false, children }: { label: string; onPress: () => void; main?: boolean; disabled?: boolean; children: React.ReactNode }) => (
  <Toy label={label} onPress={onPress} colour={main ? vinyl(colours.navy) : KEY} round={16} thick={4} disabled={disabled} style={styles.key} testID={`key-${label}`}>
    {children}
  </Toy>
);

const styles = StyleSheet.create({
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACE.normal },
  card: { width: '100%', maxWidth: 400, padding: SPACE.large, gap: SPACE.normal, backgroundColor: colours.paper, borderRadius: ROUND.large, borderWidth: 2, borderColor: colours.paperEdge, boxShadow: SHADOW.float },
  head: { flexDirection: 'row', gap: SPACE.medium, alignItems: 'center' },
  words: { flex: 1 },
  question: { gap: SPACE.small, padding: SPACE.medium, borderRadius: ROUND.medium, backgroundColor: colours.paperLight, borderWidth: 1.5, borderColor: colours.paperEdge },
  answer: { alignSelf: 'center', minWidth: 130, borderBottomWidth: 3, borderColor: colours.navy },
  rest: { alignItems: 'center', gap: SPACE.small, padding: SPACE.large },
  keys: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACE.small },
  key: { width: '30%', height: 60 },
});
