import type { EventDef } from '@game/core';
import type { ComponentRef, Ref } from 'react';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { nav } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  IconButton,
  iconOr,
  inSentences,
  Row,
  Rows,
  SPACE,
  Speaker,
  ThemeProvider,
  useText,
  useTheme,
} from '../../ui/index.ts';
import { Dates, Divider, Ribbon } from './Announcement.tsx';
import { Gate } from './Gate.tsx';
import { Guests } from './Guests.tsx';
import { Headline } from './Headline.tsx';
import { colourOf } from './on-paper.ts';
import { EDGE, PosterPaper } from './PosterPaper.tsx';
import { Printed } from './Printed.tsx';
import { PrintPicture } from './PrintPicture.tsx';
import type { Poster as PosterOf, Task } from './poster.ts';
import { datesOf, guestsOf } from './poster.ts';
import type { Print } from './prints/print.ts';
import { TaskCard } from './TaskCard.tsx';
import { TaskPath } from './TaskPath.tsx';
import { Ticket } from './Ticket.tsx';
import { useTelling } from './use-telling.ts';

/** Text and cards do not get wider, so that a line can be read in one go. */
const COLUMN = 600;
const NARROW = 280;
/** From here on it is a sheet that a whole family stands around: everything is larger. */
const WIDE = 480;
/** On a narrow one the card is pinned over the edges, so that its words need fewer lines and its presents can be seen. */
const CARD_AIR = 6;

/** Places that the eye can be led to. */
export const CARD = 'card';
export const GATE_PLACE = 'gate';

export interface PosterProps {
  event: EventDef;
  print: Print;
  accent: string;
  /** Of the evening behind the gate. */
  sky: string;
  /** Of the sheet. */
  width: number;
  /** Without it the festival has not begun yet: the poster says what it is about and when it begins. */
  poster?: PosterOf;
  /** Whose card lies open. null = every present was collected. */
  chosen?: Task | null;
  /** A present is being collected right now: the gate waits until everybody can look at it. */
  busy?: boolean;
  onChoose?: (id: string) => void;
  onCollect?: (id: string) => void;
  /** Gives a part of the poster a name, so that the eye can be led there. */
  place?: (name: string) => Ref<ComponentRef<typeof View>>;
}

/** The poster of one festival, from the name in wooden letters down to the gate at the end of the path. */
export function Poster({
  event,
  print,
  accent,
  sky,
  width,
  poster,
  chosen = null,
  busy = false,
  onChoose,
  onCollect,
  place,
}: PosterProps) {
  const t = useText();
  const tell = useTelling();
  const { realm } = useTheme();
  const { inks } = print;
  const colour = colourOf(accent, inks);
  const lying = useMemo(() => ({ ...realm, accent: colour }), [realm, colour]);
  const air = width < 330 ? 6 : 10;
  const inner = width - 2 * (EDGE + air);
  const column = Math.min(inner, COLUMN);
  const narrow = inner < NARROW;
  const wide = inner >= WIDE;
  const { from, to, yearly } = datesOf(event);
  const icon: IconName = iconOr(event.theme.icon, 'sun');
  const when = !poster
    ? t('festival.begins', { date: t.date(from) })
    : from === to
      ? t('festival.day', { date: t.date(from) })
      : t('festival.dates', { from: t.date(from), to: t.date(to) });
  const [extra] = Object.keys(event.bonus ?? {}) as (keyof NonNullable<EventDef['bonus']>)[];
  const bonus = extra ? BONUS[extra] : undefined;
  const guests = useMemo(() => (poster ? guestsOf(poster) : []), [poster]);

  return (
    <PosterPaper id={event.id} inks={inks} accent={colour} width={width} air={air}>
      <View style={styles.top}>
        <Headline name={event.name} print={print} width={inner} />
        <PrintPicture print={print} width={inner} says={inSentences([event.name, event.tagline])} />
        <View style={styles.ribbon}>
          <Ribbon text={event.tagline} inks={inks} large={wide} />
        </View>
      </View>
      <View style={[styles.column, { width: column }]}>
        <Dates
          text={when}
          {...(yearly ? { again: t('festival.yearly') } : {})}
          inks={inks}
          room={narrow ? 'narrow' : wide ? 'wide' : 'normal'}
        />
        <View style={styles.story}>
          <Divider width={column} inks={inks}>
            <IconButton
              icon="sign-read-aloud"
              label={t('festival.listen')}
              onPress={() => tell(event.description)}
              testID="listen"
            />
          </Divider>
          <Printed align="center" style={[wide && styles.large]}>
            {event.description}
          </Printed>
        </View>
      </View>
      {poster ? (
        <ThemeProvider realm={lying}>
          {poster.tasks.length ? (
            <View style={[styles.column, styles.path, { width: column }]}>
              <TaskPath
                tasks={poster.tasks}
                chosen={chosen?.quest.id ?? null}
                onChoose={(id) => onChoose?.(id)}
                width={column}
                inks={inks}
                accent={colour}
              />
              <View
                ref={place?.(CARD)}
                collapsable={false}
                style={narrow && { marginHorizontal: CARD_AIR - EDGE - air }}
              >
                {chosen ? (
                  <TaskCard task={chosen} wide={wide} leaving={busy} onCollect={() => onCollect?.(chosen.quest.id)} />
                ) : (
                  <Speaker face="happy" text={t('festival.allDone')} />
                )}
              </View>
              {poster.legend ? (
                <View ref={place?.(GATE_PLACE)} collapsable={false}>
                  <Gate
                    poster={poster}
                    legend={poster.legend}
                    closed={busy}
                    width={column}
                    inks={inks}
                    accent={accent}
                    colour={colour}
                    sky={sky}
                  />
                </View>
              ) : null}
            </View>
          ) : null}
          <View style={[styles.column, styles.end, { width: column }]}>
            <Divider width={column} inks={inks} icon={icon} />
            <Guests ids={guests} width={column} inks={inks} />
            {bonus ? <Ticket icon={bonus.icon} text={t(bonus.words)} width={column} inks={inks} /> : null}
          </View>
        </ThemeProvider>
      ) : (
        <Memory width={column} />
      )}
    </PosterPaper>
  );
}

const BONUS = {
  buttons: { icon: 'buttons', words: 'festival.bonus.buttons' },
  thread: { icon: 'thread', words: 'festival.bonus.thread' },
  light: { icon: 'light', words: 'festival.bonus.light' },
  hearts: { icon: 'heart', words: 'festival.bonus.hearts' },
  xp: { icon: 'medal', words: 'festival.bonus.xp' },
} as const satisfies Record<keyof NonNullable<EventDef['bonus']>, { icon: IconName; words: string }>;

const LANTERN = 'memory-lantern';
/** Between two festivals: whoever has such a lantern does not have to wait. */
function Memory({ width }: { width: number }) {
  const t = useText();
  const has = useGame((g) => (g.player.bag[LANTERN] ?? 0) > 0);
  const lantern = useGame((g) => g.content.itemById.get(LANTERN));
  if (!has || !lantern) return null;
  return (
    <View style={[styles.column, styles.end, { width }]}>
      <Rows>
        <Row
          icon={iconOr(lantern.icon, 'lantern')}
          title={t('festival.memory', { lantern: lantern.name })}
          onPress={() => nav.push('bag', { item: LANTERN })}
          testID="memory"
        />
      </Rows>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { gap: SPACE.small },
  // the ribbon is glued over the lower edge of the picture
  ribbon: { marginTop: -SPACE.large },
  column: { alignSelf: 'center' },
  story: { marginTop: SPACE.normal, gap: SPACE.small },
  large: { fontSize: 20, lineHeight: 30 },
  path: { marginTop: SPACE.large },
  end: { marginTop: SPACE.large, gap: SPACE.normal },
});
