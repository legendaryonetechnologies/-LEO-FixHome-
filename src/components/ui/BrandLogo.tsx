import { useState } from 'react';
import { cn } from '../../utils/cn';

const REMOTE_LOGO = 'https://www.legendaryone.in/logo.png';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
  inverted?: boolean;
}

export function BrandLogo({ compact = false, className, inverted = false }: BrandLogoProps) {
  const [srcStage, setSrcStage] = useState<'local' | 'remote' | 'fallback'>('local');

  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      {srcStage !== 'fallback' ? (
        <img
          src={srcStage === 'local' ? '/logo.png' : REMOTE_LOGO}
          alt="Legendary One logo"
          onError={() =>
            setSrcStage((prev) => (prev === 'local' ? 'remote' : 'fallback'))
          }
          className={cn(
            'h-8 w-8 shrink-0 rounded-lg object-contain',
            inverted ? 'bg-white/95 p-0.5' : 'bg-white border border-slate-200 p-0.5'
          )}
        />
      ) : (
        <div
          aria-hidden="true"
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold tracking-tight',
            inverted ? 'bg-white text-[#1565D8]' : 'bg-[#1565D8] text-white'
          )}
        >
          LO
        </div>
      )}
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div
            className={cn(
              'truncate text-sm font-bold tracking-tight',
              inverted ? 'text-white' : 'text-[#1C232B] dark:text-white'
            )}
          >
            LEO FixHome
          </div>
          <div
            className={cn(
              'truncate text-[10px] font-medium tracking-wide',
              inverted ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
            )}
          >
            Powered by Legendary One
          </div>
        </div>
      )}
    </div>
  );
}
