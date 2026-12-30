/** What the panel at the lower edge says: who is there, how far, what came out of the well. */
import type { GameErrorCode, Grant, Species } from '@game/core';
import { isFree, isPicked, minuteOfDay } from '@game/core';
import type { Neighbour, WellPlace } from '@game/globe';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import { iconOr } from '../../ui/icons/names.ts';
import type { IconName } from '../../ui/index.ts';
import { Icon, IconButton, Live, Portrait, SPACE, toSay, useText, Words } from '../../ui/index.ts';
import type { Close } from './around.ts';
import { roughly } from './around.ts';
import { LARGE_LETTERS, useShort } from './short.ts';

interface LineProps {
  picture: (size: number) => React.ReactNode;
  title: string;
  text: string;
  /** Where there is no room for all of the text. An ear gets all of it. null = the title is enough. */
  shown?: string | null;
  /** The button has just said no. Where there is little room this stands alone: who is there was said before. */
  answers?: boolean;
  /** One more thing within reach. */
  other?: React.ReactNode;
}
function Line({ picture, title, text, shown = text, answers = false, other }: LineProps) {
  const { width, fontScale } = useWindowDimensions();
  const small = width < 360;
  /** Not everything fits beside each other. The words come first: what the picture shows can be seen above, and on the big button. */
  const tight = small || fontScale > LARGE_LETTERS;
  return (
    <View style={styles.line}>
      {tight && other ? null : picture(small ? 64 : 72)}
      {/* the way is told in tens of metres, so an ear hears every ten steps or so that they come closer */}
      <Live
        style={styles.words}
        accessible
        says={toSay(title, text)}
        {...(shown === text ? {} : { accessibilityLabel: toSay(title, text) })}
      >
        {/* a name is one word and cannot go on in a second line: it gets smaller */}
        {tight && answers ? null : (
          <Words kind="heading" lines={tight && title.includes(' ') ? 2 : 1}>
            {title}
          </Words>
        )}
        {shown ? <Words kind="body">{shown}</Words> : null}
      </Live>
      {other}
    </View>
  );
}

export interface SomebodyProps {
  species: Species;
  close: Close<Neighbour>;
  calm: boolean;
  /** Why it did not work a moment ago. */
  no: GameErrorCode | null;
  other?: React.ReactNode;
}
export function Somebody({ species, close, calm, no, other }: SomebodyProps) {
  const t = useText();
  const friend = useGame((g) => (g.player.album[species.id]?.purified ?? 0) > 0);
  const { reach, metres, item } = close;
  const waiting = reach && !calm;
  const visits = 'kind' in item.spawn && item.spawn.atHome === true;
  /** Whom the family looks for: called a moment ago, or they have met before in the Mist. */
  const back = 'kind' in item.spawn && (visits || isFree(item.spawn.kind));
  /** A small child looks for the one that it has just picked in the bag. There it had a name. */
  const picked = useGame((g) => isPicked(g.player, species.id)) && visits;
  const short = useShort();
  const away =
    item.from.kind === 'personal'
      ? t('home.near.here')
      : t('home.near.away', { distance: t.distance(roughly(metres)) });
  return (
    <Line
      picture={(size) =>
        waiting ? (
          <Icon name="stand-still" size={size} />
        ) : (
          <Portrait species={species} size={size} look={friend ? 'friend' : back ? 'misted' : 'shape'} />
        )
      }
      title={friend || picked ? species.name : t(back ? 'home.near.there' : 'home.near.somebody')}
      text={
        no
          ? t(`common.error.${no}`)
          : waiting
            ? t('home.near.standStill')
            : reach
              ? away
              : `${away}. ${t('home.near.closer')}.`
      }
      {...(short && !waiting && !no ? { shown: reach ? null : away } : {})}
      answers={no !== null}
      // whoever still walks has one thing to do: stand still
      other={waiting ? null : other}
    />
  );
}

export function WellLine({
  close,
  no,
  other,
}: {
  close: Close<WellPlace>;
  no: GameErrorCode | null;
  other?: React.ReactNode;
}) {
  const t = useText();
  const { item, metres, reach } = close;
  const away =
    item.at.kind === 'walkby' ? t('home.near.here') : t('home.near.away', { distance: t.distance(roughly(metres)) });
  const { restsUntil } = item;
  const short = useShort();
  return (
    <Line
      picture={(size) => <Icon name="stage-well" size={size} />}
      title={t('home.well.title')}
      text={
        no
          ? t(`common.error.${no}`)
          : restsUntil !== undefined
            ? t('home.well.rests', { time: t.time(minuteOfDay({ now: restsUntil, tz: services.clock.tz() })) })
            : reach
              ? away
              : `${away}. ${t('home.near.closer')}.`
      }
      {...(short && restsUntil === undefined && !no ? { shown: reach ? null : away } : {})}
      answers={no !== null}
      other={other}
    />
  );
}

/** What flew out of the well, as small pictures. The numbers fly into the bag at the same time. */
export function Found({ grants }: { grants: Grant[] }) {
  const t = useText();
  const { itemById } = useGame((g) => g.content);
  const things = grants.flatMap((grant): Array<{ icon: IconName; name: string; count: number }> => {
    if (grant.type === 'buttons') return [{ icon: 'buttons', name: t('common.word.buttons'), count: grant.amount }];
    if (grant.type !== 'item') return [];
    const item = itemById.get(grant.id);
    return [{ icon: iconOr(item?.icon ?? grant.id, 'gift'), name: item?.name ?? '', count: grant.qty }];
  });
  return (
    <Live
      style={styles.found}
      accessible
      says={toSay(
        t('home.well.found'),
        t.list(things.map(({ count, name }) => t('common.timesItem', { count, item: name }))),
      )}
    >
      <Words kind="heading" align="center">
        {t('home.well.found')}
      </Words>
      <View style={styles.things}>
        {things.map(({ icon, name, count }, i) => (
          <View
            key={`${icon}-${i}`}
            style={styles.thing}
            accessible
            accessibilityLabel={t('common.timesItem', { count, item: name })}
          >
            <Icon name={icon} size={48} />
            <Words kind="label">{count > 1 ? `${count}` : ' '}</Words>
          </View>
        ))}
      </View>
    </Live>
  );
}

export function Nobody() {
  const t = useText();
  return (
    <View style={styles.line}>
      <Icon name="look-up" size={56} />
      <Words kind="strong" style={styles.words}>
        {t('home.near.nobody')}
      </Words>
    </View>
  );
}

/** The other thing within reach, next to the one that the panel talks about. */
export const Other = ({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) => (
  <IconButton
    icon={icon}
    label={label}
    kind="secondary"
    size={64}
    onPress={onPress}
    disabled={disabled ?? false}
    testID="other-reach"
  />
);

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: 2 },
  found: { alignItems: 'center', gap: SPACE.small },
  things: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACE.medium },
  thing: { alignItems: 'center' },
});
