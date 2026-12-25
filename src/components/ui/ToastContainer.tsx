import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';
import { useFixHomeStore } from '../../store/useFixHomeStore';
import { cn } from '../../utils/cn';

const icons = {
  success: CheckCircle2,
  info: Info,
  warning: AlertTriangle,
  error: AlertCircle,
};

const styles = {
  success: 'border-emerald-200 bg-white text-emerald-900 dark:border-emerald-800 dark:bg-[#17211F] dark:text-emerald-100',
  info: 'border-blue-200 bg-white text-slate-900 dark:border-blue-800 dark:bg-[#161F2A] dark:text-slate-100',
  warning: 'border-amber-200 bg-white text-amber-950 dark:border-amber-800 dark:bg-[#241E14] dark:text-amber-100',
  error: 'border-rose-200 bg-white text-rose-950 dark:border-rose-800 dark:bg-[#261719] dark:text-rose-100',
};

const iconColors = {
  success: 'text-emerald-600 dark:text-emerald-400',
  info: 'text-[#1565D8] dark:text-blue-400',
  warning: 'text-amber-600 dark:text-amber-400',
  error: 'text-rose-600 dark:text-rose-400',
};

export function ToastContainer() {
  const toasts = useFixHomeStore((s) => s.toasts);
  const dismissToast = useFixHomeStore((s) => s.dismissToast);

  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 no-print"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const Icon = icons[t.variant];
        return (
          <div
            key={t.id}
            className={cn(
              'flex items-start gap-2.5 rounded-xl border p-3 shadow-lg',
              styles[t.variant]
            )}
          >
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconColors[t.variant])} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold">{t.title}</div>
              {t.message && (
                <div className="mt-0.5 text-[11px] opacity-80">{t.message}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
