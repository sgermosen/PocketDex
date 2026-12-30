/** What somebody has picked up: its picture, what it does without a word, what it does in words, and what can be done now. */
import type { ItemDef } from '@game/core';
import { lightCap } from '@game/core';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Button,
  Card,
  colours,
  Heard,
  Icon,
  Portrait,
  ProgressRibbon,
  ReadOn,
  ROUND,
  SPACE,
  TOUCH,
  TOUCH_BIG,
  toSay,
  useText,
  Words,
} from '../../ui/index.ts';
import { PictureSentence } from './PictureSentence.tsx';
import { Picture, useNameOf } from './Pockets.tsx';
import type { Thing } from './pockets.ts';
import type { Step, Why } from './use.ts';

/** On a lower phone words and pictures are smaller, so that the pockets above can still be seen. */
const LOW = 640;
/**
 * Large letters on a low phone: picture, name, two texts and a button would leave no pocket to choose from. Then a long text is pulled, and if
 * the thing has to wait there is one text, the reason. Whoever touches the thing hears all of it.
 */
const TIGHT = 500;
/** Two lines of the largest letters and the upper half of a third one: it says that there is more. */
const PART_OF_IT = 74;

const WHY: Record<Why, IconName> = {
  walk: 'walk',
  home: 'home',
  night: 'moon',
  fullDay: 'moon',
  eclipse: 'eclipse-glasses',
  full: 'lantern',
  gate: 'lantern-key',
  visitors: 'emote-hi',
  running: 'wind-chime',
  today: 'moon',
  sofa: 'sofa',
  sleepy: 'moon',
  nobody: 'brumigo',
  keepsake: 'glow-up',
  gone: 'bag',
  later: 'moon',
};
/** The globe and other screens say it in the same words. */
const COMMON = {
  night: 'common.error.quietHours',
  fullDay: 'home.asleep.fullDay',
  eclipse: 'common.error.eclipse',
  today: 'common.error.dailyCap',
  sofa: 'common.error.strollCap',
  sleepy: 'common.error.sleepy',
  gone: 'common.error.notEnoughItems',
  later: 'common.error.notReady',
} as const satisfies Partial<Record<Why, string>>;
/** Here the globe helps, and this is what it is needed for. */
const GO: Partial<Record<Why, IconName>> = { walk: 'walk', home: 'lantern', visitors: 'walk' };

export function useWhy(): (why: Why) => string {
  const t = useText();
  return (why) => (why in COMMON ? t(COMMON[why as keyof typeof COMMON]) : t(`bag.why.${why as Own}`));
}
type Own = Exclude<Why, keyof typeof COMMON>;

export function useAbout(): (thing: Pick<Thing, 'item' | 'seed'>) => string {
  const t = useText();
  const content = useGame((g) => g.content);
  return ({ item, seed }) =>
    item?.description ?? t('bag.asleepInside', { name: content.speciesById.get(seed?.speciesId ?? '')?.name ?? '' });
}

export type Did = 'light' | 'chime' | 'boost' | 'finder' | 'gate';

export interface ChosenProps {
  thing: Pick<Thing, 'item' | 'seed'>;
  step: Step;
  /** It was used a moment ago. */
  did: Did | null;
  onUse(item: ItemDef): void;
  onDrum(): void;
}
export function Chosen({ thing, step, did, onUse, onDrum }: ChosenProps) {
  const { height, fontScale } = useWindowDimensions();
  const low = height < LOW;
  const tight = height / fontScale < TIGHT;
  const oneText = step.do === 'wait' && tight;
  const nameOf = useNameOf();
  const aboutOf = useAbout();
  return (
    <>
      <Heard text={toSay(nameOf(thing), aboutOf(thing))}>
        <Card style={styles.card} testID="chosen">
          <View style={styles.line}>
            <View style={[styles.tray, low && styles.trayLow]}>
              <Picture thing={thing} size={low ? 52 : 64} />
            </View>
            <View style={styles.words}>
              <Words kind={tight ? 'label' : low ? 'strong' : 'heading'} accessibilityRole="header">
                {nameOf(thing)}
              </Words>
              <View style={styles.does}>
                <PictureSentence thing={thing} />
                {thing.item?.kind === 'light' ? <Lantern low={low} /> : null}
              </View>
            </View>
          </View>
          {oneText ? null : tight ? (
            <View style={styles.pulled}>
              <ReadOn>
                <Words kind="label">{aboutOf(thing)}</Words>
              </ReadOn>
            </View>
          ) : (
            <View style={low ? undefined : styles.about}>
              <Words kind={low ? 'label' : 'body'}>{aboutOf(thing)}</Words>
            </View>
          )}
        </Card>
      </Heard>
      {did ? (
        // who drums on the button meets this line instead, and as long as somebody drums it stays
        <View
          onStartShouldSetResponderCapture={() => {
            onDrum();
            return false;
          }}
        >
          <Line icon="sign-check" did={did} />
        </View>
      ) : (
        <Next thing={thing} step={step} onUse={onUse} />
      )}
    </>
  );
}

/** How full the lantern is, right behind what would come into it. A small phone has no room for the number: the ribbon says the same. */
function Lantern({ low }: { low: boolean }) {
  const t = useText();
  const have = useGame((g) => g.player.light.current);
  const need = useGame((g) => lightCap(g.player));
  const text = t('common.progress', { have: t.number(have), need: t.number(need) });
  return (
    <View style={styles.lantern}>
      <View style={styles.ribbon}>
        <ProgressRibbon value={have / need} label={text} colour={colours.honey} />
      </View>
      {low ? null : (
        <Words kind="label" lines={1} aria-hidden>
          {text}
        </Words>
      )}
    </View>
  );
}

function Next({ thing, step, onUse }: Pick<ChosenProps, 'thing' | 'step' | 'onUse'>) {
  const t = useText();
  const { height } = useWindowDimensions();
  const nameOf = useNameOf();
  const why = useWhy();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const hint = nameOf(thing);
  const big = { size: height < LOW ? 'normal' : 'big', wide: true, testID: 'do' } as const;
  const { item } = thing;
  switch (step.do) {
    case 'use':
    case 'choose':
    case 'ask':
      if (!item) return null;
      return (
        <Button
          {...big}
          label={t(step.do === 'use' ? 'bag.use' : step.do === 'choose' ? 'bag.whoComes' : 'bag.openGate')}
          hint={hint}
          picture={<Picture thing={thing} size={height < LOW ? 34 : 44} />}
          // what happens then has a sound of its own
          feeling={step.do === 'use' ? null : 'tap'}
          onPress={() => onUse(item)}
        />
      );
    case 'plant':
      if (!nav.has('garden')) return null;
      return <Button {...big} label={t('bag.plant')} hint={hint} icon="pot" onPress={() => nav.reset('garden')} />;
    case 'feed':
    case 'visit': {
      const { uid } = step;
      const friend = player.creatures[uid];
      const species = content.speciesById.get(friend?.speciesId ?? '');
      if (!species || !nav.has('creature')) return null;
      const name = friend?.nickname ?? species.name;
      return (
        <Button
          {...big}
          label={t(step.do === 'feed' ? 'bag.feed' : 'bag.showTo', { name })}
          hint={hint}
          picture={<Portrait species={species} size={height < LOW ? 38 : 48} />}
          onPress={() => nav.push('creature', { uid })}
        />
      );
    }
    case 'wait': {
      const go = GO[step.why];
      return (
        <>
          <Heard text={why(step.why)}>
            <Line icon={WHY[step.why]} text={why(step.why)} />
          </Heard>
          {go ? (
            <Button {...big} label={t('common.button.letsGo')} icon={go} onPress={() => nav.reset('globe')} />
          ) : null}
        </>
      );
    }
  }
}

/** The friendly line that stands where the button would be. Always honey: nothing in here is a warning. */
function Line({ icon, text, did }: { icon: IconName; text?: string; did?: Did }) {
  const t = useText();
  const low = useWindowDimensions().height < LOW;
  return (
    <Card
      look="felt"
      colour={colours.honey}
      stitched={false}
      style={[styles.kind, low && styles.kindLow]}
      testID={did ? 'did' : 'why'}
    >
      <Icon name={icon} size={low ? 28 : 34} color={did ? colours.good : colours.ink} />
      <Words kind={low ? 'label' : 'strong'} style={styles.words}>
        {did ? t(`bag.did.${did}`) : text}
      </Words>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.small, paddingVertical: SPACE.medium },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: SPACE.hair },
  tray: {
    width: 80,
    height: 80,
    borderRadius: ROUND.large,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    borderWidth: 2,
    borderColor: colours.paperEdge,
  },
  trayLow: { width: 64, height: 64, borderRadius: 20 },
  does: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  lantern: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACE.small },
  ribbon: { flex: 1 },
  kind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    paddingVertical: SPACE.small,
    // as high as the button: nothing moves under the finger when one takes the place of the other
    minHeight: TOUCH_BIG,
  },
  kindLow: { minHeight: TOUCH, paddingVertical: 6 },
  // two lines for everything, so that the pockets stay where they are when another thing is picked up
  about: { minHeight: 48 },
  pulled: { maxHeight: PART_OF_IT },
});
