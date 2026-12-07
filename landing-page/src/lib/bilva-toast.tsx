"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type BilvaToastAction = {
  label: string;
  onClick: () => void;
};

export type BilvaToastOptions = {
  action?: BilvaToastAction;
  durationMs?: number;
};

type ToastState = {
  id: number;
  message: string;
  action?: BilvaToastAction;
  durationMs: number;
} | null;

type ToastContextValue = {
  show: (message: string, options?: BilvaToastOptions) => void;
  dismiss: () => void;
};

const DEFAULT_DURATION_MS = 3200;
const ACTION_DURATION_MS = 5200;

const ToastContext = createContext<ToastContextValue | null>(null);

export function BilvaToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState>(null);
  const hideTimer = useRef<number | null>(null);
  const actionRef = useRef<BilvaToastAction | undefined>(undefined);

  const dismiss = useCallback(() => {
    if (hideTimer.current) {
      window.clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
    actionRef.current = undefined;
    setToast(null);
  }, []);

  const show = useCallback(
    (message: string, options?: BilvaToastOptions) => {
      if (hideTimer.current) {
        window.clearTimeout(hideTimer.current);
      }

      const durationMs =
        options?.durationMs ?? (options?.action ? ACTION_DURATION_MS : DEFAULT_DURATION_MS);

      actionRef.current = options?.action;
      setToast({
        id: Date.now(),
        message,
        action: options?.action,
        durationMs,
      });

      hideTimer.current = window.setTimeout(() => {
        actionRef.current = undefined;
        setToast(null);
        hideTimer.current = null;
      }, durationMs);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, []);

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex justify-center px-4"
        >
          <div className="pointer-events-auto flex max-w-[min(100%,28rem)] items-center gap-3 rounded-[10px] bg-[#0A2D23] px-4 py-3 font-sans text-white shadow-[0_12px_32px_rgba(0,0,0,0.2)]">
            <p className="min-w-0 flex-1 text-[13.5px] font-medium leading-snug">{toast.message}</p>
            {toast.action ? (
              <button
                type="button"
                onClick={() => {
                  const action = actionRef.current ?? toast.action;
                  dismiss();
                  action?.onClick();
                }}
                className="shrink-0 cursor-pointer rounded-[6px] bg-white/12 px-3 py-1.5 text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[#F3E7D3] transition-colors hover:bg-white/18"
              >
                {toast.action.label}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useBilvaToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useBilvaToast must be used within BilvaToastProvider");
  }
  return ctx;
}
