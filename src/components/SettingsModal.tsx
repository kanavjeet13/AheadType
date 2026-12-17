import React, { useEffect } from 'react';
import {
  AppSettings,
  FontSizeOption,
  LookAheadDepth,
  MaskStyle,
} from '../types/typing';
import { X } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  onUpdateSettings,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const depthLabels: Record<LookAheadDepth, string> = {
    0: 'Current word only',
    1: 'Current + 1 ahead',
    2: 'Current + 2 ahead',
    3: 'Current + 3 ahead',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#171a1e] border border-white/10 rounded-xl p-6 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
          <h2 id="settings-title" className="text-base font-semibold text-neutral-100">
            Trainer Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 text-neutral-400 hover:text-neutral-100 rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Read-Ahead Mode */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-neutral-200">Read-Ahead Mode</div>
              <div className="text-xs text-neutral-400">
                Hides the current word once typing starts to force eyes forward
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.readAheadEnabled}
              aria-label="Toggle Read-Ahead Mode"
              onClick={() =>
                onUpdateSettings({ readAheadEnabled: !settings.readAheadEnabled })
              }
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                settings.readAheadEnabled
                  ? 'bg-amber-400 text-neutral-950 border-amber-400'
                  : 'bg-[#111315] text-neutral-400 border-white/10'
              }`}
            >
              {settings.readAheadEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          {/* Mask Style */}
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-neutral-300">Mask Style</span>
            <div className="flex items-center gap-1 bg-[#111315] p-1 rounded-md border border-white/[0.06]">
              {(['blur', 'block', 'invisible'] as MaskStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => onUpdateSettings({ maskStyle: style })}
                  className={`px-3 py-1 text-xs font-medium rounded capitalize transition-colors cursor-pointer ${
                    settings.maskStyle === style
                      ? 'bg-[#262b33] text-amber-400'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          {/* Look-Ahead Difficulty Slider (0 = current only .. 3 = current + 3) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="look-ahead-slider" className="text-neutral-300">
                Look-Ahead Difficulty
              </label>
              <span className="text-xs font-typing text-amber-300">
                {depthLabels[settings.lookAheadDepth]}
              </span>
            </div>
            <input
              id="look-ahead-slider"
              type="range"
              min={0}
              max={3}
              step={1}
              value={settings.lookAheadDepth}
              onChange={(e) =>
                onUpdateSettings({
                  lookAheadDepth: Number(e.target.value) as LookAheadDepth,
                })
              }
              className="w-full accent-amber-400 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-neutral-500 font-typing">
              <span>Current only</span>
              <span>+1 word</span>
              <span>+2 words</span>
              <span>+3 words</span>
            </div>
          </div>
        </div>

        <hr className="border-white/[0.06]" />

        {/* Pace Control */}
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="target-pace-slider" className="text-neutral-300">
                Target Ghost Pace
              </label>
              <span className="font-typing tabular-nums text-amber-300 text-xs">
                {settings.targetPaceWpm} WPM
              </span>
            </div>
            <input
              id="target-pace-slider"
              type="range"
              min={30}
              max={150}
              step={5}
              value={settings.targetPaceWpm}
              onChange={(e) =>
                onUpdateSettings({ targetPaceWpm: Number(e.target.value) })
              }
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-neutral-200">Burst Limiter</div>
              <div className="text-xs text-neutral-400">
                Dims text when &gt;{settings.burstLimiterChars} chars ahead of ghost caret
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.burstLimiterEnabled}
              aria-label="Toggle Burst Limiter"
              onClick={() =>
                onUpdateSettings({
                  burstLimiterEnabled: !settings.burstLimiterEnabled,
                })
              }
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                settings.burstLimiterEnabled
                  ? 'bg-amber-400 text-neutral-950 border-amber-400'
                  : 'bg-[#111315] text-neutral-400 border-white/10'
              }`}
            >
              {settings.burstLimiterEnabled ? 'On' : 'Off'}
            </button>
          </div>

          {settings.burstLimiterEnabled && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <label htmlFor="burst-chars-slider">Lead Threshold</label>
                <span className="font-typing tabular-nums text-neutral-200">
                  {settings.burstLimiterChars} chars
                </span>
              </div>
              <input
                id="burst-chars-slider"
                type="range"
                min={5}
                max={25}
                step={1}
                value={settings.burstLimiterChars}
                onChange={(e) =>
                  onUpdateSettings({ burstLimiterChars: Number(e.target.value) })
                }
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>
          )}
        </div>

        <hr className="border-white/[0.06]" />

        {/* Input & Display */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-neutral-200">Stop on Error</div>
              <div className="text-xs text-neutral-400">
                Block advancing past an incorrect character until fixed
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.stopOnError}
              aria-label="Toggle Stop on Error"
              onClick={() =>
                onUpdateSettings({ stopOnError: !settings.stopOnError })
              }
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                settings.stopOnError
                  ? 'bg-amber-400 text-neutral-950 border-amber-400'
                  : 'bg-[#111315] text-neutral-400 border-white/10'
              }`}
            >
              {settings.stopOnError ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-neutral-300">Font Size</span>
            <div className="flex items-center gap-1 bg-[#111315] p-1 rounded-md border border-white/[0.06]">
              {(
                [
                  { id: 'sm', label: 'Small' },
                  { id: 'md', label: 'Medium' },
                  { id: 'lg', label: 'Large' },
                ] as { id: FontSizeOption; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onUpdateSettings({ fontSize: f.id })}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    settings.fontSize === f.id
                      ? 'bg-[#262b33] text-amber-400'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-neutral-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
