import type { AvatarLook, GiftInfo } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  Drawn,
  FirstMoments,
  inSentences,
  Note,
  Page,
  problemText,
  SPACE,
  TOUCH_BIG,
  useFreeWindow,
  useSaid,
  useText,
  Words,
} from '../../ui/index.ts';
import { isLow } from './friends.ts';
import type { Hands } from './hands.ts';
import { Inside, Picture } from './Inside.tsx';
import { Parcel } from './Parcel.tsx';
import { parcelArt } from './parcel-art.ts';
import { useSteady } from './use-steady.ts';

export interface OpenParcelProps {
  parcel: GiftInfo;
  /** The face of whoever has sent it, when this phone knows it. */
  sender: AvatarLook | null;
  hands: Hands;
  /** Parcels that stand behind this one, as many as can be seen. */
  behind: readonly (AvatarLook | null)[];
  onShake(): void;
  onDone(): void;
  onGive(): void;
}

/** The first parcel is explained by a hand. Later it only comes when nobody has shaken for a while. */
const SHAKEN = 'seen:shake';
const PATIENCE_MS = 7_000;
/** The way on comes a moment after the picture: a tired finger that still taps meets nothing before that. */
const GOES_ON_MS = 800;

/** One parcel at a time, and nothing hurries: how many still lie there is only seen, never counted. */
export function OpenParcel({ parcel, sender, hands, behind, onShake, onDone, onGive }: OpenParcelProps) {
  const t = useText();
  const { width, height, fontScale } = useFreeWindow();
  const steady = useSteady();
  const knows = useGame((g) => !!g.player.flags[SHAKEN]);
  const name = t.nickname(parcel.from.nickname);
  const { state, error } = hands;
  const open = state === 'open';
  const idle = useIdle(state);
  const low = isLow(height);
  // on a very small phone large letters need a part of its room
  const share = low ? 0.23 / Math.min(1.2, Math.max(1, fontScale)) : 0.27;
  const size = Math.round(Math.max(104, Math.min(330, width * 0.6, height * share)));

  const shake = (): void => {
    onShake();
    if (!knows) useGame.getState().run({ type: 'flag', key: SHAKEN, value: 1 });
  };
  const line =
    state === 'closed' ? t('gifts.shake') : state === 'wait' ? t('common.network.loading') : t('gifts.again');
  const trouble = error && state === 'closed' ? problemText(t, error) : null;
  const label = inSentences([t('gifts.parcel', { name }), line]);
  // once it is open, the picture has the word
  useSaid(open ? null : (trouble ?? (state === 'closed' ? label : line)));
  return (
    <>
      <Page
        title={t('gifts.title')}
        icon="gift"
        onBack={nav.back}
        backSign="close"
        footer={
          open ? (
            <Lovely onPress={onDone} />
          ) : (
            <>
              {steady ? (
                <Button label={t('gifts.shakeButton')} icon="parcel" size="big" wide onPress={shake} testID="shake" />
              ) : null}
              <Button
                label={t('gifts.give')}
                icon="hand-in-hand"
                kind={steady ? 'quiet' : 'secondary'}
                wide
                onPress={onGive}
                testID="give"
              />
            </>
          )
        }
      >
        <View style={[styles.stage, low && styles.close]}>
          <View style={{ width: size, height: size }}>
            {open ? null : <Pile behind={behind} size={size} />}
            <Parcel
              from={sender}
              state={state}
              size={size}
              label={label}
              hint={state === 'closed' && !steady && (!knows || idle)}
              onShake={shake}
            >
              {open ? <Picture parcel={parcel} size={size} /> : null}
            </Parcel>
          </View>
          {open ? (
            <Inside parcel={parcel} name={name} />
          ) : (
            <View style={styles.words}>
              {trouble ? (
                // it asks for the same thing as the line whose place it takes
                <Note text={trouble} testID="trouble" />
              ) : (
                <Words kind="title" align="center" accessibilityLiveRegion="polite">
                  {line}
                </Words>
              )}
              <Words align="center" color="soft">
                {t('gifts.from', { name })}
              </Words>
            </View>
          )}
        </View>
      </Page>
      {/* the next parcel lies where "Lovely!" was a moment ago */}
      <FirstMoments />
    </>
  );
}

/** true after a while in which nothing has happened to this parcel. */
function useIdle(state: string): boolean {
  const [since, setSince] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSince(state), PATIENCE_MS);
    return () => {
      clearTimeout(timer);
      setSince(null);
    };
  }, [state]);
  return since === state;
}

/** Others stand behind it and look out on both sides. */
function Pile({ behind, size }: { behind: readonly (AvatarLook | null)[]; size: number }) {
  const small = Math.round(size * 0.56);
  return behind.slice(0, 2).map((avatar, i) => (
    <View
      key={i}
      style={[
        styles.behind,
        { [i ? 'left' : 'right']: -small * 0.42, bottom: size * 0.06, width: small, height: small },
      ]}
      aria-hidden
    >
      <Drawn drawing={parcelArt((avatar ?? DEFAULT_AVATAR).color).whole} size={small} />
    </View>
  ));
}

/** Its place is there from the beginning, so that nothing jumps under a finger. */
function Lovely({ onPress }: { onPress(): void }) {
  const t = useText();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), GOES_ON_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View style={styles.lovely}>
      {ready ? (
        <Animated.View entering={FadeIn.duration(200)}>
          <Button label={t('gifts.lovely')} icon="heart" size="big" wide onPress={onPress} testID="lovely" />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  lovely: { minHeight: TOUCH_BIG },
  stage: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: SPACE.small, paddingTop: SPACE.small },
  close: { paddingTop: 0 },
  words: { alignItems: 'center', gap: SPACE.tiny, alignSelf: 'stretch' },
  behind: { position: 'absolute' },
});
