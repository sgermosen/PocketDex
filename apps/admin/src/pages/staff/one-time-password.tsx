/** Shows a one-time password. Now is the only moment: no page and no person can see it again. */
import { Button } from '../../ui/button.tsx';
import { CopyButton } from '../../ui/copy.tsx';
import { Dialog, DialogBody, DialogFoot } from '../../ui/dialog.tsx';
import { Note } from '../../ui/states.tsx';
import { t } from './texts.ts';

export const OneTimePassword = ({
  title,
  password,
  onClose,
}: {
  title: string;
  password: string;
  onClose: () => void;
}) => (
  <Dialog title={title} onClose={onClose}>
    <DialogBody>
      <Note tone="warn" title={t.oneTime}>
        <p>{t.oneTimeText}</p>
      </Note>
      <div className="one-time">
        <code>{password}</code>
        <CopyButton text={password} />
      </div>
    </DialogBody>
    <DialogFoot>
      <Button kind="primary" onClick={onClose}>
        {t.done}
      </Button>
    </DialogFoot>
  </Dialog>
);
