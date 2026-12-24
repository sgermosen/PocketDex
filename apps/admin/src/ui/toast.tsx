/** Short messages after something has worked (or not). They leave by themselves, errors stay until closed. */
import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { IconButton } from './button.tsx';
import { Icon } from './icon.tsx';
import { t } from './texts.ts';

interface Toast {
  id: number;
  tone: 'good' | 'bad';
  text: ReactNode;
}
export interface Toaster {
  good: (text: ReactNode) => void;
  bad: (text: ReactNode) => void;
}

const VISIBLE_MS = 6000;
const ToastContext = createContext<Toaster | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const close = useCallback((id: number) => setToasts((list) => list.filter((x) => x.id !== id)), []);
  const show = useCallback(
    (tone: Toast['tone'], text: ReactNode) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-3), { id, tone, text }]);
      if (tone === 'good') setTimeout(() => close(id), VISIBLE_MS);
    },
    [close],
  );
  const toaster = useMemo<Toaster>(
    () => ({ good: (text) => show('good', text), bad: (text) => show('bad', text) }),
    [show],
  );
  return (
    <ToastContext value={toaster}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.tone}`}>
            <Icon name={toast.tone === 'good' ? 'done' : 'stop'} />
            <div className="grow">{toast.text}</div>
            <IconButton icon="close" label={t.close} onClick={() => close(toast.id)} />
          </div>
        ))}
      </div>
    </ToastContext>
  );
}

export function useToast(): Toaster {
  const toaster = useContext(ToastContext);
  if (!toaster) throw new Error('useToast needs a ToastProvider');
  return toaster;
}
