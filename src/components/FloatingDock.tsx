import { motion } from 'motion/react';
import { Clock, Home, Users } from 'lucide-react';

export type MainTab = 'home' | 'dealers' | 'history';

interface FloatingDockProps {
  activeTab: MainTab;
  onChangeTab: (tab: MainTab) => void;
}

export function FloatingDock({ activeTab, onChangeTab }: FloatingDockProps) {
  const items: Array<{ id: MainTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'dealers', label: 'Dealers', icon: Users },
    { id: 'history', label: 'History', icon: Clock },
  ];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(14px+env(safe-area-inset-bottom))] z-30 flex justify-center sm:absolute">
      <nav
        aria-label="Primary navigation"
        className="ios-dock pointer-events-auto inline-flex items-center gap-1 rounded-full p-1.5"
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              className={`relative flex h-10 items-center justify-center gap-1.5 rounded-full px-3.5 transition-colors duration-150 active:scale-[0.96] ${
                active ? 'text-white' : 'text-[#64748B] hover:text-[#203451]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="ios-dock-active-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[#203451] shadow-[0_6px_14px_-6px_rgba(32,52,81,0.55)]"
                />
              )}
              <Icon
                className="relative z-10 h-[17px] w-[17px] shrink-0"
                strokeWidth={active ? 2.2 : 1.9}
                aria-hidden="true"
              />
              {active && (
                <span className="relative z-10 text-[12px] font-bold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
