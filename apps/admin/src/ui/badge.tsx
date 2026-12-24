import type { ReactNode } from 'react';
import type { IconName } from './icon.tsx';
import { Icon } from './icon.tsx';

export type BadgeTone = 'plain' | 'outline' | 'good' | 'warn' | 'bad' | 'info';

export const Badge = ({
  tone = 'plain',
  icon,
  children,
}: {
  tone?: BadgeTone;
  icon?: IconName;
  children: ReactNode;
}) => (
  <span className={`badge badge-${tone}`}>
    {icon && <Icon name={icon} size={14} weight={2.1} />}
    {children}
  </span>
);
