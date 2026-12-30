import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { nav, useNewer } from '../../nav/index.ts';
import { useDevice, useGame, useSession } from '../../state/index.ts';
import { Button, Icon, Page, Row, Rows, SPACE, useText, Words } from '../../ui/index.ts';
import { ChildCard } from './ChildCard.tsx';
import { doors, newsOf, reasonOf } from './doors.ts';
import { NewsCard, NoNumbers } from './News.tsx';
import { RemindTray } from './RemindTray.tsx';
import { remindText } from './remind.ts';
import { lastWalk, lastWalkText, questionFor } from './report.ts';
import { choose, useFamily } from './use-days.ts';
import { InTheStore, TooOld } from './Version.tsx';

/** useGrownUpDoor (nav/Screens.tsx) hears of it and closes all pages of the grown-ups: nothing to go back to by hand. */
const giveBack = (): void => useDevice.getState().closeParentArea();

/**
 * The room behind the teacup, for somebody who has ten seconds: how were they today, does somebody ask me something. Everything else is a door
 * further down. It answers first and explains second, and it neither praises nor warns.
 */
export function ParentsScreen() {
  const t = useText();
  const { fontScale } = useWindowDimensions();
  const session = useSession();
  const family = useFamily();
  const species = useGame((g) => g.content.species);
  const trail = useGame((g) => g.player.trail);
  const isGrownUp = useGame((g) => g.player.profile.ageBand === 'adult');
  const reminder = useDevice((d) => d.settings.reminder);
  const { holder, now } = family;
  const newer = useNewer();

  const news = newsOf(session);
  const walk = lastWalk(family.report, holder === 'grownUp' ? null : trail);
  const last = walk && lastWalkText(t, walk.day, now);
  const children = family.people.filter((one) => one.role === 'kid');
  // a guest, or a grown-up without children in the family: whoever plays here is the one to ask about
  const shown = children.length > 0 ? children : family.people.slice(0, 1);

  return (
    <Page
      title={t('parents.title')}
      ground="paper"
      onBack={nav.back}
      testID="parents"
      footer={
        <Button
          label={t('parents.giveBack')}
          icon="sign-check"
          wide
          // on one line it looks like a farewell, on two like a warning. Large letters may need both
          lines={fontScale > 1.15 ? 2 : 1}
          feeling="close"
          onPress={giveBack}
          testID="parents-give-back"
        />
      }
    >
      {last ? (
        <View style={styles.last} accessible accessibilityRole="text" accessibilityLabel={last} testID="last-walk">
          <Icon name="steps" size={28} />
          <Words kind="strong" style={styles.shrink}>
            {last}
          </Words>
        </View>
      ) : null}

      {/* the first of all: whoever has to sign in again cannot do that before, either */}
      {newer?.tooOld ? <TooOld version={newer.version} /> : null}
      {news.map((one) => (
        <NewsCard key={one} news={one} />
      ))}
      {/* whoever has to sign in again first, is paused or needs a newer app has read already why there are no numbers */}
      {family.state === 'problem' && !reasonOf(news) && !newer?.tooOld ? (
        <NoNumbers again={family.again} old={family.report !== null} />
      ) : null}

      {shown.map((person) => (
        <ChildCard
          key={person.playerId}
          person={person}
          day={family.daysOf(person.playerId)?.findLast((one) => one.dayKey === now) ?? null}
          loading={family.state === 'loading'}
          question={questionFor(person.playerId, now, species)}
          {...(holder === 'child'
            ? {}
            : {
                onPress: () => {
                  choose(person.playerId);
                  nav.push('report');
                },
              })}
        />
      ))}

      <Rows>
        {doors(session)
          .filter((door) => nav.has(door.screen))
          .map((door) => (
            <Row
              key={door.id}
              icon={door.icon}
              title={t(`parents.door.${door.id}.title`)}
              text={t(`parents.door.${door.id}.text`)}
              onPress={() => {
                if (door.screen === 'report') choose(null);
                door.open(nav);
              }}
              testID={`door-${door.id}`}
            />
          ))}
      </Rows>
      {isGrownUp ? (
        <Rows>
          <Row
            icon="calendar"
            title={t('parents.remind.title')}
            text={remindText(t, reminder)}
            onPress={() => nav.tray(RemindTray)}
            testID="remind-row"
          />
        </Rows>
      ) : null}
      {newer && !newer.tooOld ? <InTheStore version={newer.version} /> : null}
      {holder === 'child' ? (
        <Words align="center" color="soft">
          {t('parents.elsewhere')}
        </Words>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  last: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  shrink: { flexShrink: 1 },
});
