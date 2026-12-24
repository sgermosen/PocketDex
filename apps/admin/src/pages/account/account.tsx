import { useState } from 'react';
import { useSession } from '../../api/context.tsx';
import type { ThemeChoice } from '../../hooks/use-theme.ts';
import { setTheme, useTheme } from '../../hooks/use-theme.ts';
import { dateTime } from '../../lib/format.ts';
import { ROLE_NAMES } from '../../lib/names.ts';
import { Button } from '../../ui/button.tsx';
import { Card, Pairs } from '../../ui/card.tsx';
import { Dialog, DialogBody } from '../../ui/dialog.tsx';
import { Segmented } from '../../ui/field.tsx';
import { PageHead } from '../../ui/page.tsx';
import { useToast } from '../../ui/toast.tsx';
import { LinkApp, RecoveryCodes } from '../sign-in/link-app.tsx';
import { PasswordForm } from '../sign-in/password-form.tsx';
import { t } from './texts.ts';

const THEME_ICONS = { system: 'contrast', light: 'sun', dark: 'moon' } as const;

export default function AccountPage() {
  const session = useSession();
  const toast = useToast();
  const theme = useTheme();
  const [linking, setLinking] = useState(false);
  return (
    <>
      <PageHead title={t.title} text={t.text} />
      <div className="grid profile">
        <div className="stack side-by-side">
          <Card title={t.password} text={t.passwordText}>
            <PasswordForm labels={{ current: t.current, submit: t.save }} onDone={() => toast.good(t.passwordDone)} />
          </Card>
        </div>
        <div className="stack side-by-side">
          <Card title={t.you}>
            <Pairs
              list={[
                [t.email, session.email],
                [t.role, ROLE_NAMES[session.role]],
                [t.signedInUntil, dateTime(session.expiresAt)],
              ]}
            />
          </Card>
          <Card title={t.app} text={t.appText}>
            <Button icon="phone" onClick={() => setLinking(true)}>
              {t.appButton}
            </Button>
          </Card>
          <Card title={t.look} text={t.lookText}>
            <Segmented<ThemeChoice>
              label={t.look}
              value={theme}
              options={(Object.keys(t.themes) as ThemeChoice[]).map((value) => ({
                value,
                label: t.themes[value],
                icon: THEME_ICONS[value],
              }))}
              onChange={setTheme}
            />
          </Card>
        </div>
      </div>
      {linking && <LinkDialog onClose={() => setLinking(false)} />}
    </>
  );
}

function LinkDialog({ onClose }: { onClose: () => void }) {
  const [codes, setCodes] = useState<string[]>();
  return (
    <Dialog key={codes ? 'codes' : 'link'} title={codes ? t.codesTitle : t.appTitle} onClose={onClose}>
      <DialogBody>
        <p className="muted">{codes ? t.codesText : t.appHint}</p>
        {codes ? <RecoveryCodes codes={codes} done={t.codesDone} onDone={onClose} /> : <LinkApp onLinked={setCodes} />}
      </DialogBody>
    </Dialog>
  );
}
