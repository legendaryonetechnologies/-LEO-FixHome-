import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { cn } from '../../utils/cn';

const controlBase =
  'w-full rounded-lg border bg-white px-3 text-sm text-[#1E242B] placeholder:text-slate-400 transition-colors ' +
  'border-[#D4DCE6] focus:border-[#1565D8] focus:outline-none focus:ring-2 focus:ring-[#1565D8]/20 ' +
  'dark:bg-[#10161D] dark:text-slate-100 dark:border-[#32404F] dark:focus:border-blue-400 ' +
  'disabled:bg-slate-100 disabled:text-slate-500 dark:disabled:bg-slate-900';

export function Field({
  label,
  required,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block space-y-1', className)}>
      <span className="flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
        {required && <span className="text-rose-500">*</span>}
      </span>
      {children}
      {error ? (
        <span className="block text-[11px] font-medium text-rose-600 dark:text-rose-400">
          {error}
        </span>
      ) : hint ? (
        <span className="block text-[11px] text-slate-500 dark:text-slate-400">{hint}</span>
      ) : null}
    </label>
  );
}

export function Input({
  className,
  hasError,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }) {
  return (
    <input
      className={cn(
        controlBase,
        'h-9',
        hasError && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20',
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  hasError,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { hasError?: boolean }) {
  return (
    <select
      className={cn(
        controlBase,
        'h-9 pr-8',
        hasError && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  hasError,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { hasError?: boolean }) {
  return (
    <textarea
      className={cn(
        controlBase,
        'py-2 min-h-[80px] resize-y',
        hasError && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20',
        className
      )}
      {...props}
    />
  );
}
