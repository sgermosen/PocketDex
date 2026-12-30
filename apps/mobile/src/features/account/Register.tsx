import { PASSWORD_LENGTH } from '@game/core';
import { useMemo, useRef, useState } from 'react';
import { NetError } from '../../contracts/services.ts';
import { nav, openOutside } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useDevice, useSession } from '../../state/index.ts';
import type { TextFieldHandle } from '../../ui/index.ts';
import { Button, LegalText, problemText, TextField, tell, toast, useText } from '../../ui/index.ts';
import { agreement, emailLooksRight, passwordNote, yearOk } from './account.ts';
import { Host } from './Doors.tsx';
import { tellRefused } from './leaving.ts';
import { AddressField, Leaf, Lines, Note, Paper, PasswordField, useLow } from './parts.tsx';

const PAGES = 4;
const DOUBLE_TAP = 500;
/** Something about one of these belongs under its field. Everything else is said above both. */
const FIELD_OF: Readonly<Record<string, 'email' | 'password'>> = { emailTaken: 'email', weakPassword: 'password' };

/** One question after the other: what for, how old, how to sign in, agreed. Nothing leaves the phone before the last button. */
export function Register({ back, code }: { back: (() => void) | null; code: string | undefined }) {
  const t = useText();
  const [at, setAt] = useState(0);
  const [year, setYear] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  /** The server has said no. The words are for the page with the address. */
  const [no, setNo] = useState<{ code: string; error: unknown } | null>(null);
  const [notAdult, setNotAdult] = useState(false);
  /** Somebody has tried to go on: only then a page says what is missing. */
  const [tried, setTried] = useState(false);
  const low = useLow();
  const second = useRef<TextFieldHandle>(null);
  const cameAt = useRef(0);
  const box = useMemo(() => agreement(t), [t]);

  const turnTo = (page: number): void => {
    setTried(false);
    setAt(page);
    cameAt.current = services.clock.now();
  };
  /** One page for each touch, also when a slow phone has not drawn the last one yet. */
  const pageBack = (): void => {
    setTried(false);
    cameAt.current = services.clock.now();
    setAt((now) => Math.max(0, now - 1));
  };
  const goBack = busy ? () => undefined : at > 0 ? pageBack : back;
  /** Goes on when this page is complete, otherwise it says what is missing. */
  const next = (complete: boolean): void => {
    if (complete) turnTo(at + 1);
    // the second half of a double tap was meant for the page before: nobody has left anything out yet
    else if (services.clock.now() - cameAt.current > DOUBLE_TAP) setTried(true);
  };

  async function make(): Promise<void> {
    setBusy(true);
    setNo(null);
    try {
      await useSession.getState().register({
        email: email.trim(),
        password,
        birthYear: Number(year),
        ...(code ? { familyCode: code } : {}),
      });
      tellRefused();
      // the account brought a player who has not seen the welcome yet: our page with the letter is gone
      if (nav.current !== 'account')
        void tell({
          title: t('account.letter.title'),
          text: t('account.letter.text'),
          icon: 'envelope',
          grownUp: true,
        });
    } catch (error) {
      setPassword('');
      // the account is there, and only the way of the game into it has stumbled: that comes later by itself
      if (useSession.getState().status === 'signedIn') return toast({ text: problemText(t, error), key: 'refused' });
      const why = error instanceof NetError ? error.code : 'unknown';
      if (why === 'notAdult') return setNotAdult(true);
      setNo({ code: why, error });
      turnTo(2);
    } finally {
      setBusy(false);
    }
  }

  if (notAdult)
    return (
      <Leaf
        title={t('account.register.title')}
        back={null}
        picture={<Host who="wick" />}
        middle
        heading={t('account.register.noTitle')}
        text={t('account.register.noText')}
        footer={
          <Button
            label={t('account.register.noBack')}
            icon="tab-globe"
            size="big"
            wide
            // closes every page of the grown-ups, so the game that lies below them is there again
            onPress={() => useDevice.getState().closeParentArea()}
            testID="account-no"
          />
        }
      />
    );

  const step = { have: at + 1, need: PAGES };
  const frame = { title: t('account.register.title'), back: goBack, step };
  const forward = (complete: boolean) => (
    <Button
      label={t('common.button.next')}
      icon="sign-next"
      size="big"
      wide
      onPress={() => next(complete)}
      testID="account-next"
    />
  );

  if (at === 0)
    return (
      <Leaf key="why" {...frame} footer={forward(true)}>
        {code ? <Note icon="phone-pair" text={t('account.register.chair')} /> : null}
        <Lines
          title={t('account.register.why')}
          lines={[
            { icon: 'phone', text: t('account.register.whyBreaks') },
            { icon: 'tab-family', text: t('account.register.whyPhones') },
            { icon: 'friends', text: t('account.register.whyTogether') },
          ]}
        />
        <Lines
          title={t('account.register.stored')}
          lines={[
            { icon: 'envelope', text: t('account.register.storedAddress') },
            { icon: 'safety', text: t('account.register.storedPassword') },
            { icon: 'tab-album', text: t('account.register.storedGame') },
          ]}
        />
      </Leaf>
    );

  if (at === 1) {
    const right = yearOk(year, services.clock.now());
    return (
      <Leaf
        key="year"
        {...frame}
        icon="calendar"
        heading={t('account.register.yearTitle')}
        text={t('account.register.yearText')}
        footer={forward(right)}
      >
        <Paper>
          <TextField
            label={t('account.register.year')}
            value={year}
            onChangeText={(text) => setYear(text.replace(/\D/g, ''))}
            problem={
              tried && !right
                ? t(year.length < 4 ? 'account.register.yearWrong' : 'account.register.yearNever')
                : undefined
            }
            icon="sign-calendar"
            keyboardType="number-pad"
            autoComplete="off"
            maxLength={4}
            returnKeyType="next"
            onSubmitEditing={() => next(right)}
            testID="account-year"
          />
        </Paper>
      </Leaf>
    );
  }

  if (at === 2) {
    const address = emailLooksRight(email);
    const missing = passwordNote(password);
    const field = no && FIELD_OF[no.code];
    const words = no ? problemText(t, no.error) : undefined;
    const right = address && missing === 0;
    return (
      <Leaf
        key="address"
        {...frame}
        {...(low ? {} : { icon: 'handshake' as const })}
        heading={t('account.register.addressTitle')}
        footer={forward(right)}
      >
        {words && !field ? <Note icon="sign-careful" text={words} important /> : null}
        <Paper>
          <AddressField
            value={email}
            onChange={(text) => {
              setEmail(text);
              setNo(null);
            }}
            problem={field === 'email' ? words : tried && !address ? t('account.field.emailWrong') : undefined}
            onSubmit={() => second.current?.focus()}
          />
          <PasswordField
            ref={second}
            kind="new"
            value={password}
            onChange={(text) => {
              setPassword(text);
              if (field === 'password') setNo(null);
            }}
            problem={
              field === 'password'
                ? words
                : tried && missing > 0
                  ? t('account.field.passwordShort', { count: missing })
                  : undefined
            }
            // while somebody types, the same words are news and no complaint
            hint={
              password.length === 0
                ? t('account.field.passwordHint', { min: PASSWORD_LENGTH.min })
                : missing > 0
                  ? t('account.field.passwordShort', { count: missing })
                  : t('account.field.passwordLong')
            }
            onSubmit={() => next(right)}
          />
        </Paper>
      </Leaf>
    );
  }

  return (
    <Leaf
      key="terms"
      {...frame}
      icon="approvals"
      heading={t('account.register.termsTitle')}
      text={t('account.register.termsText')}
      footer={
        <Button
          label={t('account.register.make')}
          icon="tab-family"
          size="big"
          wide
          disabled={!agreed}
          busy={busy}
          onPress={() => void make()}
          testID="account-create"
        />
      }
    >
      <LegalText
        blocks={box}
        ticked={[agreed]}
        onTick={(_, on) => setAgreed(on)}
        onDocument={(text) => nav.push('legal', { text })}
        onLink={(url) => void openOutside(url)}
      />
    </Leaf>
  );
}
