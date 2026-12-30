import type { AvatarLook } from '@game/core';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW } from '../theme/tokens.ts';
import { KeeperMedallion } from './KeeperMedallion.tsx';

export interface MarkedFaceProps {
  avatar: AvatarLook;
  size: number;
  sign?: IconName | null;
}

/**
 * A face with a small sign at its edge: a teacup = a grown-up decides, an envelope = on its way, a tick = has said yes.
 * Decoration for screen readers: whoever draws it also says it.
 */
export function MarkedFace({ avatar, size, sign = null }: MarkedFaceProps) {
  const { calm } = useTheme();
  const corner = Math.round(size * 0.36) + 6;
  const yes = sign === 'sign-check';

  // only a sign that comes while somebody looks wants to be seen
  const before = useRef(sign);
  const here = useSharedValue(1);
  useEffect(() => {
    if (before.current === sign) return;
    before.current = sign;
    here.value = 0;
    here.value = glide(1, calm, 'pop');
  }, [sign, calm, here]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0, here.value) }] }));

  return (
    <View style={{ width: size, height: size }} aria-hidden>
      <KeeperMedallion avatar={avatar} size={size} label="" />
      {sign ? (
        <Animated.View
          style={[
            styles.sign,
            { width: corner, height: corner, borderRadius: corner / 2 },
            yes && styles.yes,
            pop,
          ]}
        >
          <Icon name={sign} size={corner - 10} color={yes ? colours.cream : colours.ink} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sign: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  yes: { backgroundColor: colours.good, borderColor: colours.paperLight },
});
