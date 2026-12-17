import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface CustomDrillModalProps {
  isOpen: boolean;
  initialText: string;
  onApply: (text: string) => void;
  onClose: () => void;
}

export const CustomDrillModal: React.FC<CustomDrillModalProps> = ({
  isOpen,
  initialText,
  onApply,
  onClose,
}) => {
  const [text, setText] = useState(initialText);

  useEffect(() => {
    setText(initialText);
  }, [initialText, isOpen]);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-drill-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#171a1e] border border-white/10 rounded-xl p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
          <h2 id="custom-drill-title" className="text-base font-semibold text-neutral-100">
            Custom Problem Words &amp; Pairs
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close custom drill modal"
            className="p-1.5 text-neutral-400 hover:text-neutral-100 rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-neutral-400 leading-relaxed">
          Paste space- or comma-separated problem words or 2-letter pairs (e.g.{' '}
          <span className="font-typing text-neutral-200">gh ht qu th</span>).
          Two-letter pairs automatically expand into matching words.
        </p>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          aria-label="Custom problem words or letter pairs"
          placeholder="through thought light night laugh eight together high hang gush"
          className="w-full p-3 bg-[#111315] border border-white/10 rounded-lg font-typing text-sm text-neutral-100 focus:outline-none focus:border-amber-400/60"
        />

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() =>
              setText('through thought light night laugh eight together high hang gush ghost weight height')
            }
            className="px-2.5 py-1.5 bg-[#1f242b] hover:bg-[#272d35] text-neutral-300 rounded transition-colors cursor-pointer"
          >
            Preset: g/h words
          </button>
          <button
            type="button"
            onClick={() => setText('th he gh ht qu wh str')}
            className="px-2.5 py-1.5 bg-[#1f242b] hover:bg-[#272d35] text-neutral-300 rounded transition-colors cursor-pointer"
          >
            Preset: Common pairs
          </button>
        </div>

        <div className="pt-2 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-neutral-400 hover:text-neutral-100 rounded-md transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(text);
              onClose();
            }}
            className="px-4 py-2 text-xs font-medium text-neutral-950 bg-amber-400 hover:bg-amber-300 rounded-md transition-colors cursor-pointer"
          >
            Start Custom Drill
          </button>
        </div>
      </div>
    </div>
  );
};
