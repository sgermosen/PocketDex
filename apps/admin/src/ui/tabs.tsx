import type { KeyboardEvent, ReactNode } from 'react';
import { useId, useRef } from 'react';
import type { IconName } from './icon.tsx';
import { Icon } from './icon.tsx';

export interface Tab<V extends string> {
  value: V;
  label: string;
  count?: number;
  icon?: IconName;
}

/** Tabs for parts of one page. Arrow keys move between them. */
export function Tabs<V extends string>({
  label,
  value,
  tabs,
  onChange,
  children,
}: {
  label: string;
  value: V;
  tabs: ReadonlyArray<Tab<V>>;
  onChange: (value: V) => void;
  children: ReactNode;
}) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const move = (event: KeyboardEvent): void => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : undefined;
    if (step === undefined && target === undefined) return;
    event.preventDefault();
    const now = tabs.findIndex((x) => x.value === value);
    const index = target ?? (now + step! + tabs.length) % tabs.length;
    onChange(tabs[index]!.value);
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus();
  };
  return (
    <>
      <div className="tabs" role="tablist" aria-label={label} ref={list} onKeyDown={move}>
        {tabs.map((x) => (
          <button
            key={x.value}
            type="button"
            role="tab"
            className="tab"
            id={`${id}-${x.value}`}
            aria-selected={x.value === value}
            aria-controls={`${id}-panel`}
            tabIndex={x.value === value ? 0 : -1}
            onClick={() => onChange(x.value)}
          >
            {x.icon && <Icon name={x.icon} size={16} />}
            {x.label}
            {x.count !== undefined && <span className="tab-count">{x.count}</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${value}`}>
        {children}
      </div>
    </>
  );
}
