import { Search, Settings2 } from 'lucide-react';
import { InteractiveBrandLogo } from './InteractiveBrandLogo';

interface TopGlassHeaderProps {
  showBackupReminder?: boolean;
  onOpenSearch: () => void;
  onOpenBackup: () => void;
}

export function TopGlassHeader({
  showBackupReminder = false,
  onOpenSearch,
  onOpenBackup,
}: TopGlassHeaderProps) {
  return (
    <div className="mx-auto w-full max-w-[480px] px-4 pt-[max(16px,env(safe-area-inset-top))] sm:max-w-[680px] sm:px-6 lg:max-w-[1080px] lg:pt-7">
      <header className="flex items-center justify-between gap-3">
        <InteractiveBrandLogo />

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search dealers and bills"
            className="ios-icon-btn flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onOpenBackup}
            aria-label={
              showBackupReminder
                ? 'Data, backup, themes and app settings — backup recommended'
                : 'Data, backup, themes and app settings'
            }
            className="ios-icon-btn relative flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full"
          >
            <Settings2 className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
            {showBackupReminder && (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-[#DC2626]"
              />
            )}
          </button>
        </div>
      </header>
    </div>
  );
}
