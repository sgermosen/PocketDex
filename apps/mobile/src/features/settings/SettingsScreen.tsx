import { languageOf } from '@game/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LayoutChangeEvent, ScrollViewInstance } from 'react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { LEGAL } from '../../generated/legal.ts';
import { nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import {
  both,
  IconButton,
  Page,
  READING_WIDTH,
  Row,
  Rows,
  SoftEdges,
  SPACE,
  useEdges,
  useSamePlace,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { BrokenCard } from './BrokenCard.tsx';
import { LanguageGroup } from './LanguageGroup.tsx';
import { Drawing, Group, SwitchLine, VolumeLine } from './Line.tsx';
import { MeCard } from './MeCard.tsx';
import { MUSIC, rowsOf, SOUNDS, titleIn } from './settings.ts';

/** Louder, calmer, bigger, read to me: for everybody, one touch away from every place. */
export function SettingsScreen() {
  const t = useText();
  const { language } = useTheme();
  const isKid = useSession((s) => s.role === 'kid');
  const reducedMotion = useReducedMotion();
  const ar = useRealRoom();
  const { sound, comfort, read } = useMemo(() => rowsOf({ ar, reducedMotion, isKid }), [ar, reducedMotion, isKid]);
  const texts = LEGAL[languageOf(language)];
  const { above, below, scrolls: edges } = useEdges();
  const place = useKeptPlace(language);
  const scrolls = both(
    edges,
    useSamePlace((y) => place.list.current?.scrollTo({ y, animated: false })),
  );
  const version = `${t('common.word.game')} ${services.device.version}`;

  return (
    <Page
      title={t('common.button.settings')}
      icon="settings"
      onBack={nav.back}
      backSign="close"
      scroll={false}
      action={
        <IconButton
          icon="parents"
          label={t('settings.grownUps.title')}
          onPress={() => nav.push('parents')}
          testID="teacup"
        />
      }
    >
      <View style={styles.window}>
        <ScrollView
          ref={place.list}
          {...scrolls}
          onScroll={(event) => {
            scrolls.onScroll(event);
            place.at.current = event.nativeEvent.contentOffset.y;
          }}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          testID="settings-list"
        >
          <View style={styles.part} onLayout={place.onAbove}>
            <MeCard />
            <Group title={t('settings.sound.title')}>
              <Rows>
                <VolumeLine id="music" {...MUSIC} />
                <VolumeLine id="sounds" {...SOUNDS} onDone={() => services.audio.play('voice-happy')} />
                {sound.map((row) => (
                  <SwitchLine key={row.id} {...row} />
                ))}
              </Rows>
              {services.device.platform === 'ios' ? (
                <Words kind="label" color="soft" style={styles.note}>
                  {t('settings.sound.silent')}
                </Words>
              ) : null}
            </Group>
            <Group title={t('settings.comfort.title')}>
              <Rows>
                {comfort.map((row) => (
                  <SwitchLine key={row.id} {...row} />
                ))}
              </Rows>
            </Group>
          </View>
          <LanguageGroup />
          <Group title={t('settings.know.title')}>
            <Rows>
              {read.map(({ id, icon, words }) => (
                <Row
                  key={id}
                  picture={<Drawing name={icon} />}
                  title={titleIn(texts[id].blocks)}
                  text={t(`settings.know.${words}`)}
                  onPress={() => nav.push('legal', { text: id })}
                  testID={`read-${id}`}
                />
              ))}
              <Row
                picture={<Drawing name="emote-heart" />}
                title={t('settings.credits.title')}
                text={t('settings.know.credits')}
                onPress={() => nav.push('credits')}
                testID="to-credits"
              />
            </Rows>
          </Group>
          <Rows>
            <Row
              picture={<Drawing name="parents" />}
              title={t('settings.grownUps.title')}
              text={t('settings.grownUps.text')}
              onPress={() => nav.push('parents')}
              testID="to-parents"
            />
          </Rows>
          <BrokenCard />
          <Words kind="label" color="soft" align="center" testID="version">
            {version}
          </Words>
        </ScrollView>
        <SoftEdges above={above} below={below} />
      </View>
    </Page>
  );
}

/** Can this phone put somebody into the real room? Until it has answered nobody is promised anything. */
function useRealRoom(): boolean {
  const [real, setReal] = useState(false);
  useEffect(() => {
    let here = true;
    void services.device.arSupport().then((support) => here && setReal(support === 'full'));
    return () => {
      here = false;
    };
  }, []);
  return real;
}

/** In another language everything above gets longer or shorter. What was just touched stays below the finger all the same. */
function useKeptPlace(language: string) {
  const list = useRef<ScrollViewInstance>(null);
  const at = useRef(0);
  const before = useRef({ language, height: 0 });
  const onAbove = ({ nativeEvent: { layout } }: LayoutChangeEvent): void => {
    const { height, ...old } = before.current;
    before.current = { language, height: layout.height };
    if (old.language !== language && at.current > 0)
      list.current?.scrollTo({ y: at.current + layout.height - height, animated: false });
  };
  return { list, at, onAbove };
}

const styles = StyleSheet.create({
  // the shadows of the cards need the edge of the sheet, and what scrolls away goes under the title
  window: { flex: 1, marginTop: -SPACE.normal, marginHorizontal: -SPACE.normal },
  content: {
    width: '100%',
    maxWidth: READING_WIDTH + 2 * SPACE.normal,
    alignSelf: 'center',
    paddingHorizontal: SPACE.normal,
    paddingTop: SPACE.small,
    paddingBottom: SPACE.large,
    gap: SPACE.large,
  },
  part: { gap: SPACE.large },
  note: { marginHorizontal: SPACE.small },
});
