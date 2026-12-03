'use client';

import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext<(message: string) => void>(() => {});

// Confirmations only ("Ditambahkan ke keranjang."); errors go inline. One at a time, hides after 3s.
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((text: string) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 3000);
  }, []);
  return (
    <ToastContext value={show}>
      {children}
      <div className="toast-wrap">
        <span className="toast" role="status" hidden={!message}>
          <i className="ti ti-check" aria-hidden="true" />
          {message}
        </span>
      </div>
    </ToastContext>
  );
}
