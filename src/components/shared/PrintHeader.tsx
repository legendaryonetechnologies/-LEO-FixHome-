import { useFixHomeStore } from '../../store/useFixHomeStore';
import { BrandLogo } from '../ui/BrandLogo';

export function PrintHeader({ documentTitle, refId }: { documentTitle: string; refId?: string }) {
  const settings = useFixHomeStore((s) => s.settings);

  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#1565D8] pb-4">
      <div>
        <BrandLogo />
        <p className="mt-2 max-w-sm text-[11px] text-slate-600 dark:text-slate-400">
          {settings.address}
        </p>
        <p className="text-[11px] text-slate-600 dark:text-slate-400">
          {settings.phone} • {settings.email} • {settings.gstDemoLabel}
        </p>
      </div>
      <div className="text-right">
        <div className="text-sm font-bold uppercase tracking-wider text-[#1565D8]">
          {documentTitle}
        </div>
        {refId && (
          <div className="mt-0.5 font-mono text-base font-bold text-[#1C232B] dark:text-white">
            {refId}
          </div>
        )}
        <div className="mt-1 text-[10px] font-medium text-amber-700 dark:text-amber-400">
          Demo Local Document — Not a Legal Tax Invoice
        </div>
      </div>
    </div>
  );
}
