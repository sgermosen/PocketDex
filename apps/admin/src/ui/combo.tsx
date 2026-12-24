/** Search field with a list of suggestions, for long lists such as all creatures. Follows the ARIA combobox pattern. */
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FieldBase } from './field.tsx';
import { Field } from './field.tsx';
import { t } from './texts.ts';

export interface Choice {
  id: string;
  label: string;
  note?: string;
  /** Small picture in front of the label. */
  mark?: ReactNode;
}

const MAX_SHOWN = 60;
const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function findChoices(choices: readonly Choice[], search: string): Choice[] {
  const words = plain(search).split(/\s+/).filter(Boolean);
  if (!words.length) return choices.slice(0, MAX_SHOWN);
  const scored = choices.flatMap((choice) => {
    const label = plain(choice.label);
    const all = `${label} ${plain(choice.note ?? '')} ${choice.id}`;
    if (!words.every((w) => all.includes(w))) return [];
    return [{ choice, rank: label.startsWith(words[0]!) ? 0 : label.includes(words[0]!) ? 1 : 2 }];
  });
  return scored
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_SHOWN)
    .map((x) => x.choice);
}

const GAP = 4;
const EDGE = 12;
const LIST = { width: 280, height: 288, least: 200 } as const;

/** Beside the field and inside the window. Fixed, so that no dialog and no card cuts the list off. */
function placeFor(field: DOMRect): CSSProperties {
  const below = window.innerHeight - field.bottom - GAP - EDGE;
  const above = field.top - GAP - EDGE;
  const up = below < LIST.least && above > below;
  const width = Math.max(field.width, LIST.width);
  return {
    left: Math.max(EDGE, Math.min(field.left, window.innerWidth - width - EDGE)),
    width,
    maxHeight: Math.min(LIST.height, up ? above : below),
    ...(up ? { bottom: window.innerHeight - field.top + GAP } : { top: field.bottom + GAP }),
  };
}

export function ComboField({
  choices,
  value,
  onPick,
  placeholder,
  small,
  ...base
}: FieldBase & {
  choices: readonly Choice[];
  /** Id of the picked choice. Empty: the field works as "add another one". */
  value: string;
  onPick: (id: string) => void;
  placeholder?: string;
  small?: boolean;
}) {
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const picked = useMemo(() => choices.find((c) => c.id === value), [choices, value]);
  const [search, setSearch] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const open = search !== null;
  const found = useMemo(() => (open ? findChoices(choices, search) : []), [choices, open, search]);
  const [place, setPlace] = useState<CSSProperties>({});

  useLayoutEffect(() => {
    if (!open) return;
    const follow = (): void => {
      if (box.current) setPlace(placeFor(box.current.getBoundingClientRect()));
    };
    follow();
    // Also when something around the field scrolls, for example the dialog.
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    return () => {
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, listId]);

  const show = (text: string): void => {
    setSearch(text);
    setActive(0);
  };
  const pick = (choice: Choice | undefined): void => {
    if (!choice) return;
    onPick(choice.id);
    setSearch(null);
  };
  const keys = (event: KeyboardEvent): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      if (open) setActive((i) => (found.length ? (i + step + found.length) % found.length : 0));
      else show('');
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      pick(found[active]);
    } else if (event.key === 'Escape' && open) {
      // Only the list closes, not the dialog around it.
      event.preventDefault();
      event.stopPropagation();
      setSearch(null);
    }
  };

  return (
    <Field {...base}>
      {(control) => (
        <div className="combo" ref={box}>
          <input
            {...control}
            className={`input${small ? ' input-small' : ''}`}
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && found.length ? `${listId}-${active}` : undefined}
            autoComplete="off"
            spellCheck={false}
            placeholder={placeholder}
            value={search ?? picked?.label ?? value}
            onFocus={(e) => e.target.select()}
            onClick={() => !open && show('')}
            onChange={(e) => show(e.target.value)}
            onKeyDown={keys}
            onBlur={() => setSearch(null)}
          />
          {open && (
            <div className="combo-list" role="listbox" id={listId} style={place} aria-label={base.label}>
              {found.map((choice, i) => (
                // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard works on the input, as the pattern asks
                <div
                  key={choice.id}
                  id={`${listId}-${i}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={i === active}
                  className="combo-option"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseMove={() => setActive(i)}
                  onClick={() => pick(choice)}
                >
                  {choice.mark}
                  <span>{choice.label}</span>
                  {choice.note && <span className="combo-note">{choice.note}</span>}
                </div>
              ))}
              {!found.length && (
                <div className="combo-option" role="option" tabIndex={-1} aria-selected={false} aria-disabled="true">
                  {t.noMatch}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Field>
  );
}
