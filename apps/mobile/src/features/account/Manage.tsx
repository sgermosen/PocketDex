import type { MemberInfo } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { askGrownUp, nav } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useSession } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Button,
  Card,
  Icon,
  KeeperMedallion,
  problemText,
  Row,
  Rows,
  SPACE,
  tell,
  toast,
  useText,
  Words,
} from '../../ui/index.ts';
import { asFile, dayOf, FILE, phonesOf } from './account.ts';
import { ChildPage } from './ChildPage.tsx';
import { FamilyName } from './FamilyName.tsx';
import { Leave } from './Leave.tsx';
import { signOut } from './leaving.ts';
import { NameAndFigure } from './NameAndFigure.tsx';
import { PhoneRow, usePhones } from './Phones.tsx';
import { Leaf, Note } from './parts.tsx';

/** A page inside of this one. Ids, not people: whoever is deleted on another phone is gone here as well. */
type Inside = { page: 'child' | 'figure' | 'leave'; kid?: string } | null;

/** For grown-ups: the family, its phones, what we know, and the way out. Everything that leaves is two touches away. */
export function Manage({ back, onLetter }: { back: (() => void) | null; onLetter(): void }) {
  const [inside, setInside] = useState<Inside>(null);
  const member = useSession((s) => s.family?.members.find((one) => one.playerId === inside?.kid));
  if (inside?.page === 'leave' && (member || !inside.kid))
    return (
      <Leave
        {...(member ? { kid: member } : {})}
        back={() => setInside(member ? { page: 'child', kid: member.playerId } : null)}
        onGone={() => setInside(null)}
      />
    );
  if (inside?.page === 'figure' && member)
    return <NameAndFigure kid={member} back={() => setInside({ page: 'child', kid: member.playerId })} />;
  if (inside?.page === 'child' && member)
    return (
      <ChildPage
        kid={member}
        back={() => setInside(null)}
        onFigure={() => setInside({ page: 'figure', kid: member.playerId })}
        onDelete={() => setInside({ page: 'leave', kid: member.playerId })}
      />
    );
  return (
    <Overview
      back={back}
      onLetter={onLetter}
      onChild={({ playerId }) => setInside({ page: 'child', kid: playerId })}
      onLeave={() => setInside({ page: 'leave' })}
    />
  );
}

interface OverviewProps {
  back: (() => void) | null;
  onLetter(): void;
  onChild(kid: MemberInfo): void;
  onLeave(): void;
}
function Overview({ back, onLetter, onChild, onLeave }: OverviewProps) {
  const t = useText();
  const { family, email, emailVerified, deleteAfter, problem } = useSession();
  const phones = usePhones();
  const save = useExport();
  const [leaving, setLeaving] = useState(false);
  const paused = problem === 'suspended';
  const members = family?.members ?? [];
  const kids = members.filter((one) => one.role === 'kid');
  const people = phonesOf(phones.value, members);
  const lastDay = deleteAfter === null ? null : t.date(dayOf(deleteAfter, services.clock.tz()), 'full');

  const out = async (): Promise<void> => {
    setLeaving(true);
    await signOut();
    setLeaving(false);
  };

  return (
    <Leaf title={t('account.title')} back={back}>
      {lastDay ? <Ending day={lastDay} /> : null}
      {paused ? <Note icon="sign-info" text={problemText(t, 'suspended')} /> : null}

      <Group title={t('account.manage.family')}>
        <Rows>
          <FamilyName key={family?.name} name={family?.name ?? ''} fixed={paused || !family} />
          {email ? (
            <Row icon="envelope" title={t('account.manage.address')} text={email} testID="account-address" />
          ) : null}
          {emailVerified ? null : (
            <Row
              icon="postman"
              title={t('account.manage.letter')}
              text={t('account.manage.letterText')}
              onPress={onLetter}
              testID="account-to-letter"
            />
          )}
        </Rows>
      </Group>

      {kids.length > 0 || (emailVerified && nav.has('pairPhone')) ? (
        <Group title={t('account.manage.children')}>
          <Rows>
            {kids.map((kid) => (
              <Row
                key={kid.playerId}
                picture={<KeeperMedallion avatar={kid.avatar} size={52} label={t.nickname(kid.nickname)} />}
                title={t.nickname(kid.nickname)}
                text={t(`common.ageBand.${kid.ageBand}`)}
                onPress={() => onChild(kid)}
                testID={`account-child-${kid.playerId}`}
              />
            ))}
            {emailVerified && !paused && nav.has('pairPhone') ? (
              <Row
                icon="phone-pair"
                title={t('account.manage.addChild')}
                text={t('account.manage.addChildText')}
                onPress={() => nav.push('pairPhone', { add: true })}
                testID="account-add-child"
              />
            ) : null}
          </Rows>
        </Group>
      ) : null}

      <Group title={t('account.manage.phones')}>
        {phones.state === 'problem' ? <Missing error={phones.error} again={phones.again} /> : null}
        {people.length > 0 ? (
          <Rows>
            {people.flatMap(({ member, phones: own }) =>
              own.map((phone) => <PhoneRow key={phone.id} phone={phone} member={member} named onGone={phones.again} />),
            )}
          </Rows>
        ) : phones.state === 'loading' ? (
          <Words color="soft">{t('common.network.loading')}</Words>
        ) : null}
      </Group>

      <Group title={t('account.manage.have')}>
        <Rows>
          <Row
            icon="sign-share"
            title={t('account.manage.export')}
            text={save.busy ? t('common.network.loading') : t('account.manage.exportText')}
            onPress={() => void save.run()}
            disabled={save.busy}
            testID="account-export"
          />
          <Row
            icon="safety"
            title={t('account.manage.privacy')}
            onPress={() => nav.push('legal', { text: 'privacy-notice' })}
          />
          <Row
            icon="approvals"
            title={t('account.manage.terms')}
            onPress={() => nav.push('legal', { text: 'terms-of-use' })}
          />
        </Rows>
      </Group>

      <Group title={t('account.manage.leave')}>
        <Rows>
          <Row
            icon="sign-leave"
            title={t('account.manage.signOutHere')}
            text={t(leaving ? 'common.network.loading' : 'account.manage.signOutHereText')}
            onPress={() => void out()}
            disabled={leaving}
            testID="account-sign-out"
          />
          <Row
            icon="sign-trash"
            title={t('account.manage.delete')}
            text={lastDay ? t('account.manage.deleteAsked', { date: lastDay }) : t('account.manage.deleteText')}
            onPress={lastDay ? undefined : onLeave}
            testID="account-delete"
          />
        </Rows>
      </Group>
    </Leaf>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <Words kind="heading" style={styles.title}>
        {title}
      </Words>
      {children}
    </View>
  );
}

/** Somebody has asked to leave. One calm line, and one touch takes it back. */
function Ending({ day }: { day: string }) {
  const t = useText();
  const [busy, setBusy] = useState(false);
  async function keep(): Promise<void> {
    setBusy(true);
    try {
      await services.net.call('POST /v1/account/keep');
      await useSession.getState().refresh();
      toast({ text: t('account.manage.kept'), icon: 'account', key: 'account' });
    } catch (error) {
      toast({ text: problemText(t, error), key: 'refused' });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card style={styles.ending} testID="account-ending">
      <Icon name="calendar" size={52} />
      <Words kind="heading" align="center">
        {t('account.manage.ends', { date: day })}
      </Words>
      <Words align="center" color="soft">
        {t('account.manage.endsText')}
      </Words>
      <Button
        label={t('account.manage.keep')}
        icon="tab-family"
        busy={busy}
        onPress={() => void keep()}
        testID="account-keep"
      />
    </Card>
  );
}

/** The list did not come. What was known before stays below. */
export function Missing({ error, again }: { error: unknown; again(): void }) {
  const t = useText();
  return (
    <Card style={styles.missing}>
      <Words align="center">{problemText(t, error)}</Words>
      <Button
        label={t('common.button.tryAgain')}
        icon={'sign-again' satisfies IconName}
        kind="secondary"
        onPress={again}
      />
    </Card>
  );
}

const clearAway = (): void => void services.assets.discard(FILE).catch(() => undefined);
/** Everything that we know, handed over as a file. It has the address and the days of the children in it, so it goes when this page is left. */
function useExport(): { busy: boolean; run(): Promise<void> } {
  const t = useText();
  const [busy, setBusy] = useState(false);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    // also when it comes: an app that was closed over an open file could not clean up
    clearAway();
    return () => {
      open.current = false;
      clearAway();
    };
  }, []);
  async function run(): Promise<void> {
    if (busy || !(await askGrownUp())) return;
    setBusy(true);
    try {
      const everything = await services.net.call('GET /v1/account/export');
      // it takes a while, and somebody has left meanwhile: nobody would clean up behind them
      if (!open.current) return;
      const file = await services.assets.temporary(FILE, asFile(everything));
      if (!open.current) return clearAway();
      const shared = typeof file !== 'number' && (await services.device.shareFile(file.uri, 'application/json'));
      if (!shared)
        await tell({
          title: t('account.manage.export'),
          text: t('account.manage.exportNo'),
          icon: 'sign-phone',
          grownUp: true,
        });
    } catch (error) {
      toast({ text: problemText(t, error), key: 'refused' });
    } finally {
      setBusy(false);
    }
  }
  return { busy, run };
}

const styles = StyleSheet.create({
  group: { gap: SPACE.small },
  title: { marginLeft: SPACE.tiny },
  ending: { alignItems: 'center', gap: SPACE.small },
  missing: { alignItems: 'center', gap: SPACE.small },
});
