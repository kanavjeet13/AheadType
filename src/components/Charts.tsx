import React, { useState } from 'react';
import { BoundaryGap, SecondSample, SessionResult } from '../types/typing';
import { PAUSE_THRESHOLD_MS } from '../utils/metrics';

interface WpmChartProps {
  samples: SecondSample[];
  targetPaceWpm: number;
}

export const WpmPerSecondChart: React.FC<WpmChartProps> = ({
  samples,
  targetPaceWpm,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (samples.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 border border-white/[0.06] rounded-lg bg-[#15181c]">
        No per-second samples recorded.
      </div>
    );
  }

  const width = 620;
  const height = 220;
  const pad = { top: 18, right: 20, bottom: 30, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxWpm = Math.max(
    targetPaceWpm + 15,
    ...samples.map((s) => Math.max(s.wpm, s.rawWpm)),
    40
  );
  const yMax = Math.ceil(maxWpm / 20) * 20;

  const xPos = (i: number) =>
    samples.length === 1
      ? pad.left + plotW / 2
      : pad.left + (i / (samples.length - 1)) * plotW;
  const yPos = (val: number) => pad.top + plotH - (val / yMax) * plotH;

  const wpmPath = samples
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(s.wpm).toFixed(1)}`)
    .join(' ');

  const rawPath = samples
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(s.rawWpm).toFixed(1)}`)
    .join(' ');

  const yTicks = [0, Math.round(yMax / 2), yMax];
  const targetY = yPos(targetPaceWpm);

  const hovered = hoveredIdx !== null ? samples[hoveredIdx] : null;

  return (
    <div className="relative bg-[#15181c] border border-white/[0.06] rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-medium text-neutral-200">
          WPM Per Second &amp; Errors
        </h3>
        <div className="flex items-center gap-4 text-[11px] text-neutral-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-[2px] bg-amber-400 inline-block" /> WPM
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-[2px] border-t border-dashed border-neutral-400 inline-block" /> Raw
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" /> Error
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Line chart of WPM per second with error markers"
      >
        {/* Horizontal grid lines */}
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              x1={pad.left}
              y1={yPos(tick)}
              x2={width - pad.right}
              y2={yPos(tick)}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="3 3"
            />
            <text
              x={pad.left - 8}
              y={yPos(tick) + 4}
              textAnchor="end"
              className="fill-neutral-500 text-[10px] font-typing"
            >
              {tick}
            </text>
          </g>
        ))}

        {/* Target pace reference line */}
        {targetPaceWpm <= yMax && (
          <g>
            <line
              x1={pad.left}
              y1={targetY}
              x2={width - pad.right}
              y2={targetY}
              stroke="rgba(56, 189, 248, 0.35)"
              strokeDasharray="4 4"
            />
            <text
              x={width - pad.right}
              y={targetY - 4}
              textAnchor="end"
              className="fill-sky-400/70 text-[10px] font-typing"
            >
              pace {targetPaceWpm}
            </text>
          </g>
        )}

        {/* Raw WPM line */}
        <path
          d={rawPath}
          fill="none"
          stroke="rgba(163, 163, 163, 0.45)"
          strokeWidth={1.5}
          strokeDasharray="4 4"
        />

        {/* Net WPM line */}
        <path
          d={wpmPath}
          fill="none"
          stroke="#fbbf24"
          strokeWidth={2.2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Error markers & hover hit zones */}
        {samples.map((s, i) => {
          const cx = xPos(i);
          const cy = yPos(s.wpm);
          const hasError = s.errorCount > 0;
          return (
            <g key={s.second}>
              {hasError && (
                <g>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={4.5}
                    fill="#f43f5e"
                    stroke="#15181c"
                    strokeWidth={1.5}
                  />
                  {s.errorCount > 1 && (
                    <text
                      x={cx}
                      y={cy - 8}
                      textAnchor="middle"
                      className="fill-rose-400 text-[9px] font-typing"
                    >
                      {s.errorCount}x
                    </text>
                  )}
                </g>
              )}

              {/* X-axis second labels */}
              {(samples.length <= 15 ||
                i === 0 ||
                i === samples.length - 1 ||
                (i + 1) % Math.ceil(samples.length / 8) === 0) && (
                <text
                  x={cx}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-neutral-500 text-[10px] font-typing"
                >
                  {s.second}s
                </text>
              )}

              {/* Hover column */}
              <rect
                x={cx - Math.max(8, plotW / samples.length / 2)}
                y={pad.top}
                width={Math.max(16, plotW / samples.length)}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div className="mt-2 flex items-center gap-4 text-xs text-neutral-300 font-typing tabular-nums">
          <span className="text-neutral-500">Sec {hovered.second}:</span>
          <span className="text-amber-300">{hovered.wpm} wpm</span>
          <span className="text-neutral-400">{hovered.rawWpm} raw</span>
          <span className={hovered.errorCount > 0 ? 'text-rose-400' : 'text-neutral-500'}>
            {hovered.errorCount} err
          </span>
        </div>
      )}
    </div>
  );
};

interface PauseGapChartProps {
  gaps: BoundaryGap[];
}

export const PauseGapBarChart: React.FC<PauseGapChartProps> = ({ gaps }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (gaps.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 border border-white/[0.06] rounded-lg bg-[#15181c]">
        Complete at least 2 words to measure boundary gaps.
      </div>
    );
  }

  const width = 620;
  const height = 220;
  const pad = { top: 18, right: 16, bottom: 30, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxGap = Math.max(PAUSE_THRESHOLD_MS + 100, ...gaps.map((g) => g.gapMs));
  const yMax = Math.ceil(maxGap / 100) * 100;

  const yPos = (ms: number) => pad.top + plotH - (ms / yMax) * plotH;
  const thresholdY = yPos(PAUSE_THRESHOLD_MS);
  const barSlot = plotW / gaps.length;
  const barW = Math.max(3, Math.min(22, barSlot * 0.7));

  const hovered = hoveredIdx !== null ? gaps[hoveredIdx] : null;

  return (
    <div className="relative bg-[#15181c] border border-white/[0.06] rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-medium text-neutral-200">
          Word-Boundary Gap Per Transition
        </h3>
        <div className="flex items-center gap-4 text-[11px] text-neutral-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-sky-400/50 rounded-xs inline-block" /> &le; 250ms
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-amber-400 rounded-xs inline-block" /> Pause (&gt;250ms)
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Bar chart of word-boundary gaps in milliseconds"
      >
        {[0, Math.round(yMax / 2), yMax].map((tick) => (
          <g key={tick}>
            <line
              x1={pad.left}
              y1={yPos(tick)}
              x2={width - pad.right}
              y2={yPos(tick)}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="3 3"
            />
            <text
              x={pad.left - 8}
              y={yPos(tick) + 4}
              textAnchor="end"
              className="fill-neutral-500 text-[10px] font-typing"
            >
              {tick}ms
            </text>
          </g>
        ))}

        {/* 250ms Pause Threshold Line */}
        <line
          x1={pad.left}
          y1={thresholdY}
          x2={width - pad.right}
          y2={thresholdY}
          stroke="rgba(251, 191, 36, 0.55)"
          strokeDasharray="4 4"
        />
        <text
          x={width - pad.right}
          y={thresholdY - 4}
          textAnchor="end"
          className="fill-amber-300/80 text-[10px] font-typing"
        >
          250ms threshold
        </text>

        {gaps.map((g, i) => {
          const x = pad.left + i * barSlot + (barSlot - barW) / 2;
          const y = yPos(g.gapMs);
          const h = Math.max(2, pad.top + plotH - y);
          return (
            <g
              key={`${g.fromWordIndex}-${i}`}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={1.5}
                fill={g.isPause ? '#fbbf24' : 'rgba(56, 189, 248, 0.45)'}
                className="transition-opacity hover:opacity-85 cursor-pointer"
              />
              {(gaps.length <= 16 ||
                i === 0 ||
                i === gaps.length - 1 ||
                (i + 1) % Math.ceil(gaps.length / 8) === 0) && (
                <text
                  x={x + barW / 2}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-neutral-500 text-[10px] font-typing"
                >
                  w{i + 1}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div className="mt-2 flex items-center gap-3 text-xs font-typing tabular-nums">
          <span className="text-neutral-400">
            {hovered.fromWord} &rarr; {hovered.toWord}:
          </span>
          <span className={hovered.isPause ? 'text-amber-300' : 'text-sky-300'}>
            {hovered.gapMs} ms {hovered.isPause ? '(pause)' : ''}
          </span>
        </div>
      )}
    </div>
  );
};

interface HistoryChartProps {
  sessions: SessionResult[];
}

export const ProgressHistoryChart: React.FC<HistoryChartProps> = ({ sessions }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (sessions.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 border border-white/[0.06] rounded-lg bg-[#15181c]">
        Complete a session to start tracking progress across your last 30 sessions.
      </div>
    );
  }

  const width = 960;
  const height = 220;
  const pad = { top: 20, right: 44, bottom: 28, left: 44 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxWpm = Math.max(100, ...sessions.map((s) => s.wpm));
  const yMaxWpm = Math.ceil(maxWpm / 20) * 20;

  const xPos = (i: number) =>
    sessions.length === 1
      ? pad.left + plotW / 2
      : pad.left + (i / (sessions.length - 1)) * plotW;
  const yWpm = (v: number) => pad.top + plotH - (v / yMaxWpm) * plotH;
  const yPct = (v: number) => pad.top + plotH - (v / 100) * plotH;

  const buildPath = (fn: (s: SessionResult, i: number) => [number, number]) =>
    sessions
      .map((s, i) => {
        const [x, y] = fn(s, i);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

  const wpmPath = buildPath((s, i) => [xPos(i), yWpm(s.wpm)]);
  const accPath = buildPath((s, i) => [xPos(i), yPct(s.accuracy)]);
  const conPath = buildPath((s, i) => [xPos(i), yPct(s.consistency)]);

  const hovered = hoveredIdx !== null ? sessions[hoveredIdx] : null;

  return (
    <div className="bg-[#15181c] border border-white/[0.06] rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-medium text-neutral-200">
          Progress History (Last {sessions.length} Session{sessions.length === 1 ? '' : 's'})
        </h3>
        <div className="flex items-center gap-4 text-[11px] text-neutral-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-[2px] bg-amber-400 inline-block" /> WPM
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-[2px] bg-emerald-400 inline-block" /> Accuracy %
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-[2px] bg-sky-400 inline-block" /> Consistency %
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Progress history line chart for WPM, accuracy, and consistency"
      >
        {[0, 50, 100].map((pct) => (
          <g key={pct}>
            <line
              x1={pad.left}
              y1={yPct(pct)}
              x2={width - pad.right}
              y2={yPct(pct)}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="3 3"
            />
            <text
              x={width - pad.right + 8}
              y={yPct(pct) + 4}
              textAnchor="start"
              className="fill-neutral-500 text-[10px] font-typing"
            >
              {pct}%
            </text>
          </g>
        ))}

        {[0, Math.round(yMaxWpm / 2), yMaxWpm].map((w) => (
          <text
            key={w}
            x={pad.left - 8}
            y={yWpm(w) + 4}
            textAnchor="end"
            className="fill-neutral-500 text-[10px] font-typing"
          >
            {w}
          </text>
        ))}

        {sessions.length > 1 && (
          <>
            <path d={accPath} fill="none" stroke="#34d399" strokeWidth={1.8} />
            <path d={conPath} fill="none" stroke="#38bdf8" strokeWidth={1.8} />
            <path d={wpmPath} fill="none" stroke="#fbbf24" strokeWidth={2.2} />
          </>
        )}

        {sessions.map((s, i) => {
          const cx = xPos(i);
          return (
            <g key={s.id}>
              <circle cx={cx} cy={yWpm(s.wpm)} r={3.2} fill="#fbbf24" />
              <circle cx={cx} cy={yPct(s.accuracy)} r={2.6} fill="#34d399" />
              <circle cx={cx} cy={yPct(s.consistency)} r={2.6} fill="#38bdf8" />
              <rect
                x={cx - 12}
                y={pad.top}
                width={24}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div className="mt-2 flex flex-wrap items-center gap-4 text-xs font-typing tabular-nums">
          <span className="text-neutral-500">
            Session #{hoveredIdx! + 1} ({hovered.drillSource}):
          </span>
          <span className="text-amber-300">{hovered.wpm} wpm</span>
          <span className="text-emerald-300">{hovered.accuracy}% acc</span>
          <span className="text-sky-300">{hovered.consistency}% con</span>
          <span className="text-neutral-400">{hovered.pauseCount} pauses</span>
        </div>
      )}
    </div>
  );
};
