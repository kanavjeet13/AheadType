import React from 'react';
import { BarChart2, RotateCcw, SlidersHorizontal } from 'lucide-react';

export type ActiveView = 'train' | 'results' | 'history';

interface TopBarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  historyCount: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onNavigate,
  onOpenSettings,
  onRestart,
  historyCount,
}) => {
  return (
    <header className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-3 sm:gap-8 border-b border-white/[0.06]">
      {/* Zone 1: Single-line brand wordmark */}
      <button
        type="button"
        onClick={() => onNavigate('train')}
        className="text-base sm:text-lg font-semibold tracking-tight text-neutral-100 hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 rounded"
      >
        aheadtype
      </button>

      {/* Zone 2: Clean single-line navigation links */}
      <nav aria-label="Primary navigation" className="flex items-center gap-3.5 sm:gap-6 text-xs sm:text-sm font-medium">
        <button
          type="button"
          onClick={() => onNavigate('train')}
          className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 rounded ${
            activeView === 'train'
              ? 'text-amber-400 underline underline-offset-8 decoration-amber-400/80'
              : 'text-neutral-400 hover:text-neutral-100'
          }`}
        >
          Train
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className={`whitespace-nowrap shrink-0 py-1 inline-flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 rounded ${
            activeView === 'history'
              ? 'text-amber-400 underline underline-offset-8 decoration-amber-400/80'
              : 'text-neutral-400 hover:text-neutral-100'
          }`}
        >
          <BarChart2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
          <span>History</span>
          {historyCount > 0 && (
            <span className="text-[11px] sm:text-xs text-neutral-500 tabular-nums">({historyCount})</span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="whitespace-nowrap shrink-0 py-1 inline-flex items-center gap-1 sm:gap-1.5 text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 rounded"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
          <span>Settings</span>
        </button>
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onRestart}
          aria-label="New typing test"
          className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs font-medium text-neutral-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">New Test</span>
          <span className="sm:hidden">New</span>
        </button>
      </div>
    </header>
  );
};
