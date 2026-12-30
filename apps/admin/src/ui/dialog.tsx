/** Dialogs on top of the browser's own <dialog>: focus stays inside, Escape closes, focus returns afterwards. */
import type { FormEvent, ReactNode } from 'react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { Failure } from '../api/failure.ts';
import { asFailure } from '../api/failure.ts';
import type { ButtonKind } from './button.tsx';
import { Button, IconButton } from './button.tsx';
import { TextArea } from './field.tsx';
import type { IconName } from './icon.tsx';
import { Icon } from './icon.tsx';
import { FailureNote } from './states.tsx';
import { t } from './texts.ts';

const FIRST_FIELD =
  '.dialog-body :is(select, textarea, input:not([type="checkbox"], [type="radio"]), input[type="radio"]:checked)';

export function Dialog({
  title,
  wide,
  onClose,
  children,
}: {
  title: string;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const element = ref.current;
    element?.showModal();
    // The browser chooses the button that closes. Whoever has to write something starts there instead.
    element?.querySelector<HTMLElement>(FIRST_FIELD)?.focus();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dialog${wide ? ' dialog-wide' : ''}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-head">
        <h2 id={titleId}>{title}</h2>
        <IconButton icon="close" label={t.close} onClick={onClose} />
      </div>
      {children}
    </dialog>
  );
}

export const DialogBody = ({ children }: { children: ReactNode }) => <div className="dialog-body">{children}</div>;
export const DialogFoot = ({ children }: { children: ReactNode }) => <div className="dialog-foot">{children}</div>;

/** Runs one action, remembers that it is running and what went wrong. */
export function useAction(): {
  busy: boolean;
  failure: Failure | undefined;
  run: (action: () => Promise<void>) => Promise<boolean>;
  clear: () => void;
} {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure>();
  const run = async (action: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setFailure(undefined);
    try {
      await action();
      return true;
    } catch (error) {
      setFailure(asFailure(error));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, failure, run, clear: () => setFailure(undefined) };
}

export interface Effect {
  icon: IconName;
  text: ReactNode;
  tone?: 'good' | 'bad';
}

/** What will happen, point by point. */
export const Effects = ({ list }: { list: readonly Effect[] }) => (
  <ul className="effects">
    {list.map((effect, i) => (
      <li key={i} data-tone={effect.tone}>
        <Icon name={effect.icon} />
        <span>{effect.text}</span>
      </li>
    ))}
  </ul>
);

export const MIN_REASON = 5;
export const reasonProblem = (reason: string): string | undefined =>
  reason.trim().length < MIN_REASON ? t.reasonShort : undefined;

/** Asks before something happens, says exactly what will happen and, where it matters, asks for the reason. */
export function ConfirmDialog({
  title,
  effects,
  children,
  confirm,
  kind = 'primary',
  reason,
  ready = true,
  onConfirm,
  onClose,
}: {
  title: string;
  effects: readonly Effect[];
  /** A function when the fields in it have to say what is missing, as soon as somebody has tried to go on. */
  children?: ReactNode | ((tried: boolean) => ReactNode);
  confirm: string;
  kind?: ButtonKind;
  reason?: { label: string; hint?: string; placeholder?: string };
  /** false: something in `children` is still missing, and nothing is sent. */
  ready?: boolean;
  /** Throws when the server refuses; the dialog then stays open and explains. */
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const { busy, failure, run } = useAction();
  const problem = reason ? reasonProblem(text) : undefined;
  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setTried(true);
    if (problem || !ready) return;
    if (await run(() => onConfirm(text.trim()))) onClose();
  };
  return (
    <Dialog title={title} onClose={onClose}>
      <form className="dialog-form" onSubmit={submit} noValidate>
        <DialogBody>
          <Effects list={effects} />
          {typeof children === 'function' ? children(tried) : children}
          {reason && (
            <TextArea
              label={reason.label}
              hint={reason.hint ?? t.reasonHint}
              value={text}
              onChange={setText}
              error={tried ? problem : undefined}
              {...(reason.placeholder ? { placeholder: reason.placeholder } : {})}
            />
          )}
          {failure && <FailureNote failure={failure} />}
        </DialogBody>
        <DialogFoot>
          <Button onClick={onClose}>{t.cancel}</Button>
          <Button kind={kind} type="submit" busy={busy}>
            {confirm}
          </Button>
        </DialogFoot>
      </form>
    </Dialog>
  );
}
