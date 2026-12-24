import type { AnchorHTMLAttributes, ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react';
import type { IconName } from './icon.tsx';
import { Icon } from './icon.tsx';

export type ButtonKind = 'primary' | 'secondary' | 'quiet' | 'danger';

interface Look {
  kind?: ButtonKind;
  small?: boolean;
  icon?: IconName;
  children: ReactNode;
}

const classOf = (kind: ButtonKind, small?: boolean): string => `button button-${kind}${small ? ' button-small' : ''}`;

interface ButtonProps extends Look, Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'> {
  /** Work is going on: the button keeps its place and its focus, but ignores further clicks. */
  busy?: boolean;
}

export function Button({
  kind = 'secondary',
  small,
  icon,
  busy,
  children,
  onClick,
  type = 'button',
  ...rest
}: ButtonProps) {
  const click = (event: MouseEvent<HTMLButtonElement>): void => {
    if (busy) event.preventDefault();
    else onClick?.(event);
  };
  return (
    <button {...rest} type={type} className={classOf(kind, small)} aria-busy={busy || undefined} onClick={click}>
      {busy ? <span className="spinner" /> : icon ? <Icon name={icon} size={small ? 16 : 17} /> : null}
      {children}
    </button>
  );
}

interface ButtonLinkProps extends Look, Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children' | 'className'> {
  href: string;
}

export function ButtonLink({ kind = 'secondary', small, icon, children, ...rest }: ButtonLinkProps) {
  return (
    <a {...rest} className={classOf(kind, small)}>
      {icon ? <Icon name={icon} size={small ? 16 : 17} /> : null}
      {children}
    </a>
  );
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'> {
  icon: IconName;
  /** Read by screen readers and shown as a tooltip. */
  label: string;
  ref?: Ref<HTMLButtonElement>;
}

export function IconButton({ icon, label, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button {...rest} type={type} className="icon-button" aria-label={label} title={label}>
      <Icon name={icon} />
    </button>
  );
}
