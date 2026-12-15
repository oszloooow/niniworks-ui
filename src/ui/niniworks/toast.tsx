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
import { createPortal } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { cn } from "./cn";
import { DIALOG_EVENT } from "./overlay";

type Tone = "success" | "danger" | "warning" | "info";

interface ToastItem {
  id: number;
  title: string;
  description?: string;
  tone: Tone;
  action?: ToastAction;
}

export interface ToastAction {
  label: string;
  onClick(): void;
}

interface ToastApi {
  toast: (t: { title: string; description?: string; tone?: Tone; action?: ToastAction }) => void;
}

/** Berhasil hilang sendiri; gagal tetap sampai ditutup. */
const AUTO_HIDE_MS = 4000;
const MAX_TOASTS = 3;

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast harus dipakai di dalam <ToastProvider>");
  return ctx;
}

const toneUi = {
  success: { Icon: CheckCircle2, cls: "text-success" },
  danger: { Icon: XCircle, cls: "text-danger" },
  warning: { Icon: AlertTriangle, cls: "text-warning" },
  info: { Icon: Info, cls: "text-info" },
} as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const [dialogs, setDialogs] = useState<HTMLDialogElement[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setItems((prev) => prev.filter((x) => x.id !== id)), []);

  const toast = useCallback<ToastApi["toast"]>(
    ({ title, description, tone = "success", action }) => {
      const id = nextId.current++;
      setItems((prev) => [...prev, { id, title, description, tone, action }].slice(-MAX_TOASTS));
      if (tone !== "danger") setTimeout(() => dismiss(id), AUTO_HIDE_MS);
    },
    [dismiss],
  );

  // Dialog modal membuat semua yang di luarnya tidak bisa diklik. Wadah toast pindah
  // ke dalam dialog paling atas, jadi tetap terlihat dan bisa dipakai.
  useEffect(() => {
    function onDialog(e: Event) {
      const { el, open } = (e as CustomEvent<{ el: HTMLDialogElement; open: boolean }>).detail;
      setDialogs((prev) => [...prev.filter((d) => d !== el), ...(open ? [el] : [])]);
    }
    window.addEventListener(DIALOG_EVENT, onDialog);
    return () => window.removeEventListener(DIALOG_EVENT, onDialog);
  }, []);

  const api = useMemo(() => ({ toast }), [toast]);
  const host = dialogs.at(-1) ?? (typeof document === "undefined" ? null : document.body);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {host && items.length > 0 && createPortal(<ToastLayer items={items} onDismiss={dismiss} />, host)}
    </ToastContext.Provider>
  );
}

function ToastLayer({ items, onDismiss }: { items: ToastItem[]; onDismiss: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  // popover="manual" membawa wadah ke top layer, di atas dialog modal.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof el.showPopover !== "function") return;
    if (!el.matches(":popover-open")) el.showPopover();
  }, []);

  return (
    <div
      ref={ref}
      popover="manual"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-3 m-0 flex w-full flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-0 px-4 text-ink md:inset-x-auto md:left-auto md:right-4 md:top-4 md:w-96 md:max-w-[calc(100vw-2rem)] md:items-stretch md:px-0"
    >
      {items.map((t) => {
        const { Icon, cls } = toneUi[t.tone];
        return (
          <div
            key={t.id}
            role="status"
            className="nw-anim-up pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-card border-[1.5px] border-line-strong bg-surface p-4 md:max-w-none"
          >
            <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", cls)} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-semibold text-ink">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 break-words text-sm text-ink-muted">{t.description}</p>
              )}
              {t.action && (
                <button
                  type="button"
                  onClick={() => {
                    t.action!.onClick();
                    onDismiss(t.id);
                  }}
                  className="mt-1 flex min-h-11 items-center rounded-control text-sm font-bold text-accent-strong hover:underline"
                >
                  {t.action.label}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Tutup"
              className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-ink-subtle hover:bg-canvas hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
