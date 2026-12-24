import type { AdminRole } from '@game/core';
import { ADMIN_ROLES } from '@game/core';
import { useId } from 'react';
import { ROLE_NAMES, ROLE_TEXTS } from '../../lib/names.ts';
import { t } from './texts.ts';

/** The roles below each other, each with what it may do. */
export function RoleChoice({ value, onChange }: { value: AdminRole; onChange: (role: AdminRole) => void }) {
  const name = useId();
  return (
    <fieldset className="role-choice">
      <legend className="field-label">{t.role}</legend>
      {ADMIN_ROLES.map((role) => (
        <label key={role}>
          <input type="radio" name={name} value={role} checked={role === value} onChange={() => onChange(role)} />
          <span>
            <span className="strong">{ROLE_NAMES[role]}</span>
            <span className="muted">{ROLE_TEXTS[role]}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
