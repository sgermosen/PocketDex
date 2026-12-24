import { useState } from 'react';
import { shortId } from '../lib/format.ts';
import { Button, IconButton } from './button.tsx';
import { t } from './texts.ts';

const useCopy = (text: string): [copied: boolean, copy: () => void] => {
  const [copied, setCopied] = useState(false);
  const copy = (): void => {
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      },
      () => setCopied(false),
    );
  };
  return [copied, copy];
};

export function CopyButton({ text, label = t.copy }: { text: string; label?: string }) {
  const [copied, copy] = useCopy(text);
  return (
    <Button small icon={copied ? 'check' : 'copy'} onClick={copy}>
      {copied ? t.copied : label}
    </Button>
  );
}

/** A long id: short on screen, complete in the tooltip and in the clipboard. */
export function Id({ value }: { value: string }) {
  const [copied, copy] = useCopy(value);
  return (
    <span className="row nowrap" style={{ gap: 2, display: 'inline-flex' }}>
      <code title={value}>{shortId(value)}</code>
      <span className="id-copy">
        <IconButton icon={copied ? 'check' : 'copy'} label={copied ? t.copied : t.copy} onClick={copy} />
      </span>
    </span>
  );
}
