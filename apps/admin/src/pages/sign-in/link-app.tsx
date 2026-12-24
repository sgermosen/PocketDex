/** Links an authenticator app and shows the recovery codes once. Used on the first visit and on the account page. */

import type { RouteReply } from '@game/core';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useClient, useSession } from '../../api/context.tsx';
import type { Loaded } from '../../hooks/use-load.ts';
import { useLoad } from '../../hooks/use-load.ts';
import { Button } from '../../ui/button.tsx';
import { CopyButton } from '../../ui/copy.tsx';
import { useAction } from '../../ui/dialog.tsx';
import { Checkbox, TextField } from '../../ui/field.tsx';
import { QrCode } from '../../ui/qr.tsx';
import { FailureNote, LoadView, Skeleton } from '../../ui/states.tsx';
import { t } from './texts.ts';

/** 'JBSWY3DPEHPK3PXP' -> 'JBSW Y3DP EHPK 3PXP' */
const inGroups = (secret: string): string => secret.replace(/(.{4})(?=.)/g, '$1 ');

type NewKey = RouteReply<'POST /admin/api/otp/setup'>;

/** Every request makes another key and the last one counts, so there must be only one, however often React asks. */
function useNewKey(): Loaded<NewKey> {
  const client = useClient();
  const request = useRef<Promise<NewKey>>(undefined);
  return useLoad('otp-setup', () => {
    request.current ??= client.call('POST /admin/api/otp/setup').catch((error: unknown) => {
      request.current = undefined;
      throw error;
    });
    return request.current;
  });
}

export function LinkApp({ onLinked }: { onLinked: (recoveryCodes: string[]) => void }) {
  const setup = useNewKey();
  const client = useClient();
  const [code, setCode] = useState('');
  const { busy, failure, run } = useAction();
  const digits = code.replace(/\s/g, '');

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (digits.length !== 6) return;
    void run(async () => {
      const { recoveryCodes } = await client.call('POST /admin/api/otp/confirm', { body: { otp: digits } });
      onLinked(recoveryCodes);
    });
  };

  return (
    <LoadView load={setup} waiting={<Skeleton height={228} />}>
      {({ secret, uri }) => (
        <form className="stack" onSubmit={submit} noValidate>
          <div className="link-app">
            <QrCode text={uri} label={t.otpPicture} />
            <div className="stack" style={{ gap: 14 }}>
              <p className="strong">{t.otpScan}</p>
              <div>
                <p className="muted small">{t.otpType}</p>
                <p className="link-secret">
                  <code>{inGroups(secret)}</code>
                </p>
                <CopyButton text={secret} />
              </div>
            </div>
          </div>
          <TextField
            label={t.otpCode}
            className="input-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            value={code}
            onChange={setCode}
            error={failure?.kind === 'refused' ? t.otpWrong : undefined}
          />
          {failure && failure.kind !== 'refused' && <FailureNote failure={failure} />}
          <div>
            <Button kind="primary" type="submit" busy={busy} disabled={digits.length !== 6}>
              {t.otpConfirm}
            </Button>
          </div>
        </form>
      )}
    </LoadView>
  );
}

function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function RecoveryCodes({ codes, done, onDone }: { codes: readonly string[]; done: string; onDone: () => void }) {
  const { email } = useSession();
  const [stored, setStored] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => list.current?.focus(), []);
  return (
    <div className="stack">
      <ol className="recovery-codes" ref={list} tabIndex={-1} aria-label={t.codesTitle}>
        {codes.map((code) => (
          <li key={code}>
            <code>{code}</code>
          </li>
        ))}
      </ol>
      <div className="row row-wrap">
        <Button
          small
          icon="download"
          onClick={() => download('recovery-codes.txt', t.codesFile(email) + codes.join('\n') + '\n')}
        >
          {t.codesDownload}
        </Button>
        <CopyButton text={codes.join('\n')} label={t.codesCopy} />
      </div>
      <Checkbox checked={stored} onChange={setStored}>
        {t.codesSaved}
      </Checkbox>
      <div>
        <Button kind="primary" disabled={!stored} onClick={onDone}>
          {done}
        </Button>
      </div>
    </div>
  );
}
