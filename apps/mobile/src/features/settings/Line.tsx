import { StyleSheet, View } from 'react-native';
import { services } from '../../services/index.ts';
import { useDevice } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import { Heard, hush, Icon, Row, Slider, SPACE, Toggle, toSay, useText, vinyl, Words } from '../../ui/index.ts';
import type { Look, SwitchRow } from './settings.ts';
import { useAnswer } from './voice.ts';

/** A sign on a round toy: its colour is easier to find again than its shape. */
export function Badge({ sign, colour }: Look) {
  const toy = vinyl(colour);
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: toy.face,
          borderColor: toy.rim,
          boxShadow: `inset 0px 3px 0px ${toy.light}, inset 0px -3px 0px ${toy.shade}`,
        },
      ]}
    >
      <Icon name={sign} size={27} color={toy.on} />
    </View>
  );
}

/** A picture as wide as a badge, so that the words of all lines begin below each other. */
export const Drawing = ({ name }: { name: IconName }) => (
  <View style={styles.drawing}>
    <Icon name={name} size={40} />
  </View>
);

/** Lines that belong together. The picture in front of the title is for everybody who does not read it. */
export function Group({
  title,
  picture,
  children,
}: {
  title: string;
  picture?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.group}>
      <View style={styles.title}>
        {picture}
        <Words kind="heading" style={styles.words}>
          {title}
        </Words>
      </View>
      {children}
    </View>
  );
}

/** On or off. Touch the words to hear them, touch the switch to change it. */
export function SwitchLine({ id, sign, colour, phoneAsks }: SwitchRow) {
  const t = useText();
  const answer = useAnswer();
  const on = useDevice((d) => d.settings[id]) || phoneAsks;
  const title = t(`settings.switch.${id}.title`);
  const text = phoneAsks ? t('settings.comfort.phoneAsks') : t(`settings.switch.${id}.text`);

  const change = (next: boolean): void => {
    useDevice.getState().change({ [id]: next });
    if (id === 'haptics' && next) services.haptics.play('success');
    if (id !== 'readAloud') answer(`${title}: ${t(next ? 'rules.on' : 'rules.off')}`);
    else if (next) answer(t('settings.sound.hello'), 'wick');
    else hush();
  };
  return (
    <Heard text={toSay(title, text)}>
      <Row
        picture={<Badge sign={sign} colour={colour} />}
        title={title}
        text={text}
        end={<Toggle label={title} value={on} onChange={change} disabled={phoneAsks} testID={`switch-${id}`} />}
        testID={`line-${id}`}
      />
    </Heard>
  );
}

export interface VolumeLineProps extends Look {
  id: 'music' | 'sounds';
  onDone?: () => void;
}
/** How loud. It counts while the finger moves, so that the ear decides. */
export function VolumeLine({ id, sign, colour, onDone }: VolumeLineProps) {
  const t = useText();
  const volume = useDevice((d) => d.settings[id]);
  const title = t(`settings.sound.${id}.title`);
  const text = t(`settings.sound.${id}.text`);
  return (
    <View testID={`line-${id}`}>
      <Heard text={toSay(title, text)}>
        <Row picture={<Badge sign={sign} colour={colour} />} title={title} text={text} style={styles.above} />
      </Heard>
      <View style={styles.slider}>
        <Slider
          value={volume}
          onChange={(next) => useDevice.getState().change({ [id]: next })}
          {...(onDone ? { onDone } : {})}
          label={title}
          spoken={t.percent}
          less={id === 'music' ? 'sign-music-off' : 'sign-sound-off'}
          more={sign}
          colour={colour}
          testID={`volume-${id}`}
        />
      </View>
    </View>
  );
}

const BADGE = 44;
const styles = StyleSheet.create({
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawing: { width: BADGE, alignItems: 'center' },
  group: { gap: SPACE.small },
  title: { flexDirection: 'row', alignItems: 'center', gap: SPACE.small, marginLeft: SPACE.tiny },
  words: { flexShrink: 1 },
  above: { paddingBottom: 0 },
  slider: { paddingHorizontal: SPACE.normal, paddingBottom: SPACE.small },
});
