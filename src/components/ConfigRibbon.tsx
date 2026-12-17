import React from 'react';
import {
  AppSettings,
  DrillSource,
  LookAheadDepth,
  MaskStyle,
  TestConfig,
  TestMode,
  TimedDuration,
  WordCountTarget,
} from '../types/typing';
import { Eye, EyeOff, Pencil } from 'lucide-react';

interface ConfigRibbonProps {
  config: TestConfig;
  settings: AppSettings;
  onUpdateConfig: (partial: Partial<TestConfig>) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onOpenCustomModal: () => void;
  disabled?: boolean;
}

const TIMED_OPTIONS: TimedDuration[] = [30, 60, 120];
const WORD_OPTIONS: WordCountTarget[] = [10, 25, 50];
const DRILL_OPTIONS: { id: DrillSource; label: string }[] = [
  { id: 'english', label: 'English' },
  { id: 'weakSpots', label: 'Weak Spots' },
  { id: 'custom', label: 'Custom' },
  { id: 'code', label: 'C Code' },
];
const MASK_STYLES: { id: MaskStyle; label: string }[] = [
  { id: 'blur', label: 'Blur' },
  { id: 'block', label: 'Block' },
  { id: 'invisible', label: 'Invisible' },
];
const LOOK_AHEAD_STEPS: { value: LookAheadDepth; label: string }[] = [
  { value: 0, label: '0' },
  { value: 1, label: '+1' },
  { value: 2, label: '+2' },
  { value: 3, label: '+3' },
];

export const ConfigRibbon: React.FC<ConfigRibbonProps> = ({
  config,
  settings,
  onUpdateConfig,
  onUpdateSettings,
  onOpenCustomModal,
  disabled = false,
}) => {
  const handleModeChange = (mode: TestMode) => {
    onUpdateConfig({ mode });
  };

  return (
    <section
      aria-label="Test configuration"
      className={`w-full max-w-[1160px] mx-auto px-4 sm:px-6 pt-5 transition-opacity duration-200 ${
        disabled ? 'opacity-40 hover:opacity-100' : 'opacity-100'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2 bg-[#171a1e] border border-white/[0.06] rounded-lg text-xs">
        {/* Test Mode + Target Values */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#111315] p-0.5 rounded-md border border-white/[0.05]">
            <button
              type="button"
              onClick={() => handleModeChange('timed')}
              className={`px-2 py-1 rounded font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                config.mode === 'timed'
                  ? 'bg-[#23272e] text-amber-400'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              Timed
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('words')}
              className={`px-2 py-1 rounded font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                config.mode === 'words'
                  ? 'bg-[#23272e] text-amber-400'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              Words
            </button>
          </div>

          <div className="flex items-center gap-0.5 tabular-nums" role="group" aria-label="Test length">
            {config.mode === 'timed'
              ? TIMED_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onUpdateConfig({ timedDuration: sec })}
                    className={`px-2 py-1 rounded font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      config.timedDuration === sec
                        ? 'text-amber-400 bg-amber-400/10'
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    {sec}s
                  </button>
                ))
              : WORD_OPTIONS.map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => onUpdateConfig({ wordCount: cnt })}
                    className={`px-2 py-1 rounded font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      config.wordCount === cnt
                        ? 'text-amber-400 bg-amber-400/10'
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    {cnt}
                  </button>
                ))}
          </div>

          <span className="hidden sm:inline text-neutral-700" aria-hidden="true">
            |
          </span>

          {/* Drill Source */}
          <div className="flex flex-wrap items-center gap-0.5" role="group" aria-label="Drill mode">
            {DRILL_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onUpdateConfig({ drillSource: opt.id });
                  if (opt.id === 'custom') {
                    onOpenCustomModal();
                  }
                }}
                className={`px-2 py-1 rounded font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  config.drillSource === opt.id
                    ? 'text-amber-400 bg-amber-400/10'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
            {config.drillSource === 'custom' && (
              <button
                type="button"
                onClick={onOpenCustomModal}
                aria-label="Edit custom drill list"
                className="p-1 text-neutral-400 hover:text-amber-400 transition-colors cursor-pointer rounded"
                title="Edit custom words or pairs"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Read-Ahead Quick Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ readAheadEnabled: !settings.readAheadEnabled })
            }
            aria-pressed={settings.readAheadEnabled}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.readAheadEnabled
                ? 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
                : 'bg-[#111315] text-neutral-400 border border-white/[0.06] hover:text-neutral-200'
            }`}
          >
            {settings.readAheadEnabled ? (
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Read-Ahead {settings.readAheadEnabled ? 'On' : 'Off'}</span>
          </button>

          {settings.readAheadEnabled && (
            <>
              <div className="flex items-center gap-1" role="group" aria-label="Mask style">
                {MASK_STYLES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateSettings({ maskStyle: m.id })}
                    className={`px-2 py-1 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      settings.maskStyle === m.id
                        ? 'text-neutral-100 bg-[#262b33]'
                        : 'text-neutral-500 hover:text-neutral-300'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5" role="group" aria-label="Look-ahead hide depth">
                <span className="text-neutral-500 whitespace-nowrap">Hide:</span>
                {LOOK_AHEAD_STEPS.map((step) => (
                  <button
                    key={step.value}
                    type="button"
                    onClick={() => onUpdateSettings({ lookAheadDepth: step.value })}
                    title={
                      step.value === 0
                        ? 'Current word only'
                        : `Current word + next ${step.value} word${step.value > 1 ? 's' : ''}`
                    }
                    className={`px-2 py-1 rounded tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      settings.lookAheadDepth === step.value
                        ? 'text-amber-400 bg-amber-400/10 font-medium'
                        : 'text-neutral-500 hover:text-neutral-300'
                    }`}
                  >
                    {step.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
