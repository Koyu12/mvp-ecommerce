'use client';

import { useToast } from './toast';

// Copies a value and says so in a toast.
export function CopyButton({ value, label, small }: { value: string; label: string; small?: boolean }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className="copy"
      aria-label={label}
      style={small ? { minWidth: 36, minHeight: 36, fontSize: 16 } : undefined}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          toast('Disalin.');
        } catch {
          toast('Gagal menyalin. Salin manual, ya.');
        }
      }}
    >
      <i className="ti ti-copy" aria-hidden="true" />
    </button>
  );
}
