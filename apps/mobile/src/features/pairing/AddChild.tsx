import type { CreateKidRequest, MemberInfo } from '@game/core';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import { Button, FIGURES, glide, KeeperMedallion, SPACE, useText, useTheme, Words } from '../../ui/index.ts';
import { FigureCard } from './Answers.tsx';
import type { Adding } from './adding.ts';
import { createAdding } from './adding.ts';
import { Consent } from './Consent.tsx';
import type { KidBand } from './pairing.ts';
import { childrenOf, freeName, randomLook } from './pairing.ts';
import { Leaf, useRoomFor } from './parts.tsx';

export interface AddChildProps {
  onAdded(child: MemberInfo): void;
  /** back = somebody went back; notNow = the grown-up has said no, and the child plays without an account. */
  onLeave(why: 'back' | 'notNow'): void;
}

const toSeed = (): number => Math.floor(Math.random() * 2 ** 31);
const BANDS: readonly KidBand[] = ['little', 'kid', 'tween'];

/** A new chair: how old, which name and face, and then the yes of a grown-up. Before that yes nothing leaves this phone. */
export function AddChild({ onAdded, onLeave }: AddChildProps) {
  const t = useText();
  const [page, setPage] = useState<'age' | 'face' | 'consent'>('age');
  const [ageBand, setAgeBand] = useState<KidBand>('kid');
  const family = useSession((s) => s.family);
  const taken = useMemo(() => new Set(family?.members.map((one) => one.nickname)), [family]);
  const [name, setName] = useState(() => freeName(toSeed(), taken));
  const [seed, setSeed] = useState(toSeed);
  const avatar = useMemo(() => randomLook(seed, ageBand), [seed, ageBand]);
  const [adding] = useState<Adding>(() =>
    createAdding({
      post: (kid: CreateKidRequest) => services.net.call('POST /v1/family/kids', { body: kid }),
      refresh: () => useSession.getState().refresh(),
      children: () => childrenOf(useSession.getState().family),
    }),
  );

  if (page === 'age')
    return (
      <Leaf
        title={t('pairing.who.add')}
        back={() => onLeave('back')}
        heading={t('pairing.child.age')}
        text={t('pairing.child.ageText')}
        testID="pairing-age"
      >
        {BANDS.map((band) => (
          <FigureCard
            key={band}
            looks={[FIGURES[band].look]}
            colour={FIGURES[band].colour}
            title={t(`common.ageBand.${band}`)}
            text={t(`pairing.child.${band}`)}
            onPress={() => {
              setAgeBand(band);
              setPage('face');
            }}
            testID={`pairing-age-${band}`}
          />
        ))}
      </Leaf>
    );
  if (page === 'face')
    return (
      <NameAndFace
        name={name}
        avatar={avatar}
        onOtherName={() => setName(freeName(toSeed(), new Set([...taken, name])))}
        onOtherFace={() => setSeed(toSeed())}
        onBack={() => setPage('age')}
        onNext={() => setPage('consent')}
      />
    );
  return (
    <Consent
      child={{ nickname: name, ageBand, avatar }}
      add={adding.add}
      // the answer to a yes got lost, so the child may sit at the table already: the list knows
      back={() => (adding.isUnsure() ? onLeave('back') : setPage('face'))}
      onAdded={onAdded}
      onNotNow={() => onLeave('notNow')}
    />
  );
}

interface NameAndFaceProps {
  name: string;
  avatar: MemberInfo['avatar'];
  onOtherName(): void;
  onOtherFace(): void;
  onBack(): void;
  onNext(): void;
}
/** Two dice. The child is not here and chooses again on the own phone, so this has to be quick and not perfect. */
function NameAndFace({ name, avatar, onOtherName, onOtherFace, onBack, onNext }: NameAndFaceProps) {
  const t = useText();
  const { low, high } = useRoomFor();
  const shown = t.nickname(name);
  const roll = (what: () => void) => (): void => {
    services.audio.play('sticker-press');
    what();
  };
  return (
    <Leaf
      title={t('pairing.who.add')}
      back={onBack}
      heading={t('pairing.child.name')}
      text={t('pairing.child.nameText')}
      footer={
        <Button label={t('common.button.next')} icon="sign-next" size="big" wide onPress={onNext} testID="next" />
      }
      testID="pairing-face"
    >
      <View style={[styles.child, low && styles.close]}>
        <Hop when={avatar}>
          <KeeperMedallion avatar={avatar} size={low ? 92 : high ? 200 : 140} label={shown} />
        </Hop>
        <Hop when={name}>
          <Words kind="title" align="center" accessibilityLiveRegion="polite" testID="pairing-name">
            {shown}
          </Words>
        </Hop>
      </View>
      <View style={styles.dice}>
        <Button
          label={t('pairing.child.otherName')}
          icon="dice"
          kind="secondary"
          feeling={null}
          onPress={roll(onOtherName)}
          testID="pairing-other-name"
        />
        <Button
          label={t('pairing.child.otherFace')}
          icon="dice"
          kind="secondary"
          feeling={null}
          onPress={roll(onOtherFace)}
          testID="pairing-other-face"
        />
      </View>
      <Words align="center" color="soft">
        {t('pairing.child.later', { name: shown })}
      </Words>
    </Leaf>
  );
}

/** Jumps a little whenever `when` is another one, so that a roll is seen even when the eye was somewhere else. */
function Hop({ when, children }: { when: unknown; children: React.ReactNode }) {
  const { calm } = useTheme();
  const size = useSharedValue(1);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `when` is only the reason
  useEffect(() => {
    if (calm) return;
    size.value = 0.86;
    size.value = glide(1, calm, 'pop');
  }, [when, calm, size]);
  const jump = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Animated.View style={jump}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  child: { alignItems: 'center', gap: SPACE.medium, paddingVertical: SPACE.small },
  /** Both dice stand on the smallest screen as well. */
  close: { gap: SPACE.tiny, paddingVertical: 0 },
  dice: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACE.medium },
});
