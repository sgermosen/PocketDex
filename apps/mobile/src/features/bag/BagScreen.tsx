import type { ItemDef } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { Screens } from '../../contracts/nav.ts';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import { ask, EmptyState, feel, Page, say, toast, toSay, useText, useTheme } from '../../ui/index.ts';
import type { Did } from './Chosen.tsx';
import { Chosen, useAbout, useWhy } from './Chosen.tsx';
import { Guests } from './Guests.tsx';
import { Helpers, Pockets, useNameOf } from './Pockets.tsx';
import type { Thing } from './pockets.ts';
import { pocketsOf } from './pockets.ts';
import type { Step } from './use.ts';
import { runningOf, stepFor } from './use.ts';
import { readClock, useNow } from './use-now.ts';

/** So long the bag shows what has happened. In the meantime a small finger that drums uses nothing else. */
const DID_MS = 2_000;
const PLANT: Step = { do: 'plant' };

const flat = (player: Parameters<typeof pocketsOf>[0], content: Parameters<typeof pocketsOf>[1]): Thing[] =>
  pocketsOf(player, content).flatMap(({ things }) => things);

/** What lies in the hand when the bag opens: the wish of whoever opened it, else the first thing that helps right now. */
function firstOf(wish: string | undefined): string | null {
  const { player, content } = useGame.getState();
  const things = flat(player, content);
  const clock = readClock();
  const helps = ({ item }: Thing): boolean => !!item && stepFor(player, content, item, clock).do === 'use';
  return (things.find(({ key }) => key === wish) ?? things.find(helps) ?? things[0])?.key ?? null;
}

/**
 * A bag of cloth with pockets. The first touch is a look and costs nothing, only the button uses something, and what makes no sense
 * now says so and stays inside. Nothing in here leads to a stall, also not for something that is gone.
 */
export function BagScreen({ params }: { params: Screens['bag'] }) {
  const t = useText();
  const { readAloud, language } = useTheme();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const { bag, seedBox } = player;
  const { clock, look } = useNow();
  const pockets = useMemo(() => pocketsOf({ bag, seedBox }, content), [bag, seedBox, content]);
  const things = useMemo(() => pockets.flatMap((pocket) => pocket.things), [pockets]);
  const running = useMemo(() => runningOf(player, content, clock.now), [player, content, clock]);

  const [chosen, setChosen] = useState(() => firstOf(params?.item));
  const [moment, setMoment] = useState<{ thing: Thing; did: Did } | null>(null);
  useEffect(() => {
    if (!moment) return;
    const timer = setTimeout(() => setMoment(null), DID_MS);
    return () => clearTimeout(timer);
  }, [moment]);

  /** The last one of it was used: its neighbour moves up. */
  const place = useRef(0);
  const at = things.findIndex(({ key }) => key === chosen);
  if (at >= 0) place.current = at;
  const inHand = things[at >= 0 ? at : Math.min(place.current, things.length - 1)];
  const thing = moment?.thing ?? inHand;
  const step = useMemo(
    () => (thing?.item ? stepFor(player, content, thing.item, clock) : PLANT),
    [player, content, thing, clock],
  );

  const nameOf = useNameOf();
  const aboutOf = useAbout();
  const why = useWhy();
  const hush = useRef<() => void>(undefined);
  useEffect(() => () => hush.current?.(), []);
  /** For whoever listens with a screen reader, and for families who have everything read aloud. */
  const tell = (forReader: string, aloud = forReader): void => {
    AccessibilityInfo.announceForAccessibility(forReader);
    if (readAloud) hush.current = say({ text: aloud, language });
  };
  /** What lies in the hand, in one go: name, what it does, and why it waits. */
  const introduce = (one: Thing, quietly = false): void => {
    const next = one.item ? stepFor(player, content, one.item, readClock()) : PLANT;
    const rest = toSay(aboutOf(one), next.do === 'wait' ? why(next.why) : undefined);
    if (quietly) {
      if (readAloud) hush.current = say({ text: toSay(nameOf(one), rest), language });
    } else tell(rest, toSay(nameOf(one), rest));
  };
  const choose = (one: Thing): void => {
    setMoment(null);
    setChosen(one.key);
    introduce(one);
  };
  /** The first thing lies there without a touch. A screen reader reads the title now, so only the voice of the game speaks. */
  const first = useRef(() => {
    if (inHand) introduce(inHand, true);
  });
  useEffect(() => first.current(), []);

  /** A question is open, or somebody is on the way already: two taps are one. */
  const busy = useRef(false);
  /** Between two looks at the clock it can have become midnight, or the sun has gone down. */
  const still = (item: ItemDef, wish: Step['do']): boolean => {
    const now = useGame.getState();
    const next = stepFor(now.player, now.content, item, readClock());
    if (next.do === wish) return true;
    feel.softNo();
    look();
    return false;
  };
  const spend = (item: ItemDef): void => {
    const result = useGame.getState().run({ type: 'item.use', item: item.id });
    look();
    if (!result.ok) {
      feel.softNo();
      return toast({ text: t(`common.error.${result.error}`), key: 'refused' });
    }
    if (item.kind === 'memory') {
      busy.current = true;
      return nav.reset('globe');
    }
    // light and chimes have their own sound, and so has a stage that is finished now
    const quiet = result.events.some(({ type }) => type === 'light' || type === 'chime' || type === 'stage.cleared');
    if (!quiet) feel.success();
    const did = item.kind as Did;
    setMoment({ thing: { key: item.id, item, count: 1 }, did });
    tell(t(`bag.did.${did}`));
  };
  const use = async (item: ItemDef): Promise<void> => {
    if (busy.current || !still(item, step.do)) return;
    if (step.do === 'choose') return nav.tray(Guests, { item });
    if (step.do === 'ask') {
      busy.current = true;
      const yes = await ask({
        icon: 'lantern-key',
        title: t('bag.key.title'),
        text: t('bag.key.text', { distance: t.distance(step.metres) }),
        yes: { label: t('bag.openGate'), icon: 'lantern-key' },
        no: true,
      });
      busy.current = false;
      if (!yes || !still(item, 'ask')) return;
    }
    spend(item);
  };

  return (
    <Page
      title={t('bag.title')}
      icon="bag"
      onBack={nav.back}
      backSign="close"
      footer={
        thing ? (
          <Chosen
            thing={thing}
            step={step}
            did={moment?.did ?? null}
            onUse={(item) => void use(item)}
            onDrum={() => setMoment((now) => now && { ...now })}
          />
        ) : null
      }
    >
      <Helpers running={running} />
      {pockets.length > 0 ? (
        <Pockets pockets={pockets} chosen={thing?.key ?? null} wish={params?.item} onChoose={choose} />
      ) : (
        <EmptyState
          icon="bag"
          title={t('bag.empty.title')}
          text={t('bag.empty.text')}
          action={{ label: t('common.button.letsGo'), icon: 'walk', size: 'big', onPress: () => nav.reset('globe') }}
        />
      )}
    </Page>
  );
}
