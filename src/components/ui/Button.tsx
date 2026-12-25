import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../utils/cn';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
type Size = 'sm' | 'md' | 'lg' | 'icon';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variantClasses: Record<Variant, string> = {
  primary:
    'bg-[#1565D8] text-white hover:bg-[#1052B4] border border-transparent shadow-xs focus-visible:ring-[#1565D8]',
  secondary:
    'bg-[#1C232B] text-white hover:bg-[#2A3440] border border-transparent dark:bg-slate-700 dark:hover:bg-slate-600 focus-visible:ring-slate-500',
  outline:
    'bg-white text-[#1E242B] border border-[#D4DCE6] hover:bg-slate-50 dark:bg-[#1A232C] dark:text-slate-100 dark:border-[#32404F] dark:hover:bg-[#222D39] focus-visible:ring-[#1565D8]',
  ghost:
    'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white focus-visible:ring-slate-400',
  danger:
    'bg-rose-600 text-white hover:bg-rose-700 border border-transparent shadow-xs focus-visible:ring-rose-500',
  success:
    'bg-emerald-600 text-white hover:bg-emerald-700 border border-transparent shadow-xs focus-visible:ring-emerald-500',
};

const sizeClasses: Record<Size, string> = {
  sm: 'h-8 px-2.5 text-xs gap-1.5 rounded-md',
  md: 'h-9 px-3.5 text-sm gap-2 rounded-lg',
  lg: 'h-10 px-4 text-sm gap-2 rounded-lg',
  icon: 'h-8 w-8 rounded-lg justify-center',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors cursor-pointer whitespace-nowrap',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1',
        'disabled:opacity-50 disabled:pointer-events-none',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    />
  );
}
