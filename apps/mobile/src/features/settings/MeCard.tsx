import { nickname, xpToNext } from '@game/core';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  FirstMoments,
  Heard,
  Icon,
  IconButton,
  KeeperMedallion,
  Live,
  Row,
  Rows,
  SPACE,
  TOUCH,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { TYPE } from '../../ui/theme/type.ts';
import { HelpPicture, HelpTray } from './HelpTray.tsx';
import { useAnswer } from './voice.ts';

/** Another one than this: a throw of the dice always changes something. */
function otherThan(name: string): string {
  for (;;) {
    const thrown = nickname(Math.floor(Math.random() * 2 ** 31));
    if (thrown !== name) return thrown;
  }
}

/** Points: what stands beside a name, and the longest word of all names, "Champiñón". */
const BESIDE = 208;
const LONGEST_WORD = 108;
/** With large letters the longest words do not fit beside the medallion of a small phone, so every name stands below it. */
function useNameBelow(): boolean {
  const { width, fontScale } = useWindowDimensions();
  return width - BESIDE < LONGEST_WORD * Math.min(fontScale, TYPE.heading.grow);
}

/** Who plays here: name, clothes, and how much Wick helps. */
export function MeCard() {
  const t = useText();
  const { calm } = useTheme();
  const answer = useAnswer();
  const { nickname: name, avatar, helper } = useGame((g) => g.player.profile);
  const level = useGame((g) => g.player.level);
  const xp = useGame((g) => g.player.xp);
  /** The name from before the first throw. As long as this page is open nobody loses it. */
  const [old, setOld] = useState<string | null>(null);
  /** How often it came back. Its button goes then, and the wardrobe comes up to where a quick finger touches once more. */
  const [returns, setReturns] = useState(0);

  const rename = (next: string): void => {
    services.audio.play('sticker-press');
    useGame.getState().run({ type: 'profile.update', patch: { nickname: next } });
    answer(t.nickname(next));
  };
  const roll = (): void => {
    setOld(old ?? name);
    rename(otherThan(name));
  };
  const goBack = (first: string): void => {
    rename(first);
    setOld(null);
    setReturns(returns + 1);
  };
  const levelText = t('common.word.keeperLevel', { level });
  const below = useNameBelow();
  return (
    <View>
      <Rows>
        <View>
          <View style={styles.me}>
            <Heard text={t.nickname(name)} style={styles.who}>
              <View style={below ? styles.oneBelowTheOther : styles.inside}>
                <KeeperMedallion
                  avatar={avatar}
                  level={level}
                  share={xp / xpToNext(level)}
                  size={72}
                  label={levelText}
                />
                <View style={below ? undefined : styles.names}>
                  <Live says={t.nickname(name)}>
                    <Animated.View
                      key={name}
                      entering={
                        old === null || calm ? FadeIn.duration(200) : ZoomIn.springify().damping(12).stiffness(260)
                      }
                    >
                      <Words kind="heading" accessibilityRole="text" testID="my-name">
                        {t.nickname(name)}
                      </Words>
                    </Animated.View>
                  </Live>
                  <Words kind="label" color="soft" aria-hidden>
                    {levelText}
                  </Words>
                </View>
              </View>
            </Heard>
            <IconButton
              icon="dice"
              label={t('onboarding.keeper.otherName')}
              feeling={null}
              onPress={roll}
              testID="roll-name"
            />
          </View>
          {old === null || old === name ? null : (
            <Animated.View entering={FadeIn.duration(200)} style={styles.old}>
              <Button
                label={t('settings.me.oldName')}
                hint={t.nickname(old)}
                icon="sign-undo"
                kind="quiet"
                feeling={null}
                onPress={() => goBack(old)}
                testID="old-name"
              />
            </Animated.View>
          )}
        </View>
        {nav.has('wardrobe') ? (
          <Row
            picture={
              <Picture narrow={below}>
                <Icon name="slot-hat" size={40} />
              </Picture>
            }
            title={t('garden.side.wardrobe')}
            text={t('settings.me.clothes')}
            onPress={() => nav.push('wardrobe')}
            testID="to-wardrobe"
          />
        ) : null}
        <Row
          picture={
            <Picture narrow={below}>
              <HelpPicture helper={helper} size={below ? 28 : 36} />
            </Picture>
          }
          title={t('settings.help.title')}
          text={t(`settings.help.${helper}.name`)}
          onPress={() => nav.tray(HelpTray)}
          testID="to-help"
        />
      </Rows>
      {returns ? <FirstMoments key={returns} /> : null}
    </View>
  );
}

/** As wide as the medallion above, so that the words of all lines begin below each other. narrow = no words stand beside the medallion. */
const Picture = ({ narrow, children }: { narrow: boolean; children: React.ReactNode }) => (
  <View style={[styles.picture, narrow && styles.narrow]}>{children}</View>
);

const styles = StyleSheet.create({
  me: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.small,
    paddingVertical: SPACE.small,
    paddingHorizontal: SPACE.medium,
  },
  who: { flex: 1, minWidth: 0 },
  inside: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  oneBelowTheOther: { alignItems: 'flex-start', gap: SPACE.small },
  names: { flex: 1, minWidth: 0, gap: 2 },
  old: { paddingBottom: SPACE.small },
  picture: { width: 72, minHeight: TOUCH - 12, alignItems: 'center', justifyContent: 'center' },
  narrow: { width: 44 },
});
