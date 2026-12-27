import { memo, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

export type MatchTabId =
  | 'info'
  | 'live'
  | 'scorecard'
  | 'commentary'
  | 'statistics'
  | 'predictions'
  | 'chat';

export const MATCH_TABS: ReadonlyArray<{ id: MatchTabId; label: string }> = [
  { id: 'info', label: 'Info' },
  { id: 'live', label: 'Live' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'commentary', label: 'Commentary' },
  { id: 'statistics', label: 'Statistics' },
  { id: 'predictions', label: 'Predictions' },
  { id: 'chat', label: 'Chat' },
] as const;

interface MatchNavBarProps {
  activeTab: MatchTabId;
  onChange: (tab: MatchTabId) => void;
}

/** Sticky Match Navigation right beneath the 64px navbar with smooth active underline. */
export const MatchNavBar = memo(function MatchNavBar({
  activeTab,
  onChange,
}: MatchNavBarProps) {
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    buttonRefs.current[activeTab]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeTab]);

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const nextTab = MATCH_TABS[(index + delta + MATCH_TABS.length) % MATCH_TABS.length].id;
    onChange(nextTab);
    buttonRefs.current[nextTab]?.focus();
  };

  return (
    <nav
      aria-label="Match navigation"
      className="sticky top-[106px] z-20 rounded-[16px] border border-slate-200/80 bg-white px-2 shadow-card dark:border-slate-800 dark:bg-surface"
    >
      <div
        role="tablist"
        aria-label="Match sections"
        className="no-scrollbar flex items-center gap-1 overflow-x-auto scroll-smooth"
      >
        {MATCH_TABS.map((tab, index) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                buttonRefs.current[tab.id] = el;
              }}
              id={`match-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`match-tabpanel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={`relative min-h-[48px] shrink-0 whitespace-nowrap px-4 text-[15px] font-semibold transition-colors ${
                isActive
                  ? 'text-brand'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              {isActive && (
                <motion.span
                  layoutId="matchActiveTabUnderline"
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  className="absolute bottom-0 left-3 right-3 h-[3px] rounded-full bg-brand"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
});
