"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const ToastContext = createContext<((message: string) => void) | null>(null);

/** One short green message at a time, in the lower corner, above the bottom bar of phones. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; turn: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((message: string) => {
    clearTimeout(timer.current);
    setToast({ message, turn: Date.now() });
    timer.current = setTimeout(() => setToast(null), 2800);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" data-toast className="no-print pointer-events-none fixed end-4 bottom-20 z-40 max-w-xs md:end-6 md:bottom-6">
        {toast && (
          <p key={toast.turn} className="ink-settle pointer-events-auto rounded-xl bg-emerald-700 px-4 py-2 text-base font-bold text-white shadow-lg">
            ✓ {toast.message}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): (message: string) => void {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider");
  return value;
}
