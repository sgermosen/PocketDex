/** Labelled form fields. Every field shows its label, a hint, its problem and how much room is left. */
import type { InputHTMLAttributes, ReactNode } from 'react';
import { useEffect, useId, useState } from 'react';
import { IconButton } from './button.tsx';
import type { IconName } from './icon.tsx';
import { Icon } from './icon.tsx';
import { t } from './texts.ts';

interface Control {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
}

export interface FieldBase {
  label: string;
  hint?: ReactNode;
  error?: string | undefined;
  optional?: boolean;
  /** When the text next to the field says it already. It is still read aloud. */
  hideLabel?: boolean;
}

export function Field({
  label,
  hint,
  error,
  optional,
  hideLabel,
  count,
  children,
}: FieldBase & {
  count?: { used: number; max: number };
  children: (control: Control) => ReactNode;
}) {
  const id = useId();
  const described = [error ? `${id}-error` : '', hint ? `${id}-hint` : '', count ? `${id}-count` : '']
    .filter(Boolean)
    .join(' ');
  return (
    <div className="field">
      <div className={hideLabel ? 'visually-hidden' : 'field-top'}>
        <label className="field-label" htmlFor={id}>
          {label}
          {optional && <span className="field-optional">{t.optional}</span>}
        </label>
        {count && (
          <span className="field-count" id={`${id}-count`} data-over={count.used > count.max}>
            <span aria-hidden="true">
              {count.used}/{count.max}
            </span>
            <span className="visually-hidden">{t.used(count.used, count.max)}</span>
          </span>
        )}
      </div>
      {children({ id, 'aria-describedby': described || undefined, 'aria-invalid': error ? true : undefined })}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          <Icon name="warning" size={15} />
          {error}
        </p>
      )}
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

type Plain = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'id' | 'className'>;

export function TextField({
  label,
  hint,
  error,
  optional,
  value,
  onChange,
  max,
  icon,
  className = '',
  ...input
}: FieldBase &
  Plain & { value: string; onChange: (value: string) => void; max?: number; icon?: IconName; className?: string }) {
  const count = max ? { count: { used: value.length, max } } : {};
  return (
    <Field label={label} hint={hint} error={error} optional={optional ?? false} {...count}>
      {(control) => (
        <WithIcon icon={icon}>
          <input
            {...input}
            {...control}
            className={`input ${className}`}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        </WithIcon>
      )}
    </Field>
  );
}

const WithIcon = ({ icon, children }: { icon: IconName | undefined; children: ReactNode }) =>
  icon ? (
    <div className="input-with-icon">
      <Icon name={icon} size={17} />
      {children}
    </div>
  ) : (
    children
  );

export function PasswordField({
  value,
  onChange,
  autoComplete,
  ...base
}: FieldBase & {
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
}) {
  const [shown, setShown] = useState(false);
  return (
    <Field {...base}>
      {(control) => (
        <div className="input-with-button">
          <input
            {...control}
            className="input"
            type={shown ? 'text' : 'password'}
            value={value}
            autoComplete={autoComplete}
            spellCheck={false}
            required
            onChange={(e) => onChange(e.target.value)}
          />
          <IconButton
            icon={shown ? 'eyeOff' : 'eye'}
            label={shown ? t.hidePassword : t.showPassword}
            onClick={() => setShown(!shown)}
          />
        </div>
      )}
    </Field>
  );
}

export function TextArea({
  label,
  hint,
  error,
  optional,
  value,
  onChange,
  max,
  rows = 3,
  placeholder,
}: FieldBase & {
  value: string;
  onChange: (value: string) => void;
  max?: number;
  rows?: number;
  placeholder?: string;
}) {
  const count = max ? { count: { used: value.length, max } } : {};
  return (
    <Field label={label} hint={hint} error={error} optional={optional ?? false} {...count}>
      {(control) => (
        <textarea
          {...control}
          className="input"
          rows={rows}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

const asText = (value: number): string => (Number.isNaN(value) ? '' : String(value));

/** An empty or unreadable field gives NaN, so that validation can say so. */
export function NumberField({
  value,
  onChange,
  min,
  max,
  step = 1,
  small,
  ...base
}: FieldBase & {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  small?: boolean;
}) {
  const [text, setText] = useState(asText(value));
  useEffect(() => {
    setText((old) => (Object.is(Number.parseFloat(old), value) ? old : asText(value)));
  }, [value]);
  return (
    <Field {...base}>
      {(control) => (
        <input
          {...control}
          className={`input input-number${small ? ' input-small' : ''}`}
          type="number"
          inputMode="decimal"
          value={text}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            setText(e.target.value);
            onChange(Number.parseFloat(e.target.value));
          }}
        />
      )}
    </Field>
  );
}

export interface Option<V extends string> {
  value: V;
  label: string;
}

export function SelectField<V extends string>({
  value,
  onChange,
  options,
  small,
  disabled,
  ...base
}: FieldBase & {
  value: V;
  onChange: (value: V) => void;
  options: ReadonlyArray<Option<V>>;
  small?: boolean;
  disabled?: boolean;
}) {
  return (
    <Field {...base}>
      {(control) => (
        <select
          {...control}
          className={`input${small ? ' input-small' : ''}`}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value as V)}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export function Switch({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    />
  );
}

/** One of a few choices, all visible at once. */
export function Segmented<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: V;
  options: ReadonlyArray<Option<V> & { icon?: IconName }>;
  onChange: (value: V) => void;
}) {
  const name = useId();
  return (
    <fieldset className="segmented">
      <legend className="visually-hidden">{label}</legend>
      {options.map((o) => (
        <label key={o.value}>
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={o.value === value}
            onChange={() => onChange(o.value)}
          />
          {o.icon && <Icon name={o.icon} size={16} />}
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
