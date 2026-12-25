import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D4DCE6] bg-slate-50/50 px-6 py-10 text-center dark:border-[#32404F] dark:bg-[#121820]/60">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#EAF2FE] text-[#1565D8] dark:bg-blue-950/60 dark:text-blue-400">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="text-sm font-semibold text-[#1C232B] dark:text-white">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
