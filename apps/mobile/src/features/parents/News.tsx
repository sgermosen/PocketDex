import { dayKey } from '@game/core';
import type { Translator } from '@game/i18n';
import { StyleSheet, View } from 'react-native';
import brand from '../../../../../brand.json';
import type { SessionStore } from '../../contracts/state.ts';
import { nav, openOutside, useNewer } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import { Button, Card, colours, Icon, problemText, SPACE, toSay, useText, Words } from '../../ui/index.ts';
import type { News } from './doors.ts';

interface Said {
  icon: IconName;
  title: string;
  text?: string;
  /** Left out: there is nothing to do, or its page does not exist yet. */
  onPress?: (() => void) | false;
  /** Leaves the app instead of leading to a page. Then no arrow, and the address keeps its line on a narrow phone. */
  outside?: boolean;
}
function say(t: Translator, news: News, { approvals, deleteAfter }: SessionStore): Said {
  switch (news) {
    case 'questions': {
      const names = [...new Set(approvals.map(({ kid }) => t.nickname(kid.nickname)))];
      return {
        icon: 'approvals',
        title: t('parents.news.questions', { count: approvals.length }),
        text: t('parents.news.questionsFrom', { names: t.list(names) }),
        onPress: nav.has('approvals') && (() => nav.push('approvals')),
      };
    }
    case 'letter':
      return {
        icon: 'envelope',
        title: t('parents.news.letter'),
        text: t('parents.news.letterText'),
        onPress: () => nav.push('account'),
      };
    case 'ending':
      return {
        icon: 'calendar',
        title: t('parents.news.ending', { date: t.date(dayKey({ now: deleteAfter ?? 0, tz: services.clock.tz() })) }),
        text: t('parents.news.endingText'),
        onPress: () => nav.push('account', { step: 'manage' }),
      };
    case 'suspended':
      return {
        icon: 'envelope',
        title: problemText(t, 'suspended'),
        onPress: () => void openOutside(`mailto:${brand.supportEmail}`),
        outside: true,
      };
    case 'expired':
      return {
        icon: 'phone',
        title: problemText(t, 'expired'),
        text: t('parents.news.expiredText'),
        onPress: () => nav.push('account'),
      };
  }
}

/** Something that waits for a grown-up. Warm paper instead of red ink: nothing here is an alarm. */
export function NewsCard({ news }: { news: News }) {
  const t = useText();
  const { icon, title, text, onPress, outside } = say(t, news, useSession());
  const label = text ? `${toSay(title)} ${text}` : title;
  const inside = (
    <>
      <Icon name={icon} size={44} />
      <View style={styles.words}>
        <Words kind="strong">{title}</Words>
        {text ? <Words kind="label">{text}</Words> : null}
      </View>
      {onPress && !outside ? <Icon name="sign-next" size={22} color={colours.ink} /> : null}
    </>
  );
  const testID = `news-${news}`;
  return onPress ? (
    <Card look="felt" colour={colours.honey} label={label} onPress={onPress} style={styles.news} testID={testID}>
      {inside}
    </Card>
  ) : (
    <View accessible accessibilityRole="text" accessibilityLabel={label} testID={testID}>
      <Card look="felt" colour={colours.honey} style={styles.news}>
        {inside}
      </Card>
    </View>
  );
}

/** Offline or refused. Everything that is known stays where it is. old = there are numbers on this page, from before. */
export function NoNumbers({ again, old }: { again(): void; old: boolean }) {
  const t = useText();
  // nobody gets them by trying again: our server does not understand this app any more
  const tooOld = useNewer()?.tooOld ?? false;
  return (
    <Card style={styles.none} testID="no-numbers">
      <View style={styles.why}>
        <Icon name="sign-offline" size={30} color={colours.navy} />
        <Words style={styles.words}>
          {t(tooOld ? 'parents.version.noNumbers' : old ? 'parents.older' : 'parents.later')}
        </Words>
      </View>
      {tooOld ? null : (
        <Button label={t('common.button.tryAgain')} icon="sign-again" kind="secondary" onPress={again} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  news: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1, gap: 2 },
  none: { gap: SPACE.medium },
  why: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
});
