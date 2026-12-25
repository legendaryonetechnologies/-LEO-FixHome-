import type { ActivityLogEntry } from '../../types/domain';
import { useFixHomeStore } from '../../store/useFixHomeStore';
import { formatDateTime } from '../../utils/format';
import { cn } from '../../utils/cn';

const dotColor = {
  info: 'bg-[#1565D8]',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
};

export function ActivityFeed({
  entries,
  maxItems = 12,
}: {
  entries: ActivityLogEntry[];
  maxItems?: number;
}) {
  const dateFormat = useFixHomeStore((s) => s.settings.dateFormat);
  const items = entries.slice(0, maxItems);

  if (items.length === 0) {
    return (
      <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
        No activity recorded yet.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.id} className="flex items-start gap-2.5 text-xs">
          <span
            className={cn(
              'mt-1.5 h-2 w-2 shrink-0 rounded-full',
              dotColor[item.severity]
            )}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-semibold text-[#1C232B] dark:text-white">
                {item.action}
              </span>
              {item.entityRef && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {item.entityRef}
                </span>
              )}
              <span className="ml-auto text-[10px] text-slate-400 tabular-nums">
                {formatDateTime(item.timestamp, dateFormat)}
              </span>
            </div>
            <p className="mt-0.5 text-slate-600 dark:text-slate-300">{item.summary}</p>
            <p className="mt-0.5 text-[10px] text-slate-400">
              {item.actorName} ({item.actorRole})
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
