'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTranslations } from 'next-intl';

// Promise-based replacements for the native window.alert / confirm / prompt.
// Rendered as themed, dark-mode-aware modals so dialogs match the rest of the
// app (native dialogs ignore the theme and look out of place).

interface AlertOptions {
  title?: string;
  confirmText?: string;
}
interface ConfirmOptions {
  title?: string;
  confirmText?: string;
  cancelText?: string;
  /** Style the confirm button as destructive (red). */
  danger?: boolean;
}
interface PromptOptions {
  title?: string;
  defaultValue?: string;
  placeholder?: string;
  confirmText?: string;
  cancelText?: string;
}

interface DialogContextValue {
  alert: (message: ReactNode, opts?: AlertOptions) => Promise<void>;
  confirm: (message: ReactNode, opts?: ConfirmOptions) => Promise<boolean>;
  prompt: (message: ReactNode, opts?: PromptOptions) => Promise<string | null>;
}

type DialogState =
  | {
      kind: 'alert';
      message: ReactNode;
      title?: string;
      confirmText: string;
      resolve: (value: void) => void;
    }
  | {
      kind: 'confirm';
      message: ReactNode;
      title?: string;
      confirmText: string;
      cancelText: string;
      danger: boolean;
      resolve: (value: boolean) => void;
    }
  | {
      kind: 'prompt';
      message: ReactNode;
      title?: string;
      defaultValue: string;
      placeholder?: string;
      confirmText: string;
      cancelText: string;
      resolve: (value: string | null) => void;
    };

const DialogContext = createContext<DialogContextValue | null>(null);

export function DialogProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('Dialog');
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  const alert = useCallback<DialogContextValue['alert']>((message, opts) => {
    return new Promise<void>((resolve) => {
      setDialog({ kind: 'alert', message, title: opts?.title, confirmText: opts?.confirmText ?? t('ok'), resolve });
    });
  }, [t]);

  const confirm = useCallback<DialogContextValue['confirm']>((message, opts) => {
    return new Promise<boolean>((resolve) => {
      setDialog({
        kind: 'confirm',
        message,
        title: opts?.title,
        confirmText: opts?.confirmText ?? t('confirm'),
        cancelText: opts?.cancelText ?? t('cancel'),
        danger: opts?.danger ?? false,
        resolve,
      });
    });
  }, [t]);

  const prompt = useCallback<DialogContextValue['prompt']>((message, opts) => {
    return new Promise<string | null>((resolve) => {
      setInputValue(opts?.defaultValue ?? '');
      setDialog({
        kind: 'prompt',
        message,
        title: opts?.title,
        defaultValue: opts?.defaultValue ?? '',
        placeholder: opts?.placeholder,
        confirmText: opts?.confirmText ?? t('ok'),
        cancelText: opts?.cancelText ?? t('cancel'),
        resolve,
      });
    });
  }, [t]);

  // Resolve helpers close the modal and settle the pending promise.
  const close = useCallback(() => setDialog(null), []);

  const handleCancel = useCallback(() => {
    if (!dialog) return;
    if (dialog.kind === 'alert') dialog.resolve();
    else if (dialog.kind === 'confirm') dialog.resolve(false);
    else dialog.resolve(null);
    close();
  }, [dialog, close]);

  const handleConfirm = useCallback(() => {
    if (!dialog) return;
    if (dialog.kind === 'alert') dialog.resolve();
    else if (dialog.kind === 'confirm') dialog.resolve(true);
    else dialog.resolve(inputValue);
    close();
  }, [dialog, close, inputValue]);

  // Focus the input (prompt) or the confirm button when a dialog opens.
  useEffect(() => {
    if (!dialog) return;
    const t = setTimeout(() => {
      if (dialog.kind === 'prompt') inputRef.current?.select();
      else confirmRef.current?.focus();
    }, 0);
    return () => clearTimeout(t);
  }, [dialog]);

  // Escape cancels; Enter confirms (except in the prompt input, whose form
  // submit handles Enter).
  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCancel();
      } else if (e.key === 'Enter' && dialog.kind !== 'prompt') {
        e.preventDefault();
        handleConfirm();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dialog, handleCancel, handleConfirm]);

  return (
    <DialogContext.Provider value={{ alert, confirm, prompt }}>
      {children}
      {dialog && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          {/* backdrop */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#A855F7] to-[#EC4899]/50 backdrop-blur-sm" onClick={handleCancel} />

          {/* panel */}
          <div className="relative w-full max-w-md rounded-2xl border border-[#E1E5F5] bg-white p-6 shadow-[0_8px_28px_rgba(16,18,29,.18)] dark:border-[#2A3050] dark:bg-[#151A2B] dark:shadow-[0_8px_28px_rgba(0,0,0,.6)]">
            {dialog.title && (
              <h2 className="mb-2 text-[15px] font-semibold text-[#0B1020] dark:text-[#F5F7FF]">
                {dialog.title}
              </h2>
            )}
            <div className="text-sm leading-relaxed text-[#5B6180] dark:text-[#A6ADCC] whitespace-pre-line">
              {dialog.message}
            </div>

            {dialog.kind === 'prompt' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleConfirm();
                }}
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={dialog.placeholder}
                  className="mt-4 w-full rounded-lg border border-[#E1E5F5] bg-white px-3 py-2 text-sm text-[#0B1020] placeholder-[#8A90B5] focus:border-[#7C3AED] focus:outline-none dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#F5F7FF] dark:placeholder-slate-500 dark:focus:border-[#8B9CFF]"
                />
              </form>
            )}

            <div className="mt-6 flex justify-end gap-2">
              {dialog.kind !== 'alert' && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="rounded-lg border border-[#E1E5F5] bg-white px-4 py-2 text-sm font-medium text-[#5B6180] transition-colors hover:bg-[#F2F4FA] dark:border-[#2A3050] dark:bg-[#1C2340] dark:text-[#A6ADCC] dark:hover:bg-[#2A3050]"
                >
                  {dialog.cancelText}
                </button>
              )}
              <button
                ref={confirmRef}
                type="button"
                onClick={handleConfirm}
                className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors ${
                  dialog.kind === 'confirm' && dialog.danger
                    ? 'bg-[#EF4444] hover:bg-[#c93b40]'
                    : 'bg-[#7C3AED] hover:bg-[#2f3cc0]'
                }`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error('useDialog must be used within a DialogProvider');
  return ctx;
}
