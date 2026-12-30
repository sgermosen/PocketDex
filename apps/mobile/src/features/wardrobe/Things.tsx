/** What stands on the paper of the wardrobe: the round drawers, the things in the open one, and the words about them. */
import type { AvatarLook, CosmeticSlot } from '@game/core';
import type { Translator } from '@game/i18n';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  CosmeticPicture,
  colours,
  Drawn,
  Icon,
  IconButton,
  iconOr,
  keeperDrawing,
  Plate,
  SPACE,
  TOUCH,
  Toy,
  toyColour,
  useRoom,
  useText,
  useTheme,
  vinyl,
  Words,
} from '../../ui/index.ts';
import type { Origin, Thing } from './drawers.ts';
import { comesOff } from './drawers.ts';

export type DrawerId = 'me' | CosmeticSlot;

export function DrawerButton({
  id,
  open,
  avatar,
  size,
  onPress,
}: {
  id: DrawerId;
  open: boolean;
  avatar: AvatarLook;
  size: number;
  onPress(): void;
}) {
  const t = useText();
  const { accent } = useTheme();
  const head = useMemo(() => (id === 'me' ? keeperDrawing(avatar) : null), [id, avatar]);
  return (
    <Toy
      label={id === 'me' ? t('wardrobe.me') : t(`common.slot.${id}`)}
      role="tab"
      state={{ selected: open }}
      held={open}
      colour={open ? accent : toyColour('secondary', accent)}
      round={size / 2}
      thick={THICK}
      feeling="tab"
      onPress={onPress}
      style={{ width: size, minWidth: size, height: size + THICK }}
      testID={`drawer-${id}`}
    >
      {/* a red hat on a red button would be gone */}
      <View style={[styles.patch, { width: size * 0.78, height: size * 0.78 }]}>
        {head ? (
          <Drawn drawing={head} size={Math.round(size * 0.7)} />
        ) : (
          <Icon name={`slot-${id}` as IconName} size={Math.round(size * 0.62)} />
        )}
      </View>
    </Toy>
  );
}

/** Where it waits, in words: also what a screen reader says about the plate. */
export function whereOf(origin: Origin | null, t: Translator): string | undefined {
  switch (origin?.kind) {
    case 'stall':
      return t('wardrobe.waits.stall');
    case 'level':
      return t('wardrobe.waits.level', { level: origin.level });
    case 'stage':
      return t('wardrobe.waits.stage', { stage: origin.stage.title, globe: origin.realm.name });
    case 'festival':
      return t('wardrobe.waits.festival', { festival: origin.event.name });
    default:
      return undefined;
  }
}

export function ThingPlate({
  thing: { look, state, origin },
  looked,
  size,
  onPress,
}: {
  thing: Thing;
  /** Sleeps, and somebody wants to know where. */
  looked: boolean;
  size: number;
  onPress(): void;
}) {
  const t = useText();
  const { name, slot } = look;
  const worn = state === 'worn';
  const asleep = state === 'asleep';
  const label = worn
    ? t(comesOff(slot) && slot !== 'trail' ? 'wardrobe.plate.wearing' : 'wardrobe.plate.using', { name })
    : asleep
      ? `${name}. ${whereOf(origin, t) ?? ''}`
      : name;
  return (
    <Plate
      label={label}
      selected={worn || looked}
      tick={worn}
      // it can be asked, but not chosen
      role={asleep ? 'button' : 'radio'}
      feeling={asleep ? 'tap' : null}
      onPress={onPress}
      style={{ height: size }}
      testID={`thing-${look.id}`}
    >
      <View style={asleep && !looked ? styles.asleep : undefined}>
        <CosmeticPicture cosmetic={look} size={size - 18} />
      </View>
      {asleep ? (
        <View style={styles.lock}>
          <Icon name="sign-lock" size={14} color={colours.inkSoft} />
        </View>
      ) : null}
    </Plate>
  );
}

export interface AboutProps {
  /** Worn, or asleep and just touched. null = nothing is worn from this drawer. */
  thing: Thing | null;
  /** The name of the drawer, as long as there is nothing else to say. */
  drawer: CosmeticSlot;
  /** At least one thing here can be put on. */
  something: boolean;
  low: boolean;
}
/** Always as high as two lines, so that the keeper does not jump from hat to hat. */
export function About({ thing, drawer, something, low }: AboutProps) {
  const t = useText();
  const { heading } = useRoom();
  const waits = thing?.state === 'asleep' ? thing.origin : null;
  const text = thing
    ? (whereOf(waits, t) ?? thing.look.description)
    : t(something ? 'wardrobe.idle.tryOn' : 'wardrobe.idle.asleep');
  const grows = low ? { maxFontSizeMultiplier: GROWS } : {};
  return (
    <View style={styles.about} testID="about">
      {waits ? <Where origin={waits} /> : null}
      <View style={[styles.words, { minHeight: low ? 60 : 68 }]}>
        <Words kind={low ? 'strong' : 'heading'} ref={heading} {...grows}>
          {thing?.look.name ?? t(`common.slot.${drawer}`)}
        </Words>
        <Words kind={low ? 'label' : 'body'} {...grows}>
          {text}
        </Words>
        {thing && !waits && ON_WALKS.has(drawer) ? (
          <Words kind="label" color="soft" {...grows}>
            {t('wardrobe.nextWalk')}
          </Words>
        ) : null}
      </View>
      {waits?.kind === 'stall' && nav.has('shop') ? (
        <IconButton
          icon="shop"
          kind="primary"
          label={t('wardrobe.toStall')}
          onPress={() => nav.push('shop', { shelf: 'wardrobe' })}
          testID="to-stall"
        />
      ) : null}
    </View>
  );
}

/** Nobody has to read where it waits. The stall has its own button. */
function Where({ origin }: { origin: Origin }) {
  const t = useText();
  if (origin.kind === 'stall') return null;
  if (origin.kind === 'level')
    return (
      <View style={styles.level}>
        <Words kind="number" color={vinyl(colours.honey).on} lines={1} maxFontSizeMultiplier={1}>
          {t.number(origin.level)}
        </Words>
      </View>
    );
  return <Icon name={origin.kind === 'stage' ? 'tab-saga' : iconOr(origin.event.theme.icon, 'gift')} size={44} />;
}

export const ON_WALKS: ReadonlySet<DrawerId> = new Set(['trail', 'globe']);
/** On a low phone letters grow so far, and the keeper still has its place. */
const GROWS = 1.3;
const THICK = 5;

const styles = StyleSheet.create({
  patch: { borderRadius: 99, alignItems: 'center', justifyContent: 'center', backgroundColor: colours.paperLight },
  asleep: { opacity: 0.42 },
  lock: {
    position: 'absolute',
    right: 4,
    bottom: 3,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperDeep,
  },
  about: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, justifyContent: 'center' },
  level: {
    width: TOUCH - 10,
    height: TOUCH - 10,
    borderRadius: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.honey,
    borderWidth: 3,
    borderColor: vinyl(colours.honey).rim,
  },
});
