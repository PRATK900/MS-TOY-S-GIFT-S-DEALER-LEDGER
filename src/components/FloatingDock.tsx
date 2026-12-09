import { motion } from 'motion/react';

export type MainTab = 'home' | 'dealers' | 'history';

interface FloatingDockProps {
  activeTab: MainTab;
  onChangeTab: (tab: MainTab) => void;
}

function TabIcon({ id, active }: { id: MainTab; active: boolean }) {
  if (id === 'home') {
    if (active) {
      return (
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          className="relative z-10 h-[22px] w-[22px] shrink-0"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M11.35 2.75a1 1 0 0 1 1.3 0l8.25 7.1a1 1 0 0 1-.65 1.76H19v7.64A1.75 1.75 0 0 1 17.25 21H6.75A1.75 1.75 0 0 1 5 19.25v-7.64H3.75a1 1 0 0 1-.65-1.76l8.25-7.1ZM9.75 14.5a.75.75 0 0 0-.75.75V21h6v-5.75a.75.75 0 0 0-.75-.75h-4.5Z"
            fill="currentColor"
          />
        </svg>
      );
    }
    return (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="relative z-10 h-[22px] w-[22px] shrink-0"
        aria-hidden="true"
      >
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5.5 9.5V19a1.5 1.5 0 0 0 1.5 1.5h10A1.5 1.5 0 0 0 18.5 19V9.5" />
        <path d="M9.5 20.5v-5.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v5.5" />
      </svg>
    );
  }

  if (id === 'dealers') {
    if (active) {
      return (
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          className="relative z-10 h-[22px] w-[22px] shrink-0"
          aria-hidden="true"
        >
          <circle cx="9.25" cy="7.75" r="3.75" fill="currentColor" />
          <path
            d="M2.5 18.75c0-3.18 3.02-5.25 6.75-5.25s6.75 2.07 6.75 5.25v.5A1.25 1.25 0 0 1 14.75 20.5h-11A1.25 1.25 0 0 1 2.5 19.25v-.5Z"
            fill="currentColor"
          />
          <circle cx="16.75" cy="8.75" r="2.75" fill="currentColor" fillOpacity="0.82" />
          <path
            d="M16.9 13.75c2.65.16 4.6 1.72 4.6 4.5v.75c0 .83-.67 1.5-1.5 1.5h-2.6c.22-.4.35-.86.35-1.35v-.4c0-2.06-.82-3.78-2.25-4.88.45-.08.92-.12 1.4-.12Z"
            fill="currentColor"
            fillOpacity="0.82"
          />
        </svg>
      );
    }
    return (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="relative z-10 h-[22px] w-[22px] shrink-0"
        aria-hidden="true"
      >
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.75 19.5c0-3 2.8-5 6.25-5s6.25 2 6.25 5" />
        <path d="M16.25 5.25a3 3 0 0 1 0 5.75" />
        <path d="M17.25 14.75c2.35.42 4 1.98 4 4.75" />
      </svg>
    );
  }

  if (active) {
    return (
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        className="relative z-10 h-[22px] w-[22px] shrink-0"
        aria-hidden="true"
      >
        <defs>
          <mask id="ios-tab-clock-cutout">
            <rect width="24" height="24" fill="white" />
            <path
              d="M12 7.25V12.25L15.4 14.2"
              stroke="black"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </mask>
        </defs>
        <circle cx="12" cy="12" r="9.25" fill="currentColor" mask="url(#ios-tab-clock-cutout)" />
      </svg>
    );
  }

  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="relative z-10 h-[22px] w-[22px] shrink-0"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.25V12l3.25 1.85" />
    </svg>
  );
}

export function FloatingDock({ activeTab, onChangeTab }: FloatingDockProps) {
  const items: Array<{ id: MainTab; label: string }> = [
    { id: 'home', label: 'Home' },
    { id: 'dealers', label: 'Dealers' },
    { id: 'history', label: 'History' },
  ];

  return (
    <nav aria-label="Primary navigation" className="ios-dock">
      <div className="mx-auto flex w-full max-w-[480px] items-center sm:max-w-[680px]">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              whileTap={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 500, damping: 28 }}
              className={`flex min-h-[44px] flex-1 cursor-pointer flex-col items-center justify-center gap-[4px] transition-colors duration-150 focus:outline-none ${
                active
                  ? 'font-semibold text-[var(--nav-active-color)]'
                  : 'font-medium text-[var(--nav-inactive-color)] hover:text-[var(--nav-inactive-hover)]'
              }`}
            >
              <span className="relative flex items-center justify-center rounded-[999px] px-[16px] py-[4px]">
                {active && (
                  <motion.span
                    layoutId="ios-tab-active-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 rounded-[999px] bg-[var(--nav-active-pill)]"
                  />
                )}
                <motion.span
                  animate={active ? { scale: [1, 1.18, 1], y: [0, -2, 0] } : { scale: 1, y: 0 }}
                  transition={
                    active
                      ? { duration: 0.34, times: [0, 0.45, 1], ease: [0.22, 1, 0.36, 1] }
                      : { duration: 0.16, ease: 'easeOut' }
                  }
                  className="relative z-10 flex items-center justify-center"
                >
                  <TabIcon id={item.id} active={active} />
                </motion.span>
              </span>
              <span className="text-[11px] leading-none tracking-[-0.01em] whitespace-nowrap">
                {item.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}
