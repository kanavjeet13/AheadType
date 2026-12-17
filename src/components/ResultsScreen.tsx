import React from 'react';
import { AppSettings, SessionResult } from '../types/typing';
import {
  PauseGapBarChart,
  ProgressHistoryChart,
  WpmPerSecondChart,
} from './Charts';
import { ArrowRight, RotateCcw, Target } from 'lucide-react';

interface ResultsScreenProps {
  result: SessionResult;
  history: SessionResult[];
  settings: AppSettings;
  onRestart: () => void;
  onPracticeWeakSpots: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  result,
  history,
  settings,
  onRestart,
  onPracticeWeakSpots,
}) => {
  const ghConfusions = result.confusedKeys.filter((k) => k.isGH);
  const gToH = ghConfusions.find((k) => k.expected.toLowerCase() === 'g')?.count ?? 0;
  const hToG = ghConfusions.find((k) => k.expected.toLowerCase() === 'h')?.count ?? 0;

  return (
    <main
      className="w-full max-w-[1100px] mx-auto px-6 py-8 space-y-6"
      data-testid="results-screen"
    >
      {/* Top Hero Metrics Strip */}
      <section aria-label="Session summary" className="bg-[#171a1e] border border-white/[0.06] rounded-lg p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-6 pb-5 border-b border-white/[0.06]">
          <div className="flex flex-wrap items-baseline gap-8">
            <div>
              <div className="text-xs text-neutral-400 mb-1">Net WPM</div>
              <div className="text-5xl font-semibold text-amber-400 font-typing tabular-nums" data-testid="result-wpm">
                {result.wpm}
              </div>
            </div>
            <div>
              <div className="text-xs text-neutral-400 mb-1">Raw WPM</div>
              <div className="text-3xl font-medium text-neutral-200 font-typing tabular-nums">
                {result.rawWpm}
              </div>
            </div>
            <div>
              <div className="text-xs text-neutral-400 mb-1">Accuracy</div>
              <div className="text-3xl font-medium text-emerald-400 font-typing tabular-nums">
                {result.accuracy}%
              </div>
            </div>
            <div>
              <div className="text-xs text-neutral-400 mb-1">Consistency</div>
              <div className="text-3xl font-medium text-sky-400 font-typing tabular-nums">
                {result.consistency}%
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onPracticeWeakSpots}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-amber-300 bg-amber-400/10 border border-amber-400/30 hover:bg-amber-400/20 rounded-md transition-colors cursor-pointer"
            >
              <Target className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Drill Weak Spots</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-neutral-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Next Test</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Detailed Breakdown Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-5 text-sm">
          <div>
            <div className="text-xs text-neutral-500">Errors</div>
            <div className="text-lg font-medium text-neutral-100 font-typing tabular-nums">
              {result.errorCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-neutral-500">Transpositions</div>
            <div className="text-lg font-medium text-rose-300 font-typing tabular-nums">
              {result.transpositionCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-neutral-500">Pauses (&gt;250ms)</div>
            <div className="text-lg font-medium text-amber-300 font-typing tabular-nums" data-testid="result-pauses">
              {result.pauseCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-neutral-500">Time Lost to Pauses</div>
            <div className="text-lg font-medium text-neutral-100 font-typing tabular-nums">
              {(result.totalPauseMs / 1000).toFixed(2)}s
            </div>
          </div>
          <div>
            <div className="text-xs text-neutral-500">Avg Boundary Gap</div>
            <div className="text-lg font-medium text-neutral-100 font-typing tabular-nums">
              {result.avgGapMs}ms
            </div>
          </div>
          <div>
            <div className="text-xs text-neutral-500">Peeks Used</div>
            <div className="text-lg font-medium text-neutral-100 font-typing tabular-nums">
              {result.readAheadEnabled ? result.peekCount : '—'}
            </div>
          </div>
        </div>
      </section>

      {/* Primary Charts Grid: WPM/s + Boundary Gaps */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <WpmPerSecondChart
          samples={result.secondSamples}
          targetPaceWpm={settings.targetPaceWpm}
        />
        <PauseGapBarChart gaps={result.boundaryGaps} />
      </section>

      {/* Error Analysis: Missed Letter Pairs + Key Confusions + g vs h Spotlight */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top 10 Missed Letter Pairs */}
        <div className="bg-[#15181c] border border-white/[0.06] rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-neutral-200">
              Top 10 Missed Letter Pairs
            </h3>
            <span className="text-xs text-neutral-500">This session</span>
          </div>

          {result.missedPairs.length === 0 ? (
            <p className="text-xs text-neutral-500 py-6">
              Zero missed letter pairs in this test.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {result.missedPairs.map((item) => (
                <div
                  key={item.pair}
                  className="flex items-center justify-between px-3 py-2 bg-[#1b1f25] border border-white/[0.05] rounded text-xs font-typing"
                >
                  <span className="text-neutral-100 font-medium">{item.pair}</span>
                  <span className="text-rose-400 tabular-nums">{item.count} miss{item.count > 1 ? 'es' : ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Most-Confused Key Pairs + g vs h Special Highlight */}
        <div className="bg-[#15181c] border border-white/[0.06] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-neutral-200">
              Most-Confused Key Pairs
            </h3>
            <span className="text-xs text-neutral-500">Expected &rarr; Typed</span>
          </div>

          {/* Dedicated g vs h highlight box */}
          <div
            className={`p-3.5 rounded-md border ${
              gToH + hToG > 0
                ? 'bg-amber-400/10 border-amber-400/35'
                : 'bg-[#1b1f25] border-white/[0.06]'
            }`}
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-medium text-amber-300">
                g vs h Confusion Spotlight
              </span>
              <span className="font-typing tabular-nums text-neutral-300">
                {gToH + hToG} total
              </span>
            </div>
            <div className="flex items-center gap-6 text-xs text-neutral-400 font-typing tabular-nums">
              <span>
                g &rarr; h: <strong className="text-neutral-100">{gToH}</strong>
              </span>
              <span>
                h &rarr; g: <strong className="text-neutral-100">{hToG}</strong>
              </span>
            </div>
          </div>

          {result.confusedKeys.length === 0 ? (
            <p className="text-xs text-neutral-500 py-2">
              No key substitution confusions recorded.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {result.confusedKeys.slice(0, 10).map((conf, idx) => (
                <div
                  key={`${conf.expected}-${conf.typed}-${idx}`}
                  className={`flex items-center justify-between px-3 py-2 rounded text-xs font-typing border ${
                    conf.isGH
                      ? 'bg-amber-400/10 border-amber-400/40 text-amber-200'
                      : 'bg-[#1b1f25] border-white/[0.05] text-neutral-200'
                  }`}
                >
                  <span>
                    {conf.expected} &rarr; {conf.typed}
                  </span>
                  <span className="tabular-nums text-neutral-400">{conf.count}x</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 30-Session Progress History */}
      <section>
        <ProgressHistoryChart sessions={history} />
      </section>
    </main>
  );
};
