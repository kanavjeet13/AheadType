import React from 'react';
import { CumulativeErrorProfile, SessionResult } from '../types/typing';
import { ProgressHistoryChart } from './Charts';
import { Trash2 } from 'lucide-react';

interface HistoryViewProps {
  history: SessionResult[];
  errorProfile: CumulativeErrorProfile;
  onClearHistory: () => void;
  onBackToTrain: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  errorProfile,
  onClearHistory,
  onBackToTrain,
}) => {
  const avgWpm =
    history.length > 0
      ? Math.round(history.reduce((s, r) => s + r.wpm, 0) / history.length)
      : 0;
  const avgAcc =
    history.length > 0
      ? Math.round(history.reduce((s, r) => s + r.accuracy, 0) / history.length)
      : 0;
  const avgCon =
    history.length > 0
      ? Math.round(history.reduce((s, r) => s + r.consistency, 0) / history.length)
      : 0;

  const topPairs = Object.entries(errorProfile.missedPairs)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  return (
    <main className="w-full max-w-[1100px] mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-neutral-100">
            Session Progress History
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Last {history.length} of 30 saved sessions in local browser storage
          </p>
        </div>

        <div className="flex items-center gap-3">
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10 border border-rose-500/20 rounded-md transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear History</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackToTrain}
            className="px-4 py-2 text-xs font-medium text-neutral-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors cursor-pointer"
          >
            Back to Trainer
          </button>
        </div>
      </div>

      {/* Averages Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#171a1e] border border-white/[0.06] rounded-lg p-4">
          <div className="text-xs text-neutral-400">Average WPM</div>
          <div className="text-2xl font-semibold text-amber-400 font-typing tabular-nums mt-1">
            {avgWpm}
          </div>
        </div>
        <div className="bg-[#171a1e] border border-white/[0.06] rounded-lg p-4">
          <div className="text-xs text-neutral-400">Average Accuracy</div>
          <div className="text-2xl font-semibold text-emerald-400 font-typing tabular-nums mt-1">
            {avgAcc}%
          </div>
        </div>
        <div className="bg-[#171a1e] border border-white/[0.06] rounded-lg p-4">
          <div className="text-xs text-neutral-400">Average Consistency</div>
          <div className="text-2xl font-semibold text-sky-400 font-typing tabular-nums mt-1">
            {avgCon}%
          </div>
        </div>
      </div>

      {/* Progress Line Chart */}
      <ProgressHistoryChart sessions={history} />

      {/* Cumulative Weak Pairs + Recent Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[#15181c] border border-white/[0.06] rounded-lg p-5">
          <h2 className="text-sm font-medium text-neutral-200 mb-3">
            Cumulative Weak Letter Pairs
          </h2>
          {topPairs.length === 0 ? (
            <p className="text-xs text-neutral-500">
              No cumulative missed pairs recorded yet.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {topPairs.map(([pair, cnt]) => (
                <div
                  key={pair}
                  className="flex items-center justify-between px-3 py-1.5 bg-[#1b1f25] rounded text-xs font-typing"
                >
                  <span className="text-neutral-200">{pair}</span>
                  <span className="text-rose-400 tabular-nums">{cnt}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 bg-[#15181c] border border-white/[0.06] rounded-lg p-5 overflow-x-auto">
          <h2 className="text-sm font-medium text-neutral-200 mb-3">
            Recent Sessions
          </h2>
          {history.length === 0 ? (
            <p className="text-xs text-neutral-500">No saved sessions yet.</p>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="text-neutral-500 border-b border-white/[0.06]">
                  <th className="py-2 pr-4 font-medium">Mode</th>
                  <th className="py-2 px-3 font-medium text-right">WPM</th>
                  <th className="py-2 px-3 font-medium text-right">Acc</th>
                  <th className="py-2 px-3 font-medium text-right">Cons</th>
                  <th className="py-2 px-3 font-medium text-right">Pauses</th>
                  <th className="py-2 pl-3 font-medium text-right">Transp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04] font-typing tabular-nums">
                {[...history]
                  .reverse()
                  .slice(0, 12)
                  .map((s) => (
                    <tr key={s.id} className="hover:bg-white/[0.02]">
                      <td className="py-2 pr-4 font-sans text-neutral-300">
                        {s.drillSource} ·{' '}
                        {s.mode === 'timed' ? `${s.targetValue}s` : `${s.targetValue}w`}
                      </td>
                      <td className="py-2 px-3 text-right text-amber-300">{s.wpm}</td>
                      <td className="py-2 px-3 text-right text-emerald-300">
                        {s.accuracy}%
                      </td>
                      <td className="py-2 px-3 text-right text-sky-300">
                        {s.consistency}%
                      </td>
                      <td className="py-2 px-3 text-right text-neutral-300">
                        {s.pauseCount}
                      </td>
                      <td className="py-2 pl-3 text-right text-rose-300">
                        {s.transpositionCount}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </main>
  );
};
